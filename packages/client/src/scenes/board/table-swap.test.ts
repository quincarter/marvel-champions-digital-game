// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { chooseTableLayout, currentTableLayout, DEFAULT_TABLE_LAYOUT_ID } from "../../table-layouts/index.js";
import type { TableLayout, TableParts, TableLayoutEntry } from "../../table-layouts/table-layout.js";
import type { BoardLayout } from "../../view/layout.js";
import { TableSwap } from "./table-swap.js";

vi.mock("phaser", () => ({ default: { Core: { Events: { POST_RENDER: "postrender" } } } }));

const lists = vi.hoisted(() => ({ entries: [] as TableLayoutEntry[] }));
vi.mock("../../table-layouts/index.js", async (original) => {
  const real = await original<typeof import("../../table-layouts/index.js")>();
  return {
    ...real,
    tableLayoutEntry: (saved: string | null) =>
      lists.entries.find((entry) => entry.id === saved) ?? real.tableLayoutEntry(null),
    chooseTableLayout: (id: unknown) => real.chooseTableLayout(id, [...lists.entries, real.tableLayoutEntry(null)]),
  };
});

/** Fades end when the test says so. */
let fades: (() => void)[] = [];
const animate = vi.fn(() => {
  let end = (): void => {};
  const finished = new Promise<void>((resolve) => (end = resolve));
  fades.push(end);
  return { finished };
});

function table(reduced = false) {
  const frame = document.createElement("div");
  const canvas = document.createElement("canvas");
  frame.append(canvas);
  const camera = { alpha: 1, setAlpha: (alpha: number) => void (camera.alpha = alpha) };
  const scene = {
    game: { canvas, events: { once: (_: string, run: () => void) => queueMicrotask(run) } },
    cameras: { main: camera },
  } as unknown as Phaser.Scene;
  const drawn: TableLayout[] = [];
  const swap = new TableSwap({
    scene,
    reducedMotion: () => reduced,
    draw: () => {
      drawn.push(currentTableLayout());
    },
    drawn: () => ({ layout: {} as BoardLayout, parts }),
  });
  return { swap, scene, camera, drawn, pictures: () => frame.querySelectorAll("canvas").length - 1 };
}

const parts: TableParts = new Map([["hand", []]]);
const ended = vi.fn();
const entered = vi.fn(() => ended);
const layout = (): TableLayout => ({ ...currentTableLayout(), enter: entered });
const entry = (id: string, load: TableLayoutEntry["load"]): TableLayoutEntry =>
  ({ id, load, name: { en: id, es: id }, about: { en: "", es: "" }, picture: [] }) satisfies TableLayoutEntry;
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  const [a, b] = [layout(), layout()];
  lists.entries = [entry("a", async () => a), entry("b", async () => b)];
  HTMLCanvasElement.prototype.animate = animate as unknown as HTMLCanvasElement["animate"];
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement["getContext"];
});

afterEach(async () => {
  fades = [];
  vi.clearAllMocks();
  await chooseTableLayout(DEFAULT_TABLE_LAYOUT_ID);
});

describe("switching the table's layout", () => {
  it("fades the old table over the new one, then plays the new one's own way in", async () => {
    const { swap, camera, drawn, pictures } = table();
    const done = swap.to("a");
    await tick();
    expect(drawn).toHaveLength(1);
    expect(pictures()).toBe(1);
    expect(camera.alpha).toBe(0);
    expect(entered).not.toHaveBeenCalled();
    fades[0]!();
    await done;
    expect(pictures()).toBe(0);
    expect(camera.alpha).toBe(1);
    expect(entered).toHaveBeenCalledTimes(1);
    expect(entered).toHaveBeenCalledWith(expect.anything(), expect.anything(), parts);
  });

  it("skips to a second pick made partway, leaving nothing of the first behind", async () => {
    const { swap, camera, pictures } = table();
    const first = swap.to("a");
    await tick();
    const second = swap.to("b");
    await tick();
    expect(pictures()).toBe(1);
    fades.forEach((end) => end());
    await Promise.all([first, second]);
    expect(currentTableLayout()).toBe(await lists.entries[1]!.load());
    expect(entered).toHaveBeenCalledTimes(1);
    expect(pictures()).toBe(0);
    expect(camera.alpha).toBe(1);
  });

  it.each([
    ["the table is drawn again", (swap: TableSwap) => swap.endEntrance()],
    ["another layout is picked", (swap: TableSwap) => void swap.to("b")],
  ])("ends an entrance under way, once, when %s", async (_when, interrupt) => {
    const { swap } = table();
    const done = swap.to("a");
    await tick();
    fades[0]!();
    await done;
    expect(ended).not.toHaveBeenCalled();
    interrupt(swap);
    swap.endEntrance();
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it("leaves nothing behind when the table closes mid-fade, its cameras already gone", async () => {
    const { swap, scene, pictures } = table();
    const done = swap.to("a");
    await tick();
    expect(pictures()).toBe(1);
    // Phaser's camera manager hears the same shutdown first.
    (scene.cameras as { main: unknown }).main = undefined;
    expect(() => swap.stop()).not.toThrow();
    expect(pictures()).toBe(0);
    fades[0]!();
    await done;
    expect(entered).not.toHaveBeenCalled();
  });

  it("only fades with reduced motion: the new table is there under it and does not move", async () => {
    const { swap, camera } = table(true);
    const done = swap.to("a");
    await tick();
    expect(camera.alpha).toBe(1);
    expect(animate).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(animate.mock.calls)).not.toContain("transform");
    fades[0]!();
    await done;
    expect(entered).not.toHaveBeenCalled();
  });

  it("touches nothing once the table has closed", async () => {
    const { swap, drawn, pictures } = table();
    const done = swap.to("a");
    swap.stop();
    await done;
    expect(drawn).toHaveLength(0);
    expect(pictures()).toBe(0);
  });

  it("stays as it is when the layout's code cannot be fetched", async () => {
    lists.entries = [entry("gone", () => Promise.reject(new Error("offline")))];
    const { swap, drawn, pictures } = table();
    await swap.to("gone");
    expect(drawn).toHaveLength(0);
    expect(pictures()).toBe(0);
  });
});
