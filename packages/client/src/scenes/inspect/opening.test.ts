/** Issue #1679: a chip leads away from the card a decision was about, and back to it. */
import { describe, expect, test } from "vitest";
import type { CardId } from "@mc/content";
import type { InstanceId } from "@mc/engine";
import { currentCardsById } from "../../content/pool.js";
import { cardInspectModel } from "../../view/inspect-model.js";
import { panelActions } from "./actions-model.js";
import type { InspectContext, InspectOps } from "./context.js";
import { answerFor, atOpening, behind, returnTo, type Opening } from "./opening.js";
import type { Subject } from "./subject.js";

const shown = (instanceId: string | null, cardId?: string): Subject => ({
  instanceId: instanceId as InstanceId | null,
  card: cardId ? { cardId: cardId as CardId, face: { kind: "front" } } : undefined,
  reference: undefined,
  sideStep: 0,
});
const answer = { choice: { optionId: "pick-cloak", label: "Select" }, note: undefined };

const visit = (subject: Subject, cardId: string): Opening => ({
  subject,
  cardId,
  siblings: [],
  handRow: false,
  deckCopies: null,
});

const buttons = (answers: Subject, subject: Subject): readonly string[] => {
  const ctx = {
    model: cardInspectModel(currentCardsById().get("60020"), { kind: "front" }),
    instanceId: subject.instanceId,
    ...answerFor(answers, subject, answer),
    sideToggle: null,
    isHandCard: false,
    spendableTucked: false,
    playListed: false,
  } as unknown as InspectContext;
  return panelActions(ctx, {} as InspectOps).input.buttons.map((button) => button.label);
};

describe("the card a sheet was opened on", () => {
  test("opened by instance with a choice: Select is gone on a chip's card and back on the original", () => {
    const answers = shown("i1");
    expect(buttons(answers, shown("i1"))).toContain("Select");
    // Dagger, by card id; then an attached card, by instance.
    expect(buttons(answers, shown(null, "60021"))).not.toContain("Select");
    expect(buttons(answers, shown("i2"))).not.toContain("Select");
    expect(buttons(answers, shown("i1"))).toContain("Select");
  });

  test("stepping its sides stays on it", () => {
    expect(atOpening(shown(null, "60020"), { ...shown(null, "60020"), sideStep: 1 })).toBe(true);
    expect(atOpening(shown(null, "60020"), shown(null, "60021"))).toBe(false);
  });
});

describe("the way back (#1679)", () => {
  const opened = visit({ ...shown("i1"), sideStep: 1 }, "60020");
  const next = visit(shown(null, "60021"), "60021");

  test("returns to the latest match, with the side it was turned to and only the trail before it", () => {
    const found = returnTo([opened, next], (at) => at.cardId === "60020")!;
    expect(found.to.subject.sideStep).toBe(1);
    expect(found.trail).toEqual([]);
    expect(returnTo([opened, next], (at) => at.cardId === "40197")).toBeNull();
  });

  test("never leads to the card already shown", () => {
    expect(behind([opened, next], shown(null, "60021"))).toEqual([opened]);
    expect(behind([opened], shown("i1"))).toEqual([]);
    expect(behind([opened, next], shown(null, "40197"))).toEqual([opened, next]);
  });
});
