import { expect, test, type Page } from "@playwright/test";
import { activeScenes, installPageHelpers, isPhonePage, settle, waitFor } from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1365: the engine lists a basic attack with only its first legal target, and the rest arrives from the engine
 * worker a moment later. Until then the Attack button is greyed with a spinner, and no press aims at the partial
 * list: a click, a tap or the shortcut key waits for the targets and then goes ahead. A fill that fails is tried again,
 * then the player is told, and a press tries once more. The `drones` fixture is Ultron with a Drone per player, so the
 * hero's attack has three enemies to choose from; `__mcBoardDebug.holdTargets` puts its targets back to loading and
 * fills them in for real after a delay.
 */

type Rect = { x: number; y: number; width: number; height: number };
type ButtonState = { enabled: boolean; loading?: true; targets: readonly string[] };

const attackButton = (page: Page): Promise<ButtonState | null> =>
  page.evaluate(() => (window as any).__mcBoardDebug.basicButton("attack"));
const selection = (page: Page): Promise<string> => page.evaluate(() => (window as any).__mcBoardDebug.selectionKind());
const attackCentre = async (page: Page): Promise<{ x: number; y: number }> => {
  const rect: Rect | null = await page.evaluate(() => (window as any).__mcBoardDebug.focusRect("basic:attack"));
  expect(rect, "the Attack button is on the board").not.toBeNull();
  return { x: rect!.x + rect!.width / 2, y: rect!.y + rect!.height / 2 };
};

async function openBoard(page: Page): Promise<void> {
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=drones");
  await page.waitForFunction(() => !!(window as unknown as { __mcBoardDebug?: unknown }).__mcBoardDebug, undefined, {
    timeout: 120_000,
  });
  await settle(page, { quietMs: 600, maxMs: 6000 });
}

/** Holds the attack's targets, presses once with `press`, and checks the press waits for them, then aims. */
async function pressWhileLoading(page: Page, press: () => Promise<void>, what: string): Promise<void> {
  expect(await page.evaluate(() => (window as any).__mcBoardDebug.holdTargets({ delayMs: 2500 }))).toBe(true);
  await waitFor(async () => ((await attackButton(page))?.loading ? true : null), "Attack shows as loading", 5000);
  expect(await attackButton(page)).toMatchObject({ enabled: false, loading: true });

  await press();
  // Nothing is aimed at the partial list: the board stays idle while the targets load.
  await page.waitForTimeout(400);
  expect(await selection(page), `${what}: no target choice while loading`).toBe("idle");

  // Once they are in, the press goes ahead: three enemies, so the player picks.
  await waitFor(async () => ((await selection(page)) === "targeting" ? true : null), `${what} goes ahead`, 10_000);
  const button = await attackButton(page);
  expect(button?.loading).toBeUndefined();
  expect(button?.targets.length).toBeGreaterThan(1);
  await page.keyboard.press("Escape");
  await waitFor(async () => ((await selection(page)) === "idle" ? true : null), "target choice closed", 5000);
}

test("Attack waits for its targets: a press during loading goes ahead once they are in", async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await openBoard(page);

  const centre = await attackCentre(page);
  if (isPhonePage(page)) {
    await pressWhileLoading(page, () => page.touchscreen.tap(centre.x, centre.y), "a tap");
  } else {
    await pressWhileLoading(page, () => page.mouse.click(centre.x, centre.y), "a click");
    await pressWhileLoading(page, () => page.keyboard.press("KeyZ"), "the attack key");
  }

  const name = `attack-targets-loading-${isPhonePage(page) ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });
  expect(errors).toEqual([]);
});

test("a fill that keeps failing says so, and a press tries again", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await openBoard(page);

  // Every try fails (three of them): the player is told, and Attack stays held.
  expect(await page.evaluate(() => (window as any).__mcBoardDebug.holdTargets({ delayMs: 50, failures: 3 }))).toBe(
    true,
  );
  await waitFor(
    async () =>
      (
        await page.evaluate(async () => {
          const { appSession } = (await import("/src/session.ts")) as unknown as {
            appSession: () => { store: { state: { error: string | null } } };
          };
          return appSession().store.state.error;
        })
      )?.includes("targets for Attack and Thwart")
        ? true
        : null,
    "the player is told the targets could not be worked out",
    10_000,
  );
  expect((await attackButton(page))?.loading).toBe(true);

  // A press now tries again on the same state; this time the worker answers, and the press goes ahead.
  const centre = await attackCentre(page);
  if (isPhonePage(page)) await page.touchscreen.tap(centre.x, centre.y);
  else await page.mouse.click(centre.x, centre.y);
  await waitFor(
    async () => ((await selection(page)) === "targeting" ? true : null),
    "the retried press goes ahead",
    10_000,
  );
  expect((await attackButton(page))?.loading).toBeUndefined();
  // The "try again" line goes once the targets are in.
  expect(
    await page.evaluate(async () => {
      const { appSession } = (await import("/src/session.ts")) as unknown as {
        appSession: () => { store: { state: { error: string | null } } };
      };
      return appSession().store.state.error;
    }),
  ).toBeNull();
  expect(errors).toEqual([]);
});

test("with several characters, a press during loading opens Who attacks? once the targets are in", async ({ page }) => {
  test.skip(isPhonePage(page), "the keyboard press is the desktop's; the phone's tap is covered above");
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  // Captain Marvel and three allies: four characters could attack.
  await page.goto("/?screen=board&fixture=attackers");
  await page.waitForFunction(() => !!(window as any).__mcBoardDebug, undefined, { timeout: 120_000 });
  await settle(page, { quietMs: 600, maxMs: 6000 });
  expect(await page.evaluate(() => (window as any).__mcBoardDebug.holdTargets({ delayMs: 2500 }))).toBe(true);
  await waitFor(async () => ((await attackButton(page))?.loading ? true : null), "Attack shows as loading", 5000);
  await page.keyboard.press("KeyZ");
  await page.waitForTimeout(400);
  expect(await selection(page), "no choice while loading").toBe("idle");
  await waitFor(
    async () => ((await selection(page)) === "choosingSource" ? true : null),
    "Who attacks? opens once the targets are in",
    10_000,
  );
  expect(errors).toEqual([]);
});

test("a gamepad press during loading goes ahead once the targets are in", async ({ page }) => {
  test.skip(isPhonePage(page), "the pad is a desktop input here");
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await page.addInitScript(() => {
    const button = () => ({ pressed: false, touched: false, value: 0 });
    const pad = {
      connected: true,
      id: "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)",
      index: 0,
      mapping: "standard",
      timestamp: 0,
      buttons: Array.from({ length: 17 }, button),
      axes: [0, 0, 0, 0],
    };
    (window as any).__fakePad = pad;
    Object.defineProperty(navigator, "getGamepads", {
      value: () => {
        pad.timestamp = performance.now();
        return [pad];
      },
      configurable: true,
    });
  });
  await openBoard(page);
  const setButton = (index: number, down: boolean) =>
    page.evaluate(
      ([i, on]) => {
        (window as any).__fakePad.buttons[i as number] = { pressed: on, touched: on, value: on ? 1 : 0 };
      },
      [index, down] as const,
    );
  expect(await page.evaluate(() => (window as any).__mcBoardDebug.holdTargets({ delayMs: 2500 }))).toBe(true);
  await waitFor(async () => ((await attackButton(page))?.loading ? true : null), "Attack shows as loading", 5000);
  // LT + A is Attack on a standard pad: hold the trigger, press A for a few frames, release both.
  await setButton(6, true);
  await page.waitForTimeout(150);
  await setButton(0, true);
  await page.waitForTimeout(200);
  await setButton(0, false);
  await setButton(6, false);
  await page.waitForTimeout(300);
  expect(await selection(page), "no target choice while loading").toBe("idle");
  await waitFor(
    async () => ((await selection(page)) === "targeting" ? true : null),
    "the pad press goes ahead",
    10_000,
  );
  expect(errors).toEqual([]);
});

const queuedPress = (page: Page): Promise<boolean> => page.evaluate(() => (window as any).__mcBoardDebug.queuedPress());

/** After Back, the press is gone, Pause stayed shut, and once the targets are in nothing is aimed. */
async function expectBackedOut(page: Page, what: string): Promise<void> {
  await waitFor(async () => ((await queuedPress(page)) ? null : true), `${what} takes the press back`, 5000);
  expect(await activeScenes(page), `${what} backs out of the press rather than opening Pause`).not.toContain(
    "PauseOverlay",
  );
  await waitFor(async () => ((await attackButton(page))?.loading ? null : true), "the targets come in", 10_000);
  await page.waitForTimeout(500);
  expect(await selection(page), `${what}: the taken-back press never goes ahead`).toBe("idle");
}

test("Escape takes back an Attack pressed while its targets load, instead of opening Pause", async ({ page }) => {
  test.skip(isPhonePage(page), "Escape is the desktop's; the phone has no key or pad here");
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await openBoard(page);
  expect(await page.evaluate(() => (window as any).__mcBoardDebug.holdTargets({ delayMs: 2500 }))).toBe(true);
  await waitFor(async () => ((await attackButton(page))?.loading ? true : null), "Attack shows as loading", 5000);
  await page.keyboard.press("KeyZ");
  expect(await queuedPress(page), "the press waits for the targets").toBe(true);
  await page.keyboard.press("Escape");
  await expectBackedOut(page, "Escape");
  // With nothing waiting, Escape is Pause again.
  await page.keyboard.press("Escape");
  await waitFor(async () => ((await activeScenes(page)).includes("PauseOverlay") ? true : null), "Pause opens", 5000);
  expect(errors).toEqual([]);
});

test("gamepad B takes back an Attack pressed while its targets load", async ({ page }) => {
  test.skip(isPhonePage(page), "the pad is a desktop input here");
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await page.addInitScript(() => {
    const button = () => ({ pressed: false, touched: false, value: 0 });
    const pad = {
      connected: true,
      id: "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)",
      index: 0,
      mapping: "standard",
      timestamp: 0,
      buttons: Array.from({ length: 17 }, button),
      axes: [0, 0, 0, 0],
    };
    (window as any).__fakePad = pad;
    Object.defineProperty(navigator, "getGamepads", {
      value: () => {
        pad.timestamp = performance.now();
        return [pad];
      },
      configurable: true,
    });
  });
  await openBoard(page);
  const setButton = (index: number, down: boolean) =>
    page.evaluate(
      ([i, on]) => {
        (window as any).__fakePad.buttons[i as number] = { pressed: on, touched: on, value: on ? 1 : 0 };
      },
      [index, down] as const,
    );
  const tap = async (index: number) => {
    await setButton(index, true);
    await page.waitForTimeout(200);
    await setButton(index, false);
    await page.waitForTimeout(150);
  };
  expect(await page.evaluate(() => (window as any).__mcBoardDebug.holdTargets({ delayMs: 2500 }))).toBe(true);
  await waitFor(async () => ((await attackButton(page))?.loading ? true : null), "Attack shows as loading", 5000);
  // LT + A is Attack; B (button 1) is Back.
  await setButton(6, true);
  await page.waitForTimeout(150);
  await tap(0);
  await setButton(6, false);
  await page.waitForTimeout(150);
  expect(await queuedPress(page), "the pad press waits for the targets").toBe(true);
  await tap(1);
  await expectBackedOut(page, "B");
  expect(errors).toEqual([]);
});
