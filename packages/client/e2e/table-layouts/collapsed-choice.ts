import { expect, test, type Page } from "@playwright/test";
import { focusRect, settle, waitFor } from "../helpers.js";
import { villainDebugRect } from "../overlay-helpers.js";
import { installWave6Helpers, trackErrors } from "../wave6-helpers-a.js";
import { findVisibleText, gameFacts, type Rect } from "../wave6-helpers-b.js";
import { keepLayoutIn } from "./layout-helpers.js";

/**
 * A decision in the collapsed villain phase on a phone is answered where it stands: the choices are tiles that can be
 * tapped without Expand, and a swipe that lifts on one presses nothing. Each layout's own spec calls this with its id.
 */

const SIZES = [
  { width: 375, height: 667 },
  { width: 412, height: 720 },
];

export const tileRects = (page: Page): Promise<[string, Rect][]> =>
  page.evaluate(() =>
    (
      (
        window as unknown as { __mcChoiceDebug?: { allRects(): [string, Rect | null][] } }
      ).__mcChoiceDebug?.allRects() ?? []
    ).filter((entry): entry is [string, Rect] => entry[1] !== null),
  );

export const picked = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    (
      window as unknown as { __mcGame: { scene: { getScene(k: string): { debugState(): { selected: string[] } } } } }
    ).__mcGame.scene
      .getScene("ChoiceOverlay")
      .debugState()
      .selected.slice(),
  );

export const openChoice = (page: Page): Promise<string | null> =>
  page.evaluate(
    () =>
      (
        window as unknown as { __mcBoardDebug?: { pendingChoice(): { choiceId: string } | null } }
      ).__mcBoardDebug?.pendingChoice()?.choiceId ?? null,
  );

export const tap = async (page: Page, rect: Rect): Promise<void> => {
  await settle(page);
  await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await settle(page);
};

/** The offered cards' instance ids. */
const offered = (page: Page) =>
  gameFacts<string[]>(page, "(s) => (s.game.pendingChoice?.options ?? []).map((o) => o.ref.instanceId)");

/**
 * Where the two choices are drawn: the docked sheet's tiles, or the cards themselves where the layout asks on the table.
 */
async function choicesShown(page: Page): Promise<{ readonly tiles: Rect[]; readonly onTable: boolean } | null> {
  const tiles = (await tileRects(page)).filter(([key]) => key.startsWith("option:")).map(([, rect]) => rect);
  if (tiles.length === 2) return { tiles, onTable: false };
  const cards = await Promise.all((await offered(page)).map((id) => focusRect(page, `card:${id}`)));
  const found = cards.filter((rect): rect is Rect => !!rect);
  return found.length === 2 ? { tiles: found, onTable: true } : null;
}

/** A swipe that starts above `target` and lifts on it. */
export async function swipeOnto(page: Page, target: Rect): Promise<void> {
  await settle(page);
  const to = { x: target.x + target.width / 2, y: target.y + target.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  const at = (i: number) => ({ x: to.x, y: to.y - 160 + i * 16, id: 1 });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at(0)] });
  for (let i = 1; i <= 10; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at(i)] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await settle(page);
}

/** Reaches `fixture`'s decision, past the phase's Start, its boost card and its notice. */
export async function reach(page: Page, fixture: string): Promise<void> {
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, villainAutoAdvance: "off", flipEncounterCards: false, holdEncounterCards: false }),
    ),
  );
  await installWave6Helpers(page);
  await page.goto(`/?screen=board&fixture=${fixture}`);
  await tap(page, await waitFor(() => villainDebugRect(page, "startRect"), "START VILLAIN PHASE", 30_000));
  await waitFor(
    async () => {
      if (await villainDebugRect(page, "decisionDockRect")) return true;
      const answer = await villainDebugRect(page, "answerRect");
      // The boost card's spotlight is over the phase until it is tapped.
      await tap(page, answer ?? { x: 180, y: 150, width: 2, height: 2 });
      return null;
    },
    "the docked decision",
    60_000,
  );
}

/** Where a size asks: on the docked compact sheet's tiles, or on the cards themselves, over the table. */
export type Route = "docked" | "table";

export function collapsedChoiceSpec(layout: string, routes: Readonly<Record<number, Route>>): void {
  for (const size of SIZES) {
    test.describe(`collapsed decision at ${size.width}x${size.height}`, () => {
      test.use({ viewport: size });

      test("is answered without expanding, and a swipe onto a tile picks nothing", async ({ page }) => {
        test.setTimeout(150_000);
        const errors = trackErrors(page);
        await keepLayoutIn(page, layout);
        await reach(page, "nowhere-is-safe");
        const { tiles: options, onTable } = await waitFor(() => choicesShown(page), "the two choices", 15_000);
        expect(onTable ? "table" : "docked", "the route expected at this size").toBe(routes[size.width]);
        // The line that asks says what Confirm says, and the card's own part about it is on screen.
        await waitFor(
          async () => (await findVisibleText(page, "Pick 1 card to discard"))[0] ?? null,
          "the line saying what is being picked",
          15_000,
        );
        if (!onTable) expect((await findVisibleText(page, "discard an upgrade or support")).length).toBeGreaterThan(0);
        for (const rect of options) expect(rect.height).toBeGreaterThanOrEqual(44);
        if (!onTable) {
          const dock = (await villainDebugRect(page, "decisionDockRect"))!;
          const confirm = (await tileRects(page)).find(([key]) => key === "confirm")![1];
          for (const rect of [...options, confirm]) {
            expect(rect.y).toBeGreaterThanOrEqual(dock.y);
            expect(rect.y + rect.height).toBeLessThanOrEqual(dock.y + dock.height);
          }
          for (const rect of options) expect(rect.y + rect.height).toBeLessThanOrEqual(confirm.y);
          expect(confirm.height).toBeGreaterThanOrEqual(44);
        }

        await swipeOnto(page, options[0]!);
        const before = await openChoice(page);
        expect(before, "the swipe answered nothing").not.toBeNull();
        expect(await picked(page)).toEqual([]);

        await tap(page, options[0]!);
        if (onTable) {
          // The table's own question: the card is marked, and Confirm names what it will do.
          const words = await waitFor(
            async () => (await findVisibleText(page, "DISCARD "))[0] ?? null,
            "Confirm naming the discard",
            15_000,
          );
          await tap(page, { x: words.x, y: words.y, width: words.w, height: words.h });
        } else {
          expect(await picked(page)).toHaveLength(1);
          await tap(page, (await tileRects(page)).find(([key]) => key === "confirm")![1]);
        }
        await waitFor(async () => ((await openChoice(page)) !== before ? true : null), "the decision answered", 15_000);
        expect(errors).toEqual([]);
      });
    });
  }
}
