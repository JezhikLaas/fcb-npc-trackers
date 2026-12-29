/**
 * Sidebar tab of the stacks (GM only): folders and stacks, like Foundry's document directories.
 * Foundry folders only exist for documents, so this directory is built by the module.
 * @module apps/stack-directory
 */
import { I18N_PREFIX, LIMITS, MODULE_ID, SIDEBAR_TAB, TEMPLATES } from "../constants.mjs";
import { Logger } from "../logger.mjs";
import { ModuleSettings } from "../settings.mjs";
import { StackStore } from "../tracker/stack-store.mjs";
import { StackTree } from "../tracker/stack-tree.mjs";
import { TrackerStore } from "../tracker/tracker-store.mjs";
import { StackDialogs } from "./stack-dialogs.mjs";
import { TrackerPanel } from "./tracker-panel.mjs";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { AbstractSidebarTab } = foundry.applications.sidebar;

/** Drag data type of this directory. */
const DRAG_TYPE = `application/x-${MODULE_ID}`;

export class StackDirectory extends HandlebarsApplicationMixin(AbstractSidebarTab) {
  /** @override */
  static tabName = SIDEBAR_TAB;

  /** @override */
  static DEFAULT_OPTIONS = {
    classes: ["domla", "directory", "flexcol", "fcb-npc-trackers", "fcb-npc-trackers-directory"],
    window: { title: `${I18N_PREFIX}.Directory.title`, icon: "fa-solid fa-people-arrows" },
    actions: {
      openStack: StackDirectory.#onOpenStack,
      createStack: StackDirectory.#onCreateStack,
      createFolder: StackDirectory.#onCreateFolder,
      toggleFolder: StackDirectory.#onToggleFolder,
      collapseAll: StackDirectory.#onCollapseAll
    }
  };

  /** @override */
  static PARTS = {
    directory: {
      template: TEMPLATES.DIRECTORY,
      templates: [TEMPLATES.DIRECTORY_FOLDER, TEMPLATES.DIRECTORY_ENTRY],
      scrollable: [".directory-list"]
    }
  };

  /** Current search text. */
  #query = "";

  /**
   * Add the tab to the sidebar, before the settings tab. Call during the `init` hook.
   * A system may replace the sidebar with a subclass holding its own copy of the tab list (Daggerheart
   * does), so the tab goes into the list of the sidebar in use as well as into Foundry's.
   */
  static register() {
    CONFIG.ui[SIDEBAR_TAB] = StackDirectory;
    const lists = new Set([foundry.applications.sidebar.Sidebar.TABS, CONFIG.ui.sidebar?.TABS].filter(Boolean));
    for (const tabs of lists) {
      const { settings } = tabs;
      delete tabs.settings;
      tabs[SIDEBAR_TAB] = { icon: "fa-solid fa-people-arrows", tooltip: `${I18N_PREFIX}.Directory.title`, gmOnly: true };
      if (settings) tabs.settings = settings;
    }
  }

  /** Re-render the tab and its popped out copy, when shown. */
  static refresh() {
    const tab = ui[SIDEBAR_TAB];
    if (tab?.rendered) tab.render();
    if (tab?.popout?.rendered) tab.popout.render();
  }

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const library = StackStore.library;
    const expanded = ModuleSettings.expandedFolders;
    const counts = new Map();
    for (const tracker of TrackerStore.list()) counts.set(tracker.stackId, (counts.get(tracker.stackId) ?? 0) + 1);

    const entry = stack => ({
      ...stack,
      count: counts.get(stack.id) ?? 0,
      isActive: stack.id === library.activeStack
    });
    const folder = node => ({
      ...node.folder,
      expanded: expanded.has(node.folder.id),
      canNest: node.depth < LIMITS.MAX_FOLDER_DEPTH,
      folders: node.folders.map(folder),
      stacks: node.stacks.map(entry)
    });
    const tree = StackTree.tree(library, game.i18n.lang);
    return Object.assign(context, {
      folders: tree.folders.map(folder),
      stacks: tree.stacks.map(entry),
      empty: !library.stacks.length && !library.folders.length,
      query: this.#query
    });
  }

  /** @override */
  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    this.#createMenus();
    this.#listenDragDrop();
    this.element.addEventListener("input", event => {
      if (!event.target.matches?.("input[type=search]")) return;
      this.#query = event.target.value;
      this.#applySearch();
    });
  }

  /** @override */
  async _onRender(context, options) {
    await super._onRender(context, options);
    this.#applySearch();
  }

  /** Show only stacks matching the search, with their folders opened. */
  #applySearch() {
    const query = this.#query.trim().toLocaleLowerCase();
    this.element.classList.toggle("is-searching", Boolean(query));
    for (const item of this.element.querySelectorAll("li.entry")) {
      item.hidden = Boolean(query) && !item.querySelector(".entry-name").textContent.toLocaleLowerCase().includes(query);
    }
    for (const item of this.element.querySelectorAll("li.folder")) {
      item.hidden = Boolean(query) && !item.querySelector("li.entry:not([hidden])");
    }
  }

  /** Right-click menus of stacks and folders. */
  #createMenus() {
    const icon = name => `<i class="fa-solid ${name}"></i>`;
    const label = key => `${I18N_PREFIX}.${key}`;
    const stackId = element => element.closest("[data-stack-id]").dataset.stackId;
    const folderId = element => element.closest("[data-folder-id]").dataset.folderId;
    const menu = (selector, items) =>
      new foundry.applications.ux.ContextMenu.implementation(this.element, selector, items, { jQuery: false, fixed: true });

    menu("li.entry", [
      {
        label: label("Stack.setActive"),
        icon: icon("fa-star"),
        visible: element => StackStore.library.activeStack !== stackId(element),
        onClick: (_event, element) => StackDirectory.#run(StackStore.setActiveStack(stackId(element)))
      },
      {
        label: label("Stack.rename"),
        icon: icon("fa-pen"),
        onClick: async (_event, element) => {
          const id = stackId(element);
          const name = await StackDialogs.stackName({ title: "Stack.rename", name: StackStore.get(id)?.name });
          if (name !== null) await StackDirectory.#run(StackStore.rename(id, name));
        }
      },
      {
        label: label("Stack.delete"),
        icon: icon("fa-trash"),
        onClick: async (_event, element) => {
          const id = stackId(element);
          const stack = StackStore.get(id);
          if (!stack) return;
          const count = TrackerStore.list({ stackId: id }).length;
          const message = game.i18n.format(label("Stack.deleteConfirm"), { name: stack.name, count });
          if (await StackDialogs.confirm("Stack.delete", message)) await StackDirectory.#run(StackStore.remove(id));
        }
      }
    ]);

    const folder = id => StackStore.library.folders.find(f => f.id === id);
    const removeFolder = async (id, withContents) => {
      const name = folder(id)?.name;
      if (name === undefined) return;
      const key = withContents ? "Folder.deleteAll" : "Folder.remove";
      const message = game.i18n.format(label(`${key}Confirm`), { name });
      if (await StackDialogs.confirm(key, message)) {
        await StackDirectory.#run(StackStore.removeFolder(id, { withContents }));
      }
    };
    menu(".folder-header", [
      {
        label: label("Folder.edit"),
        icon: icon("fa-pen"),
        onClick: async (_event, element) => {
          const id = folderId(element);
          const data = await StackDialogs.folder({ title: "Folder.edit", ...folder(id) });
          if (data) await StackDirectory.#run(StackStore.updateFolder(id, data));
        }
      },
      {
        label: label("Folder.remove"),
        icon: icon("fa-folder-minus"),
        onClick: (_event, element) => removeFolder(folderId(element), false)
      },
      {
        label: label("Folder.deleteAll"),
        icon: icon("fa-trash"),
        onClick: (_event, element) => removeFolder(folderId(element), true)
      }
    ]);
  }

  /** Drag stacks and folders into folders, or onto the free area to take them out. */
  #listenDragDrop() {
    const el = this.element;
    const ours = event => event.dataTransfer.types.includes(DRAG_TYPE);
    const target = event => event.target.closest?.("li.folder") ?? event.target.closest?.(".directory-list");
    const mark = item => {
      for (const old of el.querySelectorAll(".is-drop-target")) old.classList.remove("is-drop-target");
      item?.classList.add("is-drop-target");
    };
    el.addEventListener("dragstart", event => {
      const item = event.target.closest?.("li[data-stack-id], li[data-folder-id]");
      if (!item) return;
      const { stackId, folderId } = item.dataset;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ stackId, folderId }));
    });
    el.addEventListener("dragover", event => {
      if (!ours(event) || !target(event)) return;
      event.preventDefault();
      mark(target(event));
    });
    el.addEventListener("dragleave", event => {
      if (!el.contains(event.relatedTarget)) mark(null);
    });
    el.addEventListener("dragend", () => mark(null));
    el.addEventListener("drop", event => {
      const item = ours(event) && target(event);
      if (!item) return;
      event.preventDefault();
      event.stopPropagation();
      mark(null);
      const { stackId, folderId } = JSON.parse(event.dataTransfer.getData(DRAG_TYPE));
      const into = item.dataset.folderId ?? "";
      StackDirectory.#run(stackId ? StackStore.moveStack(stackId, into) : StackStore.moveFolder(folderId, into));
    });
  }

  /**
   * Show errors to the GM instead of failing silently.
   * @param {Promise<unknown>} promise
   */
  static async #run(promise) {
    try {
      return await promise;
    } catch (err) {
      Logger.error(err);
      ui.notifications.error(err.message, { console: false });
    }
  }

  /** @this {StackDirectory} */
  static #onOpenStack(_event, target) {
    TrackerPanel.open({ stackId: target.closest("[data-stack-id]").dataset.stackId });
  }

  /** @this {StackDirectory} */
  static async #onCreateStack(_event, target) {
    const folder = target.closest("[data-folder-id]")?.dataset.folderId ?? "";
    const name = await StackDialogs.stackName({ title: "Stack.create" });
    if (name === null) return;
    const stack = await StackDirectory.#run(StackStore.create({ name, folder }));
    if (!stack) return;
    if (folder) await this.#setExpanded(folder, true);
    TrackerPanel.open({ stackId: stack.id });
  }

  /** @this {StackDirectory} */
  static async #onCreateFolder(_event, target) {
    const parent = target.closest("[data-folder-id]")?.dataset.folderId ?? "";
    const data = await StackDialogs.folder({ title: "Folder.create" });
    if (!data) return;
    const folder = await StackDirectory.#run(StackStore.createFolder({ ...data, parent }));
    if (folder && parent) await this.#setExpanded(parent, true);
  }

  /** @this {StackDirectory} */
  static #onToggleFolder(_event, target) {
    const id = target.closest("[data-folder-id]").dataset.folderId;
    return this.#setExpanded(id, !ModuleSettings.expandedFolders.has(id));
  }

  /** @this {StackDirectory} */
  static async #onCollapseAll() {
    await ModuleSettings.setExpandedFolders([]);
    this.render();
  }

  async #setExpanded(folderId, expanded) {
    const ids = ModuleSettings.expandedFolders;
    if (expanded) ids.add(folderId);
    else ids.delete(folderId);
    await ModuleSettings.setExpandedFolders(ids);
    this.render();
  }
}
