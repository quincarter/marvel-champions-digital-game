import { beforeAll, describe, expect, test } from "vitest";
import { CARDS_BY_ID } from "../content/pool.js";
import { loadCardNames } from "./card-names.js";
import { loadCardText } from "./card-text.js";
import { cardWinName } from "./card-win-name.js";
import { WINS } from "./game-over-model.js";

describe("cardWinName", () => {
  beforeAll(async () => {
    await Promise.all([loadCardNames("es"), loadCardText("es")]);
  });

  test.each([
    ["16082a", 2, "The Great Escape", "La gran fuga"],
    ["50087a", 2, "Extract Captives", "Sacar a los prisioneros"],
    ["27102b", undefined, "Light at the End", "La luz al final del túnel"],
    ["39004a", undefined, "The Challengers", "Los aspirantes"],
    ["60112", undefined, "Disturbed Psyche", "Mente perturbada"],
    // Named by the same helper when it beats the players, from a scan with no side letter.
    ["01116a", 1, "Secret Rendezvous", "Reunión secreta"],
  ])("names %s (stage index %s) in English and Spanish", (id, stage, en, es) => {
    const card = CARDS_BY_ID.get(id)!;
    expect(cardWinName(card, stage, "en")).toBe(en);
    expect(cardWinName(card, stage, "es")).toBe(es);
  });

  test.each(["16082a", "50087a", "27102b", "39004a", "60112"])("Game Over finds the winning sentence of %s", (id) => {
    expect(JSON.stringify(CARDS_BY_ID.get(id))).toMatch(WINS);
  });
});
