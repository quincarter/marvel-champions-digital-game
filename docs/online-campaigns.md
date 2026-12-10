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
4. **Your hero comes back to you** after accounts (#1159) and seat reconnect (#886): a returning player's device takes
   its hero's seat without the host.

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
