import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, waitFor } from "../helpers.js";
import { villainDebugRect } from "../overlay-helpers.js";
import { installWave6Helpers, trackErrors } from "../wave6-helpers-a.js";
import { findVisibleText, gameFacts, type Rect } from "../wave6-helpers-b.js";
import { keepLayoutIn } from "./layout-helpers.js";

/**
 * A pick of cards in the villain phase is made on the table's own cards: the phase steps off the table for it and comes
 * back with the answer, and a swipe that lifts on a card presses nothing. Each layout's own spec calls this with its id.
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

/** The cards of the open question, where a press on the table picks them. */
const offeredCards = async (page: Page): Promise<Rect[]> =>
  (await tileRects(page)).filter(([key]) => /^option:i\d/.test(key)).map(([, rect]) => rect);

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
export async function reach(
  page: Page,
  fixture: string,
  onTable: (page: Page) => Promise<Rect | null | undefined> = async (at) => (await offeredCards(at))[0],
): Promise<void> {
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
      const asked = (await villainDebugRect(page, "decisionDockRect")) ?? (await onTable(page));
      if (asked && (await openChoice(page))) return true;
      // Start and the notices, where the layout stops on them; else the spotlight over the phase is tapped away.
      const stop = (await villainDebugRect(page, "startRect")) ?? (await villainDebugRect(page, "answerRect"));
      // The title bar is inert, so a press with no spotlight up opens nothing.
      await tap(page, stop ?? { x: 100, y: 18, width: 2, height: 2 });
      return null;
    },
    "the decision",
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

const presentation = (page: Page): Promise<string | null> =>
  page.evaluate(
    () =>
      (
        window as unknown as {
          __mcGame: { scene: { getScene(key: string): { debugState(): { presentation: string } } } };
        }
      ).__mcGame.scene
        .getScene("VillainPhaseOverlay")
        .debugState().presentation,
  );

export function villainPickSpec(layout: string, sizes: readonly { width: number; height: number }[] = SIZES): void {
  for (const size of sizes) {
    test.describe(`a question about cards in the villain phase at ${size.width}x${size.height}`, () => {
      test.use({ viewport: size, hasTouch: true });

      test("is made on the cards, with the phase off the table until it is answered", async ({ page }, info) => {
        test.setTimeout(150_000);
        const errors = trackErrors(page);
        const touch = info.project.name === "phone";
        await keepLayoutIn(page, layout);
        await reach(page, "nowhere-is-safe");
        await settle(page);
        const cards = await waitFor(
          async () => ((await offeredCards(page)).length === 2 ? offeredCards(page) : null),
          "the two cards",
          15_000,
        );
        expect(await villainDebugRect(page, "decisionDockRect"), "nothing docked").toBeNull();
        expect(await presentation(page)).toBe("hidden");
        for (const rect of cards) expect(rect.height).toBeGreaterThanOrEqual(44);
        expect((await findVisibleText(page, "Pick 1 card to discard")).length, "what the pick does").toBeGreaterThan(0);
        const before = await openChoice(page);
        expect(before).not.toBeNull();
        const offered = await gameFacts<string[]>(
          page,
          "(s) => s.game.pendingChoice.options.map((option) => option.ref.instanceId)",
        );
        if (touch) {
          await swipeOnto(page, cards[0]!);
          expect(await openChoice(page), "the swipe answered nothing").toBe(before);
          expect(await picked(page)).toEqual([]);
        }
        const press = (rect: Rect) =>
          touch ? tap(page, rect) : page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
        // A question answers no press for its first moment.
        await page.waitForTimeout(600);
        await press((await offeredCards(page))[0]!);
        await settle(page);
        // Cards out over the table wait for the button; one lit where it lies is answered by the press.
        const confirm = (await tileRects(page)).find(([key]) => key === "confirm");
        if (confirm && (await openChoice(page)) === before) await press(confirm[1]);
        await waitFor(async () => ((await openChoice(page)) !== before ? true : null), "the decision answered", 15_000);
        const left = await gameFacts<string[]>(page, "(s) => s.game.players[0].playArea");
        expect(
          offered.filter((id) => !left.includes(id)),
          "one of them discarded",
        ).toHaveLength(1);
        await waitFor(async () => ((await presentation(page)) === "hidden" ? null : true), "the phase back", 15_000);
        expect(errors).toEqual([]);
      });

      test.describe("with motion on", () => {
        test.use({ reducedMotion: "no-preference" });
        test("the encounter deck it searched is seen shuffled afterwards", async ({ page }) => {
          test.setTimeout(150_000);
          const errors = trackErrors(page);
          await keepLayoutIn(page, layout);
          await reach(page, "villain-search");
          const shuffles = () =>
            page.evaluate(() =>
              (window as unknown as { __mcBoardDebug: { shuffles(): number } }).__mcBoardDebug.shuffles(),
            );
          // Each answers where it comes to lie, out of the deck.
          const first = await waitFor(
            async () => {
              const before = (await offeredCards(page))[0];
              await page.waitForTimeout(600);
              const now = (await offeredCards(page))[0];
              return now && before && now.x === before.x && now.y === before.y ? now : null;
            },
            "the cards at rest",
            15_000,
          );
          await tap(page, first);
          expect(await shuffles()).toBe(0);
          await tap(page, (await tileRects(page)).find(([key]) => key === "confirm")![1]);
          await waitFor(async () => ((await shuffles()) === 1 ? true : null), "the deck seen shuffled", 15_000);
          expect(errors).toEqual([]);
        });
      });

      test("is paid for on the table when it is a payment, with the phase off it", async ({ page }, info) => {
        test.setTimeout(150_000);
        const errors = trackErrors(page);
        await keepLayoutIn(page, layout);
        const payers = async (at: Page) => (await tileRects(at)).filter(([key]) => key.startsWith("option:hand:"));
        await reach(page, "villain-pay", async (at) => (await payers(at))[0]?.[1]);
        expect(await villainDebugRect(page, "decisionDockRect"), "nothing docked").toBeNull();
        expect(await presentation(page)).toBe("hidden");
        if (process.env.SHOT_DIR)
          await page.screenshot({ path: `${process.env.SHOT_DIR}/${layout}-villain-pay-${size.width}.png` });
        const press = (rect: Rect) =>
          info.project.name === "phone"
            ? tap(page, rect)
            : page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
        const asked = await openChoice(page);
        await page.waitForTimeout(600);
        await press((await payers(page))[0]![1]);
        await settle(page);
        expect(await picked(page), "the card is put towards it").toHaveLength(1);
        await press((await tileRects(page)).find(([key]) => key === "confirm")![1]);
        await waitFor(async () => ((await openChoice(page)) !== asked ? true : null), "paid", 15_000);
        await waitFor(async () => ((await presentation(page)) === "hidden" ? null : true), "the phase back", 15_000);
        expect(errors).toEqual([]);
      });
    });
  }
}
