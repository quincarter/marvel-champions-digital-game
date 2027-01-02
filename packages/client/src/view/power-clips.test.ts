import { describe, expect, it } from "vitest";
import { CARDS_BY_ID } from "../content/pool.js";
import {
  CHARACTERS,
  CLIPS,
  clipsOf,
  clipTime,
  dashLeft,
  FRAMES,
  frameTimes,
  framesAt,
  placeClip,
  HIT,
  placeMarks,
  powerAfterMs,
  POWER_LEAD_MS,
  powerClip,
  SHEET,
  sheetsOf,
  type PowerClip,
  type PowerSource,
  usualClip,
} from "./power-clips.js";

const source = (more: Partial<PowerSource>): PowerSource => ({
  role: "hero",
  cardId: "06001a",
  identityId: "06001a",
  signature: true,
  ...more,
});

describe("the clip of a power", () => {
  it("names only real identities, allies who are the same person, and cards of their own", () => {
    for (const { identity, allies = [], cards = {} } of CHARACTERS) {
      const hero = CARDS_BY_ID.get(identity as never);
      expect(hero?.type, identity).toMatch(/identity/);
      for (const id of allies) {
        const ally = CARDS_BY_ID.get(id as never);
        expect(ally?.type, id).toBe("ally");
        expect(JSON.stringify(hero), id).toContain(`"${ally?.name}"`);
        const person = (ally as { subtitle?: string } | undefined)?.subtitle;
        // The Venom on the hero's own card is an alien that more than one person has worn, and this ally of Tigra's has
        // her maiden name as well.
        if (person && identity !== "20001a" && id !== "01051")
          expect(JSON.stringify(hero), id).toContain(`"${person}"`);
      }
      for (const id of Object.keys(cards))
        expect(CARDS_BY_ID.get(id as never), id).toMatchObject({ aspect: `hero:${identity}` });
    }
  });

  it("leaves out no ally who is one of them", () => {
    const listed = new Set(CHARACTERS.flatMap(({ allies = [] }) => allies));
    const people = CHARACTERS.map(({ identity }) => JSON.stringify(CARDS_BY_ID.get(identity as never)));
    const missed = [...CARDS_BY_ID.values()].filter((card) => {
      const { name, subtitle } = card as { name: string; subtitle?: string };
      const same = people.some((hero) => hero.includes(`"${name}"`) && (!subtitle || hero.includes(`"${subtitle}"`)));
      return card.type === "ally" && same && !listed.has(card.id);
    });
    expect(missed.map((card) => `${card.id} ${card.name}`)).toEqual([]);
  });

  it("has someone to use it", () => {
    expect([...clipsOf(CHARACTERS.map(({ identity }) => identity))].sort()).toEqual(Object.keys(CLIPS).sort());
  });

  it("is the hero's for their attack and events, or a card's own", () => {
    expect(powerClip(source({}))).toBe("thor");
    expect(powerClip(source({ role: "event", cardId: "01088", signature: false }))).toBe("thor");
    expect(powerClip(source({ role: "event", cardId: "01005", identityId: "01001a" }))).toBe("spider-man-kick");
  });

  it("is the hero's for an upgrade of theirs, not for one anyone can have", () => {
    expect(powerClip(source({ role: "upgrade", cardId: "06009" }))).toBe("thor");
    expect(powerClip(source({ role: "upgrade", cardId: "01090", signature: false }))).toBeNull();
  });

  it("falls back to the hero's usual one, and asks for a single card's own last", () => {
    expect([usualClip("spider-man-kick"), usualClip("thor")]).toEqual(["spider-man", "thor"]);
    expect(clipsOf(["01001a", "06001a"])).toEqual(["spider-man", "thor", "spider-man-kick"]);
    // In hand, it is asked for before whoever comes after it.
    expect(clipsOf(["01001a", "01005", "06001a"])).toEqual(["spider-man", "spider-man-kick", "thor"]);
  });

  it("is an ally's own, never the hero's", () => {
    expect(powerClip(source({ role: "ally", cardId: "01066" }))).toBe("hawkeye");
    expect(powerClip(source({ role: "ally", cardId: "01002" }))).toBeNull();
  });

  it("is none for a hero it does not know, such as one from a mod", () => {
    expect(powerClip(source({ cardId: "mod:hero", identityId: "mod:hero" }))).toBeNull();
    expect(clipsOf(["mod:hero"])).toEqual([]);
  });

  it("moves with every draw of the screen, however often that is, and ends on time", () => {
    for (const [clip, hz] of [
      ["thor", 18],
      ["thor", 60],
      ["thor", 120],
      ["thor", 180],
      ["deadpool", 60],
      ["deadpool", 180],
    ] as const) {
      const shown: number[] = [];
      for (let t = -POWER_LEAD_MS; t <= powerAfterMs(clip); t += 1000 / hz) {
        const { frame, next, mix } = framesAt(clip, t)!;
        expect(next - frame).toBeLessThanOrEqual(1);
        shown.push(frame + mix * (next - frame));
      }
      const moving = shown.filter((at) => at < FRAMES - 1);
      expect(
        moving.every((at, i) => i === 0 || at > moving[i - 1]!),
        `${clip} at ${hz} Hz`,
      ).toBe(true);
      expect(framesAt(clip, -POWER_LEAD_MS - 1)).toBeNull();
      expect(framesAt(clip, powerAfterMs(clip) + 1)).toBeNull();
    }
  });

  it("has as many frames as its sheet, at every pace", () => {
    for (const clip of Object.keys(CLIPS) as PowerClip[]) expect(frameTimes(clip), clip).toHaveLength(FRAMES);
  });

  it("fits a sheet no side of which passes 4096, the most some phones can draw", () => {
    expect(Math.ceil(FRAMES / SHEET.columns) * SHEET.frameHeight).toBeLessThanOrEqual(4096);
  });
});

describe("where a clip lies", () => {
  const target = { x: 400, y: 100, width: 120, height: 174 };
  const middle = { x: 460, y: 187 };
  const table = { width: 1440, height: 900 };
  /** Where the figure stands on the table: 120, 250 in the frame, whose hit point is 456.6, 130.8. */
  const figure = ({ power }: ReturnType<typeof placeClip>, px = 120, py = 250): { x: number; y: number } => {
    const dx = (px - 456.6) * power.scale * (power.flip ? -1 : 1);
    const dy = (py - 130.8) * power.scale;
    const [cos, sin] = [Math.cos(power.rotation), Math.sin(power.rotation)];
    return { x: power.x + dx * cos - dy * sin, y: power.y + dx * sin + dy * cos };
  };

  it.each([
    ["the lower left", { x: 130, y: 320 }],
    ["the lower right", { x: 790, y: 320 }],
    ["the same row", { x: 120, y: 187 }],
  ])("lands on the target and comes from a card at %s", (_, from) => {
    const placed = placeClip("iron-man", from, target, table);
    expect(placed.power).toMatchObject(middle);
    expect(figure(placed).x).toBeCloseTo(from.x, 0);
    expect(figure(placed).y).toBeCloseTo(from.y, 0);
  });

  describe.each([
    ["a phone, the villain above", { x: 195, y: 620 }, { x: 250, y: 60, width: 120, height: 160 }, 844, 390],
    ["a minion across the table", { x: 130, y: 700 }, { x: 800, y: 100, width: 90, height: 130 }, 900, 1440],
    ["a villain's side, ultrawide", { x: 200, y: 700 }, { x: 2960, y: 0, width: 480, height: 1440 }, 1440, 3440],
    ["a phone, a minion over its card", { x: 50, y: 490 }, { x: 8, y: 265, width: 175, height: 135 }, 844, 390],
    ["a villain to the left", { x: 1200, y: 700 }, { x: 200, y: 60, width: 180, height: 250 }, 900, 1440],
  ])("on %s", (_, from, far, height, width) => {
    const side = far.height === height;
    it.each(Object.keys(CLIPS) as PowerClip[])(
      "%s comes out of its card, and stands on the screen to strike",
      (clip) => {
        const placed = placeClip(clip, from, far, { width, height }, side);
        const { x, y } = CLIPS[clip].stands ?? { x: 120, y: 250 };
        const stands = figure(placed, x, y);
        const at = (t: number) => ({
          x: stands.x + placed.dash.x * dashLeft(clip, t),
          y: stands.y + placed.dash.y * dashLeft(clip, t),
        });
        expect(at(-POWER_LEAD_MS).x).toBeCloseTo(from.x, 0);
        expect(at(-POWER_LEAD_MS).y).toBeCloseTo(from.y, 0);
        expect(at(-40)).toEqual(stands);
        // Thor's is the hammer's wind-up: by then it has left for what it hits.
        if (clip === "thor") return;
        expect(stands.x).toBeGreaterThan(0);
        expect(stands.x).toBeLessThan(width);
        expect(stands.y).toBeGreaterThan(0);
        expect(stands.y).toBeLessThan(height);
      },
    );
  });

  // Until its dash is over the whole picture is off to the side, so an earlier shot would land on the table instead.
  // Magik's portal opens under the card by itself, before she comes.
  it.each(
    (Object.keys(CLIPS) as PowerClip[]).filter((clip) => clip !== "magik" && CLIPS[clip].marksFrom !== undefined),
  )("%s is there before it first touches the card", (clip) => {
    expect(dashLeft(clip, CLIPS[clip].marksFrom ?? 0)).toBe(0);
  });

  it("runs its lead-in faster when there is less time for it, so a dropped hero's figure still sets out from the card", () => {
    const dropped = { start: 100, hit: 431 };
    expect([100, 431, 531].map((now) => clipTime(dropped, now))).toEqual([-POWER_LEAD_MS, 0, 100]);
    expect(clipTime({ start: 260, hit: 820 }, 540)).toBe(-280);
  });

  it.each([
    ["a phone, the villain above", { x: 195, y: 620 }, { x: 190, y: 10, width: 86, height: 120 }],
    ["a minion across the table", { x: 130, y: 700 }, { x: 800, y: 100, width: 90, height: 130 }],
  ])("lays who draws by hand just as the drawing, and who lifts a card just as the card, on %s", (_, from, on) => {
    for (const clip of ["deadpool", "jessica-jones"] as const)
      expect(placeClip(clip, from, on, table).power).toEqual(placeMarks(clip, from, on, table));
  });

  // His back comes as far out as 217 in the frame as he strikes, and his swords further.
  it.each([
    ["the first of two minions", { width: 390, height: 844 }, { x: 12, y: 258, width: 154, height: 127 }],
    ["the second", { width: 412, height: 924 }, { x: 120, y: 280, width: 102, height: 142 }],
    ["a minion on a tablet", { width: 768, height: 1024 }, { x: 28, y: 251, width: 245, height: 129 }],
    ["a minion on the right", { width: 390, height: 844 }, { x: 201, y: 325, width: 183, height: 256 }],
  ])("puts Deadpool on the side with room for him: %s", (_, size, minion) => {
    const placed = placeClip("deadpool", { x: 60, y: size.height - 220 }, minion, size);
    const { x } = figure(placed, 217, 225);
    expect(x).toBeGreaterThan(-1);
    expect(x).toBeLessThan(size.width + 1);
    expect(placeMarks("deadpool", { x: 60, y: size.height - 220 }, minion, size)).toEqual(placed.power);
  });

  it("has Deadpool change sides before his sword would be cut off, not only his body", () => {
    const from = { x: 20, y: 800 };
    const beside = (reach: number) => {
      const minion = { x: 0, y: 100, width: 140, height: 200 };
      const x = reach * placeMarks("iron-man", from, minion, table).scale - minion.width / 2;
      return placeClip("deadpool", from, { ...minion, x }, table).power.flip;
    };
    expect(beside(310)).toBe(false);
    expect(beside(270)).toBe(true);
  });

  it.each(["jessica-jones", "magik"] as const)("sizes the marks of %s to the card, however large it is", (clip) => {
    const card = { x: 400, y: 60, width: 325, height: 455 };
    expect(placeMarks(clip, { x: 60, y: 700 }, card, table).scale * HIT.height).toBeCloseTo(card.height);
  });

  it("sizes Jessica Jones to the card she has hold of, but not to a side of the table", () => {
    const card = { x: 1000, y: 200, width: 243, height: 340 };
    const laptop = { width: 1366, height: 768 };
    const scale = (side: boolean) => placeClip("jessica-jones", { x: 60, y: 700 }, card, laptop, side).power.scale;
    expect(scale(false)).toBe(placeMarks("jessica-jones", { x: 60, y: 700 }, card, laptop).scale);
    expect(scale(true)).toBeLessThan(scale(false));
  });

  it("needs the marks of one whose blow or drawing is in them, and no one else's", () => {
    const needed = (clip: PowerClip) => sheetsOf(clip).find(({ layer }) => layer === "marks")?.needed;
    expect((["magik", "deadpool", "iron-man"] as const).map(needed)).toEqual([true, true, false]);
  });

  it("opens Magik's portal round a card, and no wider than any other marks on a side of the table", () => {
    // On a laptop, a villain's part of a side two of them share has the shape of a card.
    const part = { x: 1000, y: 60, width: 338, height: 514 };
    const scale = (clip: PowerClip, side: boolean) => placeMarks(clip, { x: 60, y: 700 }, part, table, side).scale;
    expect(scale("magik", false)).toBeCloseTo(514 / 174);
    expect(scale("magik", true)).toBe(scale("iron-man", true));
  });

  it.each([
    "wasp",
    "elektra",
    "black-panther",
    "black-widow",
    "cable",
    "captain-america",
    "daredevil",
    "gamora",
    "nebula",
    "nightcrawler",
    "shuri",
    "tigra",
    "valkyrie",
    "wolverine",
    "x-23",
  ] as const)("leaves the marks of %s where the blows land", (clip) => {
    const from = { x: 130, y: 700 };
    const far = { x: 1200, y: 100, width: 90, height: 130 };
    const marks = placeMarks(clip, from, far, table);
    expect(marks).toEqual(placeClip(clip, from, far, table).power);
    expect(marks.scale).toBeGreaterThan(placeMarks("iron-man", from, far, table).scale);
  });

  it("comes down at the size of the cracks it makes, from near and far", () => {
    for (const from of [
      { x: 620, y: 400 },
      { x: 60, y: 860 },
    ])
      // And Silk's threads end where they hold the card.
      for (const clip of ["drax", "thor", "silk"] as const)
        expect(placeClip(clip, from, target, table).power).toEqual(placeMarks(clip, from, target, table));
  });

  it("leaves its marks upright on the target, and a boot's print as the boot came down", () => {
    const from = { x: 790, y: 320 };
    expect(placeMarks("iron-man", from, target, table)).toEqual({ ...middle, rotation: 0, scale: 1, flip: true });
    const { rotation } = placeClip("ant-man", from, target, table).power;
    expect(rotation).not.toBe(0);
    expect(placeMarks("ant-man", from, target, table)).toEqual({ ...middle, rotation, scale: 1, flip: true });
  });

  it("breaks a storm over what it hits, however far away she is", () => {
    const { sky } = placeClip("storm", { x: 100, y: 800 }, target, table);
    expect(sky).toMatchObject({ ...middle, rotation: 0 });
  });

  it("does not turn what comes from the sky", () => {
    expect(placeClip("thor", { x: 460, y: 700 }, target, table).power.rotation).toBe(0);
  });

  it("keeps near the size it has for a card over a villain who fills a side", () => {
    const side = { x: 900, y: 0, width: 600, height: 900 };
    const from = { x: 100, y: 800 };
    const { power } = placeClip("iron-man", from, side, table);
    expect(power.scale * SHEET.frameHeight).toBeLessThan(1250);
    expect(placeMarks("iron-man", from, side, table).scale * SHEET.frameHeight).toBeLessThan(1040);
  });
});
