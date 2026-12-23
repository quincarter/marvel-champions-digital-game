import { describe, expect, it } from "vitest";
import { cardId, deckId, type Deck } from "@mc/content";
import { currentCardsById } from "../content/pool.js";
import { cameoAllyChoices, deckHoldsCameo, plannedCameoAlly, setCameoAlly } from "./cameo.js";
import { duplicateDeck, hasUnsavedChanges } from "./deck-builder-model.js";

const WONDER_MAN = cardId("58001a");
const cards = currentCardsById();

const deckOf = (identity = WONDER_MAN, cameo = 1): Deck => ({
  id: deckId("d"),
  name: "Cameo",
  identityCardId: identity,
  aspects: ["leadership"],
  cards: [{ cardId: cardId("58031"), quantity: cameo }],
  poolVersion: "test",
  source: { kind: "userBuilt", createdAt: "2026-12-23T00:00:00.000Z" },
});

describe("Cameo's planned ally (issue #1655)", () => {
  const choices = cameoAllyChoices(WONDER_MAN, cards);

  it("offers identity-specific allies of other heroes only, in title order", () => {
    expect(choices.length).toBeGreaterThan(30);
    for (const card of choices) {
      expect(card.type).toBe("ally");
      expect("aspect" in card && String(card.aspect)).toMatch(/^hero:/);
      expect("aspect" in card && String(card.aspect)).not.toBe(`hero:${WONDER_MAN as string}`);
    }
    const names = choices.map((card) => card.name);
    expect(names).toEqual([...names].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  });

  it("leaves out the deck's own hero's ally: Spider-Man's Black Cat 01002 for Spider-Man, not for Wonder Man", () => {
    const spiderMan = cardId("01001a");
    expect(choices.map((c) => c.id as string)).toContain("01002");
    expect(cameoAllyChoices(spiderMan, cards).map((c) => c.id as string)).not.toContain("01002");
    expect(plannedCameoAlly({ ...deckOf(spiderMan), cameoAlly: cardId("01002") }, cards)).toBeNull();
  });

  it("shows the plan only while the deck holds Cameo and the ally can be brought", () => {
    const planned = setCameoAlly(deckOf(), cardId("01002"));
    expect(plannedCameoAlly(planned, cards)?.id).toBe("01002");
    expect(plannedCameoAlly(deckOf(), cards)).toBeNull();
    expect(plannedCameoAlly({ ...planned, cards: [] }, cards)).toBeNull();
    expect(plannedCameoAlly({ ...planned, cameoAlly: cardId("no-such-card") }, cards)).toBeNull();
    expect(deckHoldsCameo(deckOf(WONDER_MAN, 0))).toBe(false);
  });

  it("is an unsaved change, is kept by a copy, and clears to a deck without the field", () => {
    const saved = deckOf();
    const planned = setCameoAlly(saved, cardId("01002"));
    expect(hasUnsavedChanges(planned, saved)).toBe(true);
    // The plan left behind when Cameo comes out again shows nowhere, so it is no change.
    const without = { ...saved, cards: [] };
    expect(hasUnsavedChanges({ ...planned, cards: [] }, without)).toBe(false);
    expect(duplicateDeck(planned, "copy", "2026-12-23T00:00:00.000Z").cameoAlly).toBe("01002");
    expect(setCameoAlly(planned, null)).toEqual(saved);
    expect("cameoAlly" in setCameoAlly(planned, null)).toBe(false);
    expect(setCameoAlly(planned, cardId("01002"))).toBe(planned);
  });
});
