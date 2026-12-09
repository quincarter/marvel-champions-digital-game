import { expect, test, type Page } from "@playwright/test";
import { pressAt, settle, waitFor } from "./helpers.js";
import { villainDebugRect } from "./overlay-helpers.js";
import { installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import type { Rect } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1388: a boost card with only icons slid into the boost row too fast to read. With "Spotlight boost cards" on
 * (the default) each boost card opens in the middle of the screen, says what it adds, and sends its number to the
 * enemy's ATK, and a tap skips ahead. Played from `?screen=villain-boost-spotlight`: Rhino attacks with Shocker (two
 * icons) as his boost card, then Stampede's attack takes Sandman (two icons).
 */

// The suite runs with motion off; the spotlight is motion.
test.use({ reducedMotion: "no-preference" });

interface SpotlightDebug {
  readonly card: string;
  readonly amount: string;
  readonly line: string;
  readonly target: { readonly kind: string };
  readonly targetRect: Rect | null;
}

const spotlight = (page: Page): Promise<SpotlightDebug | null> =>
  page.evaluate(
    () => (window as unknown as { __mcBoostSpotlightDebug?: SpotlightDebug | null }).__mcBoostSpotlightDebug ?? null,
  );

const press = async (page: Page, rect: Rect): Promise<void> => {
  await settle(page);
  await pressAt(page, rect.x + rect.width / 2, rect.y + rect.height / 2);
  await settle(page);
};

const debugIds = (page: Page): Promise<string[]> =>
  page.evaluate(
    () =>
      (
        window as unknown as { __mcVillainPhaseDebug?: { defendOptionIds?: () => string[] } }
      ).__mcVillainPhaseDebug?.defendOptionIds?.() ?? [],
  );

/** Presses whatever moves the phase on (START, a defend's No defense, Flip, Next card) until `until` says it is there. */
async function playUntil(page: Page, label: string, until: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (await until()) return;
    const confirm = await villainDebugRect(page, "confirmRect");
    if (confirm) {
      const [decline] = await debugIds(page);
      const option = await page.evaluate(
        (id) =>
          (
            window as unknown as { __mcVillainPhaseDebug?: { defendOptionRect?: (id: string) => Rect | null } }
          ).__mcVillainPhaseDebug?.defendOptionRect?.(id) ?? null,
        decline!,
      );
      if (option) await press(page, option);
      const again = await villainDebugRect(page, "confirmRect");
      if (again) await press(page, again);
      continue;
    }
    let pressed = false;
    for (const name of ["startRect", "resolveRect", "answerRect", "flipRect", "nextRect"]) {
      const rect = await villainDebugRect(page, name);
      if (rect) {
        await press(page, rect);
        pressed = true;
        break;
      }
    }
    if (!pressed) await page.waitForTimeout(100);
  }
  throw new Error(`timed out waiting for ${label}`);
}

const phaseDebug = <T>(page: Page, name: string): Promise<T | null> =>
  page.evaluate((key) => {
    const hooks = (window as unknown as { __mcVillainPhaseDebug?: Record<string, () => unknown> })
      .__mcVillainPhaseDebug;
    return (hooks?.[key]?.() ?? null) as never;
  }, name);

/** The phase is still up: its debug hooks go with the scene. */
const phaseOpen = (page: Page): Promise<boolean> =>
  page.evaluate(() => (window as unknown as { __mcVillainPhaseDebug?: unknown }).__mcVillainPhaseDebug !== undefined);

const PAD_ID = "Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)";
const BUTTON_A = 0;
const BUTTON_B = 1;

async function installPad(page: Page): Promise<void> {
  await page.addInitScript((id) => {
    const button = () => ({ pressed: false, touched: false, value: 0 });
    const pad = {
      connected: true,
      id,
      index: 0,
      mapping: "standard",
      timestamp: 0,
      buttons: Array.from({ length: 17 }, button),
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
  }, PAD_ID);
}

/** One press and release of a pad button, a few frames each. */
async function tapPad(page: Page, index: number): Promise<void> {
  const set = (down: boolean) =>
    page.evaluate(
      ([i, on]) => {
        const pad = (window as unknown as { __fakePad: { buttons: unknown[] } }).__fakePad;
        pad.buttons[i as number] = { pressed: on, touched: on, value: on ? 1 : 0 };
      },
      [index, down] as const,
    );
  await set(true);
  await page.waitForTimeout(120);
  await set(false);
  await page.waitForTimeout(120);
}

type Mode = "off" | "click" | "auto";

async function open(page: Page, mode: Mode, screen = "villain-boost-spotlight"): Promise<void> {
  await page.addInitScript(
    (on) =>
      localStorage.setItem(
        "mc-settings",
        JSON.stringify({
          version: 1,
          villainAutoAdvance: "off",
          holdEncounterCards: true,
          flipEncounterCards: true,
          boostSpotlight: on,
          boostSpotlightTime: "2s",
          villainBeatSpeed: "slow",
        }),
      ),
    mode,
  );
  await installWave6Helpers(page);
  await page.goto(`/?screen=${screen}`);
}

test("issue #1388: each boost card opens in the spotlight, says what it adds, and points at the enemy's ATK", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  // Auto at 2s: each spotlight comes and goes on its own.
  await open(page, "auto");

  await playUntil(page, "Shocker's spotlight", async () => (await spotlight(page)) !== null);
  const shocker = (await spotlight(page))!;
  expect(shocker.amount).toBe("+2");
  expect(shocker.line).toBe("Added to Rhino's attack");
  expect(shocker.target.kind).toBe("attack");
  // Desktop docks the phase beside the table: the number flies to Rhino's ATK badge, not the whole card.
  if (test.info().project.name.includes("desktop")) {
    expect(shocker.targetRect, "Rhino's ATK badge on the table").not.toBeNull();
    expect(shocker.targetRect!.width).toBeLessThan(80);
  }
  if (SHOT) await page.screenshot({ path: `${SHOT}/villain-boost-spotlight-${test.info().project.name}.png` });

  // It plays out on its own, and the phase carries on.
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "the spotlight ends", 10_000);

  // Stampede's attack: its boost card (Sandman) is an attack too, read off the resolution further on.
  await playUntil(page, "Sandman's spotlight", async () => (await spotlight(page)) !== null);
  const sandman = (await spotlight(page))!;
  expect(sandman.card).not.toBe(shocker.card);
  expect(sandman.line).toBe("Added to Rhino's attack");

  // A tap skips it at once.
  const viewport = page.viewportSize()!;
  await pressAt(page, viewport.width / 2, viewport.height / 2, { verify: false });
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "the tap ends the spotlight", 2_000);
  expect(errors).toEqual([]);
});

test("issue #1388: Click to continue keeps the boost card up until a tap, then sends it on", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await open(page, "click");
  await playUntil(page, "Shocker's spotlight", async () => (await spotlight(page)) !== null);
  // Well past the longest Auto time (5s), it is still up.
  await page.waitForTimeout(6_000);
  expect(await spotlight(page), "still waiting for the player").not.toBeNull();
  const viewport = page.viewportSize()!;
  await pressAt(page, viewport.width / 2, viewport.height / 2, { verify: false });
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "the tap sends it on", 3_000);
  expect(await phaseOpen(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("issue #1388: Escape and Enter skip a held ★ card's spotlight, and only the spotlight", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  // Rhino attacks with Tiger Shark (★ Boost: a tough status) as his boost card; Stampede's attack then takes Melter (★).
  await open(page, "click", "villain-card-attack");
  await playUntil(page, "Tiger Shark's spotlight", async () => (await spotlight(page)) !== null);
  const shark = (await spotlight(page))!.card;
  expect(await phaseDebug<string>(page, "heldBoostId")).toBe(shark);

  // Esc skips the spotlight, not the phase, and leaves the cursor on the held card.
  await page.keyboard.press("Escape");
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "Escape ends the spotlight", 2_000);
  expect(await phaseOpen(page), "the phase is still up").toBe(true);
  expect(await phaseDebug<string>(page, "heldBoostId"), "still held on Tiger Shark").toBe(shark);
  // With the spotlight gone the keys reach the panel again: Enter is the hold's Continue.
  await settle(page);
  await page.keyboard.press("Enter");
  await waitFor(
    async () => ((await phaseDebug<string>(page, "heldBoostId")) !== shark ? true : null),
    "Enter continues past the held card once the spotlight is gone",
    10_000,
  );

  await playUntil(page, "Melter's spotlight", async () => (await spotlight(page)) !== null);
  const melter = (await spotlight(page))!.card;
  // Enter while it plays skips the spotlight only: the hold's Continue underneath is not pressed.
  await page.keyboard.press("Enter");
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "Enter ends the spotlight", 2_000);
  expect(await phaseDebug<string>(page, "heldBoostId"), "still held on Melter").toBe(melter);
  expect(errors).toEqual([]);
});

test("issue #1388: a controller's B and A skip the spotlight, not the phase", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await installPad(page);
  await open(page, "click");
  await playUntil(page, "Shocker's spotlight", async () => (await spotlight(page)) !== null);
  await tapPad(page, BUTTON_B);
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "B ends the spotlight", 2_000);
  expect(await phaseOpen(page), "B did not hide the phase").toBe(true);

  await playUntil(page, "Sandman's spotlight", async () => (await spotlight(page)) !== null);
  await tapPad(page, BUTTON_A);
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "A ends the spotlight", 2_000);
  expect(await phaseOpen(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("issue #1388: a scheme's boost card names the scheme its threat went on", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await open(page, "click", "villain-boost-spotlight&form=alter-ego");
  await playUntil(page, "Shocker's spotlight", async () => (await spotlight(page)) !== null);
  const shocker = (await spotlight(page))!;
  expect(shocker.target.kind).toBe("scheme");
  expect(shocker.line).toBe("Added to Rhino's scheme: more threat on The Break-In!");
  expect(errors).toEqual([]);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("issue #1388: no boost card is spotlit", async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackErrors(page);
    await open(page, "click");
    let seen = false;
    await playUntil(page, "Stampede in the log", async () => {
      if ((await spotlight(page)) !== null) seen = true;
      const log = (await phaseDebug<string[]>(page, "logTexts")) ?? [];
      return log.some((line) => /stampede/i.test(line));
    });
    expect(seen).toBe(false);
    expect(errors).toEqual([]);
  });
});

test("issue #1388: with Spotlight boost cards off, no boost card is spotlit", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await open(page, "off");
  let seen = false;
  // Through both of Rhino's attacks to the encounter step's end: nothing ever spotlights.
  await playUntil(page, "the phase's last defend", async () => {
    if ((await spotlight(page)) !== null) seen = true;
    const log = await page.evaluate(
      () =>
        (
          window as unknown as { __mcVillainPhaseDebug?: { logTexts?: () => string[] } }
        ).__mcVillainPhaseDebug?.logTexts?.() ?? [],
    );
    return log.some((line) => /stampede/i.test(line));
  });
  expect(seen).toBe(false);
  expect(errors).toEqual([]);
});
