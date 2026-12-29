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

  it("shows the cards under it as places where so many lose the game, else counts them", () => {
    const under = (over: Partial<SchemePanel>) => schemePlates(scheme(over), { usable: false, marks: [] });
    const [places] = under({ tuckedCount: 2, tuckedLimit: 4 });
    expect(places).toMatchObject({ slots: { filled: 2, of: 4 }, tucked: true });
    const [counted] = under({ tuckedCount: 2 });
    expect(counted!.slots).toBeUndefined();
    expect(counted!.words).toMatch(/2/);
    expect(places!.rank).toBeLessThan(counted!.rank);
    expect(under({ tuckedCount: 2, tuckedLimit: 12 })[0]!.slots).toBeUndefined();
  });

  it("keeps every place on its plate, however narrow", () => {
    for (const width of [62, 40]) {
      const at = { x: 10, y: 5, width, height: 14 };
      const places = slotRects(at, { filled: 1, of: 4 });
      expect(places).toHaveLength(4);
      expect(places[0]!.x).toBeGreaterThan(at.x);
      expect(places[3]!.x + places[3]!.width).toBeLessThan(at.x + width);
      expect(places[1]!.x).toBeGreaterThan(places[0]!.x + places[0]!.width);
    }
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
