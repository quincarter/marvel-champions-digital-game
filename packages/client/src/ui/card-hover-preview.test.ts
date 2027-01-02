// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** What the mocked session and card model answer with; the in-play tests set them. */
const table = vi.hoisted(() => ({
  scale: "2.5x",
  instance: null as null | Record<string, unknown>,
  icons: [] as { glyph: string; label: string }[],
  note: null as string | null,
  /** The one player who may look at the card, when only one may, and the seats whose own cards this device sees. */
  looker: null as string | null,
  seen: [] as string[],
}));

// The popover is driven without Phaser's runtime: a scene of plain emitters, and stubs for what paints.
vi.mock("phaser", () => ({
  default: {
    Scene: class {},
    Input: { Events: { POINTER_MOVE: "pointermove", POINTER_DOWN: "pointerdown", GAME_OUT: "gameout" } },
    Scenes: { Events: { UPDATE: "update", RENDER: "render", SHUTDOWN: "shutdown" } },
  },
}));
vi.mock("../art/card-art.js", () => ({
  artKeyFor: () => null,
  cardArt: () => ({
    onArrived: () => () => undefined,
    request: () => null,
    requestFull: () => undefined,
    fullOnTheWay: () => null,
    aspectOf: () => null,
  }),
  drawArt: () => null,
}));
vi.mock("./generated-card-face.js", () => ({ drawGeneratedFace: () => [], faceModelOf: () => ({}) }));
vi.mock("./widgets.js", () => ({ McHpPlate: class {}, fieldsOf: () => [], paintThreatMeter: vi.fn() }));
vi.mock("../session.js", () => ({
  appSession: () => ({
    store: { state: { game: null, perspectiveId: "p1" } },
    settings: { cardHoverScale: table.scale, reducedMotion: false },
  }),
}));
vi.mock("../dom/dom-region.js", () => ({ resyncLiveRegions: vi.fn() }));
vi.mock("../view/table-game.js", () => ({ tableGame: () => ({}) }));
vi.mock("../content/game-deps.js", async (original) => ({ ...(await original<object>()), gameDeps: () => ({}) }));
vi.mock("@mc/engine", async (original) => ({
  ...(await original<object>()),
  cardOf: () => undefined,
  getInstance: () => table.instance,
}));
vi.mock("../view/inspect-model.js", () => ({
  cardInspectModel: () => ({ art: null }),
  inspectModel: (
    _game: unknown,
    _id: unknown,
    _legal: unknown,
    _acting: unknown,
    _deps: unknown,
    { seesAs = () => false }: { seesAs?: (seat: string) => boolean } = {},
  ) => ({
    hidden: table.looker !== null && !seesAs(table.looker),
    art: null,
    icons: table.icons,
    balancedNote: table.note,
    name: "Minion",
  }),
}));
vi.mock("../scenes/hand-privacy-here.js", () => ({ handVisibleHere: (seat: string) => table.seen.includes(seat) }));

import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { HoverPreview } from "./card-hover-preview.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { dealtCaption, dealtReasonWords } from "../view/dealt-pile.js";
import { boardLayout } from "../table-layouts/board-layout.js";
import { villainDockRects } from "../view/villain-dock.js";
import { chromeCovers } from "./chrome-cover.js";
import { hoverArea, rectContains } from "../view/card-hover.js";
import type { Rect } from "../view/layout.js";
import { fingerReaches } from "../view/peek-slide.js";

type Listener = { readonly fn: (...args: unknown[]) => void; readonly context: unknown };

/** The part of Phaser's emitter the popover uses. */
class Emitter {
  readonly #on = new Map<string, Listener[]>();
  on(event: string, fn: Listener["fn"], context?: unknown): this {
    this.#on.set(event, [...(this.#on.get(event) ?? []), { fn, context }]);
    return this;
  }
  once(event: string, fn: Listener["fn"], context?: unknown): this {
    return this.on(event, fn, context);
  }
  off(event: string, fn: Listener["fn"], context?: unknown): this {
    this.#on.set(
      event,
      (this.#on.get(event) ?? []).filter((entry) => entry.fn !== fn || entry.context !== context),
    );
    return this;
  }
  emit(event: string, ...args: unknown[]): void {
    for (const { fn, context } of this.#on.get(event) ?? []) fn.call(context, ...args);
  }
}

function fakeScene() {
  const object = () => {
    const self = {
      x: 0,
      y: 0,
      alpha: 1,
      setDepth: () => self,
      setAlpha: () => self,
      setPosition: (x: number, y: number) => Object.assign(self, { x, y }),
      fillStyle: () => self,
      fillRect: () => self,
      fillRoundedRect: () => self,
      add: () => self,
      destroy: () => undefined,
    };
    return self;
  };
  const events = new Emitter();
  const scene = {
    input: new Emitter(),
    events,
    textures: { exists: () => false },
    tweens: { add: vi.fn() },
    add: { container: object, graphics: object },
  };
  return {
    scene: scene as unknown as Phaser.Scene,
    shutdown: () => events.emit("shutdown"),
    update: () => events.emit("update"),
  };
}

const shown = (scene: Phaser.Scene): HoverPreview => {
  const hover = new HoverPreview(scene, { area: () => null });
  hover.pin(() => ({
    id: "01092" as InstanceId,
    rect: { x: 120, y: 355, width: 96, height: 134 },
    area: { x: 0, y: 0, width: 360, height: 788 },
    plain: {},
  }));
  return hover;
};

describe("the card popover over the chrome buttons (#1487)", () => {
  it("covers them where it is drawn, from the start of its fade, until it is put away", () => {
    const { scene } = fakeScene();
    const hover = shown(scene);
    expect(hover.shownRect, "still fading in").toBeNull();
    expect(chromeCovers()).toHaveLength(1);
    expect(chromeCovers()[0]!.height).toBeGreaterThan(134);
    hover.unpin();
    expect(chromeCovers()).toEqual([]);
    hover.destroy();
  });

  it("gives the buttons back when its scene shuts down under it, whoever made it", () => {
    const { scene, shutdown } = fakeScene();
    shown(scene);
    expect(chromeCovers()).toHaveLength(1);
    shutdown();
    expect(chromeCovers()).toEqual([]);
  });
});

describe("the card popover and a sheet docked over its scene (#1687)", () => {
  it("is built again clear of a banner that moves while it is up", () => {
    const { scene, update } = fakeScene();
    const top = { x: 0, y: 48, width: 360, height: 56 };
    let banner = { x: 0, y: 724, width: 360, height: 56 };
    const hover = new HoverPreview(scene, { area: () => null, covers: () => [null, banner] });
    hover.pin(() => ({
      id: "01092" as InstanceId,
      rect: { x: 120, y: 90, width: 96, height: 134 },
      area: { x: 0, y: 0, width: 360, height: 788 },
      plain: {},
    }));
    const drawn = () => chromeCovers()[0]!;
    expect(drawn().y, "beside the banner at the foot, it may use the top").toBeLessThan(top.y + top.height);
    banner = top;
    update();
    expect(drawn().y).toBeGreaterThanOrEqual(top.y + top.height);
    hover.destroy();
  });
});

/** A game object that paints nothing: any method it is asked for hands itself back. */
function painted(): Record<string, unknown> {
  const state: Record<string, unknown> = { x: 0, y: 0, alpha: 1 };
  const self: Record<string, unknown> = new Proxy(state, {
    get: (target, key: string) =>
      key in target
        ? target[key]
        : key === "setPosition"
          ? (x: number, y: number) => (Object.assign(target, { x, y }), self)
          : () => self,
  });
  return self;
}

/** Text that wraps like the real thing: 9px a letter, 22px a line, taller as its wrap width narrows. */
function fakeText(value: string): Record<string, unknown> {
  const text = painted();
  let wrap = Number.POSITIVE_INFINITY;
  Object.defineProperty(text, "height", { get: () => Math.ceil((value.length * 9) / Math.max(1, wrap)) * 22 });
  text["setWordWrapWidth"] = (width: number) => ((wrap = width), text);
  text["destroy"] = () => (text["destroyed"] = true);
  return text;
}

/** A scene a mouse can rest on: `over` says which picture is under the pointer. */
function tableScene(width: number, height: number, over: (x: number, y: number) => Rect | undefined) {
  const events = new Emitter();
  const input = Object.assign(new Emitter(), {
    hitTestPointer: ({ x, y }: { x: number; y: number }) => {
      const rect = over(x, y);
      return rect ? [{ getBounds: () => rect }] : [];
    },
    sortGameObjects: () => undefined,
  });
  let due: (() => void)[] = [];
  const scene = {
    input,
    events,
    scale: { gameSize: { width, height } },
    textures: { exists: () => false },
    tweens: { add: (tween: { onComplete: () => void }) => tween.onComplete() },
    time: { now: 0, delayedCall: (_ms: number, fn: () => void) => (due.push(fn), { remove: () => undefined }) },
    add: { container: painted, graphics: painted, text: (_x: number, _y: number, value: string) => fakeText(value) },
  };
  const move = (x: number, y: number): void => input.emit("pointermove", { x, y, isDown: false });
  /** The hover delay runs out. */
  const wait = (): void => {
    while (due.length > 0) due.splice(0).forEach((fn) => fn());
  };
  return {
    scene: scene as unknown as Phaser.Scene,
    /** One frame of the game: its scenes updated, then rendered. */
    frame: () => {
      events.emit("update");
      events.emit("render");
    },
    move,
    /** The mouse comes to `x, y`, and rests there through the hover delay. */
    rest: (x: number, y: number) => {
      move(x, y);
      wait();
    },
    wait,
  };
}

const within = (rect: Rect, area: Rect): void => {
  expect(rect.x).toBeGreaterThanOrEqual(area.x);
  expect(rect.y).toBeGreaterThanOrEqual(area.y);
  expect(rect.x + rect.width).toBeLessThanOrEqual(area.x + area.width);
  expect(rect.y + rect.height).toBeLessThanOrEqual(area.y + area.height);
};
const at = (rects: readonly Rect[]) => (x: number, y: number) => rects.find((rect) => rectContains(rect, x, y));
const id = "01092" as InstanceId;

describe("the card popover in a small window", () => {
  beforeEach(() => {
    table.scale = "2.5x";
    table.instance = { exhausted: true, damage: 3, threat: 0, statuses: { stunned: 1 } };
    table.icons = [];
    table.note = null;
  });

  it("keeps its card worth reading under long icon lines, and stays on screen", () => {
    const screen = { x: 0, y: 0, width: 960, height: 540 };
    const card = { x: 400, y: 200, width: 90, height: 126 };
    table.icons = ["boost", "star", "crisis"].map((name) => ({ glyph: "*", label: `${name} `.repeat(30) }));
    const { scene, rest } = tableScene(960, 540, at([card]));
    const hover = new HoverPreview(scene, { area: () => screen, hits: () => [{ id, rect: card }] });
    rest(445, 260);
    within(hover.shownRect!, screen);
    expect(hover.shownRect!.width).toBeGreaterThan(150);
  });

  it("drops its words too in a short room, rather than running out of it", () => {
    const room = { x: 0, y: 854, width: 820, height: 230 };
    const card = { x: 300, y: 900, width: 90, height: 126 };
    table.note = "A house rule changes how this card plays. ".repeat(4);
    const { scene, rest } = tableScene(820, 1180, at([card]));
    const hover = new HoverPreview(scene, { area: () => room, hits: () => [{ id, rect: card }] });
    rest(345, 960);
    within(hover.shownRect!, room);
  });

  it("stays up through a redraw, though Phaser finds the backdrop until the new pictures are rendered", () => {
    const screen = { x: 0, y: 0, width: 960, height: 540 };
    const card = { x: 400, y: 200, width: 90, height: 126 };
    let top = card;
    const { scene, rest, frame } = tableScene(960, 540, () => top);
    const hover = new HoverPreview(scene, { area: () => screen, hits: () => [{ id, rect: card }] });
    rest(445, 260);
    top = screen;
    hover.onDraw();
    expect(hover.shownKey).toBe(id);
    frame();
    expect(hover.shownKey).toBe(id);
    top = card;
    frame();
    expect(hover.shownKey).toBe(id);
    // Something drawn over the card that is still there once it is rendered takes the popover down.
    hover.onDraw();
    top = screen;
    frame();
    frame();
    expect(hover.shownKey).toBeNull();
    hover.destroy();
  });

  it("opens for a mouse that moves onto a card just drawn, and not for one at rest", () => {
    const screen = { x: 0, y: 0, width: 960, height: 540 };
    const card = { x: 400, y: 200, width: 90, height: 126 };
    let hits: { id: InstanceId; rect: Rect }[] = [];
    let top = screen;
    const { scene, rest, frame, wait } = tableScene(960, 540, () => top);
    const hover = new HoverPreview(scene, { area: () => screen, hits: () => hits });
    rest(445, 260);
    hits = [{ id, rect: card }];
    hover.onDraw();
    frame();
    top = card;
    frame();
    wait();
    expect(hover.shownKey).toBeNull();
    top = screen;
    hover.onDraw();
    rest(446, 260);
    frame();
    top = card;
    frame();
    wait();
    expect(hover.shownKey).toBe(id);
    hover.destroy();
  });

  it("opens a card one player may look at where the device sees that player's cards, whoever must act (29008)", () => {
    const screen = { x: 0, y: 0, width: 960, height: 540 };
    const deck = { x: 400, y: 200, width: 90, height: 126 };
    const shownFor = (looker: string, seen: string[]): string | null => {
      Object.assign(table, { looker, seen });
      const { scene, rest } = tableScene(960, 540, at([deck]));
      const hover = new HoverPreview(scene, { area: () => screen, hits: () => [{ id, rect: deck }] });
      rest(445, 260);
      const shown = hover.shownKey;
      hover.destroy();
      Object.assign(table, { looker: null, seen: [] });
      return shown;
    };
    // The seat that must act is p1 throughout.
    expect(shownFor("p2", ["p2"])).toBe(id);
    expect(shownFor("p1", ["p2"])).toBeNull();
  });

  it("opens nothing for the card that takes a clicked card's place", () => {
    const screen = { x: 0, y: 0, width: 960, height: 540 };
    const card = { x: 400, y: 200, width: 90, height: 126 };
    let hits = [{ id, rect: card }];
    const { scene, rest, frame, wait } = tableScene(960, 540, at([card]));
    const hover = new HoverPreview(scene, { area: () => screen, hits: () => hits });
    rest(445, 260);
    scene.input.emit("pointerdown", { x: 445, y: 260, isDown: true });
    hits = [{ id: "next" as InstanceId, rect: card }];
    hover.onDraw();
    frame();
    frame();
    wait();
    expect(hover.shownKey).toBeNull();
    hover.destroy();
  });

  it("closes for another card drawn in its place, which waits for the mouse to move", () => {
    const screen = { x: 0, y: 0, width: 960, height: 540 };
    const card = { x: 400, y: 200, width: 90, height: 126 };
    const next = "next" as InstanceId;
    let hits = [{ id, rect: card }];
    const { scene, rest, frame, wait } = tableScene(960, 540, at([card]));
    const hover = new HoverPreview(scene, { area: () => screen, hits: () => hits });
    rest(445, 260);
    hits = [{ id: next, rect: card }];
    hover.onDraw();
    frame();
    frame();
    wait();
    expect(hover.shownKey).toBeNull();
    rest(446, 260);
    expect(hover.shownKey).toBe(next);
    hover.destroy();
  });

  it("stays closed once the mouse has left, whatever is drawn after", () => {
    const screen = { x: 0, y: 0, width: 960, height: 540 };
    const card = { x: 400, y: 200, width: 90, height: 126 };
    const { scene, rest, frame, wait } = tableScene(960, 540, at([card]));
    const hover = new HoverPreview(scene, { area: () => screen, hits: () => [{ id, rect: card }] });
    rest(445, 260);
    scene.input.emit("gameout");
    hover.onDraw();
    frame();
    frame();
    wait();
    expect(hover.shownKey).toBeNull();
    hover.destroy();
  });

  it("gives another card its whole delay after a redraw, and one scrolled under the mouse its popover", () => {
    const screen = { x: 0, y: 0, width: 960, height: 540 };
    const [card, next] = [
      { x: 400, y: 200, width: 90, height: 126 },
      { x: 500, y: 200, width: 90, height: 126 },
    ];
    const other = "other" as InstanceId;
    let hits = [
      { id, rect: card! },
      { id: other, rect: next! },
    ];
    const { scene, rest, frame, wait, move } = tableScene(960, 540, at([card!, next!]));
    const hover = new HoverPreview(scene, { area: () => screen, hits: () => hits });
    rest(445, 260);
    hover.onDraw();
    move(545, 260);
    frame();
    frame();
    expect(hover.shownKey).toBeNull();
    wait();
    expect(hover.shownKey).toBe(other);
    scene.input.emit("wheel");
    hits = [{ id, rect: next! }];
    hover.onScroll();
    wait();
    expect(hover.shownKey).toBe(id);
    hover.destroy();
  });

  it("is sized again for another picture of the same card", () => {
    const screen = { x: 0, y: 0, width: 560, height: 540 };
    const [roomy, tight] = [
      { x: 10, y: 200, width: 90, height: 126 },
      { x: 235, y: 200, width: 90, height: 126 },
    ];
    const { scene, rest } = tableScene(560, 540, at([roomy!, tight!]));
    const hover = new HoverPreview(scene, {
      area: () => screen,
      hits: () => [
        { id, rect: roomy! },
        { id, rect: tight! },
      ],
    });
    rest(55, 260);
    const first = hover.shownRect!.width;
    rest(280, 260);
    const shown = hover.shownRect!;
    within(shown, screen);
    expect(shown.width).toBeLessThan(first);
    expect(shown.x + shown.width <= tight!.x || shown.x >= tight!.x + tight!.width).toBe(true);
  });

  it("fits a facedown pile again when its caption gains a line as the card narrows", () => {
    const screen = { x: 0, y: 0, width: 960, height: 540 };
    const pile = { x: 700, y: 100, width: 60, height: 84 };
    table.scale = "3x";
    const { scene, rest } = tableScene(960, 540, at([pile]));
    const hover = new HoverPreview(scene, {
      area: () => screen,
      facedown: () => [{ key: "facedown:p1", rect: pile, caption: "x".repeat(72) }],
    });
    rest(730, 140);
    within(hover.shownRect!, screen);
  });
});

describe("long-press Peek under the docked villain phase (#1117)", () => {
  // The finger is on a hand card: the only cards a docked phase leaves on a phone or a tablet held upright.
  const peekAt = (width: number, height: number, docked: boolean): HoverPreview => {
    const viewport = { x: 0, y: 0, width, height };
    const layout = boardLayout(viewport, { playerCount: 1 });
    const { panel, footer } = villainDockRects("tab", layout, 0);
    const hand = layout.zones.hand!;
    const area = hoverArea({
      mouse: true,
      scale: "2.5x",
      overlays: docked ? ["VillainPhase"] : [],
      villainPhaseKey: "VillainPhase",
      dockPanel: panel,
      viewport,
    })!;
    const hover = new HoverPreview(fakeScene().scene, { area: () => null, covers: () => [docked ? footer : null] });
    const at = { x: width / 2, y: hand.y + hand.height / 2 };
    hover.pin(() => ({ id, rect: { x: at.x - 45, y: at.y - 63, width: 90, height: 126 }, area, at, plain: {} }));
    return hover;
  };

  it.each([
    [390, 844],
    [412, 924],
    [820, 1180],
  ])("shows nothing at %ix%i, so Inspect opens: the strip left is too short to read a card in", (width, height) => {
    const docked = peekAt(width, height, true);
    expect(docked.shownKey).toBeNull();
    expect(docked.shownRect).toBeNull();
    docked.destroy();
    const open = peekAt(width, height, false);
    expect(open.shownKey, "the same hold peeks on the open table").toBe(id);
    open.destroy();
  });
});

describe("a Peek whose finger slides (#1856)", () => {
  /** A Peek in a room with space beside the finger only. */
  const slide = () => {
    const now = { at: { x: 120, y: 190 }, area: { x: 0, y: 0, width: 420, height: 375 } };
    table.instance = { exhausted: false, damage: 0, threat: 0, statuses: {} };
    const hover = new HoverPreview(tableScene(420, 375, () => undefined).scene, { area: () => null });
    hover.pin(() => ({ id, rect: { x: 80, y: 130, width: 90, height: 126 }, ...now }));
    return { now, hover };
  };

  it("is sized again for the same card where the finger has less room, and stays clear of it", () => {
    const { now, hover } = slide();
    hover.repin();
    now.at = { x: 121, y: 190 };
    hover.repin();
    const before = hover.shownRect!;
    expect(before.x, "beside the finger").toBeGreaterThan(now.at.x);
    now.at = { x: 200, y: 190 };
    hover.repin();
    const after = hover.shownRect!;
    expect(after.height, "smaller").toBeLessThan(before.height);
    expect(fingerReaches(now.at, after)).toBe(false);
    hover.destroy();
  });

  it("is put away where there is no room to read it, and comes back with the room", () => {
    const { now, hover } = slide();
    const { area } = now;
    now.area = { ...area, y: 130, height: 120 };
    hover.repin();
    expect(hover.shownKey).toBeNull();
    now.area = area;
    hover.repin();
    expect(hover.shownKey).toBe(id);
    hover.destroy();
  });
});

describe("a facedown pile's popover in a short room", () => {
  afterEach(useEnglish);
  const room = { x: 0, y: 0, width: 960, height: 280 };
  const pile = { x: 700, y: 100, width: 60, height: 84 };
  const caption = (): string =>
    dealtCaption(
      3,
      (["villainPhase", "hazard", "surge", "deckReset", "uniqueRule"] as const).map((why) =>
        dealtReasonWords(why, null),
      ),
    );

  it.each([
    ["English", () => useEnglish()],
    ["Spanish", () => useSpanish()],
  ])("keeps its %s caption and shrinks the card back to stay on screen", (_language, use) => {
    use();
    table.scale = "3x";
    const words = caption();
    const { scene, rest } = tableScene(960, 280, at([pile]));
    const drawn: Record<string, unknown>[] = [];
    const text = scene.add.text.bind(scene.add);
    scene.add.text = ((x: number, y: number, value: string) => {
      const made = text(x, y, value) as unknown as Record<string, unknown>;
      drawn.push(made);
      return made;
    }) as never;
    const hover = new HoverPreview(scene, {
      area: () => room,
      facedown: () => [{ key: "facedown:p1", rect: pile, caption: words }],
    });
    rest(730, 140);
    expect(drawn.map((made) => made["destroyed"] === true)).toEqual([false]);
    within(hover.shownRect!, room);
    // The back and the whole caption under it, both inside the room.
    const captionHeight = drawn[0]!["height"] as number;
    expect(hover.shownRect!.height).toBeGreaterThan(captionHeight + room.height * 0.15);
    hover.destroy();
  });

  it("drops the caption, never the screen, when even a small back leaves it no room", () => {
    const tiny = { x: 0, y: 0, width: 960, height: 100 };
    const low = { x: 700, y: 10, width: 30, height: 40 };
    const { scene, rest } = tableScene(960, 100, at([low]));
    const hover = new HoverPreview(scene, {
      area: () => tiny,
      facedown: () => [{ key: "facedown:p1", rect: low, caption: "x".repeat(400) }],
    });
    rest(730, 30);
    within(hover.shownRect!, tiny);
    hover.destroy();
  });
});
