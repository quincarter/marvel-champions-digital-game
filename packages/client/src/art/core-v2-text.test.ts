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
import { cardFaceOf } from "../scenes/inspect/card-model.js";
import { t } from "../i18n/translate.js";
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
  const face = (sheet: ReturnType<typeof armoredVest>) =>
    cardFaceOf(sheet, { picture: null, artAspect: 0.7, largeText: false });

  it("shows the original text, and no scan wording, with the Original style", () => {
    const sheet = armoredVest();
    expect(sheet.rulesText).toContain("Play under any player's control");
    expect(sheet.scanText).toBeUndefined();
    expect(face(sheet).rulesText).toBe(sheet.rulesText);
    expect(face(sheet).printed).toBeNull();
  });

  it("puts the V2 wording on the card face with the text the game plays under it, and nowhere else", () => {
    setCoreArtStyle("v2");
    const sheet = armoredVest();
    // Every panel but the Inspect card face reads `rulesText`: it stays the text the engine plays.
    expect(sheet.rulesText).toContain("Play under any player's control");
    expect(sheet.scanText).toBe("+1 DEF.\nWhen Played: Attach to an identity without a copy of Armored Vest attached.");
    expect(face(sheet).rulesText).toBe(sheet.scanText);
    expect(face(sheet).printed).toEqual({ label: t("inspect.originalText"), text: sheet.rulesText });
  });

  it("keeps the errata label for a face whose V2 wording did not change", () => {
    setCoreArtStyle("v2");
    const sheet = cardInspectModel(card("01008"), { kind: "front" });
    expect(sheet.scanText).toBeUndefined();
    // MODOK's errata (01183) shows its errata note with the Original style, and the current text under the V2 wording.
    const modok = cardInspectModel(card("01183"), { kind: "front" });
    expect(modok.scanText).toBeDefined();
    expect(face(modok).printed?.text).toBe(modok.rulesText);
    expect(modok.rulesText).toContain("M.O.D.O.K.");
    setCoreArtStyle("original");
    const printed = cardInspectModel(card("01183"), { kind: "front" });
    expect(face(printed).printed?.label).toBe(t("inspect.printedText"));
  });

  it("shows the Spanish V2 wording and the Spanish original in Spanish", async () => {
    await loadCardText("es", () => Promise.resolve(CARD_TEXT_ES));
    useSpanish();
    setCoreArtStyle("v2");
    const sheet = armoredVest();
    expect(sheet.scanText).toContain("Cuando se juegue esta carta: vincula esta carta a un Superhéroe");
    expect(sheet.rulesText).toContain("Juega esta carta poniéndola bajo el control de cualquier jugador");
    expect(face(sheet).printed?.label).toBe("texto de la Caja básica que usa el juego");
  });
});
