/**
 * The Core Set V2-style scans' own wording (issue #1539): Inspect shows it while a V2 scan is on screen, in English and
 * Spanish, with the original printing under it as the text the game plays; the Original style changes nothing.
 */
import { afterEach, describe, expect, it } from "vitest";
import { CARD_TEXT_ES } from "../content/card-text-es.js";
import { CARDS_BY_ID } from "../content/pool.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { loadCardText, resetCardTextForTest } from "../view/card-text.js";
import { cardInspectModel } from "../view/inspect-model.js";
import { setCoreArtStyle } from "./art-source.js";
import { CORE_V2_TEXT, coreV2ScanOf, coreV2TextOf } from "./core-v2-text.js";

const card = (id: string) => {
  const found = CARDS_BY_ID.get(id);
  if (!found) throw new Error(`no pool card ${id}`);
  return found;
};
const armoredVest = () => cardInspectModel(card("01081"), { kind: "front" });

afterEach(() => {
  setCoreArtStyle("original");
  useEnglish();
  resetCardTextForTest();
});

describe("the V2 text table", () => {
  it("is keyed by Core Set scan stems and every face has English", () => {
    for (const [stem, text] of Object.entries(CORE_V2_TEXT)) {
      expect(stem).toMatch(/^01\d{3}[a-z]?$/);
      expect(text.en.trim()).not.toBe("");
    }
  });

  it("answers only for a V2 scan whose wording changed", () => {
    expect(coreV2ScanOf({ key: "k", url: "/card-art/bundles/cards/01081-v2.png" })).toBe("01081");
    expect(coreV2ScanOf({ key: "k", url: "/card-art/bundles/cards/01081.png" })).toBeNull();
    expect(coreV2TextOf({ key: "k", url: "/card-art/bundles/cards/01081.png" })).toBeNull();
    // Web-Shooter's V2 text reads the same as the original's.
    expect(coreV2TextOf({ key: "k", url: "/card-art/bundles/cards/01008-v2.png" })).toBeNull();
    expect(coreV2TextOf({ key: "k", url: "/card-art-es/bundles/cards/01081-v2.png" }, "es")).toContain("Chaleco");
  });
});

describe("Inspect with the Core Set art style", () => {
  it("shows the original text, and no original-text note, with the Original style", () => {
    const sheet = armoredVest();
    expect(sheet.rulesText).toContain("Play under any player's control");
    expect(sheet.printedText).toBeNull();
    expect(sheet.printedKind).toBeUndefined();
  });

  it("shows the V2 wording with the original printing under it with the V2 style", () => {
    setCoreArtStyle("v2");
    const sheet = armoredVest();
    expect(sheet.rulesText).toBe(
      "+1 DEF.\nWhen Played: Attach to an identity without a copy of Armored Vest attached.",
    );
    expect(sheet.printedKind).toBe("original");
    expect(sheet.printedText).toContain("Play under any player's control");
  });

  it("leaves a face whose wording did not change as it was", () => {
    setCoreArtStyle("v2");
    const sheet = cardInspectModel(card("01008"), { kind: "front" });
    expect(sheet.printedKind).toBeUndefined();
  });

  it("shows the Spanish V2 wording and the Spanish original in Spanish", async () => {
    await loadCardText("es", () => Promise.resolve(CARD_TEXT_ES));
    useSpanish();
    setCoreArtStyle("v2");
    const sheet = armoredVest();
    expect(sheet.rulesText).toContain("Cuando se juegue esta carta: vincula esta carta a un Superhéroe");
    expect(sheet.printedKind).toBe("original");
    expect(sheet.printedText).toContain("Juega esta carta poniéndola bajo el control de cualquier jugador");
  });
});
