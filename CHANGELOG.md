# Changelog

## 0.9.0 - 2026-12-29

- **Tracker stacks**: trackers are grouped into named stacks. A new sidebar tab (GM only) manages stacks in folders, with search, drag & drop and right-click menus, like Foundry's own directories.
- **One window per stack**; several can be open. The keybinding and the scene control button open the last used stack.
- **Move or copy** a tracker, with its history, into another stack (button on the card).
- **Active stack**: one stack is marked with a star; `trackersFor()` returns its trackers first, so shops and taverns use its values.
- The history transfer to the Campaign Builder covers all stacks of the NPC, grouped by stack name.
- Existing trackers are put into a stack named "Unnamed" on the first start of a GM.
- API: `listStacks()`, `createStack()`, `setActiveStack()`, `toStack()`; `openPanel()`, `openCreateDialog()` and `createTracker()` accept `stackId`.

## 0.8.0 - 2026-12-28

- **Shared Domla look**: panel, tracker cards, create/edit dialog and confirmation now match the shop and tavern modules (heading font, colours for light and dark theme, window header, card and section style).
- The panel names Domla Foundry Hosting at the bottom, like the shop and tavern modules.

## 0.7.0 - 2026-12-26

- **The Campaign Builder is optional**: without it, NPCs and player characters are chosen from the world's actors (or entered as own names). The module is now called "NPC Trackers"; its id and your trackers stay as they are.
- API for other modules: `listNpcs()` and `trackersFor({ npcKey, actorUuid })`, readable on every client.

## 0.6.0 – 2026-11-24

- **Filter by player character**: the panel has a second filter next to the NPC filter that limits the list to one player character; both filters combine. "New tracker" preselects the filtered NPC and PC. API: `openPanel({ pcUuid })`, `openCreateDialog({ pcUuid })`.

## 0.5.0 – 2026-11-17

- **Organizations as NPCs**: Campaign Builder organizations can be chosen on the NPC side of a tracker. They are marked "(Organization)" in the create dialog and the panel filter and show an icon on the card. The history transfer works the same; since the Campaign Builder keeps custom fields of organizations apart from those of characters, a new world setting "Field for the history (organizations)" chooses the target field.
- **Order of the transferred history**: new world setting chooses whether the history export lists changes oldest first (default, as before) or newest first.

## 0.4.0 – 2026-11-17

- **Collapsible cards**: a chevron in the card header collapses a tracker to its "NPC ↔ PC" line and expands it again. The state is remembered per client (client setting `collapsed`).
- **Reorder by drag & drop**: drag a card by its header onto another card (upper or lower half) to move it before or after it; the order is saved right away and also used by the history export. Cards move within their section (shown or set aside). API: `moveTracker(trackerId, targetId, after)`.
- **Transfer the history to the Campaign Builder**: a new button on each tracker card writes the history of all trackers of that NPC (one section per player character with current values and every change, oldest first, including notes) into an editor field of the NPC's Campaign Builder entry. New world setting "Field for the history" lists the Campaign Builder's current character fields of type *Editor*. The field is overwritten on every transfer. A clear error is shown when no field is chosen, the chosen field was deleted (or is no editor field any more), the NPC is only a name, or its entry no longer exists. API: `exportHistory(npcUuid)`.
- **In-world time in the log**: every change stores the world's game time (`game.time.worldTime`) next to the real time and shows it as a date of the world calendar (month names of the system or calendar module). New world setting "Time in the change log": in-world and real time (default), in-world time with real time as tooltip, or real time only. Entries made before this version keep showing the real time.

## 0.3.0 – 2026-11-16

- **Delete log entries**: each log entry has a trash icon next to its heading; after confirmation the entry (and its note) is removed. Current bar values do not change. API: `removeLogEntry(trackerId, logId)`.
- Create/edit dialog is wider and puts the "own name" field on its own line so the selects stay readable.

## 0.2.0 – 2026-11-16

- **Responsive bars**: the bar columns share the width of the window (56–240 px each); labels wrap instead of being cut off, bars of different heights share a baseline so the −/+ controls line up, and in a narrow window the log moves below the bars.
- **Own names**: the NPC and the player character can be a free-text name (e.g. "Gulfport Authorities", "Party") instead of a Campaign Builder entry. New data fields `npcName`/`pcName`, `createTracker({ npcName, pcName })`; existing trackers are unaffected. The dialog no longer blocks when the Campaign Builder has no NPCs.

## 0.1.0 – 2026-11-16

- **Tracker panel** (`Shift+Alt+N` or scene control button): all trackers as cards with side-by-side bars that fill from the bottom, a change log with editable notes, filter per NPC, remove with undo, and a "set aside" section for prepared trackers.
- **New/edit dialog**: choose NPC (searchable), player character and template; rename bars, change steps and colors, add or remove bars.
- NPCs and player characters are read from the Campaign Builder's compendia (all settings), so they are available without opening the Campaign Builder window first.
- Macro API: `openPanel()`, `openCreateDialog()`.
- Project scaffold: manifest (requires World & Campaign Builder ≥ 1.10.1, Foundry v14), CI release workflow, English and German localization.
- Tracker data model with validation: up to 6 bars of up to 12 steps, change log with notes (200 entries per tracker).
- Click rules (set to box, step back on the topmost filled box) and templates (*Sympathy / Antipathy*, *Single bar*), with unit tests.
- Store with GM-only, serialized writes, removal with undo, and an orphan check for deleted Campaign Builder entries.
- Colors are validated before use.
- Public macro API under `game.modules.get("fcb-npc-trackers").api`.
