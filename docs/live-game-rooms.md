# Live game rooms: watching now, multiplayer next

Owner: `multiplayer-netcode-engineer`. Started 2026-11-19 from Quin's ask for a "Watch this game" button on the
Discord presence card, built on the same mechanism live multiplayer will use (PLAN.md Phase 5, "the live relay").

## 0. Ground rule: single player stays offline-first (Quin, 2026-11-19)

Nothing in this work may break single player, and the game must keep working fully offline (on a plane). Online
features are opt-in and lazy: nothing is spawned, fetched or connected until the player picks one. Every online failure
(no network, the Worker down, a room gone) degrades quietly or with a short message, and never blocks the title,
setup, a game, saving or resuming. No single-player path waits on the network. Changes to shared paths keep a test
with the network off.

## 1. The idea in one paragraph

A **game room** is one Durable Object per live game on the sync Worker. The player whose device runs the engine is the
room's **host**. The host streams the game's log into the room (the starting state once, then each command as it is
dispatched), and the room fans it out over WebSockets to everyone else in it. The engine is deterministic
(`applyCommand` is pure, the RNG lives in the state), so the log is the whole game: a **watcher** rebuilds every
position with the replay machinery that already exists (`replay/`). Live multiplayer is the same room with one more
role: a **player seat**, a watcher that may also propose commands. The room forwards a proposal to the host, the host's
engine judges it, and an accepted command comes back out of the room in order to every seat and watcher. The host stays
authoritative, the room only orders and relays, and nobody else runs a different game.

## 2. Why this shape

- **Host-authoritative over a relay, not engine-in-the-Worker.** The engine plus the card scripts and pool is far past
  the Workers Free bundle limit, and the free plan allows 10 ms of CPU per request, less than some villain phases take.
  The worker-host already acts as a local server (PLAN.md Phase 4 note: "a network host can replace it without
  changing the client"); the room is the network between that server and remote clients.
- **The log, not snapshots.** A command is a few hundred bytes; a state is hundreds of KB. Watchers and seats rebuild
  from the log the same way a resumed save and a replay do. A divergence (another build's card scripts) is caught by
  the replay checksums (`replay-file.ts`, every `CHECKSUM_EVERY` commands), which the host sends along.
- **A resumed host proves the prefix.** The room's welcome carries each table's `checkpoint` (its latest stored checksum and
  that count). A freshly built publisher compares it with its own checksum at that count: a match trusts the log up to
  there (commands past it are cut back and resent, at most a checksum interval), a mismatch or no proof replaces the table
  from the host's log (`start`, after a same-count `rewind` that reopens an ended table). A host `rewind` to the current
  count on an ended table reopens it (ended cleared, end alarm cancelled, idle alarm re-armed).
- **The log in frozen chunks.** Hibernation evicts a room from memory after about 10 s of quiet, which is common
  between moves, so a memory-only log would mean a full re-upload after most pauses, and a log past the 1 MiB WebSocket
  message would never fit one resend. The room stores one row for the header (at `start`/`log`) and one row per
  completed chunk of 20 commands, with the checksums that fall in it, written once when the chunk fills and never
  rewritten. The unfinished tail (under 20 commands) lives in memory and is written to one `t1:tail` row, with its checksums, each
  time the host's socket closes or is replaced, when the game ends, on the first batch of a table (so a short burst
  followed by quiet and a hibernation is never lost whole), and while the host streams when a batch arrives
  over 60 s after the last write (at most 60 rows an hour, plus one per table; a close in a woken room that has not loaded the table writes
  nothing, so it cannot overwrite the stored tail; overwritten each time; deleted when a frozen chunk
  supersedes it, a rewind cuts it or a `log` replaces the table), so a host who closes the app mid-game leaves
  watchers the log to within about a minute of its last command (commands broadcast since the last tail write, within the last minute, are the window of loss; a write per batch would cost a row per batch) (a close that lands in a room that has just woken keeps
  the last stored tail, which is at most a minute old; the host's later resend heals the rest). A woken room loads the header and chunks and
  asks the host for the tail with `resend { from: <stored count> }`, answered with an ordinary `commands` batch (or,
  when `from` is 0, a `log` with the header and first commands, then `commands` batches). That is about one row per 20
  commands (rows written are the scarcest free-plan quota, shared with sync and global stats); a rewind deletes the
  chunks past the cut. The meta row holds the host token hash, createdAt, a last-host stamp (written at most hourly,
  for the 12-hour idle rule) and, once, the end and outcome. The whole log is capped (`MAX_ROOM_LOG_BYTES`, 8 MiB of
  commands): past it the room refuses `too-large` and ends the table for watchers. A woken room does not know how far its
  watchers got, so before it takes the host's first batch after loading it sends them `rewind { to: <what it holds> }`,
  and the batch re-appends from there (a refused `rewind` past what it holds asks the host to resend like a refused
  batch). The host is not sent `resend` on `hello` (its `welcome` already carries `hasHeader` and the command
  count); it is sent for an out-of-order batch or rewind and for a watcher joining while the room is unverified.
  Reads: a wake re-reads the header, every chunk and the tail (one row each), not once per watcher join: a 3,000-command
  game is 150 chunks, so a wake costs about 150 rows read, and a game woken 300 times (a pause of over 10 s between
  moves) about 45,000, which the 5 million a day read allowance covers for about 100 such games a day. A joining
  watcher gets the log in
  parts of about 512 KiB (a `log`, then `commands` batches, then `end` when the table ended).
- **WebSocket hibernation.** Incoming WebSocket messages are billed as 1/20 of a request and outgoing ones not at all,
  and a hibernated room costs no duration. A game of about 600 commands an hour costs about 30 Durable Object requests
  an hour, plus a handful per watcher joining.

## 3. Where this is going (Quin, 2026-11-19)

Watching is step one. The next steps are **chat**, then **true multiplayer: several seats at a table and several tables
in one room** (Epic Multiplayer pods, [epic-multiplayer-plan.md](epic-multiplayer-plan.md) option B: one engine per
group plus a pod coordinator). The room is shaped for all of it now so none of it means a new server:

| Step               | Room                                                                      | What it adds                                                                                        |
| ------------------ | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 1. Watch (this PR) | one table, its host, watchers                                             | the room, the `room` and `game` channels, live viewer, Discord button and count                     |
| 2. Chat            | same                                                                      | `chat` channel (`say`/`said`), display names, per-participant rate limit, a short in-memory backlog |
| 3. Seats           | one table, host plus up to 3 seats, watchers                              | seat tokens bound to a `playerId`, `propose` to the host, `refused`; build match required; no undo  |
| 4. Tables and pods | several tables, a host each, seats, watchers                              | `tables` capability; a pod coordinator's shared state as its own channel, owned by one host         |
| Later              | host migration, lobby/matchmaking, reconnect by seat token across devices |

Rules that keep the growth path open:

- **Participants, not sockets.** Everyone in a room is a participant with an id, a role (`host`, `seat`, `watcher`), a
  table (for host and seat) and later a name. The roster is broadcast; the watcher count Discord shows is read from it.
- **Channels.** Every message is `{ v, ch, kind, ... }` on `room`, `game` or `chat`. Each side ignores what it does not
  know; `hello`/`welcome` swap capability lists (`watch`, `chat`, `seats`, `tables`).
- **Every game message names its table** (`t1` until step 4), so tables are a matter of the room holding a map.
- **Authority stays with each table's host.** The room orders and relays; it never runs or judges a game. A seat's
  `propose` goes to its host, which dispatches it only when the engine's legal actions belong to that seat's player.
- **Tokens, not trust.** The room issues the host token (and later seat tokens) and keeps their hashes; a role comes
  only from a token.

## 4. Protocol (`packages/sync-worker/src/room-protocol.ts`, shared with the client)

HTTP:

- `POST /room`: creates a room with its first table and answers `{ roomId, hostToken, table }`. Rate limited per IP
  (`DEFAULT_ROOMS_PER_IP_PER_DAY`, 20) behind the kill switch `ROOMS_ENABLED`; Turnstile when `TURNSTILE_SECRET` is set.
- `GET /room/:id/ws`: the WebSocket upgrade (origin-checked like every route). The first message is `hello`; a valid
  `hostToken` makes the sender the table's host (a reconnecting host takes its place back and the old socket is closed),
  otherwise a watcher.

Messages (full shapes in the file): client to room `hello`, `start`, `commands`, `rewind`, `log`, `end` (reserved:
`propose`, `say`); room to client `welcome`, `roster`, `table`, `closed`, `refused`, `resend { from }`, `log`, `commands`,
`rewind`, `end` (reserved: `proposal`, `said`). Only a table's host may send its `game` messages.

Limits (vars in `wrangler.jsonc`, documented like the others): `MAX_ROOM_PARTICIPANTS` 25, `MAX_ROOM_MESSAGE_BYTES`
64 KiB (a `start` or `log` up to just under 1 MiB, the WebSocket cap), a room closes 12 hours after its last host
message, or 5 minutes after every table ended; `MAX_ROOM_LOG_BYTES` 8 MiB per table. `hello.name` is ignored until chat.
A `rewind` that cuts an ended table reopens it. `TableInfo` carries `hasHeader` (the room needs `start`/`log` when false).

## 5. Client pieces

1. **Per game, chosen in setup (Quin, 2026-11-19):** "Let people watch this game" in table setup and on the campaign
   Briefing sets `SessionConfig.watchable`; only a watchable game streams, and nothing is spawned or connected until
   one begins. The setting "Always allow watchers" (Settings, More), off by default, only pre-ticks that toggle.
2. **Live publisher:** a `live-room` worker owns the WebSocket (main thread only posts events, per the offload rule).
   The engine worker sends it the header at game start and each command as it is applied, over a `MessagePort`, the way
   it feeds the presence worker. It creates the room on the first command of a game (at once when that
   command came while the worker was still loading: the game's message then says `played`), reconnects with backoff, and
   answers `resend`. It posts the room's watch link and watcher count back to main and to the presence worker.
3. **In game:** a small "watching" badge with the count on the board's top bar while anyone is watching, and "Copy
   watch link" in the pause menu while the room is open.
4. **Watch link:** `https://marvel.champions-digital-game.com/#watch=<roomId>` (desktop and phone apps link to the web
   version, as replay links do). Boot reads it like `#replay=`, opens replay mode on a **live source**: the replay
   backend takes appended commands and rewinds, and the transport follows the newest position unless the viewer has
   stepped back ("Live" button jumps back). Ended games become ordinary replays. Hand cards stay hidden the way a
   replay shows them.
   A game on a self-hosted server names it (#1456): `#watch=<roomId>&server=<address>`, and
   `marvelchampions://watch/<roomId>?server=<address>`. A link without a server is the official server's, whichever
   server the viewer's own rooms use. For a server the viewer does not use yet, the loading screen asks first; a server
   that wants its password asks for it there too, and the game then opens by itself. Cancel goes to Title. On the web
   version on a desktop, "Open in the desktop app" or "Continue in the browser" comes before that question.
5. **Discord:** while the room is open the presence card gets a second button, "Watch live", and the state line ends in
   "· N watching" when N > 0. A game on a self-hosted server gets no button: its address is for the people its owner
   gives it to, not for everyone who sees the profile. (Discord hides your own buttons from you; checking it needs a second account.)

## 6. Not in this first step

Chat, seats and proposals, multiple tables, host migration (built later: `docs/host-migration.md`), version-pinned viewers (the web build always being the newest), Turnstile on room
creation (shared follow-up with transfer and sync), and a lobby screen.

## 7. Rooms and playing together: Quin's requirements (2026-11-19)

For the stacked PRs after this one (2: rooms and lobby, 3: play together):

- **Whose turn it is.** Every seated player and watcher sees, in one fixed place, whether it is their own turn (or
  their own decision) or someone else's, and whose.
- **Names.** Joining a room asks for a display name, shown on the seat and the hero it controls.
- **More than one hero per person.** A participant may control several heroes (seats) if the host allows it.
- **Host controls.** The host decides how the game is played: strict rules (the game as written, no adjustments) or
  host control (the host may allow Manual adjust, Undo and other changes, decide on requests to modify something),
  which rules and house rules are on, and which mods (custom packs) are allowed. A request to change something is the
  host's call. These live on the room as host-only settings, shown to everyone in the lobby.

## 8. Rooms and the lobby (issue #880, stacked on #878)

What a player sees:

- **Title → Play online:** "Host a room" or "Join a room". Joining takes a 6-character code (typed, case-insensitive)
  or a link `https://marvel.champions-digital-game.com/#join=<code>` (and `marvelchampions://join/<code>`). A
  copied link also names the room's server (`&server=official`, or a self-hosted server's address), since two servers can
  use the same code.
- **Your name:** asked the first time you host or join (a setting, "Online name", changeable later), at most 24
  characters, shown on your seats and in chat.
- **Lobby:** the code and a Copy link button; everyone in the room with their name and role; the seats (one per hero
  the host sets up) with who holds each; chat; the host's settings, read-only for everyone else.
- **Seats (Quin, 2026-11-20: players bring their own hero and deck):** the host sets the table up (scenario, seat count,
  difficulty, rules, allowed mods) and the lobby holds that many open seats. Each player picks THEIR OWN hero and deck on
  their own device (saved, imported, custom and precon decks) and sends it with their seat; the host may preset a deck for
  a seat, which the holder can replace. The lobby shows each seat's deck as a summary only (hero, aspect, deck name, card
  count, mods); the full list goes to the host alone. At Start the host's engine judges every deck (legal under
  `validateDeck`, every card known in the host's pool, mod cards only from allowed mods at the same version) and tells
  only that seat's holder why theirs fails (`deck-refused`). A participant asks for a seat and the host approves it, or the host gives one out. A participant may hold
  more than one seat only when the host allows it. The host may hold seats too.
- **Host controls** (room settings, host-only, broadcast to all):
  - Play mode: **Strict** (the game as written: no Undo, no Back out, no Manual adjust, no rule changes mid-game) or
    **Host control** (the host may allow Undo/Manual adjust and decides any change request).
  - House rules: the table rules the game already has (`TableRules`), chosen by the host.
  - Mods: which of the host's installed custom packs the game may use; a joiner who lacks one sees which and where to
    get it, and cannot take a seat until they have it at the same version.
  - Several seats per person: on or off.
  - Chat: on or off.
- **Start:** the host presses Start when every seat is held. The game starts on the host's device as a watchable
  game; in this PR seated players follow it as watchers with their seats marked (playing it is #881).
- **Known gap (for #881):** the lobby shows which allowed mods a guest lacks and disables the guest's own Take, but the
  host can still approve a request or give a seat to a guest who lacks a mod. In this PR seated players only watch, so
  nothing breaks; #881, where seats play, must refuse or warn at approval and at Start.
- **A game belongs to one room:** the host's game config carries the lobby's room id (`SessionConfig.room`, left out of
  live headers and replay files like `watchable`); the room worker attaches a game to the hosted lobby only on a match,
  so a later single-player game never joins an old lobby. The room is left when the game hands back to the Title, for
  the host and for a guest leaving the watch.

Room and protocol (built, `packages/sync-worker`; extends `room-protocol.ts`, and a room created without `lobby` behaves
exactly as watching did):

- `POST /room` takes `{ lobby: true }` and also returns a 6-character `code` (the transfer room-code alphabet). A small
  `RoomCode` Durable Object per code (`room-code-store.ts`, migration `v6`) maps it to the room id. `GET /room/code/:code`
  (any case, dashes and spaces ignored) answers `{ roomId }` or 404; it is limited to 60 lookups an hour per IP, a soft limit
  counted in memory (no row; it resets when the limiter object is evicted, and the 31^6 code space is the real defence). A code collision draws another code (8 tries); the directory entry expires with the room: it is created
  with the room's 12-hour idle time plus an hour of margin (so the two alarms never race), the room moves it out whenever its own idle alarm moves out, and the room deletes it
  when it closes (an alarm in the directory drops an entry whose room never came back to say so; a refresh writes a missing entry back for
  the same room). Only the room a code belongs to may refresh or release it. A failing directory call is tried twice and
  then ignored.
- `hello` carries `name` (trimmed, at most 24 code points in a lobby room (a watch room's `hello` may carry up to 32 and ignores it), required in a lobby room: otherwise `refused name-required` and
  the socket closes; other rooms ignore it), `build { appVersion, contentVersion }` and `seatTokens`. Roster participants
  carry their `name` and `build`. A lobby room advertises caps `watch`, `chat`, `seats`.
- The room sends `lobby { code, settings, seats }` after `welcome` to a joiner and to everyone after each change.
  `settings` is `{ playMode: "strict" | "host", tableRules, mods: [{ id, version }], multiSeat, chat, appVersion,
  contentVersion }`; the two versions are the host's build, stamped by the room from the host's `hello` (never taken from a
  `lobby-set`). `seats` is `[{ id, label, holder?, holderName?, requested? }]`, at most 4.
- Host only: `lobby-set { settings?, seats? }` (a kept seat id keeps its holder, requests and token; turning `multiSeat`
  off is refused `multi-seat` while someone holds two), `seat-assign { seat, participant }` (a connected participant; the
  host may also `seat-request` a seat for themselves and it is granted at once), `seat-deny { seat, participant }` (turns
  down a request, or takes the seat from its holder). Participants: `seat-request { seat }`, `seat-release { seat }` (gives
  up a seat or withdraws a request). `LobbySeat` gets a `table` field when several tables arrive (step 4). A request or assignment is refused `build-mismatch` unless the participant's `build`
  equals the host's in both versions (a missing build never matches), `multi-seat` for a second seat while `multiSeat` is
  off, `seat-taken`, `no-such-seat`, `no-such-participant`. Only `bad-message`, `too-large` and `not-allowed` count toward
  the room closing a noisy socket.
- **Seat decks** (`room-protocol.ts` `RoomDeck`: name, identity card id, hero name, aspects, `{ cardId, quantity }`
  lines, mod refs `{ id, version }`; at most 16 KiB of JSON, 120 lines): a seat's holder sends `seat-deck { seat, deck }`; the host
  may send one for any seat it does not hold, which is a **preset**. The room stores the deck in the seat's entry of the
  `lobby` row (rewritten only when it changes) and broadcasts only `seat.deck`, a `RoomDeckSummary`, in `lobby`. The host
  asks `seat-decks-request` and gets `seat-decks` with every full list, to itself alone. A holder who replaces a preset with their own deck keeps the preset behind it: when they give the seat up (or the host takes
  it back) the preset comes back, and their own deck goes. A host preset over a deck its holder chose is refused `not-allowed`
  (take the seat back first); over a preset or an empty seat it is accepted. A seat the host removes loses its deck.
  `RoomDeck.deckId` is attribution only (the precon's starter deck id, or the player's own deck id), so stats and Past games
  name a room game's decks like local ones; the deck's own line order is kept so the shuffle matches the local path. At
  Start the host sends `deck-refused { seat, code, reason }` for each failing seat, which the room relays to that seat's
  holder alone. `seat-deck` is rate limited per participant (burst 4, then one every 3 s) and for the room (burst 20, then
  one every 2 s); a refused one is `rate-limited`, `too-large` or `not-allowed`. `LobbySeatSpec.label` is now optional.
- **Seat decks on the client** (`platform/room.ts`): `chooseDeck(seat, option)` puts one of this device's own `DeckOption`s (saved,
  imported, custom or precon, which must be seatable here) in a seat I hold; `presetDeck` is the host's version for any seat. Each
  seat in `RoomState` carries `deck` (the summary) and, on my own seat only, `deckProblem` (`code` and the engine's `reason`, gone
  once the deck or the allowed mods change or I choose again). The host's `startRoomGame(base)` (`live/room-start.ts`) needs
  every seat held, asks the room for the full lists, judges them in `workers/room-deck-check.worker.ts` (`live/room-deck.ts`:
  mod refs first (`mod-missing`, `mod-version`, `mod-not-allowed`), then unknown cards, then `validateDeck`), sends `deck-refused`
  for each failing seat (a seat the host holds is read from the result instead), and otherwise starts the game with the seats'
  decks as its players, in seat order. A check that cannot run, or that does not give one verdict per seat, starts nothing.
  The check also applies the table rules: Unique Icon (a later seat whose hero matches an earlier one is refused, naming the
  hero; RRG 1.8 p. 45) and the Team-Up replacement for the other seats' heroes (Appendix I, p. 50). Building the room list from
  a deck and judging decks both run in `workers/room-deck-check.worker.ts`, which keeps the packs main sends it (each once).
  **Decided gap:** the local Table setup's same-name swaps (`applyDeckSwaps`, `name-conflicts.ts`) are not offered in a room;
  a card that cannot enter play stays in its deck, as the engine handles it, until the host's room Start offers the swap.
- A seat whose connected holder runs a build that is not the host's (restored by token after an update, or the host changed
  build) stays held and is sent with `mismatch: true`; its holder may not act for it until the builds match (the later play
  step enforces that). Restoring by token also obeys `multiSeat`: an extra seat is refused `multi-seat` and stays with its
  old holder.
- Names and chat lines are NFC-normalized, format characters (zero-width, bidi) are removed, controls and line separators
  become spaces, and they are cut by code points; a name needs at least one visible character; an over-long chat line is
  cut to 280, not refused.
- An assignment sends that participant alone `seat-token { seat, token }` (192 random bits; only its SHA-256 is stored).
  A hello whose token opens a seat is answered with that same token, before the lobby.
  A reconnect is a new participant id: `hello { seatTokens: [...] }` puts the sender back in the seats those tokens open
  (the token is the credential, so it also takes the seat from the id the same player held before), and the same token
  keeps working. A disconnected holder keeps the seat (shown with `holderName` and no roster entry) until released or taken
  back by the host; a disconnect withdraws that participant's pending requests.
- Chat: `say { text }` (control characters become spaces, 1 to 280 characters, 1 a second with a burst of 5 per
  participant, `rate-limited` over it, `not-allowed` when chat is off or the room has no lobby) and `said { from, name,
  text, at }` to everyone including the sender. The last 50 lines are kept in memory and in one small `chat` storage row (written with each line, at most
  50 lines of 280 characters, reloaded on the first line or join after a wake) and sent to a joiner in a
  `chat { kind: "backlog", lines }` message after `welcome` (not when empty or chat is off), so a room that hibernates
  keeps its history for late joiners.
- Host activity: `host-activity { step, scenario? }` from the host (`scenario`, `table`, `modular`, `decks`, `starting`, or
  `idle` to clear) is relayed to everyone as the lobby's status line ("The host is picking a scenario..."). Memory only: no
  row, never part of the lobby revision, rate limited (burst 4, then 1 a second), sent to a joiner, and cleared by `idle`,
  by the game's `start`, or when the host leaves. The client reports it only from the host's room-mode setup screens.
- A host's `seat-deny` of a pending request sends the requester `seat-denied { seat }` (the request is memory-only, so the
  client otherwise re-sends it after a wake). A lobby room hosts one game after another: the host's `start` on an ended
  table reopens it (a rematch), where any other room refuses it.
- Storage: the existing `meta` row gains `code` and `roomId` (lobby rooms only); settings, seats (holders, requests) and the
  seat-token hashes are one separate `lobby` row, not part of `meta` (which also carries the end outcome and the hourly
  host stamp), written only when the host sets or changes the lobby, a seat's holder changes (assigned, released, taken back, or
  restored by token) or the host's build is first stamped or changes. Pending seat requests are memory only (a woken room
  starts with none; the client asks again), and a participant's lobby messages are rate limited (burst 10, then 2 a second),
  so no loop of requests writes a row. A listed room also keeps a `listing` row (who listed it and at which host
  generation, so a hand-over or succession drops the old host's listing) and a `listPasses` row (the listing passes the room
  accepted, until they run out); both are written in the same put as the `lobby` row, never in `meta`. Nothing is written per chat line, join or leave. A socket with 50 soft refusals in
  10 seconds is closed. The cost notes are in `packages/sync-worker/wrangler.jsonc`.
- The room's limits and kill switch are the ones #878 set up.

### Live now: the public room list (issue #1598)

A host can list a room (`settings.listed`); the directory behind `GET /rooms/live` holds one entry per listed room
(`LiveRoomEntry`, `room-protocol.ts`). Besides the code, host, scenario, seats and `started`, an entry carries:

- `kind`: the room's mode when it is not Standard (Epic, Competitive).
- `campaign`: `true` when the room plays a campaign run.
- `difficulty`: the difficulty of the host's table plan, once it has one.
- `lang`: the host's game language, from `hello.lang` (a lowercase two or three letter code; the field is optional and
  kept with the participant, never in the roster).
- `scenarioId`: the id of the scenario in the host's table plan (`scenario` is only a name for display). Quick match
  finds rooms by it.
- `build`: the build the room seats; a player on another build can only watch.
- `askToSit`: `true` when the host approves each seat (`settings.askToSit`). It is republished when the host changes the
  setting. Quick match cannot seat a player there and skips it; Live now ignores it.
- `hostId`: who listed the room, on a server with `list-pass`. It is the account's id for listing, the same for every
  room that account lists. Players hide a host by it. Rooms on other servers carry none.

The official server asks for an account to list a room. It says so with the `list-pass` capability in `welcome`. The
client then gets a pass from `POST /sync/<space>/list-pass` and sends it as `listPass` in the `lobby-set` that turns
`listed` on. The route answers only for an account; a recovery code is not enough. It makes a pass for the fixed
`LISTING_SERVER_ID`, which the generic `POST /sync/<space>/server-pass` refuses, so a self-hosted server that claims that
id gets no listing pass from a player. A pass works once per room and only for a moment. A `lobby-set` that turns `listed`
on without a good pass, or with one the room has used, is refused `list-needs-account` and nothing changes. The pass is
only checked when `listed` goes from off to on, and the client drops `listPass` from any other change.

A host change (a hand-over or a succession) unlists the room, as does turning `listed` off. The new host lists it again
with their own pass. LAN and self-hosted rooms do not ask for a pass: they have no `list-pass` capability and list
without an account, with no `hostId`.

### Quick match: the directory finds the seat (issue #1599)

`GET /rooms/live/match` answers which listed rooms a player could sit in, best first, so the client can join one without
the player reading the list. It is judged by the directory over every entry it holds (up to `LIVE_DIRECTORY_MAX`), not
only the newest `LIVE_LIST_MAX` that Live now shows.

- Query: `scenario` (a scenario id), `difficulty` (`standard`, `expert`, `extreme`), `kind` (`standard`, `campaign`,
  `epic`, `competitive`) and `lang` (a two or three letter code); each is `any` when left out or given as `any`. The
  asker's build is required: `appVersion`, `contentVersion` and, when it has one, `rules`. An unknown, repeated or
  malformed parameter, or a missing build, is a 400 `bad-request`.
- Optional `skip` (room codes) and `skipHost` (host ids): each a comma-separated list of at most `LIVE_MATCH_SKIP_MAX`
  (50) items, each a room code or a `hostId` in its usual shape; more than 50 or a bad item is a 400. These carry the
  rooms and hosts the player hid, so they never use up the answer's 8 places. A listed room that matches a skipped code or
  a skipped `hostId` does not fit. (`LiveMatchAsk.skipCodes` / `skipHosts`; `liveMatchQuery` writes them.)
- A room fits when it is listed, has not started, has a free seat, has no password, does not have the host approve seats
  (`askToSit`), is not skipped, seats the asker's build
  (`sameRoomBuild`; an entry that names no build cannot be judged and does not fit), and matches each ask that is not
  `any`. A room that has not said its scenario, difficulty or language yet fits only an `any` for it. A campaign room
  fits only `kind=campaign`: `any` leaves campaign rooms out.
- Answer: `{ rooms: LiveRoomEntry[] }`, at most `LIVE_MATCH_MAX` (8), fullest first (fewest free seats, so games fill and
  start sooner), then the most recently published, then by code. The fit rule and the order are `matchLiveRooms` in
  `room-directory-protocol.ts`, shared by the directory, the client and the tests.
- The directory only knows the hidden rooms and hosts the ask names (`skip`, `skipHost`); the client still drops any it
  missed from the answer and tries the rest in order; a room can fill between the answer and the join, so it tries the next one. When nothing
  fits it offers to host a listed room with the same settings.
- The answer is never cached (a room that just filled must not be offered), each address may ask
  `ROOM_MATCHES_PER_IP_PER_HOUR` (120) times an hour (429 `rate-limited` with `Retry-After`; counted in memory, no row),
  and a bad query is refused before an ask is counted. A server that lists nothing (`LIVE_LIST` off) or has no
  directory answers `{ rooms: [] }`, as `GET /rooms/live` does. The self-hosted room server answers the same route over
  its own directory, behind its password like every other call.

### Removing someone (issue #1598)

Rooms are found by strangers in Live now, so the host can put a participant out. The capability is `remove` (every lobby room
lists it in `welcome`; a client shows the controls only for a room that does).

- `participant-remove { participant, block }`: the room's host only (the organizer in an Epic room; a table host cannot). Refused
  `not-allowed` from anyone else and for oneself or the host, `no-such-participant` for an unknown id, `rate-limited` with the
  other lobby messages, `not-saved` (nothing changed) when the write fails.
- `participants-unblock`: the host only; the room forgets everyone it kept out.
- `blocked { count }` (server to the host only, never who): sent after the host's `welcome`, after each removal that kept someone,
  and on unblock. The client shows "Let removed players back in (n)" from it.
- The removed participant gets `closed { reason: "removed" }` (the reason an admin's removal already uses) and the socket is
  closed. They leave the roster; the seats they held open and their seat token, seat key and claim code stop opening them; a table
  they hosted loses its host. One lobby turn and one put store the lobby row and the `blocked` row together.
- **After the game has started** a seated player may be removed too: the seat becomes vacant, as when its player leaves, and the
  host takes it over (`take-over`) or gives it to someone (`seat-assign`). With `handover` off the seat is freed too (it is not
  kept for them, as a seat they gave up themselves would be), so the host may seat somebody else. The game itself is untouched.
- **`block: true`** also keeps them out: the room stores the last 50 (the oldest dropped) in its own `blocked` storage row, and
  refuses a later `hello` that matches any of: the SHA-256 of the `seatKey` (never stored raw), the SHA-256 of the `deviceKey`
  (below), a hash of the server pass's `player` (self-hosted servers that ask for a pass), or a hash of the address as `clientKey`
  counts it. The refusal is the same `closed { reason: "removed" }` and a closed socket, before the password door, a seat token, key
  or claim code is looked at. Only the room's own token is never refused (and the host's own address and device key are never stored). A table's host token is
  spared an address-only match, never a key match (seat key, device key or pass). A table host's own keys are not recorded on the
  table, so removing someone with block does not clear the host of a seatless table whose connection had dropped: that table keeps
  its old host until host migration's vacancy grace or the organizer reassigns it. The same person's other connections (same seat key, device key or pass) are removed with them. A
  block by address also keeps out new joiners behind the same address, but spares people already seated: an address-only
  match (no seat key, device key or pass of theirs) does not turn away a `hello` whose seat token or seat key opens a seat that
  person holds now, so a player at the same network keeps their game. Two people kept out behind one address stay two entries (one is not folded into the other by the address); the same person
  is one entry only by a key of theirs. The address and pass hashes carry a per-room random salt
  (the `blockSalt` row, made with the room's first block and kept when the list is cleared), so a stored hash means nothing
  outside this room.
- **`hello.deviceKey`** (optional, `DEVICE_KEY_PATTERN`: 22 base64url characters): every client sends one, sync identity or not,
  because a guest with no sync identity sends no `seatKey`, holds no pass, and on a LAN, in a household or in a test shares the
  host's address, so nothing else could keep them out. The device holds one random 32-byte secret (`platform/device-room-secret.ts`,
  `mc-device-room-secret`, a device-local key that device sync and a save from another platform never carry); the key for a room is
  `base64url(HMAC-SHA256(secret, "room:" + roomId))` cut to 22 characters (`live/device-key.ts`, derived in the live-room worker, the
  secret read on main and sent in `init`), so a room cannot tell that two keys are one device and a key opens nothing. It goes to
  every server, the official one and a self-hosted or LAN one, since it says nothing about the player. The room keeps only its
  SHA-256 (in the participant's attachment as `deviceIdent`, never in a roster or welcome, and in a `blocked` entry). It is never
  required: an absent one is never refused, a malformed one refuses the hello as a malformed `seatKey` does, and an older server
  ignores the field (the parser checks the fields it knows and rejects none it does not). Limits: the same browser profile is one
  device (two tabs are one), and clearing site data makes a new one, so a block is a courtesy, not a ban.
- The address comes from the Worker (`X-Client-Address`, written from `CF-Connecting-IP`, a client's own is dropped) and is kept as an
  `ip:` tag on the accepted socket so it outlives hibernation; the self-hosted room server's socket tells it, and the pass's
  player, itself. A watcher with no device key, seat key, pass or known address cannot be kept out (a current client always sends a
  device key).

### A server with a password (issue #1457)

Every self-hosted server has a password (`docs/self-hosted-room-server.md`); the official server has none.

- **The token:** the player types the password once per device and server. `live/room-access.ts` trades it for a token,
  keeps that in IndexedDB and puts it on every call and socket. Nothing is looked up or sent for the official server.
- **Who can join (#1454):** a server may also ask for a recovery code or an account, which `/health` says in `join`.
  The game then gets a pass for that server from the sync Worker and sends it with the password
  (`packages/room-server/README.md`, "Who can join"). A player who has too little after a change is refused as below.
- **A refusal is a dropped connection that waits for the player, never the end of a room.** A call answered 401 or a
  socket closed with 4401 (a server that just got a password, or a new one) sets `RoomState.locked` (or
  `LiveStatus.locked` for a game others can watch). The room, its seats, the host's token and the game stay as they are,
  nothing is retried, and a seat claim's clock stands still.
- **A watch link** asks for the password over its own loading screen (`live/watch-open.ts`, `scenes/boot.ts`), then opens
  the game.
- **Entered once, heard everywhere:** saving the password announces it on the `mc-room-access` channel. Every worker and
  tab that waits for that server tries again at once (`onceEntered`).
- **One place asks** once a room or a game is open: `scenes/room-password.ts` opens the Room server dialog over the screen that is up, on the room's own
  server, without changing the server in use. Cancel in the lobby or a game leaves the room waiting; the lobby's footer
  and the pause menu offer **Enter the password** for as long as it does, and a watcher's bar has **Sign in** in the
  place of Go live. Cancel on Play online only stops trying to get in: a host who
  reloaded keeps its token and its game, and Live now has a **Rejoin** row for the room that makes them the host again.
  The same goes for Cancel, Back or giving up while a server does not answer.

## 9. Playing together (issue #881, stacked on #880)

What players get:

- **Seated players act.** A seat's holder plays their hero's decisions on their own device: their turn's actions, their
  choices in the villain phase, defending, paying, targeting. The host still runs the game.
- **Whose turn** (Quin, §7): one fixed place in the top bar says "Your turn", "Your choice" or "<Name>'s turn" /
  "Waiting for <Name>" for everyone, with the hero's name, the same on every device. A watcher sees whose it is.
- **Several heroes per person** when the host allowed it: the player acts for each seat they hold.
- **Strict vs Host control** (from #880, already enforced on the host): in a Strict room nobody can Undo, Back out or
  Manually adjust. In Host control, a player's "Ask the host to undo" or "Ask for a change" goes to the host as a
  request the host accepts or declines; only the host's device performs it.
- **Away seats:** a seat whose holder drops shows "away". The host can take the seat over (act for it) after a
  confirmation, and give it back when the player returns with their seat token.
- **Version gate:** a seat marked `mismatch` cannot act; its holder sees why.

How it works (host-authoritative, as §2 says):

- Every seat holder's client runs the same engine on the same log, like a watcher, so its table is the live game.
  Where the engine's legal actions are addressed to a player whose seat the client holds, the board becomes
  interactive for that player only, exactly as a local game does for the active player.
- An action becomes `propose { table, command, base }` (`base` = the log length it was built on). The room forwards it
  to the table's host as `proposal { from, command, base }`. The host's engine dispatches it only when `base` equals
  its log length and the legal actions belong to a player whose seat the proposer holds; the accepted command then
  streams to everyone as a normal `commands` batch. Otherwise the host answers `refused { reason, base }` to that seat
  alone (stale, not-your-turn, illegal), and the proposer's client simply keeps following the log.
- No optimistic local apply: the proposer's board shows the move as "sent" until the echo arrives (a round trip of a
  few hundred ms). Optimistic apply with rollback is a later improvement if the latency feels bad.
- Villain-phase choices addressed to a seat (who defends, which card to discard) are proposals from that seat. A seat
  that is away blocks the game until it returns or the host takes it over; the host sees a "Waiting for <Name>" prompt
  with "Take over".
- Requests (Host control): `request { kind: "undo" | "adjust", note }` from a seat to the host; the host's answer is a
  normal rewind or command, or `request-declined`. Strict rooms refuse requests outright.
- Watchers are unchanged. The watcher count excludes seated players.

Hands on screen (#887, Quin 2026-11-21): the engine keeps every hand, but a room game's board draws only the hands of
the seats this device acts for (a guest its own, the host its own and any it took over); every other hand is card backs
with a count, with no hover or inspect, and a guest's turn does not turn its hand face up on the host's board. Watchers
never see hands (every lobby game's live header carries `roomHandsHidden`). The lobby setting "Host sees every hand"
(`LobbySettings.hostSeesHands`, default off, host-only, not changed by Strict) shows them all on the host's own screen
only. A guest sees the hand of any seat it holds, and the host its own seats and those it took over. Manual adjust
(Cheats only, host only) still lists every hand, and a saved replay file shows every hand.
Single player and one person playing every seat (no room) are unchanged. This hides what is drawn only; #924 is the real
per-seat hiding.

Not in this step: hidden-information enforcement between seats (co-op lets players talk about their hands; each seat
sees the table the host's sealed view gives, as replays do), host migration (#884), cross-device seat moves (#886).
Both of the last two are built since: docs/host-migration.md and docs/seat-moves.md.

Room and protocol (built, `packages/sync-worker`, capability `play`; the lobby room advertises it):

- Seat holder to room: `propose { table, command, base }` and `request { table, what: "undo" | "adjust", note? }` (`what`,
  because `kind` is the envelope's discriminator). Host to room: `proposal-refused { table, to, reason: "stale" |
  "not-your-turn" | "illegal" | "strict", base }`, `request-answer { table, to, accepted }`, and on the room channel
  `take-over { seat }` / `give-back { seat }`.
- Room to the table's host: `proposal { table, from, seats, command, base }` (`from` is the proposer's participant id,
  `seats` the seat ids it holds that may act) and `request { table, from, what, note }` (note cleaned, at most 140
  characters, `""` when none). Room to the participant named by `to`, and to nobody else: `proposal-refused { table,
  reason, base }` and `request-answer { table, accepted }`.
- Who may propose or request: a connected participant who holds a seat, the host excepted (the host's engine acts
  directly), whose build equals the host's, on a seat the host has not taken over. Otherwise a soft refusal:
  `not-seated`, `build-mismatch` (holds seats but none may act), `out-of-order` (the table has no header or has ended),
  `no-such-participant` (no host connected), and `strict` for a `request` when `settings.playMode` is `strict`.
  Proposals are limited to a burst of 10 then 4 a second per participant, requests share the lobby bucket (burst 10,
  2 a second), both capped at the ordinary message size (`too-large`). Nothing here is stored: no row, no alarm.
  `proposal-refused` and `request-answer` from anyone but the table's host are refused `not-allowed`, and a `to` that is
  not connected `no-such-participant`.
- Seats gain `player` (an engine player id string or a seat index the host sets in `lobby-set`; opaque to the room,
  dropped when a later `lobby-set` omits it) and `takenOver`. `take-over` is the host's, for a held seat whose holder is
  not connected (else `not-away`); it is stored with the seat. The returning holder gets the seat back by token but may
  not act until `give-back`. A seat that changes hands loses `takenOver`.
- The roster's `watchers` count leaves out seat holders (an assigned holder plays); the roster is re-sent when holders
  change. The room has no other presence count.

## 10. Several tables: Trickster Takeover Epic Multiplayer (issue #882, stacked on #881)

Rules: docs/epic-multiplayer-plan.md §1 (settled 2026-11-20: one Loki, God of Lies and one Worlds Collide for the whole
game; pods scope only the "your pod" abilities). Architecture: that plan's option B, mapped onto rooms:

- **A table per group.** A room in Epic mode holds 2 or more tables (`t1`, `t2`, ...), each a group of 1 to 4 seats with
  its own host, engine, log, encounter deck and difficulty. Every game message already names its table. Lobby seats gain
  `table`; the lobby gains `tables` (id, name, pod, difficulty, host participant) and `pods` (which tables share a pod).
  Each table's host is one of its seat holders, picked by the room host (the organizer). One device may host only one
  table.
- **The coordinator runs on the organizer's device.** A pure `PodCoordinator` reducer (plan §4 item 1) owns the shared
  state: Loki's hit points and flip, Worlds Collide's threat and target, the game outcome, and each table's status. It
  runs in a worker on the room host's device, which also hosts its own table.
- **A `pod` channel.** Table hosts send the coordinator their outbound events (`sharedVillainDamaged`,
  `sharedSchemeThreat`, `mangogEntered`, `doorEntered`, `synergyOffer`, phase status) as `pod:event { table, seq, event }`;
  the room relays them to the organizer only. The organizer answers with `pod:inbound { table, seq, event }` (`lokiFlipped`,
  `gameWon`, `gameLost`, `synergyGranted`, `stopAfterPhase`), which the room relays to that table's host, which applies it
  as an `externalEvent` command at its next command boundary, so each table's log replays alone. The organizer also
  broadcasts `pod:state` (the shared numbers and every table's status) for every device's pod strip. Events are
  idempotent by `(table, seq)` and re-sent after a reconnect. The room stores nothing per event; the coordinator's log
  lives with the organizer's game save.
- **Cross-table cards.** A player in another table of the same pod may attack The Mangog or thwart Door Between Worlds
  "as if it were in their game area": the proposal goes to the owning table's host as an ordinary seat proposal with a
  `remote` marker, judged by that table's engine; Overkill excess goes to the attacker's own Avatar of Loki (owner
  question pending, building option A).
- **Lobby.** The organizer picks Epic mode, the number of tables, pods and per-table difficulty, and the optional time
  limit (shown, not enforced: plan Q-D). Players pick a table and seat.
- **Board.** A pod strip: Loki's hit points, Worlds Collide's threat and target, each table's round and status, the time
  limit, a "choose a group in your pod" sheet, and a Loki-flip banner. Watchers can follow any table.
- **Drops.** A table whose host drops: the table waits; the organizer can mark it abandoned after a timeout (plan Q-C
  recommendation). The organizer dropping pauses the pod until they return (host migration is #884).
- **Coordinator lost.** A table that sent a shared event (Loki damage, threat on Worlds Collide) waits at its next quiet
  point for the coordinator's `sharedAck` (`PodState.awaiting`; its seats see `pod_waiting`). To recover, the organizer's
  device rebuilds the coordinator from its saved setup and log (`replayCoordinator(setup, log)`). Each table host then
  re-forwards its outbound events after the coordinator's `received` for it (duplicates are no-ops), and the coordinator
  re-sends `inboundSince(state, table, inboundSeq)`. If the coordinator cannot come back, a table host may after a
  timeout apply `Command podRelease` (authority-only, like `externalEvent`): the table plays on, and its unanswered
  event keeps its number for a coordinator that returns.
- **Cross-table timing (engine).** A remote attack or thwart is a real basic power in the attacker's table, made against
  a blank stand-in for the card. It is initiated when the owning table's engine accepts it: refused there, the attacker's
  table refunds the exhaust, the consequential damage and the spent hand cards. Each table keeps a copy of its pod's
  reachable cards (`PodState.reachable`, relayed as `podReachable`), so a card known to be gone is refused before
  anything is paid.

### 10.1 Room and protocol (built, `packages/sync-worker`, capability `tables`)

Epic mode is a lobby setting (`settings.mode: "epic"`; absent means `standard`, which behaves exactly as before). The
lobby advertises the `tables` capability in every lobby room.

- **Organizer and table hosts.** The room token's holder is the organizer (`Participant.organizer: true` in an Epic
  room). Each table has its own host, a participant with role `host` and `table` set. The organizer's `lobby-set` sets
  `tables: [{ id, name, pod, difficulty, host? }]` (2 to 8, including `t1`), `pods: [{ id, name }]` (derived from the
  tables' pod ids when omitted) and `seats` that each name their `table` (at most 4 per table). A table's `host` is a
  participant id: one of that table's seat holders, or the organizer's own id (the organizer hosts at most one table, or
  none); each participant hosts at most one table (`bad-table-host` otherwise, `no-such-participant` for an unknown id).
  An absent `host` keeps the table's host, `null` takes it away (the old host becomes a plain participant). A participant
  holds seats at one table only (`other-table`). The mode and the tables are locked once any table has a game
  (`out-of-order`).
- **Table host tokens.** A newly assigned table host is sent `table-host-token { table, token }`, privately (192 random
  bits, only the SHA-256 is stored in the lobby row, never in any broadcast). `hello.tableTokens` makes the sender that
  table's host again after a reconnect (the old socket is replaced, the table's tail stored, the lobby's `host` updated).
  A table host may stream (`start`, `commands`, `rewind`, `log`, `end`) its own table only and receives the proposals
  for its table's seats; it may `take-over`/`give-back` seats of its own table. It cannot set the lobby, and the room
  token never changes hands.
- **Logs.** Every table has its own header, chunk and tail rows and its own ended state (`<table>:end`; a one-table room
  keeps the end in `meta` as before), and each table's order, resend, rewind and size cap are its own. The room ends
  5 minutes after the last table ended (`meta.roomEndedAt`), or after 12 hours without a host message.
- **Watchers pick tables.** `hello.follow` and the `follow { tables: "all" | [ids] }` message choose which tables' logs
  a participant receives (absent means all); `Participant.follow` shows in the roster, newly followed tables send their log
  at once, and `roster.watching` counts the watchers (seat holders excluded) per table. `table` info messages go to
  everyone. A host is not sent its own table's log, but gets the others.
- A `follow` naming an unknown table is refused `no-such-table` and changes nothing. A seat holder always receives the
  tables where it holds a seat, whatever it follows. Switching back to `standard` is refused (`out-of-order`) once any
  table has a log, or while a table host is assigned; leaving Epic clears the kept pod state. Pod size caps are in bytes.
  The client always names the table it shows (unless it hosts it), so the game goes on coming through a reconnect the room
  has not put back in its seat yet, and when the seat moves to the player's other device.
- **Proposals and requests** go to the host of the table named in the message, and only a holder of a seat at that
  table (not mismatched, not taken over) may send them. A cross-table `remote` proposal (the Mangog, Door Between Worlds)
  is not built: it will be a `remote` marker on `propose`, judged by the owning table's engine (see the open owner
  question about Overkill in plan Q-A).
- **Pod channel** (`ch: "pod"`, Epic rooms only, `not-allowed` elsewhere): `pod:event { table, seq, event }` from a table's
  host is relayed to the organizer only (an event from the organizer's own table is dropped: the coordinator is on its
  device); `pod:inbound { table, seq, event }` from the organizer is relayed to that table's host only
  (`no-such-participant` when none is connected); `pod:state { state }` from the organizer goes to everyone, and the last
  one is kept in memory for joiners. Events are opaque, at most 16 KiB (state 32 KiB, `too-large`), limited to 30 then 10
  a second per participant (`rate-limited`) and never stored. Idempotence by `(table, seq)` and re-sending after a
  reconnect are the clients' job.
- **Costs.** No row is written per pod event, per proposal or per follow. Each table costs what a one-table room does
  (a header row, one chunk row per 20 commands, one tail row at most once a minute while streaming); the lobby row is
  written only when the lobby, a seat holder or a table host changes; a table's end is one row and the room's end one
  meta write. A woken room reads every table once when someone joins (about one row per 20 commands per table, plus 3 per
  table). Seats are capped by `MAX_ROOM_PARTICIPANTS` (25: 16 players in 4 tables plus 9 watchers fit, 8 tables of 4 do not, so raise the var for those); the organizer, table hosts and anyone presenting a valid seat token are let in even when the room is full.

## 11. Two teams: Civil War Competitive (issue #883, stacked on #882)

Rules: docs/competitive-mode-plan.md §1, with the answers and owner decisions in §1.10 (2026-11-20). Architecture: that
plan's §3.8, one `GameState` with two game areas and one authority, mapped onto rooms:

- **One table, two teams.** A competitive room has one table whose seats each carry `team: "registration" |
  "resistance"` (1v1 or 2v2). The room host runs the one engine (host-authoritative as in §9); every other seat
  proposes. Each team builds and seals a scenario for the other in the lobby (plan M8), and the trade happens at Start.
- **Whose turn.** Phases alternate by team (registration hero, resistance hero, registration villain, resistance
  villain; one shared round, Q3 B). The inactive team's seats can't act, except the choices a card gives to the enemy
  team (routed to that team's first player, N1) and their triggered abilities (Q11 A).
- **What each team sees.** Hands are private; a team never sees the deck it faces or the opposing scenario's modular
  list; facedown dealt cards stay hidden until revealed; a search shows the searched deck to the searching seat only.
  The views blank what a seat may not see. Known limit: in this host-authoritative design every device replays the full
  log, so hiding is enforced by the client, not by a server (a server-side projection needs a server authority, which
  the free plan can't run; noted for later). That matches the physical game's trust model and the plan's hot-seat note.
- **Outcome.** Per-team results with the equal-phases rule (p. 17), the tie-break policy as a lobby option (Q9 C, on by
  default), and different win conditions in the window as a tie (N4).
- **Watching.** Watchers see both areas; a watch delay (#887) matters most here, for streams.

### 11.1 Room and protocol (built, `packages/sync-worker`, capability `teams`)

Competitive is a lobby setting (`settings.mode: "competitive"`), one table (`t1`), and the host's engine is the one
authority (every seat proposes, §9; the room never reads a game, so "whose turn" is the host's engine's call, which
answers `refused not-your-turn`).

- **Teams.** `LobbySeat.team` (`registration` | `resistance`); at most 2 seats per team (`team-size`), and a participant may
  hold seats on one team only (`other-team`: hidden hands would be shared). `team-set { seat, team }` is the host's or the
  seat holder's; a `lobby-set` that omits a seat's `team` keeps it. `lobby.competitive.teams` carries per team only
  `{ submitted, ready }`. Mode and teams are locked while a game runs (`out-of-order`). Leaving Competitive drops the
  teams and the stored scenarios.
- **Sealed scenarios.** Each team builds a scenario for the other. `scenario-submit { team, scenario }` (opaque, at most
  40 KiB of JSON; the host or a holder of a seat on that team; its own slower rate bucket, burst 3, one per 5 s, since it
  writes a row) goes into its own `sealed` storage row, never into the `lobby` row, a broadcast or a `welcome`. A new
  submission clears that team's `ready`; any change of teams clears both. `team-ready { team, ready }` needs a
  submission (`not-ready`).
- **The reveal.** The host's `sealed-reveal` is refused `team-size` unless the seats are a 1v1 or a 2v2 with every seat on
  a team, `not-ready` unless both teams submitted and are ready. The room then sends `sealed { registration, resistance }`
  to that host alone, and the host's `start` is accepted only after it (any later change takes the reveal back). The
  host's device builds the two-team game from both and keeps them in its own game save; it may ask again after a reload
  while the game runs. A game's `end` clears the scenarios, readiness and reveal, so a rematch builds new ones. The stored room row never sends a submission to a guest, but
  the live game header carries the built config (so both scenarios), and every device replays the full log: hiding the other
  team's scenario from a guest is client-side only, the accepted limit below.
- **Known limit (§11).** The host's device sees both scenarios, so a host playing on a team knows the other team's
  modular list. Hiding it from the host would need a server authority; hot-seat and the physical game have the same trust
  model.
- **Tie-breaks.** `settings.tieBreaks` (default on, sent only in Competitive) is stored and relayed; the engine applies it.
- **Costs.** A row per submission (rate limited as above), a lobby-row write when readiness, a team or a seat holder
  changes, one `sealed` delete at the game's end; proposals write nothing, as before.
- **Who speaks for a team (owner question pending; recommended rule built).** A team's scenario and readiness are sent by
  a holder of a seat on that team; the host may too when it sits on that team, or for either team when it holds no seat.
  A change of a team seat's holder, of the teams, or of the rules or tie-break option takes both teams' readiness and the
  reveal back (before the game). While the game runs the play mode and tie-break option are fixed, and a participant who
  played one team may not take a seat on the other (`other-team`; tracked by participant id, so a fresh reconnect without
  its seat token is a limit of the design, as with any anonymous guest).

## 12. Room points and results (issue #909, 2026-11-21)

Room games now feed the achievements ([`achievements.md`](achievements.md#multiplayer-and-table-feats-909-2026-11-21)).
Nothing here changes how a room plays or what the Worker stores.

- **`roomPlay` on the host's save.** A device tracks how it played (the seats it held and took over, friends, chat sent,
  Strict, Cheats, Epic and team details) from the room states it already receives, and the host's finished save row
  carries it as `SaveMeta.roomPlay`.
- **A guest's finished row.** A seated guest's device writes one finished result row of its own per game, built from the
  game it replayed (`live/seat-finish.ts`), keyed by the game key so a reconnect writes it once. It is never offered as
  Continue, resume or rewind, and it is not uploaded to global stats.
- **`adjusted` on the stream.** When the host's game is adjusted (Manual adjust, or an acknowledged Undo past a reveal,
  #791), the rewind and `end` frames carry `adjusted: true`, so every device marks its own row adjusted and it counts
  for nothing. Epic tables now start with the room's Cheats setting.
- **Watch history.** A watcher who sees a live game to its `end` frame notes it in a local list
  (`mc-watch-history`, newest 200), which feeds Front Row Seat. It does not sync.
