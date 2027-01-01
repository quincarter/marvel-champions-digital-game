import { expect, test, type Page } from "@playwright/test";
import {
  activeScenes,
  clickText,
  focusRect,
  handInstanceFor,
  hasText,
  settle,
  trackPageErrors,
  waitFor,
} from "../helpers.js";
import { PAD, installPad, padTap, padWake } from "../pad-e2e-helpers.js";
import { openApp } from "../wave6-helpers-b.js";
import { installWave6Helpers } from "../wave6-helpers-a.js";
import { tileRects } from "./villain-pick.js";
import { shot } from "./held-pick.js";
import { focusedKey, walkTo } from "./layout-helpers.js";

/**
 * The searched-pick sheet (Make the Call, 01071) with a keyboard alone and with a pad alone: the ring opens on the
 * sheet's first ally, the table under it takes no stop, and the pick goes on to the pay step. Each table's spec calls
 * this with how that table is picked.
 */

/** How the table under test is chosen before the page opens; nothing for the one a new player has. */
type Pick = (page: Page) => Promise<void>;

const MAKE_THE_CALL = "01071";

/** The pick is over when its cards have left the screen and the pay step has its way out. */
const paying = (page: Page) =>
  waitFor(
    async () => (!(await focusRect(page, "searched:0")) && (await focusRect(page, "cancel")) ? true : null),
    "the pay step",
    20_000,
  );

/** The sheet's own stops are the mode bar's, in the order drawn (`board/bar-stops.ts`): the faces, then Confirm. */
async function confirmStop(page: Page): Promise<string> {
  let last = 0;
  while (await focusRect(page, `bar:${last + 1}`)) last++;
  return `bar:${last}`;
}

async function openSheet(
  page: Page,
  pick: Pick,
  go: (key: string) => Promise<void>,
  select: () => Promise<void>,
  extra = "",
) {
  await pick(page);
  await installWave6Helpers(page);
  await openApp(page, `screen=board&fixture=make-the-call&unlock=all${extra}`, { landing: "Board" });
  await settle(page);
  const call = await waitFor(() => handInstanceFor(page, MAKE_THE_CALL), "Make the Call is in the hand", 60_000);
  await go(`card:${call}`);
  await select();
  await waitFor(() => focusRect(page, "searched:0"), "the sheet is up");
  await settle(page);
}

const stripShown = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __mcBoardDebug: { legendRect(): unknown } }).__mcBoardDebug.legendRect() !== null,
  );

/** On a table of loose cards the allies come out over it instead, and the button goes on to the pay step. */
export function searchedOnTableTests(table: string, pick: Pick, sizes: readonly { width: number; height: number }[]) {
  const ally = async (page: Page) =>
    (await activeScenes(page)).includes("ChoiceOverlay")
      ? ((await tileRects(page)).find(([key]) => /^option:i\d/.test(key))?.[0].slice("option:".length) ?? null)
      : null;
  for (const size of sizes)
    test(`${table}: an ally in a discard pile is picked over the table at ${size.width}x${size.height}`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      const errors = trackPageErrors(page);
      await page.setViewportSize(size);
      await pick(page);
      await installWave6Helpers(page);
      await openApp(page, "screen=board&fixture=make-the-call&unlock=all", { landing: "Board" });
      await settle(page);
      const call = await waitFor(() => handInstanceFor(page, MAKE_THE_CALL), "Make the Call is in the hand", 60_000);
      const arrows = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" } as const;
      const open = async () => {
        await walkTo(page, `card:${call}`, (way) => page.keyboard.press(arrows[way]));
        await page.keyboard.press("Space");
        await waitFor(() => ally(page), "the allies over the table", 20_000);
        await settle(page);
        // A question answers no press for its first moment.
        await page.waitForTimeout(900);
      };
      await open();
      expect(await focusRect(page, "searched:0"), "no sheet").toBeNull();
      const asker = (await tileRects(page)).some(([key]) => key === "option:held-source");
      expect(asker, "the table asks, not a popup over it").toBe(true);
      await shot(page, table, `make-the-call-${size.width}`);
      const peekBack = async () => (await tileRects(page)).find(([key]) => key === "peek-back")?.[1] ?? null;
      await clickText(page, "Peek", { until: async () => (await peekBack()) !== null });
      expect(await hasText(page, "Make the Call: choose the ally"), "the banner keeps the question").toBe(true);
      expect(await hasText(page, "Make the Call: make the Call"), "the banner names the card once").toBe(false);
      await page.keyboard.press("r");
      await waitFor(() => ally(page), "the allies again", 20_000);
      await page.waitForTimeout(900);
      await page.keyboard.press("Escape");
      await waitFor(async () => ((await ally(page)) ? null : true), "backed out");
      await settle(page);
      await open();
      const first = (await ally(page))!;
      const rect = (await tileRects(page)).find(([key]) => key === `option:${first}`)![1];
      await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await settle(page);
      const go = await waitFor(
        async () => (await tileRects(page)).find(([key]) => key === "confirm")?.[1] ?? null,
        "the button",
      );
      await page.mouse.click(go.x + go.width / 2, go.y + go.height / 2);
      await paying(page);
      expect(errors).toEqual([]);
    });
}

export function searchedPickTests(table: string, pick: Pick): void {
  test(`${table}: a searched pick by keyboard alone`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    const arrows = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" } as const;
    const go = (key: string) => walkTo(page, key, (way) => page.keyboard.press(arrows[way]));
    await openSheet(page, pick, go, () => page.keyboard.press("Space"));
    expect(await focusedKey(page), "the ring opens on the first ally").toBe("bar:0");
    expect(await stripShown(page), "no table key strip over the sheet").toBe(false);
    await page.keyboard.press("Space");
    await settle(page);
    await go(await confirmStop(page));
    await page.keyboard.press("Space");
    await paying(page);
    expect(errors).toEqual([]);
  });

  test(`${table}: a searched pick by pad alone`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await installPad(page);
    const press = { up: PAD.up, down: PAD.down, left: PAD.left, right: PAD.right } as const;
    const go = async (key: string) => {
      await padWake(page);
      await walkTo(page, key, (way) => padTap(page, press[way]));
    };
    await openSheet(page, pick, go, () => padTap(page, PAD.a));
    expect(await focusedKey(page), "the ring opens on the first ally").toBe("bar:0");
    // Backing out returns to the card it was opened from, and it opens again.
    const card = await handInstanceFor(page, MAKE_THE_CALL);
    await padTap(page, PAD.b);
    await settle(page);
    expect(await focusedKey(page)).toBe(`card:${card}`);
    await padTap(page, PAD.a);
    await waitFor(() => focusRect(page, "searched:0"), "the sheet again");
    await settle(page);
    await padTap(page, PAD.a);
    await settle(page);
    // Start presses the sheet's Confirm, as it does every decision's.
    await padTap(page, PAD.start);
    await paying(page);
    expect(errors).toEqual([]);
  });

  test(`${table}: the ring follows a searched list from page to page, and comes back after it`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    // Short enough that every ally in the discard pile does not fit on one page.
    await page.setViewportSize({ width: 900, height: 560 });
    const arrows = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" } as const;
    const go = (key: string) => walkTo(page, key, (way) => page.keyboard.press(arrows[way]));
    await openSheet(page, pick, go, () => page.keyboard.press("Space"), "&many=1");
    const card = await handInstanceFor(page, MAKE_THE_CALL);
    // The page buttons are the first two stops, Previous and Next; the ring opens on the first ally after them.
    expect(await focusedKey(page)).toBe("bar:2");
    await go("bar:1");
    await page.keyboard.press("Space");
    await waitFor(async () => ((await focusRect(page, "searched:0")) ? null : true), "the second page");
    await settle(page);
    expect(await focusedKey(page), "Next keeps the ring").toBe("bar:1");

    // And back by the keys: Previous keeps it too.
    await go("bar:0");
    await page.keyboard.press("Space");
    await waitFor(() => focusRect(page, "searched:0"), "the first page again");
    await settle(page);
    expect(await focusedKey(page)).toBe("bar:0");

    await page.keyboard.press("Escape");
    await waitFor(async () => ((await focusRect(page, "searched:0")) ? null : true), "the sheet is closed");
    await settle(page);
    expect(await focusedKey(page)).toBe(`card:${card}`);
    expect(errors).toEqual([]);
  });
}
