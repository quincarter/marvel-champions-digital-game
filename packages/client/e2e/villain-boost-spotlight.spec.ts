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

async function open(page: Page, spotlightBoostCards: boolean): Promise<void> {
  await page.addInitScript(
    (on) =>
      localStorage.setItem(
        "mc-settings",
        JSON.stringify({
          version: 1,
          villainAutoAdvance: "off",
          holdEncounterCards: true,
          flipEncounterCards: true,
          spotlightBoostCards: on,
          villainBeatSpeed: "slow",
        }),
      ),
    spotlightBoostCards,
  );
  await installWave6Helpers(page);
  await page.goto("/?screen=villain-boost-spotlight");
}

test("issue #1388: each boost card opens in the spotlight, says what it adds, and points at the enemy's ATK", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await open(page, true);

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

test("issue #1388: with Spotlight boost cards off, no boost card is spotlit", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await open(page, false);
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
