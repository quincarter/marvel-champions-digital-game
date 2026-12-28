/** Picking a target on a phone: on the table itself, each target's outcome on its card and Cancel at the thumb. */
import { expect, test, type Page } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { teamUpGone } from "../layout-helpers.js";
import { cardRect, centre, expectOnScreen, keepLayout, laidOut } from "./helpers.js";

const VILLAIN = "i1";
const MAIN_SCHEME = "i2";
const SIDE_SCHEME = "i66";
const MINION = "i69";

/** Every word drawn on the board now. */
const words = (page: Page) =>
  page.evaluate(() => {
    type Drawn = { type: string; text?: string; visible: boolean; list?: Drawn[] };
    const all = (list: Drawn[]): string[] =>
      list.flatMap((each) =>
        !each.visible ? [] : each.type === "Text" ? [each.text ?? ""] : each.list ? all(each.list) : [],
      );
    return all(window.__mcGame!.scene.getScene("Board").children.list as never).join("\n");
  });

const version = (page: Page) => gameFacts<number>(page, "(state) => state.version");

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`a target is picked on the table at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=play-area-full&cards=6&enemies=1", { landing: "Board" });
    await laidOut(page);
    await teamUpGone(page);
    await settle(page);
    const cdp = await page.context().newCDPSession(page);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: { x: number; y: number }) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] });
    const tap = async (rect: Rect) => {
      await send("touchStart", centre(rect));
      await page.waitForTimeout(40);
      await send("touchEnd");
      await settle(page);
    };
    const press = async (key: string) => tap((await focusRect(page, key))!);
    const ask = async (power: string) => {
      await press(power);
      await expect.poll(() => words(page)).toContain("Choose a target for Iron Man");
      expect(await words(page), "no list over the table").not.toMatch(/legal targets/i);
    };
    await press("basic:changeForm");
    await waitFor(() => focusRect(page, "basic:thwart"), "the hero's powers");

    // The table stays where it was, and what would happen is said before anything is pressed.
    const before = await cardRect(page, VILLAIN);
    await ask("basic:attack");
    expect(await cardRect(page, VILLAIN)).toEqual(before);
    expect(await words(page)).toMatch(/(^|\s)-3(\s|$)/);
    const cancel = (await focusRect(page, "cancel"))!;
    expectOnScreen(page, cancel, "Cancel");
    expect(cancel.y, "at the thumb").toBeGreaterThanOrEqual((await zoneRect(page, "hand"))!.y);
    const started = await version(page);

    // A finger that swipes from one target and lifts over another picks neither.
    const from = centre(before);
    const over = centre(await cardRect(page, MINION));
    await send("touchStart", from);
    for (let i = 1; i <= 8; i++)
      await send("touchMove", { x: from.x + ((over.x - from.x) * i) / 8, y: from.y + ((over.y - from.y) * i) / 8 });
    await send("touchEnd");
    await settle(page);
    expect(await version(page), "a swipe picked nothing").toBe(started);

    await press("cancel");
    await expect.poll(() => words(page)).not.toContain("Choose a target");

    // The main scheme is barred by a crisis icon: pressing it picks nothing and says so.
    await ask("basic:thwart");
    await tap(await cardRect(page, MAIN_SCHEME));
    expect(await words(page)).toContain("The Break-In! — ");
    expect(await version(page), "a barred card is not picked").toBe(started);

    await tap(await cardRect(page, SIDE_SCHEME));
    await expect.poll(() => version(page), "one tap picks").toBeGreaterThan(started);
    expect(errors).toEqual([]);
  });

/** Four drones, one engaged with each player, at the largest cards: a sideways phone has little room for them. */
async function askAmongDrones(
  page: Page,
  size: { width: number; height: number },
): Promise<(rect: Rect) => Promise<void>> {
  await page.setViewportSize(size);
  await keepLayout(page);
  await page.addInitScript(() => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, cardSize: "xlarge" }));
  });
  await openApp(page, "screen=board&fixture=drones&seats=4", { landing: "Board" });
  await laidOut(page);
  await settle(page);
  const tap = async (rect: Rect) => {
    const at = centre(rect);
    await page.touchscreen.tap(at.x, at.y);
    await settle(page);
  };
  await tap((await focusRect(page, "basic:attack"))!);
  await expect.poll(() => words(page)).toContain("Choose a target");
  return tap;
}

/** Each drone with the hero it is engaged with, in seat order. */
const dronesOf = (page: Page) =>
  gameFacts<{ id: string; hero: string }[]>(
    page,
    `(s) => s.game.players.flatMap((seat) => Object.entries(s.game.instances)
      .filter(([, card]) => card.engagedWith === seat.playerId)
      .map(([id]) => ({ id, hero: s.game.cardPool[seat.identity.cardId].name })))`,
  );

/** Plays on to Captain Marvel's turn and has Nick Fury ask, as he enters play, who takes his 4 damage. */
const askWithNickFury = (page: Page) =>
  page.evaluate(async () => {
    type Action = { kind: string; instanceId?: string };
    type Actions =
      | { kind: "turn"; legal: { action: Action; example: unknown }[] }
      | { kind: "choice"; choice: { prompt: { kind: string }; options: { optionId: string; label?: string }[] } };
    const { appSession } = (await import("/src/session.ts" as string)) as {
      appSession: () => {
        store: {
          state: {
            legal: { actions: Actions };
            game: { instances: Record<string, { cardId: string }>; cardPool: Record<string, { name: string }> };
          };
          dispatch(command: unknown): Promise<unknown>;
          resolveChoice(ids: string[]): Promise<unknown>;
        };
      };
    };
    const { store } = appSession();
    for (let step = 0; step < 20; step++) {
      const { actions } = store.state.legal;
      if (actions.kind === "choice") {
        if (actions.choice.prompt.kind === "chooseTarget") return;
        const harm =
          actions.choice.options.find((option) => /damage/i.test(option.label ?? "")) ?? actions.choice.options[0]!;
        await store.resolveChoice([harm.optionId]);
        continue;
      }
      const { game } = store.state;
      const fury = actions.legal.find(({ action }) => {
        const card = action.kind === "playCard" && action.instanceId ? game.instances[action.instanceId] : undefined;
        return card !== undefined && game.cardPool[card.cardId]?.name === "Nick Fury";
      });
      await store.dispatch((fury ?? actions.legal.find(({ action }) => action.kind === "endTurn")!).example);
    }
    throw new Error("Nick Fury never asked");
  });

test("a target half out of view comes in at the first press, with its outcome, and is picked at the next", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const tap = await askAmongDrones(page, { width: 568, height: 320 });
  // Four drones in a row of two and a half: the third is half under the row's edge.
  const drones = await page.evaluate(() => {
    const debug = (window as unknown as { __mcBoardDebug: { allFocusRects(): [string, Rect][] } }).__mcBoardDebug;
    const villain = debug.allFocusRects().find(([key]) => key === "card:i1")![1];
    return debug
      .allFocusRects()
      .filter(([key, r]) => key.startsWith("card:") && r.x < villain.x && r.y > villain.y + villain.height)
      .sort((one, other) => one[1].x - other[1].x);
  });
  const [drone, before] = drones.at(-1)!;
  expect(before.width, "half of it shows").toBeLessThan(drones.at(-2)![1].width);
  const started = await version(page);
  await tap({ ...before, width: before.width / 3 });
  expect(await version(page), "nothing picked yet").toBe(started);
  const after = (await focusRect(page, drone))!;
  expect(after.x, "it came in").toBeLessThan(before.x);
  await tap(after);
  await expect.poll(() => version(page)).toBeGreaterThan(started);
});

test("targets that look alike are each read at one press and picked at the next, and no other needs two", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const size = { width: 667, height: 375 };
  const tap = await askAmongDrones(page, size);
  const minions = await dronesOf(page);
  expect(minions.length).toBe(4);
  const started = await version(page);
  for (const { id, hero } of [minions[1]!, minions[3]!]) {
    await tap(await cardRect(page, id));
    await expect.poll(() => words(page)).toContain(`Engaged with ${hero}`);
    expect(await version(page), "nothing picked yet").toBe(started);
  }
  // Asked the same again, the one read last time is only read once more.
  await tap((await focusRect(page, "cancel"))!);
  await tap((await focusRect(page, "basic:attack"))!);
  await expect.poll(() => words(page)).toContain("Some look alike");
  await tap(await cardRect(page, minions[3]!.id));
  await expect.poll(() => words(page)).toContain(`Engaged with ${minions[3]!.hero}`);
  expect(await version(page), "nothing picked yet").toBe(started);
  await tap(await cardRect(page, minions[3]!.id));
  await expect.poll(() => version(page)).toBeGreaterThan(started);

  const again = await askAmongDrones(page, size);
  const before = await version(page);
  await again(await cardRect(page, VILLAIN));
  await expect.poll(() => version(page), "the villain is picked at once").toBeGreaterThan(before);
});

test("a card's own question reads look-alikes too, by touch and by keyboard", async ({ page }) => {
  test.setTimeout(180_000);
  const size = { width: 667, height: 375 };
  const tap = await askAmongDrones(page, size);
  await tap((await focusRect(page, "cancel"))!);
  await askWithNickFury(page);
  await expect.poll(() => words(page)).toContain("Some look alike");
  await settle(page);
  const minions = await dronesOf(page);
  const started = await version(page);
  await tap(await cardRect(page, minions[1]!.id));
  await expect.poll(() => words(page)).toContain(`Engaged with ${minions[1]!.hero}`);
  expect(await version(page), "nothing picked yet").toBe(started);
  // Moving onto another with the keys has the box say that one, and Enter picks it.
  const heroes = new Set<string>();
  for (let step = 0; step < 12 && heroes.size < 2; step++) {
    await page.keyboard.press("Tab");
    await settle(page);
    const said = await words(page);
    for (const { hero } of minions) if (said.includes(`Engaged with ${hero}`)) heroes.add(hero);
  }
  expect(heroes.size, "each is read as the focus reaches it").toBeGreaterThan(1);
  expect(await version(page), "nothing picked yet").toBe(started);
  await page.keyboard.press("Enter");
  await expect.poll(() => version(page)).toBeGreaterThan(started);
});

test("who thwarts is picked on the table too, with what going costs on each card", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await keepLayout(page);
  await openApp(page, "screen=board&fixture=play-area-full&cards=25&enemies=1", { landing: "Board" });
  await laidOut(page);
  await teamUpGone(page);
  await settle(page);
  const cdp = await page.context().newCDPSession(page);
  const tap = async (rect: Rect) => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [centre(rect)] });
    await page.waitForTimeout(60);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await settle(page);
  };
  const thwart = async () => {
    await tap((await focusRect(page, "basic:thwart"))!);
    await expect.poll(() => words(page)).toContain("Tap who thwarts.");
  };
  await thwart();
  expect(await words(page)).toMatch(/THW 1\s+Takes 1\s+damage/);
  // Only the characters who can go answer: the villain does not.
  await tap(await cardRect(page, VILLAIN));
  expect(await words(page)).toContain("Tap who thwarts.");
  await tap((await focusRect(page, "cancel"))!);
  await expect.poll(() => words(page)).not.toContain("Tap who thwarts.");

  await thwart();
  await tap(await cardRect(page, "i7"));
  await expect.poll(() => words(page), "then what War Machine thwarts").toContain("Choose a target for War Machine");
  expect(errors).toEqual([]);
});
