/** A card's own question on a phone: asked on the table, answered by a press on a card, by finger or by keys. */
import { expect, test, type Page } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { cardRect, centre, expectOnScreen, keepLayout, laidOut } from "./helpers.js";

const VILLAIN = "i1";

const pending = (page: Page) =>
  gameFacts<{ version: number; asks: string | null; untough: string[] }>(
    page,
    `(state) => ({
      version: state.version,
      asks: state.game.pendingChoice?.prompt.kind ?? null,
      untough: (state.game.pendingChoice?.options ?? []).map((option) => option.ref.instanceId).filter((id) => id !== "i1" && state.game.instances[id]?.statuses.tough !== true && !(state.game.instances[id]?.statuses.tough > 0)),
    })`,
  );
const picked = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcChoiceDebug: { focusKey(): string | null } }).__mcChoiceDebug.focusKey(),
  );
/** Only the table is drawn: the sheet would put its options over it. */
const askedOnTable = (page: Page) =>
  waitFor(
    () =>
      page.evaluate(() => {
        const { scene } = window.__mcGame!;
        const sheet = scene.getScene("ChoiceOverlay").children.list as unknown as { type: string }[];
        return scene.isActive("ChoiceOverlay") && !sheet.some((each) => each.type === "Text") ? true : null;
      }),
    "the question on the table",
  );

const open = async (page: Page, size: { width: number; height: number }, cardSize = "standard") => {
  await page.setViewportSize(size);
  await keepLayout(page);
  await page.addInitScript((to) => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, cardSize: to }));
  }, cardSize);
  await openApp(page, "screen=board&unlock=all&fixture=status-target", { landing: "Board" });
  await laidOut(page);
  await waitFor(async () => ((await pending(page)).asks === "chooseTarget" ? true : null), "Repulsor Blast's question");
  await askedOnTable(page);
  await settle(page);
  // Past the moment a new question takes no press.
  await page.waitForTimeout(600);
};

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`an event asks for its target on the table at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await open(page, size);
    const cdp = await page.context().newCDPSession(page);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: { x: number; y: number }) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] });
    const tap = async (rect: Rect) => {
      await send("touchStart", centre(rect));
      await page.waitForTimeout(40);
      await send("touchEnd");
      await settle(page);
    };
    const { version, untough } = await pending(page);
    const minion = await cardRect(page, untough[0]!);
    const villain = await cardRect(page, VILLAIN);
    expectOnScreen(page, (await focusRect(page, "cancel"))!, "Back out");

    // Swiped from one target and lifted over another, a finger answers with neither.
    await send("touchStart", centre(minion));
    for (let step = 1; step <= 6; step += 1) {
      const from = centre(minion);
      const to = centre(villain);
      await send("touchMove", { x: from.x + ((to.x - from.x) * step) / 6, y: from.y + ((to.y - from.y) * step) / 6 });
      await page.waitForTimeout(16);
    }
    await send("touchEnd");
    await settle(page);
    expect((await pending(page)).version).toBe(version);

    await tap(minion);
    await expect.poll(async () => (await pending(page)).asks).toBeNull();
    // 5 damage: the minion pressed is defeated, and the villain beside it is not hurt.
    await expect.poll(() => focusRect(page, `card:${untough[0]}`)).toBeNull();
    expect(await gameFacts<number>(page, `(state) => state.game.instances["${VILLAIN}"].damage`)).toBe(0);
    expect(errors).toEqual([]);
  });

test("the log opened over a question gives it back, unanswered", async ({ page }) => {
  await open(page, { width: 375, height: 667 });
  const { version } = await pending(page);
  await page.keyboard.press("Shift+B");
  await expect
    .poll(() => page.evaluate(() => window.__mcGame!.scene.getScene("ChoiceOverlay").children.list.length))
    .toBeGreaterThan(1);
  await page.keyboard.press("Shift+B");
  await askedOnTable(page);
  expect((await pending(page)).version).toBe(version);
});

test("the keys walk the cards on offer and answer with one", async ({ page }) => {
  await open(page, { width: 375, height: 667 });
  const seen = new Set<string>();
  for (let step = 0; step < 6; step += 1) {
    await page.keyboard.press("Tab");
    seen.add((await picked(page)) ?? "");
  }
  const offered = await gameFacts<string[]>(
    page,
    "(state) => state.game.pendingChoice.options.map((option) => `option:${option.optionId}`)",
  );
  // The asking card is a stop of its own, to read it by (#659).
  expect([...seen].sort()).toEqual([...offered, "option:held-source"].sort());
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await pending(page)).asks).toBeNull();
});

test("turning the phone keeps the question on the table, and Back out takes the card back", async ({ page }) => {
  await open(page, { width: 375, height: 667 });
  const hand = () => gameFacts<number>(page, "(state) => state.game.players[0].hand.length");
  const held = await hand();
  await page.setViewportSize({ width: 667, height: 375 });
  await settle(page);
  await askedOnTable(page);
  const { x, y } = centre((await focusRect(page, "cancel"))!);
  await page.touchscreen.tap(x, y);
  await expect.poll(async () => (await pending(page)).asks).toBeNull();
  expect(await hand()).toBeGreaterThan(held);
});

test("a finger still scrolls a table too tall for the screen while it asks", async ({ page }) => {
  await open(page, { width: 375, height: 520 }, "xlarge");
  const { version } = await pending(page);
  const villain = () => cardRect(page, VILLAIN);
  const before = await villain();
  const cdp = await page.context().newCDPSession(page);
  const at = (y: number) => ({ touchPoints: [{ x: 60, y }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", ...at(330) });
  for (let y = 330; y >= 230; y -= 10) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", ...at(y) });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await settle(page);
  expect((await villain()).y).toBeLessThan(before.y);
  expect((await pending(page)).version, "a scroll answers nothing").toBe(version);
});
