import { expect, test, type Page } from "@playwright/test";
import { installPageHelpers, isPhonePage, settle, waitFor } from "./helpers.js";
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
