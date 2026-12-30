import { expect, test, type Page } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { openApp } from "../../wave6-helpers-b.js";
import { keepDrag } from "../layout-helpers.js";
import { centre, facts, finger, hoverShown, inPlayOf, stops, type At } from "../shared.js";
import { keepLayout, laidOut } from "./helpers.js";

/**
 * A finger that comes down in the very moment the table is drawn again, before the next frame (`ui/fresh-zones.ts`):
 * the redraw and the `touchstart` are one JavaScript task here, which a real finger only hits now and then. A swipe
 * through a stack, a held card and a card pulled out of the hand each go on from there as from any other press.
 */

/** Draws the table again and puts a finger down on it at once; it then moves and lifts as a finger does, by frames. */
async function redrawAndTouch(page: Page, at: At) {
  await page.evaluate(({ x, y }) => {
    const { scale, canvas } = window.__mcGame!;
    const send = (type: string, px: number, py: number): void => {
      const touch = new Touch({ identifier: 41, target: canvas, clientX: px, clientY: py, pageX: px, pageY: py });
      const down = type === "touchend" ? [] : [touch];
      const init = { bubbles: true, cancelable: true, touches: down, targetTouches: down, changedTouches: [touch] };
      canvas.dispatchEvent(new TouchEvent(type, init));
    };
    (window as unknown as { __finger: typeof send }).__finger = send;
    const board = window.__mcGame!.scene.getScene("Board").children;
    const old = board.list[0];
    scale.emit("resize", scale.gameSize, scale.baseSize, scale.displaySize, scale.width, scale.height);
    if (board.list[0] === old) throw new Error("The table was not drawn again before the touch");
    send("touchstart", x, y);
  }, at);
  const then = (type: "touchmove" | "touchend", to: At) =>
    page.evaluate(
      async ([kind, x, y]) => {
        await new Promise((done) => requestAnimationFrame(done));
        (window as unknown as { __finger: (type: string, x: number, y: number) => void }).__finger(kind, x, y);
      },
      [type, to.x, to.y] as const,
    );
  let last = at;
  return {
    move: async (to: At) => {
      const from = last;
      for (let i = 1; i <= 6; i++)
        await then("touchmove", { x: from.x + ((to.x - from.x) * i) / 6, y: from.y + ((to.y - from.y) * i) / 6 });
      last = to;
    },
    lift: () => then("touchend", last),
  };
}

test("a swipe, a hold and a pull that begin in the moment of a redraw are not lost", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await keepLayout(page);
  await keepDrag(page, "dragFromHand", true);
  await openApp(page, "screen=board&unlock=all&fixture=zola-full", { landing: "Board" });
  await laidOut(page);
  await settle(page);
  const before = await facts(page);

  const upgrades = await inPlayOf(page, "upgrade");
  const stack = async () => {
    const cards = (await stops(page)).filter(([key]) => upgrades.some((id) => key === `card:${id}`));
    const widest = Math.max(...cards.map(([, r]) => r.width));
    const fronts = cards.filter(([, r]) => r.width === widest);
    return {
      front: fronts
        .map(([key]) => key)
        .sort()
        .join(),
      frontAt: centre(fronts[0]![1]),
      right: centre(cards.map(([, r]) => r).sort((a, b) => b.x - a.x)[0]!),
    };
  };

  // It goes on to End turn and lifts there, which must not hear of it.
  const { front, right } = await stack();
  const end = centre((await focusRect(page, "basic:endTurn"))!);
  const swipe = await redrawAndTouch(page, right);
  await swipe.move({ x: right.x - 70, y: right.y });
  await waitFor(async () => ((await stack()).front === front ? null : true), "another card in front");
  await swipe.move(end);
  await swipe.lift();
  await page.waitForTimeout(500);
  expect(await facts(page), "a swipe opens and plays nothing").toEqual(before);

  const { frontAt } = await stack();
  const hold = await redrawAndTouch(page, frontAt);
  await waitFor(() => hoverShown(page), "the held card shown large");
  await hold.lift();
  // It stays up until the next press, which only puts it away.
  await (await finger(page)).tap(frontAt);
  await waitFor(async () => ((await hoverShown(page)) === null ? true : null), "the card put away");
  await settle(page);
  expect(await facts(page), "a hold opens and plays nothing").toEqual(before);

  const [key, card] = (await stops(page))
    .filter(([stop]) => stop.startsWith("card:"))
    .sort(([, a], [, b]) => b.y - a.y)[0]!;
  const grip = { x: card.x + card.width * 0.3, y: card.y + Math.min(card.height * 0.3, 60) };
  const pull = await redrawAndTouch(page, grip);
  await pull.move({ x: grip.x + 10, y: grip.y - 140 });
  const pulled = await page.evaluate(
    () =>
      (window as unknown as { __mcBoardDebug: { handDrag(): { source: string } | null } }).__mcBoardDebug.handDrag()
        ?.source,
  );
  expect(`card:${pulled}`, "the card is out of the hand").toBe(key);
  await pull.move(grip);
  await pull.lift();
  await settle(page);
  expect(await facts(page), "put back, it is not played").toEqual(before);
  expect(errors).toEqual([]);
});
