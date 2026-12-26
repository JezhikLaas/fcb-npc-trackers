import test from "node:test";
import assert from "node:assert/strict";
import { TrackerQuery } from "../scripts/tracker/tracker-query.mjs";

const arno = { uuid: "Actor.a", name: "Arno Pearl" };
const relation = (tracker, pc = null) => TrackerQuery.relation({ pcUuid: null, pcName: "", ...tracker }, arno, pc);

test("a tracker without PC stands for the group", () => {
  assert.equal(relation({}), "group");
  assert.equal(TrackerQuery.relation({ pcUuid: null, pcName: "" }, null, null), "group");
});

test("manual PC names match the actor's name", () => {
  assert.equal(relation({ pcName: " arno pearl " }), "personal");
  assert.equal(relation({ pcName: "Bela" }), null);
});

test("uuids match the actor itself or the actor behind the PC entry", () => {
  assert.equal(relation({ pcUuid: "Actor.a" }), "personal");
  assert.equal(relation({ pcUuid: "Actor.b" }, { actorUuid: "Actor.b", name: "Arno Pearl" }), null);
  assert.equal(relation({ pcUuid: "Compendium.x" }, { actorUuid: "Actor.a", name: "Other" }), "personal");
  assert.equal(relation({ pcUuid: "Compendium.x" }, { actorUuid: "", name: "Arno Pearl" }), "personal");
  assert.equal(relation({ pcUuid: "Compendium.x" }), null);
});
