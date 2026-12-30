#!/usr/bin/env node
/**
 * Records the landing page's "Three tables, one game" (`packages/client/src/site/landing/table-clips.ts`): a short clip
 * of real play on each table, wide and upright, with English and Spanish cards, and its picture, the clip's first frame
 * (its last where the table sets itself up, since that starts empty). Everything goes in the layout's own folder, whose
 * `landing/landing.json` says what is played. Run it again whenever a table's look changes; nothing is edited by hand.
 *
 * The page's clock is stopped and moved a sixtieth of a second for every picture taken, so each clip is a true 60 frames
 * a second however slow the machine is.
 *
 * Needs ffmpeg and a dev server with the card art (`pnpm assets:fetch`, then `pnpm dev`):
 *   node scripts/record-landing-tables.mjs [--url http://localhost:5173] [--only <part of a name>] [--jobs 3]
 * With `--docs <folder>` it takes the docs site's still pictures of the tables instead (its `src/assets/`).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { LAYOUTS, SCREENS, launch, layoutIds, openPage } from "./lib/table-shots.mjs";

const { values } = parseArgs({
  options: {
    url: { type: "string", default: "http://localhost:5173" },
    only: { type: "string", default: "" },
    jobs: { type: "string", default: "3" },
    docs: { type: "string" },
  },
});

/** What is played in a clip (`clips` in a layout's `landing.json`). */
const PLAYS = { fromHand, attackByDragging, attackByButtons, setUp };
/** What is on the table when a docs picture is taken (`docs`). */
const ASKS = { drag: holdADrag, forms: askTheForm };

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
async function camera(page, { touch, viewport }, folder) {
  await page.evaluate((finger) => {
    const dot = document.createElement("div");
    dot.id = "pointer";
    const size = finger ? 34 : 22;
    dot.style.cssText = `position:fixed;z-index:99999;left:0;top:0;width:${size}px;height:${size}px;margin:-${size / 2}px;border-radius:50%;background:#fffa;border:3px solid #111;pointer-events:none;opacity:0`;
    document.body.append(dot);
  }, touch);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 200));
  // Words, card art and mats arrive in real time, and the stopped clock has to tick for the game to take them in: give
  // them that before the first picture, while the table itself moves by a twentieth of a second.
  for (let i = 0; i < 50; i++) {
    await page.clock.runFor(1);
    await page.waitForTimeout(100);
  }
  // Faded out by now, but its removal waits on the stopped clock.
  await page.evaluate(() => document.getElementById("mc-boot-loader")?.remove());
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
async function fromHand({ page, hold, spot, tap, drag }) {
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
async function setUp({ hold }) {
  await hold(9.5);
}

/** The layout's page with the game's own motion, no key hints and no notices. */
async function openTable(browser, id, language, screen, settings) {
  const page = await openPage(browser, screen, id, {
    language,
    motion: true,
    settings: { notOfferedNotices: false, inputGlyphs: false, ...settings },
  });
  // No music, so no "Now playing" label over the table.
  await page.route("**/*.mp3*", (route) =>
    // The dev server also serves the modules that say where each track is, and those must load.
    route.request().resourceType() === "script" ? route.continue() : route.abort(),
  );
  return page;
}

/** Opens a dev jump on the player's turn, past the table's way in and the last of the art. */
async function openTurn(page, fixture) {
  await page.goto(`${values.url}/?screen=board&unlock=all&fixture=${fixture}`, { timeout: 180_000 });
  // The board says "idle" before its game is there, which can take a while on a cold dev server.
  await until(() => game(page, (g) => g !== null), "the game", 180_000);
  await until(async () => (await board(page, "selectionKind")) === "idle", "the turn", 90_000);
  await page.waitForTimeout(12_000);
}

async function record(browser, { name, id, language, screenName, clip }) {
  const screen = SCREENS[screenName];
  const page = await openTable(browser, id, language, screen);
  const folder = mkdtempSync(path.join(tmpdir(), "mc-table-clip-"));
  try {
    await page.clock.install();
    if (clip.fixture) await openTurn(page, clip.fixture);
    else {
      await page.goto(`${values.url}/?screen=setup-deal&unlock=all&scenario=rhino&deck=core-spider-man-justice`, {
        timeout: 180_000,
      });
      await until(
        () => page.evaluate(() => globalThis.__mcSetupDealDebug?.table()?.motion === "opening"),
        "the table to start setting up",
        90_000,
      );
    }
    await PLAYS[clip.play](await camera(page, screen, folder));
    const input = ["-y", "-loglevel", "error", "-framerate", "60", "-i", path.join(folder, "%05d.jpg")];
    const size = `scale=${screen.width}:-2:flags=lanczos`;
    execFileSync("ffmpeg", [
      ...[...input, "-vf", size, "-c:v", "libx264", "-preset", "veryslow", "-crf", "30"],
      ...["-pix_fmt", "yuv420p", "-movflags", "+faststart", `${name}.mp4`],
    ]);
    const still = clip.fixture ? size : `reverse,${size}`;
    execFileSync("ffmpeg", [...input, "-vf", still, "-frames:v", "1", "-quality", "78", `${name}.webp`]);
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

async function shoot(browser, { name, id, language, picture }) {
  const [width, height] = picture.size;
  const screen = { viewport: { width, height }, scale: width < 1000 ? 2 : 1, touch: width < 1100 };
  const page = await openTable(browser, id, language, screen, {
    ...picture.settings,
    ...(picture.options ? { layoutOptions: { [id]: picture.options } } : {}),
  });
  try {
    await openTurn(page, picture.fixture ?? "zola-full");
    await ASKS[picture.ask]?.(page);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${name}.png` });
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", `${name}.png`, "-quality", "80", `${name}.webp`]);
  } finally {
    rmSync(`${name}.png`, { force: true });
    await page.context().close();
  }
}

if (values.docs) mkdirSync(values.docs, { recursive: true });
const wanted = layoutIds()
  .flatMap((id) => {
    const { clips, docs } = JSON.parse(readFileSync(path.join(LAYOUTS, id, "landing/landing.json"), "utf8"));
    return ["en", "es"].flatMap((language) =>
      values.docs
        ? Object.entries(docs).map(([key, picture]) => ({
            ...{ id, language, picture },
            name: path.join(values.docs, `table-${id}-${key}-${language}`),
          }))
        : Object.entries(clips).map(([screenName, clip]) => ({
            ...{ id, language, screenName, clip },
            name: path.join(LAYOUTS, id, "landing", `${screenName}-${language}`),
          })),
    );
  })
  // By the end of the path alone: `<id>/landing/<wide|tall>-<en|es>`, or a docs picture's name.
  .filter(({ name }) =>
    name
      .replaceAll("\\", "/")
      .split("/")
      .slice(values.docs ? -1 : -3)
      .join("/")
      .includes(values.only),
  );
const browser = await launch();
const failed = [];
await Promise.all(
  Array.from({ length: Number(values.jobs) }, async () => {
    for (let next = wanted.shift(); next; next = wanted.shift()) {
      const { name } = next;
      await (values.docs ? shoot : record)(browser, next).then(
        () => console.log(name),
        (error) => failed.push(`${name}: ${error.message}`),
      );
    }
  }),
);
await browser.close();
if (failed.length) {
  console.error(failed.join("\n"));
  process.exit(1);
}
