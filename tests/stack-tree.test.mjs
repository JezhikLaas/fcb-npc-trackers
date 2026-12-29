import { test } from "node:test";
import assert from "node:assert/strict";
import { StackTree } from "../scripts/tracker/stack-tree.mjs";

const folder = (id, parent = "", name = id) => ({ id, name, color: "", parent });
const stack = (id, inFolder = "", name = id) => ({ id, name, folder: inFolder });
const library = () => ({
  folders: [folder("b"), folder("a"), folder("a1", "a")],
  stacks: [stack("z"), stack("m"), stack("in-b", "b"), stack("in-a1", "a1"), stack("in-a", "a")],
  activeStack: "m"
});

test("flatten: folders before stacks, alphabetically", () => {
  assert.deepEqual(StackTree.flatten(library()).map(s => s.id), ["in-a1", "in-a", "in-b", "m", "z"]);
});

test("priority puts the active stack first", () => {
  assert.deepEqual(StackTree.priority(library()), ["m", "in-a1", "in-a", "in-b", "z"]);
});

test("sortTrackers keeps the order within a stack and puts unknown stacks last", () => {
  const trackers = [{ id: 1, stackId: "x" }, { id: 2, stackId: "b" }, { id: 3, stackId: "a" }, { id: 4, stackId: "b" }];
  assert.deepEqual(StackTree.sortTrackers(trackers, ["b", "a"]).map(t => t.id), [2, 4, 3, 1]);
});

test("normalize repairs cycles, missing folders and the active stack", () => {
  const result = StackTree.normalize({
    folders: [folder("a", "b"), folder("b", "a"), folder("c", "gone")],
    stacks: [stack("s", "gone")],
    activeStack: "gone"
  });
  assert.ok(result.folders.some(f => f.parent === ""));
  assert.equal(StackTree.tree(result).folders.length, 2);
  assert.equal(result.stacks[0].folder, "");
  assert.equal(result.activeStack, "s");
});

test("canMoveFolder refuses itself, descendants and too deep nesting", () => {
  const folders = [folder("a"), folder("b", "a"), folder("c", "b"), folder("d"), folder("e", "d")];
  assert.equal(StackTree.canMoveFolder(folders, "a", "a"), false);
  assert.equal(StackTree.canMoveFolder(folders, "a", "c"), false);
  assert.equal(StackTree.canMoveFolder(folders, "d", "c"), false);
  assert.equal(StackTree.canMoveFolder(folders, "d", "b"), true);
  assert.equal(StackTree.canMoveFolder(folders, "b", ""), true);
});

test("removeFolder moves contents up", () => {
  const { library: after, removedStacks } = StackTree.removeFolder(library(), "a");
  assert.deepEqual(removedStacks, []);
  assert.equal(after.folders.find(f => f.id === "a1").parent, "");
  assert.equal(after.stacks.find(s => s.id === "in-a").folder, "");
});

test("removeFolder with contents removes everything inside", () => {
  const { library: after, removedStacks } = StackTree.removeFolder(library(), "a", { withContents: true });
  assert.deepEqual(removedStacks.sort(), ["in-a", "in-a1"]);
  assert.deepEqual(after.folders.map(f => f.id), ["b"]);
  assert.equal(after.stacks.length, 3);
});

test("adopt: old trackers move into one new active stack, only once", () => {
  const make = () => stack("new", "", "Unbenannt");
  const first = StackTree.adopt([{ id: 1 }, { id: 2, stackId: "" }], { folders: [], stacks: [], activeStack: "" }, make);
  assert.deepEqual(first.trackers.map(t => t.stackId), ["new", "new"]);
  assert.equal(first.library.activeStack, "new");
  assert.equal(StackTree.adopt(first.trackers, first.library, make), null);
  assert.equal(StackTree.adopt([], { folders: [], stacks: [], activeStack: "" }, make), null);
});
