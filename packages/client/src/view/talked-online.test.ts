import { describe, expect, test } from "vitest";
import type { ChoiceId, FrameId, PendingChoice, PlayerId } from "@mc/engine";
import { NO_ROOM, type RoomSeat, type RoomState } from "../live/room-state.js";
import { heldElsewhere } from "./seat-gate.js";
import {
  answerTalkOnce,
  lastPhaseKey,
  noteChatLines,
  noteChatSent,
  PHASE_CLOCK_START,
  playerPhaseKey,
  talkedAnswerOf,
  tickPhaseClock,
  type PhaseClock,
  type TalkTable,
  type TalkTracker,
} from "./talked-online.js";

/** A line of mine the room echoed: `cid` is the id this device gave it when sending (absent: sent without one). */
const mine = (at: number, cid?: string, text = "hi") => ({ mine: true, at, text, ...(cid ? { cid } : {}) });
const theirs = (at: number) => ({ mine: false, at, text: "yo" });
const player = (round: number, activeTeamId?: string): TalkTable => ({
  step: { phase: "player" },
  round,
  ...(activeTeamId ? { activeTeamId } : {}),
});
const villain = (round: number): TalkTable => ({ step: { phase: "villain" }, round });

const talk: PendingChoice = {
  choiceId: "c1" as ChoiceId,
  playerId: "p1" as PlayerId,
  prompt: { kind: "reportFact", fact: "talkedThisPhase", answer: "yesNo" },
  minSelections: 1,
  maxSelections: 1,
  options: [
    { optionId: "yes", label: "Yes" },
    { optionId: "no", label: "No" },
  ],
  frameId: "f1" as FrameId,
  ordered: false,
  soleDecider: false,
  authority: "player",
} as unknown as PendingChoice;

/** A table that walks through `tables`, ticking the clock at each, and the key a line sent at the last one gets. */
function walk(tables: readonly TalkTable[]): { clock: PhaseClock; table: TalkTable } {
  let clock = PHASE_CLOCK_START;
  for (const table of tables) clock = tickPhaseClock(clock, table);
  return { clock, table: tables.at(-1)! };
}

describe("The Merc with the Mouth online (wave 7 Q50): a chat line I sent this player phase is talking", () => {
  test("keys a line by the game, the round and the player phase, in a player phase only", () => {
    const at = walk([player(3)]);
    expect(playerPhaseKey("g", at.table, at.clock)).toBe("g:3:1");
    const after = walk([player(3), villain(3)]);
    expect(playerPhaseKey("g", after.table, after.clock)).toBeNull();
    expect(lastPhaseKey("g", after.table, after.clock)).toBe("g:3:1");
    expect(playerPhaseKey(null, at.table, at.clock)).toBeNull();
  });

  /** This device sends the line `cid` at `at`'s table; the echo comes with `noteChatLines`. */
  const send = (tracker: TalkTracker, cid: string, at: { clock: PhaseClock; table: TalkTable }): TalkTracker =>
    noteChatSent(tracker, cid, playerPhaseKey("g", at.table, at.clock))!;

  test("a line of mine sent during the player phase answers yes when the question comes at its end", () => {
    const during = walk([player(2)]);
    let tracker = noteChatLines(null, [theirs(1)]);
    tracker = send(tracker, "c1", during);
    tracker = noteChatLines(tracker, [theirs(1), mine(5, "c1")]);
    const end = walk([player(2), villain(2)]);
    expect(talkedAnswerOf(talk, true, true, tracker, lastPhaseKey("g", end.table, end.clock))).toBe("yes");
    // The next round's question is asked: that line was last round's.
    const next = walk([player(2), villain(2), player(3), villain(3)]);
    expect(talkedAnswerOf(talk, true, true, tracker, lastPhaseKey("g", next.table, next.clock))).toBeNull();
  });

  test("two player phases in one round are told apart: each team's, or one in place of a villain phase", () => {
    // Competitive: I chatted in the other team's player phase; my own phase follows in the same round.
    let tracker = send(noteChatLines(null, []), "c1", walk([player(1, "registration")]));
    tracker = noteChatLines(tracker, [mine(5, "c1")]);
    const mineEnds = walk([player(1, "registration"), player(1, "resistance"), villain(1)]);
    expect(talkedAnswerOf(talk, true, true, tracker, lastPhaseKey("g", mineEnds.table, mineEnds.clock))).toBeNull();
    // A player phase in place of the villain phase: the first phase's line is not the second's.
    tracker = send(tracker, "c2", walk([player(4)]));
    tracker = noteChatLines(tracker, [mine(5, "c1"), mine(9, "c2")]);
    const second = walk([player(4), villain(4), player(4), villain(4)]);
    expect(talkedAnswerOf(talk, true, true, tracker, lastPhaseKey("g", second.table, second.clock))).toBeNull();
  });

  test("lines already there when tracking starts, other players' lines and lines outside the player phase never count", () => {
    const end = walk([player(2), villain(2)]);
    const key = lastPhaseKey("g", end.table, end.clock);
    let tracker = noteChatLines(null, [mine(1, "c0")]);
    expect(talkedAnswerOf(talk, true, true, tracker, key)).toBeNull();
    tracker = noteChatLines(tracker, [mine(1, "c0"), theirs(2)]);
    expect(talkedAnswerOf(talk, true, true, tracker, key)).toBeNull();
    tracker = send(tracker, "c1", end);
    tracker = noteChatLines(tracker, [mine(1, "c0"), theirs(2), mine(3, "c1")]);
    expect(talkedAnswerOf(talk, true, true, tracker, key)).toBeNull();
    // The room sends its backlog again after a reconnect: the same lines are not new talk.
    tracker = noteChatLines(tracker, [mine(1, "c0"), mine(3, "c1")]);
    expect(talkedAnswerOf(talk, true, true, tracker, key)).toBeNull();
  });

  test("a line of mine with no send this device keeps counts for no phase, whenever it arrives", () => {
    const during = walk([player(2)]);
    const end = walk([player(2), villain(2)]);
    const endKey = lastPhaseKey("g", end.table, end.clock);
    // A reconnect's backlog brings a line of mine this device never saw sent (sent before a reload), mid player phase.
    let tracker = noteChatLines(noteChatLines(null, []), [mine(4, "from-before")]);
    // A line with no id at all (an older build sent it).
    tracker = noteChatLines(tracker, [mine(4, "from-before"), mine(5)]);
    expect(talkedAnswerOf(talk, true, true, tracker, endKey)).toBeNull();
    // A send dropped from the pending list (more than it keeps went unanswered): its late echo is not counted either.
    tracker = send(tracker, "old", walk([player(1)]));
    for (let i = 0; i < 32; i++) tracker = send(tracker, `refused-${i}`, during);
    tracker = noteChatLines(tracker, [mine(4, "from-before"), mine(5), mine(6, "old")]);
    expect([...tracker.talked]).toEqual([]);
    expect(tracker.pending).toHaveLength(32);
  });

  test("the same words sent in two phases are told apart by their ids, whichever the room refused or delayed", () => {
    const villainPhase = walk([player(2), villain(2)]);
    const playerPhase = walk([player(2), villain(2), player(3)]);
    const playerEnd = walk([player(2), villain(2), player(3), villain(3)]);
    const key = lastPhaseKey("g", playerEnd.table, playerEnd.clock);
    // "lol" in the villain phase is accepted; "lol" in the player phase is refused (rate limit) and never echoed.
    let tracker = send(noteChatLines(null, []), "a", villainPhase);
    tracker = send(tracker, "b", playerPhase);
    tracker = noteChatLines(tracker, [mine(3, "a", "lol")]);
    expect(talkedAnswerOf(talk, true, true, tracker, key)).toBeNull();
    // The other way round: the villain phase's "lol" was refused, the player phase's arrives late, after the phase.
    tracker = send(noteChatLines(null, []), "c", villainPhase);
    tracker = send(tracker, "d", playerPhase);
    tracker = noteChatLines(tracker, [mine(7, "d", "lol")]);
    expect(talkedAnswerOf(talk, true, true, tracker, key)).toBe("yes");
  });

  test("two lines with the same words in the same millisecond are two lines when they carry ids", () => {
    let tracker = send(noteChatLines(null, []), "a", walk([player(1)]));
    tracker = send(tracker, "b", walk([player(1), villain(1), player(2)]));
    // The room sends each line in its own update (`said`): the second must not read as the first seen again.
    tracker = noteChatLines(tracker, [mine(3, "a", "go")]);
    tracker = noteChatLines(tracker, [mine(3, "a", "go"), mine(3, "b", "go")]);
    expect([...tracker.talked]).toEqual(["g:1:1", "g:2:2"]);
    expect(tracker.pending).toEqual([]);
  });

  test("asks as before off line, for another device's seat, and for any other question", () => {
    const tracker = noteChatLines(noteChatSent(noteChatLines(null, []), "c1", "g:2:1"), [mine(5, "c1")]);
    expect(talkedAnswerOf(talk, true, true, tracker, "g:2:1")).toBe("yes");
    expect(talkedAnswerOf(talk, true, false, tracker, "g:2:1")).toBeNull();
    expect(talkedAnswerOf(talk, false, true, tracker, "g:2:1")).toBeNull();
    const minutes = { ...talk, prompt: { kind: "reportFact", fact: "minutesAway", answer: "wholeNumber" } };
    expect(talkedAnswerOf(minutes as unknown as PendingChoice, true, true, tracker, "g:2:1")).toBeNull();
    // Before the room's state is first seen nothing is tracked.
    expect(noteChatSent(null, "c9", "g:1:1")).toBeNull();
  });

  test("a line counts for the phase it was sent in, even when its echo arrives after that phase ended", () => {
    const end = walk([player(2), villain(2)]);
    const endKey = lastPhaseKey("g", end.table, end.clock);
    let tracker = send(noteChatLines(null, []), "c1", walk([player(2)]));
    // The echo comes back once the villain phase has begun: still this phase's talk.
    tracker = noteChatLines(tracker, [mine(5, "c1")]);
    expect(talkedAnswerOf(talk, true, true, tracker, endKey)).toBe("yes");
    // A line sent in the villain phase whose echo lands in the next player phase is not that phase's talk.
    tracker = send(tracker, "c2", end);
    tracker = noteChatLines(tracker, [mine(5, "c1"), mine(9, "c2")]);
    const nextEnd = walk([player(2), villain(2), player(3), villain(3)]);
    expect(talkedAnswerOf(talk, true, true, tracker, lastPhaseKey("g", nextEnd.table, nextEnd.clock))).toBeNull();
    expect(tracker.pending).toEqual([]);
  });

  test("a second question under the same phase key is asked: a phase in place of the villain phase the clock missed", () => {
    const first = answerTalkOnce(null, talk, "g:4:1", "yes");
    expect(first.answer).toBe("yes");
    // The Board asks again for the same choice while it is being sent: still yes.
    expect(answerTalkOnce(first.answered, talk, "g:4:1", "yes").answer).toBe("yes");
    const later = { ...talk, choiceId: "c2" as ChoiceId };
    expect(answerTalkOnce(first.answered, later, "g:4:1", "yes").answer).toBeNull();
    // The next phase, keyed apart, is answered as usual.
    expect(answerTalkOnce(first.answered, later, "g:5:2", "yes").answer).toBe("yes");
  });
});

/**
 * Issue #1320, the owner's call (option A): a chat line belongs to a device, not a seat, so it counts as talking for every
 * seat that device plays, and for no seat another device plays. The Board's `local` is `heldElsewhere` false for the
 * seat asked, so these compose the two as the Board does.
 */
describe("The Merc with the Mouth online (#1320): one line counts for every seat this device plays", () => {
  const seat = (over: Partial<RoomSeat>): RoomSeat => ({
    id: "s1",
    label: "Deadpool (Pool) - Deadpool deck",
    holder: "me",
    holderName: "Ava",
    holderConnected: true,
    mismatch: false,
    mine: false,
    player: "p1",
    takenOver: false,
    away: false,
    requests: [],
    requestedByMe: false,
    deck: null,
    deckProblem: null,
    ...over,
  });
  // This device (a guest) holds two seats, p1 and p2; Bea holds p3 on another device.
  const room: RoomState = {
    ...NO_ROOM,
    role: "guest",
    connection: "connected",
    seats: [
      seat({ id: "s1", player: "p1", mine: true }),
      seat({ id: "s2", player: "p2", mine: true }),
      seat({ id: "s3", player: "p3", holder: "bea", holderName: "Bea" }),
    ],
  };
  const askOf = (playerId: string): PendingChoice => ({ ...talk, playerId: playerId as PlayerId });
  /**
   * Whether the line answers the question if it is asked of `playerId`, in `inRoom` (a seat game), as `scenes/board.ts`
   * composes `local`. Each call is a separate world where that seat plays Wade Wilson and is asked: it stops before
   * `answerTalkOnce` (platform/room.ts), which the last test here covers for two questions in one phase.
   */
  const answerFor = (inRoom: RoomState, playerId: string, tracker: TalkTracker, key: string | null) =>
    talkedAnswerOf(askOf(playerId), !heldElsewhere(inRoom, playerId, true), true, tracker, key);

  const end = walk([player(2), villain(2)]);
  const key = lastPhaseKey("g", end.table, end.clock);
  /** One line this device sent during round 2's player phase, echoed by the room. */
  const oneLine = (): TalkTracker => {
    const during = walk([player(2)]);
    const sent = noteChatSent(noteChatLines(null, []), "c1", playerPhaseKey("g", during.table, during.clock));
    return noteChatLines(sent, [mine(5, "c1")]);
  };

  test("whichever of this device's seats plays Wade Wilson and is asked, the line answers yes for it", () => {
    const tracker = oneLine();
    // Alternatives, not two questions in one phase: the printed obligation asks its one Wade Wilson player.
    expect(answerFor(room, "p1", tracker, key)).toBe("yes");
    expect(answerFor(room, "p2", tracker, key)).toBe("yes");
  });

  test("this device's line never answers for a seat another device plays: that device asks its own player", () => {
    expect(answerFor(room, "p3", oneLine(), key)).toBeNull();
  });

  test("another device's line never answers for a seat here", () => {
    const tracker = noteChatLines(noteChatLines(null, []), [theirs(5)]);
    expect(answerFor(room, "p1", tracker, key)).toBeNull();
    expect(answerFor(room, "p2", tracker, key)).toBeNull();
  });

  test("the seats are read when the question comes: one taken over counts, one left does not", () => {
    const tracker = oneLine();
    // The host took over Bea's seat after she dropped: the host plays it now, so its line counts for it too.
    const hostRoom: RoomState = {
      ...room,
      role: "host",
      seats: [
        seat({ id: "s1", player: "p1", mine: true }),
        seat({ id: "s3", player: "p3", holder: "bea", takenOver: true }),
      ],
    };
    expect(answerFor(hostRoom, "p1", tracker, key)).toBe("yes");
    expect(answerFor(hostRoom, "p3", tracker, key)).toBe("yes");
    // A seat this device left (away) is not one it plays until it takes it up again: that seat is asked.
    const leftRoom: RoomState = {
      ...room,
      seats: [seat({ id: "s1", player: "p1", mine: true, away: true }), ...room.seats.slice(1)],
    };
    expect(answerFor(leftRoom, "p1", tracker, key)).toBeNull();
    expect(answerFor(leftRoom, "p2", tracker, key)).toBe("yes");
  });

  test("two distinct questions in one phase: only the first is answered, the second is asked (answerTalkOnce kept)", () => {
    // Not from the printed card (one Wade Wilson player, one question a phase), but a mod could ask two seats: the
    // wrapper the Board uses answers the first and asks the second rather than reuse one line for a phase it may have
    // missed, even though both seats are this device's.
    const tracker = oneLine();
    const first = askOf("p1");
    const second = { ...askOf("p2"), choiceId: "c2" as ChoiceId };
    const once = answerTalkOnce(null, first, key, answerFor(room, "p1", tracker, key));
    expect(once.answer).toBe("yes");
    expect(answerTalkOnce(once.answered, second, key, answerFor(room, "p2", tracker, key)).answer).toBeNull();
  });
});
