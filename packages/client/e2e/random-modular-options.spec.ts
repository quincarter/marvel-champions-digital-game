import { expect, test, type Page } from "@playwright/test";
import { pressHookStop, settle, trackPageErrors, waitFor } from "./helpers.js";
import { hook } from "./wave6-helpers-b.js";

/**
 * The modular Random draw's opt-in options on Set up the table (#1559): "Random (thematic)" is its own button, "Random
 * extra set" adds at most one set beyond the count, and "Nemesis sets as modular sets" may take a hero's nemesis set.
 * Math.random is pinned for a press so the rare branches come up every time.
 */

const HOOK = "__mcTableSetupDebug";

interface Option {
  readonly id: string;
  readonly kind: string;
  readonly selected: boolean;
  readonly house?: boolean;
}

async function open(page: Page, settings: Record<string, unknown>): Promise<void> {
  await page.addInitScript((s) => localStorage.setItem("mc-settings", JSON.stringify({ version: 1, ...s })), settings);
  await page.goto("/?screen=table-setup&players=1");
  await waitFor(
    async () =>
      ((await hook<{ key: string }[]>(page, HOOK, "stops")) ?? []).find((s) => s.key === "deal-it-out") ?? null,
    "the deal button",
    30_000,
  );
  await settle(page);
}

const stopKeys = async (page: Page): Promise<string[]> =>
  ((await hook<{ key: string }[]>(page, HOOK, "stops")) ?? []).map((s) => s.key);
const options = async (page: Page): Promise<Option[]> => (await hook<Option[]>(page, HOOK, "options")) ?? [];

/** Presses a stop with Math.random pinned to `value`, then puts it back. */
async function pressPinned(page: Page, stop: string, value: number): Promise<void> {
  await page.evaluate((v) => {
    const w = window as unknown as { __ownRandom?: () => number };
    w.__ownRandom = Math.random;
    Math.random = () => v;
  }, value);
  await pressHookStop(page, HOOK, stop);
  await settle(page);
  await page.evaluate(() => {
    const w = window as unknown as { __ownRandom?: () => number };
    if (w.__ownRandom) Math.random = w.__ownRandom;
  });
}

test("Random (thematic) shows only with its setting on, and draws a full pick", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = trackPageErrors(page);
  await open(page, { thematicRandomModular: true });
  expect(await stopKeys(page)).toContain("modular:random-thematic");
  const before = (await hook<string[]>(page, HOOK, "picks"))!;
  await pressHookStop(page, HOOK, "modular:random-thematic");
  await settle(page);
  const after = (await hook<string[]>(page, HOOK, "picks"))!;
  expect(after).toHaveLength(before.length);
  expect(errors).toEqual([]);
});

test("without its setting there is no thematic button", async ({ page }) => {
  test.setTimeout(60_000);
  await open(page, {});
  const keys = await stopKeys(page);
  expect(keys).toContain("modular:random-draw");
  expect(keys).not.toContain("modular:random-thematic");
});

test("Random extra set adds one set beyond the count, never more", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = trackPageErrors(page);
  await open(page, { allowExtraModularSets: true, randomExtraModularSet: true });
  await pressPinned(page, "modular:random-draw", 0);
  const house = (await options(page)).filter((o) => o.house);
  expect(house).toHaveLength(1);
  await pressPinned(page, "modular:random-draw", 0);
  expect((await options(page)).filter((o) => o.house)).toHaveLength(1);
  // When the chance does not come up the set beyond the count goes.
  await pressPinned(page, "modular:random-draw", 0.999);
  expect((await options(page)).filter((o) => o.house)).toHaveLength(0);
  expect(errors).toEqual([]);
});

test("Nemesis sets as modular sets: a drawn nemesis set shows chosen, and the table still deals its preview", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = trackPageErrors(page);
  await open(page, { nemesisModularSets: true });
  await pressPinned(page, "modular:random-draw", 0);
  const picks = (await hook<string[]>(page, HOOK, "picks"))!;
  const nemesis = picks.filter((id) => id.endsWith("_nemesis"));
  expect(nemesis).toHaveLength(1);
  const tile = (await options(page)).find((o) => o.id === nemesis[0]);
  expect(tile?.selected).toBe(true);
  // The game builds with it: nothing holds the deal.
  expect(await hook<string | null>(page, HOOK, "dealBlocked")).toBeNull();
  // A roll at the cap takes none.
  await pressPinned(page, "modular:random-draw", 0.2);
  expect(((await hook<string[]>(page, HOOK, "picks")) ?? []).some((id) => id.endsWith("_nemesis"))).toBe(false);
  expect(errors).toEqual([]);
});
