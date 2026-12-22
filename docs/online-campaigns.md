# Online campaigns (#1391)

A group plays a whole campaign in a room: a scenario, the between-scenario steps, the next scenario, and another night
the rest. Builds on the live game rooms (`docs/live-game-rooms.md`) and the campaign service
(`packages/client/src/campaign/campaign-service.ts`).

## 1. Decisions (Quin, 2026-12-09: A on all six)

1. The host's device runs the campaign, as it runs a game: it holds the `CampaignRecord`, folds each result and answers
   what the rules decide. Every player keeps a copy after each scenario.
2. Any player with the latest copy can host a resume.
3. Each player handles their own hero between scenarios: their own rewards, per-seat choices, deck edits and hero
   switch. The host proposes group choices, and everyone sees them before they lock.
4. A hero belongs to the campaign, not the person: if its player leaves, the host plays it or hands it to someone else,
   and the campaign goes on.
5. The number of heroes is fixed for a run, as offline; hero switches only where the box offers them. Another person may
   take a hero over.
6. Each player's device counts the campaign for the hero it played.

Out of scope: Epic Multiplayer and Civil War Competitive campaigns.

## 2. What exists

- A run is a `CampaignRecord` in one device's IndexedDB. `launchConfig(record)` builds the composed issue's
  `SessionConfig` (players from `record.seats` in seat order, `campaignId` / `campaignNodeId`, the run's own packs). A
  finished game is folded into the record by the Aftermath. Between-game questions carry
  `CampaignPendingChoice.chooser`: `eachSeat`, `group` or `firstPlayer`.
- A room's host device runs the game and streams its log; every seat replays it. A table plays games one after another
  (a rematch is a new admission, `TableInfo.gid`). Room seat n is engine player `p<n>` (`seatMappingOf`). `startGame`
  in `platform/room.ts` starts any `SessionConfig` as the room's game. The room closes 12 hours after the host's last
  message.
- The room is a relay: no campaign state is stored on Cloudflare, so all of this stays on Workers Free.

## 3. Phases

1. **Host a campaign scenario in a room.** The host picks Campaign in the room's mode picker and one of their runs. The
   lobby shows the run and its heroes as the seats (no deck picker: decks are the run's). Guests take a hero. The host
   opens the Briefing for the room, answers its questions and starts the issue in the room. The host's own Aftermath
   folds the result as offline and sends the updated record to the room; guests can read the campaign log from it. The
   next issue starts at the same table.
2. **Each player handles their own hero.** `eachSeat` choices go to that hero's holder; deck edits and hero switches
   are made on the holder's device and sent to the host, which checks and applies them. `group` choices are proposed by
   the host and shown to every seat before they lock; `firstPlayer` goes to the first player's holder.
3. **Copies and resuming.** Every seat stores the copy as a run of its own, marked as an online copy (its seat, the host,
   the record's revision). The room's copy carries pack references, not pack contents (§4.1), so a stored copy rebuilds
   its packs from the installed ones and needs the full packs sent once before it can host a resume. Continue online from any up-to-date copy opens a new room with the run's heroes waiting;
   a stale copy is told which revision is newer. Each device counts the run for its own hero (decision 6).
4. **Your hero comes back to you** on any device that syncs (#1481, section 7): a returning player's device takes its
   hero's seat without the host.

## 4. Phase 1 design

### 4.1 Room protocol (`packages/sync-worker`)

- `LobbySettings.campaign?: LobbyCampaign`, set by the host with `lobby-set` on a standard room (refused on Epic and
  Competitive): `{ runId, campaignId, name, issue?, finished?: true, heroes: string[] }`, display only, opaque to the room beyond size
  limits (strings at most 80 characters, 1 to 4 heroes; refusal `campaign`). While it is set, the room's seat count is the number of heroes. `issue` is the next issue's name (or a "chosen
  in the Briefing" label); its absence means unknown, never finished. Only `finished: true` marks a run that has ended.
- `campaign-copy` (host to room): `{ runId, rev: number, record: string }`: the run as JSON with its embedded packs
  replaced by `{ id, version, name }` references (guests rebuild them from their installed packs, which the lobby's mods
  check guarantees). The host checks the encoded message against the `start` cap first and never sends a copy over it
  (the lobby says the log is too large to share). Rate limited: a burst of 4, then one every 5 seconds.
  The room keeps the latest one per room (a higher `rev` replaces it, a lower or equal one is ignored), relays it to
  every participant, and sends it after `welcome` to anyone who joins later. Dropped when the host clears the
  campaign (`settings: { campaign: null }`; a `lobby-set` that omits `campaign` keeps it, as for other settings).
- The guest's room worker exposes it as `RoomState.campaignCopy: { runId, rev, record } | null`.

### 4.2 Client (`packages/client`)

- `live/campaign-room.ts` (plain logic, tested): the seats of a run (`label` the hero's name, `player` `p<n>`), the
  `LobbyCampaign` summary, the mods a run needs (its carried packs), and the checks before a start (every hero held, the
  record still the one the lobby names).
- Host flow: the mode picker's fourth tile, Campaign, opens the run shelf in a pick mode; the chosen run is bound to the
  room (`settings.campaign`, the seats). The lobby's Start becomes "Open the Briefing", which opens the Briefing in room
  context; its Open button starts the issue through `startGame(launchConfig(record))`. After the Aftermath the host
  lands back in the room lobby with the next issue named.
- After every fold the host sends `campaign-copy`. Guests get a "Campaign log" button in the lobby and the pause menu
  that opens the campaign log read-only from the copy.
- A guest's own room save keeps `campaignId: null` in phase 1 (the run is not theirs until phase 3).

### 4.3 Checks

Unit tests beside each module; worker tests for the settings and the copy relay; one e2e spec: host and guest play a
campaign issue's start in a room, the host folds and the guest reads the copied log. Screenshots at the usual sizes plus
Pixel landscape.

## 5. Phase 2 design

Goal: after a scenario, each player handles their own hero on their own device while the host stays the only device that
runs and writes the campaign (decision 1). Nothing here adds a second writer: guests send requests, the host checks them
with the same `CampaignService` calls it uses offline, and the room only relays.

### 5.1 The steps today

- **Aftermath (after a game).** `AftermathFlow` folds the result (`fold`), then runs the afterGame step list. Each pending
  question is a `CampaignPendingChoice` (`chooser`, `seatNumber`, `options`, `min/maxSelections`, `source`, `exclusive`,
  `random`). `eachSeat` choices ask one seat at a time in seat order (rewards, an obligation draw, a collection pick or a
  dealt hand: AoA, Mojo, Mutant Genesis, Shadowland, Sinister Motives, Rise of Red Skull, GMW). `group` choices have
  `seatNumber: null` (the fne.ts playthrough and flip, Mojo's less-picked pick, GMW
  Balanced, Next Evolution). No shipped definition sets `firstPlayer` as a campaign chooser yet; the type allows it.
  The screen groups answers into `AftermathChoiceGroup` columns (`decideForSeat`, `readyToCommit`) and commits them
  with `answerForPending`; `exclusive` choices (one printed copy) make a seat's pick change what later seats see.
  Then the summary, and the destination (`postFoldDestination`: finale, campaignLost or summary).
- **Between scenarios, per seat.** `setSeatDeck` (deck edit, identity locked), `setSeatRewardIncluded` (a reward in or out
  of the deck), `switchSeatHero` (only a `HeroSwitchOffer` the box made), `optIntoDeckFreeze`. All refuse while
  `record.attempt` is set and write with `putIfUnchanged`.
- **Briefing (before a game).** Pending choices of the beforeGame list (villain, modulars, roles, setup variants, playthrough),
  `setEasierStart`, `setSetupVariant`, `setIssueModes`, then `compose` and `launchConfig`. These are group-wide today and
  stay with the host in phase 2, except `eachSeat` choices in that list, which use the same prompt path as 5.3.

### 5.2 Rules of the phase

- The host's device runs the steps, in the order it runs them offline. Guests never call the service or hold a writable record.
- A prompt is addressed to a seat (`seatNumber`) and answered by whoever holds that seat now (the room knows the holder).
  The host's own seats are answered on the host's screen.
- Group choices and the host's own pending question are shown to everyone first (a proposal), then lock. Seats can mark
  "fine" or "wait" on a proposal; this is advisory. The host presses Lock (nothing locks by itself on a timer).
- The hero count and identities cannot change. A deck edit keeps the identity (MC10 p. 3); a switch is only offered where the
  box offers it, and the host refuses any other.
- Sealed values (`sealedSlots`, random draws) are never put in a prompt or a proposal: only options the rules show the seat.

### 5.3 Room messages (`packages/sync-worker/src/room-protocol.ts`)

All carry `runId` and the record `rev` they were made against, are size capped and rate limited like `campaign-copy`,
and are opaque JSON to the room beyond that.

- `campaign-between` (host to room, kept latest per room, relayed to all and to later joiners): the between state:
  `{ runId, rev, step: "aftermath" | "edit" | "briefing" | "done", prompts, proposals, locked }`. `prompts` lists the open
  per-seat questions (a `CampaignPendingChoice` for that seat, minus anything sealed). `proposals` lists open group
  choices with each seat's mark. It is the only thing a guest renders.
- `campaign-answer` (guest to host): `{ seat, key, picked }` for a pending choice (`key` = `campaignChoiceKey`).
- `campaign-edit` (guest to host): `{ seat, kind: "deck" | "reward" | "switch" | "freeze", payload }`. A deck payload is
  the same `RoomDeck` shape `seat-deck` uses; `switch` names the offered identity.
- `campaign-mark` (guest to host): `{ seat, proposalKey, mark: "fine" | "wait" }`.
- `campaign-result` (host to the asking seat): `{ ok } | { refused: "stale" | "not-offered" | "illegal" | "not-yours" }`
  with a reason line. The room stamps `seat` from the sender's seat and drops a message from a non-holder
  (refusal `campaign`), so a guest cannot answer for another seat.
- Done is a `campaign-between` with `step: "done"` followed by the usual `campaign-copy` at the new `rev`. The host's next
  step is `startCampaignIssue`, as in phase 1.

### 5.4 Host and guest screens

- Host: the Aftermath and Briefing run as offline, with two changes. A seat held by a guest shows as "waiting for
  <name>" (not a pick column) until its answer or an edit arrives; the host's `fold`, `answerForPending` and
  `setSeatDeck` calls take the guest's validated request as input. Every change republishes `campaign-between`.
- Guest: a "Between scenarios" page in the room (a Lit page over the lobby, not the host's Aftermath). It shows the
  result summary from the copy, the guest's own prompt with the printed text and options, their deck edit and
  switch controls, the other seats' status (done, deciding, away), and open group proposals with Fine/Wait. When it is
  not their turn (an `eachSeat` question for an earlier seat) it shows that seat's pick read-only.
- Seat order stays strict for `eachSeat` choices that are `exclusive` (a pick changes what later seats see). For other
  `eachSeat` choices the host may open every seat's prompt at once, since answers do not depend on each other.

### 5.5 Away seats, timeouts

- A seat is away when its holder is disconnected (the room's roster). The host sees "Answer for <hero>" and "Hand to
  <player>" on that seat. Answering uses the room's `take-over` / `give-back` seat flow; handing over uses `seat-assign` for a
  waiting player. Everything the away seat already answered stays.
- A guest who returns before the host acts gets the latest `campaign-between` after `welcome` and sees their prompt.
- No automatic timeout in phase 2. The step waits; the lobby shows who is holding it up. The room's 12 hour idle close
  still applies. If the host disappears the room cannot continue (phase 3: any up-to-date copy can host a resume).
- Stale edits: a request with an old `rev` is refused `stale` and the guest's page reloads from the latest state.

### 5.6 Build tasks (separate files, so agents do not overlap)

1. **Protocol and relay.** Add the five messages, caps, rate limit, seat stamping, the stored `campaign-between`, and
   worker tests. Files: `packages/sync-worker/src/room-protocol.ts`, `room-protocol.test.ts`, the room Durable Object
   file and its test. Agent: netcode.
2. **Between-state model (plain logic).** `BetweenState` (prompts, proposals, marks), building it from the host's
   pending choice and `AftermathChoiceGroup`, stripping sealed values, validating an incoming answer or edit (`offersAnswer`,
   seat holder, `rev`, the offer for a switch). Files: new `packages/client/src/live/campaign-between.ts` and its test.
3. **Host driver.** Feed guest answers and edits into `AftermathFlow` / `CampaignService` for held seats, publish
   `campaign-between` on every change, `campaign-result` replies, away-seat answer and hand-over. Files: new
   `packages/client/src/live/campaign-between-host.ts` and test; a small seam in `scenes/campaign/aftermath/flow.ts` and
   `scenes/campaign/aftermath/screen.ts` (only an agent that owns these two files).
4. **Guest client link.** Expose `RoomState.campaignBetween`, send answers, edits and marks, track pending results.
   Files: `packages/client/src/platform/campaign-room.ts` (the other agent's files in phase 1 must be merged first),
   the room worker's state file.
5. **Guest page (Lit).** The "Between scenarios" page, its model and styles, Spanish text. Files: new
   `packages/client/src/views/campaign-between/` and `packages/client/src/router/` entry for it. Agent: lit-expert.
6. **Host screen additions.** "Waiting for", Answer-for and Hand-to controls in the Aftermath and the lobby seat rows, and
   the Lock button for proposals. Files: `packages/client/src/scenes/campaign/aftermath/page-model.ts` and its Lit page,
   `scenes/room/` seat rows. Agent: lit-expert, after 3.
7. **E2e and screenshots.** Host and one guest finish an issue, the guest picks a reward and edits a deck, the host locks a
   group choice; plus an away-seat case. Files: `packages/client/e2e/online-campaign-between.spec.ts`. Sizes `se`,
   `pixel`, `tablet-portrait`, `tablet`, `desktop` and Pixel landscape for the guest page.

Order: 1 and 2 in parallel, then 3 and 4, then 5 and 6, then 7. Phase 2 does not change the copy format, so phase 3 can
start from the same `campaign-copy`.

### 5.7 Open questions for the owner

1. **Group choice lock.** The host presses Lock after seeing the marks.
   - A (recommended): the host locks; Fine/Wait are advisory.
   - B: it locks only when every seat has marked Fine.
   - C: the host locks, and a Wait stops the Lock button for 10 seconds.
2. **Parallel prompts.** Non-exclusive `eachSeat` choices (a reward each, a hand each).
   - A (recommended): ask every seat at once; exclusive ones stay in seat order.
   - B: always in seat order, as offline.
3. **Away seat.** When a holder is away at a prompt.
   - A (recommended): the step waits, the host may answer or hand the hero on at any time.
   - B: after 5 minutes the host is offered the answer automatically.
   - C: a seat's default answer (decline or the first option) applies after a timeout.
4. **Deck edits by guests.** Hero decks are the host's record.
   - A (recommended): a guest edits their own deck and it applies when the host accepts after a legality check.
   - B: the host must also approve each edit in the UI.
5. **Seeing other seats' picks.**
   - A (recommended): everyone sees every seat's prompt and answer, as at one table.
   - B: a seat's pick stays private until the group choice locks.

## 6. Phase 3 design

Goal (#1432): after a scenario, every seat holder keeps a copy of the run on their own device, and any one of them who
holds the latest copy can open a room from it and carry on (decisions 1, 2 and 6). Nothing here adds a second writer to
a live room: the room still has one host that writes the run. A copy is read-only until someone hosts a resume from it,
and the room stays a relay (no new Cloudflare rows; §6.3).

### 6.1 What exists today

- **The room's copy (phase 1).** After every write the host's `createCopySender` (`live/campaign-copy-sender.ts`) sends
  `campaign-copy { runId, rev, record }`: `campaignCopyOf` (`live/campaign-room.ts`) with `rev = record.revision` and the
  projection (`projectedCampaignRecord`: the whole log, each carried pack cut to `{ id, version, name }`). The room
  (`game-room.ts` `campaignCopyIn`) keeps the highest `rev` per run in one storage row, relays it to everyone and sends it
  to a joiner after `welcome`. `live/campaign-resync.ts` re-publishes it when a host reconnects or reloads.
- **What a guest does with it.** `RoomState.campaignCopy` is read in memory for the read-only Dossier
  (`readRoomCopy`, `fromRoom`), `scenes/campaign-between/copy-rewards.ts` and the lobby. Nothing is stored on the guest's
  device, and a guest's own room game save keeps `campaignId: null` (`live/room-continue.ts`; stats narrow to the seats a
  device held through `RoomPlayRecord.mySeats`, `mySeatsOf`).
- **The token.** `CampaignRecord.revision` and `writeId` are a device-local write token: the storage stamps both on every
  write (`stampedWrite`), and sync and exports strip them (`withoutLocalToken`). The copy's JSON still carries the host's
  values, because the projection keeps them. A guest that stored the record through the storage would get its own
  counter, so today's `rev` means nothing once a second device writes the run.
- **Hosting a run (phase 1).** `hostCampaignRun(runId)` loads a run from this device's storage, checks its mods are
  installed and binds it to a room (`settings.campaign`, one lobby seat `h<n>` per hero). `startCampaignIssue` starts
  the composed issue (or picks up the issue's game already on this device).
- **Packs.** The copy carries pack references only. `hydrateCampaignRecord` swaps each for the installed pack of the same
  id and version. The lobby's mods check means every seat holder has them installed when they join, so §3's "full packs
  sent once" is not needed: a copy is hydrated when it is stored. A copy that cannot be hydrated (a pack missing or at
  another version) is kept but cannot host until that pack is installed (`needsPacks`).
- **Sealed values.** The stored log is complete, with the contents of sealed hidden fields (`LogValueSeal`; the runner
  hides them from the rules' views, not from the record). The phase 1 projection does not call `sealCampaignLog`, so
  guests already receive them in the copy. A guest that can host needs them (a game reads them through
  `CampaignLogView.hidden`), so they stay in the copy; no screen reads them for a guest (question 4).

### 6.2 Rules of the phase

- **A copy is a `CampaignRecord`** in the guest's own `mc-campaigns` store, with a new optional field
  `online?: OnlineMark` (additive, no `recordSchema` bump for the shape; see 6.6 task 2 for how an older build treats it):
  `{ role: "copy", stamp, runId (= record.id), hostName?, seatNumber?, receivedAt }`. The run id is the record id, so
  there is one copy per run per device. It appears in the guest's campaign list with an "Online copy" chip, opens the
  read-only Dossier (the same page as `fromRoom`, from storage), and has one action, Continue online. It cannot be
  played offline: every `CampaignService` write path refuses a record whose `online.role` is `copy` (`read-only-copy`),
  and the list never offers Continue, the Briefing or a deck edit for it. No offline fork can be made from a copy. A
  device that already holds the run as its own record (same account, second device, or the original host) never stores
  a copy over it: it only compares (6.5).
- **Who keeps one.** A seat holder, while the room is bound to the run. The device stores the room's copy once it has
  been quiet for 3 seconds (a fold and the steps after it publish many revisions), and again when the room closes or the
  guest leaves, if a newer one is waiting. Watchers and empty seats store nothing. A guest replaces its stored copy only
  with one that is equal to it or descends from it (6.2 stamps); it never silently replaces one with a diverged line.
- **The stamp, the portable "which copy is newest".** `revision` is local, so the comparison needs an identity that
  survives a change of host. A stamp is `{ branch, rev, writeId, recent, ancestry, legacy? }`: `branch` a line of writes
  by one host (the run's own id for the original line, a random id for a resumed one), `rev` a counter on that line,
  `writeId` the id of the write at that revision, `recent` the line's latest writes, newest first, as `{ rev, id }` with
  `id` the first 8 characters of that write's id (at most 24, the head being this write), `ancestry` the lines this one
  grew out of, newest first, as `{ branch, atRev, id, recent? }` (the ancestor's short write id at `atRev`; at most 32; the first, newest entry also carries the ancestor line's last 8 writes as `recent`), and
  `legacy: true` for a stamp derived from a run with no line (below). Bytes: a recent entry is about 29 bytes, so a full
  list is about 700, the first hop's 8 add about 230, and the longest `campaign-have` (24 recent, 32 ancestry, uuid
  branches) about 3.7 KB, inside the 4 KB message cap. The room keeps a have in a 1,536-byte socket attachment budget and
  trims to fit in a fixed order: the first hop's `recent`, then the oldest ancestry entries, the oldest recent writes only
  after that. A trimmed stamp can only make the other
  side read a copy as diverged, never as ahead or behind.
  - **The portable line.** `revision` and `writeId` are a device-local token (sync re-stamps them on every apply), so
    a stamp never reads them once a run has a line. Every run record carries `line: { rev, writeId, recent }`, a counter on
    the run's line of writes, plus `recent`. The storage's own write paths (create, put, putIfRevision, setStatus) advance
    it: `rev` is the replaced row's `line.rev` (or its `revision` for a row with no line yet) plus one, `writeId` is the
    new write's id, and `recent` is the new write followed by the replaced row's `recent`, cut to 24 (a row with no line
    starts it with the new write only). A sync apply or a save-file import carries it verbatim, so two devices holding the same synced
    row read the same stamp whatever their local revisions are. The field is additive; an older build keeps it as an
    unknown field (an older build also writes the row without advancing the line, so a run it wrote reads as unchanged
    until a newer build writes it again). A compensation write (`putIfRevision(before)`) is a write like any other: it advances the line, never rewinds it.
    The cost: a write that changes no content still changes the row's synced hash (the line advanced).
  - A run with no `online` mark has the stamp `{ branch: id, rev: line.rev, writeId: line.writeId, recent: line.recent,
    ancestry: [] }`.
  - **Legacy runs (no line).** A row written before `line` existed has no proof of how its history relates to another
    device's. Its stamp is `{ branch: id, rev: revision, writeId, recent: [], ancestry: [], legacy: true }` (a fixed
    `"legacy"` write id when it has none, so the Worker's non-empty check holds). Nothing is migrated at bind: the host never raises a legacy line
    above a guest's stamp, because a stale backup on the host and a genuinely later run on a guest are indistinguishable
    from the counters alone, and raising the host would let the older copy overwrite the only advanced one. A legacy stamp
    is `equal` only to the same branch, rev and write id, and `diverged` from every other legacy stamp and from any stamp on
    another branch. A run gets a real line on its first write after this change: `rev` continues from the local
    `revision` plus one, and `recent` holds the new write followed by the host's own previous write, `{ revision,
    short(previous writeId) }`, exactly the write the legacy stamp it published names (nothing is seeded when the row had
    no write id, or is a promotion from before lines). So a guest that stored the legacy copy reads the host's first
    line stamp as `ahead` of it and takes the new copy as an ordinary catch-up, instead of being stuck on "diverged". A
    legacy stamp from another device (the same revision, another write id) is not in that list and stays diverged.
  - Hosting a resume from a copy promotes it (the host's device only, when the room is bound, not before, and only a
    copy whose status is `active`): the mark becomes `{ role: "run", branch: <new random id>, parent: <the copy's
    stamp> }` and the promotion write sets `line` to the parent's `{ rev, writeId }` with an empty `recent` (the parent's
    writes are the parent's). A line equal to the parent's means no write since, so a promotion that came to nothing
    leaves no new line and the stamp is the parent's (legacy flag included). After n writes the line is `{ rev:
    parent.rev + n, writeId: <the last write's id>, recent }` and the stamp is `{ branch, rev: line.rev, writeId:
    line.writeId, recent: line.recent, ancestry: [{ branch: parent.branch, atRev: parent.rev, id:
    short(parent.writeId), recent: <the parent's recent, first 8> }, ...parent.ancestry] }` (only the first entry keeps
    `recent`, so the stamp's size stays bounded).
  - Every `rev` on a campaign room message (`campaign-copy`, `campaign-between`, the requests' `rev`) means the stamp's
    `rev`, which for an unresumed run equals today's `record.revision`. For a resumed one it continues the counter from
    the copy it grew from, so it keeps growing across a change of host.
- **Comparison.** `compareStamps(a, b)` answers `equal | ahead | behind | diverged`, and claims an order only when a
  write both lines contain proves it. Anything unproven is `diverged`, never ahead or behind (a fork of one synced run,
  a copy older than the window, a stamp without lineage). Two devices that start from one stamp and each edit on their
  own therefore read as diverged whatever their lengths, where counting `rev` alone would call the longer one ahead.
  - Same branch, rev and write id: `equal`. Two legacy stamps, or a legacy one against another branch: `diverged` unless
    equal in that sense. A legacy stamp against a line stamp of its own branch is ordered by that line's `recent` like any
    other (the first write of a line holds the legacy write it replaced).
  - Same branch: `ahead` when `b`'s `{ rev, id }` is in `a`'s `recent` (and `a.rev > b.rev`), `behind` the other way
    round, else `diverged` (the same `rev` with another write id included). A copy more than 24 writes behind is outside
    the window and reads as diverged. A diverged copy does not catch up by itself: only the conflict prompt's Replace (6.5)
    clears it.
  - Another branch: `ahead` when `a`'s ancestry holds `b`'s branch at exactly `b.rev` with `b`'s short write id, or,
    for the first (newest) entry, at a later rev whose carried `recent` (the ancestor's last 8 writes) holds `b`'s
    `{ rev, id }`: a catch-up across a promotion (a copy a few writes behind the copy the host resumed from) is proven.
    `behind` the other way round, else `diverged`. A copy more than 8 writes behind the resumed copy, or behind a deeper
    hop (a later entry names the ancestor's tip only), is outside what the stamp proves and reads as diverged.
    `newestHolder(holders)` takes `{ id, stamp | null }[]` and answers who holds the newest line, who is behind, who is
    diverged from it and who holds nothing. Both are pure functions in one module with no imports from the room, the
    storage or the DOM, so host migration (#884) reuses them as they are.
- **Resume.** Any seat holder whose copy is not behind the room's may host. A copy that is behind some other seat
  holder's (6.3, `campaign-have`) is told so before it can start: the table either continues from the newest holder or
  the host picks a line (6.5). A resume never writes a line that another holder has a newer descendant of unless the
  host confirms it.
- **Heroes.** The hero count and identities are the run's (decisions 4 and 5). A copy remembers the seat its device
  held (`online.seatNumber`, the last seat it held in a bound room). A device that joins a room bound to a run it holds
  asks for that seat again if it is free (`seat-request`, an existing message). The host's lobby shows, per seat, who
  asked and who held it last time, and can assign any seat to anyone (`seat-assign`, as in 5.5). Without sync the
  match is by device; with it, by player (section 7).
- **Stats and progress (decision 6).** Counting stays derived from what the device played, never stored twice:
  - A game counts for the seats the device held (`RoomPlayRecord.mySeats`), as for any room game. Phase 3 adds an
    optional `RoomPlayRecord.campaign?: { runId, nodeId }` on the guest's finished copy of the game, for attribution
    and for the check below. The save's `campaignId` stays `null` (the engine and `activeAttemptGamesOf` read it to
    find a run's own games).
  - A campaign result (a won campaign for unlocks and achievements, `progression/unlocks.ts` reads `won` rows) counts on
    a device from a copy row only if the device holds a finished game with `roomPlay.campaign.runId` of that run and a
    seat of its own in it. A copy stored by a seat holder who never played counts for nothing. A resumed run on the new
    host's device counts the same way, for that device's own seats.
  - `adjusted` stays sticky: the copy carries it, and a copy of an adjusted run earns nothing, as the original does.
- **Copies stay on the device (device sync).** An online copy (`online.role === "copy"`) is never synced (the owner's call,
  2026-12-10). It is left out of the sync snapshot, so it is never pushed; an incoming copy row is ignored on apply (none
  can exist from this build on, but an older build's is still refused); and a remote delete never removes a held copy. Each
  device's copy comes from the table (the keeper and `storeCopy`, whose rule is the only one that replaces a copy), so there
  is nothing to converge, and no copy is replaced or lost to another device's without the player choosing (the conflict
  prompt's Replace). Two devices of one player holding diverged copies of a run keep both, whatever their clocks or fork
  lengths. A copy missing from the snapshot is not a deletion: the sync engine reads a missing key as a delete only for a key
  it synced before, and a copy is never synced. A promoted run (`role: "run"`) and an ordinary run sync as before. An
  incoming own run replaces a local copy of the same run only when its stamp is equal to or ahead of the copy's
  (`compareStamps`); a run that is behind or diverged leaves the copy alone (the player can still Replace it from a table or
  delete it, and the own run stays on its device and in the cloud, so nothing is lost silently). Sync's `apply` reports such
  a key as kept (only for an incoming own run; an incoming copy row an older build left in the cloud is reported separately, as ignored),
  and the engine records the remote version as seen but not held (an entry marked deleted), so a kept key is never read as "synced
  and now gone" and never turns into a pushed delete. A kept entry also carries `kept`, so the engine can tell it from a remote
  delete; an ignored copy row is recorded the same way without it, so it is settled and never pulled again. A kept key is looked at
  again when the remote record changes, and when the copy is gone (deleted or replaced: `LocalSaveData.keptKeys` no longer lists
  it): the engine then lowers its saved cursor to that record and forgets the key as seen in the same step, so a pull that fails
  still starts from there next time and the run is never lost. The run then applies as a run this device lacks, or goes through the
  keep check against the replacement. **The engine, not the flag, keeps a promoted run from pushing over the cloud's.** The guard is narrow on purpose: it applies
  only to a campaign run on both sides (`db:mc-campaigns:campaigns:<id>`) where either row is a promoted run
  (`online.role === "run"`, local or remote, so an original host's ordinary run against another device's promoted fork is guarded
  too) and this device has changed its row since its entry, or already holds it back (`against`), and where either row
  carries a portable line. `#guardRun` then compares the stamps (`compareStamps`): local ahead pushes, local behind applies, equal
  does nothing, and a diverged or unproven pair is kept apart: no push, no apply, and an entry that records the cloud run's stamp
  (`SyncedEntry.against`) and the local hash, so no round re-pulls or loops on it. It is compared again when the cloud's run moves
  or this device writes the row; a local write pushes only once it is ahead of the stamp it was held against, and a delete of the
  cloud's run puts a held row back, whichever of the two rows was the promoted one (an original host's ordinary fork survives and is uploaded when the cloud's promoted fork is deleted). A held row stays guarded even if the cloud's run is replaced by an ordinary one, so only a proven order applies over it. This covers every path to a promoted row that never met the cloud's run (delete then store then
  promote, an import then a promote, a promote before the first sync). **Every other pair (two ordinary runs, or a row this device has not changed) takes the sync path it had before online
  campaigns:** apply when this device's row is unchanged since its entry (so a device that is simply behind, however many writes
  behind and with or without a line, just applies), and the engine's existing conflict handling (a later stamp wins, a tie keeps this
  device's) when both changed, including two offline edits of two ordinary runs. An unchanged local row applies even a diverged promoted remote: nothing was
  edited here, so it only catches up and no work is lost. An ordinary run can never be proven ahead of a promoted fork on another
  branch (an ordinary stamp has no ancestry), so an edited ordinary run against a diverged promoted fork is always kept apart,
  whichever clock is later. A held row whose local row is gone (deleted, or an import
  without it) is not a local delete: the engine forgets the key as seen (lowering its cursor like a released kept copy), pushes
  nothing, and the cloud's run comes down later as one this device lacks. **A copy kept against an own run in the
  cloud cannot be promoted from here either:** sync marks the copy row (`online.cloudRun: "held"`, written without a new
  revision or line, so it skips `stampedWrite` on purpose), `promoteCopy` answers `cloud-run`, and Continue online and the host
  bind say "Your own run of this campaign is on another of your devices. Continue it there, or replace this copy from a table."
  That flag is a UI hint and a first line of defence, nothing more. A replaced or newer copy carries it on as `recheck` (still
  refused) until the next sync looks again; a copy deleted or replaced by an own run loses it with the row. A stale flag is
  cleared at the end of every successful sync for any copy whose key holds no `kept` entry (the cloud's run was deleted, never
  seen, or the space changed), and by `settleCloudRuns()` in one transaction when syncing stops (unlink, delete cloud data). An
  import turns `held` into `recheck` (sync's memory is forgotten by an import; the next sync decides afresh, and clears it if no
  cloud run is held against the copy). A local backup (export) does
  include copies, as the player's own file; an import stores each copy by `storeCopy`'s rule: it never replaces an own run or
  a newer or diverged copy, a copy the device holds that the file lacks stays, a file's own run replaces a held copy unconditionally (an import is the player's own
  file, where sync replaces only an equal or older copy), and copies past `MAX_ONLINE_COPIES` are skipped. The import returns how many copies it kept out and skipped (`ImportOutcome`).
- **Single player and offline.** The copy keeper, the comparison and the room's `campaign-have` are reached only
  through `platform/campaign-room.ts`, which is imported lazily from a room screen, so a device that never goes online
  loads none of it. The one change that is not lazy is the read-only guard in `CampaignService` (a field check) and the
  list's chip. A run with no `online` field reads, writes and syncs exactly as before.
- **Privacy and caps.**
  - A guest's copy carries what the room already carries: the full log (every seat's deck, rewards, hidden and sealed
    values, the seed and rng), the packs hydrated from the guest's own install, and `hostName` (the room's display name,
    at most 80 characters). It carries no room code, no account or client id, no chat, and no other player's name.
  - The copy is at most `MAX_LOG_BYTES` (the room's one-message limit; a run over it is never shared, and so no copy
    reaches a guest, as in phase 1). A device keeps at most 20 online copies; the 21st is not stored, and the lobby
    tells the player to delete one in the campaign list (nothing is removed automatically).
  - A copy does not sync (see "Copies stay on the device"). The stamp inside it is portable and a backup strips the local
    token as for any run.

### 6.3 Room messages (`packages/sync-worker/src/room-protocol.ts`)

`campaign-copy` and `campaign-between` keep their shape; only the meaning of `rev` changes (the stamp's rev, above), and
the room's compare stays "a higher `rev` replaces". One message is new:

- `campaign-have` (seat holder or host to room, relayed to everyone): `{ runId, stamp: { branch, rev, writeId, recent?, ancestry, legacy? } |
  null, seatHint?: string }`. `stamp: null` means no copy of this run. The room stamps the sender (`from`), keeps the
  latest one per participant (no storage row), sends the kept ones to a joiner after `welcome` (the host included), and
  forgets a participant's when they leave or release their last seat (the host's stays while they are connected). The
  kept copy lives in the sender's socket attachment, so it survives hibernation: a woken room rebuilds the map from the
  attachments of the sockets that are still open. An attachment is capped at 2,048 bytes and shares it with the
  participant record, so the stored copy's first-hop `recent` goes first, then its `ancestry` oldest first, to fit (the relayed message is always
  whole; only a replay after a wake can carry the shorter ancestry), and a have that does not fit even with none is
  relayed and kept in memory only. When the room drops a have it tells everyone with `{ runId, from, stamp: null, gone:
  true }`: forget `from`'s have (an older client that ignores `gone` reads it as "holds nothing", which is also true).
  Only while the lobby names the run and only for a stamp whose `runId` matches; a mismatch is refused `campaign`.
  Caps: strings at most 80 characters (`MAX_CAMPAIGN_CHARS`), `seatHint` a seat id `h<n>`, ancestry at most 32 entries,
  the whole message under 4 KB; a burst of 4, then one every 2 seconds. Sent by a device after `welcome` in a bound room
  and again whenever its stored copy changes.
- No new message moves a copy between guests: a device that is behind catches up from the host's relayed
  `campaign-copy`. A copy held by a guest but not by the host (the host is behind) is not sent through the room: the
  holder hosts instead (6.5), which keeps the room a relay and the rows within the free plan.

### 6.4 Screens

- **Campaign list and Dossier (own device).** A row for a copy shows the "Online copy" chip, the host's name and the
  seat the player held. The Dossier is read-only (no edit, no Briefing, no offline Continue), with Continue online as the
  one action. Both are owned by the existing campaign list and Dossier models; a copy needs no screen of its own.
- **Continue online.** From a run or a copy: opens the room set-up as a host (the phase 1 flow: a room, then
  `hostCampaignRun`, here with promotion), with the run's heroes as seats, waiting. A copy that needs packs says which.
- **Lobby, host side.** A "Resume" panel under the campaign summary: per seat, who holds it and what that device's copy
  is (up to date, catching up, newer than yours, different from yours, none). Start is blocked while a holder's copy is
  newer or diverged until the host chooses (6.5). A "Hand the table to <name>" button explains that the player with the
  newest copy opens the room (it does not move the room).
- **Lobby, guest side.** The guest's own status line ("Your copy is up to date", "Catching up", "Your copy is newer than
  the table's: ask <host> to hand you the table", "Your copy differs from the table's"), a button to take the seat the
  device held last, and the existing Campaign log.
- **Conflict prompt (guest).** When the host picks another line over a guest's diverged copy: "Replace your copy from
  <date, issue> with the table's?" with Replace and Keep mine (leave the room, copy untouched). Replace is one atomic storage step, never delete then
  store: `replaceCopy(runId, expected, record, mark)` replaces the row in a single transaction only if it is still the
  copy whose stamp the player agreed to discard (`expected`), and never replaces a run the device holds. The table's
  copy is validated and hydrated first (right run, hostable by this build, within `MAX_LOG_BYTES`), the seat is checked
  again after the storage is read, and success is reported only after the commit; on a quota error, a changed row, a
  lost seat or a refused record the old copy stays as it was.

### 6.5 Edge cases

- **Equal revision, different content (diverged).** Two lines grew from the same ancestor (two rooms resumed from the
  same copy, or a lost last write). No device overwrites on its own. The host's panel offers "Continue from my copy" or
  "Continue from <name>'s": the second is the same as handing the table to them. After the choice, every holder with a
  diverged copy gets the conflict prompt before its copy is replaced; Keep mine drops them from this table (they still
  hold their copy and can host it).
- **A copy older than the room's.** The device stores the relayed copy over it (it is `behind`, so the new one descends
  from it). Nothing is asked.
- **A copy newer than the room's** (the host is behind: it lost a write, or hosts from an older copy). The room's copy
  is not touched; the host sees the holder and cannot start without a choice. Recommended path: the holder hosts a new
  room from their copy and the others join it, taking the heroes they held; the old room closes (its 12-hour idle close
  also applies). Continue anyway needs a confirmation that names what is lost (the issues the newer copy has).
- **A player with no copy.** A new seat holder in a bound room gets the copy as the first one stored. A seat holder who
  cannot store it (the cap, storage full, a refused write) still plays; the lobby says no copy is kept and why. A
  watcher keeps nothing.
- **A copy that cannot host.** Missing packs, an unreadable `recordSchema` or a log from a newer build: Continue online
  says why; nothing else of the copy is affected.
- **Host promotes, nobody joins.** Nothing is written beyond the promotion: until a real write the stamp is the
  copy's own (6.2), so the original line is not displaced.
- **A resume while the saved step is mid-way.** The run is resumed at the step the record shows. A folded run with
  open after-game questions resumes in the Aftermath as it does after an offline reload; the host driver rebuilds the
  room's `campaign-between` from the record. The phase 3 agent checks that every step of 5.1 can be rebuilt from the
  record alone and files what cannot.
- **A game cut off mid-scenario.** The copy is the campaign, not the game: the in-progress game save lives on the old
  host's device. A new host starts the composed issue's game from its setup. The old host's own device can still resume
  its game for the old room. The guests' salvage (`room-continue.ts`) is not merged into the run (question 7).
- **Same device, own run and a room.** A device that owns the run as an ordinary record and joins as a guest stores
  nothing, compares its stamp with the room's, and shows "You hold this run": if the room is ahead and descends from
  it, an Update my run button replaces it (a normal conditional write); otherwise the diverged rules above apply.
- **A run won or lost in the room.** The final copy is stored like any other. A finished copy shows in the list and
  counts as in 6.2; Continue online is not offered for a run that is not active.
- **Older builds.** Another linked device on an older build must not edit a copy row as if it were a run. Copy rows
  carry `recordSchema: CAMPAIGN_STORAGE_SCHEMA + 1`, so an older build skips them as a row it cannot read (task 2
  confirms how the storage and sync treat a newer `recordSchema` and falls back to the writer stamp if they do not).

### 6.6 Build tasks (separate files, so agents do not overlap)

1. **Stamps (plain logic).** `stampOf(record)`, `compareStamps`, `newestHolder`, `promotionOf(copy, localRevision)`,
   the 32-entry ancestry cap and the cut-ancestry rule. Files: new `packages/client/src/campaign/campaign-stamp.ts` and
   its test (a table of equal, ahead, behind, diverged, a promotion with no writes, several resumes, a cut ancestry,
   legacy runs without `online`). No imports beyond types. Agent: game-rules-architect or netcode.
2. **Storage and service.** The `OnlineMark` type, `CampaignSummary.online`, the `recordSchema` bump for copy rows, the
   read-only guard in every write path, `storeCopy(record, mark)` (hydrate, replace only an equal or descendant copy,
   the cap of 20), `promoteCopy`, and the derived-stamp reads. Files: `packages/client/src/engine/campaign-storage.ts`,
   `engine/idb-campaign-storage.ts` (if the shape needs an index), `campaign/campaign-service.ts` and their tests. One
   agent owns all of them. Also checks how `sync/sync-local.ts` and `save-data/save-data.ts` carry a copy row.
3. **Protocol and relay.** `campaign-have` with caps, the rate limit, sender stamping, in-memory per-participant keeping
   and the replay to a joiner; worker tests. Files: `packages/sync-worker/src/room-protocol.ts`, `room-protocol.test.ts`,
   `game-room.ts` and a new `game-room-campaign-have.test.ts`. Agent: netcode. Parallel with 1 and 2.
4. **Copy keeper and resume status (plain logic).** When to store (seat holder, 3 second quiet, on leave), the
   equal-or-descendant rule, the cap and diverged cases, the per-seat resume status and the Start blocks from
   `newestHolder`, the seat hint. Files: new `packages/client/src/live/campaign-copy-keeper.ts`,
   `live/campaign-resume.ts` and tests. After 1 and 2.
5. **Rev switch.** `campaignCopyOf` and the `rev` of the between messages and the sender's ack and the resync compare
   use the stamp's `rev`. Files: `live/campaign-room.ts`, `live/campaign-copy-sender.ts`, `live/campaign-resync.ts`
   (rev only; the sender's ack stays by revision within one line), `live/campaign-between-host.ts` (where it reads
   `revisionOf`) and their tests. After 1; one agent for these four files.
6. **Platform wiring.** The guest side of `platform/campaign-room.ts` (store the room's copy through the keeper, send
   `campaign-have`, request the remembered seat), the host side (collect the haves, block the start, promote at bind,
   the conflict prompt result), the room worker's state (`RoomState.campaignHaves`). Files:
   `packages/client/src/platform/campaign-room.ts`, `platform/room.ts` (only the state seam), `live/room-state.ts`,
   `live/room-session.ts`, `live/live-room-controller.ts`. After 3, 4 and 5.
7. **Screens (Lit).** The list chip, the read-only Dossier from storage (reusing the `fromRoom` read), Continue online,
   the lobby's Resume panel and guest status line, the conflict prompt, Spanish text. Files:
   `packages/client/src/view/campaign-list-model.ts`, `scenes/campaign/dossier/` (the read and the action),
   `scenes/room-run-picker.ts`, `scenes/room-lobby/lobby-campaign-model.ts` and its page, a new conflict prompt under
   `views/`, `i18n/`. Agent: lit-expert, after 6 (it needs the room state). Two small tasks: list and Dossier, then lobby.
8. **Stats and progress.** `RoomPlayRecord.campaign?`, written by the guest's finished-game save, and the
   played-in-this-run check in the readers of a `won` campaign row. Files: `packages/client/src/engine/room-play.ts`,
   `progression/unlocks.ts`, `progression/achievements.ts`, `progression/extras.ts`, their tests. Parallel with 4.
9. **E2e and screenshots.** Host and guest finish an issue; the guest's device holds the copy; the room closes; the guest
   opens a room from the copy, the host joins and takes its hero back, and the next issue starts. A second spec: the
   host's copy is older, Start is blocked and the guest hosts. Files:
   `packages/client/e2e/online-campaign-resume.spec.ts`. Sizes `se`, `pixel`, `tablet-portrait`, `tablet`, `desktop` and
   Pixel landscape for the lobby panel and the list chip. Run it once, on the top PR.

Order: 1, 2, 3 and 8 in parallel (no shared files), then 4 and 5, then 6, then 7, then 9. Single player and offline need
no e2e of their own beyond the existing campaign specs passing unchanged; task 2's tests include a run without `online`
reading and writing as before.

### 6.7 Open questions for the owner

1. **A copy offline.** A copy is a read-only record on the guest's device.
   - A (recommended): read-only; the only action is Continue online. No offline fork can exist.
   - B: also a "Play it on my own" action that detaches the copy into an ordinary offline run (the line forks from the
     table's for good, and it leaves the room's stamp lineage).
2. **A newer copy than the host's.** A guest holds a newer copy when the table is about to start.
   - A (recommended): Start is blocked; the newest holder hosts a new room and the others join it. The host can still
     continue from the older copy after a confirmation that names the lost issues.
   - B: the host may start from the older copy with a warning only.
   - C: the room switches host by itself (waits for host migration, #884).
3. **Diverged copies.** Two different lines of the same run.
   - A (recommended): the host picks the line; a holder of the other line is asked before its copy is replaced, and
     Keep mine leaves the room with the copy untouched.
   - B: the line with the later write time wins and the other copies are replaced after one confirmation each.
   - C: refuse to start; players sort it out outside the game.
4. **Hidden and sealed log values in a guest's copy.** A copy that can host needs the real contents; the phase 1 copy
   already carries them.
   - A (recommended): keep them in the copy, never shown to a guest (the honor system of a co-op table; the screens
     only read what the rules show).
   - B: strip them from guests' copies; only the original host can resume a run with a sealed field, so "any copy can
     host" does not hold for those campaigns.
   - C: encrypt them with a key kept only on the host's device (same limit as B in practice).
5. **How many copies a device keeps.**
   - A (recommended): at most 20; past that nothing is stored and the lobby asks the player to delete one.
   - B: no limit.
   - C: past 20, the oldest finished campaign's copy is removed automatically.
6. **Matching a returning player to a hero (before accounts).**
   - A (recommended): the device remembers its last seat for the run, asks for it again on joining, and the host can
     assign any seat to anyone.
   - B: always manual: the host assigns every seat each night.
   - C: wait for accounts (#1159, #886) and ship phase 3 with B until then.
7. **A game cut off mid-scenario.**
   - A (recommended): a copy is the campaign only; a new host replays the composed issue from its setup, and the old
     host's own device can still resume its game.
   - B: also merge a guest's room-game salvage (`room-continue.ts`) so a new host can resume the cut-off game. Larger;
     better suited to host migration (#884).

## 7. Phase 4: your hero comes back on any device (#1481)

A copy of a run stays on the device that made it (6.2), so a player who joins a resumed table from another device had to
be given their hero by the host. A player who syncs (an account or a recovery code) now gets it back on any device.

- **What is kept.** One small synced value, `mc-campaign-seats` (`live/campaign-seat-memory.ts`): for each run, the number
  of the hero the player last held and when they last sat down with it. Sync carries it sealed, like every record. Two devices' values
  merge run by run, the later entry winning; the 40 newest runs are kept.
- **When it is written.** While a device on a sync identity holds a hero in a room bound to a run, host or guest. A host is
  remembered too, because it may come back as a guest of the table someone else resumes.
- **When it is read.** A device that joins a bound room without a seat first lets sync finish (at most 4 seconds,
  `platform/seat-sync.ts`), then asks for the remembered hero with the ordinary `seat-request`, if it is free. A sync
  slower than that is acted on when it finishes; until then nothing is asked for, and after 8 more seconds the device goes
  by what it has. A hero it asked for that way is not written as the newest until sync has shown nothing later. The synced
  hero always comes before the one of this device's own copy.
- **When nothing is asked for.** The hero is taken: the host may hand any hero to anyone, and one that opens later is
  not taken behind the player's back. The player has already taken, left or asked for a hero in this room. The device
  hosts, or came only to watch. It lacks a mod the run needs or runs another build, until that is put right. The player
  sits in this room on another of their devices (they are offered that seat instead).
- **What the room learns.** Nothing new: no message or field was added, and the value itself is never sent to a room. As
  before, a guest's request waits for the host where the room has guests ask to sit, or once a game is running.
- **Without sync** nothing is written or read, and the device's own copy decides, as in phase 3.

A player who held several heroes on one device is given the first of them back and takes the others by hand, as in phase 3.
A second hero covered for someone does not replace the remembered one, nor does a hero this device picked by itself, or
held from the start (after a reload, or when the host switches the room to another run), where sync names another. Giving
a hero up does not forget it: the player's next device asks for it while it is free. Two people who share one synced
device share its value too: each run remembers the hero held there last.
