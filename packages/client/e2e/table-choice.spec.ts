import { expect, test, type Page } from "@playwright/test";
import { activeScenes, pressKey, settle, trackPageErrors, waitFor } from "./helpers.js";
import { installMediaShell, mediaShell } from "./media-shell.js";
import { installPad, PAD, padTap } from "./pad-e2e-helpers.js";
import { clickStop, routeStops, waitForScene } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * "Choose your table" over Title (#659): asked once on a plain open. Test runs are only asked at `?tableChoice=ask`.
 * `SHOT_DIR` saves a screenshot of each size.
 */

const POPUP = "TableChoiceOverlay";
const SHOTS = process.env.SHOT_DIR ?? "";
let loads = 0;

async function loadTitle(page: Page): Promise<void> {
  await page.goto(`/?tableChoice=ask&load=${++loads}`);
  await waitForScene(page, "Title", 30_000);
}

const asked = (page: Page) => page.evaluate(() => localStorage.getItem("mctable.asked"));
const layout = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("mc-settings") ?? "{}").tableLayout as string | undefined);
const pickedRow = (page: Page) =>
  page.locator("mc-table-choice [role=radio][aria-checked=true]").getAttribute("data-stop");

const shownRow = (page: Page) => page.locator("mc-table-choice [role=radio][data-shown]").getAttribute("data-stop");

async function waitForPopup(page: Page): Promise<void> {
  await waitFor(async () => ((await activeScenes(page)).includes(POPUP) ? true : null), "the table question", 20_000);
  await waitFor(async () => (await routeStops(page, POPUP))?.stops.length || null, "its controls", 10_000);
  // Past the guard that drops a press meant for Title.
  await page.waitForTimeout(700);
}

async function expectNotAsked(page: Page): Promise<void> {
  await settle(page, { quietMs: 1500, maxMs: 6000 });
  expect(await activeScenes(page)).not.toContain(POPUP);
}

test("the table question shows a layout as the keys reach it, keeps the one used, and never comes back", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openApp(page);
  await loadTitle(page);
  await waitForPopup(page);
  // Reloaded unanswered, it is still owed.
  expect(await asked(page)).toBeNull();
  await loadTitle(page);
  await waitForPopup(page);

  const rows = (await routeStops(page, POPUP))!.stops.map((stop) => stop.key).filter((key) => key.startsWith("table:"));
  const before = await pickedRow(page);
  // The first press lands on the picked row, which shows nothing new, so these are not presses verified one by one.
  await waitFor(
    async () => {
      await page.keyboard.press("ArrowDown");
      return (await shownRow(page)) !== before ? true : null;
    },
    "the arrows show another layout",
    10_000,
  );
  expect(await pickedRow(page), "showing is not picking").toBe(before);
  expect(await layout(page), "showing is not choosing").toBeUndefined();
  const wanted = rows.find((key) => key !== before)!;
  await clickStop(page, wanted, POPUP);
  await clickStop(page, "next", POPUP);
  await waitFor(async () => ((await activeScenes(page)).includes(POPUP) ? null : true), "the question closes", 10_000);
  expect(await layout(page)).toBe(wanted.slice("table:".length));
  await loadTitle(page);
  await expectNotAsked(page);
  expect(errors).toEqual([]);
});

test("Escape keeps the table the player has and answers the question", async ({ page }) => {
  test.setTimeout(120_000);
  await openApp(page);
  await loadTitle(page);
  await waitForPopup(page);
  await pressKey(page, "Escape");
  await waitFor(async () => ((await activeScenes(page)).includes(POPUP) ? null : true), "the question closes", 10_000);
  expect(await layout(page)).toBeUndefined();
  expect(await asked(page)).toBe("1");
  await loadTitle(page);
  await expectNotAsked(page);
});

test("a swipe over the rows picks nothing, and the button is on screen at every phone size", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a phone's swipe");
  test.setTimeout(150_000);
  await openApp(page);
  await loadTitle(page);
  await waitForPopup(page);
  for (const [width, height] of [
    [375, 667],
    [412, 924],
    [667, 375],
    [860, 360],
  ] as const) {
    await page.setViewportSize({ width, height });
    await settle(page, { quietMs: 400, maxMs: 3000 });
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/table-choice-${width}x${height}.png` });
    const use = (await page.locator("mc-table-choice [data-stop=next]").boundingBox())!;
    expect(use.y + use.height, `the button at ${width}x${height}`).toBeLessThanOrEqual(height);

    const before = await pickedRow(page);
    const other = page.locator("mc-table-choice [role=radio][aria-checked=false]").first();
    await other.scrollIntoViewIfNeeded();
    const row = (await other.boundingBox())!;
    const x = row.x + row.width / 2;
    const y = row.y + row.height / 2;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: y + 60, id: 1 }] });
    for (let i = 1; i <= 10; i++)
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + 60 - i * 6, id: 1 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
    await page.waitForTimeout(200);
    expect(await pickedRow(page), `a swipe at ${width}x${height}`).toBe(before);
    expect(await activeScenes(page)).toContain(POPUP);
  }
});

/** The `data-stop` of whatever has real focus, through every shadow root. */
const focusedStop = (page: Page) =>
  page.evaluate(() => {
    let node: Element | null = document.activeElement;
    while (node?.shadowRoot?.activeElement) node = node.shadowRoot.activeElement;
    for (let at: Node | null = node; at; at = at instanceof ShadowRoot ? at.host : at.parentNode)
      if (at instanceof HTMLElement && at.dataset.stop) return at.dataset.stop;
    return null;
  });

/** One press at a time (Tab, or a d-pad step down) until focus is on `key`; answers every stop passed. */
async function walkTo(page: Page, key: string, press: () => Promise<unknown>): Promise<string[]> {
  const passed: string[] = [];
  for (let i = 0; i < 12; i++) {
    const before = await focusedStop(page);
    if (before === key) return passed;
    await press();
    await waitFor(async () => ((await focusedStop(page)) !== before ? true : null), `focus leaves ${before}`, 5000);
    passed.push((await focusedStop(page))!);
  }
  throw new Error(`no way to ${key}: passed ${passed.join(", ")}`);
}

const INPUTS = [
  { name: "keys", step: (page: Page) => pressKey(page, "Tab"), confirm: (page: Page) => pressKey(page, "Enter") },
  { name: "a controller", step: (page: Page) => padTap(page, PAD.down), confirm: (page: Page) => padTap(page, PAD.a) },
] as const;

/**
 * Commits the middle table by `input` alone: pick it, walk on past the last row to the button (which shows that row's
 * sample game on the way), and use it.
 */
async function pickMiddle(page: Page, input: (typeof INPUTS)[number]): Promise<string> {
  const rows = await page
    .locator("mc-table-choice [role=radio]")
    .evaluateAll((all) => all.map((row) => row.getAttribute("data-stop")!));
  expect(rows.length).toBeGreaterThanOrEqual(3);
  const [first, middle] = rows as [string, string];
  await walkTo(page, middle, () => input.step(page));
  expect(await pickedRow(page), "landing on a row only shows it").toBe(first);
  await input.confirm(page);
  await expect.poll(() => pickedRow(page)).toBe(middle);
  const passed = await walkTo(page, "next", () => input.step(page));
  expect(passed).toContain(rows.at(-1));
  expect(await pickedRow(page)).toBe(middle);
  await input.confirm(page);
  return middle;
}

for (const input of INPUTS) {
  test(`the middle table can be used with ${input.name} alone, from the popup`, async ({ page }) => {
    test.setTimeout(150_000);
    if (input.name !== "keys") await installPad(page);
    await openApp(page);
    await loadTitle(page);
    await waitForPopup(page);
    const middle = await pickMiddle(page, input);
    await waitFor(
      async () => ((await activeScenes(page)).includes(POPUP) ? null : true),
      "the question closes",
      10_000,
    );
    expect(await layout(page)).toBe(middle.slice("table:".length));
  });

  test(`the middle table can be used with ${input.name} alone, in the first-launch setup`, async ({ page }) => {
    test.setTimeout(150_000);
    if (input.name !== "keys") await installPad(page);
    await installMediaShell(page, []);
    // The shell is of a player past the first launch; this one is on it.
    await page.addInitScript(() => localStorage.removeItem("mc-media-setup"));
    await page.goto(`/?tableChoice=ask&load=${++loads}`);
    await expect(page.locator("mc-media-language")).toBeVisible({ timeout: 30_000 });
    await walkTo(page, "next", () => input.step(page));
    await input.confirm(page);
    await expect(page.locator("mc-table-choice")).toBeVisible();
    const middle = await pickMiddle(page, input);
    // The step after the table: why it downloads, or what to download.
    await expect(page.locator("mc-media-why, mc-media-parts")).toBeVisible();
    expect(await layout(page)).toBe(middle.slice("table:".length));

    // Back keeps the answer, and a controller's ring starts on it rather than on the first table.
    if (input.name === "keys") await pressKey(page, "Escape");
    else await padTap(page, PAD.b);
    await expect(page.locator("mc-table-choice")).toBeVisible();
    await expect.poll(() => pickedRow(page)).toBe(middle);
    if (input.name !== "keys") await expect.poll(() => focusedStop(page)).toBe(middle);
  });
}

/** A finger's tap on a step's control, as the phone sends it: the browser adds its own click after the lift. */
async function fingerTap(page: Page, stop: string): Promise<void> {
  const control = page.locator(`mc-media-setup-route [data-stop="${stop}"]`);
  await expect(control).toBeVisible();
  await control.scrollIntoViewIfNeeded();
  const box = (await control.boundingBox())!;
  // The browser's click after the lift is what used to press the next step's button in the same place. Wait for it to
  // reach the document (the next step's controls now ignore it), or a second at most.
  const clicked = page.evaluate(
    () =>
      new Promise<void>((done) => {
        const end = (): void => void setTimeout(done, 50);
        document.addEventListener("click", end, { once: true, capture: true });
        setTimeout(end, 1000);
      }),
  );
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await clicked;
}

// On a phone, the step each answer goes to has a button of its own where the finger just was.
for (const [width, height] of [
  [375, 667],
  [412, 924],
  [860, 360],
] as const) {
  test(`a new install gets past the table question by touch at ${width}x${height} (#1831)`, async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "a finger's tap");
    test.setTimeout(150_000);
    await page.setViewportSize({ width, height });
    await installMediaShell(page, []);
    // No data at all, as on a new install: neither the shell's finished player nor the suite's settings.
    await page.addInitScript(() => localStorage.clear());
    await page.goto(`/?tableChoice=ask&load=${++loads}`);
    const language = page.locator("mc-media-language");
    const table = page.locator("mc-table-choice");
    const parts = page.locator("mc-media-parts");
    await expect(language).toBeVisible({ timeout: 30_000 });
    await fingerTap(page, "next");
    await expect(table).toBeVisible();
    // The row drawn under the finger may take the tap's focus; that is no look, so the picked table's game stays up.
    expect(await shownRow(page), "the tap on Next shows no other table").toBe(await pickedRow(page));
    await fingerTap(page, "back");
    await expect(language, "Back leaves the table question").toBeVisible();
    await fingerTap(page, "next");
    expect(await shownRow(page), "nor does the second one").toBe(await pickedRow(page));

    const rows = await page
      .locator("mc-table-choice [role=radio]")
      .evaluateAll((all) => all.map((row) => row.getAttribute("data-stop")!));
    expect(rows.length).toBeGreaterThanOrEqual(3);
    // Every table, the one already picked last.
    for (const row of rows.toReversed()) {
      await fingerTap(page, row);
      expect(await pickedRow(page)).toBe(row);
      await fingerTap(page, "next");
      await expect(parts, `${row} goes on to the download`).toBeVisible();
      expect((await layout(page)) ?? "classic").toBe(row.slice("table:".length));
      if (row !== rows[0]) {
        await fingerTap(page, "back");
        await expect(table).toBeVisible();
      }
    }
    expect(await mediaShell(page).then((shell) => shell.installs), "nothing downloads until it is asked for").toEqual(
      [],
    );
  });
}

/** A finger's swipe from `from` to `to`, lifted at `to`, as the phone sends it. */
async function swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
  for (let i = 1; i <= 10; i++) {
    const at = { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...at, id: 1 }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  // The click a lift can bring comes after it.
  await page.waitForTimeout(300);
}

/** How far the box that scrolls `rows` is scrolled, and how far it can be; 0 and 0 when they all fit. */
const scrolled = (rows: ReturnType<Page["locator"]>) =>
  rows.first().evaluate((row) => {
    for (
      let at: Element | null = row;
      at;
      at = at.assignedSlot ?? at.parentElement ?? (at.getRootNode() as ShadowRoot).host ?? null
    ) {
      const room = at.scrollHeight - at.clientHeight;
      if (room > 1 && /auto|scroll/.test(getComputedStyle(at).overflowY)) return { by: at.scrollTop, room };
    }
    return { by: 0, room: 0 };
  });

/**
 * A swipe up over `rows` that starts on the lowest one on screen and lifts over the list. Where the list scrolls it has
 * to have moved under the finger, which then lifts over the row it came down on. Returns whether it scrolled.
 */
async function swipeUpOver(page: Page, rows: ReturnType<Page["locator"]>, what: string): Promise<boolean> {
  const { width, height } = page.viewportSize()!;
  const middles: { x: number; y: number }[] = [];
  for (const row of await rows.all()) {
    const box = (await row.boundingBox())!;
    const at = { x: Math.min(box.x + box.width / 2, width - 4), y: box.y + box.height / 2 };
    // On screen, and not under the step's own foot.
    const shown = await row.evaluate((element, { x, y }) => {
      const top = (element.getRootNode() as ShadowRoot).elementFromPoint(x, y);
      return top !== null && (element === top || element.contains(top));
    }, at);
    if (at.y < height && shown) middles.push(at);
  }
  const from = middles.at(-1);
  expect(from, `a row of ${what} is on screen`).toBeDefined();
  const before = await scrolled(rows);
  await swipe(page, from!, { x: from!.x, y: Math.max(from!.y - 150, 20) });
  const after = await scrolled(rows);
  if (before.room > 0) expect(after.by, `the swipe scrolls ${what}`).toBeGreaterThan(before.by);
  return before.room > 0;
}

// CLAUDE.md, "No tap on finger lift": a swipe that scrolls a step's list and lifts over a row presses nothing. On a
// phone on its side the lists are longer than the screen.
for (const [width, height] of [
  [375, 667],
  [860, 360],
] as const) {
  test(`a swipe over a setup step's list that lifts on a row presses nothing at ${width}x${height} (#1831)`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "phone", "a phone's swipe");
    test.setTimeout(150_000);
    await page.setViewportSize({ width, height });
    await installMediaShell(page, []);
    await page.addInitScript(() => localStorage.clear());
    await page.goto(`/?tableChoice=ask&load=${++loads}`);
    const language = page.locator("mc-media-language");
    await expect(language).toBeVisible({ timeout: 30_000 });

    const options = language.locator(".option");
    expect(await options.count()).toBeGreaterThanOrEqual(2);
    const pickedLanguage = () => language.locator(".option[aria-checked=true]").getAttribute("data-stop");
    const before = await pickedLanguage();
    await swipeUpOver(page, options, "the languages");
    expect(await pickedLanguage(), "a swipe over the languages").toBe(before);
    await expect(language, "and the step stays").toBeVisible();

    await fingerTap(page, "next");
    const table = page.locator("mc-table-choice");
    await expect(table).toBeVisible();
    const tables = table.locator("[role=radio]");
    const pickedTable = await pickedRow(page);
    await swipeUpOver(page, tables, "the tables");
    expect(await pickedRow(page), "a swipe over the tables").toBe(pickedTable);
    await expect(table, "and the step stays").toBeVisible();

    await fingerTap(page, "next");
    const parts = page.locator("mc-media-parts");
    await expect(parts).toBeVisible();
    const switches = parts.locator("[data-stop^='part:']");
    const on = () => switches.evaluateAll((all) => all.map((row) => row.getAttribute("aria-checked")));
    const switched = await on();
    expect(switched.length).toBeGreaterThanOrEqual(2);
    const moved = await swipeUpOver(page, switches, "the parts");
    if (height < 400) expect(moved, "the parts are longer than a phone on its side").toBe(true);
    expect(await on(), "a swipe over the parts").toEqual(switched);
    await expect(parts, "and the step stays").toBeVisible();
    expect(await mediaShell(page).then((shell) => shell.installs), "nothing downloads").toEqual([]);
  });
}

/** A finger held down `ms` before it lifts, as a real tap is (`touchscreen.tap` lifts at once). */
async function heldTap(page: Page, stop: string, ms = 90): Promise<void> {
  const control = page.locator(`mc-media-setup-route [data-stop="${stop}"]`);
  await expect(control).toBeVisible();
  await control.scrollIntoViewIfNeeded();
  const box = (await control.boundingBox())!;
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
  const clicked = page.evaluate(
    () =>
      new Promise<void>((done) => {
        const end = (): void => void setTimeout(done, 50);
        document.addEventListener("click", end, { once: true, capture: true });
        setTimeout(end, 1000);
      }),
  );
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
  await page.waitForTimeout(ms);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await clicked;
}

// After a held tap on Use, the focus the phone gives the tap landed on the download step's Back, under the finger, and
// the next Enter or A went back to the table question.
for (const [width, height] of [
  [375, 667],
  [412, 924],
  [860, 360],
] as const) {
  test(`a key after a held tap on Use goes on, not back, at ${width}x${height} (#1831)`, async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "a finger's tap");
    test.setTimeout(150_000);
    await page.setViewportSize({ width, height });
    await installMediaShell(page, []);
    await page.addInitScript(() => localStorage.clear());
    await page.goto(`/?tableChoice=ask&load=${++loads}`);
    await expect(page.locator("mc-media-language")).toBeVisible({ timeout: 30_000 });
    await heldTap(page, "next");
    const table = page.locator("mc-table-choice");
    await expect(table).toBeVisible();
    await heldTap(page, "next");
    const parts = page.locator("mc-media-parts");
    await expect(parts).toBeVisible();
    expect(await focusedStop(page), "the tap leaves the focus off Back").not.toBe("back");
    await page.keyboard.press("Enter");
    await expect
      .poll(async () => (await mediaShell(page)).installs.length, { message: "Enter presses the step's main button" })
      .toBe(1);
    await expect(table, "and does not go back to the table question").toBeHidden();
  });
}
