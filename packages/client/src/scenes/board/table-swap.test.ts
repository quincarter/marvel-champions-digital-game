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
  const camera = { alpha: 1, setAlpha: (alpha: number) => (camera.alpha = alpha) };
  const scene = {
    cameras: { main: camera },
    // A tween is at its end at once.
    tweens: {
      add: ({ targets, alpha }: { targets: typeof camera; alpha: number }) => {
        targets.alpha = alpha;
        return { remove: () => {} };
      },
    },
    game: {
      canvas,
      config: { backgroundColor: { rgba: "rgb(1, 2, 3)" } },
      events: { once: (_: string, run: () => void) => queueMicrotask(run) },
    },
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
  const box = () => frame.querySelector<HTMLElement>("[data-table-picture]");
  return { swap, drawn, box, camera, pictures: () => frame.querySelectorAll("canvas").length - 1 };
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
    const { swap, box, camera, drawn, pictures } = table();
    const done = swap.to("a");
    await tick();
    expect(drawn).toHaveLength(1);
    expect(pictures()).toBe(1);
    // Solid behind what fades, so the new table does not show through before it comes in.
    expect(box()!.style.background).toBe("rgb(1, 2, 3)");
    expect(entered).not.toHaveBeenCalled();
    // The panels that belong to the table are as clear as its camera: they leave with it.
    expect(camera.alpha).toBe(0);
    fades[0]!();
    await done;
    expect(camera.alpha).toBe(1);
    expect(pictures()).toBe(0);
    expect(entered).toHaveBeenCalledTimes(1);
    expect(entered).toHaveBeenCalledWith(expect.anything(), expect.anything(), parts);
  });

  it.each([
    ["picked, though it is on the table already", DEFAULT_TABLE_LAYOUT_ID],
    ["there when the one another device chose cannot be had", "gone"],
  ])("keeps the layout %s, while a saved one is still on its way", async (_which, pick) => {
    lists.entries.push(entry("gone", () => Promise.reject(new Error("offline"))));
    const { swap, drawn } = table();
    const on = currentTableLayout();
    let arrive = (): void => {};
    lists.entries.push(entry("slow", () => new Promise((resolve) => (arrive = () => resolve(layout())))));
    const opening = chooseTableLayout("slow");
    await swap.to(pick);
    arrive();
    await opening;
    expect(currentTableLayout()).toBe(on);
    expect(drawn).toHaveLength(0);
  });

  it("goes on fading when the table is drawn again, and says how long it can be seen", async () => {
    const { swap, camera } = table();
    const done = swap.to("a");
    await tick();
    swap.endEntrance();
    expect(camera.alpha).toBe(0);
    expect(swap.playing).toBe(true);
    fades[0]!();
    await done;
    expect(swap.playing).toBe(true);
    const now = vi.spyOn(performance, "now").mockReturnValue(performance.now() + 2000);
    expect(swap.playing).toBe(false);
    now.mockRestore();
    swap.endEntrance();
    expect(swap.playing).toBe(false);
  });

  it("skips to a second pick made partway, leaving nothing of the first behind", async () => {
    const { swap, pictures } = table();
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

  it("leaves nothing behind when the table closes mid-fade", async () => {
    const { swap, pictures } = table();
    const done = swap.to("a");
    await tick();
    expect(pictures()).toBe(1);
    swap.stop();
    expect(pictures()).toBe(0);
    fades[0]!();
    await done;
    expect(entered).not.toHaveBeenCalled();
  });

  it("only fades with reduced motion: the new table is there under it and does not move", async () => {
    const { swap, box } = table(true);
    const done = swap.to("a");
    await tick();
    expect(box()!.style.background).toBe("");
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

  it("stays on the layout in use when another one's code cannot be fetched", async () => {
    lists.entries = [...lists.entries, entry("gone", () => Promise.reject(new Error("offline")))];
    const inUse = await lists.entries[0]!.load();
    await chooseTableLayout("a");
    const { swap, drawn, pictures } = table();
    await swap.to("gone");
    expect(currentTableLayout()).toBe(inUse);
    expect(drawn).toHaveLength(0);
    expect(pictures()).toBe(0);
  });
});
