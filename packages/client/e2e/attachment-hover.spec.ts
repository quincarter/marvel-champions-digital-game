import { expect, test, type Page } from "@playwright/test";
import { swipeOver } from "./global-stats-helpers.js";
import { activeScenes, isPhonePage, settle, waitFor } from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";
import { openApp, type Rect } from "./wave6-helpers-b.js";

/**
 * Issue #1655: attachments on an ally or a minion had no card hover popover (their rects were never noted). Resting the
 * mouse on one now opens it, and right-click opens Inspect on the attachment, not on its host.
 */

interface BoardDebug {
  tableGame(): { instances: Record<string, { cardId: string; attachments: string[] }> } | null;
  hitRect(id: string): Rect | null;
  hoverShown(): string | null;
}

/** The ids of the attachments on the card with `code`. */
const attachedTo = (page: Page, code: string): Promise<string[]> =>
  page.evaluate((hostCode) => {
    const game = (window as unknown as { __mcBoardDebug: BoardDebug }).__mcBoardDebug.tableGame();
    const host = Object.values(game?.instances ?? {}).find((card) => card.cardId === hostCode);
    return host?.attachments ?? [];
  }, code);

const hitRect = (page: Page, id: string): Promise<Rect | null> =>
  page.evaluate((key) => (window as unknown as { __mcBoardDebug: BoardDebug }).__mcBoardDebug.hitRect(key), id);

const hoverShown = (page: Page): Promise<string | null> =>
  page.evaluate(() => (window as unknown as { __mcBoardDebug: BoardDebug }).__mcBoardDebug.hoverShown());

test("issue #1655: an attachment on an ally or a minion opens the card popover and Inspect", async ({ page }, info) => {
  test.skip(isPhonePage(page), "the hover popover is desktop and mouse only");
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await openApp(page, "screen=board&fixture=ally-attachments", { landing: "Board" });
  await settle(page, { quietMs: 600, maxMs: 6000 });

  // Stinger's two upgrades, then the Hydra Mercenary's tracer.
  const onStinger = await waitFor(async () => {
    const ids = await attachedTo(page, "12014");
    return ids.length === 2 ? ids : null;
  }, "Stinger holds two upgrades");
  const onMinion = await attachedTo(page, "01101");
  expect(onMinion).toHaveLength(1);

  let last = null as Rect | null;
  for (const id of [...onStinger, ...onMinion]) {
    let at = "";
    await waitFor(async () => {
      if ((await hoverShown(page)) === id) return true;
      // Its picture arriving moves it, from a strip under the host to a thumbnail on it: the mouse follows.
      const rect = await hitRect(page, id);
      if (!rect || JSON.stringify(rect) === at) return null;
      at = JSON.stringify(rect);
      last = rect;
      await page.mouse.move(8, 8, { steps: 4 });
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2, { steps: 6 });
      await page.mouse.move(rect.x + rect.width / 2 + 2, rect.y + rect.height / 2 + 2, { steps: 2 });
      return null;
    }, `the popover on attachment ${id}`);
  }
  await page.screenshot({ path: info.outputPath("attachment-hover.png") });

  await page.mouse.click(last!.x + last!.width / 2, last!.y + last!.height / 2, { button: "right" });
  await waitFor(
    async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null),
    "Inspect on the attachment",
  );
  expect(errors).toEqual([]);
});

test("an attachment's hover spot moves with a crowded play area as it scrolls", async ({ page }) => {
  test.skip(isPhonePage(page), "the hover popover is desktop and mouse only");
  test.setTimeout(180_000);
  await openApp(page, "screen=board&fixture=ally-attachments", { landing: "Board" });
  const [worn] = await waitFor(async () => {
    const ids = await attachedTo(page, "12014");
    return ids.length === 2 ? ids : null;
  }, "Stinger holds two upgrades");
  // Thirteen copies of Stinger; the hover spot is on the first one's attachment.
  await page.evaluate(() =>
    (
      window as unknown as { __mcBoardDebug: { setBoardPad(pad: { playArea: number }): void } }
    ).__mcBoardDebug.setBoardPad({ playArea: 13 }),
  );
  await settle(page);
  const scrollX = (): Promise<number> =>
    page.evaluate(
      () =>
        (
          window as unknown as { __mcBoardDebug: { playAreaScroll(): { scrollX: number } } }
        ).__mcBoardDebug.playAreaScroll().scrollX,
    );
  expect(await scrollX()).toBe(0);
  // It is named in a flat strip until its picture has loaded.
  const before = await waitFor(async () => {
    const at = await hitRect(page, worn!);
    return at && at.height > at.width ? at : null;
  }, "the attachment's picture is in view");

  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
  // A little, so the first card's attachment stays on screen.
  await page.mouse.wheel(0, 30);
  await waitFor(async () => (await scrollX()) || null, "the row scrolled");
  await waitFor(async () => {
    const [scrolled, after] = [await scrollX(), await hitRect(page, worn!)];
    return after && Math.abs(after.x - (before.x - scrolled)) < 0.5 ? true : null;
  }, "the attachment's spot moved with the row");
});

test("while picking who attacks, a press on an ally's attachment picks the ally; a right-click still reads it", async ({
  page,
}) => {
  test.skip(isPhonePage(page), "mouse and keyboard");
  test.setTimeout(180_000);
  await openApp(page, "screen=board&fixture=ally-attachments", { landing: "Board" });
  await settle(page, { quietMs: 600, maxMs: 6000 });
  const [worn] = await waitFor(async () => {
    const ids = await attachedTo(page, "12014");
    return ids.length === 2 ? ids : null;
  }, "Stinger holds two upgrades");
  const board = <T>(read: "selectionKind" | "focusRect", key?: string): Promise<T> =>
    page.evaluate(
      ([name, arg]) => (window as unknown as { __mcBoardDebug: Record<string, any> }).__mcBoardDebug[name!]!(arg),
      [read, key],
    );
  await page.keyboard.press("KeyZ");
  await waitFor(async () => ((await board("selectionKind")) === "choosingSource" ? true : null), "Who attacks? opens");
  const at = await waitFor(() => hitRect(page, worn!), "the attachment is in view");
  const [x, y] = [at.x + at.width / 2, at.y + at.height / 2];

  // The ally keeps its own focus ring, not the attachment's small one.
  const ally = await page.evaluate(() => {
    const game = (window as unknown as { __mcBoardDebug: BoardDebug }).__mcBoardDebug.tableGame();
    return Object.entries(game?.instances ?? {}).find(([, card]) => card.cardId === "12014")![0];
  });
  expect((await board<Rect>("focusRect", `card:${ally}`)).height).toBeGreaterThan(at.height * 1.5);

  await page.mouse.click(x, y, { button: "right" });
  await waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null), "Inspect opens");
  expect(
    JSON.stringify(await page.evaluate(() => (window as unknown as Record<string, any>).__mcInspectDebug.subject())),
  ).toContain(`"${worn}"`);
  await page.keyboard.press("Escape");
  await waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? null : true), "Inspect closes");

  expect(await board("selectionKind")).toBe("choosingSource");
  await page.mouse.click(x, y);
  await waitFor(async () => ((await board("selectionKind")) === "choosingSource" ? null : true), "the ally attacks");
});

test("with four villains on the table, a villain's attachment is a picture that opens the card popover", async ({
  page,
}) => {
  test.skip(isPhonePage(page), "the hover popover is desktop and mouse only");
  test.setTimeout(180_000);
  await openApp(page, "screen=board&fixture=horsemen", { landing: "Board" });
  await settle(page, { quietMs: 600, maxMs: 6000 });
  const horse = await waitFor(
    () =>
      page.evaluate(() => {
        const game = (window as unknown as { __mcBoardDebug: BoardDebug }).__mcBoardDebug.tableGame() as unknown as {
          villains: { instanceId: string }[];
          instances: Record<string, { attachments: string[] }>;
        } | null;
        return game?.villains.flatMap((villain) => game.instances[villain.instanceId]!.attachments)[0] ?? null;
      }),
    "a Horseman holds an attachment",
  );
  const at = await waitFor(() => hitRect(page, horse), "its picture is on the tile");
  await page.mouse.move(8, 8);
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2, { steps: 6 });
  await page.mouse.move(at.x + at.width / 2 + 2, at.y + at.height / 2 + 2, { steps: 2 });
  await waitFor(async () => ((await hoverShown(page)) === horse ? true : null), "the popover on it");
});

test("on a phone, a swipe of the play area that lifts on an attachment presses nothing; a tap opens it", async ({
  page,
}) => {
  test.skip(!isPhonePage(page), "a finger's swipe");
  test.setTimeout(180_000);
  await openApp(page, "screen=board&fixture=ally-attachments", { landing: "Board" });
  const [worn] = await waitFor(async () => {
    const ids = await attachedTo(page, "12014");
    return ids.length === 2 ? ids : null;
  }, "Stinger holds two upgrades");
  await page.evaluate(() =>
    (
      window as unknown as { __mcBoardDebug: { setBoardPad(pad: { playArea: number }): void } }
    ).__mcBoardDebug.setBoardPad({ playArea: 13 }),
  );
  await settle(page);
  const scrollX = (): Promise<number> =>
    page.evaluate(
      () =>
        (
          window as unknown as { __mcBoardDebug: { playAreaScroll(): { scrollX: number } } }
        ).__mcBoardDebug.playAreaScroll().scrollX,
    );
  const scenes = await activeScenes(page);
  const start = await waitFor(() => hitRect(page, worn!), "the attachment is in view");
  // The row follows the finger, so it lifts over the attachment it went down on.
  await swipeOver(page, start, { ...start, x: start.x - 45 });
  await settle(page);
  expect(await scrollX()).toBeGreaterThan(0);
  expect(await activeScenes(page)).toEqual(scenes);

  const at = await waitFor(() => hitRect(page, worn!), "the attachment is still in view");
  await page.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2);
  await waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null), "Inspect opens");
});
