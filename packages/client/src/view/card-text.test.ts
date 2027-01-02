/**
 * Spanish card text beside a card (issue #391): the Inspect sheet and the deck list rows read MarvelCDB's Spanish name,
 * rules text and flavor for the face on show, and fall back to the English card data for anything the table lacks.
 */
import { afterEach, describe, expect, it } from "vitest";
import type { AnyCard } from "@mc/content";
import { defaultFaceFor, printedFaceCodeOf, type CardFace } from "../art/art-source.js";
import { CARD_TEXT_ES } from "../content/card-text-es.js";
import { CARDS_BY_ID } from "../content/pool.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { cardTextDisplayEs } from "./card-text-display.js";
import {
  bringInCardText,
  loadCardText,
  localizedFaceOf,
  localizedLabelOf,
  resetCardTextForTest,
  textFingerprint,
  type LocalizedFace,
} from "./card-text.js";
import { cardInspectModel } from "./inspect-model.js";

const card = (id: string): AnyCard => CARDS_BY_ID.get(id as never)!;

// The generated table itself, so the faces, codes and fingerprints under test are the ones a player gets.
const TABLE: Readonly<Record<string, LocalizedFace>> = CARD_TEXT_ES;
const loadSpanish = (): Promise<boolean> => loadCardText("es", () => Promise.resolve(TABLE));

afterEach(() => {
  useEnglish();
  resetCardTextForTest();
});

describe("the Spanish text table", () => {
  it("answers once loaded, never for English", async () => {
    expect(localizedFaceOf("01003", "es")).toBeNull();
    expect(await loadSpanish()).toBe(true);
    expect(localizedFaceOf("01003", "es")?.n).toBe("Voltereta hacia atrás");
    expect(localizedFaceOf("01003", "en")).toBeNull();
    expect(localizedFaceOf("99999", "es")).toBeNull();
  });

  it("retries a failed load", async () => {
    expect(await loadCardText("es", () => Promise.reject(new Error("offline")))).toBe(false);
    expect(await loadSpanish()).toBe(true);
  });
});

describe("bringing the table in", () => {
  it("redraws once it loads, and retries a failed load on its own", async () => {
    let calls = 0;
    const importer = (): Promise<typeof TABLE> =>
      ++calls === 1 ? Promise.reject(new Error("offline")) : Promise.resolve(TABLE);
    const announced: string[] = [];
    const retries: number[] = [];
    let retry: (() => void) | null = null;
    bringInCardText("es", {
      importer,
      announce: () => announced.push("es"),
      schedule: (again, ms) => {
        retries.push(ms);
        retry = again;
      },
    });
    await new Promise((done) => setTimeout(done, 0));
    // Asked for again before the retry (a settings change): no second line of retries, and no second redraw.
    bringInCardText("es", { importer, announce: () => announced.push("again") });
    await new Promise((done) => setTimeout(done, 0));
    expect(announced).toEqual([]);
    expect(retries).toEqual([2_000]);
    (retry as unknown as () => void)();
    await new Promise((done) => setTimeout(done, 0));
    expect(announced).toEqual(["es"]);
    expect(localizedFaceOf("01003", "es")?.n).toBe("Voltereta hacia atrás");
  });

  it("does nothing for English", () => {
    const announced: string[] = [];
    bringInCardText("en", { announce: () => announced.push("en") });
    expect(announced).toEqual([]);
  });
});

describe("the face a sheet shows is keyed by its scan's code", () => {
  it("names each side of a hero identity by its own code", () => {
    expect(printedFaceCodeOf(card("01001a"), { kind: "hero" })).toBe("01001a");
    expect(printedFaceCodeOf(card("01001a"), { kind: "alterEgo" })).toBe("01001b");
    expect(printedFaceCodeOf(card("01003"), { kind: "front" })).toBe("01003");
    expect(printedFaceCodeOf(card("01003"), { kind: "back", back: "player" })).toBeNull();
  });
});

describe("the Inspect sheet in Spanish", () => {
  it("prints the Spanish name, rules text and flavor", async () => {
    useSpanish();
    await loadSpanish();
    const sheet = cardInspectModel(card("01003"), { kind: "front" });
    expect(sheet.name).toBe("Voltereta hacia atrás");
    expect(sheet.rulesText).toMatch(/^Interrupción \(defensa\)/);
    expect(sheet.flavor).toMatch(/^"¿Has estado entrenándote\?/);
  });

  it("prints the Spanish rules text of a face whose English the data corrected, where the Spanish already translates the card (Size Increase, 12028, issue #897)", async () => {
    useSpanish();
    await loadSpanish();
    const sheet = cardInspectModel(card("12028"), { kind: "front" });
    expect(sheet.name).toBe("Aumento de tamaño");
    expect(sheet.rulesText).toContain("Usos (3 contadores de Tamaño)");
  });

  it.each([
    ["21015", "Máximo de 1 carta de Grupo por jugador"],
    ["21085", "ganan Brutalidad"],
    ["21140", "Gjallerbru y a Skurge"],
    ["21149", "este ataque derrota a un Aliado"],
    ["21170", "Aumento: vincula esta carta a Loki"],
  ])("so does The Mad Titan's Shadow's %s, whose English was corrected against its scan", async (id, words) => {
    useSpanish();
    await loadSpanish();
    expect(cardInspectModel(card(id), { kind: "front" }).rulesText).toContain(words);
  });

  it.each([
    ["21095", 0, "Respuesta obligada"],
    ["21095", 1, "Respuesta obligada"],
    ["21095", 2, "Respuesta obligada"],
    ["21111", 2, "la Armadura de Thanos"],
  ])("and its villain %s, stage index %i", async (id, stageIndex, words) => {
    useSpanish();
    await loadSpanish();
    const face = { kind: "villainStage", sideIndex: 0, stageIndex } as const;
    expect(cardInspectModel(card(id), face).rulesText).toContain(words);
  });

  it("keeps a hero's qualifier and words icons in Spanish", async () => {
    useSpanish();
    await loadSpanish();
    expect(cardInspectModel(card("01001a"), { kind: "hero" }).name).toBe("Spiderman (Peter Parker)");
    const alterEgo = cardInspectModel(card("01001a"), { kind: "alterEgo" });
    expect(alterEgo.name).toBe("Peter Parker");
    expect(alterEgo.rulesText).toBe("Científico — Recurso: Genera un recurso mental. (Límite de una vez por ronda.)");
  });

  it("keeps the English current text and errata diff on a face with errata (Marked for Death, 04028)", async () => {
    useSpanish();
    await loadSpanish();
    const sheet = cardInspectModel(card("04028"), { kind: "front" });
    expect(sheet.name).toBe(TABLE["04028"]!.n);
    expect(sheet.rulesText).toMatch(/return the tucked Mockingbird/);
    expect(sheet.printedText).toMatch(/return Mockingbird to her owner's hand/);
  });

  it("reads the setup side's own text where its scan is named for the other side (Rhino's scheme, Core's crossed scans)", async () => {
    useSpanish();
    await loadSpanish();
    const setup = cardInspectModel(card("01097a"), { kind: "mainSchemeStage", stageIndex: 0, side: "A" });
    // The A-side scan is 01097b.png, whose MarvelCDB text is the B side's loss condition; 01097a is the setup side.
    expect(setup.rulesText).toMatch(/^Contenido: Rino/);
    const loss = cardInspectModel(card("01097a"), { kind: "mainSchemeStage", stageIndex: 0, side: "B" });
    expect(loss.rulesText).not.toMatch(/^Contenido/);
  });

  it("keeps the English where MarvelCDB's Spanish states other numbers (Honorary Avenger 03025, Vulture 27099)", async () => {
    useSpanish();
    await loadSpanish();
    for (const id of ["03025", "27099"]) {
      const spanish = cardInspectModel(card(id), defaultFaceFor(card(id)));
      useEnglish();
      const english = cardInspectModel(card(id), defaultFaceFor(card(id)));
      useSpanish();
      expect(TABLE[id]!.t).toBeUndefined();
      expect(spanish.name).toBe(TABLE[id]!.n);
      expect(spanish.rulesText).toBe(english.rulesText);
      expect(spanish.flavor).toBe(english.flavor);
    }
  });

  it("finds a face whose scan is not named by its MarvelCDB code (Vision's Intangible, 26002 scanned as 26002a)", async () => {
    useSpanish();
    await loadSpanish();
    const front = cardInspectModel(card("26002"), defaultFaceFor(card("26002")));
    expect(front.rulesText).toBe(cardTextDisplayEs(TABLE["26002"]!.t!));
  });

  it("prints the Spanish rules text on Fear No Evil's encounter cards, transcribed from scans (issue #995)", async () => {
    useSpanish();
    await loadSpanish();
    // A villain stage, an attachment, a main scheme's setup side and its scheme side.
    expect(cardInspectModel(card("60086"), { kind: "villainStage", sideIndex: 0, stageIndex: 0 }).rulesText).toMatch(
      /Respuesta obligada: después de que Cabeza de Martillo ataque/,
    );
    expect(cardInspectModel(card("60089"), { kind: "front" }).rulesText).toMatch(/^Vincula esta carta a Cabeza/);
    // MarvelCDB leaves "from a scheme" in English on Traffic Jam, and loses a trait bracket on the rescue side schemes;
    // the generator corrects both (SPANISH_TEXT_CORRECTIONS, balancedTraits).
    expect(cardInspectModel(card("60189"), { kind: "front" }).rulesText).toContain(
      "Quitar Amenaza de un Plan, en vez de eso la Amenaza se quita de esta carta.",
    );
    for (const [id, trait] of [
      ["60177", "Místico"],
      ["60178", "Aéreo"],
    ] as const) {
      const text = cardInspectModel(card(id), { kind: "front" }).rulesText;
      expect(text, id).toContain(`personaje ${trait})`);
      expect(text, id).not.toMatch(/[[\]]/);
    }
    // Raising the Stakes returns to the encounter deck after any attack that defeats no friendly character ("Otherwise"),
    // not only when removing it is impossible.
    const stakes = cardInspectModel(card("60069"), { kind: "front" }).rulesText;
    expect(stakes).toContain("Si este ataque derrota a un personaje amigo");
    expect(stakes).toContain("En caso contrario, devuelve esta carta al mazo de Encuentros");
    expect(stakes).not.toContain("De no ser posible");
    // MarvelCDB drops "base" from Conversion; the generator puts it back (SPANISH_TEXT_CORRECTIONS).
    expect(cardInspectModel(card("60100"), { kind: "front" }).rulesText).toContain("es igual a su INT básica y");
    const scheme = card("60121a");
    expect(cardInspectModel(scheme, { kind: "mainSchemeStage", stageIndex: 0, side: "A" }).rulesText).toMatch(
      /^Contenido: el Villano Secuaz elegido/,
    );
    expect(cardInspectModel(scheme, { kind: "mainSchemeStage", stageIndex: 0, side: "B" }).rulesText).toMatch(
      /^\S+ X es 1 más que el número de Accesorio Arte vinculados al Villano\./,
    );
  });

  it("matches every Fear No Evil encounter face the table translates to the face's own English", async () => {
    useSpanish();
    await loadSpanish();
    const faces = (c: AnyCard): CardFace[] => [
      ...(c.type === "villain"
        ? c.sides.flatMap((side, sideIndex) =>
            side.stages.map((_, stageIndex) => ({ kind: "villainStage" as const, sideIndex, stageIndex })),
          )
        : c.type === "main_scheme"
          ? c.stages.flatMap((_, stageIndex) =>
              (["A", "B"] as const).map((side) => ({ kind: "mainSchemeStage" as const, stageIndex, side })),
            )
          : [{ kind: "front" as const }]),
    ];
    const encounter = [...CARDS_BY_ID.values()].filter(
      (c) => (c.setCode as string) === "fne" && "encounterSetIds" in c,
    );
    expect(encounter.length).toBeGreaterThan(100);
    const english: string[] = [];
    let translated = 0;
    for (const c of encounter)
      for (const face of faces(c)) {
        const code = printedFaceCodeOf(c, face);
        const entry = code === null ? undefined : TABLE[code];
        if (entry?.t === undefined) continue;
        if (cardInspectModel(c, face).rulesText === cardTextDisplayEs(entry.t)) translated += 1;
        else english.push(`${code}`);
      }
    expect(english).toEqual([]);
    expect(translated).toBeGreaterThan(100);
  });

  it("shows a flavor only on the face whose English it translates", async () => {
    useSpanish();
    await loadCardText("es", () =>
      Promise.resolve({ "01003": { f: "Otra cara", g: "no-coincide" }, "01004": { f: "Sin huella" } }),
    );
    expect(cardInspectModel(card("01003"), { kind: "front" }).flavor).not.toBe("Otra cara");
    expect(cardInspectModel(card("01004"), { kind: "front" }).flavor).not.toBe("Sin huella");
  });

  it("falls back to English for a face the table lacks, and in an English session", async () => {
    await loadSpanish();
    expect(cardInspectModel(card("01003"), { kind: "front" }).name).toBe("Backflip");
    useSpanish();
    const untranslated = [...CARDS_BY_ID.values()].find((c) => c.type === "event" && !TABLE[c.id as string])!;
    expect(cardInspectModel(untranslated, { kind: "front" }).name).toBe(untranslated.name);
  });
});

describe("deck list labels", () => {
  it("swap the title and keep the qualifier", async () => {
    await loadSpanish();
    expect(localizedLabelOf(card("01003"), "es")).toBe("Voltereta hacia atrás");
    expect(localizedLabelOf(card("01003"), "en")).toBe("Backflip");
    expect(localizedLabelOf(card("01001a"), "es")).toBe("Spiderman (Peter Parker)");
  });
});

describe("the English fingerprint", () => {
  it("matches the generator's for the same English (Backflip, 01003)", () => {
    expect(textFingerprint((card("01003") as { readonly text: { readonly printed: string } }).text.printed)).toBe(
      "1mx4vn8",
    );
    expect(TABLE["01003"]!.e).toBe("1mx4vn8");
  });
});

describe("Spanish icon words", () => {
  it("names each icon of a run, so none runs into the next (Seduced, 21179)", () => {
    expect(cardTextDisplayEs("gasta recursos [energy][mental] → descarta esta carta.")).toBe(
      "gasta recursos energía y mental → descarta esta carta.",
    );
    expect(cardTextDisplayEs("gasta recursos [energy][mental][physical]")).toBe(
      "gasta recursos energía, mental y físico",
    );
    // "de" goes only before a single energy icon, whose words begin with it; a run keeps the card's own "de".
    expect(cardTextDisplayEs("un recurso de [energy].")).toBe("un recurso de energía.");
    expect(cardTextDisplayEs("una carga de [energy][mental].")).toMatch(/^una carga de (?!de )/);
    expect(cardTextDisplayEs("una carga de [energy][mental].")).toContain("carga de ");
    expect(cardTextDisplayEs("[star][boost]")).toBe("★ icono de Aumento");
  });

  it("words each token, and drops the brackets of one it has no word for", () => {
    expect(cardTextDisplayEs("Coloca 1[per_hero] de Amenaza. Gasta un recurso [energy] [star] ([rasgos])")).toBe(
      "Coloca 1 por héroe de Amenaza. Gasta un recurso de energía ★ (rasgos)",
    );
  });
});

describe("the generated Spanish table", () => {
  it("has no trait marker left in its brackets, whole or half (issue #995: [[Místico], [ilusión]])", () => {
    const broken = Object.entries(TABLE)
      .filter(([, face]) => face.t !== undefined && /\[\[|\]\]/.test(face.t))
      .map(([code]) => code);
    expect(broken).toEqual([]);
  });
});
