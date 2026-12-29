/**
 * The V2-style scans' own wording (issue #1539): Inspect shows it while a V2 scan is on screen, in English and
 * Spanish, with the official printing under it as the text the game plays; the Official style changes nothing.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CARD_TEXT_ES } from "../content/card-text-es.js";
import { CARDS_BY_ID } from "../content/pool.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { loadCardText, resetCardTextForTest } from "../view/card-text.js";
import { cardInspectModel } from "../view/inspect-model.js";
import { cardFaceOf } from "../scenes/inspect/card-model.js";
import { t } from "../i18n/translate.js";
import { allArtFor, artPathOf, setCardArtStyle } from "./art-source.js";
import { v2PathOf } from "./v2-scans.js";
import { bringInV2Text, loadV2Text, resetV2TextForTest, v2ScanOf, v2TextOf } from "./v2-text.js";
import { V2_TEXT_EN } from "./v2-text-en.js";
import { V2_TEXT_ES } from "./v2-text-es.js";

const POOL_CARDS = [...CARDS_BY_ID.values()];
const card = (id: string) => {
  const found = CARDS_BY_ID.get(id);
  if (!found) throw new Error(`no pool card ${id}`);
  return found;
};
const armoredVest = () => cardInspectModel(card("01081"), { kind: "front" });

beforeEach(async () => {
  await Promise.all([loadV2Text("en"), loadV2Text("es")]);
});

afterEach(() => {
  resetV2TextForTest();
  setCardArtStyle("original");
  useEnglish();
  resetCardTextForTest();
});

describe("the V2 text table", () => {
  it("names only V2 scans a card draws, each with English and Spanish the sheet can print", () => {
    const drawn = new Set(
      POOL_CARDS.flatMap((c) => allArtFor(c).map((art) => v2PathOf(artPathOf(art))))
        .filter((path) => path !== null)
        .map((path) => /([^/]+)\.png$/.exec(path)![1]),
    );
    expect(Object.keys(V2_TEXT_EN).filter((stem) => !drawn.has(stem))).toEqual([]);
    expect(Object.keys(V2_TEXT_ES)).toEqual(Object.keys(V2_TEXT_EN));
    for (const table of [V2_TEXT_EN, V2_TEXT_ES]) {
      for (const words of Object.values(table)) {
        expect(words.trim()).not.toBe("");
        expect([...words].filter((char) => char < " " && char !== "\n")).toEqual([]);
      }
    }
  });

  it("gives a Kang stage's two sides their own wording", () => {
    expect(v2TextOf({ key: "k", url: "/card-art/bundles/cards-v2/11008.png" })).toMatch(/^Forced Interrupt/);
    expect(v2TextOf({ key: "k", url: "/card-art/bundles/cards-v2/11008a.png" })).toMatch(/^When Revealed/);
  });

  it("answers only for a V2 scan whose wording changed", () => {
    expect(v2ScanOf({ key: "k", url: "/card-art/bundles/cards-v2/01081.png" })).toBe("01081");
    expect(v2ScanOf({ key: "k", url: "/card-art/bundles/cards/01081.png" })).toBeNull();
    expect(v2TextOf({ key: "k", url: "/card-art/bundles/cards/01081.png" })).toBeNull();
    // A picture replaced this session carries its revision.
    expect(v2ScanOf({ key: "k", url: "http://media/assets/card-art/bundles/cards-v2/01081.png?r=1" })).toBe("01081");
    // Aunt May's V2 text reads the same as the original's.
    expect(v2TextOf({ key: "k", url: "/card-art/bundles/cards-v2/01006.png" })).toBeNull();
    expect(v2TextOf({ key: "k", url: "/card-art-es/bundles/cards-v2/01081.png" }, "es")).toContain("Chaleco");
  });
});

describe("bringing the wording in", () => {
  const vest = { key: "k", url: "/card-art/bundles/cards-v2/01081.png" };

  it("loads nothing for the Official style, and the card language's words with a redraw for Version 2", async () => {
    resetV2TextForTest();
    const redrawn = await new Promise<string>((done) => {
      bringInV2Text("original", "en", { announce: () => done("original") });
      expect(v2TextOf(vest)).toBeNull();
      bringInV2Text("v2", "es", { announce: () => done("v2") });
    });
    expect(redrawn).toBe("v2");
    expect(v2TextOf(vest, "es")).toContain("Chaleco");
    expect(v2TextOf(vest)).toBeNull();
  });
});

describe("Inspect with the Card art style setting", () => {
  const face = (sheet: ReturnType<typeof armoredVest>) =>
    cardFaceOf(sheet, { picture: null, artAspect: 0.7, largeText: false });

  it("shows the original text, and no scan wording, with the Official style", () => {
    const sheet = armoredVest();
    expect(sheet.rulesText).toContain("Play under any player's control");
    expect(sheet.scanText).toBeUndefined();
    expect(face(sheet).rulesText).toBe(sheet.rulesText);
    expect(face(sheet).printed).toBeNull();
  });

  it("puts the V2 wording on the card face with the text the game plays under it, and nowhere else", () => {
    setCardArtStyle("v2");
    const sheet = armoredVest();
    // Every panel but the Inspect card face reads `rulesText`: it stays the text the engine plays.
    expect(sheet.rulesText).toContain("Play under any player's control");
    expect(sheet.scanText).toBe("+1 DEF.\nWhen Played: Attach to an identity without a copy of Armored Vest attached.");
    expect(face(sheet).rulesText).toBe(sheet.scanText);
    expect(face(sheet).printed).toEqual({ label: t("inspect.originalText"), text: sheet.rulesText });
  });

  it("does not print the same words twice for a V2 scan that reads as the game plays it", () => {
    setCardArtStyle("v2");
    // Generation Why?
    const sheet = cardInspectModel(card("05026"), { kind: "front" });
    expect(sheet.scanText).toBeDefined();
    expect(face(sheet).rulesText).toBe(sheet.scanText);
    expect(face(sheet).printed).toBeNull();
    // Superhuman Law Division: its errata is what the V2 scan prints, so the superseded words are nowhere to be seen.
    const law = cardInspectModel(card("01026"), { kind: "front" });
    expect(law.printedText).not.toBeNull();
    expect(face(law).printed).toBeNull();
  });

  it("keeps the errata label for a face whose V2 wording did not change", () => {
    setCardArtStyle("v2");
    const sheet = cardInspectModel(card("01006"), { kind: "front" });
    expect(sheet.scanText).toBeUndefined();
    // MODOK's errata (01183) shows its errata note with the Original style, and the current text under the V2 wording.
    const modok = cardInspectModel(card("01183"), { kind: "front" });
    expect(modok.scanText).toBeDefined();
    expect(face(modok).printed?.text).toBe(modok.rulesText);
    expect(modok.rulesText).toContain("M.O.D.O.K.");
    setCardArtStyle("original");
    const printed = cardInspectModel(card("01183"), { kind: "front" });
    expect(face(printed).printed?.label).toBe(t("inspect.printedText"));
  });

  it("shows the Spanish V2 wording and the Spanish original in Spanish", async () => {
    resetV2TextForTest();
    await loadCardText("es", () => Promise.resolve(CARD_TEXT_ES));
    useSpanish();
    setCardArtStyle("v2");
    // The card search brought the English in first: it never shows under a Spanish card.
    await loadV2Text("en");
    expect(armoredVest().scanText).toBeUndefined();
    await loadV2Text("es");
    const sheet = armoredVest();
    expect(sheet.scanText).toContain("Cuando se juegue esta carta: vincula esta carta a un Superhéroe");
    expect(sheet.rulesText).toContain("Juega esta carta poniéndola bajo el control de cualquier jugador");
    expect(face(sheet).printed?.label).toBe("texto oficial que usa el juego");
  });
});
