/** A reveal inside another's step hands what it held outward (`handHeldOutward`), which the log reads as two waits. */
import { instanceId, type GameEvent } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { keywordWaitsAfter, waitsToSay, type KeywordWait } from "./keyword-waits.js";

const [ally, inner, outer] = [instanceId("ally"), instanceId("inner"), instanceId("outer")];
const held = (revealInstanceId: typeof inner): GameEvent => ({
  type: "keywordWaits",
  keyword: "toughness",
  instanceId: ally,
  revealInstanceId,
});
const over = (revealInstanceId: typeof inner): GameEvent => ({ type: "keywordWaitsOver", revealInstanceId });
const fold = (waits: readonly KeywordWait[], ...events: GameEvent[]): readonly KeywordWait[] =>
  events.reduce(keywordWaitsAfter, waits);
const namedBy = (waits: readonly KeywordWait[]) => waitsToSay(waits).due.map((w) => w.revealInstanceId);

describe("a wait handed from a reveal to the one around it (#1827)", () => {
  test("unsaid inside, it is said once, for the outer card", () => {
    const handed = fold([], held(inner), over(inner), held(outer));
    expect(namedBy(handed)).toEqual([outer]);
    expect(namedBy(waitsToSay(handed).waits)).toEqual([]);
  });

  test("said inside, it is said again for the outer card, which it now waits for", () => {
    const first = waitsToSay(fold([], held(inner)));
    expect(first.due.map((w) => w.revealInstanceId)).toEqual([inner]);
    expect(namedBy(fold(first.waits, over(inner), held(outer)))).toEqual([outer]);
  });

  test("once the outer reveal is over, nothing is left to say", () => {
    expect(fold([], held(inner), over(inner), held(outer), over(outer))).toEqual([]);
  });
});
