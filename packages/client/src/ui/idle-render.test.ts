import { describe, expect, test, vi } from "vitest";
import type Phaser from "phaser";
import {
  frameStill,
  installIdleRender,
  padSignature,
  RenderCheck,
  signature,
  type PadState,
  type SignedObject,
  type SignedScene,
} from "./idle-render.js";

const camera = { x: 0, y: 0, width: 360, height: 788, scrollX: 0, scrollY: 0, zoom: 1, rotation: 0, alpha: 1 };

function scene(children: SignedObject[], extra: Partial<SignedScene> = {}): SignedScene {
  return { key: "Board", visible: true, status: 5, cameras: [camera], children, ...extra };
}

const card = (overrides: Partial<SignedObject> = {}): SignedObject => ({
  type: "Image",
  x: 10,
  y: 20,
  alpha: 1,
  scaleX: 1,
  scaleY: 1,
  frame: { name: "__BASE", texture: { key: "card-01001" } },
  ...overrides,
});

describe("signature", () => {
  test("the same picture signs the same", () => {
    expect(signature([scene([card()])])).toBe(signature([scene([card()])]));
  });

  test("a move, a fade, a new frame, a tint or a scroll each sign differently", () => {
    const still = signature([scene([card()])]);
    for (const changed of [
      card({ x: 10.5 }),
      card({ alpha: 0.9 }),
      card({ frame: { name: "__BASE", texture: { key: "card-01002" } } }),
      card({ tintTopLeft: 0xff0000 }),
      card({ visible: false }),
    ]) {
      expect(signature([scene([changed])])).not.toBe(still);
    }
    expect(signature([scene([card()], { cameras: [{ ...camera, scrollY: 4 }] })])).not.toBe(still);
  });

  test("the last hair of a card's turn back to straight signs differently", () => {
    expect(signature([scene([card({ rotation: 0.01 })])])).not.toBe(signature([scene([card({ rotation: 0 })])]));
  });

  test("a child moving inside a container, or a Graphics redrawn, signs differently", () => {
    const box = (y: number): SignedObject => ({ type: "Container", x: 0, y: 0, list: [card({ y })] });
    expect(signature([scene([box(20)])])).not.toBe(signature([scene([box(21)])]));
    const panel = (width: number): SignedObject => ({
      type: "Graphics",
      commandBuffer: [7, 0xffffff, 1, 3, 0, 0, width, 40],
    });
    expect(signature([scene([panel(100)])])).not.toBe(signature([scene([panel(120)])]));
  });

  test("a scrolling list's clip rectangle is part of the picture", () => {
    const clipped = (top: number): SignedObject => ({
      type: "Container",
      list: [],
      mask: { maskGameObject: { type: "Graphics", commandBuffer: [7, 0xffffff, 1, 3, 0, top, 360, 200] } },
    });
    expect(signature([scene([clipped(100)])])).not.toBe(signature([scene([clipped(110)])]));
  });

  test("what's hidden doesn't count, and a hidden scene's objects don't either", () => {
    const hidden = (x: number): SignedObject => card({ visible: false, x });
    expect(signature([scene([hidden(1)])])).toBe(signature([scene([hidden(2)])]));
    expect(signature([scene([card({ x: 1 })], { visible: false })])).toBe(
      signature([scene([card({ x: 2 })], { visible: false })]),
    );
  });

  test("a camera effect, a video or a label with text still to paint always draws", () => {
    expect(signature([scene([], { cameras: [{ ...camera, fadeEffect: { isRunning: true } }] })])).toBeNull();
    expect(signature([scene([{ type: "Video" }])])).toBeNull();
    expect(signature([scene([{ type: "Text", lazyDirty: true }])])).toBeNull();
  });

  test("a label waiting on the text worker draws again when its bitmap is in", () => {
    expect(signature([scene([{ type: "Text", workerJob: 4 }])])).not.toBe(signature([scene([{ type: "Text" }])]));
  });
});

describe("padSignature", () => {
  const pad = (down: number[] = [], axes: number[] = [0, 0, 0, 0]): PadState => ({
    buttons: Array.from({ length: 17 }, (_, index) => ({
      pressed: down.includes(index),
      value: down.includes(index) ? 1 : 0,
    })),
    axes,
  });

  test("a press and its release each change it, so each wakes a draw", () => {
    const up = padSignature([pad()]);
    expect(padSignature([pad([5])])).not.toBe(up);
    expect(padSignature([pad()])).toBe(up);
  });

  test("a stick moving a hair, or no pad at all, leaves it alone; a stick pushed or a pad dropped changes it", () => {
    expect(padSignature([pad([], [0.01, 0, 0, 0])])).toBe(padSignature([pad()]));
    expect(padSignature([pad([], [0.8, 0, 0, 0])])).not.toBe(padSignature([pad()]));
    expect(padSignature([null])).not.toBe(padSignature([pad()]));
    expect(padSignature([])).toBe(padSignature([]));
  });
});

describe("RenderCheck", () => {
  /** Runs frames with these pictures: which were `drawn`, checks `taken`, which left an old one up (`stale`). */
  function run(pictures: readonly (number | null)[]) {
    const check = new RenderCheck();
    let taken = 0;
    let shown: number | null = -1;
    const stale: number[] = [];
    const drawn = pictures.map((picture, frame) => {
      const same = check.unchanged(() => {
        taken++;
        return picture;
      });
      if (!same) shown = picture;
      if (shown !== picture) stale.push(frame);
      return !same;
    });
    return { drawn, taken, stale };
  }
  const moving = (frames: number, from = 100) => Array.from({ length: frames }, (_, i) => from + i);
  const still = (frames: number, picture = 7) => Array.from({ length: frames }, () => picture);

  test("a still table is checked every frame and drawn once", () => {
    const { drawn, taken } = run(still(30));
    expect(drawn.filter(Boolean)).toHaveLength(1);
    expect(taken).toBe(30);
  });

  test("a movement is drawn every frame, and mostly unchecked", () => {
    const { drawn, taken } = run(moving(80));
    expect(drawn.every(Boolean)).toBe(true);
    expect(taken).toBeLessThan(40);
  });

  test("the picture on screen is never an old one, whenever a movement starts, stops or jumps once", () => {
    for (let length = 1; length < 24; length++)
      expect(run([...still(5), ...moving(length), ...still(20), 9, ...still(20, 9)]).stale).toEqual([]);
  });

  test("a caret's blink draws one frame each time, and the ring on a target not many more than its steps", () => {
    const blink = Array.from({ length: 300 }, (_, frame) => Math.floor(frame / 30));
    expect(run(blink).drawn.filter(Boolean)).toHaveLength(10);
    // `McSelectionRing`: alpha 1 to 0.45 and back, 900 ms each way.
    for (const [fps, most] of [
      [45, 1.15],
      [48, 1.15],
      [50, 1.05],
      [60, 1.05],
      [90, 1.05],
      [120, 1.05],
    ] as const) {
      const ring = Array.from({ length: fps * 18 }, (_, frame) => {
        const way = (frame / (fps * 0.9)) % 2;
        return Math.round((1 - 0.55 * (way < 1 ? way : 2 - way)) * 64);
      });
      const steps = ring.filter((step, frame) => step !== ring[frame - 1]).length;
      expect(run(ring).drawn.filter(Boolean).length, `${fps} fps`).toBeLessThan(steps * most);
    }
  });

  test("a frame that has to draw always does, also right after an unchecked stretch", () => {
    for (let length = 1; length < 24; length++) {
      const { drawn } = run([...moving(length), null, null, null, ...still(3)]);
      expect(drawn.slice(length, length + 4)).toEqual([true, true, true, true]);
    }
  });

  test("changes on either side of a frame that had to draw don't add up to a movement", () => {
    const { taken } = run([...moving(5), null, ...moving(4, 200), ...still(20)]);
    expect(taken).toBe(30);
  });

  test("drawing stops soon after the movement does", () => {
    for (let length = 1; length < 24; length++) {
      const { drawn } = run([...still(5), ...moving(length), ...still(30)]);
      // The change to still, twelve unchecked frames and the one that is compared with.
      expect(drawn.slice(5 + length + 14).some(Boolean)).toBe(false);
    }
  });
});

test("a frame is still when it looks like the one before, and not while anything on screen moves", () => {
  const listeners = { addEventListener: () => undefined };
  vi.stubGlobal("document", listeners);
  const on = { on: () => undefined, emit: () => undefined };
  const moving = card() as { x: number };
  const settings = { key: "Board", visible: true, status: 5 };
  const game = {
    isBooted: true,
    events: on,
    textures: on,
    scale: on,
    canvas: listeners,
    renderer: { gl: {}, preRender: () => undefined, postRender: () => undefined },
    scene: {
      scenes: [{ sys: { settings, displayList: { list: [moving] } } }],
      update: () => undefined,
      render: () => undefined,
    },
    step: (_time: number, _delta: number): void => undefined,
  };
  const phaser = {
    GameObjects: { Text: { prototype: {} } },
    Textures: { DynamicTexture: { prototype: {} }, Events: {} },
    Scale: { Events: {} },
    Core: { Events: {} },
  };
  installIdleRender(game as unknown as Phaser.Game, phaser as unknown as typeof Phaser, "");
  vi.unstubAllGlobals();
  let time = 0;
  const frames = (count: number, by = 0): boolean => {
    for (let i = 0; i < count; i++) {
      moving.x += by;
      game.step((time += 16), 16);
    }
    return frameStill();
  };
  expect(frames(5)).toBe(true);
  // A hand scrolled by a finger, with no one telling the check.
  for (let i = 0; i < 30; i++) expect(frames(1, 3)).toBe(false);
  expect(frames(20)).toBe(true);
});
