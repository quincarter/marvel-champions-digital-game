/**
 * Settings > Display > Screen > Performance test, with a game open: how fast this device draws each table layout, for a
 * player whose game stutters to run and report. It needs no address bar and no keyboard, since the desktop app in
 * Steam's gaming mode has neither.
 *
 * For each layout, on the game in play, it draws every frame for a few seconds (a still table is otherwise drawn only
 * now and then, `ui/idle-render.ts`, which hides what an animation costs), then rebuilds the whole table a few times, as
 * a move does. With Couch mode on, the player's own layout is measured once more without it. The times are between the
 * game's own draws, by the clock: they show script and drawing that run late, and a compositor that holds the page back.
 *
 * It sends the game no commands and saves no setting: layout and Couch mode are changed underneath the settings and put
 * back, also when the table closes part way.
 */
import type Phaser from "phaser";
import { languageNow, t } from "../i18n/translate.js";
import { knownGraphicsMode, readGraphicsMode } from "../platform/graphics-mode.js";
import { applyScreenSettings } from "../platform/screen-settings.js";
import { appSession } from "../session.js";
import { chooseTableLayout, currentTableLayout, TABLE_LAYOUTS, tableLayoutInUse } from "../table-layouts/index.js";
import { holdRenderCheck } from "../ui/idle-render.js";
import { realDrawingBufferSize } from "../ui/render-scale.js";
import { probeWebgl } from "../ui/startup-watchdog.js";
import { copyText } from "../ui/report-export.js";
import { CLIENT_VERSION } from "../version.js";
import { runningInLinuxDesktopApp } from "../platform/linux-desktop.js";
import { deliverTextFile } from "../save-data/file-transfer.js";
import { frameTimesOf, medianOf, refreshRateOf } from "../view/frame-times.js";
import { frameRateLabels } from "../view/settings-rows.js";
import type { EndTurnConfirmData } from "./end-turn-confirm.js";
import { SCENES } from "./keys.js";
import { holdAllInput, lockInput, releaseInput, silenceInput } from "./overlay/silenced-input.js";

const SETTLE_MS = 1200;
const DRAW_MS = 2500;
const REBUILDS = 5;
const REBUILD_EVERY_MS = 300;

/** Waits, or returns at once when the table closes. */
function wait(ms: number, closed: AbortSignal): Promise<void> {
  return new Promise((done) => {
    if (closed.aborted) return done();
    const end = (): void => {
      clearTimeout(timer);
      closed.removeEventListener("abort", end);
      done();
    };
    const timer = setTimeout(end, ms);
    closed.addEventListener("abort", end);
  });
}

/** The times between the game's own draws while `work` runs, so that a frame rate cap shows as what it is. */
async function gapsDuring(game: Phaser.Game, work: () => Promise<void>): Promise<readonly number[]> {
  const gaps: number[] = [];
  // From the start, so that work done before the first draw counts toward that frame.
  let last = performance.now();
  const drawn = (): void => {
    const now = performance.now();
    gaps.push(now - last);
    last = now;
  };
  game.events.on("postrender", drawn);
  try {
    await work();
  } finally {
    game.events.off("postrender", drawn);
  }
  return gaps;
}

/** How often the screen takes a new picture: the page is called that often while nothing holds it up. */
async function screenRate(closed: AbortSignal): Promise<number> {
  const calls: number[] = [];
  let id = requestAnimationFrame(function next(now) {
    calls.push(now);
    id = requestAnimationFrame(next);
  });
  await wait(SETTLE_MS, closed);
  cancelAnimationFrame(id);
  return refreshRateOf(calls);
}

/** Draws the table anew: the board does so whenever its size is said to have changed. */
function rebuild(game: Phaser.Game): number {
  const { scale } = game;
  const start = performance.now();
  scale.emit("resize", scale.gameSize, scale.baseSize, scale.displaySize, scale.width, scale.height);
  return performance.now() - start;
}

/** Saves the result as a text file; false when it was not saved, the player closing the dialog included. */
function saveResult(result: string): Promise<boolean> {
  return deliverTextFile("marvel-champions-performance.txt", result, "text/plain", {
    title: t("perf.save"),
    filterName: "Text",
    extension: "txt",
  }).then(
    () => true,
    () => false,
  );
}

/** One line of the result: "<layout>: 60 fps, 95% within 17 ms, longest 33 ms. Rebuild 41 ms, longest frame 83 ms." */
async function measure(game: Phaser.Game, name: string, closed: AbortSignal): Promise<string> {
  rebuild(game);
  await wait(SETTLE_MS, closed);
  const release = holdRenderCheck();
  try {
    const drawn = frameTimesOf(await gapsDuring(game, () => wait(DRAW_MS, closed)));
    const script: number[] = [];
    const rebuilt = frameTimesOf(
      await gapsDuring(game, async () => {
        for (let i = 0; i < REBUILDS && !closed.aborted; i++) {
          script.push(rebuild(game));
          await wait(REBUILD_EVERY_MS, closed);
        }
      }),
    );
    const { fps, p95, worst } = drawn;
    return t("perf.line", { name, fps, p95, worst, rebuild: medianOf(script), rebuildWorst: rebuilt.worst });
  } finally {
    release();
  }
}

/** The graphics card, where the browser names it: WebKit says "Apple GPU" for every card, on Linux too. */
function rendererName(): string {
  const name = probeWebgl()?.renderer;
  return !name || (name === "Apple GPU" && runningInLinuxDesktopApp()) ? "WebGL" : name;
}

async function deviceLine(game: Phaser.Game, hz: number): Promise<string> {
  const { settings } = appSession();
  const gl = (game.renderer as { gl?: WebGLRenderingContext }).gl;
  const buffer = realDrawingBufferSize() ?? game.canvas;
  const shell = knownGraphicsMode() ?? (await readGraphicsMode());
  const accelerated = shell ? shell.active : gl !== undefined;
  return [
    `${Math.round(screen.width * devicePixelRatio)}x${Math.round(screen.height * devicePixelRatio)}, ${hz} Hz`,
    `${t("perf.drawn")} ${buffer.width}x${buffer.height}`,
    `${t("settings.couchMode.title")} ${settings.couchMode === "off" ? t("settings.optionOff") : settings.couchMode}`,
    `${t("settings.hardwareAcceleration.title")} ${accelerated ? t("settings.toggleOn") : t("settings.toggleOff")}${shell?.fromEnv ? ` (${shell.fromEnv})` : ""}`,
    `${t("settings.frameRate.title")} ${frameRateLabels()[settings.frameRate]}`,
    gl ? rendererName() : "Canvas",
    ...(shell?.webkit ? [`WebKit ${shell.webkit}`] : []),
    ...(shell?.gameMode ? [t("perf.gameMode")] : []),
    CLIENT_VERSION,
  ].join(" · ");
}

/** Keys and pad never reach the page while the test runs; the note over the table takes the pointer. */
function holdKeys(): () => void {
  const stop = (event: Event): void => {
    event.stopImmediatePropagation();
    event.preventDefault();
  };
  const kinds = ["keydown", "keyup"] as const;
  for (const kind of kinds) window.addEventListener(kind, stop, { capture: true });
  return () => {
    for (const kind of kinds) window.removeEventListener(kind, stop, { capture: true });
  };
}

let running = false;

/** Runs the test on the open table, then shows the result with a button that copies it. */
export async function runPerformanceTest(board: Phaser.Scene): Promise<void> {
  if (running) return;
  running = true;
  const { game } = board;
  const closing = new AbortController();
  const closed = closing.signal;
  const close = (): void => closing.abort();
  board.events.once("shutdown", close);
  const note = document.createElement("div");
  note.setAttribute("role", "status");
  // Over everything and taking every press, so that nobody plays a card into the middle of a measurement.
  note.style.cssText =
    "position:fixed;inset:0;z-index:20;display:grid;place-items:end center;padding:24px;cursor:progress;" +
    "font:600 18px/1.4 system-ui,sans-serif;color:#fff;text-shadow:0 0 4px #000,0 0 4px #000";
  document.body.append(note);
  // The pad is polled by each scene. `holdAllInput` stops the ones that start during the test too (a villain phase goes
  // on under it); the leases keep a button still down at the end from reading as a fresh press.
  const silenced = [...silenceInput(board, { where: () => true }), lockInput(board)];
  const releaseAll = holdAllInput();
  const releaseKeys = holdKeys();
  const own = tableLayoutInUse();
  const wanted = appSession().settings.tableLayout;
  const lines: string[] = [];
  const stopped = (error: unknown): void => {
    const line = t("perf.stopped", { reason: error instanceof Error ? error.message : String(error) });
    if (!lines.includes(line)) lines.push(line);
  };
  try {
    const layouts = [...TABLE_LAYOUTS].sort((a, b) => Number(b.id === own) - Number(a.id === own));
    note.textContent = t("perf.running", { name: layouts[0]!.name[languageNow()] });
    lines.push(await deviceLine(game, await screenRate(closed)));
    for (const { id, name } of layouts) {
      if (closed.aborted) break;
      const label = name[languageNow()];
      note.textContent = t("perf.running", { name: label });
      if ((await chooseTableLayout(id)) !== id) continue;
      await currentTableLayout().prepare?.();
      if (closed.aborted) break;
      lines.push(await measure(game, label, closed));
      if (id !== own || appSession().settings.couchMode === "off" || closed.aborted) continue;
      try {
        applyScreenSettings(game, { ...appSession().settings, couchMode: "off" });
        lines.push(await measure(game, t("perf.withoutCouch", { name: label }), closed));
      } finally {
        applyScreenSettings(game, appSession().settings);
      }
    }
  } catch (error) {
    stopped(error);
  } finally {
    // What holds the player out goes first: nothing below may keep them from the game.
    note.remove();
    releaseKeys();
    releaseAll();
    releaseInput(silenced, true);
    board.events.off("shutdown", close);
    running = false;
    // Another of the player's devices may have changed the layout in the meantime (`save-data/synced-settings.ts`).
    const now = appSession().settings.tableLayout;
    await chooseTableLayout(now === wanted ? own : now);
    try {
      if (!closed.aborted) rebuild(game);
    } catch (error) {
      stopped(error);
    }
  }
  if (closed.aborted) return;
  showResult(board, lines.join("\n"));
}

/**
 * The result with its copy button. WebKit refuses a copy asked for by a pad press, so the next try saves a file, which
 * the desktop app's own dialog does for any press.
 */
function showResult(board: Phaser.Scene, result: string, failed = false): void {
  board.scene.launch(SCENES.endTurnConfirm, {
    title: t("perf.title"),
    sentence: failed ? `${t("perf.copyFailed")}\n${result}` : result,
    cancelLabel: t("trophies.close"),
    confirmLabel: failed ? t("perf.save") : t("perf.copy"),
    from: board.scene.key,
    onConfirm: () => {
      const done = failed ? saveResult(result) : copyText(result);
      void done.then((worked) => {
        if (!worked && board.sys.isActive()) showResult(board, result, true);
      });
    },
  } satisfies EndTurnConfirmData);
}
