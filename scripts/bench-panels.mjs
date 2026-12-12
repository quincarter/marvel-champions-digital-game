#!/usr/bin/env node
/**
 * Panel-screen benchmark: what a text-panel screen costs while nothing happens (idle) and while a fixed amount of
 * scrolling, hovering and tapping is done on it, so a change to how panels are routed or to when the Phaser loop runs
 * can be compared with a baseline taken before it. `docs/bench/README.md` says what each number means.
 *
 * It builds the e2e client into its own folder (`packages/client/dist-bench`, so it never touches the `dist-e2e/` the
 * Playwright suite serves), serves that build with `vite preview` on its own port, takes the rig's e2e lock
 * (`%TEMP%/mc-e2e.lock`, the one the e2e suite queues on), and for each screen launches a fresh browser (a fresh profile
 * and a fresh set of browser processes), opens the screen, waits until its controls are published and stable, idles,
 * then runs a fixed per-screen sequence of steps.
 *
 * Usage:
 *   node scripts/bench-panels.mjs --profile desktop --out artifacts/bench/desktop.json
 *   node scripts/bench-panels.mjs --profile phone --screens title,pause --idle 20 --loopsleep off
 *
 * Options:
 *   --profile desktop|phone  desktop: Chromium 1920x1080 on the GPU. phone: 412x924 touch, 4x CPU throttling (default desktop)
 *   --screens <list>         Comma list of title,decks,deck-builder,seats,pause (default these), board, board-crowded,
 *                            board-drones (the Phaser table itself, only when named)
 *   --redraw always          Draw every frame, changed or not (`?redraw=always`), to compare what a full frame costs
 *   --idle <seconds>         Idle time per screen (default 60)
 *   --steps <n>              Scroll/hover/tap steps in the active phase (default 40; the work is fixed, the time is not)
 *   --loopsleep on|off|none  Adds `loopsleep=on|off` to every URL (the e2e build keeps the Phaser loop awake unless it is
 *                            `on`); `none` adds nothing. Default on. The report records the request and what was observed.
 *   --gl d3d11|swiftshader   What draws WebGL: the PC's GPU (default), or the CPU, which makes the cost of filling pixels
 *                            and of each draw call visible where a desktop GPU hides it
 *   --repeat <n>             Fresh-browser runs per screen (default 1)
 *   --out <path>             JSON report (default artifacts/bench/<profile>-<date>.json)
 *   --port <n>               Preview port (default 5196)
 *   --no-build               Reuse packages/client/dist-bench; the report says whether it matches this checkout
 *   --no-lock                Do not take the e2e lock (only when nothing else runs)
 *   --headed                 A visible window instead of headless
 */

import { chromium } from "playwright";
import { spawn, spawnSync } from "node:child_process";
import { mkdir, open, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const SCREENS = {
  title: { query: "", scene: "Title", toggle: null },
  decks: { query: "screen=decks&unlock=all", scene: "Decks", toggle: "filters-toggle" },
  "deck-builder": { query: "screen=deck-builder&unlock=all", scene: "DeckBuilder", toggle: "type:ally" },
  seats: { query: "screen=seats&unlock=all", scene: "Seats", toggle: "hero-chip:aspect:aggression" },
  pause: { query: "screen=pause&unlock=all", scene: "PauseOverlay", toggle: "keyword:exhausted" },
};
/**
 * The table, drawn by Phaser itself: what a Phaser upgrade or a change to how the table draws can slow down. The Board
 * publishes no control list, so these are ready once the scene is active, and a step hovers a fixed grid of points
 * (desktop) or swipes the hand row (phone), the same on every build.
 */
const TABLE_SCREENS = {
  board: { query: "screen=board&fixture=abilities&unlock=all", scene: "Board", toggle: null, table: true },
  "board-crowded": { query: "screen=board&fixture=crowded&unlock=all", scene: "Board", toggle: null, table: true },
  "board-drones": { query: "screen=board&fixture=drones&unlock=all", scene: "Board", toggle: null, table: true },
};
const ALL_SCREENS = { ...SCREENS, ...TABLE_SCREENS };
const PROFILES = {
  desktop: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, touch: false, cpuThrottle: 1 },
  phone: { viewport: { width: 412, height: 924 }, deviceScaleFactor: 2.625, touch: true, cpuThrottle: 4 },
};
const GL_ARGS = {
  d3d11: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"],
  swiftshader: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
};
const BUILD_ARGS = ["build", "--mode", "e2e", "--outDir", "dist-bench", "--emptyOutDir"];

function parse(argv) {
  const o = {
    profile: "desktop",
    screens: Object.keys(SCREENS),
    idle: 60,
    steps: 40,
    loopsleep: "on",
    redraw: "changed",
    gl: "d3d11",
    repeat: 1,
    port: 5196,
    build: true,
    lock: true,
    headed: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--") continue;
    if (a === "--no-build") o.build = false;
    else if (a === "--no-lock") o.lock = false;
    else if (a === "--headed") o.headed = true;
    else if (a.startsWith("--")) {
      const v = argv[++i];
      if (v === undefined) throw new Error(`Missing value for ${a}`);
      if (a === "--profile") o.profile = v;
      else if (a === "--screens") o.screens = v.split(",").map((s) => s.trim());
      else if (a === "--idle") o.idle = Number(v);
      else if (a === "--steps") o.steps = Number(v);
      else if (a === "--loopsleep") o.loopsleep = v;
      else if (a === "--redraw") o.redraw = v;
      else if (a === "--gl") o.gl = v;
      else if (a === "--repeat") o.repeat = Number(v);
      else if (a === "--out") o.out = v;
      else if (a === "--port") o.port = Number(v);
      else throw new Error(`Unknown option ${a}`);
    } else throw new Error(`Unknown argument ${a}`);
  }
  if (!PROFILES[o.profile]) throw new Error("--profile must be desktop or phone");
  if (!["on", "off", "none"].includes(o.loopsleep)) throw new Error("--loopsleep must be on, off or none");
  if (!GL_ARGS[o.gl]) throw new Error("--gl must be d3d11 or swiftshader");
  if (!["changed", "always"].includes(o.redraw)) throw new Error("--redraw must be changed or always");
  for (const s of o.screens) {
    if (!ALL_SCREENS[s]) throw new Error(`Unknown screen ${s} (${Object.keys(ALL_SCREENS).join(", ")})`);
  }
  o.out ??= `artifacts/bench/${o.profile}-${new Date().toISOString().slice(0, 10)}.json`;
  return o;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const round = (n) => Math.round(n * 100) / 100;
const windows = process.platform === "win32";
const repoDir = path.resolve(import.meta.dirname, "..");
const clientDir = path.join(repoDir, "packages/client");
const vite = path.join(clientDir, "node_modules/vite/bin/vite.js");
const distDir = path.join(clientDir, "dist-bench");
const lockFile = path.join(os.tmpdir(), "mc-e2e.lock");

const git = (...args) => spawnSync("git", args, { cwd: repoDir, encoding: "utf8" }).stdout.trim();
const checkout = () => ({ sha: git("rev-parse", "HEAD"), dirty: git("status", "--porcelain", "-uno") !== "" });

/** The rig's e2e lock: wait (30 s polls) until it can be created, so an e2e run and this never overlap. */
async function takeLock() {
  const token = `bench-${process.pid}`;
  for (;;) {
    try {
      const handle = await open(lockFile, "wx");
      await handle.writeFile(token);
      await handle.close();
      return token;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      console.error(`[bench] e2e lock held; waiting`);
      await sleep(30000);
    }
  }
}
const releaseLock = async (token) => {
  if ((await readFile(lockFile, "utf8").catch(() => "")) === token) await rm(lockFile, { force: true });
};

async function build() {
  const r = spawnSync(process.execPath, [vite, ...BUILD_ARGS], { stdio: "inherit", cwd: clientDir });
  if (r.status !== 0) throw new Error("build failed");
  await writeFile(
    path.join(distDir, "bench-build.json"),
    JSON.stringify({ ...checkout(), builtAt: new Date().toISOString() }),
  );
}

async function provenance(o) {
  const now = checkout();
  const built = JSON.parse(await readFile(path.join(distDir, "bench-build.json"), "utf8").catch(() => "null"));
  const buildId = (await readFile(path.join(distDir, "e2e-build.json"), "utf8").catch(() => "null")) ?? null;
  return {
    checkout: now,
    build: built,
    reusedBuild: !o.build,
    buildMatchesCheckout: !!built && built.sha === now.sha && built.dirty === now.dirty && !now.dirty,
    buildMode: "e2e",
    buildArgs: BUILD_ARGS,
    buildId: buildId && JSON.parse(buildId),
    launchArgs: GL_ARGS[o.gl],
    node: process.version,
    machine: `${os.cpus()[0]?.model ?? "?"}, ${os.cpus().length} threads`,
  };
}

async function startServer(port) {
  const args = [vite, "preview", "--mode", "e2e", "--outDir", "dist-bench", "--port", String(port), "--strictPort"];
  const child = spawn(process.execPath, args, { stdio: "ignore", cwd: clientDir });
  const disk = await readFile(path.join(distDir, "e2e-build.json"), "utf8");
  for (let i = 0; i < 60; i += 1) {
    if (child.exitCode !== null) throw new Error(`preview exited with ${child.exitCode} (port ${port} in use?)`);
    try {
      const res = await fetch(`http://localhost:${port}/e2e-build.json`);
      if (res.ok) {
        if ((await res.text()) !== disk) throw new Error(`port ${port} serves a different build than dist-bench`);
        return child;
      }
    } catch (error) {
      if (String(error.message).includes("different build")) throw error;
    }
    await sleep(500);
  }
  child.kill();
  throw new Error(`preview did not come up on ${port}`);
}
const stopServer = (child) => {
  if (windows) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  else child.kill();
};

/**
 * Injected before the app runs. `raf` is every requestAnimationFrame callback on the page (Phaser's, Lit's, anything);
 * `steps` is Phaser's own loop tick (`game.events` `step`), `draws` the frames it actually drew (`postrender`).
 */
const INIT = () => {
  const w = window;
  w.__bench = { raf: 0, steps: 0, draws: 0, longTasks: 0, longTaskMs: 0, hooked: false, frames: [], gpu: [] };
  let drawStart = 0;
  let glCalls = 0;
  let uploads = 0;
  /** Counts the draw calls and texture uploads of each drawn frame, and times it on the GPU where the browser can. */
  const watchGl = (gl) => {
    for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) {
      const own = gl[name];
      if (!own) continue;
      gl[name] = function (...args) {
        glCalls += 1;
        return own.apply(this, args);
      };
    }
    for (const name of ["texImage2D", "texSubImage2D"]) {
      const own = gl[name];
      gl[name] = function (...args) {
        uploads += 1;
        return own.apply(this, args);
      };
    }
    const two = gl.getExtension("EXT_disjoint_timer_query_webgl2");
    const one = two ? null : gl.getExtension("EXT_disjoint_timer_query");
    if (!two && !one) return null;
    const ext = two ?? one;
    const api = two
      ? {
          create: () => gl.createQuery(),
          begin: (q) => gl.beginQuery(ext.TIME_ELAPSED_EXT, q),
          end: () => gl.endQuery(ext.TIME_ELAPSED_EXT),
          ready: (q) => gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE),
          result: (q) => gl.getQueryParameter(q, gl.QUERY_RESULT),
          free: (q) => gl.deleteQuery(q),
        }
      : {
          create: () => ext.createQueryEXT(),
          begin: (q) => ext.beginQueryEXT(ext.TIME_ELAPSED_EXT, q),
          end: () => ext.endQueryEXT(ext.TIME_ELAPSED_EXT),
          ready: (q) => ext.getQueryObjectEXT(q, ext.QUERY_RESULT_AVAILABLE_EXT),
          result: (q) => ext.getQueryObjectEXT(q, ext.QUERY_RESULT_EXT),
          free: (q) => ext.deleteQueryEXT(q),
        };
    const pending = [];
    return {
      begin() {
        const q = api.create();
        pending.push(q);
        api.begin(q);
      },
      end: () => api.end(),
      poll() {
        const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
        while (pending.length && api.ready(pending[0])) {
          const q = pending.shift();
          if (!disjoint) w.__bench.gpu.push(api.result(q) / 1e6);
          api.free(q);
        }
      },
    };
  };
  const raf = w.requestAnimationFrame.bind(w);
  w.requestAnimationFrame = (cb) =>
    raf((t) => {
      w.__bench.raf += 1;
      cb(t);
    });
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        w.__bench.longTasks += 1;
        w.__bench.longTaskMs += e.duration;
      }
    }).observe({ type: "longtask", buffered: true });
  } catch {
    // no longtask support
  }
  const hook = setInterval(() => {
    const g = w.__mcGame;
    if (!g || !g.events) return;
    g.events.on("step", () => {
      w.__bench.steps += 1;
    });
    let timer = null;
    let watched = null;
    g.events.on("prerender", () => {
      const gl = g.renderer?.gl;
      if (gl && gl !== watched) {
        watched = gl;
        timer = watchGl(gl);
      }
      glCalls = 0;
      uploads = 0;
      timer?.poll();
      timer?.begin();
      drawStart = performance.now();
    });
    g.events.on("postrender", () => {
      const ms = performance.now() - drawStart;
      timer?.end();
      w.__bench.draws += 1;
      w.__bench.frames.push([ms, glCalls, uploads]);
    });
    w.__bench.hooked = true;
    clearInterval(hook);
  }, 1);
  w.__benchReset = () => {
    for (const k of ["raf", "steps", "draws", "longTasks", "longTaskMs"]) w.__bench[k] = 0;
    w.__bench.frames = [];
    w.__bench.gpu = [];
  };
  /** The screen's published controls, usable by a player: the scene is active and its stop list is non-empty. */
  w.__benchStops = (scene) => {
    const g = w.__mcGame;
    const active = (g?.scene.scenes ?? []).some((s) => s.sys.settings.key === scene && s.sys.isActive());
    const stops = active ? (w.__mcFocusRoutes?.[scene]?.() ?? []) : [];
    return { active, stops: stops.map((s) => ({ key: s.key, rect: s.rect, disabled: !!s.disabled })) };
  };
  w.__benchScene = () =>
    (w.__mcGame?.scene.scenes ?? []).filter((s) => s.sys.isActive()).map((s) => s.sys.settings.key);
  /** The scrollable element under a point, through shadow roots, and its scrollTop. */
  w.__benchScroller = (x, y) => {
    let el = document.elementFromPoint(x, y);
    while (el?.shadowRoot) {
      const inner = el.shadowRoot.elementFromPoint(x, y);
      if (!inner || inner === el) break;
      el = inner;
    }
    for (let e = el; e; e = e.parentElement ?? e.getRootNode().host) {
      if (e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)) {
        return { top: e.scrollTop, max: e.scrollHeight - e.clientHeight };
      }
    }
    return null;
  };
  w.__benchRenderer = () => {
    const gl = w.__mcGame?.renderer?.gl;
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null;
  };
};

const metricsOf = async (cdp) =>
  Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
const procsOf = async (browserCdp) => (await browserCdp.send("SystemInfo.getProcessInfo")).processInfo;

/** CPU seconds per process type, from the processes present in both samples only; churn is counted, not summed in. */
function cpuBetween(p0, p1, wall) {
  const before = new Map(p0.map((p) => [p.id, p]));
  const after = new Map(p1.map((p) => [p.id, p]));
  const pct = {};
  const churn = {};
  let valid = true;
  for (const [id, a] of after) {
    const b = before.get(id);
    if (!b) {
      churn[a.type] = (churn[a.type] ?? 0) + 1;
      continue;
    }
    const delta = a.cpuTime - b.cpuTime;
    if (delta < 0) valid = false;
    pct[a.type] = round((pct[a.type] ?? 0) + (delta / wall) * 100);
  }
  for (const [id, b] of before) if (!after.has(id)) churn[b.type] = (churn[b.type] ?? 0) + 1;
  if (churn.renderer || churn["GPU"]) valid = false;
  return { pct, churn, valid };
}

/** A phase's totals between two samples, as per-second rates and CPU percent of one core. */
async function sample(page, cdp, browserCdp, work) {
  await page.evaluate(() => window.__benchReset());
  const m0 = await metricsOf(cdp);
  const p0 = await procsOf(browserCdp);
  const t0 = Date.now();
  const detail = await work();
  const wall = (Date.now() - t0) / 1000;
  const m1 = await metricsOf(cdp);
  const p1 = await procsOf(browserCdp);
  const b = await page.evaluate(() => ({ ...window.__bench }));
  const cpu = cpuBetween(p0, p1, wall);
  const d = (k) => (m1[k] ?? 0) - (m0[k] ?? 0);
  const column = (i) => b.frames.map((f) => f[i]);
  const q = (xs, at) => (xs.length ? round(quantile(xs, at)) : null);
  return {
    seconds: round(wall),
    frames: {
      drawn: b.frames.length,
      drawMsP50: q(column(0), 0.5),
      drawMsP95: q(column(0), 0.95),
      gpuTimed: b.gpu.length,
      gpuMsP50: q(b.gpu, 0.5),
      gpuMsP95: q(b.gpu, 0.95),
      glDrawCallsP50: q(column(1), 0.5),
      textureUploads: column(2).reduce((sum, n) => sum + n, 0),
    },
    globalRafCallbacksPerSec: round(b.raf / wall),
    phaserLoopTicksPerSec: b.hooked ? round(b.steps / wall) : null,
    phaserDrawsPerSec: b.hooked ? round(b.draws / wall) : null,
    longTasks: b.longTasks,
    longTaskMs: round(b.longTaskMs),
    mainThreadBusyPct: round((d("TaskDuration") / wall) * 100),
    scriptPct: round((d("ScriptDuration") / wall) * 100),
    layoutPct: round((d("LayoutDuration") / wall) * 100),
    cpuPctOfOneCore: cpu.pct,
    processChurn: cpu.churn,
    cpuValid: cpu.valid,
    jsHeapUsedMB: round(m1.JSHeapUsedSize / 1048576),
    jsHeapTotalMB: round(m1.JSHeapTotalSize / 1048576),
    domNodes: m1.Nodes,
    ...detail,
  };
}

const centre = (r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
/** The table's hover points: an 8 by 5 grid over the screen, walked out of order so each move crosses cards. */
const tablePoint = (i, { width, height }) => ({
  x: Math.round(((((i * 3) % 8) + 0.5) / 8) * width),
  y: Math.round((((i % 5) + 0.5) / 5) * height),
});
const inView = (r, v) =>
  r.width > 0 && r.height > 0 && r.x >= 0 && r.y >= 0 && r.x + r.width <= v.width && r.y + r.height <= v.height;
const quantile = (xs, q) =>
  xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(q * xs.length))] : null;

/**
 * The same work on every build: `steps` steps, each a hover over the next on-screen control (desktop), a scroll gesture
 * at the middle of the page (4 down then 4 up), and, every 4th step, a press on the screen's toggle control (an even
 * count, so it ends as it began). Title has no scroller and no toggle, so it does hovers only. Records what was done.
 */
async function drive(page, cdp, profile, screen, steps) {
  const { width, height } = profile.viewport;
  const sceneBefore = await page.evaluate(() => window.__benchScene());
  const latencies = [];
  const done = { steps: 0, hovers: 0, scrolls: 0, scrollsMoved: 0, scrollPx: 0, taps: 0, tapsMissed: 0 };
  for (let i = 0; i < steps; i += 1) {
    const t0 = Date.now();
    const { stops } = await page.evaluate((s) => window.__benchStops(s), screen.scene);
    const visible = stops.filter((s) => !s.disabled && inView(s.rect, profile.viewport));
    if (screen.table && !profile.touch) {
      const p = tablePoint(i, profile.viewport);
      await page.mouse.move(p.x, p.y, { steps: 6 });
      done.hovers += 1;
    } else if (!profile.touch && visible.length) {
      const c = centre(visible[(i * 3) % visible.length].rect);
      await page.mouse.move(c.x, c.y, { steps: 6 });
      done.hovers += 1;
    }
    const at = { x: width / 2, y: height * (screen.table ? 0.8 : 0.5) };
    const before = await page.evaluate(({ x, y }) => window.__benchScroller(x, y), at);
    const dy = i % 8 < 4 ? 400 : -400;
    if (profile.touch) {
      await cdp.send("Input.synthesizeScrollGesture", {
        ...at,
        ...(screen.table ? { xDistance: dy > 0 ? -250 : 250 } : { yDistance: -dy }),
        speed: 1200,
        gestureSourceType: "touch",
      });
    } else {
      await page.mouse.move(at.x, at.y);
      await page.mouse.wheel(0, dy);
    }
    await sleep(60);
    const after = await page.evaluate(({ x, y }) => window.__benchScroller(x, y), at);
    done.scrolls += 1;
    if (before && after && before.top !== after.top) {
      done.scrollsMoved += 1;
      done.scrollPx += Math.abs(after.top - before.top);
    }
    if (screen.toggle && i % 4 === 3) {
      const stop = stops.find((s) => s.key === screen.toggle && !s.disabled && inView(s.rect, profile.viewport));
      if (stop) {
        const c = centre(stop.rect);
        if (profile.touch) await page.touchscreen.tap(c.x, c.y);
        else await page.mouse.click(c.x, c.y);
        done.taps += 1;
      } else done.tapsMissed += 1;
    }
    done.steps += 1;
    latencies.push(Date.now() - t0);
    await sleep(100);
  }
  const sceneAfter = await page.evaluate(() => window.__benchScene());
  return {
    work: done,
    stepMsP50: quantile(latencies, 0.5),
    stepMsP95: quantile(latencies, 0.95),
    sceneBefore,
    sceneAfter,
    sceneUnchanged: JSON.stringify(sceneBefore) === JSON.stringify(sceneAfter),
  };
}

const contextOptions = (profile) => ({
  viewport: profile.viewport,
  deviceScaleFactor: profile.deviceScaleFactor,
  hasTouch: profile.touch,
  isMobile: profile.touch,
  locale: "en-US",
});
const quietGuide = () => {
  if (!localStorage.getItem("mc-guide")) {
    localStorage.setItem("mc-guide", JSON.stringify({ version: 1, level: "off", chooserSeen: true }));
  }
};
const urlOf = (o, query) => {
  const parts = [
    query,
    o.loopsleep === "none" ? "" : `loopsleep=${o.loopsleep}`,
    o.redraw === "always" ? "redraw=always" : "",
  ].filter(Boolean);
  return `http://localhost:${o.port}/${parts.length ? `?${parts.join("&")}` : ""}`;
};

/** Opens a page with the counters installed, throttling applied, and CDP sessions ready. */
async function openSession(o, profile) {
  const browser = await chromium.launch({ headless: !o.headed, args: GL_ARGS[o.gl] });
  const context = await browser.newContext(contextOptions(profile));
  const page = await context.newPage();
  await page.addInitScript(quietGuide);
  await page.addInitScript(INIT);
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  if (profile.cpuThrottle > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpuThrottle });
  const browserCdp = await browser.newBrowserCDPSession();
  return { browser, page, cdp, browserCdp };
}

/**
 * Ready for a player: the scene is active, it has published at least one enabled control with a size, and the control
 * list has held the same keys for two reads 150 ms apart (no fade-in or late load still adding or moving them).
 */
async function waitReady(page, scene, timeout = 60000) {
  const end = Date.now() + timeout;
  let last = "";
  let stable = 0;
  while (Date.now() < end) {
    const { active, stops } = await page.evaluate((s) => window.__benchStops(s), scene);
    const usable = stops.filter((s) => !s.disabled && s.rect.width > 0 && s.rect.height > 0);
    const keys = usable.map((s) => s.key).join("|");
    if (active && usable.length && keys === last) stable += 1;
    else stable = 0;
    last = keys;
    if (stable >= 1) return usable.length;
    await sleep(150);
  }
  throw new Error(`${scene} never published stable controls in ${timeout} ms`);
}

async function benchScreen(name, o, profile) {
  const screen = ALL_SCREENS[name];
  const { browser, page, cdp, browserCdp } = await openSession(o, profile);
  try {
    const t0 = Date.now();
    await page.goto(urlOf(o, screen.query), { waitUntil: "load" });
    await page.waitForFunction((s) => window.__benchScene?.().includes(s), screen.scene, { timeout: 60000 });
    const sceneActiveMs = Date.now() - t0;
    const stopCount = screen.table ? null : await waitReady(page, screen.scene);
    const readyMs = Date.now() - t0;
    const renderer = await page.evaluate(() => window.__benchRenderer());
    // Let the entrance (fades, art loads) finish before the idle window starts.
    await sleep(3000);
    const idle = await sample(page, cdp, browserCdp, () => sleep(o.idle * 1000));
    const active = await sample(page, cdp, browserCdp, () => drive(page, cdp, profile, screen, o.steps));
    const loopSleepObserved =
      idle.phaserLoopTicksPerSec === null ? "unknown" : idle.phaserLoopTicksPerSec < 10 ? "sleeping" : "running";
    return {
      screen: name,
      scene: screen.scene,
      renderer,
      loopSleepObserved,
      stopCount,
      sceneActiveMs,
      readyMs,
      idle,
      active,
    };
  } finally {
    await browser.close();
  }
}

/** Title -> Decks in one page by a real press on Title's Decks control, timed to Decks' ready state. */
async function benchSwitch(o, profile) {
  const { browser, page } = await openSession(o, profile);
  try {
    await page.goto(urlOf(o, "unlock=all"), { waitUntil: "load" });
    await waitReady(page, "Title");
    await sleep(3000);
    const { stops } = await page.evaluate(() => window.__benchStops("Title"));
    const stop = stops.find((s) => s.key === "decks" && !s.disabled);
    if (!stop) throw new Error(`Title has no enabled "decks" control (has ${stops.map((s) => s.key).join(", ")})`);
    const c = centre(stop.rect);
    const t0 = Date.now();
    if (profile.touch) await page.touchscreen.tap(c.x, c.y);
    else await page.mouse.click(c.x, c.y);
    await page.waitForFunction(() => window.__benchScene?.().includes("Decks"), null, { timeout: 30000 });
    const sceneMs = Date.now() - t0;
    await waitReady(page, "Decks");
    return { ok: true, from: "Title", to: "Decks", sceneActiveMs: sceneMs, readyMs: Date.now() - t0 };
  } finally {
    await browser.close();
  }
}

function table(report) {
  const head = [
    "Screen",
    "idle global rAF/s",
    "idle Phaser ticks/s",
    "idle Phaser draws/s",
    "idle main-thread %",
    "idle renderer CPU %",
    "idle GPU CPU %",
    "active main-thread %",
    "active renderer CPU %",
    "active GPU CPU %",
    "long tasks (active)",
    "step ms p50/p95",
    "active draw ms p50/p95",
    "active GPU ms p50/p95",
    "GL draws/frame",
    "JS heap MB",
    "ready ms",
  ];
  const rows = [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`];
  for (const r of report.screens) {
    const c = (p, k) => (p.cpuValid ? (p.cpuPctOfOneCore[k] ?? "n/a") : "invalid");
    const cells = [
      r.screen,
      r.idle.globalRafCallbacksPerSec,
      r.idle.phaserLoopTicksPerSec ?? "n/a",
      r.idle.phaserDrawsPerSec ?? "n/a",
      r.idle.mainThreadBusyPct,
      c(r.idle, "renderer"),
      c(r.idle, "GPU"),
      r.active.mainThreadBusyPct,
      c(r.active, "renderer"),
      c(r.active, "GPU"),
      `${r.active.longTasks} (${r.active.longTaskMs} ms)`,
      `${r.active.stepMsP50}/${r.active.stepMsP95}`,
      `${r.active.frames.drawMsP50}/${r.active.frames.drawMsP95}`,
      `${r.active.frames.gpuMsP50}/${r.active.frames.gpuMsP95}`,
      r.active.frames.glDrawCallsP50,
      r.idle.jsHeapUsedMB,
      r.readyMs,
    ];
    rows.push(`| ${cells.join(" | ")} |`);
  }
  return rows.join("\n");
}

async function main() {
  const o = parse(process.argv.slice(2));
  const profile = PROFILES[o.profile];
  const token = o.lock ? await takeLock() : null;
  let server;
  const cleanup = async () => {
    if (server) stopServer(server);
    if (token) await releaseLock(token);
  };
  for (const sig of ["SIGINT", "SIGTERM"]) {
    process.on(sig, () => cleanup().finally(() => process.exit(130)));
  }
  let failed = false;
  try {
    if (o.build) await build();
    else await stat(distDir).catch(() => Promise.reject(new Error("no dist-bench; run without --no-build")));
    server = await startServer(o.port);
    const prov = await provenance(o);
    const screens = [];
    for (const name of o.screens) {
      for (let run = 1; run <= o.repeat; run += 1) {
        if (server.exitCode !== null) throw new Error("preview server died mid-run");
        console.error(`[bench] ${o.profile} ${name} (run ${run}/${o.repeat}): idle ${o.idle}s + ${o.steps} steps`);
        screens.push({ run, ...(await benchScreen(name, o, profile)) });
      }
    }
    const sw = await benchSwitch(o, profile).catch((error) => ({ ok: false, error: String(error.message ?? error) }));
    if (!sw.ok) failed = true;
    const observed = [...new Set(screens.map((s) => s.loopSleepObserved))];
    const report = {
      date: new Date().toISOString(),
      profile: o.profile,
      viewport: profile.viewport,
      cpuThrottle: profile.cpuThrottle,
      cpuThrottleNote:
        profile.cpuThrottle > 1
          ? "CDP CPU throttling simulates main-thread pressure; renderer process CPU % under it includes the throttle's own spinning and is not device CPU or battery use."
          : null,
      options: {
        idleSeconds: o.idle,
        steps: o.steps,
        repeat: o.repeat,
        loopsleepRequested: o.loopsleep,
        redraw: o.redraw,
        headed: o.headed,
      },
      loopSleepObserved: observed.length === 1 ? observed[0] : observed,
      provenance: prov,
      screens,
      switch: sw,
      notes:
        "GPU memory is not exposed by CDP; cpuPctOfOneCore is process CPU time over wall time (100 = one core), counted only for processes present at both ends of the window (cpuValid false on churn or a negative delta).",
    };
    if (screens.some((s) => !s.idle.cpuValid || !s.active.cpuValid)) failed = true;
    await mkdir(path.dirname(o.out), { recursive: true });
    await writeFile(o.out, `${JSON.stringify(report, null, 2)}\n`);
    console.log(table(report));
    console.log(
      sw.ok
        ? `\nIn-app switch Title -> Decks: scene active ${sw.sceneActiveMs} ms, ready ${sw.readyMs} ms`
        : `\nIn-app switch FAILED: ${sw.error}`,
    );
    console.log(`Loop sleep requested ${o.loopsleep}, observed ${JSON.stringify(report.loopSleepObserved)}`);
    console.log(`Renderer: ${screens[0]?.renderer}\nReport: ${o.out}`);
  } finally {
    await cleanup();
  }
  if (failed) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
