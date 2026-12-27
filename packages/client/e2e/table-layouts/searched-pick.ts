import { expect, test, type Page } from "@playwright/test";
import { focusRect, handInstanceFor, settle, trackPageErrors, waitFor } from "../helpers.js";
import { PAD, installPad, padTap, padWake } from "../pad-e2e-helpers.js";
import { openApp } from "../wave6-helpers-b.js";
import { installWave6Helpers } from "../wave6-helpers-a.js";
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
    async () => (!(await focusRect(page, "searched:cancel")) && (await focusRect(page, "cancel")) ? true : null),
    "the pay step",
    20_000,
  );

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

export function searchedPickTests(table: string, pick: Pick): void {
  test(`${table}: a searched pick by keyboard alone`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    const arrows = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" } as const;
    const go = (key: string) => walkTo(page, key, (way) => page.keyboard.press(arrows[way]));
    await openSheet(page, pick, go, () => page.keyboard.press("Space"));
    expect(await focusedKey(page)).toBe("searched:0");
    expect(await stripShown(page), "no table key strip over the sheet").toBe(false);
    await page.keyboard.press("Space");
    await settle(page);
    await go("searched:confirm");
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
    expect(await focusedKey(page)).toBe("searched:0");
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
    const next = await waitFor(() => focusRect(page, "searched:next"), "the list has a second page");
    expect(await focusedKey(page)).toBe("searched:0");

    // The page is turned with the mouse while the ring is on a card: the ring goes to the new page's first card.
    await page.mouse.click(next.x + next.width / 2, next.y + next.height / 2);
    await settle(page);
    const second = await focusedKey(page);
    expect(second).toMatch(/^searched:[1-9]\d*$/);
    expect(await focusRect(page, second!), "that card is on this page").toBeTruthy();

    // And back by the keys: the button keeps the ring.
    await go("searched:previous");
    await page.keyboard.press("Space");
    await settle(page);
    expect(await focusedKey(page)).toBe("searched:previous");
    expect(await focusRect(page, "searched:0"), "the first page again").toBeTruthy();
    await go("searched:next");
    await page.keyboard.press("Space");
    await settle(page);

    await page.keyboard.press("Escape");
    await waitFor(async () => ((await focusRect(page, "searched:cancel")) ? null : true), "the sheet is closed");
    await settle(page);
    expect(await focusedKey(page)).toBe(`card:${card}`);
    expect(errors).toEqual([]);
  });

  test(`${table}: a searched pick opened with the mouse rings nothing`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    const click = async (key: string) => {
      const at = await waitFor(() => focusRect(page, key), key);
      await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
    };
    let card = "";
    await openSheet(
      page,
      pick,
      async (key) => {
        card = key;
      },
      () => click(card),
    );
    const shown = () =>
      page.evaluate(() =>
        (window as unknown as { __mcBoardDebug: { focusRingShown(): boolean } }).__mcBoardDebug.focusRingShown(),
      );
    expect(await shown()).toBe(false);
    // An arrow then starts on the sheet.
    await page.keyboard.press("ArrowRight");
    await settle(page);
    expect(await focusedKey(page)).toMatch(/^searched:/);
    expect(await shown()).toBe(true);
    expect(errors).toEqual([]);
  });
}
