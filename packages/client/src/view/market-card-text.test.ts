import { afterEach, describe, expect, test } from "vitest";
import { campaignCardsById } from "../content/campaign-pool.js";
import { loadCardText, resetCardTextForTest } from "./card-text.js";
import { marketCardWordsIn } from "./market-card-text.js";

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
});
