import type { InstanceId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import type { CharacterPanel } from "../../view/board-model.js";
import { drawCharacter, drawDefeatFlash, drawStatusClearFlash, stampFade } from "./character-panel.js";
import type { BoardDrawContext } from "./context.js";
import { ComicBar } from "./loose/comic-bar.js";
import { drawPlateSlots } from "./loose/tiles/tile-parts.js";
import { counterKey, isGlow, isStamp, pictureOf, plateOf, tagPlate } from "./loose/card-parts.js";
import { minionItem } from "./loose/group-items.js";
import { drawCounterBadges } from "./loose/play-area.js";
import { drawTilePicture, paintWholeScheme } from "./loose/scheme-tile.js";
import { paintCardFace } from "./loose/stacks.js";
import { drawPictureTile } from "./loose/tiles/picture-tile.js";
import { drawAttachedCard, drawFormCards } from "./zones.js";

/** A scene object: every call answers the object itself, and it sits in the scene's list like any other. */
const made = vi.hoisted(() => (list: unknown[], type: string) => {
  const self: Record<string, unknown> = { type, scene: {}, visible: true, x: 0, y: 0, width: 10, height: 10, text: "" };
  const chain: unknown = new Proxy(self, {
    get: (target, key) =>
      key in target ? target[key as string] : key === "then" || typeof key === "symbol" ? undefined : () => chain,
  });
  list.push(chain);
  return chain;
});

const drawArt = vi.hoisted(() => vi.fn((..._args: unknown[]) => null));

vi.mock("phaser", () => {
  class Nothing {}
  const anything: unknown = new Proxy(function () {}, {
    get: (_target, key) => (key === "prototype" ? {} : key === Symbol.toPrimitive ? () => 0 : anything),
    construct: () => new Nothing(),
  });
  return { default: anything };
});
vi.mock("../../ui/theme.js", () => ({ textStyle: () => ({}), cssOf: () => "", skin: () => ({}) }));
vi.mock("../../ui/widgets.js", () => ({
  fitText: () => undefined,
  fitTight: () => undefined,
  fitWrapped: () => undefined,
  hatchRect: () => undefined,
  label: (scene: { add: { text: (...args: unknown[]) => unknown } }, ...args: unknown[]) => scene.add.text(...args),
  paintPanel: () => undefined,
  paintThreatMeter: () => undefined,
  McButton: class {},
  McHpPlate: class {},
}));
vi.mock("../../art/card-art.js", () => ({ drawArt, cardArt: () => ({}), artKeyFor: () => "" }));
vi.mock("../../ui/rex.js", () => ({ setMask: () => undefined, rexUI: {} }));
vi.mock("../../session.js", () => ({ appSession: () => ({ store: { state: { game: null } } }) }));

/** The table, with only what the painters read of it; everything else answers nothing. */
function table() {
  const list: unknown[] = [];
  const add = new Proxy({}, { get: (_t, key) => () => made(list, key === "zone" ? "Zone" : String(key)) });
  const scene = {
    add,
    children: { list, bringToTop: () => undefined },
    time: { now: 0 },
    scale: { gameSize: { width: 800, height: 600 } },
    tweens: { add: () => ({}), killTweensOf: () => undefined, addCounter: () => ({}) },
    events: { once: () => undefined, on: () => undefined, off: () => undefined },
  };
  const quiet = new Proxy({}, { get: (_t, key) => () => (key === "statusGhosts" ? [] : null) });
  const frame = new Proxy({ cardArt: new Map() } as Record<string | symbol, unknown>, {
    get: (target, key) => (key in target ? target[key] : (target[key] = new Map())),
  });
  const ctx = {
    scene,
    frame,
    looseCards: true,
    motion: quiet,
    controller: {
      selection: { kind: "idle" },
      abilityLine: () => null,
      refusedAbilityLines: () => [],
      paymentView: () => null,
      onCharacterTap: () => undefined,
      view: null,
    },
    art: { request: () => undefined },
    formFan: { open: false, t: 0 },
    tableMarks: null,
    zones: { me: null },
    opened: null,
    makeTapTarget: () => undefined,
    playAreaScroll: { row: { drag: undefined } },
  } as unknown as BoardDrawContext;
  return { ctx, list, recorded: (id: string) => ctx.frame.cardArt.get(id as InstanceId) ?? [] };
}

const panel = (id: string) =>
  ({
    instanceId: id,
    name: "Hero",
    subtitle: "",
    cardType: "hero",
    stats: [],
    statuses: [],
    counters: [],
    attachments: [],
    tucked: [],
    traits: [],
    keywords: [],
    effects: [],
    grantedKeywords: [],
    inactiveKeywords: [],
    hp: null,
    art: undefined,
    exhausted: false,
    defeat: null,
    damage: 0,
    threat: 0,
  }) as unknown as CharacterPanel;
const rect = { x: 0, y: 0, width: 160, height: 220 };
const drawn = (list: readonly unknown[]) => list.filter((one) => (one as { type: string }).type !== "Zone");

describe("the painters' record of what is drawn for a card", () => {
  it.each([
    ["a whole card", drawCharacter],
    ["a picture tile, which is also the hero on a phone", drawPictureTile],
  ])("holds every object of %s", (_what, paint) => {
    const { ctx, list, recorded } = table();
    paint(ctx, rect, panel("hero"));
    expect(recorded("hero").length).toBeGreaterThan(0);
    expect(recorded("hero")).toEqual(drawn(list));
  });

  it("holds each form card's own objects", () => {
    const { ctx, recorded } = table();
    const card = (instanceId: string, active: boolean) => ({ instanceId, active, name: instanceId, art: undefined });
    drawFormCards(ctx, { x: 0, y: 0, width: 300, height: 220 }, {
      title: "Forms",
      cards: [card("gamma", true), card("photon", false)],
    } as never);
    expect(recorded("gamma").length).toBeGreaterThan(0);
    expect(recorded("photon").length).toBeGreaterThan(0);
    expect(recorded("gamma").filter((one) => recorded("photon").includes(one))).toEqual([]);
  });
});

describe("what a card is told apart into, to be moved as one", () => {
  const bodies = (list: readonly unknown[]) => list.filter((one) => pictureOf(one as object));
  const attachment = { ...panel("held"), tuckedCount: 0 };

  it.each([
    ["a whole card", (ctx: BoardDrawContext) => drawCharacter(ctx, rect, panel("a"), { shape: "card" })],
    ["a picture tile", (ctx: BoardDrawContext) => drawPictureTile(ctx, rect, panel("a"))],
    ["an attached card", (ctx: BoardDrawContext) => drawAttachedCard(ctx, rect, attachment as never, "host" as never)],
    [
      "a strip",
      (ctx: BoardDrawContext) =>
        paintCardFace(ctx, rect, rect, { id: "a" as InstanceId, art: null, dark: false, usable: false }),
    ],
  ])("has its ground for a body where %s has no picture", (_what, paint) => {
    const { ctx, list } = table();
    paint(ctx);
    expect(bodies(list)).toHaveLength(1);
    expect(pictureOf(bodies(list)[0] as object)!.under).toBeDefined();
  });

  it("has the picture its own painter hands over for a body, on that ground", () => {
    const { ctx, list } = table();
    const card = { id: "a" as InstanceId, art: null, dark: false, usable: false };
    const image = ctx.scene.add.image(0, 0, "art");
    paintCardFace(ctx, rect, rect, card, () => image);
    expect(pictureOf(image)!.parts).toContain(list[1]);
  });

  it("has the edge of a tile without a picture on its body, to change shape with it", () => {
    const { ctx, list } = table();
    Object.assign(ctx.controller, { abilityLine: () => "Use it" });
    drawPictureTile(ctx, rect, panel("a"));
    expect(pictureOf(bodies(list)[0] as object)!.over).toBeDefined();
  });

  it("knows the dark of an exhausted card, over its numbers too but on a strip", () => {
    const exhausted = { ...panel("a"), exhausted: true };
    const paints = {
      whole: (ctx: BoardDrawContext) => drawCharacter(ctx, rect, exhausted, { shape: "card", exhaustTilt: true }),
      tile: (ctx: BoardDrawContext) => void drawPictureTile(ctx, rect, exhausted),
      strip: (ctx: BoardDrawContext) =>
        paintCardFace(ctx, rect, rect, { id: "a" as InstanceId, art: null, dark: true, usable: false }),
    };
    for (const [look, paint] of Object.entries(paints)) {
      const { ctx, list } = table();
      paint(ctx);
      expect(pictureOf(bodies(list)[0] as object)!.dark).toMatchObject({ all: look !== "strip" });
    }
  });

  it("has the edge of a usable scheme and of an attached card on its body", () => {
    const scheme = { instanceId: "s", name: "Plot", attachments: [], counters: [], threat: 0 };
    for (const paint of [
      (ctx: BoardDrawContext) => paintWholeScheme(ctx, rect, scheme as never),
      (ctx: BoardDrawContext) => drawAttachedCard(ctx, rect, attachment as never, "host" as never),
      (ctx: BoardDrawContext) =>
        drawAttachedCard(ctx, rect, { ...attachment, tuckedCount: 1 } as never, "host" as never),
    ]) {
      const { ctx, list } = table();
      Object.assign(ctx.controller, { abilityLine: () => "Use it" });
      paint(ctx);
      expect(pictureOf(bodies(list)[0] as object)!.over).toBeDefined();
    }
  });

  it.each([
    ["art", 300],
    ["auto", 150],
  ] as const)(
    "has a wide scheme tile filled with its picture only where the player asked for the art (%s)",
    (stackFront, width) => {
      const { ctx } = table();
      const textures = { exists: () => true, get: () => ({ getSourceImage: () => ({ width: 70, height: 100 }) }) };
      Object.assign(ctx.scene, { textures });
      Object.assign(ctx, { stackFront, art: { request: () => "scan" } });
      drawArt.mockClear();
      drawTilePicture(ctx, { x: 0, y: 0, width: 300, height: 160 }, { instanceId: "s" } as never);
      expect(drawArt.mock.calls[0]![2]).toMatchObject({ width });
    },
  );

  it("has one plate for a status and for Retaliate, in the words of a strip and of a tile", () => {
    const minion = { ...panel("m"), retaliate: 1, statuses: [{ status: "stunned", count: 1 }] } as CharacterPanel;
    const keys = (paint: (ctx: BoardDrawContext) => void) => {
      const { ctx, list } = table();
      paint(ctx);
      return list.map((one) => plateOf(one as object)?.key);
    };
    const tile = keys((ctx) => void drawPictureTile(ctx, { ...rect, width: 200 }, minion));
    const strip = keys((ctx) => minionItem(ctx, minion).strip(ctx, rect, { ...rect, width: 60 }));
    for (const key of ["stunned", "retaliate"]) {
      expect(tile).toContain(key);
      expect(strip).toContain(key);
    }
  });

  it("says with a gold edge, not with words, that a small whole card in front of a stack can be used", () => {
    const words = (height: number) => {
      const { ctx, list } = table();
      const { add } = ctx.scene;
      const said: string[] = [];
      const text = (...args: Parameters<typeof add.text>) => (said.push(String(args[2])), add.text(...args));
      const noting = new Proxy(add, { get: (made, key) => (key === "text" ? text : Reflect.get(made, key)) });
      Object.assign(ctx.scene, { add: noting });
      Object.assign(ctx, { stackFront: "card" });
      Object.assign(ctx.controller, { abilityLine: () => "Use it" });
      drawCharacter(ctx, { ...rect, width: height * 0.7, height }, panel("a"), { shape: "card" });
      const edged = pictureOf(bodies(list)[0] as object)!.over !== undefined;
      const signed = list.some((made) => plateOf(made as object)?.key.includes("▶"));
      return { edged, signed, worded: said.some((each) => /use it/i.test(each)) };
    };
    const [small, large] = [words(58), words(160)];
    expect(small).toEqual({ edged: true, signed: true, worded: false });
    expect(large).toEqual({ edged: false, signed: false, worded: true });
  });

  it("has one plate for a status or Retaliate on a whole card and on a strip", () => {
    const { ctx, list } = table();
    const marked = { ...panel("a"), statuses: [{ status: "stunned", count: 1 }], retaliate: 1 };
    drawCharacter(ctx, rect, marked as never, { shape: "card" });
    const keys = list.map((one) => plateOf(one as object)?.key);
    expect(keys).toContain("stunned");
    expect(keys).toContain("retaliate");
  });

  it("keeps the boxes of a plate of places on that plate", () => {
    const { ctx, list } = table();
    const at = { x: 0, y: 0, width: 60, height: 15 };
    drawPlateSlots(ctx.scene, at, { filled: 1, of: 3 });
    expect(new Set(list.map((one) => plateOf(one as object)?.key)).size).toBe(1);
  });

  it("has the reading beside a bar for a plate where it stands, apart from the bar", () => {
    const { ctx, list } = table();
    const [bar, words] = [
      { ...rect, height: 18 },
      { ...rect, x: rect.x + rect.width, width: 30, height: 18 },
    ];
    new ComicBar(ctx.scene, bar, { fill: 0, alpha: 1, edge: { color: 0, width: 1 } }, words);
    const places = list.map((one) => plateOf(one as object)?.at);
    expect(places[0]).toBe(bar);
    expect(places.slice(1).every((place) => place === words)).toBe(true);
  });

  it("has the red stripe of a count that loses the game for a plate, to narrow with the card", () => {
    const { ctx, list } = table();
    drawPictureTile(ctx, rect, panel("a"), { losing: true });
    expect(list.map((one) => plateOf(one as object)?.key)).toContain("losing");
  });

  it("has a plate of its own for each counter", () => {
    const { ctx, list } = table();
    drawCounterBadges(ctx, rect, {
      ...panel("a"),
      counters: [
        { name: "charge", count: 3 },
        { name: "web", count: 1 },
      ],
    } as never);
    const keys = new Set(list.map((one) => plateOf(one as object)?.key));
    expect([...keys]).toEqual([counterKey("charge"), counterKey("web")]);
  });

  it("knows its flashes, which fade by themselves", () => {
    const { ctx, list } = table();
    drawDefeatFlash(ctx.scene, rect, { progress: 0, remainingMs: 100 } as never);
    drawStatusClearFlash(ctx.scene, rect, { status: "tough", progress: 0, remainingMs: 100 } as never);
    expect(list).toHaveLength(2);
    expect(list.every((one) => isGlow(one as object))).toBe(true);
  });

  it.each(["in", "out"] as const)("moves a plate stamped %s by a box its tween does not touch", (kind) => {
    const { ctx, list } = table();
    const tweened: unknown[] = [];
    ctx.scene.tweens.add = ((tween: { targets: unknown }) => void tweened.push(tween.targets)) as never;
    const plate = ctx.scene.add.graphics();
    tagPlate([plate], "tough", rect);
    stampFade(ctx.scene, 0, rect, { progress: 0, remainingMs: 100 } as never, kind);
    const box = list.find((one) => isStamp(one as object)) as object;
    expect(plateOf(box)).toMatchObject({ key: "tough" });
    expect(tweened).toHaveLength(1);
    expect(tweened).not.toContain(box);
  });
});
