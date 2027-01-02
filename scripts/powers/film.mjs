#!/usr/bin/env node
/**
 * Films powers in the real game: each hero's basic attack on Rhino, on every table that plays powers and the screens it
 * has to work on. The page's clock is stopped and moved a sixtieth of a second for each picture, so a film is true
 * however slow the machine.
 *
 *   node scripts/powers/film.mjs <clips, thor,storm> [--url http://localhost:5173] [--layouts all|a,b]
 *     [--screens desktop,pixel | all] [--minion] [--jobs 3] [--reel <folder>]
 *
 * Each goes to `.media/powers/film/<clip>-<screen>-<layout>/`: the frames, `film.mp4`, and `sheet.jpg`, its moments
 * side by side. `--minion` attacks a minion instead, which a small table draws elsewhere and smaller. `--reel`
 * also joins them, in the order given, into `<folder>/<screen>.mp4` and a small moving picture of it, `<screen>.webp`:
 * what a pull request shows.
 *
 * Needs ffmpeg, and a dev server (`pnpm dev`) with the art: started again after `render.mjs --put`, since it lists the
 * sheets as it starts. Film no more than about a dozen at once; nothing else may use the graphics card meanwhile.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { CHARACTERS, CLIPS, powerExtraMs } from "../../packages/client/src/view/power-clips.ts";
import { SIZES } from "../lib/screen-sizes.mjs";
import { launch, openPage } from "../lib/table-shots.mjs";

const root = path.resolve(import.meta.dirname, "../..");
/** Anything narrower than a desktop is touched, and a phone has twice the pixels. */
const SCREENS = Object.fromEntries(
  Object.entries(SIZES).map(([name, viewport]) => [
    name,
    { viewport, scale: Math.min(viewport.width, viewport.height) < 500 ? 2 : 1, touch: viewport.width <= 1024 },
  ]),
);
/** From the attack on, which is when its command is sent: the gathering, the blow and what it leaves. A power that
 * stays for longer is filmed for longer. */
const SECONDS = 1.8;
/** The moments on `sheet.jpg`, in frames; those after the hit lie further apart in a longer film. */
const MOMENTS = [18, 28, 36, 42, 46, 50, 56, 62, 70, 80, 92, 106];

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    url: { type: "string", default: "http://localhost:5173" },
    layouts: { type: "string", default: "all" },
    screens: { type: "string", default: "desktop,pixel" },
    minion: { type: "boolean", default: false },
    jobs: { type: "string", default: "3" },
    reel: { type: "string" },
  },
});
const pick = (given, all, what) => {
  const wanted = given === "all" ? all : given.split(",");
  const unknown = wanted.filter((one) => !all.includes(one));
  if (unknown.length > 0) throw new Error(`no such ${what}: ${unknown.join(", ")} (there are ${all.join(", ")})`);
  return wanted;
};
const jobs = Number(values.jobs);
if (!Number.isInteger(jobs) || jobs < 1) throw new Error("--jobs is how many to film at once: 1 or more");
if (positionals.length !== 1) throw new Error("which powers? node scripts/powers/film.mjs thor,storm");
const clips = pick(positionals[0], Object.keys(CLIPS), "power");
const screens = pick(values.screens, Object.keys(SCREENS), "screen");

/** In the page: a game against Rhino with this hero in hero form, on the player's turn; null, or why there is none. */
async function setUp({ identity, minion, strong = false, seed = 7 }) {
  const { appSession } = await import("/src/session.ts");
  const { nextTurn } = await import("/src/store/dev-game-steps.ts");
  const { currentStarterDecks } = await import("/src/content/pool.ts");
  const { store } = appSession();
  const deck = currentStarterDecks().find(({ identityCardId }) => identityCardId === identity);
  if (!deck) return `no starter deck of ${identity}`;
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: deck.id }],
    seed,
    ...(minion ? { stack: { encounter: ["01104", "01110"] } } : {}),
  });
  if (!store.state.game) return store.state.error ?? "no game";
  const hero = () => store.state.game.players[0];
  const pause = () => new Promise((resolve) => setTimeout(resolve, 400));
  /** Until it is the player's turn and they are a hero. */
  const ready = async () => {
    for (let n = 0; n < 20; n++) {
      await nextTurn(store);
      const mine = store.state.legal?.actions?.kind === "turn" && store.state.game.step.phase === "player";
      if (mine && hero().identity.form !== "alterEgo") return true;
      if (mine) {
        await store.dispatch({ type: "changeForm", playerId: hero().playerId });
        if (store.state.error)
          await store.dispatch({ type: "changeForm", playerId: hero().playerId, to: { heroForm: 0 } });
      } else await pause();
    }
    return false;
  };
  const scenes = globalThis.__mcGame.scene;
  for (const scene of scenes.getScenes(true)) scenes.stop(scene.sys.settings.key);
  if (!(await ready())) return `never a hero's turn: ${store.state.error}`;
  const legal = () => store.state.legal?.actions?.legal ?? [];
  const mayAttack = () =>
    legal().some(({ action }) => action.kind === "basicAttack" && action.instanceId === hero().identity.instanceId);
  // Some have to do something first: Vision starts as a ghost, who cannot attack
  if (!mayAttack()) {
    const own = legal().find(
      ({ action }) => action.kind === "useAbility" && action.instanceId === hero().identity.instanceId,
    );
    if (own) await store.dispatch(own.example);
    await ready();
    if (!mayAttack())
      return `may not attack; could: ${[...new Set(legal().map(({ action }) => action.kind))].join(", ")}`;
  }
  // A Hydra Bomber, with so few of its two hit points left that the next blow beats it: both, for a hero whose first
  // blow does (`strong`)
  let blow = 0;
  for (let round = 0; minion && round < 6; round++) {
    const game = store.state.game;
    const foe = Object.values(game.instances).find(
      (each) => each.cardId === "01110" && each.engagedWith === hero().playerId,
    );
    if (foe && (strong || (blow > 0 && 2 - foe.damage <= blow))) {
      globalThis.__target = foe.instanceId;
      break;
    }
    const attack = store.state.legal.actions.legal.find(
      ({ action }) => action.kind === "basicAttack" && action.instanceId === hero().identity.instanceId,
    );
    if (foe && attack) await store.dispatch({ ...attack.example, targetInstanceId: foe.instanceId });
    // Whatever the attack sets off has to be answered before the minion goes
    await ready();
    const beaten = foe && store.state.game.instances[foe.instanceId]?.engagedWith !== hero().playerId;
    if (beaten) return setUp({ identity, minion, strong: true, seed });
    if (foe) blow = store.state.game.instances[foe.instanceId].damage - foe.damage;
    await store.dispatch({ type: "endTurn", playerId: hero().playerId });
    if (await ready()) continue;
    // Rhino was too strong for them: another shuffle
    if (store.state.game.outcome && seed < 12) return setUp({ identity, minion, strong, seed: seed + 1 });
    return `no turn after that: ${store.state.game.outcome?.reason ?? store.state.error}`;
  }
  if (minion && !globalThis.__target) return "no minion came";
  scenes.start("Board");
  return null;
}

/** In the page: the hero's basic attack; null, or why there is none. */
async function attack(clip) {
  const { appSession } = await import("/src/session.ts");
  const { store } = appSession();
  const hero = store.state.game.players[0].identity.instanceId;
  const found = store.state.legal.actions.legal.find(
    ({ action }) => action.kind === "basicAttack" && action.instanceId === hero,
  );
  if (!found) return "no basic attack to make";
  const target = globalThis.__target;
  await store.dispatch(target ? { ...found.example, targetInstanceId: target } : found.example);
  // No to whatever may be done about it, such as a card that adds to it. What is asked once the power plays stays open:
  // an answer would end it
  const plays = () => JSON.stringify(globalThis.__mcBoardDebug.looseMotion().plan ?? null).includes(`"${clip}"`);
  for (let n = 0; n < 20 && !plays() && store.state.legal?.actions?.kind === "choice"; n++) {
    const { options, minSelections } = store.state.legal.actions.choice;
    await store.resolveChoice(options.slice(0, minSelections).map(({ optionId }) => optionId));
  }
  const { game, error } = store.state;
  if (!error && target && game.instances[target]?.engagedWith === game.players[0].playerId)
    return "the minion is still there";
  return error ?? null;
}

const browser = await launch();
// Powers play where heroes are dragged onto their target: the game says which tables those are
const asked = await browser.newPage();
await asked.goto(values.url).catch(() => {
  throw new Error(`no game at ${values.url}: start one with \`pnpm dev\`, or say where it is with --url`);
});
const tables = await asked.evaluate(async () => {
  const { TABLE_LAYOUTS } = await import("/src/table-layouts/index.ts");
  return TABLE_LAYOUTS.filter(({ dragsToTarget }) => dragsToTarget).map(({ id }) => id);
});
await asked.close();
const layouts = pick(values.layouts, tables, "table that plays powers");

const folderOf = ({ clip, screen, layout }) =>
  path.join(root, ".media/powers/film", [clip, ...(values.minion ? ["minion"] : []), screen, layout].join("-"));
const X264 = ["-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart"];

async function film({ clip, screen, layout }) {
  const character = CHARACTERS.find((each) => each.clip === clip);
  if (!character) throw new Error("only a hero's own power can be filmed: no one in CHARACTERS has it");
  const page = await openPage(browser, SCREENS[screen], layout, {
    motion: true,
    settings: { notOfferedNotices: false, inputGlyphs: false },
  });
  try {
    await page.route("**/*.mp3*", (route) =>
      route.request().resourceType() === "script" ? route.continue() : route.abort(),
    );
    await page.clock.install();
    await page.goto(`${values.url}/?screen=board&unlock=all`, { timeout: 180_000 });
    await page.waitForFunction(() => globalThis.__mcGame?.scene.isActive("Board"), undefined, { timeout: 180_000 });
    await page.waitForFunction(
      async () => (await import("/src/session.ts")).appSession().store.state.game !== null,
      undefined,
      { timeout: 60_000 },
    );
    const problem = await page.evaluate(setUp, { identity: character.identity, minion: values.minion });
    if (problem) throw new Error(problem);
    await page.waitForTimeout(6000);
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2000));
    for (let i = 0; i < 40; i++) {
      await page.clock.runFor(4);
      await page.waitForTimeout(60);
    }
    await page.evaluate(() => document.getElementById("mc-boot-loader")?.remove());

    const folder = folderOf({ clip, screen, layout });
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    const sent = page.evaluate(attack, clip);
    // Read below; a picture that fails first must not leave it unheard
    sent.catch(() => {});
    let played = false;
    const frames = Math.round((SECONDS + powerExtraMs(clip) / 1000) * 60);
    for (let i = 0; i < frames; i++) {
      await page.clock.runFor(i % 3 === 0 ? 16 : 17);
      // The engine answers in real time, on its worker
      if (i === 3) await page.waitForTimeout(200);
      played ||= await page.evaluate((name) => {
        const { plan, at } = globalThis.__mcBoardDebug.looseMotion();
        const power = plan?.acts.find((act) => act.kind === "power" && act.clip === name);
        // To the blow at least: an answer, or another card, can end it early
        return at !== null && power !== undefined && at >= power.hit;
      }, clip);
      const shot = await page.screenshot({ type: "jpeg", quality: 93 });
      writeFileSync(path.join(folder, `${String(i).padStart(3, "0")}.jpg`), shot);
    }
    const refused = await sent;
    if (refused) throw new Error(refused);
    if (!played)
      throw new Error("the power did not play: is the sheet in art/powers, and the server started after it?");
    const input = ["-v", "error", "-y", "-framerate", "60", "-i", path.join(folder, "%03d.jpg")];
    execFileSync("ffmpeg", [
      ...input,
      "-vf",
      "crop=trunc(iw/2)*2:trunc(ih/2)*2",
      ...X264,
      path.join(folder, "film.mp4"),
    ]);
    const wide = SCREENS[screen].viewport.width > SCREENS[screen].viewport.height;
    const HIT = 50;
    const longer = (frames - HIT) / (SECONDS * 60 - HIT);
    const moments = MOMENTS.map((at) => `eq(n\\,${at > HIT ? Math.round(HIT + (at - HIT) * longer) : at})`).join("+");
    const tile = wide ? "scale=640:-2,tile=3x4" : "scale=330:-2,tile=6x2";
    const still = ["-fps_mode", "passthrough", "-frames:v", "1", path.join(folder, "sheet.jpg")];
    execFileSync("ffmpeg", [...input, "-vf", `select=${moments},${tile}`, ...still]);
    console.log(path.relative(root, path.join(folder, "sheet.jpg")));
  } finally {
    await page.context().close();
  }
}

const todo = screens.flatMap((screen) => layouts.flatMap((layout) => clips.map((clip) => ({ clip, screen, layout }))));
let failed = 0;
await Promise.all(
  Array.from({ length: jobs }, async () => {
    for (let next = todo.shift(); next; next = todo.shift())
      await film(next).catch((error) => {
        failed += 1;
        console.error(`FAILED ${Object.values(next).join("-")}: ${error.message.split("\n")[0]}`);
      });
  }),
);
await browser.close();
if (values.reel && failed === 0) {
  mkdirSync(values.reel, { recursive: true });
  for (const screen of screens) {
    const list = path.join(root, ".media/powers/film", `${screen}.txt`);
    const films = clips.flatMap((clip) => layouts.map((layout) => folderOf({ clip, screen, layout })));
    writeFileSync(list, films.map((folder) => `file '${folder.replaceAll("\\", "/")}/film.mp4'\n`).join(""));
    const reel = path.join(values.reel, screen);
    const { width, height } = SIZES[screen];
    const size = `fps=20,scale=${width > height ? 720 : 330}:-2:flags=lanczos`;
    const moving = ["-c:v", "libwebp_anim", "-q:v", "42", "-compression_level", "4", "-loop", "0"];
    const joined = ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list];
    execFileSync("ffmpeg", [...joined, "-c", "copy", "-movflags", "+faststart", `${reel}.mp4`]);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `${reel}.mp4`, "-vf", size, ...moving, `${reel}.webp`]);
    console.log(`${reel}.mp4, ${reel}.webp`);
  }
}
process.exitCode = failed > 0 ? 1 : 0;
