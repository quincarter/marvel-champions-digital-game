import { describe, expect, it } from "vitest";
import { CARDS_BY_ID } from "../content/pool.js";
import { POWER_ART } from "../art/power-art.js";
import {
  CHARACTERS,
  clipsOf,
  frameAt,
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
  });

  it("is the hero's for their attack and events, or a card's own", () => {
    expect(powerClip(source({}), "damage")).toBe("thor");
    expect(powerClip(source({ role: "event", cardId: "01088", signature: false }), "damage")).toBe("thor");
    expect(powerClip(source({ role: "event", cardId: "01005", identityId: "01001a" }), "damage")).toBe(
      "spider-man-kick",
    );
    expect(powerClip(source({}), "threat")).toBeNull();
  });

  it("is the hero's for an upgrade of theirs, not for one anyone can have", () => {
    expect(powerClip(source({ role: "upgrade", cardId: "06009" }), "damage")).toBe("thor");
    expect(powerClip(source({ role: "upgrade", cardId: "01090", signature: false }), "damage")).toBeNull();
  });

  it("is an ally's own, never the hero's", () => {
    expect(powerClip(source({ role: "ally", cardId: "01066" }), "damage")).toBe("hawkeye");
    expect(powerClip(source({ role: "ally", cardId: "01002" }), "damage")).toBeNull();
  });

  it("is none for a hero it does not know, such as one from a mod", () => {
    expect(powerClip(source({ cardId: "mod:hero", identityId: "mod:hero" }), "damage")).toBeNull();
    expect(clipsOf(["mod:hero"])).toEqual([]);
  });

  it("follows the clock, so a slow table skips frames and ends on time", () => {
    expect(frameAt(-POWER_LEAD_MS)).toBe(0);
    expect(frameAt(0)).toBe(Math.floor((POWER_LEAD_MS * SHEET.fps) / 1000));
    expect(frameAt(-POWER_LEAD_MS - 1)).toBeNull();
    expect(frameAt(POWER_AFTER_MS + 1)).toBeNull();
  });
});

describe("where a clip lies", () => {
  const target = { x: 400, y: 100, width: 120, height: 174 };
  const middle = { x: 460, y: 187 };
  /** Where the figure stands on the table: 120, 250 in the frame, whose hit point is 456.6, 130.8. */
  const figure = ({ power }: ReturnType<typeof placeClip>): { x: number; y: number } => {
    const dx = (120 - 456.6) * power.scale * (power.flip ? -1 : 1);
    const dy = (250 - 130.8) * power.scale;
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

  it("does not grow past the table over a villain who fills a side", () => {
    const side = { x: 900, y: 0, width: 600, height: 900 };
    expect(placeClip("iron-man", { x: 100, y: 800 }, side, 900).power.scale * SHEET.frameHeight).toBeLessThan(1040);
  });
});
