import { expect, test, type Page } from "@playwright/test";
import {
  activeScenes,
  clickFocus,
  focusRect,
  isPhonePage,
  pressKey,
  settle,
  trackPageErrors,
  waitFor,
  zoneRect,
} from "./helpers.js";
import { installPad, PAD, padHold, padRelease, padTap } from "./pad-e2e-helpers.js";
import { declineMulligans, openApp, startGame } from "./wave6-helpers-b.js";

/**
 * Table view (#659): the player picks the table's layout with the game still live beside the panel. Driven with the test-only
 * layout (`?tableLayouts=test`), whose zones are swapped left and right, so it holds whichever layouts the game ships.
 */

const OTHER = "layout:dev-mirror";

const panel = (page: Page) => page.locator("mc-table-view-page");
const stop = (page: Page, key: string) => page.locator(`[data-stop="${key}"]`);
const scene = (page: Page, key: string, up: boolean) =>
  waitFor(async () => ((await activeScenes(page)).includes(key) === up ? true : null), `${key} ${up ? "up" : "gone"}`);
/** How wide the game's canvas is on the page, against the page: 1 is the whole screen. */
const tableShare = (page: Page) =>
  page.evaluate(() => document.querySelector("#game canvas")!.getBoundingClientRect().width / window.innerWidth);
const picked = (page: Page, key: string) =>
  stop(page, key).evaluate((tile) => {
    const pressed = (root: Element | ShadowRoot): boolean =>
      (root instanceof Element && root.getAttribute("aria-pressed") === "true") ||
      [...root.querySelectorAll("*")].some((el) => pressed(el) || (el.shadowRoot ? pressed(el.shadowRoot) : false));
    return pressed(tile) || (tile.shadowRoot ? pressed(tile.shadowRoot) : false);
  });

const settingsFocus = (page: Page) =>
  page.evaluate(
    () =>
      (
        window as unknown as { __mcFocusState: Record<string, (() => { focus: string | null }) | undefined> }
      ).__mcFocusState["SettingsOverlay"]?.().focus ?? null,
  );

async function openTable(page: Page, layouts: "test" | "shipped"): Promise<void> {
  await openApp(page, layouts === "test" ? "unlock=all&tableLayouts=test" : "unlock=all");
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 7 });
  await declineMulligans(page);
  await settle(page);
}

test("picks a layout from the table, which stays live, shows it at once and keeps it", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openTable(page, "test");
  const before = await zoneRect(page, "playArea");
  // Holding the table smaller is not a new size: no scene lays itself out again for it.
  await page.evaluate(() => {
    let resizes = 0;
    window.__mcGame!.scale.on("resize", () => document.body.setAttribute("data-resizes", String(++resizes)));
  });

  await clickFocus(page, "tableView");
  await expect(panel(page)).toBeVisible();
  await expect.poll(() => tableShare(page)).toBeLessThan(0.75);

  // What stands by the table's zones (the villain phase's panel) hears that they moved.
  await page.evaluate(() => {
    const board = window.__mcGame!.scene.getScene("Board");
    board.events.once("villain-dock-changed", () => document.body.setAttribute("data-zones-moved", ""));
  });
  await stop(page, OTHER).click();
  await expect.poll(() => picked(page, OTHER)).toBe(true);
  await expect(page.locator("body[data-zones-moved]")).toBeAttached();
  // On a phone the play area is as wide as the screen, so swapping left and right leaves it where it was.
  if (!isPhonePage(page)) await expect.poll(async () => (await zoneRect(page, "playArea"))?.x).not.toBe(before!.x);

  await stop(page, "done").click();
  await scene(page, "TableViewOverlay", false);
  await expect.poll(() => tableShare(page)).toBeCloseTo(1, 2);
  // Longer than Phaser takes to look where its canvas is.
  await page.waitForTimeout(700);
  await expect(page.locator("body[data-resizes]")).toHaveCount(0);
  // The table takes presses again, where it is drawn: its own button opens the panel once more.
  await clickFocus(page, "tableView");
  await expect.poll(() => picked(page, OTHER)).toBe(true);

  await openTable(page, "test");
  await clickFocus(page, "tableView");
  await expect.poll(() => picked(page, OTHER)).toBe(true);
  expect(errors).toEqual([]);
});

test("a controller reaches Table view in Pause and opens it", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await installPad(page);
  await openTable(page, "shipped");
  const focus = () =>
    page.evaluate(
      () =>
        (
          window as unknown as { __mcFocusState: Record<string, (() => { focus: string | null }) | undefined> }
        ).__mcFocusState["PauseOverlay"]?.().focus ?? null,
    );
  await padTap(page, PAD.start);
  await scene(page, "PauseOverlay", true);
  const seen: (string | null)[] = [];
  // Down the page, one stop at a time: a phone's menu is at its foot.
  for (let i = 0; i < 40 && (await focus()) !== "table-view"; i++) {
    await padTap(page, PAD.down);
    seen.push(await focus());
  }
  expect(await focus(), seen.join(" ")).toBe("table-view");
  await expect(stop(page, "table-view")).toBeInViewport();
  if (process.env.SHOT_DIR)
    await page.screenshot({ path: `${process.env.SHOT_DIR}/pause-table-view-${page.viewportSize()!.width}.png` });
  await padTap(page, PAD.a);
  await expect(panel(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test("opens from Pause and goes back to it, and leads on to the same choice in Settings", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openTable(page, "test");
  const before = await zoneRect(page, "playArea");
  await pressKey(page, "Escape");
  await stop(page, "table-view").click();
  await expect(panel(page)).toBeVisible();
  await scene(page, "PauseOverlay", false);
  await stop(page, "done").click();
  await scene(page, "PauseOverlay", true);
  await scene(page, "TableViewOverlay", false);

  await stop(page, "table-view").click();
  await stop(page, "all-settings").click();
  await scene(page, "SettingsOverlay", true);
  const tile = stop(page, "row:table-layout:dev-mirror");
  await expect(tile).toBeInViewport();
  // The ring waits on the layout in use, for a keyboard or a pad.
  await waitFor(
    async () => ((await settingsFocus(page)) === "row:table-layout:classic" ? true : null),
    "the layout row",
  );
  await tile.click();
  await expect.poll(() => picked(page, "row:table-layout:dev-mirror")).toBe(true);
  if (!isPhonePage(page)) {
    // Down goes to the very next line of settings, though its options stand far to the tile's right.
    // A press may only bring back the ring that the mouse hid, on the tile it was on.
    for (let i = 0; i < 3 && (await settingsFocus(page))?.startsWith("row:table-layout:"); i++)
      await pressKey(page, "ArrowDown");
    const passed = await page.locator('[data-stop^="row:"]').evaluateAll(
      (stops, focus) => {
        const ring = stops.find((el) => el.getAttribute("data-stop") === focus)!.getBoundingClientRect();
        const tiles = stops.filter((el) => el.getAttribute("data-stop")!.startsWith("row:table-layout:"));
        const foot = Math.max(...tiles.map((el) => el.getBoundingClientRect().bottom));
        if (ring.top < foot - 8) return ["still on the tiles"];
        return stops
          .map((el) => ({ key: el.getAttribute("data-stop"), box: el.getBoundingClientRect() }))
          .filter(({ box }) => box.top >= foot && box.bottom <= ring.top + 4)
          .map(({ key }) => key);
      },
      await settingsFocus(page),
    );
    expect(passed).toEqual([]);
  }
  // The table under Settings switches too, not only the setting.
  if (!isPhonePage(page)) await expect.poll(async () => (await zoneRect(page, "playArea"))?.x).not.toBe(before!.x);
  expect(errors).toEqual([]);
});

test("switches with a decision open and the window resized, and the decision still takes a press", async ({ page }) => {
  test.skip(isPhonePage(page), "Start on a pad opens Pause over a decision");
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await installPad(page);
  await openApp(page, "unlock=all&tableLayouts=test");
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 7 });
  await scene(page, "ChoiceOverlay", true);
  await settle(page);
  await padTap(page, PAD.start);
  await stop(page, "table-view").click();
  await expect.poll(() => tableShare(page)).toBeLessThan(0.75);
  await stop(page, OTHER).click();
  await expect.poll(() => picked(page, OTHER)).toBe(true);
  // Phaser measures its canvas while Table view has it small.
  const { width, height } = page.viewportSize()!;
  await page.setViewportSize({ width: width - 24, height: height - 40 });
  await settle(page);
  await stop(page, "done").click();
  await scene(page, "PauseOverlay", true);
  await pressKey(page, "Escape");
  await scene(page, "PauseOverlay", false);
  await expect.poll(() => tableShare(page)).toBeCloseTo(1, 2);
  await declineMulligans(page);
  await scene(page, "ChoiceOverlay", false);
  expect(errors).toEqual([]);
});

test("on a game centred in its window (Couch mode, a fixed resolution) a resize leaves the panel on the screen", async ({
  page,
}) => {
  test.skip(isPhonePage(page), "for a large screen");
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openTable(page, "test");
  await page.evaluate(() =>
    (window as unknown as { __mcRenderSize: (size: object) => void }).__mcRenderSize({ width: 1280, height: 720 }),
  );
  await settle(page);
  await pressKey(page, "Shift+KeyV");
  await expect.poll(() => tableShare(page)).toBeLessThan(0.75);
  await page.setViewportSize({ width: 1240, height: 1000 });
  // The panels' layer lies where the whole canvas would, in the middle of the window.
  const offCentre = () =>
    page.evaluate(() => {
      const { left, right, top, bottom, width } = document.querySelector("#mc-ui")!.getBoundingClientRect();
      if (Math.abs(width - window.innerWidth) > 2) return Infinity;
      return Math.max(Math.abs(left + right - window.innerWidth), Math.abs(top + bottom - window.innerHeight));
    });
  await expect.poll(offCentre).toBeLessThan(4);
  await expect(stop(page, "done")).toBeInViewport({ ratio: 1 });
  await stop(page, "done").click();
  await expect.poll(() => tableShare(page)).toBeCloseTo(1, 2);
  expect(errors).toEqual([]);
});

test("a swipe of the phone's panel that lifts over Done or a layout presses neither", async ({ page }) => {
  test.skip(!isPhonePage(page), "a finger's lift is the phone's case");
  test.setTimeout(120_000);
  await openTable(page, "test");
  await clickFocus(page, "tableView");
  await expect.poll(() => tableShare(page)).toBeLessThan(0.75);
  const all = (await stop(page, "all-settings").boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  for (const key of ["done", OTHER]) {
    const box = (await stop(page, key).boundingBox())!;
    const x = box.x + box.width / 2;
    const [from, to] = [all.y - 12, box.y + box.height / 2];
    const at = (part: number) => [{ x, y: from + (to - from) * part, id: 1 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
    for (let i = 1; i <= 10; i++)
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i / 10) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(500);
    await expect(panel(page)).toBeVisible();
    expect(await picked(page, OTHER)).toBe(false);
  }
});

test("the keyboard and a pad open it, pick and close it", async ({ page }) => {
  test.skip(isPhonePage(page), "a desktop's keyboard and pad");
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await installPad(page);
  await openTable(page, "test");

  await pressKey(page, "Shift+KeyV");
  await expect(panel(page)).toBeVisible();
  await scene(page, "TableViewOverlay", true);
  // The test layout is the last of them, however many the game ships.
  const [row, column] = await page.locator('[data-stop^="layout:"]').evaluateAll((tiles) => {
    const boxes = tiles.map((tile) => tile.getBoundingClientRect());
    const places = (side: "x" | "y") => [...new Set(boxes.map((box) => Math.round(box[side])))].sort((a, b) => a - b);
    const last = boxes.at(-1)!;
    return [places("y").indexOf(Math.round(last.y)), places("x").indexOf(Math.round(last.x))] as const;
  });
  // The first press only shows where the focus is.
  await pressKey(page, "ArrowRight");
  for (let i = 0; i < row; i++) await pressKey(page, "ArrowDown");
  for (let i = 0; i < column; i++) await pressKey(page, "ArrowRight");
  await pressKey(page, "Enter");
  await expect.poll(() => picked(page, OTHER)).toBe(true);
  await pressKey(page, "Escape");
  await scene(page, "TableViewOverlay", false);
  expect(await activeScenes(page)).not.toContain("PauseOverlay");

  await padHold(page, PAD.lt);
  await padTap(page, PAD.view);
  await padRelease(page, PAD.lt);
  await expect(panel(page)).toBeVisible();
  await padTap(page, PAD.b);
  await scene(page, "TableViewOverlay", false);
  expect(errors).toEqual([]);
});

test("makes way for a notice that opens by itself, which can then be answered", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await openTable(page, "test");
  await clickFocus(page, "tableView");
  await expect.poll(() => tableShare(page)).toBeLessThan(0.75);
  await page.evaluate(() =>
    window
      .__mcGame!.scene.getScene("Board")
      .scene.launch("OptionNoticeOverlay", { notices: [{ title: "Only one option", rows: [] }] }),
  );
  await scene(page, "OptionNoticeOverlay", true);
  await scene(page, "TableViewOverlay", false);
  await expect.poll(() => tableShare(page)).toBeCloseTo(1, 2);
  await stop(page, "ok").click();
  await scene(page, "OptionNoticeOverlay", false);
  expect(errors).toEqual([]);
});

test("opens over a replay too, and Escape goes back to it", async ({ page }) => {
  test.skip(isPhonePage(page), "Escape is a desktop's");
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await openApp(page, "screen=replay&commands=12&tableLayouts=test", { landing: "Board" });
  await waitFor(() => focusRect(page, "tableView"), "the Table view button");
  await settle(page);
  // The replay's own controls hold the keys while it is up, so the button is the way in.
  await clickFocus(page, "tableView");
  await expect.poll(() => tableShare(page)).toBeLessThan(0.75);
  await stop(page, OTHER).click();
  await expect.poll(() => picked(page, OTHER)).toBe(true);
  await pressKey(page, "Escape");
  await scene(page, "TableViewOverlay", false);
  await scene(page, "Board", true);
  await expect.poll(() => tableShare(page)).toBeCloseTo(1, 2);
  expect(errors).toEqual([]);
});

test("offers every layout the game ships, today's table first", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openTable(page, "shipped");
  await clickFocus(page, "tableView");
  await expect(panel(page)).toBeVisible();
  const tiles = page.locator('[data-stop^="layout:"]');
  await expect(tiles.first()).toHaveAttribute("data-stop", "layout:classic");
  expect(await tiles.count()).toBeGreaterThan(1);
  await expect.poll(() => picked(page, "layout:classic")).toBe(true);
  expect(errors).toEqual([]);
});
