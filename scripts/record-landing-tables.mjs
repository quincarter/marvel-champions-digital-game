#!/usr/bin/env node
/**
 * Records the landing page's three tables ("One game, three tables", `packages/client/site/landing/tables/`): a short
 * clip of real play on each, wide and upright, with English and Spanish cards, and the picture each clip starts from.
 * Run it again whenever a table's look changes; nothing in it is edited by hand.
 *
 * The page's clock is stopped and moved a sixtieth of a second for every picture taken, so each clip is a true 60 frames
 * a second however slow the machine is.
 *
 * Needs ffmpeg and a dev server with the card art (`pnpm assets:fetch`, then `pnpm dev`):
 *   node scripts/record-landing-tables.mjs [--url http://localhost:5173] [--only face-off-wide] [--out <folder>] [--jobs 3]
 * With `--docs <folder>` it takes the docs site's still pictures of the tables instead (its `src/assets/`).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { chromium } from "playwright";

const { values } = parseArgs({
  options: {
    url: { type: "string", default: "http://localhost:5173" },
    only: { type: "string", default: "" },
    out: {
      type: "string",
      default: fileURLToPath(new URL("../packages/client/site/landing/tables/", import.meta.url)),
    },
    jobs: { type: "string", default: "3" },
    docs: { type: "string" },
  },
});

const SHAPES = {
  wide: { viewport: { width: 1440, height: 900 }, scale: 1, width: 1200, touch: false, crf: 30 },
  tall: { viewport: { width: 390, height: 780 }, scale: 2, width: 540, touch: true, crf: 30 },
};

/** What each clip shows: the dev jump it opens on, and what is played there. */
const CLIPS = {
  classic: { wide: ["hand-drag", playFromHand], tall: ["attackers", attackByButtons] },
  playmat: { wide: ["setup", setTheTable], tall: ["setup", setTheTable] },
  "face-off": { wide: ["attackers", attackByDragging], tall: ["attackers", attackByButtons] },
};

/** The docs site's pictures: the table, the dev jump, the screen, and what is done before the picture is taken. */
const DOCS = {
  "table-classic": ["classic", "zola-full", [1440, 900]],
  "table-playmat": ["playmat", "zola-full", [1440, 900]],
  "table-face-off": ["face-off", "zola-full", [1440, 900]],
  "table-face-off-tucked": [
    "face-off",
    "attackers",
    [1440, 900],
    { characterCards: "tucked", characterCard: "tucked" },
  ],
  "table-playmat-phone": ["playmat", "zola-full", [412, 924]],
  "table-face-off-phone": ["face-off", "zola-full", [412, 924]],
  "table-face-off-sideways": ["face-off", "zola-full", [860, 412]],
  "table-playmat-tablet": ["playmat", "zola-full", [1024, 768]],
  "table-face-off-ultrawide": ["face-off", "zola-full", [3440, 1440]],
  "table-drag": ["face-off", "attackers", [1440, 900], undefined, holdADrag],
  "table-forms": ["playmat", "forms&hero=antman", [1440, 900], undefined, askTheForm],
};

/** Nothing that waits for a press, talks over the play or covers the table. */
const QUIET = {
  version: 1,
  battleBanter: false,
  missionCard: false,
  musicVolume: 0,
  notOfferedNotices: false,
  inputGlyphs: false,
};

const board = (page, method, ...args) =>
  page.evaluate(([name, rest]) => globalThis.__mcBoardDebug?.[name](...rest) ?? null, [method, args]);
const game = (page, read) =>
  page.evaluate(async (body) => {
    const { appSession } = await import("/src/session.ts");
    // eslint-disable-next-line no-new-func
    return new Function("g", `return (${body})(g)`)(appSession().store.state.game);
  }, String(read));

async function until(read, what, ms = 60_000) {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 100))) {
    const got = await read().catch(() => null);
    if (got) return got;
  }
  throw new Error(`waited too long for ${what}`);
}

/** Moves the stopped clock one frame at a time, taking a picture of each, with a pointer the viewer can follow. */
async function camera(page, shape, folder) {
  const { touch, viewport } = shape;
  await page.evaluate((finger) => {
    const dot = document.createElement("div");
    dot.id = "pointer";
    const size = finger ? 34 : 22;
    dot.style.cssText = `position:fixed;z-index:99999;left:0;top:0;width:${size}px;height:${size}px;margin:-${size / 2}px;border-radius:50%;background:#fffa;border:3px solid #111;pointer-events:none;opacity:0`;
    document.body.append(dot);
  }, touch);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 200));
  const cdp = await page.context().newCDPSession(page);
  const finger = (type, at) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [{ ...at, id: 1 }] : [] });
  let frames = 0;
  let down = false;
  let at = { x: viewport.width * 0.6, y: viewport.height * 0.7 };
  const hold = async (seconds) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      await page.clock.runFor(frames % 3 === 0 ? 16 : 17);
      await page.screenshot({ path: path.join(folder, `${String(frames++).padStart(5, "0")}.jpg`), quality: 94 });
    }
  };
  const glide = async (to, seconds = 0.45) => {
    const from = at;
    const steps = Math.round(seconds * 60);
    for (let i = 1; i <= steps; i++) {
      const k = (1 - Math.cos((Math.PI * i) / steps)) / 2;
      at = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
      await page.evaluate(({ x, y }) => {
        const dot = document.getElementById("pointer");
        dot.style.transform = `translate(${x}px, ${y}px)`;
        dot.style.opacity = "1";
      }, at);
      if (!touch) await page.mouse.move(at.x, at.y);
      else if (down) await finger("touchMove", at);
      await hold(1 / 60);
    }
  };
  const press = async () => {
    down = true;
    await (touch ? finger("touchStart", at) : page.mouse.down());
    await hold(0.07);
  };
  const lift = async () => {
    down = false;
    await (touch ? finger("touchEnd") : page.mouse.up());
  };
  /** The middle of what the focus ring calls `key`, or a point `up` of the way down it. */
  const spot = async (key, up = 0.45) => {
    const r = await until(() => board(page, "focusRect", key), key, 5000);
    return { x: r.x + r.width / 2, y: r.y + r.height * up };
  };
  return {
    page,
    hold,
    spot,
    tap: async (key, after = 0.8) => {
      await glide(await spot(key));
      await press();
      await lift();
      await hold(after);
    },
    drag: async (from, to, after) => {
      await glide(from);
      await press();
      await glide(to, 0.8);
      await hold(0.7);
      await lift();
      await hold(after);
    },
    viewport,
  };
}

/** Drops an upgrade on the ally it goes on, straight out of the hand, and pays for it with the card nobody can play. */
async function playFromHand({ page, hold, spot, tap, drag }) {
  const [inspired, hawkeye, spare] = await game(page, (g) => {
    const find = (cards, code) => cards.find((id) => g.instances[id].cardId === code);
    const [me] = g.players;
    return [find(me.hand, "01074"), find(me.playArea, "01066"), find(me.hand, "01012")];
  });
  await hold(0.6);
  await drag(await spot(`card:${inspired}`, 0.25), await spot(`card:${hawkeye}`), 0.8);
  await tap(`card:${spare}`, 0.5);
  await tap("payment:pay", 2.2);
}

/** The hero attacks the villain, then an ally does, each dragged onto him. */
async function attackByDragging({ page, hold, spot, drag }) {
  const { hero, ally, villain } = await game(page, cast);
  await hold(0.6);
  await drag(await spot(`card:${hero}`), await spot(`card:${villain}`), 2.2);
  await drag(await spot(`card:${ally}`), await spot(`card:${villain}`), 1.8);
}

/** The same attacks with the buttons a phone starts with: he is the only enemy, so picking who attacks is enough. */
async function attackByButtons({ page, hold, tap }) {
  const { hero, ally } = await game(page, cast);
  await hold(0.6);
  await tap("basic:attack");
  await tap(`card:${hero}`, 2.2);
  await tap("basic:attack");
  await tap(`card:${ally}`, 2.2);
}

const cast = (g) => ({
  hero: g.players[0].identity.instanceId,
  ally: g.players[0].playArea.find((id) => g.cardPool[g.instances[id].cardId].type === "ally"),
  villain: g.activeVillainId,
});

/** The table sets itself up and deals the opening hand. */
async function setTheTable({ hold }) {
  await hold(9.5);
}

/** A page with `table` picked, in `language`, and nothing on it that a player hasn't asked for. */
async function openPage(browser, { table, language, viewport, scale, touch, extra }) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: scale,
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: "no-preference",
    locale: language === "es" ? "es-ES" : "en-US",
  });
  await context.addInitScript(
    (settings) => {
      localStorage.setItem("mc-settings", settings);
      localStorage.setItem("mc-guide", JSON.stringify({ version: 1, level: "off", chooserSeen: true }));
      localStorage.setItem("mc-achievements-seen", "[]");
    },
    JSON.stringify({ ...QUIET, tableLayout: table, cardLanguage: language, appLanguage: language, ...extra }),
  );
  // No music, so no "Now playing" label over the table.
  await context.route("**/*.mp3*", (route) =>
    // The dev server also serves the modules that say where each track is, and those must load.
    route.request().resourceType() === "script" ? route.continue() : route.abort(),
  );
  return context.newPage();
}

/** Opens a dev jump on the player's turn, past the table's way in and the last of the art. */
async function openTurn(page, fixture) {
  await page.goto(`${values.url}/?screen=board&unlock=all&fixture=${fixture}`, { timeout: 180_000 });
  await until(async () => (await board(page, "selectionKind")) === "idle", "the turn", 90_000);
  await page.waitForTimeout(12_000);
}

async function record(browser, name) {
  const [, table, shapeName, language] = /^(.+)-(wide|tall)-(en|es)$/.exec(name);
  const shape = SHAPES[shapeName];
  const [scene, play] = CLIPS[table][shapeName];
  const page = await openPage(browser, { ...shape, table, language });
  const folder = mkdtempSync(path.join(tmpdir(), `mc-${name}-`));
  try {
    await page.clock.install();
    if (scene === "setup") {
      await page.goto(`${values.url}/?screen=setup-deal&unlock=all&scenario=rhino&deck=core-spider-man-justice`, {
        timeout: 180_000,
      });
      await until(
        () => page.evaluate(() => globalThis.__mcSetupDealDebug?.table()?.motion === "opening"),
        "the table to start setting up",
        180_000,
      );
    } else await openTurn(page, scene);
    await play(await camera(page, shape, folder));
    const input = ["-y", "-loglevel", "error", "-framerate", "60", "-i", path.join(folder, "%05d.jpg")];
    const file = path.join(values.out, name);
    const size = `scale=${shape.width}:-2:flags=lanczos`;
    execFileSync("ffmpeg", [
      ...[...input, "-vf", size, "-c:v", "libx264", "-preset", "veryslow", "-crf", String(shape.crf)],
      ...["-pix_fmt", "yuv420p", "-movflags", "+faststart", `${file}.mp4`],
    ]);
    // A table being set up starts empty, so the picture under that clip is its last frame.
    const still = scene === "setup" ? `reverse,${size}` : size;
    execFileSync("ffmpeg", [...input, "-vf", still, "-frames:v", "1", "-quality", "78", `${file}.webp`]);
  } finally {
    await page.context().close();
    rmSync(folder, { recursive: true, force: true });
  }
}

/** The hero held over the villain, with the arrow and its words up. */
async function holdADrag(page) {
  const { hero, villain } = await game(page, cast);
  const [from, to] = [
    await board(page, "focusRect", `card:${hero}`),
    await board(page, "focusRect", `card:${villain}`),
  ];
  await page.mouse.move(from.x + from.width / 2, from.y + from.height * 0.45);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height * 0.45, { steps: 20 });
}

async function askTheForm(page) {
  const button = await board(page, "focusRect", "basic:changeForm");
  await page.mouse.click(button.x + button.width / 2, button.y + button.height / 2);
}

async function shoot(browser, name) {
  const [, id, language] = /^(.+)-(en|es)$/.exec(name);
  const [table, fixture, [width, height], options, act] = DOCS[id];
  const page = await openPage(browser, {
    ...{ table, language, viewport: { width, height }, scale: width < 1000 ? 2 : 1, touch: width < 1100 },
    extra: options ? { layoutOptions: { [table]: options } } : {},
  });
  const png = path.join(values.docs, `${name}.png`);
  try {
    await openTurn(page, fixture);
    await act?.(page);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: png });
    const file = png.replace(".png", ".webp");
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", png, "-quality", "80", file]);
  } finally {
    rmSync(png, { force: true });
    await page.context().close();
  }
}

const names = values.docs
  ? Object.keys(DOCS)
  : Object.keys(CLIPS).flatMap((table) => Object.keys(SHAPES).map((shape) => `${table}-${shape}`));
const wanted = names.flatMap((name) => [`${name}-en`, `${name}-es`]).filter((name) => name.includes(values.only));
mkdirSync(values.docs ?? values.out, { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });
const failed = [];
await Promise.all(
  Array.from({ length: Number(values.jobs) }, async () => {
    for (let name = wanted.shift(); name; name = wanted.shift())
      await (values.docs ? shoot : record)(browser, name).then(
        () => console.log(name),
        (error) => failed.push(`${name}: ${error.message}`),
      );
  }),
);
await browser.close();
if (failed.length) {
  console.error(failed.join("\n"));
  process.exit(1);
}
