/**
 * All writes of stacks and folders (GM only), serialized with the tracker writes.
 * @module tracker/stack-store
 */
import { I18N_PREFIX, LIMITS } from "../constants.mjs";
import { ModuleSettings } from "../settings.mjs";
import { StackTree } from "./stack-tree.mjs";
import { TrackerMath } from "./tracker-math.mjs";
import { WriteQueue } from "./write-queue.mjs";

/**
 * @typedef {import("./stack-tree.mjs").Stack} Stack
 * @typedef {import("./stack-tree.mjs").Folder} Folder
 * @typedef {import("./stack-tree.mjs").Library} Library
 */

export class StackStore {
  /** @returns {Library} The stored library, consistent (a copy). */
  static get library() {
    return StackTree.normalize(ModuleSettings.library);
  }

  /** @returns {Stack[]} All stacks in sidebar order. */
  static list() {
    return StackTree.flatten(StackStore.library, game.i18n.lang);
  }

  /**
   * @param {string} stackId
   * @returns {Stack|undefined}
   */
  static get(stackId) {
    return StackStore.library.stacks.find(s => s.id === stackId);
  }

  /** @returns {string[]} Stack ids by priority: the active stack first, then sidebar order. */
  static priority() {
    return StackTree.priority(StackStore.library, game.i18n.lang);
  }

  /**
   * @param {{name?: string, folder?: string}} [data]  An empty name becomes "Unnamed".
   * @returns {Promise<Stack>}
   */
  static create({ name = "", folder = "" } = {}) {
    return StackStore.#mutate(library => {
      const stack = {
        id: foundry.utils.randomID(),
        name: StackStore.#name(name, "Stack.unnamed"),
        folder: library.folders.some(f => f.id === folder) ? folder : ""
      };
      library.stacks.push(stack);
      return { result: stack, changed: true };
    });
  }

  /**
   * The stack a new tracker goes into: the wanted one, else the last used, else the active one;
   * without any stack a new one is created.
   * @param {string} [wanted]
   * @returns {Promise<string>}
   */
  static async target(wanted = "") {
    const { stacks, activeStack } = StackStore.library;
    const exists = id => stacks.some(s => s.id === id);
    if (wanted && !exists(wanted)) throw new Error(`Unknown stack "${wanted}".`);
    if (wanted) return wanted;
    if (exists(ModuleSettings.lastStack)) return ModuleSettings.lastStack;
    return activeStack || (await StackStore.create()).id;
  }

  /**
   * @param {string} stackId
   * @param {string} name
   * @returns {Promise<boolean>}
   */
  static rename(stackId, name) {
    return StackStore.#update("stacks", stackId, stack => {
      stack.name = StackStore.#name(name, "Stack.unnamed");
    });
  }

  /**
   * @param {string} stackId
   * @param {string} folder  Target folder, "" for no folder.
   * @returns {Promise<boolean>}  Whether something changed.
   */
  static moveStack(stackId, folder) {
    return StackStore.#mutate(library => {
      const stack = library.stacks.find(s => s.id === stackId);
      const valid = !folder || library.folders.some(f => f.id === folder);
      if (!stack || !valid || stack.folder === folder) return { result: false, changed: false };
      stack.folder = folder;
      return { result: true, changed: true };
    });
  }

  /**
   * Mark the stack whose values count first for other modules.
   * @param {string} stackId
   * @returns {Promise<boolean>}
   */
  static setActiveStack(stackId) {
    return StackStore.#mutate(library => {
      if (!library.stacks.some(s => s.id === stackId)) return { result: false, changed: false };
      library.activeStack = stackId;
      return { result: true, changed: true };
    });
  }

  /**
   * Delete a stack with all its trackers. There is no undo; ask before calling.
   * @param {string} stackId
   * @returns {Promise<boolean>}
   */
  static remove(stackId) {
    return WriteQueue.run(async () => {
      StackStore.#assertGm();
      const library = StackStore.library;
      if (!library.stacks.some(s => s.id === stackId)) return false;
      await StackStore.#dropTrackers([stackId]);
      library.stacks = library.stacks.filter(s => s.id !== stackId);
      await ModuleSettings.setLibrary(StackTree.normalize(library));
      return true;
    });
  }

  /**
   * @param {{name?: string, color?: string, parent?: string}} [data]
   * @returns {Promise<Folder>}
   */
  static createFolder({ name = "", color = "", parent = "" } = {}) {
    return StackStore.#mutate(library => {
      const depth = StackTree.depth(library.folders, parent);
      if (depth >= LIMITS.MAX_FOLDER_DEPTH) throw new Error(game.i18n.localize(`${I18N_PREFIX}.Errors.folderDepth`));
      const folder = {
        id: foundry.utils.randomID(),
        name: StackStore.#name(name, "Folder.unnamed"),
        color: TrackerMath.isColor(color) ? color : "",
        parent: depth ? parent : ""
      };
      library.folders.push(folder);
      return { result: folder, changed: true };
    });
  }

  /**
   * @param {string} folderId
   * @param {{name: string, color: string}} changes
   * @returns {Promise<boolean>}
   */
  static updateFolder(folderId, { name, color }) {
    return StackStore.#update("folders", folderId, folder => {
      folder.name = StackStore.#name(name, "Folder.unnamed");
      folder.color = TrackerMath.isColor(color) ? color : "";
    });
  }

  /**
   * @param {string} folderId
   * @param {string} parent  Target folder, "" for the top level.
   * @returns {Promise<boolean>}  False for a move into itself or too deep.
   */
  static moveFolder(folderId, parent) {
    return StackStore.#mutate(library => {
      if (!StackTree.canMoveFolder(library.folders, folderId, parent)) return { result: false, changed: false };
      library.folders.find(f => f.id === folderId).parent = parent;
      return { result: true, changed: true };
    });
  }

  /**
   * @param {string} folderId
   * @param {{withContents?: boolean}} [options]  Also delete subfolders, stacks and their trackers.
   * @returns {Promise<boolean>}
   */
  static removeFolder(folderId, options) {
    return WriteQueue.run(async () => {
      StackStore.#assertGm();
      const removed = StackTree.removeFolder(StackStore.library, folderId, options);
      if (!removed) return false;
      if (removed.removedStacks.length) await StackStore.#dropTrackers(removed.removedStacks);
      await ModuleSettings.setLibrary(removed.library);
      return true;
    });
  }

  /**
   * Put trackers without a stack (from versions before stacks) into a stack named "Unnamed".
   * @returns {Promise<boolean>}  Whether something had to be adopted.
   */
  static adoptTrackers() {
    return WriteQueue.run(async () => {
      StackStore.#assertGm();
      const adopted = StackTree.adopt(ModuleSettings.trackers, ModuleSettings.library, () => ({
        id: foundry.utils.randomID(),
        name: StackStore.#name("", "Stack.unnamed"),
        folder: ""
      }));
      if (!adopted) return false;
      // Stack first: if the second write fails, the next start only leaves an empty stack behind.
      await ModuleSettings.setLibrary(adopted.library);
      await ModuleSettings.setTrackers(adopted.trackers);
      return true;
    });
  }

  /** @param {string[]} stackIds  Delete all trackers of these stacks (inside a queued task). */
  static async #dropTrackers(stackIds) {
    const trackers = ModuleSettings.trackers;
    const kept = trackers.filter(t => !stackIds.includes(t.stackId));
    if (kept.length !== trackers.length) await ModuleSettings.setTrackers(kept);
  }

  static #name(name, fallbackKey) {
    const clean = String(name ?? "").trim().slice(0, LIMITS.MAX_NAME);
    return clean || game.i18n.localize(`${I18N_PREFIX}.${fallbackKey}`);
  }

  static #assertGm() {
    if (!game.user.isGM) throw new Error(game.i18n.localize(`${I18N_PREFIX}.Errors.gmOnly`));
  }

  /**
   * @param {"stacks"|"folders"} list
   * @param {string} id
   * @param {(item: object) => void} change
   * @returns {Promise<boolean>}
   */
  static #update(list, id, change) {
    return StackStore.#mutate(library => {
      const item = library[list].find(i => i.id === id);
      if (!item) return { result: false, changed: false };
      change(item);
      return { result: true, changed: true };
    });
  }

  /**
   * @template T
   * @param {(library: Library) => {result: T, changed: boolean}} fn
   * @returns {Promise<T>}
   */
  static #mutate(fn) {
    return WriteQueue.run(async () => {
      StackStore.#assertGm();
      const library = StackStore.library;
      const { result, changed } = fn(library);
      if (changed) await ModuleSettings.setLibrary(StackTree.normalize(library));
      return result;
    });
  }
}
