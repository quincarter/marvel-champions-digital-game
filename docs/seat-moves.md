# Moving a seat to another device (#886)

A seated player moves their own seat to another of their devices in the middle of a game: a phone to the PC and back.
The host does nothing, and the seat's secret never leaves the old device. Builds on the live game rooms
([live-game-rooms.md](live-game-rooms.md)). The host can still give a seat to a returning player by name.

## What the player sees

- **On the same sync identity** (signed in, or joined with a recovery code): Play online on the other device says "You
  have a seat in room ABC123" with **Continue here**. Inside the room the same offer is a banner. Nothing moves until the
  player presses it.
- **Without sync, or on a self-hosted or LAN room:** "Move to another device" on the old device shows a claim code, a
  link and a QR code, which name the room's server too. The code is 6 characters, works once, and runs out after 5 minutes.
- **With a self-hosted server in use:** Play online offers the seat while it lists the official rooms too, and Continue
  here goes to the official server without changing the one in use.
- The old device says the game moved and goes on as a watcher. Signed in, it can take the seat back.

All of a player's seats on the device move together, or none does. A host's own hero can move too; hosting itself stays
on the first device until it is handed over ([host-migration.md](host-migration.md)).

## Proving it is the same player

The room must learn "this is the same player" and nothing about who that is.

1. Every device on one sync identity holds the same record-key secret. The client derives a seat master from it,
   HMAC-SHA-256 over `mc-seat-master/v1`, a purpose string no synced record uses.
2. For each room it derives `seatKey` = HMAC(master, room id), 32 bytes in base64url, and sends it in `hello.seatKey`. Two
   rooms cannot tell that two keys belong to one player.
3. The room keeps only the key's SHA-256: on the socket's attachment (`Participant.seatIdent`, stripped from the roster and
   the welcome) and on the seat (`StoredSeat.ident`, stripped from the lobby).

The offer on Play online is one small synced value naming the room. A device writes it only while the room knows it by the
identity it is synced to now. Link, sign in or switch accounts after taking the seat and nothing is offered (an offer
already out is taken back, as long as the device is still in the room) until the room is entered again; a claim code
still moves the seat.

No account id, session token or recovery code is ever sent to a room. The client sends `seatKey` to the official server
only; a self-hosted or LAN room gets claim codes.

## The messages

| Message             | From, to            | What it does                                                                                                      |
| ------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `seat-code-request` | holder to room      | Asks for a code for every seat it holds. A new code replaces the last.                                            |
| `seat-code`         | room to the holder  | The code and how long it lasts. The room stores its hash and end time on the seats.                               |
| `seat-elsewhere`    | room to a device    | The seats the same player holds on another device, each with its generation. Empty when none.                     |
| `seat-claim`        | device to room      | Takes the seats over, by `code` or by the `seats` it was told of. All or none. Carries their new secret, `token`. |
| `seat-token`        | room to the device  | The claim is stored: that secret, for each seat. On a reconnect, which of the secrets shown opened each seat.     |
| `seat-moved`        | room to the old one | Its seats are gone and its tokens spent.                                                                          |

A room that can do this advertises `seat-move`. Every lobby room does, self-hosted ones included.

## Why nothing is lost or answered twice

- **One claim wins.** Claims run in the lobby's one-at-a-time turn. `gen` on the seat counts its changes of holder and goes
  up with the claim, so a second device's claim names an old generation and is refused `claimed`. A code is removed in the
  same write that moves the seat. The device that shows it keeps it through a reconnect, and drops it once a lobby shows
  its seat with someone else.
- **One device acts.** A proposal is relayed only for a seat its sender holds at that moment. From the write on, the old
  device's proposals are refused `not-seated`, and its old token opens nothing.
- **No choice is lost.** The host holds the game. What the old device sent before the move is in the log, or is refused as
  any stale proposal is. The new device replays the log and is asked whatever is still open.
- **A move is a reconnect, not a change of player.** The lobby's revision, the deck, the shown hand, a host's take-over
  and a Competitive team's readiness all stay, so a Start judged just before is still good.
- **The write comes first.** The lobby row with the new token's hash is stored before anyone is told. If the write fails,
  the seat is where it was and the same code still works.
- **A lost answer loses nothing.** The new device makes the seat's new secret itself, and asks only once that is saved.
  Should its socket drop, or the page reload, between the write and the answer, its next hello already opens the seat, by
  code and by key alike. If it cannot be saved, nothing is asked: the seat stays where it was and the player is told.
- **Two tabs of one browser keep their secrets in one place.** Each saves only what it changed, and a tab
  that loses a seat leaves its secret there, so it never takes the new tab's with it. Tabs claiming at the same moment
  get one claim secret between them.
- **The old device always finds out.** Told at once when it is connected; else the first lobby on its return shows its seat
  under someone else, and it goes over to watching and says so, from the opening hand too. (Reloaded in between, it just opens as a watcher.)

## What is refused

| Reason           | When                                                                                                                         |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `bad-code`       | The code is wrong, used, replaced or expired.                                                                                |
| `claimed`        | The seats changed hands since the device was told of them.                                                                   |
| `build-mismatch` | The new device runs another version of the game. The seat stays where it was.                                                |
| `multi-seat`     | The new device already has a seat, and the room allows one each.                                                             |
| `other-table`    | The new device has a seat at another table of an Epic room, or the seats claimed are at two tables.                          |
| `other-team`     | The new device played the other side of a running Competitive game, or the seats claimed are on both teams.                  |
| `handing-over`   | The old device is being made host at this moment. It settles in seconds.                                                     |
| `rate-limited`   | Codes: 3, then one every 10 s. Tries: 5 a device (one every 10 s), 60 a room (5 a second). Moves: 8 a room (one every 10 s). |
| `not-saved`      | The room could not store the change. Nothing changed.                                                                        |

A full room still lets in the device that is about to take a seat over: its hello carries the seat key, or the claim code
(`hello.seatCode`), which is checked only when the room is full, counts as a guess and is not spent until the claim.
Someone flooding the door with wrong codes can make real ones wait (`rate-limited`, or `full`) but not improve the odds
below.

A code has 31^6 (about 887 million) values. At the room's limit guessers get about 1,600 tries in a
code's life, 1 chance in 550,000. A try spends the room's share only while a code is out and it is shaped like one.

## What it costs

Two writes of the lobby row for a move by code, one by seat key. Nothing is written for `seat-elsewhere`, and a room
nobody moves a seat in writes exactly what it did before.

## Not here

- A host whose own hero plays on from another device has two finished rows for that game in a synced history: the host's and
  the seat's.
- Finding the room from another device without sync needs the code's link. There is no list of "my rooms" on the server.
