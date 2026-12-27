// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { chooseTableLayout, currentTableLayout, DEFAULT_TABLE_LAYOUT_ID } from "../../table-layouts/index.js";
import type { TableLayout, TableLayoutEntry } from "../../table-layouts/table-layout.js";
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
      return {} as BoardLayout;
    },
  });
  const box = () => frame.querySelector<HTMLElement>("[data-table-picture]");
  return { swap, drawn, box, camera, pictures: () => frame.querySelectorAll("canvas").length - 1 };
}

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

  it("goes on fading when the table is drawn again", async () => {
    const { swap, camera } = table();
    const done = swap.to("a");
    await tick();
    swap.redrawn();
    expect(camera.alpha).toBe(0);
    fades[0]!();
    await done;
    expect(entered).toHaveBeenCalledTimes(1);
  });

  it("keeps card art that arrives during a switch until it is over, and draws it once", async () => {
    const { swap } = table();
    const draw = vi.fn();
    const done = swap.to("a");
    await tick();
    swap.drawWhenStill(draw);
    swap.update();
    fades[0]!();
    await done;
    swap.drawWhenStill(draw);
    swap.update();
    expect(draw).not.toHaveBeenCalled();
    const now = vi.spyOn(performance, "now").mockReturnValue(performance.now() + 2000);
    swap.update();
    swap.update();
    expect(draw).toHaveBeenCalledTimes(1);
    swap.drawWhenStill(draw);
    expect(draw).toHaveBeenCalledTimes(2);
    now.mockRestore();
  });

  it.each([
    ["another redraw has shown it", (swap: TableSwap) => swap.redrawn()],
    ["the table has closed", (swap: TableSwap) => swap.stop()],
  ])("draws nothing late once %s", async (_when, interrupt) => {
    const { swap } = table();
    const draw = vi.fn();
    void swap.to("a");
    await tick();
    swap.drawWhenStill(draw);
    interrupt(swap);
    // The switch is long over, so only the interruption can have kept the draw away.
    fades[0]!();
    await tick();
    const now = vi.spyOn(performance, "now").mockReturnValue(performance.now() + 2000);
    swap.update();
    now.mockRestore();
    expect(draw).not.toHaveBeenCalled();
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
    ["the table is drawn again", (swap: TableSwap) => swap.redrawn()],
    ["another layout is picked", (swap: TableSwap) => void swap.to("b")],
  ])("ends an entrance under way, once, when %s", async (_when, interrupt) => {
    const { swap } = table();
    const done = swap.to("a");
    await tick();
    fades[0]!();
    await done;
    expect(ended).not.toHaveBeenCalled();
    interrupt(swap);
    swap.redrawn();
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it("sounds as the old table starts to go, and lets the sound play out over the way in", async () => {
    const { swap } = table();
    const hush = vi.fn();
    swap.onCue = vi.fn(() => hush);
    const done = swap.to("a");
    expect(swap.onCue).not.toHaveBeenCalled();
    await tick();
    expect(vi.mocked(swap.onCue).mock.calls).toEqual([["layout-switch"]]);
    // A redraw under the fade does not end it.
    swap.redrawn();
    fades[0]!();
    await done;
    expect(entered).toHaveBeenCalledTimes(1);
    expect(hush).not.toHaveBeenCalled();
  });

  it.each([
    ["the table closes mid-fade", false, (swap: TableSwap) => swap.stop()],
    ["another layout is picked mid-fade", false, (swap: TableSwap) => void swap.to("b")],
    ["a redraw ends the way in", true, (swap: TableSwap) => swap.redrawn()],
  ])("cuts the sound short, once, when %s", async (_when, faded, interrupt) => {
    const { swap } = table();
    const hush = vi.fn();
    swap.onCue = () => hush;
    const done = swap.to("a");
    await tick();
    if (faded) {
      fades[0]!();
      await done;
    }
    interrupt(swap);
    expect(hush).toHaveBeenCalledTimes(1);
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

  it("only fades with reduced motion: no sound, and the new table is there under it and does not move", async () => {
    const { swap, box } = table(true);
    const cue = vi.fn(() => () => {});
    swap.onCue = cue;
    const done = swap.to("a");
    await tick();
    expect(box()!.style.background).toBe("");
    expect(animate).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(animate.mock.calls)).not.toContain("transform");
    fades[0]!();
    await done;
    expect(entered).not.toHaveBeenCalled();
    expect(cue).not.toHaveBeenCalled();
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
