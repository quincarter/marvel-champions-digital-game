// @vitest-environment happy-dom
import type Phaser from "phaser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const layouts = vi.hoisted(() => ({ inUse: "own", chosen: [] as string[], onChoose: (_id: string): void => {} }));
const screens = vi.hoisted(() => ({ couch: [] as string[] }));
const session = vi.hoisted(() => ({ settings: { couchMode: "250", frameRate: "screen", tableLayout: "own" } }));

vi.mock("../table-layouts/index.js", () => ({
  TABLE_LAYOUTS: ["second", "own", "third"].map((id) => ({ id, name: { en: id, es: id } })),
  tableLayoutInUse: () => layouts.inUse,
  currentTableLayout: () => ({}),
  chooseTableLayout: async (id: string) => {
    layouts.chosen.push(id);
    layouts.inUse = id;
    layouts.onChoose(id);
    return id;
  },
}));
vi.mock("../platform/screen-settings.js", () => ({
  applyScreenSettings: (_game: unknown, settings: { couchMode: string }) => screens.couch.push(settings.couchMode),
}));
vi.mock("../session.js", () => ({ appSession: () => session }));
vi.mock("../ui/idle-render.js", () => ({ holdRenderCheck: () => () => {} }));
vi.mock("../ui/render-scale.js", () => ({ realDrawingBufferSize: () => ({ width: 3840, height: 2160 }) }));
vi.mock("../ui/startup-watchdog.js", () => ({ probeWebgl: () => null }));

const copied = vi.hoisted(() => ({ works: true }));
vi.mock("../ui/report-export.js", () => ({ copyText: async () => copied.works }));

const saved = vi.hoisted(() => [] as string[]);
vi.mock("../save-data/file-transfer.js", () => ({
  deliverTextFile: async (_name: string, text: string) => void saved.push(text),
}));

const { inputOwnedElsewhere } = await import("./board/input.js");
const { runPerformanceTest } = await import("./performance-test.js");

type Listener = (...args: unknown[]) => void;

function emitter() {
  const all = new Map<string, Set<Listener>>();
  const of = (event: string) => all.get(event) ?? all.set(event, new Set()).get(event)!;
  return {
    on: (event: string, fn: Listener) => void of(event).add(fn),
    once: (event: string, fn: Listener) => void of(event).add(fn),
    off: (event: string, fn: Listener) => void of(event).delete(fn),
    emit: (event: string, ...args: unknown[]) => [...of(event)].forEach((fn) => fn(...args)),
  };
}

const sceneInput = () => ({ enabled: true, keyboard: { enabled: true } });
const sys = { isActive: () => true, isPaused: () => false };

function table() {
  const resize = emitter();
  const over = { input: sceneInput(), sys };
  const launch = vi.fn();
  const board = {
    input: sceneInput(),
    sys,
    events: emitter(),
    game: { events: emitter(), scale: resize, canvas: { width: 1, height: 1 }, renderer: {} },
    scene: { key: "Board", launch, manager: { getScenes: () => [board, over] } },
  } as unknown as Phaser.Scene & { events: ReturnType<typeof emitter> };
  return { board, over, launch, resize };
}

/** A key as a player's press reaches the page: whether anything on the page heard it. */
function keyHeard(): boolean {
  const heard = vi.fn();
  document.body.addEventListener("keydown", heard);
  document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  document.body.removeEventListener("keydown", heard);
  return heard.mock.calls.length > 0;
}

const note = (): Element | null => document.querySelector('[role="status"]');

describe("the performance test", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.assign(layouts, { inUse: "own", chosen: [], onChoose: () => {} });
    screens.couch = [];
  });
  afterEach(() => void vi.useRealTimers());

  it("holds every key, pad and pointer off the game while it runs, and gives them back", async () => {
    const { board, over, launch } = table();
    const run = runPerformanceTest(board);
    await vi.advanceTimersByTimeAsync(500);
    // A scene's pad poll stands aside while its input is off (`bindGamepad`).
    expect([board.input.enabled, board.input.keyboard!.enabled, over.input.enabled]).toEqual([false, false, false]);
    expect(keyHeard()).toBe(false);
    // A scene that starts now (a decision in a villain phase going on underneath) takes no pad either.
    const late = {
      ...board,
      input: sceneInput(),
      scene: { manager: { isActive: () => false } },
    } as unknown as Phaser.Scene;
    expect(inputOwnedElsewhere(late)).toBe(true);
    expect(note()).not.toBeNull();
    await vi.advanceTimersByTimeAsync(60_000);
    await run;
    expect([board.input.enabled, board.input.keyboard!.enabled, over.input.enabled]).toEqual([true, true, true]);
    expect(keyHeard()).toBe(true);
    expect(note()).toBeNull();
    expect(inputOwnedElsewhere(late)).toBe(false);
    expect(launch).toHaveBeenCalledOnce();
  });

  it("offers a file when the result could not be copied", async () => {
    copied.works = false;
    const { board, launch } = table();
    const run = runPerformanceTest(board);
    await vi.advanceTimersByTimeAsync(60_000);
    await run;
    const shown = (call: number) => launch.mock.calls[call]![1] as { sentence: string; onConfirm: () => void };
    shown(0).onConfirm();
    await vi.advanceTimersByTimeAsync(0);
    expect(launch).toHaveBeenCalledTimes(2);
    expect(shown(1).sentence.endsWith(shown(0).sentence)).toBe(true);
    expect(shown(1).sentence).not.toBe(shown(0).sentence);
    shown(1).onConfirm();
    await vi.advanceTimersByTimeAsync(0);
    expect(saved).toEqual([shown(0).sentence]);
    expect(launch).toHaveBeenCalledTimes(2);
    copied.works = true;
  });

  it("measures the player's own layout first, once more without Couch mode, and puts both back", async () => {
    const { board, launch } = table();
    const run = runPerformanceTest(board);
    await vi.advanceTimersByTimeAsync(60_000);
    await run;
    expect(layouts.chosen).toEqual(["own", "second", "third", "own"]);
    expect(screens.couch).toEqual(["off", "250"]);
    expect((launch.mock.calls[0]![1] as { sentence: string }).sentence.split("\n")).toHaveLength(5);
  });

  it("leaves the layout another of the player's devices chose meanwhile", async () => {
    const { board } = table();
    const run = runPerformanceTest(board);
    await vi.advanceTimersByTimeAsync(3000);
    session.settings.tableLayout = "third";
    await vi.advanceTimersByTimeAsync(60_000);
    await run;
    session.settings.tableLayout = "own";
    expect(layouts.inUse).toBe("third");
  });

  it("counts what the first rebuild does before its frame is drawn", async () => {
    const { board, launch, resize } = table();
    const { events } = board.game as unknown as { events: ReturnType<typeof emitter> };
    // The second redraw is the first one measured: it takes 300 ms, and is the first thing drawn in its run.
    let redraws = 0;
    let stalled = 0;
    resize.on("resize", () => {
      if (++redraws === 2) stalled = 300;
      events.emit("postrender");
    });
    const real = performance.now.bind(performance);
    const clock = vi.spyOn(performance, "now").mockImplementation(() => real() + stalled);
    const run = runPerformanceTest(board);
    await vi.advanceTimersByTimeAsync(60_000);
    await run;
    clock.mockRestore();
    const line = (launch.mock.calls[0]![1] as { sentence: string }).sentence.split("\n")[1]!;
    expect(line).toMatch(/longest frame 3\d\d ms/);
  });

  it("stops at once when the table closes, and puts the layout and Couch mode back", async () => {
    const { board, launch, resize } = table();
    const run = runPerformanceTest(board);
    await vi.waitFor(() => expect(screens.couch).toEqual(["off"]), { timeout: 20_000, interval: 50 });
    const redraws = vi.fn();
    resize.on("resize", redraws);
    board.events.emit("shutdown");
    // No timer moves on: nothing waits for the rest of the measurement.
    await run;
    expect(screens.couch).toEqual(["off", "250"]);
    expect(layouts.inUse).toBe("own");
    expect(note()).toBeNull();
    expect(redraws).not.toHaveBeenCalled();
    expect(launch).not.toHaveBeenCalled();
  });

  it.each(["own", "second"])("gives the game back and says why when the %s layout fails to draw", async (broken) => {
    const { board, launch, resize } = table();
    resize.on("resize", () => {
      if (layouts.inUse === broken) throw new Error("drawing failed");
    });
    const run = runPerformanceTest(board);
    await vi.advanceTimersByTimeAsync(60_000);
    await run;
    expect((launch.mock.calls[0]![1] as { sentence: string }).sentence).toContain("drawing failed");
    expect(note()).toBeNull();
    expect(keyHeard()).toBe(true);
    expect(board.input.enabled).toBe(true);
    expect(layouts.inUse).toBe("own");
  });
});
