/**
 * Where NPCs and player characters come from: the Campaign Builder's entries while that module is
 * active, otherwise the world's actors. A tracker stores a uuid of either kind, and reading handles
 * both, so trackers survive switching the Campaign Builder on or off.
 * @module integration/entry-source
 */
import { CampaignBuilderBridge } from "./campaign-builder-bridge.mjs";

export class EntrySource {
  /** @returns {boolean} Whether entries come from the Campaign Builder. */
  static get usesCampaignBuilder() {
    return CampaignBuilderBridge.isActive;
  }

  /** @returns {Promise<import("./campaign-builder-bridge.mjs").EntryRef[]>} Choices for the NPC side. */
  static async npcs() {
    if (EntrySource.usesCampaignBuilder) return CampaignBuilderBridge.npcs();
    return EntrySource.#actors(actor => !actor.hasPlayerOwner);
  }

  /** @returns {Promise<import("./campaign-builder-bridge.mjs").EntryRef[]>} Choices for the PC side. */
  static async pcs() {
    if (EntrySource.usesCampaignBuilder) return CampaignBuilderBridge.pcs();
    return EntrySource.#actors(actor => actor.hasPlayerOwner);
  }

  /**
   * @param {string|null} uuid
   * @returns {Promise<foundry.abstract.Document|null>}  A CB entry or an actor; null when it no longer exists.
   */
  static resolve(uuid) {
    return CampaignBuilderBridge.resolve(uuid);
  }

  /**
   * @param {foundry.abstract.Document|null} doc
   * @returns {boolean}
   */
  static isOrganization(doc) {
    return doc?.documentName !== "Actor" && CampaignBuilderBridge.isOrganization(doc);
  }

  /**
   * @param {foundry.abstract.Document|null} doc  The PC: a CB entry or an actor.
   * @returns {string}  Name of the player, or "".
   */
  static playerName(doc) {
    if (doc?.documentName !== "Actor") return CampaignBuilderBridge.playerName(doc);
    return game.users.find(user => !user.isGM && doc.testUserPermission(user, "OWNER"))?.name ?? "";
  }

  /**
   * The actor behind a PC.
   * @param {foundry.abstract.Document|null} doc
   * @returns {string}  Actor uuid, or "" when unknown.
   */
  static actorUuid(doc) {
    if (doc?.documentName === "Actor") return doc.uuid;
    return doc?.pages?.contents?.[0]?.system?.actorId ?? "";
  }

  /**
   * @param {(actor: Actor) => boolean} filter
   * @returns {import("./campaign-builder-bridge.mjs").EntryRef[]}
   */
  static #actors(filter) {
    return game.actors.filter(filter).map(a => ({ uuid: a.uuid, name: a.name, setting: "", organization: false }));
  }
}
