import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CARDS_BY_ID } from "../content/pool.js";
import { POWER_ART } from "../art/power-art.js";
import {
  CHARACTERS,
  CLIPS,
  clipsOf,
  clipTime,
  dashLeft,
  FRAME_TIMES,
  MARKS_SHARE,
  framesAt,
  placeClip,
  placeMarks,
  POWER_AFTER_MS,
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
    const sheets = Object.keys(CLIPS).flatMap((clip) => sheetsOf(clip as PowerClip).map(({ name }) => name));
    expect([...POWER_ART.keys()].sort()).toEqual(sheets.sort());
    // And someone to use it.
    expect([...clipsOf(CHARACTERS.map(({ identity }) => identity))].sort()).toEqual(Object.keys(CLIPS).sort());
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

  it("falls back to the hero's usual one, and asks for a single card's own last", () => {
    expect([usualClip("spider-man-kick"), usualClip("thor")]).toEqual(["spider-man", "thor"]);
    expect(clipsOf(["01001a", "06001a"])).toEqual(["spider-man", "thor", "spider-man-kick"]);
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

  describe.each([
    ["a phone, the villain above", { x: 195, y: 620 }, { x: 250, y: 60, width: 120, height: 160 }, 844, 390],
    ["a minion across the table", { x: 130, y: 700 }, { x: 800, y: 100, width: 90, height: 130 }, 900, 1440],
    ["a villain's side, ultrawide", { x: 200, y: 700 }, { x: 2960, y: 0, width: 480, height: 1440 }, 1440, 3440],
    ["a villain to the left", { x: 1200, y: 700 }, { x: 200, y: 60, width: 180, height: 250 }, 900, 1440],
  ])("on %s", (_, from, far, height, width) => {
    it.each(Object.keys(CLIPS) as PowerClip[])(
      "%s comes out of its card, and stands on the screen to strike",
      (clip) => {
        const placed = placeClip(clip, from, far, height);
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

  it("runs its lead-in faster when there is less time for it, so a dropped hero's figure still sets out from the card", () => {
    const dropped = { start: 100, hit: 431 };
    expect([100, 431, 531].map((now) => clipTime(dropped, now))).toEqual([-POWER_LEAD_MS, 0, 100]);
    expect(clipTime({ start: 260, hit: 820 }, 540)).toBe(-280);
  });

  it("leaves its marks upright on the target", () => {
    expect(placeMarks({ x: 790, y: 320 }, target, 900)).toEqual({ ...middle, rotation: 0, scale: 1, flip: true });
  });

  it("breaks a storm over what it hits, however far away she is", () => {
    const { sky } = placeClip("storm", { x: 100, y: 800 }, target, 900);
    expect(sky).toMatchObject({ ...middle, rotation: 0 });
  });

  it("does not turn what comes from the sky", () => {
    expect(placeClip("thor", { x: 460, y: 700 }, target, 900).power.rotation).toBe(0);
  });

  it("keeps near the size it has for a card over a villain who fills a side", () => {
    const side = { x: 900, y: 0, width: 600, height: 900 };
    const from = { x: 100, y: 800 };
    const { power } = placeClip("iron-man", from, side, 900);
    expect(power.scale * SHEET.frameHeight).toBeLessThan(1250);
    expect(placeMarks(from, side, 900).scale * SHEET.frameHeight).toBeLessThan(1040);
  });
});
