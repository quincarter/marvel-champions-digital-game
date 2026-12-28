import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, waitFor } from "../helpers.js";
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
 * Where the two choices are drawn: the docked sheet's tiles, or the cards on the sheet over the table.
 */
async function choicesShown(page: Page): Promise<{ readonly tiles: Rect[]; readonly onTable: boolean } | null> {
  const tiles = (await tileRects(page)).filter(([key]) => key.startsWith("option:")).map(([, rect]) => rect);
  if (tiles.length === 2) return { tiles, onTable: false };
  const ids = await offered(page);
  const cards = await page.evaluate(() =>
    (
      window as unknown as { __mcPlaySheetDebug?: { cards(): { id: string; rect: Rect }[] } }
    ).__mcPlaySheetDebug?.cards(),
  );
  const found = (cards ?? []).filter((card) => ids.includes(card.id)).map((card) => card.rect);
  return found.length === 2 ? { tiles: found, onTable: true } : null;
}

/** A swipe that starts above `target` and lifts on it. */
export async function swipeOnto(page: Page, target: Rect, from = 160): Promise<void> {
  await settle(page);
  const to = { x: target.x + target.width / 2, y: target.y + target.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  const at = (i: number) => ({ x: to.x, y: to.y - from + (i * from) / 10, id: 1 });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at(0)] });
  for (let i = 1; i <= 10; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at(i)] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await settle(page);
}

/** Reaches `fixture`'s decision, past the phase's Start, its boost card and its notice. */
export async function reach(page: Page, fixture: string): Promise<void> {
  // Merged over what `keepLayoutIn` stored, so the layout under test is the one played.
  await page.addInitScript(() => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    const quiet = { version: 1, villainAutoAdvance: "off", flipEncounterCards: false, holdEncounterCards: false };
    localStorage.setItem("mc-settings", JSON.stringify({ ...quiet, ...settings }));
  });
  await installWave6Helpers(page);
  await page.goto(`/?screen=board&fixture=${fixture}`);
  const layout = await page.evaluate(
    () => (JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as { tableLayout?: string }).tableLayout,
  );
  expect(layout, "a layout was asked for").toBeTruthy();
  await waitFor(
    async () => {
      if ((await villainDebugRect(page, "decisionDockRect")) && (await openChoice(page))) return true;
      // Start and the notices, where the layout stops on them; else the spotlight over the phase is tapped away.
      const stop = (await villainDebugRect(page, "startRect")) ?? (await villainDebugRect(page, "answerRect"));
      // The title bar is inert, so a press with no spotlight up opens nothing.
      await tap(page, stop ?? { x: 100, y: 18, width: 2, height: 2 });
      return null;
    },
    "the docked decision",
    60_000,
  );
  expect(await activeScenes(page), "nothing opened over the decision").not.toContain("Inspect");
  // The loop's own press on the title bar is a press outside the sheet over the table, which steps it aside: CHOOSE
  // brings it back.
  await settle(page);
  await waitFor(
    async () => {
      const aside = await page.evaluate(() =>
        (window as unknown as { __mcPlaySheetDebug?: { peeking(): boolean } }).__mcPlaySheetDebug?.peeking(),
      );
      if (!aside) return true;
      // The top bar can say "chooses", so the button is the lowest match. A found word's x and y are its middle.
      const [choose] = (await findVisibleText(page, "CHOOSE")).sort((a, b) => b.y - a.y);
      if (choose) await tap(page, { x: choose.x, y: choose.y, width: 0, height: 0 });
      return null;
    },
    "the question back on the sheet",
    15_000,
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
            async () =>
              (await findVisibleText(page, "Discard ")).find((match) => match.text.startsWith("DISCARD ")) ?? null,
            "Confirm naming the discard",
            15_000,
          );
          await tap(page, { x: words.x, y: words.y, width: 0, height: 0 });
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
