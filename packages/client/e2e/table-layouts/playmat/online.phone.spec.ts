/**
 * An online game on a phone, on a made-up room (`?online=host`): whose turn it is, a teammate's question and Chat are
 * told on the title bar, so no card gives up room for them, and what a finger presses there is never the table's.
 */
import { expect, test, type Page } from "@playwright/test";
import { settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { centre, keepLayout, laidOut } from "./helpers.js";

interface Room {
  __mcBoardDebug: { focusRect(key: string): Rect | null };
  __mcRoomTableState(): { me: { id: string } };
  __mcRoomTable(patch: object): void;
  __answers: { id: string; accepted: boolean }[];
}

const FIXTURE = "screen=board&fixture=drones&seats=4";
const ZONES = ["threat", "villain", "enemies", "me", "playArea", "myPiles", "team", "hand"];

async function openRoom(page: Page): Promise<void> {
  // The answer goes to the room's worker, and there is no room: what is posted to it is what was answered.
  await page.addInitScript(() => {
    const answers: unknown[] = [];
    (window as unknown as { __answers: unknown[] }).__answers = answers;
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: { kind?: string }, ...rest: []) {
      if (message?.kind === "room-answer") answers.push(message);
      return post.call(this, message, ...rest);
    } as typeof post;
  });
  await openApp(page, `${FIXTURE}&online=host&chat=1`, { landing: "Board" });
  await waitFor(() => page.evaluate(() => "__mcRoomTable" in window || null), "the made-up room", 40_000);
  await laidOut(page);
  await settle(page);
}

const zones = async (page: Page) => {
  const rects: Record<string, Rect | null> = {};
  for (const zone of ZONES) rects[zone] = await zoneRect(page, zone);
  return rects;
};

const ask = (page: Page) =>
  page.evaluate(() => {
    const room = window as unknown as Room;
    const { me } = room.__mcRoomTableState();
    room.__mcRoomTable({ requests: [{ id: "ask-1", from: me.id, name: "Ben", what: "undo", note: "" }] });
  });
const button = (page: Page, index: number) =>
  page.evaluate((i) => (window as unknown as Room).__mcBoardDebug.focusRect(`prompt:${i}`), index);
/** Where the title bar's line of the log is. */
const logLine = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { logTickerRect(): Rect | null } }).__mcBoardDebug.logTickerRect(),
  );
const logOpen = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mcBoardDebug: { logOpen(): boolean } }).__mcBoardDebug.logOpen());
/** Every word drawn on the title bar and the row under it. */
const barWords = (page: Page) =>
  page.evaluate(() =>
    (
      window.__mcGame!.scene.getScene("Board").children.list as {
        type: string;
        text?: string;
        y: number;
        visible: boolean;
      }[]
    )
      .filter((each) => each.type === "Text" && each.visible && each.y < 62)
      .map((each) => each.text)
      .join(" | "),
  );
/** The bubble carries only its count of unread lines, at the end of the log's row. */
const chatButton = (page: Page) =>
  page.evaluate(() => {
    const texts = window.__mcGame!.scene.getScene("Board").children.list as {
      type: string;
      text?: string;
      x: number;
      y: number;
    }[];
    const { x, y } = texts.find((each) => each.type === "Text" && each.text === "1" && each.y < 36)!;
    return { x, y };
  });
const answers = (page: Page) => page.evaluate(() => (window as unknown as Room).__answers);

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
]) {
  test(`at ${size.width}x${size.height} the room takes no room from the table, and its buttons take their own taps`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.setViewportSize(size);
    const errors = trackPageErrors(page);
    await keepLayout(page);
    await openApp(page, FIXTURE, { landing: "Board" });
    await laidOut(page);
    await settle(page);
    const alone = await zones(page);

    await openRoom(page);
    expect(await zones(page), "online, every zone is where it is alone").toEqual(alone);
    await ask(page);
    await waitFor(() => button(page, 1), "the question's buttons");
    // A new question takes no press aimed at what was there before it.
    await page.waitForTimeout(700);
    expect(await zones(page), "a question moves nothing").toEqual(alone);

    const version = await gameFacts<number>(page, "(s) => s.version");
    const decline = (await button(page, 0))!;
    expect(decline.height, "tall enough for a thumb").toBeGreaterThanOrEqual(34);
    // The log's line lies under the question's words, and they are not a way through to it.
    // Upright they stand over the buttons, sideways beside them.
    const words = size.width < size.height ? { x: 60, y: 24 } : { x: decline.x - 30, y: decline.y + 12 };
    await page.touchscreen.tap(words.x, words.y);
    await settle(page);
    expect(await answers(page)).toEqual([]);
    expect(await logOpen(page), "the log under the question was not opened").toBe(false);
    const at = centre(decline);
    await page.touchscreen.tap(at.x, at.y);
    await waitFor(async () => ((await answers(page)).length ? true : null), "the answer is sent");
    expect((await answers(page)).map(({ id, accepted }) => ({ id, accepted }))).toEqual([
      { id: "ask-1", accepted: false },
    ]);
    expect(await gameFacts<number>(page, "(s) => s.version"), "the game is as it was").toBe(version);

    // Answered, the log is back under the same finger.
    await page.evaluate(() => (window as unknown as Room).__mcRoomTable({ requests: [] }));
    await expect.poll(() => button(page, 0)).toBeNull();
    await page.waitForTimeout(400);
    // Upright the bar has no room for it beside Chat, and says whose turn it is only while it is another player's.
    if (size.width > size.height) expect(await barWords(page), "whose turn it is").toMatch(/Your turn/);
    const log = centre((await logLine(page))!);
    await page.touchscreen.tap(log.x, log.y);
    await expect.poll(() => logOpen(page)).toBe(true);
    await page.touchscreen.tap(log.x, log.y);
    await expect.poll(() => logOpen(page)).toBe(false);

    const bubble = await chatButton(page);
    await page.touchscreen.tap(bubble.x, bubble.y);
    await expect(page.getByRole("dialog"), "Chat opens from its bubble").toBeVisible();
    expect(errors).toEqual([]);
  });
}
