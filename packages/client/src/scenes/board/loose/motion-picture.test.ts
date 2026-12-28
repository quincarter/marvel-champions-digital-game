/** The pictures' own hold on the camera and the table (`motion-picture.ts`), over a fake renderer. */
import { describe, expect, it, vi } from "vitest";
import { MotionPictures } from "./motion-picture.js";

type Listed = { camera: { addToRenderList(object: unknown): void } };

function object(type: string, list?: unknown[], visible = true) {
  return { type, list, depth: 0, visible, active: true, willRender: () => visible, setVisible: vi.fn() };
}

function table(render: () => void) {
  const listed: unknown[] = ["what was drawn last"];
  const camera = { renderList: listed as unknown[], addToRenderList: (each: unknown) => camera.renderList.push(each) };
  const cameras = {
    cameras: [camera],
    render: () => {
      camera.renderList.length = 0;
      render();
    },
  };
  let takes: ((area: unknown, x: number, y: number) => boolean) | null = null;
  const zone = {
    setOrigin: () => zone,
    setDepth: () => zone,
    setInteractive: (_area: unknown, callback: typeof takes) => ((takes = callback), zone),
    destroy: () => undefined,
  };
  const image = () => {
    const self: Record<string, unknown> = {};
    for (const name of ["setOrigin", "setDisplaySize", "setDepth", "setVisible", "destroy"]) self[name] = () => self;
    return self;
  };
  const scene = {
    cameras,
    children: {},
    tweens: { isTweening: () => false, getTweens: () => [] },
    scale: { gameSize: { width: 100, height: 100 } },
    add: { image, zone: () => zone },
    textures: { addGLTexture: () => undefined, exists: () => false, remove: () => undefined },
    sys: {
      game: {
        canvas: { width: 100, height: 100 },
        renderer: {
          gl: { getContextAttributes: () => null, copyTexImage2D: () => undefined },
          preRender: () => undefined,
          postRender: () => undefined,
          createTexture2D: () => ({}),
          glWrapper: { updateBindingsFramebuffer: () => undefined },
          glTextureUnits: { bind: () => undefined },
        },
      },
    },
  };
  const shield = (x: number): boolean => takes!(null, x, 50);
  return { scene, camera, cameras, pictures: MotionPictures.of(scene as never)!, shield };
}

describe("the table's pictures", () => {
  it("puts the camera back as it was when a capture throws", () => {
    const warned = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { camera, cameras, pictures } = table(() => {
      throw new Error("no");
    });
    expect(pictures.captureOld([object("Image") as never])).toBe(false);
    expect(Object.hasOwn(cameras, "getVisibleChildren")).toBe(false);
    expect(camera.renderList).toEqual(["what was drawn last"]);
    expect(warned).toHaveBeenCalled();
    warned.mockRestore();
  });

  it("takes a press only where it would land elsewhere, however the hidden table's cards are lifted since", () => {
    const { pictures, shield } = table(() => undefined);
    pictures.captureOld([]);
    const map = (cards: [string, number][]) => ({
      focusRects: new Map(),
      hitRects: new Map(cards.map(([id, x]) => [id, { x, y: 0, width: 40, height: 100 }])),
      pileRects: new Map(),
    });
    // The card at 0 is where it was; the one at 60 has another in its place on the table underneath.
    const seen: [string, number][] = [
      ["a", 0],
      ["b", 60],
    ];
    const under = map([
      ["a", 0],
      ["c", 60],
    ]);
    pictures.cover([], map(seen), under);
    expect([shield(20), shield(80)]).toEqual([false, true]);
    // The mouse lifts a hidden card, smaller than the rest, over the first one.
    under.hitRects.set("c", { x: 10, y: 20, width: 20, height: 60 });
    expect(shield(20)).toBe(false);
  });

  it("keeps a covered object in the camera's list, its children after it, in the order they would paint", () => {
    const { camera, pictures } = table(() => undefined);
    pictures.captureOld([]);
    const hidden = object("Text", undefined, false);
    const first = object("Zone");
    const second = object("Image");
    const box = object("Container", [first, hidden, second]);
    const layer = object("Layer", [box]);
    const rects = { focusRects: new Map(), hitRects: new Map(), pileRects: new Map() };
    pictures.cover([layer as never], rects, rects);
    camera.renderList = [];
    (layer as unknown as { renderWebGLStep(r: null, o: unknown, c: Listed): void }).renderWebGLStep(null, layer, {
      camera,
    });
    expect(camera.renderList).toEqual([box, first, second]);
    pictures.destroy();
    expect(Object.hasOwn(layer, "renderWebGLStep")).toBe(false);
  });

  it("keeps the row a card is flying to out of the picture, with the card's own wait held until the hit", () => {
    const { scene, pictures } = table(() => undefined);
    const [face, plain] = [object("Image", undefined, false), object("Image")];
    const row = object("Container", [face]);
    Object.assign(face, { parentContainer: row });
    const wait = { targets: [face], pause: vi.fn(), resume: vi.fn() };
    scene.tweens.getTweens = () => [wait] as never[];
    const rects = { focusRects: new Map(), hitRects: new Map(), pileRects: new Map() };
    pictures.captureOld([row, plain] as never[]);
    pictures.cover([row, plain] as never[], rects, rects);
    expect(wait.pause).toHaveBeenCalled();
    expect(row).toHaveProperty("renderWebGLStep");
    pictures.release([]);
    expect(wait.resume).toHaveBeenCalled();
    expect(row, "drawn live from the hit on").not.toHaveProperty("renderWebGLStep");
    expect(plain, "still a picture").toHaveProperty("renderWebGLStep");
  });
});

describe("a card that moves", () => {
  it("is part of the new table's picture, which is taken again as it leaves and as it lands", () => {
    const drawn: unknown[][] = [];
    const built = table(() => undefined);
    const cameras = built.cameras as typeof built.cameras & {
      getVisibleChildren?: (all: unknown[], camera: unknown) => unknown[];
    };
    cameras.render = () => void drawn.push(cameras.getVisibleChildren!([], built.camera));
    let next = 0;
    const gone: string[] = [];
    built.scene.textures.remove = ((key: string) => void gone.push(key)) as never;
    built.scene.textures.exists = () => true;
    built.scene.add.image = ((_x: number, _y: number, key: string) => {
      const self: Record<string, unknown> = {
        texture: { key },
        setTexture: (to: string) => (next++, (self.texture = { key: to })),
      };
      for (const name of ["setOrigin", "setDisplaySize", "setDepth", "setVisible", "destroy"]) self[name] = () => self;
      return self;
    }) as never;
    const [mover, over] = [object("Image"), object("Image")];
    const shown = (each: typeof mover, visible: boolean) => {
      each.visible = visible;
      each.willRender = () => visible;
    };
    const rects = { focusRects: new Map(), hitRects: new Map(), pileRects: new Map() };
    const { pictures } = built;
    pictures.captureOld([]);
    pictures.cover([mover, over] as never[], rects, rects, [mover] as never[]);
    pictures.picture();
    expect(drawn.at(-1)).toEqual([mover, over]);
    pictures.refresh();
    expect(next, "nothing changed").toBe(0);
    shown(mover, false);
    pictures.refresh();
    expect(drawn.at(-1)).toEqual([over]);
    shown(mover, true);
    pictures.refresh();
    expect([drawn.at(-1), next, gone.length]).toEqual([[mover, over], 2, 2]);
  });
});

describe("a capture that keeps failing", () => {
  it("is not tried again on every refresh, only once what shows has changed", () => {
    const warned = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    let failing = false;
    let tries = 0;
    const { pictures } = table(() => {
      tries++;
      if (failing) throw new Error("no");
    });
    const card = object("Image");
    pictures.captureOld([]);
    pictures.cover(
      [card as never],
      { focusRects: new Map(), hitRects: new Map(), pileRects: new Map() },
      {
        focusRects: new Map(),
        hitRects: new Map(),
        pileRects: new Map(),
      },
    );
    expect(pictures.picture(true)).toBe(true);
    failing = true;
    card.visible = false;
    tries = 0;
    pictures.refresh();
    pictures.refresh();
    expect(tries).toBe(1);
    card.visible = true;
    pictures.refresh();
    expect(tries).toBe(2);
    warned.mockRestore();
  });
});
