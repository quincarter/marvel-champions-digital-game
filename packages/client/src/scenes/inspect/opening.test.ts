/** Issue #1679: a chip leads away from the card a decision was about, and back to it. */
import { describe, expect, test } from "vitest";
import type { CardId } from "@mc/content";
import type { InstanceId } from "@mc/engine";
import { currentCardsById } from "../../content/pool.js";
import { cardInspectModel } from "../../view/inspect-model.js";
import { panelActions } from "./actions-model.js";
import type { InspectContext, InspectOps } from "./context.js";
import { answerFor, atOpening, steppedTo, type Opening } from "./opening.js";
import type { Subject } from "./subject.js";

const shown = (instanceId: string | null, cardId?: string): Subject => ({
  instanceId: instanceId as InstanceId | null,
  card: cardId ? { cardId: cardId as CardId, face: { kind: "front" } } : undefined,
  reference: undefined,
  sideStep: 0,
});
const answer = { choice: { optionId: "pick-cloak", label: "Select" }, note: undefined };

const buttons = (opening: Opening, subject: Subject): readonly string[] => {
  const ctx = {
    model: cardInspectModel(currentCardsById().get("60020"), { kind: "front" }),
    instanceId: subject.instanceId,
    ...answerFor(opening, subject, answer),
    sideToggle: null,
    isHandCard: false,
    spendableTucked: false,
    playListed: false,
  } as unknown as InspectContext;
  return panelActions(ctx, {} as InspectOps).input.buttons.map((button) => button.label);
};

describe("the card a sheet was opened on", () => {
  test("opened by instance with a choice: Select is gone on a chip's card and back on the original", () => {
    const opening: Opening = {
      subject: shown("i1"),
      answers: shown("i1"),
      cardId: "60020",
      siblings: [],
      handRow: false,
      deckCopies: null,
    };
    expect(buttons(opening, shown("i1"))).toContain("Select");
    // Dagger, by card id; then an attached card, by instance.
    expect(buttons(opening, shown(null, "60021"))).not.toContain("Select");
    expect(buttons(opening, shown("i2"))).not.toContain("Select");
    expect(buttons(opening, shown("i1"))).toContain("Select");
  });

  test("a card stepped to is the way back, while the decision stays with the first", () => {
    const opening = steppedTo(
      { subject: shown("i1"), answers: shown("i1"), cardId: "60020", siblings: [], handRow: true, deckCopies: null },
      shown("i2"),
      "60021",
      { siblings: ["i2", "i3"] as InstanceId[], handRow: false },
    );
    // The list it was stepped through comes back with it: an attached card's is not the one the sheet opened with.
    expect(opening.siblings).toEqual(["i2", "i3"]);
    expect(opening.handRow).toBe(false);
    expect(opening.subject.instanceId).toBe("i2");
    expect(opening.cardId).toBe("60021");
    expect(buttons(opening, shown("i2"))).not.toContain("Select");
    expect(buttons(opening, shown("i1"))).toContain("Select");
  });

  test("stepping its sides stays on it", () => {
    const opening: Opening = {
      subject: shown(null, "60020"),
      answers: shown(null, "60020"),
      cardId: "60020",
      siblings: [],
      handRow: false,
      deckCopies: null,
    };
    expect(atOpening(opening, { ...shown(null, "60020"), sideStep: 1 })).toBe(true);
    expect(atOpening(opening, shown(null, "60021"))).toBe(false);
  });
});
