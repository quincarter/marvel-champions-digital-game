import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { describe, expect, it } from "vitest";
import type { AttachmentChip, CharacterPanel, SchemePanel } from "./board-model.js";
import { slotRects } from "./picture-tile.js";
import { schemePlates } from "./scheme-plates.js";
import { attachmentPanel, environmentPanel } from "./tile-panels.js";
import { tilePlates, type PlateFacts, type TonedPlate } from "./tile-plates.js";

const FACTS: PlateFacts = {
  usable: false,
  refused: [],
  status: (status) => status.toUpperCase(),
  marks: [],
  width: 90,
};
const chip = (over: Partial<AttachmentChip> = {}): AttachmentChip =>
  ({
    instanceId: "a1",
    name: "Charge",
    art: null,
    exhausted: false,
    counters: [],
    tucked: [],
    damage: 0,
    damageThreshold: null,
    ...over,
  }) as never;
const words = (plates: readonly TonedPlate[]): string[] =>
  [...plates].sort((a, b) => a.rank - b.rank).map((plate) => plate.words);

describe("the plates of a card drawn as a picture tile", () => {
  const panel = { ...attachmentPanel(chip(), false).panel };

  it("says a mark's short words where the tile would cut the whole ones off", () => {
    const marks = [{ words: "CAMPAIGN · 0 LEFT", short: "0 LEFT", tone: "info" as const }];
    expect(words(tilePlates(panel as never, { ...FACTS, marks, width: 84 }))).toContain("0 LEFT");
    expect(words(tilePlates(panel as never, { ...FACTS, marks, width: 140 }))).toContain("CAMPAIGN · 0 LEFT");
  });

  it("speaks the player's language", () => {
    const card = {
      ...panel,
      statuses: [{ status: "stunned", count: 1 }],
      threat: 2,
      boostCount: 1,
      ownerName: "Thor",
    } as unknown as CharacterPanel;
    useSpanish();
    try {
      const plates = tilePlates(card, FACTS);
      expect(words(plates)).toEqual(expect.arrayContaining(["2 de Amenaza", "Aumento ×1", "de Thor"]));
      expect(plates[0]!.short).toBe("A");
    } finally {
      useEnglish();
    }
  });

  it('leaves "Can\'t be hurt" to the health bar, off the picture, and says it only of a card without one', () => {
    const safe = { ...panel, unhurtable: true } as unknown as CharacterPanel;
    expect(words(tilePlates({ ...safe, hp: { current: 12, max: 12 } }, FACTS))).toEqual([]);
    expect(words(tilePlates({ ...safe, hp: null }, FACTS))).toEqual(["Can't be hurt"]);
  });

  it("puts what may be done now before what merely lasts", () => {
    const card = {
      ...panel,
      statuses: [{ status: "stunned", count: 1 }],
      keywords: ["Guard"],
      effects: ["+1 ATK this turn"],
      tucked: [{ instanceId: "t1", name: "Facedown card" }],
      tuckedCount: 1,
    } as unknown as CharacterPanel;
    const plates = tilePlates(card, { ...FACTS, usable: true });
    expect(words(plates).slice(0, 3)).toEqual(["STUNNED", "▶", "Guard"]);
    expect(plates.find((plate) => plate.words === "STUNNED")!.short).toBeTruthy();
    expect(plates.some((plate) => plate.tucked)).toBe(true);
    expect(words(plates)).toContain("+1 ATK this turn");
  });

  it("says first that the villain's attachment must be used, and what else its picture hides", () => {
    const { panel: tile, lead } = attachmentPanel(chip({ dormant: true } as never), true);
    expect(words(tilePlates(tile, { ...FACTS, lead }))).toEqual(["must use", "inactive"]);
    const calm = attachmentPanel(chip(), false);
    expect(tilePlates(calm.panel, { ...FACTS, lead: calm.lead })).toEqual([]);
  });

  it("says in red what losing takes on a card with no room for a goal tile", () => {
    const environment = (outcome: "loss" | "flip") =>
      ({
        instanceId: "e1",
        art: null,
        attachments: [],
        tucked: [],
        tuckedCount: 0,
        damage: 3,
        counters: [{ name: "damage", count: 3, limit: 9 }],
        goal: { name: "damage", count: 3, max: 9, outcome },
      }) as never;
    const losing = environmentPanel(environment("loss"), "Avengers Tower");
    expect(losing.losing).toBe(true);
    expect(losing.lead.map((plate) => [plate.words, plate.tone])).toEqual([
      ["3/9 damage", "danger"],
      ["Lose at 9", "danger"],
    ]);
    const flipping = environmentPanel(environment("flip"), "Avengers Tower");
    expect(flipping.losing).toBeUndefined();
    expect(flipping.lead).toEqual([{ words: "3/9 damage" }]);
    // Not said a second time.
    expect(flipping.panel.damageNote).toBeNull();
  });

  it("counts an environment's counters toward their line, and shows the others as counters", () => {
    const { panel: tile, lead } = environmentPanel(
      {
        instanceId: "e1",
        art: null,
        attachments: [],
        tucked: [],
        tuckedCount: 0,
        damage: 0,
        counters: [
          { name: "infamy", count: 3, limit: 5, danger: true },
          { name: "charm", count: 2 },
        ],
      } as never,
      "Criminal Enterprise",
    );
    expect(tile.counters).toHaveLength(1);
    expect(lead[0]).toMatchObject({ words: expect.stringContaining("3/5"), tone: "danger" });
  });
});

describe("the plates of a scheme too small for lines of words", () => {
  const scheme = (over: Partial<SchemePanel>): SchemePanel =>
    ({ counters: [], icons: [], tucked: [], tuckedCount: 0, accelerationTokens: 0, ...over }) as never;

  it("gives a scenario area its count, and a press that opens it", () => {
    const note = {
      name: "collection",
      count: 4,
      limit: 5,
      instanceIds: ["c1"],
      caption: "The Collection",
      urgent: true,
    };
    const [plate] = schemePlates(scheme({ areaNotes: [note] } as never), { usable: false, marks: [] });
    expect(plate).toMatchObject({ words: "4/5 The Collection", short: "4/5", area: "collection", tone: "danger" });
  });

  it("says what a finished scheme means for the game before all else", () => {
    const stateNote = "Complete · defeat Loki or lose";
    const plates = schemePlates(scheme({ stateNote, perRound: { total: 3 } } as never), { usable: true, marks: [] });
    expect(plates[0]).toMatchObject({ words: stateNote, tone: "danger" });
    expect(Math.min(...plates.slice(1).map(({ rank }) => rank))).toBeGreaterThan(plates[0]!.rank);
  });

  it("shows the cards under it as places where so many lose the game, else counts them", () => {
    const under = (over: Partial<SchemePanel>) => schemePlates(scheme(over), { usable: false, marks: [] });
    const [places] = under({ tuckedCount: 2, tuckedLimit: 4 });
    expect(places).toMatchObject({ slots: { filled: 2, of: 4 }, tucked: true });
    const [counted] = under({ tuckedCount: 2 });
    expect(counted!.slots).toBeUndefined();
    expect(counted!.words).toMatch(/2/);
    expect(places!.rank).toBeLessThan(counted!.rank);
  });

  it("has a place for every card four heroes may lose at, and past that says both numbers as early", () => {
    const under = (over: Partial<SchemePanel>) => schemePlates(scheme(over), { usable: false, marks: [] });
    expect(under({ tuckedCount: 5, tuckedLimit: 7 })[0]).toMatchObject({ slots: { filled: 5, of: 7 }, rank: 2 });
    const [worded] = under({ tuckedCount: 5, tuckedLimit: 12 });
    expect(worded).toMatchObject({ words: "UNDER 5 OF 12", short: "5/12", rank: 2, tucked: true });
    expect(worded!.slots).toBeUndefined();
  });

  it("keeps every place on its plate, however narrow", () => {
    for (const [width, of] of [
      [62, 4],
      [40, 4],
      [62, 7],
      [54, 7],
    ] as const) {
      const at = { x: 10, y: 5, width, height: 14 };
      const places = slotRects(at, { filled: 1, of });
      expect(places).toHaveLength(of);
      expect(places[0]!.x).toBeGreaterThan(at.x);
      expect(places.at(-1)!.x + places.at(-1)!.width).toBeLessThan(at.x + width);
      expect(places[1]!.x).toBeGreaterThan(places[0]!.x + places[0]!.width);
      expect(places[0]!.width).toBeGreaterThanOrEqual(4);
    }
  });

  it("says what each counter on it counts, and toward what", () => {
    const counters = [
      { name: "attempt", count: 1, limit: 4 },
      { name: "power", count: 3 },
    ];
    const plates = schemePlates(scheme({ counters }), { usable: false, marks: [] });
    expect(plates.map((plate) => plate.words)).toEqual(["Attempt 1 of 4", "Power ×3"]);
    expect(plates[0]!.short).toBe("Attempt 1/4");
    useSpanish();
    try {
      const [spanish] = schemePlates(scheme({ counters }), { usable: false, marks: [] });
      expect(spanish!.words).toBe("Intento 1 de 4");
    } finally {
      useEnglish();
    }
  });

  it("names a count as far as the tile has room, and never loses the numbers", () => {
    const counters = [{ name: "attempt", count: 1, limit: 4 }];
    const at = (width: number) => schemePlates(scheme({ counters }), { usable: false, marks: [], width })[0]!;
    expect(at(110).short).toBe("Attempt 1/4");
    expect(at(75)).toMatchObject({ words: "Attempt 1 of 4", short: "1/4" });
  });

  it("says its acceleration tokens and the ability the other form could use", () => {
    const plates = schemePlates(scheme({ accelerationTokens: 2, perRound: { total: 3 } } as never), {
      usable: false,
      locked: "Hero form: Remove 1 threat",
      marks: [],
    });
    expect(words(plates).join(" | ")).toMatch(/\+3.*2.*Hero form: Remove 1 threat/);
  });
});
