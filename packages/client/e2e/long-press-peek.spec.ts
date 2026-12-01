import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import { declineMulligans, type Rect } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1117: Settings ▸ Long press on a card ▸ Peek while held. On a phone, holding a finger on a table card shows it
 * enlarged above the finger instead of opening Inspect, and lifting the finger puts it away without the lift tapping
 * the card. With the setting on Inspect (the default) the same hold still opens Inspect. Real touches over CDP, so the
 * game sees a finger and not a mouse.
 */

interface BoardHoverDebug {
  hitRect(id: string): Rect | null;
  hoverShown(): string | null;
  hoverRect(): Rect | null;
}

const debug = <K extends keyof BoardHoverDebug>(page: Page, name: K, arg?: string): Promise<unknown> =>
  page.evaluate(
    ([n, a]) => {
      const dbg = (window as unknown as { __mcBoardDebug?: Record<string, (x?: string) => unknown> }).__mcBoardDebug;
      return dbg?.[n!]?.(a) ?? null;
    },
    [name, arg] as const,
  );

/** The board from the `?screen=board` jump with the long press set to `longPressCard`, and a hand card on it. */
async function boardWithHandCard(page: Page, longPressCard: "inspect" | "peek"): Promise<{ id: string; rect: Rect }> {
  await installWave6Helpers(page);
  await page.addInitScript(
    (value) => localStorage.setItem("mc-settings", JSON.stringify({ version: 1, longPressCard: value })),
    longPressCard,
  );
  await page.goto("/?screen=board");
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the board", 90_000);
  await declineMulligans(page);
  await waitFor(async () => ((await activeScenes(page)).includes("ChoiceOverlay") ? null : true), "no sheet", 30_000);
  await settle(page, { quietMs: 600, maxMs: 6000 });
  const card = await waitFor(
    () =>
      page.evaluate(async () => {
        const { appSession } = (await import("/src/session.ts")) as unknown as {
          appSession: () => { store: { state: { game?: { players: { hand: string[] }[] } } } };
        };
        const hand = appSession().store.state.game?.players[0]?.hand ?? [];
        const dbg = (window as unknown as { __mcBoardDebug?: { hitRect(id: string): Rect | null } }).__mcBoardDebug;
        for (const id of hand) {
          const rect = dbg?.hitRect(id) ?? null;
          if (rect && rect.width > 20) return { id, rect };
        }
        return null;
      }),
    "a hand card on the table",
    20_000,
  );
  return card;
}

const handIds = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { game?: { players: { hand: string[] }[] } } } };
    };
    return [...(appSession().store.state.game?.players[0]?.hand ?? [])];
  });

/** A finger held on `at` for `ms`, then `whileHeld` runs before it lifts. */
async function hold(page: Page, at: { x: number; y: number }, ms: number, whileHeld: () => Promise<void>) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...at, id: 1 }] });
  await page.waitForTimeout(ms);
  await whileHeld();
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

test.describe("long press on a card", () => {
  test("Peek while held shows the card above the finger and the lift puts it away, with no tap", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "phone", "a long press with a finger is a touch screen's");
    test.setTimeout(150_000);
    const errors = trackErrors(page);
    const { id, rect } = await boardWithHandCard(page, "peek");
    const before = await handIds(page);
    const at = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };

    await hold(page, at, 900, async () => {
      const shown = await waitFor(
        async () => ((await debug(page, "hoverShown")) as string | null) ?? null,
        "the peeked card",
        5_000,
      );
      expect(shown).toContain(id);
      const peek = (await debug(page, "hoverRect")) as Rect;
      expect(peek.y + peek.height, "the card sits above the finger").toBeLessThan(at.y);
      expect(peek.height, "large enough to read").toBeGreaterThan(rect.height);
      expect(await activeScenes(page)).not.toContain("InspectOverlay");
      if (SHOT) await page.screenshot({ path: `${SHOT}/long-press-peek-held.png` });
    });

    await waitFor(async () => ((await debug(page, "hoverShown")) === null ? true : null), "the peek put away", 5_000);
    await settle(page, { quietMs: 400, maxMs: 3000 });
    const scenes = await activeScenes(page);
    expect(scenes, "the lift opened nothing").not.toContain("InspectOverlay");
    expect(scenes, "the lift answered nothing").not.toContain("ChoiceOverlay");
    expect(await handIds(page), "the lift played nothing").toEqual(before);
    expect(errors).toEqual([]);
  });

  test("Inspect, the default, still opens Inspect on a hold", async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "a long press with a finger is a touch screen's");
    test.setTimeout(150_000);
    const errors = trackErrors(page);
    const { rect } = await boardWithHandCard(page, "inspect");
    await hold(page, { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, 900, async () => undefined);
    await waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null), "Inspect", 10_000);
    expect(await debug(page, "hoverShown")).toBeNull();
    expect(errors).toEqual([]);
  });
});
