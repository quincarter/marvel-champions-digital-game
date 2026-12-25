import { expect, test, type Page } from "@playwright/test";
import { pressAt, settle, trackPageErrors, waitFor } from "./helpers.js";
import { openApp, type Rect } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1687: a decision sheet docked beside the cards is a scene above them, so the hover popover of a card next to
 * it was drawn under the sheet and lost part of its text. The popover opens beside the sheet instead.
 */
test.skip(({ isMobile }) => isMobile, "the hover popover is for a mouse on a desktop");
test.use({ viewport: { width: 1600, height: 900 } });

const ZOLA = "screen=setup-deal&scenario=zola&deck=spider-woman-aggression-justice&seed=11";

const clearOf = (a: Rect, b: Rect): boolean =>
  a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

const onScreen = (rect: Rect): boolean =>
  rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= 1600 && rect.y + rect.height <= 900;

const debug = <T>(page: Page, name: "dock" | "hoverRect" | "hoverRects"): Promise<T | null> =>
  page.evaluate(
    (read) =>
      ((window as unknown as { __mcSetupDealDebug?: Record<string, () => unknown> }).__mcSetupDealDebug?.[read]?.() ??
        null) as never,
    name,
  );

const peekDebug = (page: Page, name: "peekRect" | "moveRect" | "bannerRect"): Promise<Rect | null> =>
  page.evaluate(
    (read) =>
      ((window as unknown as { __mcChoicePeekDebug?: Record<string, () => unknown> }).__mcChoicePeekDebug?.[read]?.() ??
        null) as never,
    name,
  );

const restOn = async (page: Page, rect: Rect): Promise<void> => {
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.move(x + 4, y + 4, { steps: 4 });
};

test("setting up Zola: Hydra Prison's popover opens clear of the ally search docked under it", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openApp(page, ZOLA, {
    landing: "SetupDeal",
  });
  const dock = await waitFor(() => debug<Rect>(page, "dock"), "the docked ally search", 60_000);
  await settle(page);

  const cards = (await debug<[string, Rect][]>(page, "hoverRects"))!;
  expect(cards, "only the revealed setup card is beside the sheet").toHaveLength(1);
  await restOn(page, cards[0]![1]);
  const popover = await waitFor(() => debug<Rect>(page, "hoverRect"), "Hydra Prison's popover");
  if (SHOT) await page.screenshot({ path: `${SHOT}/setup-hover.png` });
  expect(clearOf(popover, dock), `popover ${JSON.stringify(popover)} under sheet ${JSON.stringify(dock)}`).toBe(true);
  expect(onScreen(popover)).toBe(true);
  expect(popover.width, "still a larger copy to read").toBeGreaterThan(400);

  // Straight onto the sheet, whose scene takes the move: the card's popover goes with the pointer.
  await page.mouse.move(dock.x + dock.width / 2, dock.y + 30);
  await waitFor(async () => ((await debug(page, "hoverRect")) === null ? true : null), "the popover closes");
  expect(errors).toEqual([]);
});

test.describe("a window too short to dock the decision", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test("peeking at the setup, Hydra Prison's popover opens clear of the banner", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await openApp(page, ZOLA, { landing: "SetupDeal" });
    const peek = await waitFor(() => peekDebug(page, "peekRect"), "PEEK AT TABLE", 60_000);
    expect(await debug<Rect>(page, "dock")).toBeNull();
    await settle(page);
    await pressAt(page, peek.x + peek.width / 2, peek.y + peek.height / 2);
    const move = await waitFor(() => peekDebug(page, "moveRect"), "the banner");
    const foot = (await peekDebug(page, "bannerRect"))!;
    await settle(page);
    await pressAt(page, move.x + move.width / 2, move.y + move.height / 2);
    const banner = await waitFor(async () => {
      const now = await peekDebug(page, "bannerRect");
      return now && now.y !== foot.y ? now : null;
    }, "the banner at the top");
    await settle(page);

    const cards = (await debug<[string, Rect][]>(page, "hoverRects"))!;
    await restOn(page, cards[0]![1]);
    const popover = await waitFor(() => debug<Rect>(page, "hoverRect"), "Hydra Prison's popover");
    expect(clearOf(popover, banner), `popover ${JSON.stringify(popover)}, banner ${JSON.stringify(banner)}`).toBe(true);
    expect(errors).toEqual([]);
  });
});

// `other=1`: a replay from another release, whose notice strip the transport draws on top of its bar.
test("watching a replay, a hand card's popover opens clear of the replay bar and its notice", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openApp(page, "screen=replay&commands=12&other=1", { landing: "Board" });
  const table = await waitFor(
    () =>
      page.evaluate(async () => {
        const w = window as unknown as {
          __mcBoardDebug?: { hitRect(id: string): Rect | null };
          __mcGame: { scene: { getScene(key: string): { replayBarRect?: () => Rect | null } } };
        };
        const { appSession } = (await import("/src/session.ts")) as unknown as {
          appSession: () => { store: { state: { game?: { players: { hand: string[] }[] } } } };
        };
        const bar = w.__mcGame.scene.getScene("Board").replayBarRect?.() ?? null;
        const card = (appSession().store.state.game?.players[0]?.hand ?? [])
          .map((id) => w.__mcBoardDebug?.hitRect(id) ?? null)
          .find((rect) => rect !== null);
        return bar && card ? { bar, card } : null;
      }),
    "a hand card and the replay bar",
    60_000,
  );
  await settle(page);
  // Near the card's top: a hand card's foot can be under the bar.
  await restOn(page, { ...table.card, height: 60 });
  const popover = await waitFor(
    () =>
      page.evaluate(() =>
        (window as unknown as { __mcBoardDebug: { hoverRect(): Rect | null } }).__mcBoardDebug.hoverRect(),
      ),
    "the hand card's popover",
  );
  // The strip is 22 px, just above the bar.
  expect(popover.y + popover.height).toBeLessThanOrEqual(table.bar.y - 22);
  expect(errors).toEqual([]);
});
