/**
 * Pure questions about trackers, answered for other modules through the public API.
 * @module tracker/tracker-query
 */
import { TrackerMath } from "./tracker-math.mjs";

/** @returns {boolean} Whether two names mean the same character. */
const sameName = (a, b) => {
  const clean = value => String(value ?? "").trim().toLocaleLowerCase();
  return clean(a) !== "" && clean(a) === clean(b);
};

export class TrackerQuery {
  /**
   * How a tracker relates to a character.
   * @param {{pcUuid: string|null, pcName: string}} tracker
   * @param {{uuid: string, name: string}|null} actor    The character asked about.
   * @param {{actorUuid: string, name: string}|null} pc  The tracker's resolved PC, if it has a uuid.
   * @returns {"group"|"personal"|null}  "group" without any PC, "personal" for this character, else null.
   */
  static relation(tracker, actor, pc) {
    if (!TrackerMath.pcKey(tracker)) return "group";
    if (!actor) return null;
    if (!tracker.pcUuid) return sameName(tracker.pcName, actor.name) ? "personal" : null;
    if (tracker.pcUuid === actor.uuid) return "personal";
    if (!pc) return null;
    const match = pc.actorUuid ? pc.actorUuid === actor.uuid : sameName(pc.name, actor.name);
    return match ? "personal" : null;
  }
}
