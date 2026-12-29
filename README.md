# NPC Trackers

A Foundry VTT module that lets the GM track **how an NPC feels about a player character** – quickly, on the fly,
and prepared ahead of a session.

It works with any system, on its own or together with the
[World & Campaign Builder](https://github.com/dovrosenberg/fvtt-campaign-builder).

At a feast, Arno Pearl meets Aurelia von Halm. Depending on how the player roleplays and rolls,
her **sympathy** and **antipathy** towards Arno rise or fall. One click on a box changes the value,
and an optional note records why.
The module does not automate anything based on dice rolls; it is simply meant as a note-taking tool for the GM.

> **Status:** productive (0.7). Requires Foundry VTT v14. The World & Campaign Builder (1.10.1 or newer) is optional.

## Installation

In Foundry's setup screen: **Add-on Modules → Install Module**, paste the manifest URL
of the latest release into the field at the bottom and click **Install**:

```
https://github.com/JezhikLaas/fcb-npc-trackers/releases/latest/download/module.json
```

Then enable **NPC Trackers** in your world.

## AI Info
This module has been developed with the help of Claude Code.

## With and without the Campaign Builder

| | With the Campaign Builder | Without it |
|---|---|---|
| NPCs to choose from | its characters and organizations | the world's actors without a player owner |
| Player characters | its PC entries | the world's actors with a player owner |
| Own free-text names | yes | yes |
| Transfer of the history | into an entry field | not available |

Trackers keep their NPC and character when you switch the Campaign Builder on or off.

## Using it

Trackers are grouped into **stacks**. The sidebar has its own **NPC Trackers** tab (GM only): create stacks and folders
there, click a stack to open its window, right-click for renaming, deleting and marking the active stack, and drag
stacks or folders into folders (or onto the free area to take them out). `Shift+Alt+N` (rebindable in the controls
settings) or the button in the scene controls opens the stack you used last.

In a stack window, choose **New tracker**, pick the NPC (or an organization) and the player character,
adjust the bars if you like, and save. Click a box to set a value; click the topmost filled box to step back.
Type a note into any log entry. The trash button removes a tracker immediately; **Undo** appears for a few seconds.

Collapse a card with the chevron in its header to keep a long list tidy, and drag a card by its header onto
another one to change the order. The arrows button moves or copies a tracker, with its history, into another stack.
The export button writes the history of all trackers of that NPC into the
Campaign Builder entry (see *Transfer to the Campaign Builder* below).

## Features

- **Free trackers** – any number of bars per tracker (up to 6), each with its own number of steps (up to 12).
  The default template is *Sympathy / Antipathy* with 5 steps each.
- **One click** – click a box to set the value, click the topmost filled box to step back.
- **Log with notes** – every change is recorded; add a note to any change, before or after. Single log entries can be deleted.
- **In-world time** – log entries show the date and time of the world calendar, the real time, or both.
- **One tracker per NPC × PC pair** – Aurelia can feel differently about every character.
- **Stacks and folders** – for example one stack per chapter or group. The same pair may appear in several stacks with
  independent values.
- **Active stack** – the starred stack counts first for other modules (shop, tavern). If it has no tracker for the
  pair, the first one in sidebar order counts.
- **Organizations too** – Campaign Builder organizations can take the NPC's place (marked "(Organization)" in the
  list and with an icon on the card); everything else, including the transfer, works the same.
- **Prepare and keep** – trackers persist until you remove them. Set one aside to hide it from the main list without deleting it.
- **Remove in one click** – with a few seconds to undo.
- **Collapsible cards** – a collapsed card shows only "NPC ↔ PC"; the panel remembers the state per card.
- **Your own order** – reorder cards by drag & drop; the order is saved right away.
- **Transfer to the Campaign Builder** – write the history into an editor field of the NPC's entry.
- **GM only.**

## Transfer to the Campaign Builder

Needs the Campaign Builder. The history can be written into a custom field of the NPC's Campaign Builder entry, so it stays with the NPC.

1. In the Campaign Builder settings, add a custom field of type **Editor** for characters, e.g. *Relationships*.
   Only editor fields keep the formatting, so other field types are not offered.
   For organizations, add such a field for organizations as well (the Campaign Builder keeps the fields
   of characters and organizations apart).
2. In this module's settings, choose that field under **Field for the history** (and the organization field under
   **Field for the history (organizations)**).
3. Click the export button on a tracker card.

The field receives one heading per stack with one section per player character below it, with the current values and every change (oldest or
newest first, see **Order of the transferred history**, with time and note). It is **overwritten on every transfer** with the history of all trackers of that NPC, so use
a field of its own. An error is shown when no field is chosen, the chosen field was deleted in the Campaign Builder
(or is no editor field any more), the NPC is only a free-text name, or its entry no longer exists.

## Settings

- **Time in the change log** – in-world and real time (default), in-world time with the real time as tooltip, or real time only.
- **Field for the history** – the Campaign Builder character field (type *Editor*) the export writes to.
- **Field for the history (organizations)** – the same for organizations.
- **Order of the transferred history** – changes oldest first (default) or newest first in the exported field.

## Macro API

```js
const api = game.modules.get("fcb-npc-trackers").api;

// NPC and PC: uuid of an actor or Campaign Builder entry, or a free-text name
const tracker = await api.createTracker({ npcUuid: npcActor.uuid, pcUuid: pcActor.uuid });
await api.createTracker({ npcName: "Gulfport Authorities", pcName: "Party" });

await api.setValue(tracker.id, tracker.bars[0].id, 3, "Complimented her dress");
api.openPanel({ npcUuid: npcActor.uuid });

// Stacks
const stack = await api.createStack({ name: "Chapter 2" });
await api.toStack(tracker.id, stack.id, { copy: true });
await api.setActiveStack(stack.id);

// Move a tracker before (or, with true, after) another one
await api.moveTracker(trackerA.id, trackerB.id, false);

// Campaign Builder only: write an NPC's history into the configured field
await api.exportHistory(npcEntryUuid);
```

### Reading trackers from other modules

These two work on every client and need no knowledge of where NPCs and characters come from:

```js
const npcs = await api.listNpcs();               // [{ key, name }]
const trackers = await api.trackersFor({ npcKey: npcs[0].key, actorUuid: actor.uuid });
// [{ id, personal, bars: [{ label, value, steps }] }] – group trackers have personal: false
```

## Notes

- An NPC or PC is either a document – actor or Campaign Builder entry – (`npcUuid` / `pcUuid`) or a free-text name (`npcName` / `pcName`, e.g. the whole party). On the NPC side the entry may be a character or an organization. A uuid always wins over a name; trackers with a manual NPC get their own entry in the panel's NPC filter.
- Tracker data is stored in a world setting (the Campaign Builder keeps its entries in compendium packs).
  Like every world setting it is technically readable by all connected clients; the module's interface is GM only.
- A Campaign Builder setting export does not include the trackers (the transferred history in an entry field does).
- The transfer only changes the chosen custom field. An open Campaign Builder window shows the new text after the
  entry is reopened.
- The panel lives in its own window because the Campaign Builder offers no extension point for its interface.
  In Foundry v14 it can be popped out next to the Campaign Builder window.

## Foundry VTT Hosting

This module is made by the people behind Domla Foundry Hosting:
[managed Foundry VTT hosting from Germany](https://foundry.domla.de/en) for pen & paper groups.
No port forwarding, servers in Germany, support in English and German, and 14 days free to try.
All you need is your own Foundry VTT license. The module does not depend on our hosting.

Auf Deutsch: [Foundry VTT Hosting aus Deutschland](https://foundry.domla.de/)

## License

MIT, see [LICENSE](LICENSE).
