import type { PackManifest } from "@mc/content";
import type Phaser from "phaser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { releasePackArt, resetPackArt, setPackArt } from "../../art/pack-art.js";
import { GROUND } from "../../scenes/board/passing.js";
import { matFor } from "./mat-art.js";
import { drawMat, freeMats, type MatDescription } from "./mats.js";

const printed = vi.hoisted(() => ({ here: 0, throws: false }));
vi.mock("./mat-bake.js", () => ({
  CORNER: 18,
  makePlate: () => ({}),
  printMat: () => {
    printed.here++;
    if (printed.throws) throw new Error("no canvas");
    return { ground: 0, ink: 0, light: 0 };
  },
}));
vi.mock("../../art/bitmap-canvas.js", () => ({ reusableCanvasOf: (bitmap: object) => ({ ...bitmap }) }));

/** A worker that answers only when the test says. */
class FakeWorker {
  static made: FakeWorker[] = [];
  readonly jobs: { id: number; print: { width: number; height: number; picture: { url: string } | null } }[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  terminated = false;
  constructor() {
    FakeWorker.made.push(this);
  }
  postMessage(job: FakeWorker["jobs"][number]): void {
    this.jobs.push(job);
  }
  terminate(): void {
    this.terminated = true;
  }
  answer(job = this.jobs.at(-1)!): void {
    const { width, height } = job.print;
    this.onmessage!({
      data: { id: job.id, bitmap: { width, height }, colours: { ground: 0, ink: 0, light: 0 } },
    });
  }
  fail(): void {
    this.onmessage!({ data: { id: this.jobs.at(-1)!.id, bitmap: null, failed: true } });
  }
}

interface FakeImage {
  texture: string;
  visible: boolean;
  ground: boolean;
  destroy(): void;
  alive: boolean;
}

/** As much of a scene as a mat draws on. Its textures are sized by whatever was added under the name. */
function fakeScene() {
  const textures = new Map<string, { width: number; height: number }>();
  let images: FakeImage[] = [];
  const shadows: number[][] = [];
  const graphics = () => {
    const g: Record<string, unknown> = {};
    g.fillStyle = () => g;
    g.lineStyle = () => g;
    g.strokeRoundedRect = () => g;
    g.fillRoundedRect = (x: number, y: number, width: number, height: number) => (
      shadows.push([x, y, width, height]),
      g
    );
    return g;
  };
  const image = (_x: number, _y: number, texture: string) => {
    let onDestroy: (() => void)[] = [];
    const made = {
      texture,
      visible: true,
      alive: true,
      frame: textures.get(texture) ?? { width: 1, height: 1 },
      setTexture(key: string) {
        made.texture = key;
        made.frame = textures.get(key)!;
        return made;
      },
      setVisible(visible: boolean) {
        made.visible = visible;
        return made;
      },
      setOrigin: () => made,
      setScale: () => made,
      setPosition: () => made,
      setCrop: () => made,
      setAlpha: () => made,
      ground: false,
      setData(key: string, value: boolean) {
        if (key === GROUND) made.ground = value;
        return made;
      },
      once: (_event: string, then: () => void) => onDestroy.push(then),
      destroy() {
        made.alive = false;
        for (const then of onDestroy) then();
        onDestroy = [];
      },
    };
    images.push(made);
    return made;
  };
  const game = {
    textures: {
      addImage: (key: string, source: { width: number; height: number }) => textures.set(key, source),
      exists: (key: string) => textures.has(key),
      get: (key: string) => ({ getSourceImage: () => textures.get(key) }),
      remove: (key: string) => textures.delete(key),
    },
  };
  return {
    scene: { game, add: { graphics, image }, tweens: { add: () => {} } } as unknown as Phaser.Scene,
    textures,
    shadows,
    count: (): number => images.length,
    /** What a redraw does first; `from` keeps the images made before it, still on screen. */
    clear(from = 0): void {
      for (const made of images.splice(from)) made.destroy();
    },
    /** The print on screen, marked as ground so that what stands on the table finds room on it. */
    shown: (): string | undefined => images.filter((made) => made.visible && made.ground).at(-1)?.texture,
  };
}

const mat = (id: string): MatDescription => ({
  kind: "character",
  id,
  picture: { url: `http://game/${id}.jpg` },
  colours: null,
  mood: "bright",
  motif: "hatch",
  strength: 0.7,
});

const AREA = { x: 0, y: 0, width: 4000, height: 3000 };
type Table = ReturnType<typeof fakeScene>;

function draw(table: Table, width = 1000, id = "a", area = AREA): void {
  table.clear();
  drawMat(table.scene, { x: 100, y: 100, width, height: 300 }, area, "hero", mat(id), true);
}

const worker = (): FakeWorker => FakeWorker.made.at(-1)!;
/** Lets a print made on the page finish. */
const settle = () => vi.advanceTimersByTimeAsync(0);

/** Whether the page can load a picture itself. */
let loads = true;

beforeEach(() => {
  vi.useFakeTimers();
  FakeWorker.made = [];
  printed.here = 0;
  printed.throws = false;
  loads = true;
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("OffscreenCanvas", class {});
  vi.stubGlobal("document", {
    baseURI: "http://game/",
    createElement: () => ({ width: 0, height: 0, getContext: () => ({}) }),
  });
  vi.stubGlobal(
    "Image",
    class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_url: string) {
        queueMicrotask(() => (loads ? this.onload!() : this.onerror!()));
      }
    },
  );
});

afterEach(() => {
  freeMats();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the mats' prints", () => {
  it("prints once however often the table is redrawn", () => {
    const table = fakeScene();
    draw(table);
    draw(table);
    worker().answer();
    draw(table);
    draw(table);
    expect(worker().jobs).toHaveLength(1);
    expect(table.shown()).toMatch(/^table-mat:/);
  });

  it("drops a print that lands after its image is gone into the cache, for the next draw", () => {
    const table = fakeScene();
    draw(table);
    table.clear();
    worker().answer();
    expect(table.shown()).toBeUndefined();
    draw(table);
    expect(table.shown()).toMatch(/^table-mat:/);
  });

  it("prints only the size that settles, and none for a size passed back through", () => {
    const table = fakeScene();
    draw(table, 1000);
    worker().answer();
    draw(table, 1100);
    draw(table, 1200);
    draw(table, 1000);
    vi.advanceTimersByTime(1000);
    expect(worker().jobs).toHaveLength(1);
  });

  it("prints a dragged slider once, showing the last print meanwhile", async () => {
    const table = fakeScene();
    const at = (strength: number): void => {
      table.clear();
      const rect = { x: 0, y: 0, width: 1000, height: 300 };
      drawMat(table.scene, rect, AREA, "hero", { ...mat("a"), strength }, true);
    };
    at(0.7);
    worker().answer();
    at(0.7);
    const first = table.shown();
    for (const strength of [0.6, 0.5, 0.4]) {
      at(strength);
      expect(table.shown()).toBe(first);
    }
    await vi.advanceTimersByTimeAsync(200);
    expect(worker().jobs).toHaveLength(2);
    worker().answer();
    at(0.4);
    expect(table.shown()).not.toBe(first);
  });

  it("keeps the later look's print when an older one lands after it", () => {
    const table = fakeScene();
    draw(table, 1000, "a");
    draw(table, 1000, "b");
    const [a, b] = worker().jobs;
    worker().answer(b);
    worker().answer(a);
    const shownB = (draw(table, 1000, "b"), table.shown());
    draw(table, 1100, "b");
    expect(table.shown()).toBe(shownB);
  });

  it("never evicts a texture on screen, and does evict cold ones", () => {
    const table = fakeScene();
    draw(table, 2000, "held");
    worker().answer();
    draw(table, 2000, "held");
    const held = table.shown()!;
    const onScreen = table.count();
    // Others come and go beside it: 2.4 MB each against a budget of 24 MB at the most.
    for (let n = 0; n < 14; n++) {
      drawMat(table.scene, { x: 0, y: 0, width: 2000, height: 300 }, AREA, "hero", mat(`m${n}`), true);
      worker().answer();
      table.clear(onScreen);
    }
    expect(table.textures.has(held)).toBe(true);
    expect(table.textures.size).toBeLessThan(15);
  });

  it("makes every print on the page when the worker errors", async () => {
    const table = fakeScene();
    draw(table);
    worker().onerror!();
    await settle();
    expect(printed.here).toBe(1);
    expect(worker().terminated).toBe(true);
    draw(table);
    expect(table.shown()).toMatch(/^table-mat:/);
  });

  it("gives up on a silent worker and prints on the page", async () => {
    const table = fakeScene();
    draw(table);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(worker().terminated).toBe(true);
    expect(printed.here).toBe(1);
    expect(table.shown()).toMatch(/^table-mat:/);
  });

  it("caches no print of a picture that would not load, and tries it again only after a while", async () => {
    const table = fakeScene();
    loads = false;
    draw(table);
    worker().fail();
    await settle();
    // The ground and dots are asked for in its place, and drawn.
    const pictured = () => worker().jobs.filter((job) => job.print.picture !== null).length;
    expect(worker().jobs.at(-1)!.print.picture).toBeNull();
    worker().answer();
    expect(table.shown()).toMatch(/^table-mat:/);
    for (let n = 0; n < 20; n++) draw(table);
    expect(table.shown()).toMatch(/^table-mat:/);
    expect(worker().jobs).toHaveLength(2);
    vi.advanceTimersByTime(2_000);
    draw(table);
    draw(table);
    expect(pictured()).toBe(2);
    worker().answer();
    draw(table);
    expect(table.shown()).toMatch(/^table-mat:/);
  });

  it.each([
    ["above", { x: 0, y: 0, width: 4000, height: 110 }],
    ["below", { x: 0, y: 390, width: 4000, height: 200 }],
  ])("casts no shadow outside the band %s the table", (_way, band) => {
    const table = fakeScene();
    draw(table, 1000, "a", band);
    // The shadow and the bare ground alike.
    expect(table.shadows.length).toBeGreaterThan(1);
    for (const [, y, , height] of table.shadows) {
      expect(y).toBeGreaterThanOrEqual(band.y);
      expect(y! + height!).toBeLessThanOrEqual(band.y + band.height);
    }
  });

  it("shows no picture when not even the plain mat will print", async () => {
    const table = fakeScene();
    printed.throws = true;
    draw(table);
    worker().fail();
    await settle();
    worker().fail();
    await settle();
    expect(printed.here).toBe(2);
    expect(table.shown()).toBeUndefined();
  });

  it("keeps the last print under a change that would not print", async () => {
    const table = fakeScene();
    draw(table);
    worker().answer();
    draw(table);
    const first = table.shown();
    draw(table, 1200);
    await vi.advanceTimersByTimeAsync(200);
    loads = false;
    worker().fail();
    await settle();
    expect(worker().jobs).toHaveLength(2);
    expect(table.shown()).toBe(first);
    draw(table, 1200);
    expect(worker().jobs).toHaveLength(2);
    expect(table.shown()).toBe(first);
  });

  it("frees its textures and worker when the table stops using them, those on screen once they go", () => {
    const table = fakeScene();
    draw(table);
    worker().answer();
    draw(table);
    freeMats();
    expect(worker().terminated).toBe(true);
    expect(table.textures.size).toBe(1);
    table.clear();
    expect(table.textures.size).toBe(0);
  });
});

describe("a pack hero's mat", () => {
  const PATH = "art/hero.webp";
  const KEY = `art:pack:demo@1.0.0/${PATH}`;
  const hero = { cardId: "x.demo.01a", scan: { key: "card:scan", url: "/scan.webp" }, scenarioId: null };
  let reads = 0;
  const revoked: string[] = [];

  /** The pack installed, its picture's URL not read until `read`. */
  function install(): void {
    reads = 0;
    revoked.length = 0;
    setPackArt(
      [
        {
          id: "demo",
          version: "1.0.0",
          files: [{ path: PATH, bytes: 1, sha256: "" }],
          pictures: { hero: { [hero.cardId]: PATH } },
        } as unknown as PackManifest,
      ],
      {
        objectUrl: async () => `blob:test/${++reads}`,
        revoke: (id, path) => void revoked.push(`${id}/${path}`),
      },
    );
  }
  const read = () => vi.advanceTimersByTimeAsync(100);
  const drawHero = (table: Table): void => {
    table.clear();
    drawMat(table.scene, { x: 0, y: 0, width: 1000, height: 300 }, AREA, "hero", matFor("hero", hero), true);
  };
  const urlsAsked = () => worker().jobs.map((job) => job.print.picture?.url ?? null);

  afterEach(() => resetPackArt());

  it("is keyed on the pack file, and prints no scan while the picture is unread", async () => {
    const table = fakeScene();
    install();
    // Never read yet: bare ground, not the card's scan.
    expect(matFor("hero", hero).picture).toBeNull();
    await read();
    const mat = matFor("hero", hero);
    expect(mat.id).toBe(`hero:${KEY}`);
    expect(mat.pack).toBe(KEY);
    drawHero(table);
    worker().answer();
    drawHero(table);
    const shown = table.shown();
    // The URL revoked and being read again: the same mat, and the print already made.
    releasePackArt(KEY);
    expect(matFor("hero", hero).id).toBe(`hero:${KEY}`);
    drawHero(table);
    expect(table.shown()).toBe(shown);
    await read();
    drawHero(table);
    expect(urlsAsked()).toEqual(["blob:test/1"]);
  });

  it.each([
    ["printed", () => worker().answer()],
    ["failed", () => worker().fail()],
    ["freed", () => freeMats()],
  ])("holds the URL until the print is %s", async (_way, settleIt) => {
    const table = fakeScene();
    install();
    await read();
    loads = false;
    drawHero(table);
    releasePackArt(KEY);
    expect(revoked).toEqual([]);
    settleIt();
    await settle();
    expect(revoked).toEqual([`demo/${PATH}`]);
  });

  it("asks again, rather than leave a print waiting, when the URL cannot be leased", async () => {
    const table = fakeScene();
    install();
    await read();
    const mat = matFor("hero", hero);
    releasePackArt(KEY);
    const draw = () => drawMat(table.scene, { x: 0, y: 0, width: 1000, height: 300 }, AREA, "hero", mat, true);
    draw();
    expect(FakeWorker.made).toHaveLength(0);
    await read();
    draw();
    expect(urlsAsked()).toEqual(["blob:test/2"]);
  });
});
