/** The online table on a made-up room (`?online=host`): a question on the title bar, and the chat window. */
import { expect, test, type Page } from "@playwright/test";
import { settle, trackPageErrors, waitFor } from "../../helpers.js";
import { gameFacts, type Rect } from "../../wave6-helpers-b.js";
import { focusedKey, keepLayout, laidOut } from "./helpers.js";

interface Seat {
  mine: boolean;
  holder: string;
  holderName: string;
  away: boolean;
}

interface Room {
  __mcBoardDebug: { focusRect(key: string): Rect | null };
  __mcRoomTableState(): { me: { id: string; name: string }; seats: Seat[] };
  __mcRoomTable(patch: object): void;
  __answers: { id: string; accepted: boolean }[];
}

async function onlineTable(page: Page): Promise<void> {
  await keepLayout(page);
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
  await page.goto("/?screen=board&fixture=drones&online=host&chat=1");
  await waitFor(
    () => page.evaluate(() => "__mcRoomTable" in window || null),
    "the made-up room is at the table",
    40_000,
  );
  await laidOut(page);
  await settle(page);
}

const answers = (page: Page) => page.evaluate(() => (window as unknown as Room).__answers);
const version = (page: Page) => gameFacts<number>(page, "(s) => s.version");

/** This device's own player asks for an undo of their last move, so an accepted one has something to take back. */
const ask = (page: Page) =>
  page.evaluate(() => {
    const room = window as unknown as Room;
    const { me } = room.__mcRoomTableState();
    room.__mcRoomTable({ requests: [{ id: "ask-1", from: me.id, name: "Ben", what: "undo", note: "" }] });
  });

async function press(page: Page, key: string): Promise<void> {
  await page.keyboard.press(key);
  await settle(page);
}

for (const accept of [true, false]) {
  test(`a question on the title bar is ${accept ? "accepted" : "declined"} by key, and takes no focus by itself`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await onlineTable(page);
    // The ring somewhere on the table before the question comes.
    await press(page, "ArrowRight");
    const before = await focusedKey(page);
    expect(before).not.toBe("");
    const asked = await version(page);
    await ask(page);
    await waitFor(
      () => page.evaluate(() => (window as unknown as Room).__mcBoardDebug.focusRect("prompt:0") && true),
      "the question's buttons",
    );
    await settle(page);
    expect(await focusedKey(page), "the question took no focus").toBe(before);
    expect(await answers(page)).toEqual([]);

    for (let i = 0; i < 8 && !(await focusedKey(page)).startsWith("prompt:"); i++) await press(page, "ArrowUp");
    expect(await focusedKey(page), "Up reaches the question").toMatch(/^prompt:/);
    // Decline is the first button, Accept the second.
    const want = accept ? "prompt:1" : "prompt:0";
    if ((await focusedKey(page)) !== want) await press(page, accept ? "ArrowRight" : "ArrowLeft");
    expect(await focusedKey(page)).toBe(want);
    await press(page, "Space");
    await waitFor(async () => ((await answers(page)).length ? true : null), "the answer is sent");
    expect((await answers(page)).map(({ id, accepted }) => ({ id, accepted }))).toEqual([
      { id: "ask-1", accepted: accept },
    ]);
    if (accept) expect(await version(page), "the move was taken back").not.toBe(asked);
    else expect(await version(page), "the game is as it was").toBe(asked);
    expect(errors).toEqual([]);
  });
}

/** Every seat is this device's, so its turns can all be ended and the villain phase opens with the room still on. */
async function toVillainPhase(page: Page): Promise<void> {
  await page.evaluate(() => {
    const room = window as unknown as Room;
    const { me, seats } = room.__mcRoomTableState();
    room.__mcRoomTable({
      seats: seats.map((seat) => ({ ...seat, mine: true, holder: me.id, holderName: me.name, away: false })),
    });
  });
  await settle(page);
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts" as string)) as { appSession: () => { store: any } };
    const { store } = appSession();
    const open = () => (window as unknown as { __mcGame: any }).__mcGame.scene.isActive("VillainPhaseOverlay");
    for (let i = 0; i < 12 && !open(); i++) {
      const actions = store.state.legal?.actions;
      if (actions?.kind === "choice") {
        const { choice } = actions;
        await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o: any) => o.optionId));
      } else await store.dispatch({ type: "endTurn", playerId: store.state.game.step.activePlayerId });
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  });
  await waitFor(
    () =>
      page.evaluate(
        () => (window as unknown as { __mcVillainPhaseDebug?: any }).__mcVillainPhaseDebug?.panelRect?.() ?? null,
      ),
    "the villain phase's panel",
    30_000,
  );
  await settle(page);
}

/** The words CHAT on the title bar, which open the room's chat. */
const chatButton = (page: Page) =>
  page.evaluate(() => {
    const scene = (window as unknown as { __mcGame: any }).__mcGame.scene.getScene("Board");
    const find = (list: any[]): any =>
      list
        .map((o) => (o.type === "Text" && o.text.startsWith("CHAT") ? o : o.list ? find(o.list) : null))
        .find(Boolean);
    const text = find(scene.children.list);
    return text ? { x: text.getBounds().centerX as number, y: text.getBounds().centerY as number } : null;
  });

for (const size of [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
]) {
  test(`at ${size.width}x${size.height} the chat window stands beside the villain panel and takes its own typing`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.setViewportSize(size);
    const errors = trackPageErrors(page);
    await onlineTable(page);
    await toVillainPhase(page);
    const panel = await page.evaluate(
      () => (window as unknown as { __mcVillainPhaseDebug: any }).__mcVillainPhaseDebug.panelRect() as Rect,
    );
    const at = (await waitFor(() => chatButton(page), "the chat button"))!;
    await page.mouse.click(at.x, at.y);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await settle(page);
    const window_ = (await dialog.boundingBox())!;
    expect(window_.x + window_.width, "beside the villain panel").toBeLessThanOrEqual(panel.x);

    // A space typed in the window is a space, not a key of the phase beside it.
    const asked = await version(page);
    const field = page.locator("input, textarea").last();
    await field.click();
    await page.keyboard.type("one more ");
    await expect(field).toHaveValue("one more ");
    await settle(page);
    expect(await version(page), "typing moved nothing").toBe(asked);
    expect(errors).toEqual([]);
  });
}
