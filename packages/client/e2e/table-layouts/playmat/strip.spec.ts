/** The strip of a scenario's own cards (the Mission area here), its fan, and the warnings strip over the table. */
import { expect, test, type Page } from "@playwright/test";
import { settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { gameFacts, type Rect } from "../../wave6-helpers-b.js";
import { centre, focusedKey, keepLayout, laidOut, walkTo } from "./helpers.js";

interface Board {
  __mcBoardDebug: {
    focusRect(key: string): Rect | null;
    selectionKind(): string;
    paymentView(): { headline: string } | null;
    lossWarning(): number;
  };
  __mcFocusState: Record<string, () => { focus: string | null }>;
  __mcFocusRoutes: Record<string, () => { key: string; rect: Rect }[]>;
}

const FAN = "SchemeFanOverlay";
/** The scenes running now. A dev jump skips the title, so the helpers' own list is never set up. */
const activeScenes = (page: Page) =>
  page.evaluate(() => {
    const game = (window as unknown as { __mcGame?: { scene: { getScenes(on: boolean): { sys: any }[] } } }).__mcGame;
    return game?.scene.getScenes(true).map((each) => each.sys.settings.key as string) ?? [];
  });
const HEADING = "strip:area:1";

const boardRect = (page: Page, key: string) =>
  page.evaluate((k) => (window as unknown as Board).__mcBoardDebug.focusRect(k), key);
const headline = (page: Page) =>
  page.evaluate(() => (window as unknown as Board).__mcBoardDebug.paymentView()?.headline ?? "");
const picking = (page: Page) => page.evaluate(() => (window as unknown as Board).__mcBoardDebug.selectionKind());
const fanStops = (page: Page) =>
  page.evaluate((scene) => (window as unknown as Board).__mcFocusRoutes?.[scene]?.() ?? [], FAN);
const fanOpen = async (page: Page) => (await activeScenes(page)).includes(FAN);
const hostOfTracer = (page: Page, id: string) =>
  gameFacts<string | null>(page, `(s) => s.game.instances["${id}"].attachedTo ?? null`);

/**
 * The Mission dev game with one more minion engaged, so a Spider-Tracer has two places to go: that one on the table,
 * and the mission's own minion on the strip. The ids are the Tracer, a card to pay
 * for it with, and the mission's minion.
 */
async function missionGame(page: Page): Promise<{ tracer: string; resource: string; away: string }> {
  await keepLayout(page);
  await page.goto("/?screen=board&fixture=mission");
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the dev table", 30_000);
  const ids = await page.evaluate(async () => {
    /* oxlint-disable typescript/no-explicit-any */
    const session = (await import("/src/session.ts" as string)) as any;
    const { DevStateHost } = (await import("/src/engine/dev-state-host.ts" as string)) as any;
    const { POOL_DEPS } = (await import("/src/content/pool.ts" as string)) as any;
    const { store } = session.appSession();
    for (let i = 0; i < 8 && store.state.legal?.actions.kind === "choice"; i++) {
      const { choice } = store.state.legal.actions;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o: any) => o.optionId));
    }
    const config = store.state.config;
    const game = store.state.game;
    const seat = game.players[0];
    const [key, pile] = Object.entries(game.encounterDecks)[0] as [string, any];
    const of = (id: string) => game.cardPool[game.instances[id].cardId];
    const minion = pile.deck.find((id: string) => of(id).type === "minion");
    const staged = {
      ...game,
      players: game.players.map((p: any) => ({ ...p, playArea: [...p.playArea, minion] })),
      encounterDecks: { ...game.encounterDecks, [key]: { ...pile, deck: pile.deck.filter((i: any) => i !== minion) } },
      instances: {
        ...game.instances,
        [minion]: { ...game.instances[minion], faceup: true, engagedWith: seat.playerId },
      },
    };
    session.useDevHost(new DevStateHost(staged, POOL_DEPS));
    const next = session.appSession().store;
    await next.start(config);
    const scenes = (window as any).__mcGame.scene;
    for (const each of scenes.getScenes(true)) scenes.stop(each.sys.settings.key);
    scenes.start("Board");
    const away = Object.values(staged.scenarioPlayAreas as Record<string, { cards: string[] }>)
      .flatMap((area) => area.cards)
      .find((id) => of(id).type === "minion")!;
    const held = (name: string) => seat.hand.find((id: string) => of(id).name === name) as string;
    return { tracer: held("Spider-Tracer"), resource: held("The Power of Justice"), away };
  });
  await laidOut(page);
  await waitFor(() => boardRect(page, `card:${ids.tracer}`), "the Tracer in hand", 30_000);
  await settle(page);
  return ids;
}

async function click(page: Page, rect: Rect): Promise<void> {
  const { x, y } = centre(rect);
  await page.mouse.click(x, y);
}

/** The stops of the fan once it is up: the area's scheme is its first card and its minion the second. */
async function openFan(page: Page): Promise<{ key: string; rect: Rect }[]> {
  return waitFor(async () => {
    const stops = await fanStops(page);
    return stops.some((s) => s.key === "card:1") ? stops : null;
  }, "the area's fan");
}

test("a card in the area's fan is picked as a target by mouse", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  const { tracer } = await missionGame(page);
  await click(page, (await boardRect(page, `card:${tracer}`))!);
  expect(await picking(page)).toBe("targeting");
  await click(page, (await boardRect(page, HEADING))!);
  const stops = await openFan(page);
  await settle(page);
  await click(page, stops.find((s) => s.key === "card:1")!.rect);
  await waitFor(async () => ((await fanOpen(page)) ? null : true), "the fan shuts");
  await waitFor(async () => ((await picking(page)) === "paying" ? true : null), "the card is the target");
  expect(await headline(page)).toContain("Sugar Man");
  expect(errors).toEqual([]);
});

test("keys alone open and shut the area's fan, and pick the mission's minion", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  const { tracer, away } = await missionGame(page);
  const press = async (key: string) => {
    await page.keyboard.press(key);
    await settle(page);
  };
  const arrow = (way: string) => press(`Arrow${way[0]!.toUpperCase()}${way.slice(1)}`);
  await walkTo(page, HEADING, arrow);
  await press("Space");
  await openFan(page);
  const ring = () => page.evaluate((s) => (window as unknown as Board).__mcFocusState?.[s]?.().focus ?? null, FAN);
  // The first press shows the ring on Close, at the top right; the cards are to its left.
  for (const way of ["ArrowLeft", "ArrowLeft"]) if ((await ring()) !== "card:1") await press(way);
  expect(await ring(), "the arrows reach the second card").toBe("card:1");
  await press("Escape");
  await waitFor(async () => ((await fanOpen(page)) ? null : true), "Escape shuts the fan");
  expect(await focusedKey(page), "the ring is back on the heading").toBe(HEADING);

  // While a target is picked only targets are stops: the mission's minion is one where it lies on the strip.
  await walkTo(page, `card:${tracer}`, arrow);
  await press("Space");
  expect(await picking(page)).toBe("targeting");
  for (let i = 0; i < 6 && (await focusedKey(page)) !== `card:${away}`; i++) await press("Tab");
  expect(await focusedKey(page)).toBe(`card:${away}`);
  await press("Space");
  await waitFor(async () => ((await picking(page)) === "paying" ? true : null), "the card is the target");
  expect(errors).toEqual([]);
});

test.describe("by touch", () => {
  test.use({ hasTouch: true });

  /** A finger down at `from`, moved to `to` and lifted there: the real touch events a phone's swipe sends. */
  async function swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
    const cdp = await page.context().newCDPSession(page);
    const at = (i: number) => ({ x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
    for (let i = 1; i <= 10; i++)
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...at(i), id: 1 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
    await page.waitForTimeout(500);
  }
  const tap = async (page: Page, rect: Rect) => {
    const { x, y } = centre(rect);
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(500);
  };

  test("a swipe that lifts on the strip or a card in its fan presses nothing", async ({ page }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    const { tracer, away } = await missionGame(page);
    await tap(page, (await boardRect(page, `card:${tracer}`))!);
    expect(await picking(page)).toBe("targeting");

    const heading = (await boardRect(page, HEADING))!;
    const onTable = (await boardRect(page, `card:${away}`))!;
    for (const target of [heading, onTable]) {
      const to = centre(target);
      await swipe(page, { x: to.x + 220, y: to.y }, to);
      expect(await fanOpen(page), "the swipe opened no fan").toBe(false);
      expect(await picking(page), "the swipe picked nothing").toBe("targeting");
    }

    await tap(page, heading);
    const stops = await openFan(page);
    await settle(page);
    const card = centre(stops.find((s) => s.key === "card:1")!.rect);
    await swipe(page, { x: card.x - 260, y: card.y }, card);
    expect(await fanOpen(page), "the fan stays open").toBe(true);
    expect(await picking(page), "the swipe picked nothing in the fan").toBe("targeting");
    // And a tap on the same card does pick it, so the swipes above had something to press.
    await tap(page, stops.find((s) => s.key === "card:1")!.rect);
    await waitFor(async () => ((await picking(page)) === "paying" ? true : null), "the tap picks the card");
    expect(errors).toEqual([]);
  });
});

/**
 * The warnings strip on screen: the zone that takes its presses, found under its own headline (a hero's speech bubble
 * stands at the same depth, so the zone alone does not say which it is). Null with no strip.
 */
const warning = (page: Page) =>
  page.evaluate(() => {
    const scene = (window as unknown as { __mcGame: any }).__mcGame.scene.getScene("Board");
    const all = scene.children.list as any[];
    const headline = all.find((o) => o.type === "Text" && /The Collection/.test(o.text) && o.depth === 1002);
    if (!headline) return null;
    const zone = all.find(
      (o) => o.type === "Zone" && o.depth === 1001 && o.getBounds().contains(headline.x + 1, headline.y + 1),
    );
    return zone ? (JSON.parse(JSON.stringify(zone.getBounds())) as Rect) : null;
  });

for (const size of [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
]) {
  test(`the warnings strip stays under the title bar and goes away by itself at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    const errors = trackPageErrors(page);
    await keepLayout(page);
    await page.goto("/?screen=board&fixture=museum");
    await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the dev table", 30_000);
    await page.evaluate(async () => {
      const { appSession } = (await import("/src/session.ts" as string)) as { appSession: () => { store: any } };
      const { store } = appSession();
      for (let i = 0; i < 8 && store.state.legal?.actions.kind === "choice"; i++) {
        const { choice } = store.state.legal.actions;
        await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o: any) => o.optionId));
      }
    });
    await laidOut(page);
    await settle(page);
    const bar = (await zoneRect(page, "chrome"))!;
    expect(await warning(page)).toBeNull();
    expect(await page.evaluate(() => (window as unknown as Board).__mcBoardDebug.lossWarning())).toBeGreaterThan(0);
    const strip = await waitFor(() => warning(page), "the warnings strip");
    expect(strip.y, "below the title bar").toBeGreaterThanOrEqual(bar.y + bar.height);
    expect(strip.x, "on screen").toBeGreaterThanOrEqual(0);
    expect(strip.x + strip.width, "on screen").toBeLessThanOrEqual(size.width);
    await waitFor(async () => ((await warning(page)) ? null : true), "the strip goes", 30_000);
    expect(errors).toEqual([]);
  });
}
