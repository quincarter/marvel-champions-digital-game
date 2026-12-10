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
