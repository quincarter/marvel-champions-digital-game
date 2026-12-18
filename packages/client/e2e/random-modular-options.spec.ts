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

/** The picks the hook says a draw would bring with every roll at `value`. */
const expectedDraw = (page: Page, thematic: boolean, value: number) =>
  page.evaluate(
    ([t, v]) =>
      (
        window as unknown as { __mcTableSetupDebug: { randomDraw(t: boolean, v: number): string[] | null } }
      ).__mcTableSetupDebug.randomDraw(t as boolean, v as number),
    [thematic, value] as const,
  );

test("Random (thematic) shows only with its setting on, and draws with the thematic weights", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await open(page, { thematicRandomModular: true });
  expect(await stopKeys(page)).toContain("modular:random-thematic");
  // A roll where the weighted draw and the even one part ways: the thematic button must bring the weighted picks.
  let value: number | null = null;
  for (let step = 1; step < 20 && value === null; step += 1) {
    const v = step / 20;
    const [weighted, even] = [await expectedDraw(page, true, v), await expectedDraw(page, false, v)];
    if (JSON.stringify(weighted) !== JSON.stringify(even)) value = v;
  }
  expect(value).not.toBeNull();
  const weighted = await expectedDraw(page, true, value!);
  await pressPinned(page, "modular:random-thematic", value!);
  expect(await hook<string[]>(page, HOOK, "picks")).toEqual(weighted);
  // And the plain button, on the same roll, the even draw.
  const even = await expectedDraw(page, false, value!);
  await pressPinned(page, "modular:random-draw", value!);
  expect(await hook<string[]>(page, HOOK, "picks")).toEqual(even);
  expect(errors).toEqual([]);
});

test("on a 375 px phone both Random chips fit, and the heading is not cut short", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 375, height: 667 });
  await open(page, { thematicRandomModular: true });
  const fit = await page.evaluate(() => {
    // The section sits inside the routed page's shadow root.
    const page = document.querySelector("mc-table-setup-page")?.shadowRoot ?? document;
    const section = page.querySelector("mc-setup-modulars")!.shadowRoot!;
    const title = section.querySelector("mc-section-heading")!.shadowRoot!.querySelector(".title") as HTMLElement;
    const chips = [...section.querySelectorAll(".randoms mc-chip")].map((chip) => chip.getBoundingClientRect());
    return {
      titleWhole: title.scrollWidth <= title.clientWidth,
      chips: chips.length,
      inside: chips.every((r) => r.left >= 0 && r.right <= window.innerWidth),
    };
  });
  expect(fit).toEqual({ titleWhole: true, chips: 2, inside: true });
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
