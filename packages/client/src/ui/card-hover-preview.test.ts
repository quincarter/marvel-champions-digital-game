// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

/** What the mocked session and card model answer with; the in-play tests set them. */
const table = vi.hoisted(() => ({
  scale: "2.5x",
  instance: null as null | Record<string, unknown>,
  icons: [] as { glyph: string; label: string }[],
  note: null as string | null,
}));

// The popover is driven without Phaser's runtime: a scene of plain emitters, and stubs for what paints.
vi.mock("phaser", () => ({
  default: {
    Scene: class {},
    Input: { Events: { POINTER_MOVE: "pointermove", POINTER_DOWN: "pointerdown", GAME_OUT: "gameout" } },
    Scenes: { Events: { UPDATE: "update", SHUTDOWN: "shutdown" } },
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
  inspectModel: () => ({ hidden: false, art: null, icons: table.icons, balancedNote: table.note, name: "Minion" }),
}));

import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { HoverPreview } from "./card-hover-preview.js";
import { chromeCovers } from "./chrome-cover.js";
import { rectContains } from "../view/card-hover.js";
import type { Rect } from "../view/layout.js";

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
  return {
    scene: scene as unknown as Phaser.Scene,
    /** The mouse comes to `x, y`, and rests there through the hover delay. */
    rest: (x: number, y: number) => {
      input.emit("pointermove", { x, y, isDown: false });
      while (due.length > 0) due.splice(0).forEach((fn) => fn());
    },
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
