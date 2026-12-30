import type { InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { handAsideOf, type HandQuestionNow } from "./hand-aside.js";

const [rhino, kick, web] = ["rhino", "kick", "web"] as InstanceId[] as [InstanceId, InstanceId, InstanceId];
const now = (over: Partial<HandQuestionNow> = {}): HandQuestionNow => ({
  box: null,
  looseCards: true,
  hand: [kick, web],
  asked: [rhino],
  byHand: false,
  asker: kick,
  ...over,
});

describe("handAsideOf", () => {
  it("sets the hand back for a pick on the table, but for the card being played", () => {
    expect(handAsideOf(now())).toEqual({ but: kick });
    expect(handAsideOf(now({ asker: null }))).toEqual({ but: null });
  });

  it("leaves the hand while nothing is asked, and on the classic table", () => {
    expect(handAsideOf(now({ asked: [] }))).toBeNull();
    expect(handAsideOf(now({ looseCards: false }))).toBeNull();
  });

  it("leaves the hand when its cards are among the answers or pay", () => {
    expect(handAsideOf(now({ asked: [rhino, web] }))).toBeNull();
    expect(handAsideOf(now({ byHand: true }))).toBeNull();
  });

  it("steps back for the yellow box on every table", () => {
    expect(handAsideOf(now({ box: { source: web }, looseCards: false, asked: [] }))).toEqual({ but: web });
  });
});
