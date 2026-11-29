#!/usr/bin/env node
/**
 * Panel-screen benchmark: how much a screen that is only text panels costs while nothing happens (idle) and while it is
 * scrolled and tapped, so a change to how panels are routed or when the Phaser loop runs can be measured before and after.
 *
 * It builds the e2e client once (`vite build --mode e2e`, the build the Playwright suite uses, which has the `?screen=`
 * jumps and the `__mc*` hooks; pass --no-build to serve the `dist-e2e/` already on disk), serves it with `vite preview`
 * on its own port, and for each screen opens it in a fresh page, idles, then drives 10 s of scrolling, hovering and taps.
 * `docs/bench/README.md` says what each number means.
 *
 * Usage:
 *   node scripts/bench-panels.mjs --profile desktop --out artifacts/bench/desktop.json
 *   node scripts/bench-panels.mjs --profile phone --screens title,pause --idle 20
 *
 * Options:
 *   --profile desktop|phone  desktop: Chromium 1920x1080 on the GPU. phone: 412x924 touch, 4x CPU throttling (default desktop)
 *   --screens <list>         Comma list of title,decks,deck-builder,seats,pause (default all)
 *   --idle <seconds>         Idle time per screen (default 60)
 *   --active <seconds>       Scroll-and-tap time per screen (default 10)
 *   --out <path>             JSON report (default artifacts/bench/<profile>-<date>.json)
 *   --port <n>               Preview port (default 5196)
 *   --no-build               Reuse packages/client/dist-e2e
 *   --headed                 A visible window instead of Chromium's new headless mode
 */

import { chromium } from "playwright";
import { spawn, spawnSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const SCREENS = {
  title: { query: "", scene: "Title" },
  decks: { query: "screen=decks&unlock=all", scene: "Decks" },
  "deck-builder": { query: "screen=deck-builder&unlock=all", scene: "DeckBuilder" },
  seats: { query: "screen=seats&unlock=all", scene: "Seats" },
  pause: { query: "screen=pause&unlock=all", scene: "PauseOverlay" },
};
const PROFILES = {
  desktop: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, touch: false, cpuThrottle: 1 },
  phone: { viewport: { width: 412, height: 924 }, deviceScaleFactor: 2.625, touch: true, cpuThrottle: 4 },
};

function parse(argv) {
  const o = {
    profile: "desktop",
    screens: Object.keys(SCREENS),
    idle: 60,
    active: 10,
    port: 5196,
    build: true,
    headed: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--") continue;
    if (a === "--no-build") o.build = false;
    else if (a === "--headed") o.headed = true;
    else if (a.startsWith("--")) {
      const v = argv[++i];
      if (v === undefined) throw new Error(`Missing value for ${a}`);
      if (a === "--profile") o.profile = v;
      else if (a === "--screens") o.screens = v.split(",").map((s) => s.trim());
      else if (a === "--idle") o.idle = Number(v);
      else if (a === "--active") o.active = Number(v);
      else if (a === "--out") o.out = v;
      else if (a === "--port") o.port = Number(v);
      else throw new Error(`Unknown option ${a}`);
    } else throw new Error(`Unknown argument ${a}`);
  }
  if (!PROFILES[o.profile]) throw new Error("--profile must be desktop or phone");
  for (const s of o.screens) {
    if (!SCREENS[s]) throw new Error(`Unknown screen ${s} (${Object.keys(SCREENS).join(", ")})`);
  }
  o.out ??= `artifacts/bench/${o.profile}-${new Date().toISOString().slice(0, 10)}.json`;
  return o;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const round = (n) => Math.round(n * 100) / 100;
const windows = process.platform === "win32";
const clientDir = path.resolve(import.meta.dirname, "../packages/client");
const vite = path.join(clientDir, "node_modules/vite/bin/vite.js");

function build() {
  const r = spawnSync(process.execPath, [vite, "build", "--mode", "e2e"], { stdio: "inherit", cwd: clientDir });
  if (r.status !== 0) throw new Error("build:e2e failed");
}

async function startServer(port) {
  const args = [vite, "preview", "--mode", "e2e", "--port", String(port), "--strictPort"];
  const child = spawn(process.execPath, args, { stdio: "ignore", cwd: clientDir });
  for (let i = 0; i < 60; i += 1) {
    try {
      if ((await fetch(`http://localhost:${port}/`)).ok) return child;
    } catch {
      // not up yet
    }
    await sleep(500);
  }
  child.kill();
  throw new Error(`preview did not come up on ${port}`);
}

function stopServer(child) {
  if (windows) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  else child.kill();
}

/** Counters injected before the app runs: rAF callbacks, Phaser frames drawn, long tasks. */
const INIT = () => {
  const w = window;
  w.__bench = { raf: 0, phaserFrames: 0, longTasks: 0, longTaskMs: 0, hooked: false };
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
  // Phaser's own draw count: the game's `postrender` event, hooked once `__mcGame` exists.
  const hook = setInterval(() => {
    const g = w.__mcGame;
    if (!g || !g.events) return;
    g.events.on("postrender", () => {
      w.__bench.phaserFrames += 1;
    });
    w.__bench.hooked = true;
    clearInterval(hook);
  }, 5);
  w.__benchActive = () =>
    (w.__mcGame?.scene.scenes ?? []).filter((s) => s.sys.isActive()).map((s) => s.sys.settings.key);
  w.__benchReset = () => {
    w.__bench.raf = 0;
    w.__bench.phaserFrames = 0;
    w.__bench.longTasks = 0;
    w.__bench.longTaskMs = 0;
  };
};

const metricsOf = async (cdp) =>
  Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
const procsOf = async (browserCdp) => {
  const { processInfo } = await browserCdp.send("SystemInfo.getProcessInfo");
  const out = {};
  for (const p of processInfo) out[p.type] = (out[p.type] ?? 0) + p.cpuTime;
  return out;
};

/** A phase's totals between two samples, as per-second rates and CPU percent of one core. */
async function sample(page, cdp, browserCdp, work) {
  await page.evaluate(() => window.__benchReset());
  const m0 = await metricsOf(cdp);
  const p0 = await procsOf(browserCdp);
  const t0 = Date.now();
  await work();
  const wall = (Date.now() - t0) / 1000;
  const m1 = await metricsOf(cdp);
  const p1 = await procsOf(browserCdp);
  const b = await page.evaluate(() => ({ ...window.__bench }));
  const cpu = {};
  for (const k of new Set([...Object.keys(p0), ...Object.keys(p1)])) {
    cpu[k] = round((((p1[k] ?? 0) - (p0[k] ?? 0)) / wall) * 100);
  }
  const d = (k) => (m1[k] ?? 0) - (m0[k] ?? 0);
  return {
    seconds: round(wall),
    rafPerSec: round(b.raf / wall),
    phaserFramesPerSec: b.hooked ? round(b.phaserFrames / wall) : null,
    longTasks: b.longTasks,
    longTaskMs: round(b.longTaskMs),
    mainThreadBusyPct: round((d("TaskDuration") / wall) * 100),
    scriptPct: round((d("ScriptDuration") / wall) * 100),
    layoutPct: round((d("LayoutDuration") / wall) * 100),
    cpuPctOfOneCore: cpu,
    jsHeapUsedMB: round(m1.JSHeapUsedSize / 1048576),
    jsHeapTotalMB: round(m1.JSHeapTotalSize / 1048576),
    domNodes: m1.Nodes,
  };
}

/** Wheel or touch-scroll in the middle of the screen, hover across the page and tap an inert corner, for `seconds`. */
async function drive(page, cdp, profile, seconds) {
  const { width, height } = profile.viewport;
  const end = Date.now() + seconds * 1000;
  let i = 0;
  while (Date.now() < end) {
    const x = width / 2 + ((i % 5) - 2) * (width / 10);
    if (profile.touch) {
      await cdp.send("Input.synthesizeScrollGesture", {
        x,
        y: height / 2,
        yDistance: i % 2 ? 300 : -300,
        speed: 1200,
        gestureSourceType: "touch",
      });
      await page.touchscreen.tap(4, 4);
    } else {
      await page.mouse.move(x, height * 0.3 + (i % 4) * 80, { steps: 8 });
      await page.mouse.wheel(0, i % 2 ? 400 : -400);
      await page.mouse.click(4, 4);
    }
    await sleep(250);
    i += 1;
  }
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

async function benchScreen(browser, browserCdp, name, o, profile) {
  const { query, scene } = SCREENS[name];
  const context = await browser.newContext(contextOptions(profile));
  const page = await context.newPage();
  await page.addInitScript(quietGuide);
  await page.addInitScript(INIT);
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  if (profile.cpuThrottle > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpuThrottle });

  const url = `http://localhost:${o.port}/${query ? `?${query}` : ""}`;
  const t0 = Date.now();
  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction((s) => window.__benchActive?.().includes(s), scene, { timeout: 60000 });
  const sceneActiveMs = Date.now() - t0;
  // Interactive: the scene is up and the page has then produced two frames.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const interactiveMs = Date.now() - t0;
  const renderer = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null;
  });
  // Let the screen's own entrance (fades, art loads) finish before the idle window starts.
  await sleep(3000);
  const idle = await sample(page, cdp, browserCdp, () => sleep(o.idle * 1000));
  const active = await sample(page, cdp, browserCdp, () => drive(page, cdp, profile, o.active));
  await context.close();
  return { screen: name, scene, renderer, sceneActiveMs, interactiveMs, idle, active };
}

/** Title -> Decks inside one page by a real click, the in-app switch (no reload). Null if the control is not found. */
async function benchSwitch(browser, o, profile) {
  const context = await browser.newContext(contextOptions(profile));
  const page = await context.newPage();
  await page.addInitScript(quietGuide);
  const cdp = await context.newCDPSession(page);
  if (profile.cpuThrottle > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpuThrottle });
  await page.goto(`http://localhost:${o.port}/?unlock=all`);
  await page.waitForFunction(() => window.__benchActive?.().includes("Title"), null, { timeout: 60000 });
  await sleep(3000);
  const button = page.getByText(/^\s*decks\s*$/i).first();
  if (!(await button.count())) {
    await context.close();
    return null;
  }
  const t0 = Date.now();
  await button.click();
  await page.waitForFunction(() => window.__benchActive?.().includes("Decks"), null, { timeout: 30000 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const ms = Date.now() - t0;
  await context.close();
  return { from: "Title", to: "Decks", ms };
}

function table(report) {
  const head = [
    "Screen",
    "idle rAF/s",
    "idle Phaser frames/s",
    "idle main-thread %",
    "idle renderer CPU %",
    "idle GPU CPU %",
    "active main-thread %",
    "active renderer CPU %",
    "active GPU CPU %",
    "long tasks (active)",
    "JS heap MB",
    "to interactive ms",
  ];
  const rows = [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`];
  for (const r of report.screens) {
    const c = (p, k) => p.cpuPctOfOneCore[k] ?? "n/a";
    const cells = [
      r.screen,
      r.idle.rafPerSec,
      r.idle.phaserFramesPerSec ?? "n/a",
      r.idle.mainThreadBusyPct,
      c(r.idle, "renderer"),
      c(r.idle, "GPU"),
      r.active.mainThreadBusyPct,
      c(r.active, "renderer"),
      c(r.active, "GPU"),
      `${r.active.longTasks} (${r.active.longTaskMs} ms)`,
      r.idle.jsHeapUsedMB,
      r.interactiveMs,
    ];
    rows.push(`| ${cells.join(" | ")} |`);
  }
  return rows.join("\n");
}

async function main() {
  const o = parse(process.argv.slice(2));
  const profile = PROFILES[o.profile];
  if (o.build) build();
  const server = await startServer(o.port);
  let browser;
  try {
    browser = await chromium.launch({
      headless: !o.headed,
      // Direct3D puts WebGL on the real GPU; headless Chromium on Windows otherwise falls back to SwiftShader (the same
      // flags the e2e config uses, packages/client/playwright.config.ts).
      args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"],
    });
    const browserCdp = await browser.newBrowserCDPSession();
    const screens = [];
    for (const name of o.screens) {
      console.error(`[bench] ${o.profile} ${name}: idle ${o.idle}s + active ${o.active}s`);
      screens.push(await benchScreen(browser, browserCdp, name, o, profile));
    }
    const sw = await benchSwitch(browser, o, profile).catch(() => null);
    const report = {
      date: new Date().toISOString(),
      profile: o.profile,
      viewport: profile.viewport,
      cpuThrottle: profile.cpuThrottle,
      browser: browser.version(),
      os: process.platform,
      idleSeconds: o.idle,
      activeSeconds: o.active,
      screens,
      switch: sw,
      notes: "GPU memory is not exposed by CDP; cpuPctOfOneCore is process CPU time over wall time (100 = one core).",
    };
    await mkdir(path.dirname(o.out), { recursive: true });
    await writeFile(o.out, `${JSON.stringify(report, null, 2)}\n`);
    console.log(table(report));
    if (sw) console.log(`\nIn-app switch ${sw.from} -> ${sw.to}: ${sw.ms} ms`);
    console.log(`\nRenderer: ${screens[0]?.renderer}\nReport: ${o.out}`);
  } finally {
    await browser?.close();
    stopServer(server);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
