import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { PAD, installPad, padHold, padRelease, padTap, padWake } from "./pad-e2e-helpers.js";
import { installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { SHOT, boardUp } from "./x-men-helpers.js";

/**
 * The other heroes' View and Act from a controller and the keyboard (#1079, asked for by GarethMagis on Discord). View
 * is LB + the seat's face button or F1-F4, Act RB + the face button or Shift+F1-F4. Played on the off-turn dev game
 * (`store/dev-off-turn-game.ts`): Spider-Man's turn, with Deadpool (seat 2, so B and F2) holding an Action.
 */

const store = <T>(page: Page, read: (s: any) => T): Promise<T> =>
  page.evaluate(async (source) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { store: unknown } };
    return new Function("s", `return (${source})(s)`)(appSession().store.state);
  }, read.toString()) as Promise<T>;

async function openOffTurnGame(page: Page): Promise<{ p1: string; p2: string }> {
  await installWave6Helpers(page);
  await openApp(page);
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { store: unknown } };
    const { startOffTurnDevGame } = (await import(/* @vite-ignore */ "/src/store/dev-off-turn-game.ts")) as unknown as {
      startOffTurnDevGame: (store: unknown) => Promise<void>;
    };
    await startOffTurnDevGame(appSession().store);
    const scenes = (
      window as unknown as {
        __mcGame: {
          scene: {
            getScenes: (a: boolean) => { sys: { settings: { key: string } } }[];
            stop: (k: string) => void;
            start: (k: string) => void;
          };
        };
      }
    ).__mcGame.scene;
    for (const s of scenes.getScenes(true)) scenes.stop(s.sys.settings.key);
    scenes.start("Board");
  });
  await boardUp(page);
  await waitFor(
    async () => ((await store(page, (s) => s.offTurnSeats.length)) > 0 ? true : null),
    "the off-turn offer",
    15000,
  );
  const [p1, p2] = await store(page, (s) => s.game.players.map((p: { playerId: string }) => p.playerId));
  return { p1: p1!, p2: p2! };
}

test("F2 views the second hero's side, Shift+F2 acts for them, and Esc brings the board back", async ({
  page,
}, info) => {
  test.skip(info.project.name === "phone", "a keyboard is a desktop's");
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  const { p2 } = await openOffTurnGame(page);
  await settle(page, { quietMs: 600, maxMs: 4000 });

  // Under Pause the table's keys are off: F2 views nobody (and the browser's Help never opens over it).
  await page.keyboard.press("Escape");
  await waitFor(async () => ((await activeScenes(page)).includes("PauseOverlay") ? true : null), "Pause", 10000);
  await page.keyboard.press("F2");
  await page.keyboard.press("Shift+F2");
  await settle(page, { quietMs: 400, maxMs: 3000 });
  expect(await store(page, (s) => [s.peekSeat, s.offTurnSeat])).toEqual([null, null]);
  await page.keyboard.press("Escape");
  await waitFor(async () => (!(await activeScenes(page)).includes("PauseOverlay") ? true : null), "Pause shut", 10000);
  await settle(page, { quietMs: 600, maxMs: 4000 });

  await page.keyboard.press("F2");
  await waitFor(async () => ((await store(page, (s) => s.peekSeat)) === p2 ? true : null), "Deadpool's side", 10000);
  if (SHOT) await page.screenshot({ path: `${SHOT}/seat-rail-keyboard-view.png` });
  await page.keyboard.press("Escape");
  await waitFor(async () => ((await store(page, (s) => s.peekSeat)) === null ? true : null), "back", 10000);
  await settle(page, { quietMs: 600, maxMs: 4000 });

  await page.keyboard.press("Shift+F2");
  await waitFor(
    async () => ((await store(page, (s) => s.offTurnSeat)) === p2 ? true : null),
    "the board takes Deadpool's seat",
    10000,
  );
  expect(await store(page, (s) => s.perspectiveId)).toBe(p2);
  expect(errors).toEqual([]);
});

test("LB + B views the second hero's side and RB + B acts for them, on a pad", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "a controller is a desktop's");
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await installPad(page);
  const { p2 } = await openOffTurnGame(page);
  await settle(page, { quietMs: 600, maxMs: 4000 });
  await padWake(page);

  // With Act on the rail RB is a modifier too, but a quick tap of it alone still jumps zones and acts for nobody.
  const focused = (): Promise<string | null> =>
    page.evaluate(
      () =>
        (window as unknown as { __mcBoardDebug?: { focusedKey(): string | null } }).__mcBoardDebug?.focusedKey() ??
        null,
    );
  const before = await focused();
  await padTap(page, PAD.rb);
  await waitFor(async () => ((await focused()) !== before ? true : null), "RB's tap jumps to the next zone", 10000);
  expect(await store(page, (s) => s.offTurnSeat)).toBeNull();
  await padTap(page, PAD.lb);
  await settle(page, { quietMs: 400, maxMs: 3000 });

  await padHold(page, PAD.lb);
  await padTap(page, PAD.b);
  await padRelease(page, PAD.lb);
  await waitFor(async () => ((await store(page, (s) => s.peekSeat)) === p2 ? true : null), "Deadpool's side", 10000);
  await padTap(page, PAD.b);
  await waitFor(async () => ((await store(page, (s) => s.peekSeat)) === null ? true : null), "back", 10000);
  await settle(page, { quietMs: 600, maxMs: 4000 });

  if (SHOT) await page.screenshot({ path: `${SHOT}/seat-rail-pad.png` });
  await padHold(page, PAD.rb);
  await padTap(page, PAD.b);
  await padRelease(page, PAD.rb);
  await waitFor(
    async () => ((await store(page, (s) => s.offTurnSeat)) === p2 ? true : null),
    "the board takes Deadpool's seat",
    10000,
  );
  expect(await store(page, (s) => s.perspectiveId)).toBe(p2);
  expect(errors).toEqual([]);
});

test("with Act on the rail, RB keeps its other jobs on a pad: LT + RB, RT + RB, and RB on a seat with no hero", async ({
  page,
}, info) => {
  test.skip(info.project.name === "phone", "a controller is a desktop's");
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await installPad(page);
  await openOffTurnGame(page);
  await settle(page, { quietMs: 600, maxMs: 4000 });
  await padWake(page);
  const focused = (): Promise<string | null> =>
    page.evaluate(
      () =>
        (window as unknown as { __mcBoardDebug?: { focusedKey(): string | null } }).__mcBoardDebug?.focusedKey() ??
        null,
    );
  const untouched = async (what: string): Promise<void> => {
    expect(await store(page, (s) => [s.peekSeat, s.offTurnSeat]), what).toEqual([null, null]);
  };

  // RB + X: seat 3 has no hero. The combo is used up: nothing acts, and RB's release is no zone jump either.
  let before = await focused();
  await padHold(page, PAD.rb);
  await padTap(page, PAD.x);
  await padRelease(page, PAD.rb);
  await settle(page, { quietMs: 400, maxMs: 3000 });
  await untouched("RB + X with no third hero");
  expect(await focused(), "no zone jump after a used RB").toBe(before);

  // RB held long and let go with no face button is no zone jump either: only a quick tap, or a direct pick, jumps.
  before = await focused();
  await padHold(page, PAD.rb);
  await page.waitForTimeout(900);
  await padRelease(page, PAD.rb);
  await settle(page, { quietMs: 400, maxMs: 3000 });
  await untouched("RB held alone");
  expect(await focused(), "a long unused RB is no zone jump").toBe(before);

  // RT + RB pages the abilities layer: no Act, no zone jump.
  before = await focused();
  await padHold(page, PAD.rt);
  await padTap(page, PAD.rb);
  await padRelease(page, PAD.rt);
  await settle(page, { quietMs: 400, maxMs: 3000 });
  await untouched("RT + RB");
  expect(await focused(), "RT + RB is no zone jump").toBe(before);

  // LT + RB is still End turn. Peter Parker is at full HP with no basic power left to use, so nothing asks first
  // (`endTurnConfirmOf`): the turn ends, and the game moves on.
  const version = await store(page, (s) => s.version as number);
  await padHold(page, PAD.lt);
  await padTap(page, PAD.rb);
  await padRelease(page, PAD.lt);
  await waitFor(
    async () => ((await store(page, (s) => s.version as number)) > version ? true : null),
    "LT + RB ends Spider-Man's turn",
    10000,
  );
  expect(await activeScenes(page)).not.toContain("EndTurnConfirmOverlay");
  await untouched("LT + RB");
  expect(errors).toEqual([]);
});

const pickView = (page: Page): Promise<{ ids: string[] } | null> =>
  page.evaluate(
    () =>
      (window as unknown as { __mcBoardDebug?: { pickView(): { ids: string[] } | null } }).__mcBoardDebug?.pickView() ??
      null,
  );

test("an open direct pick owns RB + a face button and Shift+F: neither acts for the rail's hero", async ({
  page,
}, info) => {
  test.skip(info.project.name === "phone", "a controller is a desktop's");
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await installPad(page);
  await openOffTurnGame(page);
  await settle(page, { quietMs: 600, maxMs: 4000 });
  await padWake(page);
  // Spider-Man flips to hero (LT + B), then attacks (LT + A): "which target?" opens as a direct pick.
  await padHold(page, PAD.lt);
  await padTap(page, PAD.b);
  await padRelease(page, PAD.lt);
  await settle(page, { quietMs: 600, maxMs: 4000 });
  await padHold(page, PAD.lt);
  await padTap(page, PAD.a);
  await padRelease(page, PAD.lt);
  await waitFor(async () => ((await pickView(page)) !== null ? true : null), "the attack's target pick", 10000);
  // RB + A is the pick's ninth slot, empty here: it picks nothing and acts for nobody.
  await padHold(page, PAD.rb);
  await padTap(page, PAD.a);
  await padRelease(page, PAD.rb);
  await page.keyboard.press("Shift+F2");
  await settle(page, { quietMs: 400, maxMs: 3000 });
  expect(await store(page, (s) => [s.peekSeat, s.offTurnSeat])).toEqual([null, null]);
  expect(await pickView(page), "the pick is still open").not.toBeNull();
  await padTap(page, PAD.b);
  expect(errors).toEqual([]);
});

test("on a Switch layout, RB + the button that means B acts for the second hero", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "a controller is a desktop's");
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  // A Nintendo Pro Controller: with the Switch layout on (the default), the bottom button (index 0) means B.
  await page.addInitScript(() => {
    const pad = {
      connected: true,
      id: "Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)",
      index: 0,
      mapping: "standard",
      timestamp: 0,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
      axes: [0, 0, 0, 0],
    };
    (window as unknown as { __fakePad: unknown }).__fakePad = pad;
    Object.defineProperty(navigator, "getGamepads", {
      value: () => {
        pad.timestamp = performance.now();
        return [pad];
      },
      configurable: true,
    });
  });
  const { p2 } = await openOffTurnGame(page);
  await settle(page, { quietMs: 600, maxMs: 4000 });
  await padWake(page);
  // The right button (index 1) means A on this layout: seat 1, Spider-Man's own, which has no Act. Nothing happens.
  await padHold(page, PAD.rb);
  await padTap(page, 1);
  await padRelease(page, PAD.rb);
  await settle(page, { quietMs: 400, maxMs: 3000 });
  expect(await store(page, (s) => s.offTurnSeat)).toBeNull();
  // The bottom button (index 0) means B: seat 2, Deadpool.
  await padHold(page, PAD.rb);
  await padTap(page, 0);
  await padRelease(page, PAD.rb);
  await waitFor(
    async () => ((await store(page, (s) => s.offTurnSeat)) === p2 ? true : null),
    "the board takes Deadpool's seat",
    10000,
  );
  expect(errors).toEqual([]);
});
