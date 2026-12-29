// Measures the Phaser table: how long its frames and rebuilds take, what rebuilds it, and whether anything is kept
// after repeated work. Needs a running server with the test hooks: the dev server, or `vite preview` of a build made
// with `--mode e2e`, which serves the `/src/` modules this imports. A shipped build has neither. It waits on the rig's
// e2e lock, as bench-panels.mjs does. See docs/bench/README.md.
//
//   node scripts/bench-table.mjs --port 5173 [--layout <id>] [--size 1440x900] [--throttle 4] [--only tab,resize]
//     [--players-fixture "fixture=play-area-full&cards=25&enemies=1"] [--card-size <setting>] [--dark] [--verify]
//     [--guide off|hints|full] [--profile <file.cpuprofile>] [--no-lock]
import { readFileSync, writeFileSync } from "node:fs";
import { open, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CLIENT = join(ROOT, "packages", "client");
const { chromium } = createRequire(join(CLIENT, "package.json"))("@playwright/test");

/** The layouts the app offers, read from its own list so none is written in here. */
function layoutIds() {
  const source = readFileSync(join(CLIENT, "src", "table-layouts", "index.ts"), "utf8");
  const list = /TABLE_LAYOUTS[^=]*=\s*\[([\s\S]*?)\n\];/.exec(source)?.[1] ?? "";
  const fallback = /DEFAULT_TABLE_LAYOUT_ID\s*=\s*"([^"]+)"/.exec(source)?.[1];
  const ids = [...list.matchAll(/^\s{4}id:\s*([A-Za-z_"'-]+)/gm)].map((match) =>
    match[1] === "DEFAULT_TABLE_LAYOUT_ID" ? fallback : match[1].replace(/["']/g, ""),
  );
  if (ids.length < 1 || ids.some((id) => !id)) throw new Error("Could not read the layout ids from table-layouts");
  return ids;
}

const { values: args } = parseArgs({
  options: {
    port: { type: "string", default: "5173" },
    layout: { type: "string" },
    size: { type: "string", default: "1440x900" },
    throttle: { type: "string", default: "1" },
    only: { type: "string" },
    "players-fixture": { type: "string", default: "fixture=play-area-full&cards=25&enemies=1" },
    "card-size": { type: "string" },
    dark: { type: "boolean", default: false },
    verify: { type: "boolean", default: false },
    profile: { type: "string" },
    guide: { type: "string", default: "off" },
    "no-lock": { type: "boolean", default: false },
  },
});
const ids = layoutIds();
const layout = args.layout ?? ids[0];
if (!ids.includes(layout)) throw new Error(`Unknown layout "${layout}". The app has: ${ids.join(", ")}`);
const other = ids.find((id) => id !== layout);
const [width, height] = args.size.split("x").map(Number);
const only = args.only?.split(",");
const wanted = (label) => !only || only.some((part) => label.includes(part));
const origin = `http://localhost:${args.port}`;

/** The rig's e2e lock: wait until it can be created, so an e2e run and this never overlap. */
const lockFile = join(tmpdir(), "mc-e2e.lock");
const token = `bench-${process.pid}`;
async function takeLock() {
  for (;;) {
    try {
      const handle = await open(lockFile, "wx");
      await handle.writeFile(token);
      await handle.close();
      return;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      console.error("[bench] e2e lock held; waiting");
      await new Promise((resolve) => setTimeout(resolve, 30_000));
    }
  }
}
const releaseLock = async () => {
  if ((await readFile(lockFile, "utf8").catch(() => "")) === token) await rm(lockFile, { force: true });
};
if (!args["no-lock"]) {
  await takeLock();
  // Every way out, a thrown step included, gives the lock back.
  process.on("uncaughtException", (error) => void releaseLock().finally(() => (console.error(error), process.exit(1))));
  for (const signal of ["SIGINT", "SIGTERM"])
    process.on(signal, () => void releaseLock().finally(() => process.exit(1)));
}

const gpu = process.platform === "win32" ? ["--use-angle=d3d11", "--enable-gpu"] : ["--enable-gpu"];
const browser = await chromium.launch({ args: ["--mute-audio", ...gpu] });
const context = await browser.newContext({ viewport: { width, height }, locale: "en-US" });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message.slice(0, 300)));
await page.addInitScript(
  ({ tableLayout, darkMode, cardSize, guide }) => {
    const settings = { version: 1, tableLayout, battleBanter: false, darkMode, ...(cardSize ? { cardSize } : {}) };
    localStorage.setItem("mc-settings", JSON.stringify(settings));
    localStorage.setItem("mc-guide", JSON.stringify({ version: 1, level: guide, chooserSeen: true }));
    const b = (window.__bench = { calls: 0, uploads: 0, frames: [], textures: 0, buffers: 0, rebuilds: 0 });
    for (const proto of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype]) {
      const wrap = (name, note) => {
        const original = proto[name];
        proto[name] = function (...a) {
          note(a);
          return original.apply(this, a);
        };
      };
      for (const name of ["drawArrays", "drawElements"]) wrap(name, () => b.calls++);
      for (const name of ["texImage2D", "texSubImage2D"]) wrap(name, () => b.uploads++);
      wrap("createTexture", () => b.textures++);
      wrap("deleteTexture", (a) => a[0] && b.textures--);
      wrap("createBuffer", () => b.buffers++);
      wrap("deleteBuffer", (a) => a[0] && b.buffers--);
    }
    const waiting = setInterval(() => {
      const game = window.__mcGame;
      if (!game?.events) return;
      clearInterval(waiting);
      let start = 0;
      let calls = 0;
      let uploads = 0;
      game.events.on("prerender", () => ([start, calls, uploads] = [performance.now(), b.calls, b.uploads]));
      game.events.on("postrender", () =>
        b.frames.push([performance.now() - start, b.calls - calls, b.uploads - uploads]),
      );
    }, 5);
  },
  { tableLayout: layout, darkMode: args.dark, cardSize: args["card-size"], guide: args.guide },
);
const cdp = await context.newCDPSession(page);
await cdp.send("Performance.enable");
await cdp.send("HeapProfiler.enable");
const wait = (ms) => page.waitForTimeout(ms);

await page.goto(`${origin}/?screen=board&${args["players-fixture"]}&loopsleep=off`, { timeout: 120_000 });
await page.waitForFunction(() => window.__mcBoardDebug && window.__mcGame?.scene.isActive("Board"), null, {
  timeout: 90_000,
});
await wait(9000);

// The dev server may serve the session module with a query (`?t=`), and only that address is the game's own copy.
const sessionModule = await page.evaluate(async () => {
  const source = await (await fetch("/src/scenes/board.ts")).text().catch(() => "");
  return /from\s+"([^"]*\/session\.ts[^"]*)"/.exec(source)?.[1] ?? "/src/session.ts";
});
const session = (body, arg) =>
  page.evaluate(
    async ([module, body, arg]) => new Function("s", "arg", body)((await import(module)).appSession(), arg),
    [sessionModule, body, arg],
  );
if ((await session("return s.settings.tableLayout")) !== layout) throw new Error("The settings did not take");

// A rebuild destroys the table's first object; watching it counts rebuilds without a hook in the game.
const watchRebuilds = () =>
  page.evaluate(() => {
    const scene = window.__mcGame.scene.getScene("Board");
    if (scene.__benchWatched) return;
    scene.__benchWatched = true;
    let first = null;
    scene.events.on("postupdate", () => {
      const now = scene.children.list[0];
      if (now !== first) {
        if (first !== null) window.__bench.rebuilds++;
        first = now;
      }
    });
  });
await watchRebuilds();
if (args.throttle !== "1") await cdp.send("Emulation.setCPUThrottlingRate", { rate: Number(args.throttle) });

const pct = (list, p) =>
  list.length ? [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * p))] : 0;
const scriptMs = async () =>
  (await cdp.send("Performance.getMetrics")).metrics.find((m) => m.name === "ScriptDuration").value * 1000;

async function measure(label, settle, work) {
  if (!wanted(label)) return;
  await page.evaluate(() => ((window.__bench.frames = []), (window.__bench.rebuilds = 0)));
  const started = Date.now();
  const before = await scriptMs();
  const note = await work();
  await wait(settle);
  const spent = (await scriptMs()) - before;
  const [frames, rebuilds] = await page.evaluate(() => [window.__bench.frames.splice(0), window.__bench.rebuilds]);
  const ms = frames.map((f) => f[0]);
  const seconds = (Date.now() - started) / 1000;
  console.log(
    `${label.padEnd(22)} rebuilds ${String(rebuilds).padStart(3)}  script ${spent.toFixed(0).padStart(6)} ms  draws ${(frames.length / seconds).toFixed(1).padStart(5)}/s  draw ms p50 ${pct(ms, 0.5).toFixed(1)} p95 ${pct(ms, 0.95).toFixed(1)} max ${pct(ms, 1).toFixed(1)}  calls ${pct(
      frames.map((f) => f[1]),
      0.5,
    )}  uploads ${frames.reduce((sum, f) => sum + f[2], 0)}${note ? `  (${note})` : ""}`,
  );
}

/** What the page holds, after collecting garbage. */
async function held() {
  await wait(1200);
  for (let i = 0; i < 3; i++) await cdp.send("HeapProfiler.collectGarbage");
  const metrics = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const game = await page.evaluate(() => {
    const game = window.__mcGame;
    const listeners = (emitter) =>
      Object.values(emitter?._events ?? {}).reduce((sum, v) => sum + (Array.isArray(v) ? v.length : 1), 0);
    let objects = 0;
    let tweens = 0;
    let timers = 0;
    let emitters = listeners(game.events) + listeners(game.scale) + listeners(game.textures);
    const walk = (list) => {
      for (const object of list ?? []) {
        objects++;
        emitters += listeners(object);
        walk(object.list);
      }
    };
    for (const scene of game.scene.scenes) {
      walk(scene.children?.list);
      tweens += scene.tweens?.getTweens?.().length ?? 0;
      timers += scene.time?._active?.length ?? 0;
      emitters += listeners(scene.events) + listeners(scene.input) + listeners(scene.input?.keyboard);
    }
    return {
      objects,
      tweens,
      timers,
      emitters,
      textureKeys: Object.keys(game.textures.list).length,
      gpuTextures: window.__bench.textures,
      gpuBuffers: window.__bench.buffers,
      scenes: game.scene.scenes
        .filter((s) => s.sys.isActive())
        .map((s) => s.sys.settings.key)
        .join("+"),
    };
  });
  return {
    heapMB: +(metrics.JSHeapUsedSize / 1e6).toFixed(1),
    domNodes: metrics.Nodes,
    domListeners: metrics.JSEventListeners,
    ...game,
  };
}

/** Three times to warm up, then `times` more: whatever grew over those was kept. */
async function keeps(label, times, step) {
  if (!wanted(label)) return;
  for (let i = 0; i < 3; i++) await step(i);
  const before = await held();
  await page.evaluate(() => (window.__bench.rebuilds = 0));
  for (let i = 0; i < times; i++) await step(i);
  const rebuilds = await page.evaluate(() => window.__bench.rebuilds);
  const after = await held();
  const grew = Object.keys(before)
    .filter((key) => key !== "scenes" && Math.abs(after[key] - before[key]) > (key === "heapMB" ? 0.5 : 0))
    .map((key) => `${key} ${before[key]}->${after[key]}`);
  console.log(
    `${label} x${times} (${rebuilds} rebuilds): ${grew.join("  ") || "nothing kept"}${before.scenes === after.scenes ? "" : `  scenes ${before.scenes} -> ${after.scenes}`}`,
  );
  return rebuilds;
}

const debug = (name, ...a) => page.evaluate(([name, a]) => window.__mcBoardDebug[name](...a), [name, a]);
const zone = (name) => debug("zoneRect", name);
const wheel = async (rect, dy) => {
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  for (let i = 0; i < 30; i++) {
    await page.mouse.wheel(0, dy / 30);
    await wait(16);
  }
};
const click = async (rect) => {
  await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await wait(900);
};
/** Off every control, so no hover highlight is left standing for a full draw to lose. */
const park = async () => {
  await page.mouse.move(2, height * 0.3);
  await wait(700);
};

/**
 * The table as it would be painted: every object in paint order with what decides its look and what it takes presses
 * on. Two snapshots of the same state must be equal however the table got there.
 */
const snapshot = () =>
  page.evaluate(() => {
    const scene = window.__mcGame.scene.getScene("Board");
    const round = (n) => (typeof n === "number" ? Math.round(n * 10) / 10 : n);
    const fine = (n) => Math.round(n * 100) / 100;
    const text = (object) =>
      [
        object.type,
        object.visible,
        ...[object.x, object.y, object.width, object.height, object.angle].map(round),
        ...[object.scaleX, object.scaleY, object.alpha].map(fine),
        object.depth,
        object.text ?? "",
        object.texture?.key?.startsWith?.("mc-") || object.type === "Image" ? object.texture.key : "",
        object.commandBuffer ? JSON.stringify(object.commandBuffer.map(round)) : "",
        object.input?.enabled ? JSON.stringify(object.input.hitArea) : "",
        !!object.mask,
      ].join("|");
    const walk = (list, into, path) => {
      // Paint order: by depth, then by place in the list.
      for (const object of [...list].sort((a, b) => a.depth - b.depth)) {
        if (object.visible === false) continue;
        into.push(path + text(object));
        if (object.list) walk(object.list, into, `${path}> `);
      }
      return into;
    };
    return walk(scene.children.list, [], "");
  });

/**
 * Two lines of a snapshot say the same: the same text with every number within a pixel's rounding. A key glyph that has
 * just opened, and the label it nudged, can sit a tenth of a pixel from where a fresh draw puts them.
 */
function same(a, b) {
  if (a === undefined || b === undefined) return a === b;
  const number = /-?\d+(?:\.\d+)?/g;
  if (a.replace(number, "#") !== b.replace(number, "#")) return false;
  const other = b.match(number) ?? [];
  return (a.match(number) ?? []).every((value, i) => Math.abs(value - other[i]) <= 0.6);
}

/** Every focus step, compared with a full draw from the same state. */
async function verify(label, steps, key = "Tab") {
  if (!args.verify || !wanted("verify")) return;
  let partial = 0;
  let wrong = 0;
  const stops = new Set();
  for (let i = 0; i < steps; i++) {
    await page.evaluate(() => (window.__bench.rebuilds = 0));
    await page.keyboard.press(key);
    // Long enough for the key glyphs to finish opening after a mouse.
    await wait(900);
    if ((await page.evaluate(() => window.__bench.rebuilds)) > 0) {
      stops.add(await debug("focusedKey"));
      continue;
    }
    partial++;
    stops.add(await debug("focusedKey"));
    const got = await snapshot();
    await page.evaluate(() => (window.__bench.rebuilds = 0));
    await session("s.settings = { ...s.settings }");
    await wait(350);
    if ((await page.evaluate(() => window.__bench.rebuilds)) === 0) throw new Error("The full draw did not happen");
    const full = await snapshot();
    const at = Array.from({ length: Math.max(got.length, full.length) }, (_, n) => n).find(
      (n) => !same(got[n], full[n]),
    );
    if (at === undefined) continue;
    wrong++;
    const lines = (list) => list.slice(at, at + 4).map((line) => line.slice(0, 120));
    console.log(
      `  MISMATCH at ${await debug("focusedKey")}, object ${at} of ${full.length} full / ${got.length} partial:`,
    );
    console.log(["    full:", ...lines(full), "    partial:", ...lines(got)].join("\n    "));
  }
  console.log(
    `verify ${label}: ${steps} presses, ${stops.size} stops, ${partial} without a rebuild, ${wrong} mismatches`,
  );
}

console.log(`== ${layout} ${args.size}${args.dark ? " dark" : ""} cpu/${args.throttle}`, JSON.stringify(await held()));
if (wanted("idle")) await measure("idle 10 s", 10_000, async () => {});

await measure("hover", 500, async () => {
  for (let i = 0; i < 12; i++) {
    await page.mouse.move(150 + (i * width) / 14, height * 0.45);
    await wait(250);
  }
});
await park();
for (const name of ["playArea", "hand", "enemies"]) {
  const rect = await zone(name);
  if (!rect) continue;
  await measure(`scroll ${name}`, 600, async () => {
    const slid = () =>
      page.evaluate(() => JSON.stringify([window.__mcBoardDebug.handSlides(), window.__mcBoardDebug.playAreaSlides()]));
    const before = await slid();
    await wheel(rect, 900);
    const moved = (await slid()) !== before;
    await wheel(rect, -900);
    return moved ? "" : "nothing to scroll";
  });
}
await park();

if (args.profile) {
  await cdp.send("Profiler.enable");
  await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
  await cdp.send("Profiler.start");
}
await measure("tab x24", 500, async () => {
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press("Tab");
    await wait(120);
  }
});
if (args.profile) writeFileSync(args.profile, JSON.stringify((await cdp.send("Profiler.stop")).profile));

await verify("normal turn, Tab", 40);
await verify("normal turn, arrows", 6, "ArrowRight");
await verify("normal turn, arrows up", 4, "ArrowUp");

/** A table with a Cancel on it is in a mode: paying, or picking a target. */
const inMode = async () => (await debug("focusRect", "cancel")) !== null;
if (args.verify && wanted("verify")) {
  // Payment: the first card in hand that opens it when pressed. A phone keeps the hand under its own tab.
  for (const [key, rect] of await debug("allFocusRects")) {
    if (!key.startsWith("card:") || rect.y < height * 0.65) continue;
    await click(rect);
    if (await inMode()) break;
    // A tap that opened a sheet instead closes it; Escape on the bare table would open Pause.
    if (
      await page.evaluate(() =>
        ["InspectOverlay", "ChoiceOverlay", "PauseOverlay"].some((key) => window.__mcGame.scene.isActive(key)),
      )
    ) {
      await page.keyboard.press("Escape");
      await wait(500);
    }
  }
  await park();
  if (await inMode()) await verify("payment", 20);
  else console.log("verify payment: not reached");
  while (await inMode()) {
    await page.keyboard.press("Escape");
    await wait(700);
  }
  const attack = await debug("focusRect", "basic:attack");
  if (attack) await click(attack);
  await park();
  if (attack && (await inMode())) await verify("targeting", 8);
  else console.log("verify targeting: not reached");
  while (await inMode()) {
    await page.keyboard.press("Escape");
    await wait(700);
  }
}

await measure("log open + scroll", 600, async () => {
  await page.keyboard.press("Shift+B");
  await wait(900);
  const rect = await debug("logRect");
  if (!rect) throw new Error("The log did not open");
  await wheel(rect, -1200);
  await wheel(rect, 1200);
});
await verify("log open", 16);
if (await debug("logOpen")) await page.keyboard.press("Shift+B");
await wait(600);

await measure("resize drag 40 steps", 1500, async () => {
  await page.evaluate(() => {
    window.__bench.resizes = 0;
    window.__mcGame.scale.on("resize", () => window.__bench.resizes++);
  });
  for (let i = 1; i <= 40; i++) await page.setViewportSize({ width: width - i * 4, height });
  await page.setViewportSize({ width, height });
  return `${await page.evaluate(() => window.__bench.resizes)} resize events`;
});

await keeps("resize", 12, async (i) => {
  await page.setViewportSize(i % 2 ? { width: 1180, height: 820 } : { width: 1600, height: 900 });
  await wait(500);
  await page.setViewportSize({ width, height });
  await wait(500);
});
if (other) {
  const switched = await keeps("switch", 10, async () => {
    for (const id of [other, layout]) {
      await page.evaluate(() => (window.__bench.rebuilds = 0));
      await session("s.settings = { ...s.settings, tableLayout: arg }", id);
      await wait(2300);
      if ((await page.evaluate(() => window.__bench.rebuilds)) === 0) throw new Error(`No switch to ${id}`);
    }
  });
  if (switched === 0) throw new Error("The layout switches did not rebuild the table");
}
const redraws = +(process.env.N ?? 60);
const drawn = await keeps("redraw", redraws, async (i) => {
  await session("s.settings = { ...s.settings, darkMode: arg }", i % 2 === 0);
  await wait(180);
});
if (drawn !== undefined && drawn < redraws / 2) throw new Error(`Only ${drawn} of ${redraws} redraws happened`);
await session("s.settings = { ...s.settings, darkMode: arg }", args.dark);
await keeps("log", 10, async () => {
  await page.keyboard.press("Shift+B");
  await wait(500);
  await page.keyboard.press("Shift+B");
  await wait(400);
});
await keeps("inspect", 10, async () => {
  await page.keyboard.press("e");
  await wait(600);
  await page.keyboard.press("Escape");
  await wait(500);
});
await keeps("pause", 8, async () => {
  await page.keyboard.press("q");
  await wait(700);
  await page.keyboard.press("q");
  await wait(600);
});

/** A pending choice, answered through the store with as few picks as it allows. */
const answerChoice = () =>
  session(
    "const c = s.store.state.game?.pendingChoice; if (!c || s.store.state.inFlight) return false;" +
      "return s.store.resolveChoice(c.options.slice(0, c.minSelections).map((o) => o.optionId)).then(() => true);",
  );

/** Ends the turn and answers whatever the villain phase asks until the next round is the players'. */
async function playRound() {
  const round = () => session("return s.store.state.game?.round ?? 0");
  const before = await round();
  // A game just dealt still asks for its mulligan.
  for (let i = 0; i < 6 && (await answerChoice()); i++) await wait(900);
  const button = await debug("focusRect", "basic:endTurn");
  if (!button) return false;
  await click(button);
  // With actions still open the game asks first, on a DOM box over the canvas.
  const confirm = page.getByRole("button", { name: /^end turn$/i });
  if ((await confirm.count()) > 0) await confirm.first().click();
  await wait(900);
  for (let i = 0; i < 160; i++) {
    const [now, busy, over] = await Promise.all([
      round(),
      page.evaluate(() => ["VillainPhaseOverlay", "ChoiceOverlay"].some((key) => window.__mcGame.scene.isActive(key))),
      session("return !!s.store.state.game?.outcome"),
    ]);
    if (over) return false;
    if (now > before && !busy) return true;
    if (!(await answerChoice())) await page.keyboard.press("Enter");
    await wait(500);
  }
  return false;
}

await measure("villain phase", 1000, async () => ((await playRound()) ? "" : "did not reach the next round"));

if (wanted("long log")) {
  await page.keyboard.press("Shift+B");
  await wait(900);
  const rect = await debug("logRect");
  if (!rect) console.log("long log: not reached");
  else {
    // A game long enough is slow to play out, so the panel is handed its own lines again and again. A rebuild writes
    // the real ones back, so only work that leaves the table standing measures 150.
    const padded = await page.evaluate(() => {
      // The new tables' log has rows under headings, each with an id of its own.
      const table = document.querySelector("mc-table-log");
      if (table) {
        const own = table.groups.flatMap((group) => group.rows);
        const rows = Array.from({ length: 150 }, (_, i) => ({ ...own[i % own.length], id: `bench-${i}` }));
        table.groups = [{ id: "bench", heading: "Bench", rows }];
        return `${own.length} rows repeated to ${rows.length}`;
      }
      const log = document.querySelector("mc-game-log");
      const own = [...log.lines];
      log.lines = Array.from({ length: 150 }, (_, i) => ({ ...own[i % own.length] }));
      return `${own.length} lines repeated to ${log.lines.length}`;
    });
    await measure("long log scroll", 600, async () => {
      await wheel(rect, -3000);
      await wheel(rect, 3000);
      return padded;
    });
    await page.keyboard.press("Shift+B");
    await wait(600);
  }
}

await keeps("games", 5, async () => {
  await page.evaluate(() => window.__mcGame.scene.getScene("Board").scene.start("Title"));
  await wait(1500);
  await page.evaluate(async () => {
    const { appSession } = await import("/src/session.ts");
    const { startCrowdedGame } = await import("/src/store/dev-crowded-game.ts");
    await startCrowdedGame(appSession().store);
    window.__mcGame.scene.getScene("Title").scene.start("Board");
  });
  await page.waitForFunction(() => window.__mcGame.scene.isActive("Board"), null, { timeout: 30_000 });
  await wait(2500);
});

if (errors.length) console.log("PAGE ERRORS", errors.slice(0, 5));
await browser.close();
await releaseLock();
