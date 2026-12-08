import { afterEach, describe, expect, test } from "vitest";
import { campaignCardsById } from "../content/campaign-pool.js";
import { loadCardText, resetCardTextForTest } from "./card-text.js";
import type { AnyCard } from "@mc/content";
import { cardNameIn, marketCardWordsIn } from "./market-card-text.js";

afterEach(() => resetCardTextForTest());

// Brainstorm (16150), a 1-unit Market event: "Unit Cost 1.\nHero Action (thwart): …".
const ENGLISH = {
  name: "Brainstorm",
  detail: "Hero Action (thwart): Name a card type, …",
  kindLabel: "EVENT · THWART",
};

describe("a Market card's words (#1134)", () => {
  test("English reads as the Market view model gave it", () => {
    expect(marketCardWordsIn(campaignCardsById().get("16150"), ENGLISH, "en")).toBe(ENGLISH);
  });

  test("Spanish takes the card text table's name, text and kind, without the price sentence", async () => {
    await loadCardText("es");
    const words = marketCardWordsIn(campaignCardsById().get("16150"), ENGLISH, "es");
    expect(words.name).toBe("Compartir ideas");
    expect(words.detail.startsWith("Acción de Héroe (intervención):")).toBe(true);
    expect(words.detail).not.toMatch(/créditos/);
    expect(words.kindLabel).toBe("EVENTO · INTERVENCIÓN");
  });

  test("Spanish keeps the English until the table has loaded", () => {
    expect(marketCardWordsIn(campaignCardsById().get("16150"), ENGLISH, "es")).toBe(ENGLISH);
  });

  test("a card with errata keeps the English text and kind, and takes only the Spanish name", async () => {
    await loadCardText("es");
    const card = campaignCardsById().get("16150")!;
    const printed = (card as unknown as { text: { printed: string } }).text.printed;
    const errata = { ...card, text: { printed, current: `${printed} (errata)` } } as unknown as AnyCard;
    expect(marketCardWordsIn(errata, ENGLISH, "es")).toEqual({ ...ENGLISH, name: "Compartir ideas" });
  });

  test("a printing the Spanish entry does not translate keeps the English text and kind", async () => {
    await loadCardText("es");
    const card = campaignCardsById().get("16150")!;
    const other = "Unit Cost 1. Hero Action (thwart): Remove 1 threat from a scheme.";
    const mismatched = { ...card, text: { printed: other, current: other } } as unknown as AnyCard;
    expect(marketCardWordsIn(mismatched, ENGLISH, "es")).toEqual({ ...ENGLISH, name: "Compartir ideas" });
  });

  test("the receipt and cart names read in Spanish once the table is in, and in English otherwise", async () => {
    expect(cardNameIn("16150", "Brainstorm", "es")).toBe("Brainstorm");
    await loadCardText("es");
    expect(cardNameIn("16150", "Brainstorm", "es")).toBe("Compartir ideas");
    expect(cardNameIn("16150", "Brainstorm", "en")).toBe("Brainstorm");
    expect(cardNameIn("no-such-card", "Stand-in", "es")).toBe("Stand-in");
  });
});
