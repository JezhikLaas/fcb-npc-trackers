/**
 * Pure logic of the stack library (folders and stacks): tree, order, moving, removing and adopting
 * trackers without a stack. No Foundry globals, covered by `npm test`.
 * @module tracker/stack-tree
 */
import { LIMITS } from "../constants.mjs";
import { TrackerMath } from "./tracker-math.mjs";

/**
 * @typedef {object} Folder
 * @property {string} id
 * @property {string} name
 * @property {string} color    `#rrggbb` or "".
 * @property {string} parent   Id of the parent folder; "" on the top level.
 */

/**
 * @typedef {object} Stack
 * @property {string} id
 * @property {string} name
 * @property {string} folder   Id of the folder; "" without folder.
 */

/**
 * @typedef {object} Library
 * @property {Folder[]} folders
 * @property {Stack[]} stacks
 * @property {string} activeStack  Id of the stack whose values count first for other modules.
 */

/**
 * @typedef {object} TreeFolder
 * @property {Folder} folder
 * @property {number} depth          1 on the top level.
 * @property {TreeFolder[]} folders
 * @property {Stack[]} stacks
 */

export class StackTree {
  /**
   * A consistent copy: missing parents, cycles and too deep folders move to the top level, stacks
   * of missing folders too, and there is an active stack whenever there is a stack.
   * @param {Partial<Library>} library
   * @returns {Library}
   */
  static normalize(library) {
    // Colours end up in style attributes, so only `#rrggbb` passes.
    const folders = (library?.folders ?? []).map(f => ({
      ...f,
      color: TrackerMath.isColor(f.color) ? f.color : "",
      parent: f.parent ?? ""
    }));
    const byId = new Map(folders.map(f => [f.id, f]));
    for (const folder of folders) {
      if (folder.parent && !byId.has(folder.parent)) folder.parent = "";
    }
    for (const folder of folders) {
      const seen = new Set([folder.id]);
      for (let up = byId.get(folder.parent); up; up = byId.get(up.parent)) {
        if (seen.has(up.id) || seen.size >= LIMITS.MAX_FOLDER_DEPTH) {
          folder.parent = "";
          break;
        }
        seen.add(up.id);
      }
    }
    const stacks = (library?.stacks ?? []).map(s => ({ ...s, folder: byId.has(s.folder) ? s.folder : "" }));
    const activeStack = stacks.some(s => s.id === library?.activeStack) ? library.activeStack : (stacks[0]?.id ?? "");
    return { folders, stacks, activeStack };
  }

  /**
   * The library as shown in the sidebar: folders before stacks, each alphabetically.
   * @param {Library} library
   * @param {string} [locale]
   * @returns {{folders: TreeFolder[], stacks: Stack[]}}
   */
  static tree(library, locale) {
    const { folders, stacks } = StackTree.normalize(library);
    const byName = (a, b) => a.name.localeCompare(b.name, locale, { numeric: true }) || a.id.localeCompare(b.id);
    const level = (parent, depth) => ({
      folders: folders
        .filter(f => f.parent === parent)
        .sort(byName)
        .map(folder => ({ folder, depth, ...level(folder.id, depth + 1) })),
      stacks: stacks.filter(s => s.folder === parent).sort(byName)
    });
    return level("", 1);
  }

  /**
   * All stacks, top to bottom as the sidebar shows them when every folder is open.
   * @param {Library} library
   * @param {string} [locale]
   * @returns {Stack[]}
   */
  static flatten(library, locale) {
    const walk = node => [...node.folders.flatMap(walk), ...node.stacks];
    return walk(StackTree.tree(library, locale));
  }

  /**
   * Priority of the stacks for other modules: the active one first, then sidebar order.
   * @param {Library} library
   * @param {string} [locale]
   * @returns {string[]}
   */
  static priority(library, locale) {
    const { activeStack } = StackTree.normalize(library);
    const ids = StackTree.flatten(library, locale).map(s => s.id);
    return [...ids.filter(id => id === activeStack), ...ids.filter(id => id !== activeStack)];
  }

  /**
   * Trackers ordered by the priority of their stacks; the order within a stack is kept.
   * @template {{stackId?: string}} T
   * @param {T[]} trackers
   * @param {string[]} stackIds  From {@link StackTree.priority}.
   * @returns {T[]}  A new array; trackers of unknown stacks come last.
   */
  static sortTrackers(trackers, stackIds) {
    const rank = new Map(stackIds.map((id, i) => [id, i]));
    const of = t => rank.get(t.stackId) ?? stackIds.length;
    return trackers.slice().sort((a, b) => of(a) - of(b));
  }

  /**
   * Number of folder levels of a folder including its subfolders.
   * @param {Folder[]} folders
   * @param {string} id
   * @returns {number}
   */
  static height(folders, id) {
    const children = folders.filter(f => f.parent === id);
    return 1 + Math.max(0, ...children.map(f => StackTree.height(folders, f.id)));
  }

  /**
   * @param {Folder[]} folders
   * @param {string} id
   * @returns {number}  1 for a folder on the top level, 0 for "".
   */
  static depth(folders, id) {
    const folder = folders.find(f => f.id === id);
    return folder ? 1 + StackTree.depth(folders, folder.parent) : 0;
  }

  /**
   * Whether a folder may be put into another one (or onto the top level).
   * @param {Folder[]} folders
   * @param {string} id
   * @param {string} parent  Target folder id, "" for the top level.
   * @returns {boolean}
   */
  static canMoveFolder(folders, id, parent) {
    const folder = folders.find(f => f.id === id);
    if (!folder || folder.parent === parent) return false;
    if (!parent) return true;
    for (let up = parent; up; up = folders.find(f => f.id === up)?.parent) {
      if (up === id || !folders.some(f => f.id === up)) return false;
    }
    return StackTree.depth(folders, parent) + StackTree.height(folders, id) <= LIMITS.MAX_FOLDER_DEPTH;
  }

  /**
   * Remove a folder. Without contents its subfolders and stacks move one level up; with contents
   * everything inside goes too.
   * @param {Library} library
   * @param {string} id
   * @param {{withContents?: boolean}} [options]
   * @returns {{library: Library, removedStacks: string[]}|null}  Null for an unknown folder.
   */
  static removeFolder(library, id, { withContents = false } = {}) {
    const { folders, stacks, activeStack } = StackTree.normalize(library);
    const folder = folders.find(f => f.id === id);
    if (!folder) return null;
    const gone = new Set([id]);
    if (withContents) {
      for (let size = 0; size !== gone.size; ) {
        size = gone.size;
        for (const f of folders) if (gone.has(f.parent)) gone.add(f.id);
      }
    }
    const removedStacks = withContents ? stacks.filter(s => gone.has(s.folder)).map(s => s.id) : [];
    return {
      removedStacks,
      library: StackTree.normalize({
        folders: folders.filter(f => !gone.has(f.id)).map(f => (f.parent === id ? { ...f, parent: folder.parent } : f)),
        stacks: stacks
          .filter(s => !removedStacks.includes(s.id))
          .map(s => (s.folder === id ? { ...s, folder: folder.parent } : s)),
        activeStack
      })
    };
  }

  /**
   * Put trackers without an existing stack into a new stack (the update from versions without stacks).
   * @template {{stackId?: string}} T
   * @param {T[]} trackers
   * @param {Library} library
   * @param {() => Stack} makeStack
   * @returns {{trackers: T[], library: Library}|null}  Null when every tracker has a stack.
   */
  static adopt(trackers, library, makeStack) {
    const clean = StackTree.normalize(library);
    const known = new Set(clean.stacks.map(s => s.id));
    if (trackers.every(t => known.has(t.stackId))) return null;
    const stack = makeStack();
    return {
      trackers: trackers.map(t => (known.has(t.stackId) ? t : { ...t, stackId: stack.id })),
      library: StackTree.normalize({ ...clean, stacks: [...clean.stacks, stack] })
    };
  }
}
