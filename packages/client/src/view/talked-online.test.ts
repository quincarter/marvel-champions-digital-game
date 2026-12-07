import { describe, expect, test } from "vitest";
import type { ChoiceId, FrameId, PendingChoice, PlayerId } from "@mc/engine";
import {
  answerTalkOnce,
  lastPhaseKey,
  noteChatLines,
  PHASE_CLOCK_START,
  playerPhaseKey,
  talkedAnswerOf,
  tickPhaseClock,
  type PhaseClock,
  type TalkTable,
} from "./talked-online.js";

const mine = (at: number, text = "hi") => ({ mine: true, at, text });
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

  test("a line of mine sent during the player phase answers yes when the question comes at its end", () => {
    const during = walk([player(2)]);
    let tracker = noteChatLines(null, [theirs(1)], () => null);
    tracker = noteChatLines(tracker, [theirs(1), mine(5)], () => playerPhaseKey("g", during.table, during.clock));
    const end = walk([player(2), villain(2)]);
    expect(talkedAnswerOf(talk, true, true, tracker, lastPhaseKey("g", end.table, end.clock))).toBe("yes");
    // The next round's question is asked: that line was last round's.
    const next = walk([player(2), villain(2), player(3), villain(3)]);
    expect(talkedAnswerOf(talk, true, true, tracker, lastPhaseKey("g", next.table, next.clock))).toBeNull();
  });

  test("two player phases in one round are told apart: each team's, or one in place of a villain phase", () => {
    // Competitive: I chatted in the other team's player phase; my own phase follows in the same round.
    const theirsPhase = walk([player(1, "registration")]);
    let tracker = noteChatLines(null, [], () => null);
    tracker = noteChatLines(tracker, [mine(5)], () => playerPhaseKey("g", theirsPhase.table, theirsPhase.clock));
    const mineEnds = walk([player(1, "registration"), player(1, "resistance"), villain(1)]);
    expect(talkedAnswerOf(talk, true, true, tracker, lastPhaseKey("g", mineEnds.table, mineEnds.clock))).toBeNull();
    // A player phase in place of the villain phase: the first phase's line is not the second's.
    const first = walk([player(4)]);
    tracker = noteChatLines(tracker, [mine(5), mine(9)], () => playerPhaseKey("g", first.table, first.clock));
    const second = walk([player(4), villain(4), player(4), villain(4)]);
    expect(talkedAnswerOf(talk, true, true, tracker, lastPhaseKey("g", second.table, second.clock))).toBeNull();
  });

  test("lines already there when tracking starts, other players' lines and lines outside the player phase never count", () => {
    const end = walk([player(2), villain(2)]);
    const key = lastPhaseKey("g", end.table, end.clock);
    let tracker = noteChatLines(null, [mine(1)], () => "g:2:1");
    expect(talkedAnswerOf(talk, true, true, tracker, key)).toBeNull();
    tracker = noteChatLines(tracker, [mine(1), theirs(2)], () => "g:2:1");
    expect(talkedAnswerOf(talk, true, true, tracker, key)).toBeNull();
    tracker = noteChatLines(tracker, [mine(1), theirs(2), mine(3)], () => playerPhaseKey("g", end.table, end.clock));
    expect(talkedAnswerOf(talk, true, true, tracker, key)).toBeNull();
    // The room sends its backlog again after a reconnect: the same lines are not new talk.
    tracker = noteChatLines(tracker, [mine(1), mine(3)], () => "g:2:1");
    expect(talkedAnswerOf(talk, true, true, tracker, key)).toBeNull();
  });

  test("asks as before off line, for another device's seat, and for any other question", () => {
    const tracker = noteChatLines(
      noteChatLines(null, [], () => null),
      [mine(5)],
      () => "g:2:1",
    );
    expect(talkedAnswerOf(talk, true, true, tracker, "g:2:1")).toBe("yes");
    expect(talkedAnswerOf(talk, true, false, tracker, "g:2:1")).toBeNull();
    expect(talkedAnswerOf(talk, false, true, tracker, "g:2:1")).toBeNull();
    const minutes = { ...talk, prompt: { kind: "reportFact", fact: "minutesAway", answer: "wholeNumber" } };
    expect(talkedAnswerOf(minutes as unknown as PendingChoice, true, true, tracker, "g:2:1")).toBeNull();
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
