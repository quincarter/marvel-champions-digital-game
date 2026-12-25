// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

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
    request: () => undefined,
    requestFull: () => undefined,
    fullOnTheWay: () => null,
    aspectOf: () => null,
  }),
  drawArt: () => null,
}));
vi.mock("./generated-card-face.js", () => ({ drawGeneratedFace: () => [], faceModelOf: () => ({}) }));
vi.mock("./widgets.js", () => ({ McHpPlate: class {}, fieldsOf: () => [], paintThreatMeter: vi.fn() }));
vi.mock("../session.js", () => ({
  appSession: () => ({ store: { state: { game: null } }, settings: { cardHoverScale: "2.5x", reducedMotion: false } }),
}));
vi.mock("../dom/dom-region.js", () => ({ resyncLiveRegions: vi.fn() }));

import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { HoverPreview } from "./card-hover-preview.js";
import { chromeCovers } from "./chrome-cover.js";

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
  emit(event: string): void {
    for (const { fn, context } of this.#on.get(event) ?? []) fn.call(context);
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
