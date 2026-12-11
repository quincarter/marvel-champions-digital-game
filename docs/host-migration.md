# Host migration (#884)

Keep a live room's game going when its host leaves. Builds on the live game rooms (`docs/live-game-rooms.md`), the
online campaigns (`docs/online-campaigns.md` section 6) and the owner's plan on the issue (2026-12-09). **Built: P1 to P16**
(section 5 lists what was built differently and what is still open); the design below is kept as written.

## 0. Scope and rules

- **v1 is official Cloudflare rooms only.** Hand-off before leaving, a named co-host who takes over automatically, and a
  take-over offer when the host vanishes with no successor. Standard, Epic (per table; the organizer separately) and
  Competitive. Not in v1: LAN or self-hosted rooms (the server leaves with the host), the headless host (#1396).
- **Only a started, unfinished game migrates.** A host who leaves the lobby, or after the game ended, changes nothing.
  `room-close` stays "close for everyone": every seat keeps the game as a local save (#904, `live/room-continue.ts`).
  That save is also the fallback when no hand-over happens.
- **The successor is "whatever holds the next host token".** The room never cares whether that is a seated player's
  device or, later, a server process. Nothing here reads who the new host is beyond "a participant that passed the checks".
- **Single player and offline never load any of this.** All new client code lives in the live-room worker and the
  lazily loaded room screens, behind the `succession` capability (section 2.1). A test with the network off asserts that
  Title, Setup and a local game import none of the new modules (same style as `platform/live-watch-offline.test.ts`).
- **Free plan.** No new rows in normal play. A hand-over is one atomic two-row put (lobby plus table header); an order
  edit is one lobby write (rate limited like any lobby message); a vacancy mark is one lobby write.

## 1. How hosting works today

- One host token per room. `POST /room` mints it, only its SHA-256 is stored, in the immutable `RoomMeta.hostTokenHash`
  (`game-room.ts:166`). `hello` compares it (`game-room.ts:1766`), and a match makes the sender the host
  (`game-room.ts:1825`), replacing any older host socket (`replaceHost`, `game-room.ts:1742`). In a standard room the host
  is the organizer (`isOrganizer`, `game-room.ts:860`). Epic table hosts have their own tokens, hashed on the stored table
  (`StoredTable.hostTokenHash`, `game-room.ts:236`, minted in `lobby-set` around `game-room.ts:3495`, which refuses any
  change once the game has started).
- The host's device runs the engine. It streams `start`/`commands` and the room appends only a batch whose `from` equals
  its count (`game-room.ts:2199`). The room therefore holds the committed log: frozen chunks, plus a tail it stores on
  the first batch, once a minute and when the host leaves (`TAIL_REFRESH_MS`, `close()` at `game-room.ts:4353`).
  A woken room has lost the in-memory tail (`table.unverified`, `rewindWatchers`).
- Identity of a game: `gid` (admission id, stored in the header row), `committedGid`, the storage generation `sg`
  (`game-room.ts:332-342`), and the log `epoch` (bumped on a cut, replace or restart, stored in the header row,
  `bumpEpoch` at `game-room.ts:2333`). Proposal acceptances carry the epoch; a seat fails pending proposals when the epoch
  it holds changes (`seat-host.ts:394`, `seat-host.ts:452`).
- Seats propose to the host through the room, which only relays (`fromSeat`, `game-room.ts:4119`; `answerSeat`,
  `game-room.ts:4188`, keeps a per-seat `resultLedger`, `game-room.ts:593`). Every seat replays the room's log in the seat
  worker (`seat-core.ts`) and keeps a full copy in the room worker's `GameMirror` (`room-game-mirror.ts`), which is what
  "continue in single player" saves (`room-continue.ts`, `roomGameSave`).
- Lobby changes are one turn at a time (`lobbyLock`, `game-room.ts:917`) and `saveLobby(before)` is the commit point: it
  rolls the in-memory lobby back and the caller answers `not-saved` when the put fails (`game-room.ts:939`). Credentials
  go out only after the row holding their hash is saved.
- A host that reloads resumes its game into the same room: a `LiveRoomRecord { roomId, hostToken, code, name, gid }` in
  IndexedDB (`live/live-room-store.ts`), `#resumeHostOn`, `publisher.requireAdmittedRoom()` and `adoptGid(gid)`
  (`live-room-controller.ts:769-807`). The publisher reconciles against the room's `gid`, count and checkpoint
  (`live-publisher.ts` `onWelcome`), rewinding or resending as needed. **Host migration is this resume path run on a
  different device.**
- The room closes 12 hours after the host last spoke (`ROOM_IDLE_MS`). When the host socket drops and does not return, nothing
  else happens: seats see `hostConnected: false` and wait.

## 2. The design

### 2.1 Capability and vocabulary

- New `RoomCapability` `"succession"` (`room-protocol.ts`, next to `ping`). `GameRoomLimits` gets `hostMigration?: boolean`;
  the Cloudflare Durable Object wrapper (`durable-objects.ts`) sets it unless `HOST_MIGRATION` is `"false"`, and `@mc/room-server` (which shares the wrapper) sets that, so LAN rooms do not
  advertise it and are unchanged. A client shows hand-off UI only when `welcome.caps` has it.
- Words: **hand-over** the whole process. **Slot** the thing being hosted: a table (`t1`, or an Epic table) or the Epic
  organizer role (`@organizer`). **gen** a counter per slot, bumped by every host change. **epoch** stays the room's log
  epoch; do not confuse it with the pod coordinator's own epoch (`room-session.ts:1406`). The existing `take-over` /
  `give-back` / `handover` setting are about a seat the host acts for; every new name here starts `host-`.
- A role change is a **session swap, never an in-place mutation**: `RoomSession.role` is fixed at construction
  (`room-session.ts:153`). A guest becoming host closes its guest session and builds a host session with the new token;
  a demoted host does the reverse. This is the reload path, so it is already exercised.

### 2.2 Protocol messages

Client to room:

- `host-order { slot, order: string[] }` host only. Seat ids, at most `MAX_SUCCESSORS` (3). A co-host is an order of one.
  Stored in the lobby row, rate limited as a lobby message.
- `host-handoff { slot, to: seatId }` host only. Starts a planned hand-over to that seat.
- `host-claim { slot, gen, stamp: LogStamp, proof?: { at, sum }, mods: LobbyMod[] }` a seat holder says "I will host". Answers an offer, or is a
  self-started take-over when the slot is vacant. `LogStamp = { gid, epoch, count, sum }` (`sum` the checksum at the last
  checkpoint count at or below `count`, `CHECKSUM_EVERY` = 10, `replay-file.ts:25`; below the first checkpoint it is
  `checksums[0]`, never empty, so a short log is provable against a long one). `mods` is what this device has installed
  of the lobby's mods (id and version).
- `host-decline { slot, gen, why? }` the offered seat will not (no pack, wrong build, user said no).

Room to client:

- `host-offer { slot, gen, count, epoch, gid, collect?: true, room?: { count, checkpoint } }` privately to one candidate (or,
  in `collect` mode, to every eligible one). It tells the candidate what to catch up to. Valid for `HOST_OFFER_MS`. In
  `collect` mode `room` is the room's verified point: its command count and the last checkpoint it holds a checksum for,
  so a claimant longer than the room can prove that checkpoint (`host-claim.proof`).
- `host-state { slot, gen, state: "present" | "handing-over" | "vacant" | "offered" | "claimed", hostSeat?, tried?: {seat, why}[], offerUntil? }`
  to everyone, so every device can show "Host left, Ana is taking over" or "Nobody is hosting: Take over". Derived from the
  lobby row, also sent after `welcome` (it survives a wake).
- `host-token { slot, gen, token }` privately to the new host, after the lobby row is saved (same rule as `seat-token`
  and `table-host-token`).
- `host-changed { slot, gen, host: participantId, hostSeat }` to everyone once committed. The old host takes it as "you are
  no longer host".
- The room also sends followers `rewind { to: count, epoch }` (a cut to the current count) as the epoch carrier. Watchers,
  `GameMirror`, `SeatFollower` and `seat-host.ts` already handle it, so no guest code changes to learn the new epoch.
- New `RefusalReason`s: `host-present`, `claimed`, `not-eligible`, `stale-log`, `mods-mismatch`, `handing-over` (a soft
  refusal of a proposal while a planned hand-over is in flight). Existing `build-mismatch`, `not-seated`, `not-saved`,
  `lobby-changed` are reused.

All messages are small, validated in `room-protocol.ts` with the existing helpers, and the room never reads game
contents: it compares integers and strings.

### 2.3 Lobby row fields

`LobbyRow` (`game-room.ts:298`) gets one optional field, so a lobby from before it reads as "no hosting data":

```
hosting?: Record<slot, HostSlot>
HostSlot = {
  gen: number;                 // bumped by every committed host change
  tokenHash?: string;          // the current host token's hash; absent = the original (meta / table) hash applies
  hostSeat?: string;           // seat the current host holds (display and co-host default)
  order?: string[];            // successors, seat ids
  vacantAt?: number;           // ms; set when the host socket dropped on a live game, cleared when a host connects
  offer?: { seat: string; until: number; collect?: true };   // the one open offer, if any
  tried?: { seat: string; why: string }[];                   // seats refused or declined this vacancy
}
```

- Standard and Competitive: one slot `t1`. Epic: a slot per table id plus `@organizer`. For an Epic table the token hash
  and host id stay where they are (`StoredTable.hostTokenHash` and `host`); the slot holds only gen, order and vacancy state.
- `lobbyBefore` / `LobbySnapshot` (`game-room.ts:484, 897`) and `saveLobby`'s rollback copy `hosting` too, so a failed
  save restores the old hash, gen and offer.
- `lobbyState()` (`game-room.ts:~970`) strips `tokenHash` like it strips seat token hashes. The public `host-state`
  message carries only the derived view above.
- `RoomMeta.hostTokenHash` stays as the original hash. Rule: if `hosting[slot].tokenHash` exists, only it opens that slot;
  the original token is then revoked. Keeping the new hash in the lobby row (not in `meta`) is what lets the token flip and
  the epoch bump commit in one atomic put.

### 2.4 Token mint and revoke

1. The arbiter (2.5) mints a 32-character token with `newSeatToken()` (the generator `lobby-set` already uses for table
   hosts) and hashes it.
2. Under the lobby lock it sets `hosting[slot] = { ...slot, gen + 1, tokenHash, hostSeat, order, vacantAt: undefined, offer: undefined, tried: undefined }`.
3. **Commit:** one `storage.put({ lobby, "<table>:header" })` (the multi-entry put exists, `env.ts:11-13`), the header row
   carrying the bumped `e`. If it throws, `saveLobby`'s rollback restores memory (extended to restore the table's epoch)
   and the claimant gets `not-saved`; nothing was sent.
4. After the commit: demote the old host participant (`makeHost(old.id, undefined, false)`, `game-room.ts:884`), close its
   socket's host powers, send `host-token` to the claimant, broadcast `host-changed` and the lobby, send the epoch
   `rewind { to: count, epoch }`, drop `resultLedger` and `successors` entries for the table, clear the villain cursor
   (`clearCursor`, as a `start` does), and re-arm the idle clock (`touchHost`).
5. The claimant swaps its session (2.1) and says `hello { token }`. `hello`'s host check re-validates the hash inside a lobby
   turn when the lobby has `hosting` set, the way the Epic table-host branch already does (`game-room.ts:1840-1862`), so a
   `hello` that raced the commit cannot become a second host.
6. **Revoke is the hash change.** The old token never matches again, so an old host's `hello` is an ordinary participant:
   its seat tokens put it back in its seats, and the welcome says `role: "watcher"`. The room refuses `commands` from anyone
   whose role is not `host` for that table (`game-room.ts:~1639`), so a late batch from the old device is already fenced
   out.

### 2.5 The arbiter

The room decides; clients only request. Every transition runs in one `lobbyLock` turn:

- **Claim accepted** only if all hold: the slot is vacant (`vacantAt` set and past the grace) or the claimant is the open
  offer's seat, or the host itself started a `host-handoff` naming this seat; `claim.gen` equals `hosting.gen`; the
  claimant is connected, holds a seat at that table, is not `watchOnly` or `left`, passes build (2.7) and mods (2.7), and
  `claim.stamp` matches the room's table (`gid` equal to `table.gid`, `sum` equal to `table.checksums` at the stamp's checkpoint
  count, `count >= table.commands.length` or `count` equal to it; section 2.8 for a longer log).
- **Exactly one wins.** Claims queue behind the lobby lock; the first committed one changes `gen`, so the second sees a stale
  `gen` and is refused `claimed`. No special tie-break exists or is needed.
- **Refusals leave the slot as it was** and tell the claimant why (`not-eligible`, `stale-log`, `mods-mismatch`,
  `build-mismatch`, `not-saved`). A refused offer holder is added to `tried` and the room moves to the next successor (2.6).
- **Planned hand-off:** the room saves `offer` (and `handing-over` in `host-state`) with the current host still connected.
  From that save until commit or `HOST_OFFER_MS`, `fromSeat` answers proposals `handing-over` (a soft refusal; seats retry)
  and the host's client blocks its own input ("Handing over..."). That is what keeps the log from moving while the
  successor builds its engine. If the offer is declined or times out, the freeze ends and the host carries on.
- **Vacancy:** `close()` on a host socket of a live game (`table.hasHeader && !table.ended`, not via `room-close`) sets
  `vacantAt = now` (one lobby write). The alarm (`game-room.ts:4400`) fires at `min(idle due, vacantAt + HOST_GRACE_MS)`. If
  the host has not returned by then, offers start. A returning host token inside the grace simply replaces its old socket
  as today and clears `vacantAt`.
- **Reattach window:** after a commit the claimant has `HOST_REATTACH_MS` to say `hello { token }`. If it never does, the
  slot is vacant again (a new `vacantAt`, `gen` unchanged until the next commit) and its seat is added to `tried`.

### 2.6 Successor order

1. The slot's `order`, in order, skipping seats whose holder is not connected (no waiting on an absent co-host) and seats
   already in `tried`. Each gets an exclusive offer for `HOST_OFFER_MS`.
2. A co-host that is connected is offered at the end of the grace with no extra delay. That is the "without a pause" path;
   the pause that remains is the engine rebuild, which the offer starts before the claim (2.8).
3. When the order is exhausted, empty or all absent: the room sets `host-state: "vacant"` and any eligible seat holder may
   `host-claim` ("Take over as host" in the UI). First committed claim wins.
4. When nobody claims and nobody is eligible, nothing changes: seats keep the game as a local save, as today.
5. **Newest log first, only when it matters.** If the room's own tail is unverified (`table.unverified`: it woke, and the
   departed host never confirmed it), the room cannot know it holds the full log. The offer goes to every eligible seat in
   `collect` mode and the arbiter waits `HOST_COLLECT_MS` (3 s) for claims, then ranks by `LogStamp.count` (highest first,
   among the claims the room can prove), then by order. A claim is proven when the room holds the checksum for its own
   checkpoint and it agrees, or when its `proof` (its checksum at `at`) is at the room's last checkpoint (`host-offer.room.checkpoint`),
   agrees with the room's checksum there, and `count >= at`; a longer log than the room's has its own checkpoint past the
   room's, so it needs the proof. A proven claim ranks by its full count, and its tail past the room's checkpoint is trusted
   only as that claimant's log (the arbiter takes the room's log from the winner, 2.8 point 5). An unproven claim is dropped. Otherwise order alone decides, because every
   seat's log is a prefix of the room's. This is the shared check in 2.15.

### 2.7 Build and pack checks

- **Build:** `sameBuild(claimant.build, settings)` (`game-room.ts:2524`): appVersion, contentVersion and the rules
  fingerprint. `settings.appVersion` is the departed host's build, set at its join (`game-room.ts:~2597`); a successor on
  the same build keeps it, and the new host's `hello` restamps it as for any host.
- **Mods:** the room compares `claim.mods` with `settings.mods` (id and version, every one must be present). The room
  cannot read packs; a lying client only breaks its own hosting, and checksums catch any resulting desync. An honest client
  checks first: before claiming, it rebuilds the game from its mirror with the pack-checking function (`roomGameSave`
  returns `missingPacks`), and declines instead of claiming when that fails.
- A refusal records `tried: { seat, why }` and the next successor is tried at once. The vacant banner lists who could not
  host and why, so a table that all lacks a mod sees it.

### 2.8 State hand-over

What the successor needs is the log and the room's identity of it; both already exist on its device or in the room.

1. **Offer** carries `{ gen, gid, epoch, count }`: the room's committed count, `table.commands.length`.
2. **Catch up first.** The candidate's `GameMirror` must hold the whole table before it may claim: its count at least the
   offer's, and no multi-part `log` still arriving (`GameMirror.#pendingTotal`, the `total` on a part). If it is behind, it
   waits (the room already streams it the missing batches; a reconnect asks `resend`). A hand-over that arrives while a
   catch-up is in flight simply waits for it: the claim is not sent early, and the offer deadline is extended once.
3. **Build the engine from the mirror.** A new `roomHostSave` beside `roomGameSave` (`room-continue.ts`): same
   header and commands, but it **keeps** the room fields in the config (`room`, `roomPlayMode`, `roomUndo`, `roomCheats`,
   `roomHandsHidden`) and `campaignId` / `campaignNodeId`, which the guest version strips and nulls. It is imported as a
   local save, and a `LiveRoomRecord { gameKey, roomId, hostToken, code, name, gid }` is written with the offered `gid`.
   The game's `RoomPlayRecord.gameKey` rests on the `gid`, so the game stays one game across devices.
4. **Claim**, then on `host-token` run exactly the reload path: `#newSession("host")`, `resumeHost`,
   `requireAdmittedRoom()`, `adoptGid(gid)`. The publisher's `onWelcome` reconciles with the room: equal counts mean
   nothing to send (no command lost or replayed); the checkpoint proof is the same one a reloaded host uses.
5. **A longer log than the room's.** If the successor holds more commands than the room (the room woke and lost its tail
   while the host was away), `claim.stamp.count` is above the room's count. The arbiter accepts it when the stamp's `sum`
   (or, when the claim's own checkpoint is past the room's, its `proof` at the room's last checkpoint) matches the room's checksum
   there (the room's log is a verified prefix), and the publisher's reconcile re-uploads the
   missing tail from the room's count (`onWelcome`, `#lowWater`). The room's `rewindWatchers` rule then cuts any watcher that
   held more.
6. **Epoch.** The commit bumps the table's epoch exactly once (2.4). A hand-over that cuts nothing still bumps it: the
   point is to invalidate receipts. Every seat's pending proposal fails with `seat.msg.changed` (`seat-host.ts:396`); the
   player re-issues the move on the new table. The room does not track proposals, and proposals sent to the old host
   before commit are simply lost; the seat's timeout (`PROPOSAL_TIMEOUT_MS`, 15 s) or the epoch change settles them.
   Between commit and the new host's `hello`, `fromSeat` refuses `no-such-participant` and the UI shows "taking over".
7. Pending `request`s (Undo, adjust) fail the same way; the guest asks again. Chat is untouched.
8. The old host: on `host-changed` it stops its publisher, marks its game save `handedOver` (so Continue never resumes it
   as a stale host), swaps to a guest session with its seat tokens and follows the room. If it left for good, its save is a
   normal local game, which "Continue in single player" can still open.

### 2.9 Pending choices

No choice is ever auto-answered. The pending decision lives in the engine state, which the successor re-derives by replaying
the same log (`state.pendingChoice`, `actingPlayer`, `acting-player.ts`). Cases:

- The choice belongs to a seat held by someone still connected: they answer it as a guest proposal on the new host.
- It belongs to the old host's own seat and the old host stayed: it answers as a guest. If the old host left, the seat is
  away, and the existing seat rules apply (`handover` on: the new host may take it over; off: the game waits for them, as it
  does today).
- A selection the old host had started on screen but not submitted is client state and is lost.
- Presentation state resets: the room clears the villain cursor (2.4); with `villainPacing: "host"` guests free-run until the
  new host publishes its own.
- `takenOver` seats stay taken over: the flag means "the host acts", and the host is now the successor.

### 2.10 The old host reconnecting

- **Inside the grace:** nothing happened yet; it replaces its old socket and clears `vacantAt` (today's behaviour).
- **After a commit:** its token is revoked, so it joins as a participant, gets its seats back by seat token, and the welcome
  shows `role` is not `host` for a client that presented a host token. That client reads it as `demoted`: it clears its
  `LiveRoomRecord`, stops its publisher, swaps to a guest session and shows "[Name] is hosting now". Its local game stays
  as a save (2.8 point 8).
- **A late batch** from it is refused by role, and a `start` or `log` from it is refused `not-allowed` (not a host). The
  `hello` race is closed by the lobby-turn re-check (2.4 point 5). Handing the game back later is an ordinary hand-off.

### 2.11 Epic

- A table is a slot. The table host's token hash and `host` id live on the stored table (`game-room.ts:236`); a hand-over
  writes them in the same atomic put as the table's header and epoch, and sends `table-host-token` (the message that
  exists) next to `host-token`. Hosting at most one table per participant (`bad-table-host`) still holds; a seat holder
  who already hosts another table is not eligible for this one. The `lobby-set` freeze on a started game
  (`game-room.ts:~3482`) does not apply: hand-over goes through its own path, not `lobby-set`.
- The pod channel needs nothing new for a table host. A reloaded table host rebuilds its `PodLink` outbox from its saved log
  and re-syncs (`pod-link.ts:8-11`); the successor, built from the same log, does the same.
- **The organizer** is its own slot `@organizer`. Its device holds the pod coordinator, whose log is stored in
  that device's IndexedDB (`epic-coordinator.ts` `EpicLogStore`); the tables' outboxes keep only a few confirmed events
  (`KEPT_CONFIRMED`), so it cannot be rebuilt from them. v1: a **planned** organizer hand-off carries the coordinator's
  `EpicLogRecord` (setup, log, epoch) to the successor through the pod channel (`pod` message `log-handoff`, organizer to
  successor only, multi-part under `MAX_POD_EVENT_BYTES`, never stored by the room); the successor restores it with
  `replayCoordinator`, whose new epoch makes every table sync again (`room-session.ts:1406`). An unplanned organizer loss
  pauses the pod until the organizer returns, as today (question 3). The organizer's own table, if it hosts one, is a
  separate table slot with its own claim.

### 2.12 Competitive

- One slot `t1`, same flow. The sealed scenarios are in the game's header (applied at Start), so the successor does not
  need the `sealed` row, and every seat's engine already holds the full state it hides from view. `competitive.sides` keeps
  each participant on their team (`switchesSide`), so a hand-over cannot move anyone across.
- Fairness is the only new question: the host's device judges both teams. Eligibility is therefore the successor policy of
  question 2. Whatever the answer, both teams see who the host is and its team in `host-state`, and host-only powers stay
  as limited as today (no Undo or adjust in a Competitive room beyond what Strict already refuses).

### 2.13 Achievements and room play

- The game is one game: `RoomPlayRecord.gameKey` rests on the kept `gid` (`engine/room-play.ts`, `room-play-tracker.ts`).
- The device that sees the end writes the finished row, with the role it had then: the successor as `host`, the old host (if
  it stayed as a guest) as `guest`. `mergeRoomGames` already merges host and guest rows of one `gameKey` and unions
  `mySeats` (`progression/room-seats.ts:43-76`). A new optional `RoomPlayRecord.handedOver: { from, atCount }` on the
  successor's row records the hand-over for display and so a device that hosted part of a game is never counted twice.
- `hostedRows` (Game Night Host, `room-seats.ts:142`) counts every device that hosted at least a quarter of the log (question 4, answer B: the finisher and any earlier
  host whose stretch reached `count / 4` commands; `handedOver.atCount` gives each stretch). The old host's unfinished
  row still has no game result of its own; its `handedOver` save is excluded from "continue" and from stats.
- Adjusted (#909) is sticky and carried by the header and the room's latch, so a hand-over cannot launder it. The successor
  inherits `adjusted` from the mirror. A hand-over in a Cheats room stays a Cheats room.

### 2.14 Campaign rooms

A campaign room is a Standard room bound to a run (`settings.campaign`); Epic and Competitive campaigns are out of scope.
The successor must be able to host the _run_, not only the game.

- **Run.** The room relays the host's latest `campaign-copy` (highest `rev` wins) and every seat holder keeps a stored copy
  (`online-campaigns.md` 6.2). The successor picks its run with the shared check (2.15): `newestHolder` over its own
  stored copy and the room's relayed one, taking the newer, and refusing to claim when the best copy is unhydratable
  (`needsPacks`, section 6.1), which is the same `mods-mismatch` path. After the host token arrives (not before), it
  **promotes** that copy to a run of its own (`promoteCopy`, `promotionOf`: a new `branch`, `parent` the copy's stamp), then
  binds the room to it. Its first write continues the `rev` counter, so the room's "higher `rev` replaces" rule keeps working.
- **During a scenario.** The run does not change until the Aftermath, so the hand-over is the game hand-over plus this
  promotion. The successor's rebuilt save keeps `campaignId` and `campaignNodeId` (2.8 point 3) so its Aftermath folds the
  result into the promoted run.
- **Between scenarios.** The room stores one `campaign-between` row from the host and relays it to everyone
  (`game-room.ts` `campaignBetweenIn`, 96 KiB cap). The successor rebuilds its between-scenarios host state from the promoted
  run plus that row and continues from its `seq`. Guest requests in flight (`campaign-answer`, `campaign-edit`,
  `campaign-mark`, each with a `ref`) are answered `campaign-result` `stale`, and the guest asks again. Group proposals
  are re-published by the new host and every seat re-marks them.
- **Copies.** The old host's own run stays on its line; the successor's line has it as an ancestor, so the compare reads the
  old host's copy as `behind`. The old host's device never silently replaces its own record (6.2). Question 5 decides what it
  is offered. Seat holders' copies catch up through the usual `campaign-copy` relay.
- **Campaign-list offer (later).** Answer 5A offers the room's newer version on the device's next visit to the room or its
  campaign list. Only the room half exists: the offer is computed from the room's relayed stamp, and nothing stores that
  stamp locally for the old host (`storeCopy` refuses to write over a run the device holds itself, `own-run`, so there is
  no copy row to read), so the list cannot learn of it without a room connection. The list half needs the stamp kept
  beside the run (a small `roomSeen` mark written when the offer is computed); it comes later.
- **Haves.** The room drops the old host's `campaign-have` when it leaves (`dropCampaignHave`); the successor sends its own
  after `welcome`, as any host does. `hostIdOf` follows the roster role, so the Resume panel needs no change.

### 2.15 One "who holds the newest log" check

`newestHolder` (`campaign/campaign-stamp.ts:341`) already reduces holders to newest, behind, diverged and none through
`compareStamps`. Host migration and the later "any player with the newest copy hosts" for games (#1396, and #1391's resume)
use the same reducer:

- A new pure file `packages/client/src/live/holder-order.ts` (no imports) holds the generic `rankHolders(holders, compare)`
  that `newestHolder` is made of. `newestHolder` becomes a thin call into it with `compareStamps`: same outputs, same tests.
- `LogStamp` (`gid`, `epoch`, `count`, `sum`) gets `compareLogStamps`: another `gid` or a higher `epoch` is `diverged` or
  `ahead` by the room's epoch; the same `gid` and `epoch` with equal `count` and `sum` is `equal`; a larger `count` is
  `ahead` only when the shorter one's `sum` agrees at the shorter one's last checkpoint (otherwise `diverged`).
- The client uses it for the candidate's own readiness (am I behind?), for the vacant banner (who holds the newest log), and
  for campaign copies, so the two features cannot disagree. The room does not import client code; its rule in 2.6 point 5
  is the same comparison on integers and strings it already holds.

### 2.16 Failure notes

- **Failed lobby save during a hand-over:** rollback restores hash, gen, offer and epoch in memory; the claimant gets
  `not-saved`; a retry is safe. Nothing was sent before the commit.
- **Room wakes in the middle:** `hosting` is in the lobby row, so a wake sees the same offer, gen and vacancy;
  `lobbyState` is rebroadcast (`game-room.ts` `woke`); offers whose `until` passed are treated as timed out.
- **Two devices, one account:** a device that is already the host of another slot, or holds no seat, is not eligible.

## 3. Build plan

Each piece is one agent-sized task with its own files. Dependency order; "parallel" means no shared files. All pieces
commit with `--no-verify` while parallel, run the touched tests only, and each gets a `code-reviewer` pass before it is
pushed. Changie fragments are written by the main session.

| #   | Piece                                      | Files (new in bold)                                                                                                                                                                           | After           | Parallel with |
| --- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------------- |
| P1  | Shared newest-holder check                 | **`client/src/live/holder-order.ts`**, **`client/src/live/log-stamp.ts`**, `campaign/campaign-stamp.ts` (re-point `newestHolder`)                                                             | none            | P2            |
| P2  | Protocol                                   | `sync-worker/src/room-protocol.ts` (messages, `succession` cap, refusals, constants, validators)                                                                                              | none            | P1            |
| P3  | Fault harness: seats, lobby, host drop     | `client/src/live/test-support/fault-bus.ts` (a `SeatSide`, a lobby-room mode, `dropHost()`, `claim()`, `failPut` by key already exists)                                                       | P2              | P1, P4        |
| P4  | Room: hosting row, order, token check      | **`sync-worker/src/game-room-hosting.ts`** (pure: slot reducer, eligibility, ranking), `game-room.ts` (`LobbyRow.hosting`, snapshot and rollback, `hello` check, `host-order`, `host-state`)  | P2              | P1, P3        |
| P5  | Room: arbiter, commit, demote              | `game-room.ts` (`host-claim`, `host-decline`, `host-handoff`, atomic put, epoch rewind frame, ledger and cursor clear, `handing-over`)                                                        | P4              | P6            |
| P6  | Client: become host from the mirror        | **`client/src/live/host-takeover.ts`** (readiness: mirror complete, packs, build; `roomHostSave`), `live/room-continue.ts` (shared helpers only)                                              | P1, P2          | P5            |
| P7  | Room: vacancy, grace, offers, collect mode | `game-room.ts` (`close()`, `alarm()`, `host-offer`, ranking by `LogStamp`)                                                                                                                    | P5              | P6            |
| P8  | Client: model, state, worker protocol      | `live/room-model.ts`, `live/room-state.ts`, `live/live-room-protocol.ts`, `live/room-session.ts` (messages only, no swap)                                                                     | P2, P6          | P7            |
| P9  | Client: session swap both ways             | `live/live-room-controller.ts`, `live/live-room-store.ts`, `live/room-session.ts` (token handling, `demoted`), `platform/room.ts`                                                             | P7, P8          | none          |
| P10 | Room play and achievements                 | `engine/room-play.ts`, `live/room-play-tracker.ts`, `progression/room-seats.ts`                                                                                                               | P9              | P11, P12      |
| P11 | Room screens                               | Lit lobby and Settings: co-host picker, Hand over, vacant banner, `tried` reasons (`lit-expert`); in-game "taking over" banner on the live header (`game-client-engineer`); en and es strings | P8              | P10, P12      |
| P12 | Campaign rooms                             | `live/campaign-room-host.ts`, `platform/campaign-room.ts`, `live/campaign-between-host.ts`, `live/campaign-resume-wiring.ts`                                                                  | P9              | P10, P11      |
| P13 | Epic table hosts                           | `game-room.ts` (per-table slots, `table-host-token` in the atomic put), `live/epic-view.ts`, `live/room-session.ts` (table tokens)                                                            | P9              | P10 to P12    |
| P14 | Epic organizer hand-off                    | `live/epic-coordinator.ts`, `live/pod-wire.ts`, `game-room.ts` (`pod` `log-handoff` relay only)                                                                                               | P13, question 3 | P10 to P12    |
| P15 | Competitive policy                         | `game-room-hosting.ts`, `room-protocol.ts` (`host-state` team), screens                                                                                                                       | P9, question 2  | P10 to P14    |
| P16 | Docs, offline guard, e2e                   | `docs/live-game-rooms.md` (sections 6 and 10, point to this file), a with-network-off test, `e2e/host-migration.spec.ts` (rig only, local gate)                                               | everything      | none          |

P3 is placed before the arbiter so P5 ships with scenarios. P5 and P7 share `game-room.ts`, so they are serial; P4 puts
the logic in `game-room-hosting.ts` to keep the 4,500-line room file's diff small.

### Tests per piece

- **P1:** `holder-order.test.ts` (existing `newestHolder` cases pass unchanged through the generic); `log-stamp.test.ts`
  (equal, ahead by a proven prefix, behind, diverged by sum, higher epoch, other gid).
- **P2:** `room-protocol.test.ts`: every new message parses, rejects bad `slot`, over-long `order`, malformed `LogStamp`.
- **P3:** the harness's own sanity: a seat and a lobby room work through `FaultBus`.
- **P4:** `game-room-hosting.test.ts`, `game-room-lobby.test.ts`: order stored and survives a wake; non-host `host-order`
  refused; the old token stops opening the host only after a commit; a failed lobby save rolls `hosting` back.
- **P5 (fault harness scenarios, issue acceptance):**
  1. _Host drops mid-villain-phase with a co-host set:_ the co-host carries on from the same log; assert SENT froms
     (no repeat, no gap), SAVED log is a prefix, APPLIED by every watcher and seat equals the full log once, and seats and
     watchers kept their place.
  2. _Two simultaneous claims:_ exactly one `host-changed`, the other `claimed`, one token minted, `gen` rose by one.
  3. _Failed lobby save during hand-over:_ `failPut("lobby")` and `failPut("t1:header")` each: claimant `not-saved`, old
     token still valid, epoch unchanged in storage and memory, retry succeeds.
  4. _Planned hand-off freeze:_ proposals during the offer get `handing-over`; the host's own late batch is refused; a
     declined offer ends the freeze.
  5. _Epoch:_ pending proposals on every seat fail once; a seat's later proposal on the new epoch is judged.
- **P7:** _Hand-over while a multi-part catch-up is in flight_ (candidate waits, claims once complete); _room woke with an
  unverified tail_ (collect mode picks the longest verified log, then order); _co-host absent_ (skipped at once, next
  tried, then vacant); _grace_ (host returns inside it: no offer); _alarm rescheduling_ (idle and grace together);
  _successor on another build or missing a mod_ (refused, next tried, `tried` shown); _nobody willing_ (no state
  change, local-save fallback offered).
- **P6:** `host-takeover.test.ts`: incomplete mirror not ready; `roomHostSave` keeps room fields and campaign ids;
  missing pack gives `missingPacks`; same `gid` kept.
- **P8, P9:** `room-model-*.test.ts`, `live-room-controller.test.ts`: offer to claim to token to host session reaches
  `requireAdmittedRoom` + `adoptGid`; a host that gets `host-changed` swaps to a guest, clears its record and writes no
  more; _old host reconnecting afterwards_ (token revoked, seats restored by seat token, welcome role read as `demoted`);
  with the network off, Title, Setup and a local game load none of these modules.
- **P10:** `room-play-tracker` and `room-seats.test.ts`: one game, two rows (host and guest) merge once; `hostedRows`
  counts the finishing host only; adjusted survives.
- **P12:** campaign hand-over during a scenario and between scenarios: successor's run is the newest of its copy and the
  room's, promoted after the token, Aftermath folds into it; unhydratable copy refused; guest requests in flight answered
  `stale`; old host's run read as `behind`.
- **P13 to P15:** Epic table hand-over keeps the pod outbox in sync (`epic-pod.test.ts` style); organizer log hand-off
  restores via `replayCoordinator` and tables re-sync; Competitive eligibility per the answer, `sides` unchanged.
- **P16:** e2e with two real browsers: host hands off, co-host takes over on a drop; run once on the rig at the end.

## 4. Owner's answers

Answered by the owner: 1C, 2A, 3A, 4B, 5A (the choices below, with the chosen option marked). Everything the issue already settles (one arbiter, first committed write wins, same gid, same build and mods, no
auto-answered choices, local saves as the fallback) is built as written. These are the real choices left.

1. **How long before a vanished host is replaced?** A dropped socket is often a reload or a tunnel, and the old host is demoted
   once someone is committed.
   - A. 15 seconds.
   - B. Immediately on the socket closing (no pause, but every blip can flip the host).
   - C. 60 seconds (safer against blips, the table waits visibly). **Chosen: `HOST_GRACE_MS` = 60 000.**
2. **Who may host a Competitive room after the host leaves?** The host's device judges both teams.
   - A. A teammate of the departing host; if the host held no seat (a referee) or no teammate is willing, any seated
     player, with a banner naming the host's team to both teams. **Chosen.**
   - B. Any seated player, banner to both teams.
   - C. One accept from each team before it commits.
3. **Epic organizer.** Its pod coordinator log lives only on its device.
   - A. Planned hand-off only: the log moves with the hand-off; an unplanned organizer loss pauses the pod until they
     return, as today. **Chosen.**
   - B. Also mirror the log to a named co-organizer so a drop hands over automatically (a new continuous relay, more
     traffic, a follow-up piece).
   - C. Change the pod link to keep full outbox history so tables can rebuild the coordinator (an engine change).
4. **Who earns "Game Night Host" for a game that changed hands?**
   - A. Only the device that hosted when it finished.
   - B. Every device that hosted at least a quarter of the log. **Chosen.**
   - C. The original host as well as the finisher.
5. **After a campaign room changes hands, the original host's own run is behind the new host's line. What is it offered?**
   - A. On its next visit to the room or its campaign list, "Take the room's version" with an explicit confirm, which
     replaces its run with the newer line. **Chosen.**
   - B. Never: it stays a stale fork and the player resumes from a copy.
   - C. Automatically, as soon as it rejoins as a guest.

## 5. As built (P1 to P16, 2026-12-11)

All sixteen pieces are built on `feature/host-migration`. The switch is on in `durable-objects.ts` (`hostMigration:
env.HOST_MIGRATION !== "false"`). **LAN decision:** `@mc/room-server` reuses the same Durable Object wrapper, so it sets
`HOST_MIGRATION: "false"` and keeps its old behavior, as sections 0 and 2.1 say (the server leaves with the host, so a
successor has nowhere to meet). Turning it on there later is one line. A client that sends no `host-*` message and does not
know `succession` sees no change (`game-room-lobby.test.ts`, "changes nothing for a client that sends no host-\*
messages"); clients ignore the extra `host-state` frames.

**Differences from the design above**

- **Epic tables are promoted in place**, with a host-ready window, rather than through the lobby-set path.
- **The organizer gets reattach and give-back:** an organizer hand-off that never lands goes back to the old organizer.
- **Log hand-off parts have their own bucket**, with a cap of 90 parts, apart from the pod channel's rate.
- `host-state` also carries `nextSeat`, `claimsIn`, `successorsPending` and `order`.

**Later work, not built**

- The campaign-list half of answer 5A (the offer on the campaign list without a room connection).
- The P11 lobby screens refuse Epic for now: there is no per-table co-host picker yet.
- The in-game "Taking over..." and Competitive notices are pure hooks (`view/host-handover-model.ts`); nothing draws them
  on the Phaser table yet.

**Not covered**

- A demoted organizer that reloads.
- An old organizer that reconnects on a new socket inside the window.
- A quiet hibernation wake whose retry `setAlarm` also failed. A departed host's owed vacancy or tail is kept in
  `hostingOwed`, which is memory-only and lost on eviction. The first lobby load of the next lifetime adopts a lost vacancy
  (`adoptVacancies`), but if that wake had no way to arm the alarm, nothing revisits the room until a message loads the
  lobby or the 12 hour idle shutdown runs. A tail that was never rewritten before the eviction is not retried.
- A campaign successor whose own run changes in the milliseconds between its final campaign check (asked again, uncached,
  right before the claim) and the room's token. Its promotion is then refused (`changed` is retried once, other refusals
  are shown on the campaign screens and the Resume conflict prompt) and it stays the host; nothing hands the table on to
  the next seat automatically. That would need a main-thread-to-worker message that calls `host-handoff` with the next
  eligible seat; no server change.

**Offline guard:** `packages/client/src/live/host-migration-offline-guard.test.ts` walks the static import graph from
`main.ts`, the Title and the board and fails if it reaches `live/host-takeover.ts`, `room-host-fields.ts`,
`campaign-handover.ts`, `epic-handoff.ts`, `room-takeover-deps.ts` or `view/host-handover-model.ts`. `platform/room.ts`
now loads the first two lazily for that. The one allowance is `view/host-handover-model.ts`, which the routed room lobby
screen imports (pure words and rules, no I/O). Still to do: the e2e spec `e2e/host-migration.spec.ts`, run on the rig.
