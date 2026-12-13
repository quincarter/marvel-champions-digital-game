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
async function boardWithHandCard(
  page: Page,
  longPressCard: "inspect" | "peek",
  extra: Record<string, unknown> = {},
): Promise<{ id: string; rect: Rect }> {
  await installWave6Helpers(page);
  await page.addInitScript(
    (settings) => localStorage.setItem("mc-settings", JSON.stringify({ version: 1, ...settings })),
    { longPressCard, ...extra },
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

/** A finger held on `at` for `ms`, then `whileHeld` runs before it lifts (or the system cancels the touch). */
async function hold(
  page: Page,
  at: { x: number; y: number },
  ms: number,
  whileHeld: () => Promise<void>,
  end: "touchEnd" | "touchCancel" = "touchEnd",
) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...at, id: 1 }] });
  await page.waitForTimeout(ms);
  await whileHeld();
  await cdp.send("Input.dispatchTouchEvent", { type: end, touchPoints: [] });
  await cdp.detach();
}

/** The table card drawn highest on screen (not in the hand), as `{ id, rect }`. */
const upperTableCard = (page: Page): Promise<{ id: string; rect: Rect } | null> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: { state: { game?: { instances: Record<string, unknown>; players: { hand: string[] }[] } } };
      };
    };
    const game = appSession().store.state.game;
    const hand = new Set(game?.players[0]?.hand ?? []);
    const dbg = (window as unknown as { __mcBoardDebug?: { hitRect(id: string): Rect | null } }).__mcBoardDebug;
    let best: { id: string; rect: Rect } | null = null;
    for (const id of Object.keys(game?.instances ?? {})) {
      if (hand.has(id)) continue;
      const rect = dbg?.hitRect(id) ?? null;
      if (rect && rect.width > 30 && rect.y > 60 && (!best || rect.y < best.rect.y)) best = { id, rect };
    }
    return best;
  });

/** The table card drawn lowest on screen that is not in the hand: on the phone's Me tab, one in the play area. */
const lowestTableCard = (page: Page): Promise<{ id: string; rect: Rect } | null> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: { state: { game?: { instances: Record<string, unknown>; players: { hand: string[] }[] } } };
      };
    };
    const game = appSession().store.state.game;
    const hand = new Set(game?.players[0]?.hand ?? []);
    const dbg = (window as unknown as { __mcBoardDebug?: { hitRect(id: string): Rect | null } }).__mcBoardDebug;
    let best: { id: string; rect: Rect } | null = null;
    for (const id of Object.keys(game?.instances ?? {})) {
      if (hand.has(id)) continue;
      const rect = dbg?.hitRect(id) ?? null;
      if (rect && rect.width > 60 && (!best || rect.y + rect.height > best.rect.y + best.rect.height))
        best = { id, rect };
    }
    return best;
  });

/** The middle of each part of a top bar button (theme, language, music, report) that lies under `rect`. */
const chromeUnder = (page: Page, rect: Rect): Promise<{ key: string; x: number; y: number }[]> =>
  page.evaluate((r) => {
    const layer = document.querySelector("mc-chrome-layer");
    const out: { key: string; x: number; y: number }[] = [];
    for (const button of layer?.shadowRoot?.querySelectorAll("[data-stop]") ?? []) {
      const box = button.getBoundingClientRect();
      const left = Math.max(box.left, r.x);
      const right = Math.min(box.right, r.x + r.width);
      const top = Math.max(box.top, r.y);
      const bottom = Math.min(box.bottom, r.y + r.height);
      if (right - left > 4 && bottom - top > 4)
        out.push({ key: button.getAttribute("data-stop") ?? "", x: (left + right) / 2, y: (top + bottom) / 2 });
    }
    return out;
  }, rect);

/** Whether the top bar's buttons are what is on top at a point: the browser's own answer, which leaves out what is cut away. */
const chromeOnTopAt = (page: Page, at: { x: number; y: number }): Promise<boolean> =>
  page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.localName === "mc-chrome-layer", at);

/** The popover is wholly on screen and clear of the finger's pad around `at` (`fingerZone`: 28px each side, 36 up, 32 down). */
async function expectClearOfFinger(page: Page, at: { x: number; y: number }): Promise<Rect> {
  const peek = (await debug(page, "hoverRect")) as Rect;
  const view = page.viewportSize()!;
  expect(peek.x, "on screen, left").toBeGreaterThanOrEqual(0);
  expect(peek.y, "on screen, top").toBeGreaterThanOrEqual(0);
  expect(peek.x + peek.width, "on screen, right").toBeLessThanOrEqual(view.width + 0.5);
  expect(peek.y + peek.height, "on screen, bottom").toBeLessThanOrEqual(view.height + 0.5);
  const zone = { x: at.x - 28, y: at.y - 36, width: 56, height: 68 };
  const overlap =
    peek.x + 0.5 < zone.x + zone.width &&
    zone.x + 0.5 < peek.x + peek.width &&
    peek.y + 0.5 < zone.y + zone.height &&
    zone.y + 0.5 < peek.y + peek.height;
  expect(overlap, "never under the finger").toBe(false);
  return peek;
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
      const peek = await expectClearOfFinger(page, at);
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

  test("a table card peeks clear of the finger with the desktop hover off, and a cancelled touch puts it away", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "phone", "a long press with a finger is a touch screen's");
    test.setTimeout(150_000);
    const errors = trackErrors(page);
    await boardWithHandCard(page, "peek", { cardHoverScale: "off" });
    const card = await upperTableCard(page);
    expect(card, "a card on the table").not.toBeNull();
    const at = { x: card!.rect.x + card!.rect.width / 2, y: card!.rect.y + Math.min(30, card!.rect.height / 2) };
    await hold(
      page,
      at,
      900,
      async () => {
        await waitFor(async () => ((await debug(page, "hoverShown")) as string | null) ?? null, "the peek", 5_000);
        const peek = await expectClearOfFinger(page, at);
        expect(peek.height, "readable, whatever the hover setting").toBeGreaterThan(200);
        if (SHOT) await page.screenshot({ path: `${SHOT}/long-press-peek-table.png` });
      },
      "touchCancel",
    );
    await waitFor(async () => ((await debug(page, "hoverShown")) === null ? true : null), "the peek put away", 5_000);
    expect(await activeScenes(page)).not.toContain("InspectOverlay");
    // Chrome's own note that a touchcancel cannot be prevented (Phaser tries): the browser's, not the game's.
    expect(errors.filter((e) => !e.includes("touchcancel"))).toEqual([]);
  });

  test("#1487: the peeked card is drawn over the top bar's buttons, which are back once the finger lifts", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "phone", "a long press with a finger is a touch screen's");
    test.setTimeout(150_000);
    const errors = trackErrors(page);
    await installWave6Helpers(page);
    await page.addInitScript(() =>
      localStorage.setItem("mc-settings", JSON.stringify({ version: 1, longPressCard: "peek" })),
    );
    // As reported: a card in the play area, held, grows up over the buttons at the top of the screen.
    await page.goto("/?screen=board&fixture=crowded");
    await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the board", 90_000);
    await settle(page, { quietMs: 600, maxMs: 6000 });
    const card = await waitFor(() => lowestTableCard(page), "a card in the play area", 20_000);
    const at = { x: card.rect.x + card.rect.width / 2, y: card.rect.y + card.rect.height * 0.6 };

    let covered: { key: string; x: number; y: number }[] = [];
    await hold(page, at, 900, async () => {
      await waitFor(async () => ((await debug(page, "hoverShown")) as string | null) ?? null, "the peek", 5_000);
      const peek = await expectClearOfFinger(page, at);
      covered = await chromeUnder(page, peek);
      expect(covered.length, "the card reaches the top bar's buttons").toBeGreaterThan(0);
      for (const spot of covered) expect(await chromeOnTopAt(page, spot), `${spot.key} is under the card`).toBe(false);
      if (SHOT) await page.screenshot({ path: `${SHOT}/long-press-peek-top-bar.png` });
    });
    await waitFor(async () => ((await debug(page, "hoverShown")) === null ? true : null), "the peek put away", 5_000);
    for (const spot of covered) expect(await chromeOnTopAt(page, spot), `${spot.key} is back`).toBe(true);
    expect(errors).toEqual([]);
  });

  test("with Peek on, a quick tap peeks at nothing", async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "a long press with a finger is a touch screen's");
    test.setTimeout(150_000);
    const errors = trackErrors(page);
    const { rect } = await boardWithHandCard(page, "peek");
    await hold(page, { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, 80, async () => {
      expect(await debug(page, "hoverShown")).toBeNull();
    });
    await settle(page, { quietMs: 400, maxMs: 3000 });
    // What the tap itself does (on the phone's tabbed table, a hand card's tap opens its card) is unchanged.
    expect(await debug(page, "hoverShown"), "no peek after a tap").toBeNull();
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
