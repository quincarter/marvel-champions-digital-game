import { describe, expect, test } from "vitest";
import type { ChoiceId, FrameId, PendingChoice, PlayerId } from "@mc/engine";
import { noteChatLines, playerPhaseKey, roundKey, talkedAnswerOf } from "./talked-online.js";

const mine = (at: number, text = "hi") => ({ mine: true, at, text });
const theirs = (at: number) => ({ mine: false, at, text: "yo" });
const player = (round: number) => ({ step: { phase: "player" }, round });
const villain = (round: number) => ({ step: { phase: "villain" }, round });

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

describe("The Merc with the Mouth online (wave 7 Q50): a chat line I sent this player phase is talking", () => {
  test("keys a line by the game and the round, in the player phase only", () => {
    expect(playerPhaseKey("g", player(3))).toBe("g:3");
    expect(playerPhaseKey("g", villain(3))).toBeNull();
    expect(playerPhaseKey(null, player(3))).toBeNull();
    expect(roundKey("g", villain(3))).toBe("g:3");
  });

  test("a line of mine sent during the player phase answers yes when the question comes at its end", () => {
    let tracker = noteChatLines(null, [theirs(1)], () => "g:2");
    tracker = noteChatLines(tracker, [theirs(1), mine(5)], () => playerPhaseKey("g", player(2)));
    expect(talkedAnswerOf(talk, true, true, tracker, roundKey("g", villain(2)))).toBe("yes");
    // The next round's question is asked: that line was last round's.
    expect(talkedAnswerOf(talk, true, true, tracker, roundKey("g", villain(3)))).toBeNull();
  });

  test("lines already there when tracking starts, other players' lines and lines outside the player phase never count", () => {
    let tracker = noteChatLines(null, [mine(1)], () => "g:2");
    expect(talkedAnswerOf(talk, true, true, tracker, "g:2")).toBeNull();
    tracker = noteChatLines(tracker, [mine(1), theirs(2)], () => "g:2");
    expect(talkedAnswerOf(talk, true, true, tracker, "g:2")).toBeNull();
    tracker = noteChatLines(tracker, [mine(1), theirs(2), mine(3)], () => playerPhaseKey("g", villain(2)));
    expect(talkedAnswerOf(talk, true, true, tracker, "g:2")).toBeNull();
    // The room sends its backlog again after a reconnect: the same lines are not new talk.
    tracker = noteChatLines(tracker, [mine(1), mine(3)], () => "g:2");
    expect(talkedAnswerOf(talk, true, true, tracker, "g:2")).toBeNull();
  });

  test("asks as before off line, for another device's seat, and for any other question", () => {
    const tracker = noteChatLines(
      noteChatLines(null, [], () => "g:2"),
      [mine(5)],
      () => "g:2",
    );
    expect(talkedAnswerOf(talk, true, false, tracker, "g:2")).toBeNull();
    expect(talkedAnswerOf(talk, false, true, tracker, "g:2")).toBeNull();
    const minutes = { ...talk, prompt: { kind: "reportFact", fact: "minutesAway", answer: "wholeNumber" } };
    expect(talkedAnswerOf(minutes as unknown as PendingChoice, true, true, tracker, "g:2")).toBeNull();
  });
});
