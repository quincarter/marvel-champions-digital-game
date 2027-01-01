import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CARDS_BY_ID } from "../content/pool.js";
import { POWER_ART } from "../art/power-art.js";
import {
  CHARACTERS,
  clipsOf,
  clipTime,
  dashLeft,
  FRAME_TIMES,
  MARKS_SHARE,
  framesAt,
  placeClip,
  POWER_AFTER_MS,
  POWER_LEAD_MS,
  powerClip,
  SHEET,
  type PowerSource,
} from "./power-clips.js";

const source = (more: Partial<PowerSource>): PowerSource => ({
  role: "hero",
  cardId: "06001a",
  identityId: "06001a",
  signature: true,
  ...more,
});

describe("the clip of a power", () => {
  it("names only real identities, allies of the same name, and cards of their own", () => {
    for (const { identity, allies = [], cards = {} } of CHARACTERS) {
      const hero = CARDS_BY_ID.get(identity as never);
      expect(hero?.type, identity).toMatch(/identity/);
      for (const id of allies) {
        const ally = CARDS_BY_ID.get(id as never);
        expect(ally?.type, id).toBe("ally");
        expect(JSON.stringify(hero), id).toContain(`"${ally?.name}"`);
      }
      for (const id of Object.keys(cards))
        expect(CARDS_BY_ID.get(id as never), id).toMatchObject({ aspect: `hero:${identity}` });
    }
  });

  it("has its sheet wherever the art is installed", () => {
    if (POWER_ART.size === 0) return;
    for (const clip of clipsOf(CHARACTERS.map(({ identity }) => identity)))
      expect(POWER_ART.has(clip), clip).toBe(true);
    // What the others leave on the card and the table is a sheet of its own.
    const bare = [...POWER_ART.keys()].filter((name) => !name.endsWith("-marks") && !POWER_ART.has(`${name}-marks`));
    expect([...bare].sort()).toEqual(["drs", "groot", "hawkeye", "magneto", "msm", "spider-man-kick", "venom"]);
  });

  it("is cut up the way its sheet was made", () => {
    const folder = fileURLToPath(new URL("../../../../art/powers/", import.meta.url));
    if (!existsSync(folder)) return;
    const rows = Math.ceil(FRAME_TIMES.length / SHEET.columns);
    for (const name of readdirSync(folder).filter((each) => each.endsWith(".webp"))) {
      const share = name.endsWith("-marks.webp") ? MARKS_SHARE : 1;
      const file = readFileSync(folder + name);
      // A WebP with transparency keeps its size less one, in three bytes each, in its first chunk.
      expect([file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1], name).toEqual([
        SHEET.columns * SHEET.frameWidth * share,
        rows * SHEET.frameHeight * share,
      ]);
    }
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

  it("is an ally's own, never the hero's", () => {
    expect(powerClip(source({ role: "ally", cardId: "01066" }))).toBe("hawkeye");
    expect(powerClip(source({ role: "ally", cardId: "01002" }))).toBeNull();
  });

  it("is none for a hero it does not know, such as one from a mod", () => {
    expect(powerClip(source({ cardId: "mod:hero", identityId: "mod:hero" }))).toBeNull();
    expect(clipsOf(["mod:hero"])).toEqual([]);
  });

  it("moves with every draw of the screen, however often that is, and ends on time", () => {
    for (const hz of [18, 60, 120, 180]) {
      const shown: number[] = [];
      for (let t = -POWER_LEAD_MS; t <= POWER_AFTER_MS; t += 1000 / hz) {
        const { frame, next, mix } = framesAt(t)!;
        expect(next - frame).toBeLessThanOrEqual(1);
        shown.push(frame + mix * (next - frame));
      }
      const moving = shown.filter((at) => at < FRAME_TIMES.length - 1);
      expect(
        moving.every((at, i) => i === 0 || at > moving[i - 1]!),
        `${hz} Hz`,
      ).toBe(true);
    }
    expect(framesAt(-POWER_LEAD_MS - 1)).toBeNull();
    expect(framesAt(POWER_AFTER_MS + 1)).toBeNull();
  });

  it("fits a sheet no side of which passes 4096, the most some phones can draw", () => {
    expect(Math.ceil(FRAME_TIMES.length / SHEET.columns) * SHEET.frameHeight).toBeLessThanOrEqual(4096);
  });
});

describe("where a clip lies", () => {
  const target = { x: 400, y: 100, width: 120, height: 174 };
  const middle = { x: 460, y: 187 };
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
    const placed = placeClip("iron-man", from, target, 900);
    expect(placed.power).toMatchObject(middle);
    expect(figure(placed).x).toBeCloseTo(from.x, 0);
    expect(figure(placed).y).toBeCloseTo(from.y, 0);
  });

  it.each([
    ["a minion across the table", "iron-man", { x: 130, y: 700 }, { x: 800, y: 100, width: 90, height: 130 }],
    [
      "a villain's side on an ultrawide table",
      "iron-man",
      { x: 200, y: 700 },
      { x: 2960, y: 0, width: 480, height: 1440 },
    ],
    ["what comes down from above", "thor", { x: 460, y: 700 }, target],
  ])("dashes out of the card at its start, to strike in time: %s", (_, clip, from, far) => {
    const placed = placeClip(clip, from, far, 900);
    // Thor is there with his hammer raised.
    const stands = clip === "thor" ? figure(placed, 207, 185) : figure(placed);
    const at = (t: number) => ({
      x: stands.x + placed.dash.x * dashLeft(clip, t),
      y: stands.y + placed.dash.y * dashLeft(clip, t),
    });
    expect(at(-POWER_LEAD_MS).x).toBeCloseTo(from.x, 0);
    expect(at(-POWER_LEAD_MS).y).toBeCloseTo(from.y, 0);
    expect(at(-40)).toEqual(stands);
  });

  it("runs its lead-in faster when there is less time for it, so a dropped hero's figure still sets out from the card", () => {
    const dropped = { start: 100, hit: 431 };
    expect([100, 431, 531].map((now) => clipTime(dropped, now))).toEqual([-POWER_LEAD_MS, 0, 100]);
    expect(clipTime({ start: 260, hit: 820 }, 540)).toBe(-280);
  });

  it("leaves its marks upright on the target", () => {
    expect(placeClip("iron-man", { x: 790, y: 320 }, target, 900).marks).toMatchObject({
      ...middle,
      rotation: 0,
      scale: 2,
    });
  });

  it("does not turn what comes from the sky", () => {
    expect(placeClip("thor", { x: 460, y: 700 }, target, 900).power.rotation).toBe(0);
  });

  it("keeps near the size it has for a card over a villain who fills a side", () => {
    const side = { x: 900, y: 0, width: 600, height: 900 };
    const { power, marks } = placeClip("iron-man", { x: 100, y: 800 }, side, 900);
    expect(power.scale * SHEET.frameHeight).toBeLessThan(1250);
    expect(marks.scale * MARKS_SHARE * SHEET.frameHeight).toBeLessThan(1040);
  });
});
