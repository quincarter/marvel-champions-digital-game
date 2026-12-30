/** The strip of a scenario's own cards (the Mission area here), its fan, and the warnings strip over the table. */
import { expect, test, type Page } from "@playwright/test";
import { rectsOverlap, settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { centre, focusedKey, keepLayout, laidOut, newGame, walkTo } from "./helpers.js";

interface Board {
  __mcBoardDebug: {
    focusRect(key: string): Rect | null;
    hitRect(id: string): Rect | null;
    allPileRects(): [string, Rect][];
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
/** Inspired ("Attach to an ally"), and the ally at the mission. A minion there takes no upgrade (MC45 p. 5). */
const INSPIRED = "01074";
const ALLY_THERE = "45012";

const boardRect = (page: Page, key: string) =>
  page.evaluate((k) => (window as unknown as Board).__mcBoardDebug.focusRect(k), key);
const hitRect = (page: Page, id: string) =>
  page.evaluate((k) => (window as unknown as Board).__mcBoardDebug.hitRect(k), id);
const scenarioDeckRect = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as Board).__mcBoardDebug.allPileRects().find(([key]) => key.startsWith("scenarioDeck"))?.[1] ??
      null,
  );
const headline = (page: Page) =>
  page.evaluate(() => (window as unknown as Board).__mcBoardDebug.paymentView()?.headline ?? "");
const picking = (page: Page) => page.evaluate(() => (window as unknown as Board).__mcBoardDebug.selectionKind());
const fanStops = (page: Page) =>
  page.evaluate((scene) => (window as unknown as Board).__mcFocusRoutes?.[scene]?.() ?? [], FAN);
const fanOpen = async (page: Page) => (await activeScenes(page)).includes(FAN);

interface Mission {
  /** Inspired in hand, a hand card to pay for it with, the ally at the mission and its name. */
  upgrade: string;
  resource: string;
  there: string;
  name: string;
}

/**
 * The Mission dev game with an ally at the mission and another in the player's own area, so Inspired has two places to
 * go: that one on the table, and the mission's on the strip.
 */
async function missionGame(page: Page): Promise<Mission> {
  await keepLayout(page);
  await page.goto(`/?screen=board&fixture=mission&hand=${INSPIRED}&atmission=${ALLY_THERE}`);
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the dev table", 30_000);
  const ids = await page.evaluate(
    async ([inspired, allyThere]) => {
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
      const of = (id: string) => game.cardPool[game.instances[id].cardId];
      const here = seat.deck.find((id: string) => of(id).type === "ally") as string;
      const staged = {
        ...game,
        players: game.players.map((p: any) => ({
          ...p,
          deck: p.deck.filter((id: string) => id !== here),
          playArea: [...p.playArea, here],
        })),
        instances: {
          ...game.instances,
          [here]: { ...game.instances[here], faceup: true, controllerId: seat.playerId },
        },
      };
      session.useDevHost(new DevStateHost(staged, POOL_DEPS));
      const next = session.appSession().store;
      await next.start(config);
      const scenes = (window as any).__mcGame.scene;
      for (const each of scenes.getScenes(true)) scenes.stop(each.sys.settings.key);
      scenes.start("Board");
      const there = Object.values(staged.scenarioPlayAreas as Record<string, { cards: string[] }>)
        .flatMap((area) => area.cards)
        .find((id) => of(id).id === allyThere)!;
      const upgrade = seat.hand.find((id: string) => of(id).id === inspired) as string;
      const resource = seat.hand.find((id: string) => id !== upgrade && of(id).type !== "resource") as string;
      return { upgrade, resource, there, name: of(there).name as string };
    },
    [INSPIRED, ALLY_THERE] as const,
  );
  await laidOut(page);
  await waitFor(() => boardRect(page, `card:${ids.upgrade}`), "Inspired in hand", 30_000);
  await settle(page);
  return ids;
}

/** The stop of the fan's card with this name under it: its caption lies in the card's own column. */
async function fanStopNamed(page: Page, name: string): Promise<{ key: string; rect: Rect }> {
  const stops = await openFan(page);
  await settle(page);
  const x = await page.evaluate(
    ([scene, words]) => {
      const texts: any[] = [];
      const visit = (list: any[]) => {
        for (const each of list) {
          if (each.type === "Text") texts.push(each);
          if (each.list) visit(each.list);
        }
      };
      visit((window as unknown as { __mcGame: any }).__mcGame.scene.getScene(scene).children.list);
      const found = texts.find((each) => each.text.toLowerCase() === words!.toLowerCase());
      return found ? (found.getBounds().x as number) + 1 : null;
    },
    [FAN, name] as const,
  );
  expect(x, `${name} is in the fan`).not.toBeNull();
  const stop = stops.find((s) => s.key.startsWith("card:") && x! >= s.rect.x && x! < s.rect.x + s.rect.width);
  expect(stop, `${name} is a stop of the fan`).toBeTruthy();
  return stop!;
}

async function click(page: Page, rect: Rect): Promise<void> {
  const { x, y } = centre(rect);
  await page.mouse.click(x, y);
}

/** The stops of the fan once it is up. */
async function openFan(page: Page): Promise<{ key: string; rect: Rect }[]> {
  return waitFor(async () => {
    const stops = await fanStops(page);
    return stops.some((s) => s.key === "card:1") ? stops : null;
  }, "the area's fan");
}

async function payAndAttach(page: Page, { upgrade, resource, there }: Mission): Promise<void> {
  await settle(page);
  await click(page, (await waitFor(() => boardRect(page, `card:${resource}`), "the card to spend"))!);
  await settle(page);
  await click(page, (await waitFor(() => boardRect(page, "bar:0"), "the pay button"))!);
  const host = () => gameFacts<string | null>(page, `(s) => s.game.instances["${upgrade}"].attachedTo ?? null`);
  expect(await waitFor(host, "Inspired is attached")).toBe(there);
}

test("an ally in the area's fan is picked as a target by mouse, and gets the upgrade", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  const mission = await missionGame(page);
  await click(page, (await boardRect(page, `card:${mission.upgrade}`))!);
  expect(await picking(page)).toBe("targeting");
  await click(page, (await boardRect(page, HEADING))!);
  await click(page, (await fanStopNamed(page, mission.name)).rect);
  await waitFor(async () => ((await fanOpen(page)) ? null : true), "the fan shuts");
  await waitFor(async () => ((await picking(page)) === "paying" ? true : null), "the card is the target");
  expect(await headline(page)).toContain(mission.name);
  await payAndAttach(page, mission);
  expect(errors).toEqual([]);
});

test("keys alone open and shut the area's fan, and pick the ally at the mission", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  const { upgrade, there, name } = await missionGame(page);
  const press = async (key: string) => {
    await page.keyboard.press(key);
    await settle(page);
  };
  const arrow = (way: string) => press(`Arrow${way[0]!.toUpperCase()}${way.slice(1)}`);
  await walkTo(page, HEADING, arrow);
  await press("Space");
  const second = (await fanStopNamed(page, name)).key;
  const ring = () => page.evaluate((s) => (window as unknown as Board).__mcFocusState?.[s]?.().focus ?? null, FAN);
  // The first press shows the ring on Close, at the top right; the cards are to its left.
  for (let i = 0; i < 6 && (await ring()) !== second; i++) await press("ArrowLeft");
  expect(await ring(), "the arrows reach the ally").toBe(second);
  await press("Escape");
  await waitFor(async () => ((await fanOpen(page)) ? null : true), "Escape shuts the fan");
  expect(await focusedKey(page), "the ring is back on the heading").toBe(HEADING);

  // While a target is picked only targets are stops: the mission's ally is one where it lies on the strip.
  await walkTo(page, `card:${upgrade}`, arrow);
  await press("Space");
  expect(await picking(page)).toBe("targeting");
  for (let i = 0; i < 6 && (await focusedKey(page)) !== `card:${there}`; i++) await press("Tab");
  expect(await focusedKey(page)).toBe(`card:${there}`);
  await press("Space");
  await waitFor(async () => ((await picking(page)) === "paying" ? true : null), "the card is the target");
  expect(await headline(page)).toContain(name);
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
    const { upgrade, there, name } = await missionGame(page);
    await tap(page, (await boardRect(page, `card:${upgrade}`))!);
    expect(await picking(page)).toBe("targeting");

    const heading = (await boardRect(page, HEADING))!;
    const onTable = (await boardRect(page, `card:${there}`))!;
    for (const target of [heading, onTable]) {
      const to = centre(target);
      await swipe(page, { x: to.x + 220, y: to.y }, to);
      expect(await fanOpen(page), "the swipe opened no fan").toBe(false);
      expect(await picking(page), "the swipe picked nothing").toBe("targeting");
    }

    await tap(page, heading);
    const stop = await fanStopNamed(page, name);
    const card = centre(stop.rect);
    await swipe(page, { x: card.x - 260, y: card.y }, card);
    expect(await fanOpen(page), "the fan stays open").toBe(true);
    expect(await picking(page), "the swipe picked nothing in the fan").toBe("targeting");
    // And a tap on the same card does pick it, so the swipes above had something to press.
    await tap(page, stop.rect);
    await waitFor(async () => ((await picking(page)) === "paying" ? true : null), "the tap picks the card");
    expect(errors).toEqual([]);
  });
});

for (const size of [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
]) {
  test(`with Stack schemes on, a scenario deck lies clear of a lone main scheme at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await keepLayout(page);
    await page.addInitScript(() => {
      const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
      localStorage.setItem("mc-settings", JSON.stringify({ ...settings, schemeStack: true }));
    });
    await openApp(page, "unlock=all");
    await newGame(page, "crossbones");
    const scheme = await gameFacts<string>(page, "(s) => s.game.mainScheme.instanceId");
    const card = await waitFor(() => hitRect(page, scheme), "the main scheme");
    const pile = await waitFor(() => scenarioDeckRect(page), "the weapons deck");
    expect(rectsOverlap(card, pile), JSON.stringify({ card, pile })).toBe(false);
    const zone = (await zoneRect(page, "threat"))!;
    expect(pile.x + pile.width, "inside the schemes' part of the mat").toBeLessThanOrEqual(zone.x + zone.width + 1);
    expect(errors).toEqual([]);
  });
}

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

test("a scenario deck is a picture on a phone, clear of the main scheme", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 924 });
  const errors = trackPageErrors(page);
  await keepLayout(page);
  await page.goto("/?screen=board&unlock=all&scenario=modok&deck=core-spider-man-justice&seed=3");
  await laidOut(page);
  const pile = await waitFor(() => scenarioDeckRect(page), "the Cell deck", 30_000);
  // A chip is 26 tall.
  expect(pile.height).toBeGreaterThanOrEqual(48);
  expect(pile.width).toBeGreaterThanOrEqual(42);
  const scheme = await gameFacts<string>(page, "(s) => s.game.mainScheme.instanceId");
  const card = (await hitRect(page, scheme))!;
  expect(rectsOverlap(card, pile), JSON.stringify({ card, pile })).toBe(false);
  expect(errors).toEqual([]);
});
