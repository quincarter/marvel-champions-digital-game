// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import {
  chooseTableLayout,
  currentTableLayout,
  DEFAULT_TABLE_LAYOUT_ID,
  tableLayoutAbsent,
} from "../../table-layouts/index.js";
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

/** Closed after each test, as the Board closes its own with the scene: they listen to the page. */
let opened: TableSwap[] = [];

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
  /** The layout last drawn, as `drawn()` reads it. */
  const shown = { layout: {} as BoardLayout, options: {} as Record<string, string> };
  const swap = new TableSwap({
    scene,
    reducedMotion: () => reduced,
    draw: () => {
      drawn.push(currentTableLayout());
    },
    redraw,
    drawn: () => ({ layout: shown.layout, parts }),
    options: () => shown.options,
    endGlide,
  });
  opened.push(swap);
  const box = () => frame.querySelector<HTMLElement>("[data-table-picture]");
  /** The table drawn with its schemes at one end of the villain's mat or the other. */
  const draw = (mirrored: boolean): void => {
    const at = (x: number) => ({ x, y: 0, width: 100, height: 100 });
    shown.layout = {
      formFactor: "desktop",
      viewport: { x: 0, y: 0, width: 1440, height: 900 },
      looseCards: true,
      zones: { threat: at(mirrored ? 900 : 0), villain: at(500) },
    } as unknown as BoardLayout;
    swap.drawn(new Map());
  };
  /** A table with two sides drawn with the sides' own cards as the player picked. */
  const drawCards = (mode: string): void => {
    shown.options = { characterCard: mode };
    shown.layout = {
      formFactor: "desktop",
      viewport: { x: 0, y: 0, width: 1440, height: 900 },
      looseCards: true,
      zones: {},
      sides: { hero: { card: { mode } } },
    } as unknown as BoardLayout;
    swap.drawn(new Map());
  };
  const boxes = () => frame.querySelectorAll("[data-table-picture]").length;
  return {
    swap,
    drawn,
    box,
    boxes,
    draw,
    drawCards,
    camera,
    pictures: () => frame.querySelectorAll("canvas").length - 1,
  };
}

const parts: TableParts = new Map([["hand", []]]);
const ended = vi.fn();
const redraw = vi.fn();
const endGlide = vi.fn();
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
  for (const swap of opened) swap.stop();
  opened = [];
  vi.useRealTimers();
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

  it("draws card art that arrives during the fade before the new table comes in", async () => {
    const { swap } = table();
    const draw = vi.fn(() => swap.redrawn());
    const done = swap.to("a");
    await tick();
    swap.drawWhenStill(draw);
    swap.update();
    expect(draw).not.toHaveBeenCalled();
    fades[0]!();
    await done;
    expect(draw).toHaveBeenCalledTimes(1);
    expect(draw.mock.invocationCallOrder[0]).toBeLessThan(entered.mock.invocationCallOrder[0]!);
    // The way in was not cut short by it.
    expect(ended).not.toHaveBeenCalled();
  });

  it("keeps card art that arrives during the way in until it is over, and draws it once", async () => {
    const { swap } = table();
    const draw = vi.fn();
    const done = swap.to("a");
    await tick();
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

  const pressOn = (element: HTMLElement) => element.dispatchEvent(new Event("pointerdown", { bubbles: true }));

  it.each([
    ["mid-fade", false],
    ["during the way in", true],
  ])("ends at a press %s, which reaches nothing else", async (_when, entering) => {
    const { swap, box } = table();
    const outside = vi.fn();
    const done = swap.to("a");
    await tick();
    const shield = box()!;
    shield.parentElement!.addEventListener("pointerdown", outside);
    if (entering) {
      fades[0]!();
      await done;
      // The picture is gone, and its box still takes the presses.
      expect(shield.parentElement).not.toBeNull();
    }
    pressOn(shield);
    expect(outside).not.toHaveBeenCalled();
    expect(ended).toHaveBeenCalledTimes(entering ? 1 : 0);
    // It stays until the press lifts, so the release lands on it too.
    expect(shield.parentElement).not.toBeNull();
    // The new table is in sight while the press is still down.
    expect(shield.childElementCount).toBe(0);
    expect(shield.style.background).toBe("");
    dispatchEvent(new Event("pointerup"));
    await tick();
    expect(shield.parentElement).toBeNull();
    fades[0]!();
    await done;
    expect(entered).toHaveBeenCalledTimes(entering ? 1 : 0);
  });

  it("lets the release of a press begun before the box go where it was going", async () => {
    const { swap, box } = table();
    const outside = vi.fn();
    void swap.to("a");
    await tick();
    const shield = box()!;
    const releases = ["pointerup", "mouseup", "touchend", "click"];
    for (const type of releases) shield.parentElement!.addEventListener(type, outside);
    for (const type of releases) shield.dispatchEvent(new Event(type, { bubbles: true }));
    expect(outside).toHaveBeenCalledTimes(releases.length);
    pressOn(shield);
    for (const type of releases) shield.dispatchEvent(new Event(type, { bubbles: true }));
    expect(outside).toHaveBeenCalledTimes(releases.length);
  });

  it("takes its box away when the table closes with a press still held on it", async () => {
    const { swap, pictures, box } = table();
    void swap.to("a");
    await tick();
    pressOn(box()!);
    swap.stop();
    expect(box()).toBeNull();
    expect(pictures()).toBe(0);
  });

  it.each([
    [
      "it is over",
      (swap: TableSwap) => {
        const now = vi.spyOn(performance, "now").mockReturnValue(performance.now() + 2000);
        swap.update();
        swap.update();
        now.mockRestore();
      },
      1,
    ],
    ["a press ends it", (swap: TableSwap) => void swap.press(), 1],
    ["the table is drawn again anyway", (swap: TableSwap) => swap.redrawn(), 0],
    ["the table closes", (swap: TableSwap) => swap.stop(), 0],
  ])("draws the table once more after the way in, when %s: %#", async (_when, over, times) => {
    const { swap } = table();
    const done = swap.to("a");
    await tick();
    fades[0]!();
    await done;
    expect(redraw).not.toHaveBeenCalled();
    over(swap);
    expect(redraw).toHaveBeenCalledTimes(times);
  });

  it("says a layout is late while what its ground needs is still on its way", async () => {
    vi.useFakeTimers();
    let arrive = (): void => {};
    const prepare = () => new Promise<void>((resolve) => (arrive = resolve));
    lists.entries.push(entry("heavy", async () => ({ ...layout(), prepare })));
    const { swap } = table();
    void swap.to("heavy");
    await vi.advanceTimersByTimeAsync(400);
    expect(tableLayoutAbsent("heavy")).toBe("late");
    swap.stop();
    arrive();
    await vi.advanceTimersByTimeAsync(0);
    expect(tableLayoutAbsent("heavy")).toBeNull();
    vi.useRealTimers();
  });

  it("spends a key or pad press on a switch under way, and not on a table at rest", async () => {
    const { swap, box } = table();
    expect(swap.press()).toBe(false);
    const done = swap.to("a");
    await tick();
    fades[0]!();
    await done;
    expect(swap.press()).toBe(true);
    expect(ended).toHaveBeenCalledTimes(1);
    expect(box()).toBeNull();
    expect(swap.press()).toBe(false);
  });

  it("takes its box away once the way in is over", async () => {
    const { swap, box } = table();
    const done = swap.to("a");
    await tick();
    fades[0]!();
    await done;
    swap.update();
    expect(box()).not.toBeNull();
    const now = vi.spyOn(performance, "now").mockReturnValue(performance.now() + 2000);
    swap.update();
    now.mockRestore();
    expect(box()).toBeNull();
  });

  it("gives the presses back as soon as a shorter way in is over", async () => {
    lists.entries.push(
      entry("short", async () => ({ ...layout(), enter: () => Object.assign(() => {}, { durationMs: 360 }) })),
    );
    const { swap, box } = table();
    const done = swap.to("short");
    await tick();
    fades[0]!();
    await done;
    const now = vi.spyOn(performance, "now").mockReturnValue(performance.now() + 500);
    swap.update();
    now.mockRestore();
    expect(box()).toBeNull();
  });

  it("ends where it is when the tab is hidden, which has no frames to move in", async () => {
    const { swap, box } = table();
    const done = swap.to("a");
    await tick();
    fades[0]!();
    await done;
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    hidden.mockRestore();
    expect(ended).toHaveBeenCalledTimes(1);
    expect(box()).toBeNull();
  });

  it("has the ground ready before it draws the new table", async () => {
    let ready = false;
    let arrive = (): void => {};
    const prepare = () => new Promise<void>((resolve) => (arrive = () => ((ready = true), resolve())));
    lists.entries.push(entry("c", async () => ({ ...layout(), prepare })));
    const { swap, drawn } = table();
    const done = swap.to("c");
    await tick();
    expect(drawn).toHaveLength(0);
    arrive();
    await tick();
    expect(ready && drawn.length).toBe(1);
    fades[0]!();
    await done;
  });

  it("does not bring the table in again when the layout on it is picked again", async () => {
    // A layout's `load` makes a fresh one each time.
    lists.entries.push(entry("fresh", async () => layout()));
    const { swap, drawn } = table();
    const done = swap.to("fresh");
    await tick();
    fades[0]!();
    await done;
    await swap.to("fresh");
    expect(drawn).toHaveLength(1);
    expect(entered).toHaveBeenCalledTimes(1);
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

  it("brings that layout in once there is a connection, unless another was picked since", async () => {
    let online = false;
    const back = layout();
    lists.entries.push(entry("gone", () => (online ? Promise.resolve(back) : Promise.reject(new Error("offline")))));
    const { swap } = table();
    await swap.to("gone");
    const other = swap.to("a");
    await tick();
    fades[0]!();
    await other;
    online = true;
    dispatchEvent(new Event("online"));
    await tick();
    expect(currentTableLayout()).not.toBe(back);
    online = false;
    await swap.to("gone");
    online = true;
    dispatchEvent(new Event("online"));
    await tick();
    expect(currentTableLayout()).toBe(back);
  });
});

describe("cards sliding as a mat turns round", () => {
  const slid = () => {
    const made = table();
    made.draw(false);
    made.draw(true);
    return made;
  };

  it("shields the table with an empty box and names its sound", () => {
    const made = table();
    const cue = vi.fn();
    made.swap.onCue = cue;
    made.draw(false);
    expect(made.box()).toBeNull();
    made.draw(true);
    expect(made.box()!.childElementCount).toBe(0);
    expect(cue.mock.calls).toEqual([["mat-ends-swap"]]);
  });

  it.each([
    ["a press ends it", 1, (made: ReturnType<typeof table>) => void made.swap.press()],
    ["it changes back partway", 1, (made: ReturnType<typeof table>) => made.draw(false)],
    ["the table closes", 1, (made: ReturnType<typeof table>) => made.swap.stop()],
    [
      "it is over in its own time",
      0,
      (made: ReturnType<typeof table>) => {
        const now = vi.spyOn(performance, "now").mockReturnValue(performance.now() + 2000);
        made.swap.update();
        now.mockRestore();
      },
    ],
  ])("cuts its sound short, or not, when %s: %i", (_when, times, over) => {
    const made = table();
    const hush = vi.fn();
    made.swap.onCue = () => hush;
    made.draw(false);
    made.draw(true);
    expect(hush).not.toHaveBeenCalled();
    over(made);
    expect(hush).toHaveBeenCalledTimes(times);
  });

  it("ends at a pointer press, which is spent, and takes the box away", async () => {
    const { box } = slid();
    const shield = box()!;
    const outside = vi.fn();
    shield.parentElement!.addEventListener("pointerdown", outside);
    shield.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(outside).not.toHaveBeenCalled();
    expect(redraw).toHaveBeenCalledTimes(1);
    dispatchEvent(new Event("pointerup"));
    await tick();
    expect(box()).toBeNull();
  });

  it("ends at a key press, which is spent, and takes the box away", () => {
    const { swap, box } = slid();
    expect(swap.press()).toBe(true);
    expect(box()).toBeNull();
    expect(redraw).toHaveBeenCalledTimes(1);
    expect(swap.press()).toBe(false);
  });

  it("draws the table once more when it is down", () => {
    const { swap, box } = slid();
    const now = vi.spyOn(performance, "now").mockReturnValue(performance.now() + 2000);
    swap.update();
    swap.update();
    now.mockRestore();
    expect(redraw).toHaveBeenCalledTimes(1);
    expect(box()).toBeNull();
  });

  it("leaves nothing when the table closes mid-slide, and slides nothing into the next game", () => {
    const { swap, box, draw } = slid();
    swap.stop();
    expect(box()).toBeNull();
    expect(redraw).not.toHaveBeenCalled();
    draw(false);
    expect(box()).toBeNull();
    expect(swap.press()).toBe(false);
  });

  it("leaves no box of its own when one begins while a switch is waiting to start", async () => {
    const { swap, draw, boxes, pictures } = table();
    draw(false);
    const done = swap.to("a");
    draw(true);
    expect(boxes()).toBe(1);
    await tick();
    expect(boxes()).toBe(1);
    expect(pictures()).toBe(1);
    fades[0]!();
    await done;
    swap.stop();
    expect(boxes()).toBe(0);
  });
});

describe("the sides' own cards put elsewhere", () => {
  it("slides without a sound, and a press puts them and the cards that glide along in place", () => {
    const { swap, drawCards, boxes } = table();
    const cue = vi.fn(() => () => {});
    swap.onCue = cue;
    drawCards("shown");
    expect(boxes()).toBe(0);
    drawCards("tucked");
    expect(boxes()).toBe(1);
    expect(cue).not.toHaveBeenCalled();
    expect(swap.press()).toBe(true);
    expect(endGlide).toHaveBeenCalledTimes(1);
    expect(endGlide.mock.invocationCallOrder[0]).toBeLessThan(redraw.mock.invocationCallOrder[0]!);
    expect(swap.press()).toBe(false);
  });
});

describe("opening a teammate's table", () => {
  /** The layout in use, sliding a peek in. */
  const peeks = async () => {
    const finish = vi.fn();
    lists.entries.push(entry("peeks", async () => ({ ...layout(), opensPeek: () => finish })));
    await chooseTableLayout("peeks");
    return finish;
  };

  it.each([
    ["a press", (swap: TableSwap) => expect(swap.press()).toBe(true)],
    ["another redraw", (swap: TableSwap) => swap.redrawn()],
    ["the table closing", (swap: TableSwap) => swap.stop()],
  ])("opens at once and is ended by %s, once", async (_what, interrupt) => {
    const finish = await peeks();
    const { swap } = table();
    const open = vi.fn();
    await swap.peek(open);
    expect(open).toHaveBeenCalledTimes(1);
    expect(finish).not.toHaveBeenCalled();
    interrupt(swap);
    expect(finish).toHaveBeenCalledTimes(1);
    expect(swap.press()).toBe(false);
  });

  it("opens nothing once the table has closed", async () => {
    await peeks();
    const { swap } = table();
    const open = vi.fn();
    const done = swap.peek(open);
    swap.stop();
    await done;
    expect(open).not.toHaveBeenCalled();
  });
});
