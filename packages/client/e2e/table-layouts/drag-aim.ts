import { expect, type Page } from "@playwright/test";
import { activeScenes, focusRect, settle, trackPageErrors, waitFor } from "../helpers.js";
import { gameFacts, openApp } from "../wave6-helpers-b.js";
import { keepDrag, keepLayoutIn, pickBehind } from "./layout-helpers.js";
import { countBuilds, pointer, type At } from "./scroll-press.js";

/** Dragging a hero, an ally, an upgrade or a support onto an enemy or a scheme (#1341, #1837), on loose cards. */

interface Aim {
  readonly source?: string;
  readonly over?: string | null;
  readonly words?: { readonly power: string; readonly allowed: boolean; readonly title: string } | null;
  readonly targets?: readonly { readonly id: string; readonly power: string; readonly allowed: boolean }[];
  readonly note?: string;
}

const aimOf = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { dragAim(): Aim | null } }).__mcBoardDebug.dragAim(),
  ) as Promise<Aim | null>;

const cast = (page: Page) =>
  gameFacts<{
    hero: string;
    allies: string[];
    villain: string;
    scheme: string;
    threat: number;
    tired: string[];
    hurt: number;
    statuses: string;
  }>(
    page,
    `(s) => {
      const g = s.game, me = g.players[0];
      const actions = s.legal.actions;
      const who = [...actions.legal, ...actions.illegal].filter((e) => e.action.kind === "basicAttack").map((e) => e.action.instanceId);
      const villain = g.instances[g.activeVillainId];
      return {
        hero: me.identity.instanceId,
        allies: who.filter((id) => id !== me.identity.instanceId),
        villain: g.activeVillainId,
        scheme: g.mainScheme.instanceId,
        threat: g.instances[g.mainScheme.instanceId].threat,
        tired: who.filter((id) => g.instances[id].exhausted),
        hurt: villain.damage,
        statuses: JSON.stringify(villain.statuses ?? null),
      };
    }`,
  );

const middle = async (page: Page, id: string): Promise<At> => {
  const rect = await focusRect(page, `card:${id}`);
  if (!rect) throw new Error(`no ${id} on the table`);
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height * 0.45 };
};

async function open(page: Page, layout: string, size: { width: number; height: number }, fixture = "attackers") {
  await page.setViewportSize(size);
  await keepLayoutIn(page, layout);
  await openApp(page, `screen=board&unlock=all&fixture=${fixture}`, { landing: "Board" });
  await waitFor(async () => (await cast(page).catch(() => null))?.allies.length, "the turn's actions");
  await settle(page);
}

const keepCardSize = (page: Page, cardSize: string) =>
  page.addInitScript((size) => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, cardSize: size }));
  }, cardSize);

/** A whole turn of drags: a scheme, a barred target, an enemy, nothing at all, and a character with no more to give. */
export async function dragsATurn(
  page: Page,
  layout: string,
  size: { width: number; height: number },
  touch: boolean,
): Promise<void> {
  const errors = trackPageErrors(page);
  await open(page, layout, size);
  const press = await pointer(page, touch);
  const start = await cast(page);
  const [first, second] = start.allies as [string, string];
  /** Presses `from` and moves over `to`, upward first, which no row or table takes for a scroll it can make. */
  const drag = async (from: string, to: string | At) => {
    const at = await middle(page, from);
    await press.down(at);
    await press.move({ x: at.x + 14, y: at.y - 8 });
    await press.move({ x: at.x + 26, y: at.y - 20 });
    const end = typeof to === "string" ? await middle(page, to) : to;
    await press.move(end);
    await page.waitForTimeout(60);
  };

  await drag(first, start.scheme);
  expect(await aimOf(page)).toMatchObject({
    source: first,
    over: start.scheme,
    words: { power: "thwart", allowed: true },
  });
  // The outcome is worked out off the main thread: the arrow says it as soon as it is known, held still.
  await waitFor(async () => {
    const lines = ((await aimOf(page)) as { words?: { lines: string[] } } | null)?.words?.lines ?? [];
    return (lines.length > 0 && !lines.includes("…")) || null;
  }, "the arrow to say the outcome");
  // Moving the arrow about draws no table, once what the drag's start asked for has been drawn.
  await settle(page);
  await page.waitForTimeout(400);
  await countBuilds(page);
  for (const target of [start.villain, start.hero, start.scheme]) {
    await press.move(await middle(page, target));
    await page.waitForTimeout(40);
  }
  expect(await page.evaluate(() => (window as unknown as { __builds: number }).__builds)).toBe(0);
  // A table drawn again under the drag keeps the arrow where it was.
  await page.evaluate(() => {
    const { scale } = window.__mcGame as unknown as {
      scale: { gameSize: object; baseSize: object; displaySize: object; emit(event: string, ...sizes: object[]): void };
    };
    scale.emit("resize", scale.gameSize, scale.baseSize, scale.displaySize);
  });
  await waitFor(
    () => page.evaluate(() => (window as unknown as { __builds: number }).__builds > 0),
    "the table to be drawn again",
  );
  expect(await aimOf(page)).toMatchObject({ source: first, over: start.scheme });
  await press.up();
  await waitFor(async () => (await cast(page)).tired.includes(first), "the ally to thwart");
  const thwarted = await cast(page);
  expect(thwarted.threat).toBeLessThan(start.threat);
  await settle(page);

  // Its threat is gone: the scheme says why it is no target, and a drop there does nothing.
  await drag(second, start.scheme);
  expect(await aimOf(page)).toMatchObject({ words: { power: "thwart", allowed: false } });
  await press.move({ x: 4, y: size.height - 4 });
  await page.waitForTimeout(60);
  expect(await aimOf(page)).toMatchObject({ over: null });
  await press.up();
  expect(await aimOf(page)).toBeNull();
  expect(await cast(page)).toEqual(thwarted);

  // Escape lets go too, and is not Pause then.
  await drag(second, start.villain);
  await page.keyboard.press("Escape");
  expect(await aimOf(page)).toBeNull();
  await press.up();
  await page.waitForTimeout(100);
  expect(await cast(page)).toEqual(thwarted);
  expect(await page.evaluate(() => window.__mcGame!.scene.isActive("Board"))).toBe(true);

  // So does the mouse's other button, which opens no card then.
  if (!touch) {
    await drag(second, start.villain);
    await page.mouse.down({ button: "right" });
    expect(await aimOf(page)).toBeNull();
    await page.mouse.up({ button: "right" });
    await press.up();
    await page.waitForTimeout(300);
    expect(await cast(page)).toEqual(thwarted);
    expect(await page.evaluate(() => window.__mcGame!.scene.isActive("Board"))).toBe(true);
    expect(await page.evaluate(() => window.__mcGame!.scene.getScenes(true).map((s) => s.scene.key))).not.toContain(
      "InspectOverlay",
    );
  }

  // And a second finger, or a window that is left.
  await drag(second, start.villain);
  if (touch) await press.second({ x: 40, y: size.height - 40 });
  else await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  expect(await aimOf(page)).toBeNull();
  await press.up();
  await page.waitForTimeout(300);
  expect(await cast(page)).toEqual(thwarted);

  await drag(second, start.villain);
  expect(await aimOf(page)).toMatchObject({ words: { power: "attack", allowed: true } });
  await press.up();
  await waitFor(async () => (await cast(page)).tired.includes(second), "the ally to attack");
  const attacked = await cast(page);
  expect([attacked.hurt, attacked.statuses]).not.toEqual([start.hurt, start.statuses]);
  await settle(page);

  await drag(first, start.villain);
  expect((await aimOf(page))?.note).toBeTruthy();
  await press.up();

  // Held still, a card is looked at; moving on from there drags nothing.
  const at = await middle(page, start.hero);
  await press.down(at);
  await page.waitForTimeout(650);
  await press.move({ x: at.x + 40, y: at.y - 40 });
  expect((await aimOf(page))?.source).toBeUndefined();
  await press.up();
  expect(await cast(page)).toEqual(attacked);
  expect(errors).toEqual([]);
}

/** The table changes layout under a drag: the arrow goes, and letting go then does nothing. */
export async function dragEndsWithTheLayout(page: Page, layout: string): Promise<void> {
  await open(page, layout, { width: 1440, height: 900 });
  const start = await cast(page);
  const press = await pointer(page, false);
  const [from, to] = [await middle(page, start.allies[0]!), await middle(page, start.villain)];
  await press.down(from);
  await press.move({ x: from.x + 14, y: from.y - 8 });
  await press.move({ x: from.x + 26, y: from.y - 20 });
  await press.move(to);
  await waitFor(async () => ((await aimOf(page))?.over === start.villain ? true : null), "the arrow on the villain");
  await pickBehind(page, "classic");
  await waitFor(async () => ((await aimOf(page)) === null ? true : null), "the arrow to go");
  await press.up();
  await settle(page);
  expect(await cast(page)).toEqual(start);
}

/**
 * Large cards make a tablet held sideways' table taller than its window (a desktop's stays whole): what shows of a row
 * is enough to drag from and to drop on.
 */
export async function dragsAcrossATallTable(page: Page, layout: string): Promise<void> {
  await keepCardSize(page, "large");
  await open(page, layout, { width: 1180, height: 820 });
  const start = await cast(page);
  const press = await pointer(page, false);
  const [hero, villain] = [await middle(page, start.hero), await middle(page, start.villain)];
  await press.down(hero);
  for (const step of [20, 40, 80]) await press.move({ x: hero.x + step, y: hero.y - 4 });
  await press.move(villain);
  await page.waitForTimeout(60);
  expect(await aimOf(page)).toMatchObject({
    source: start.hero,
    over: start.villain,
    words: { power: "attack", allowed: true },
  });
  await press.up();
  await waitFor(async () => (await cast(page)).tired.includes(start.hero), "the hero to attack");
}

/** On a phone nothing is dragged until the player turns it on in Settings: a finger there presses cards and scrolls. */
export async function phoneDragsWhenAsked(page: Page, layout: string, on: boolean): Promise<void> {
  if (on) await keepDrag(page, "dragToTarget", true);
  for (const size of [
    { width: 412, height: 924 },
    { width: 860, height: 412 },
  ]) {
    await open(page, layout, size);
    const start = await cast(page);
    const ally = start.allies[0]!;
    const press = await pointer(page, true);
    const at = await middle(page, ally);
    await press.down(at);
    await press.move({ x: at.x + 14, y: at.y - 8 });
    await press.move({ x: at.x + 26, y: at.y - 20 });
    await press.move(await middle(page, start.villain));
    await page.waitForTimeout(60);
    if (!on) expect(await aimOf(page), `${size.width}x${size.height}`).toBeNull();
    else
      expect(await aimOf(page), `${size.width}x${size.height}`).toMatchObject({
        source: ally,
        over: start.villain,
        words: { power: "attack", allowed: true },
      });
    await press.up();
    if (on) await waitFor(async () => (await cast(page)).tired.includes(ally), "the ally to attack");
    else expect(await cast(page)).toEqual(start);
  }
}

/** Switched off in Settings, a mouse drags no hero or ally either. */
export async function mouseDragsNothingWhenOff(page: Page, layout: string): Promise<void> {
  await keepDrag(page, "dragToTarget", false);
  await open(page, layout, { width: 1440, height: 900 });
  const start = await cast(page);
  const press = await pointer(page, false);
  await press.down(await middle(page, start.allies[0]!));
  await press.move(await middle(page, start.villain));
  await page.waitForTimeout(60);
  expect(await aimOf(page)).toBeNull();
  await press.up();
  expect(await cast(page)).toEqual(start);
}

/** Every enemy on a table with other villains and a minion (#659) is one to drop on, wherever the layout stands it. */
export async function dragsOntoEveryEnemy(
  page: Page,
  layout: string,
  size: { width: number; height: number },
): Promise<void> {
  await page.setViewportSize(size);
  await keepLayoutIn(page, layout);
  await openApp(page, "screen=board&unlock=all&fixture=villains&scenario=breakout&heroes=1&minions=1", {
    landing: "Board",
  });
  await settle(page);
  const table = () =>
    gameFacts<{ hero: string; form: string; enemies: string[]; damage: Record<string, number> }>(
      page,
      `({ game }) => {
        const me = game.players[0];
        const minions = me.playArea.filter((id) => game.cardPool[game.instances[id].cardId].type === "minion");
        const enemies = [...game.villains.map((v) => v.instanceId), ...minions];
        return {
          hero: me.identity.instanceId,
          form: me.identity.form,
          enemies,
          damage: Object.fromEntries(enemies.map((id) => [id, game.instances[id].damage])),
        };
      }`,
    );
  const press = await pointer(page, false);
  if ((await table()).form !== "hero") {
    const button = await focusRect(page, "basic:changeForm");
    await press.down({ x: button!.x + button!.width / 2, y: button!.y + button!.height / 2 });
    await press.up();
    await waitFor(async () => (await table()).form === "hero" || null, "the change of form");
    await settle(page);
  }
  const { hero, enemies, damage } = await table();
  expect(enemies.length).toBeGreaterThan(3);
  const at = await middle(page, hero);
  await press.down(at);
  await press.move({ x: at.x + 14, y: at.y - 8 });
  await press.move({ x: at.x + 26, y: at.y - 20 });
  for (const enemy of enemies) {
    await press.move(await middle(page, enemy));
    await page.waitForTimeout(60);
    expect(await aimOf(page)).toMatchObject({ source: hero, over: enemy, words: { power: "attack" } });
  }
  // The minion, last: the hit lands on it and on no other.
  await press.up();
  const hit = enemies.at(-1)!;
  await waitFor(async () => (await table()).damage[hit] !== damage[hit] || null, "the attack on the minion");
  const after = (await table()).damage;
  for (const enemy of enemies.slice(0, -1)) expect(after[enemy]).toBe(damage[enemy]);
}

/**
 * On a table taller than its window, a finger that swipes up from an ally scrolls it, and does nothing where it lifts
 * over the enemy. (A phone's tables fit their screen: a tablet's, with large cards, are the ones that scroll.)
 */
export async function swipeScrollsTheTable(page: Page, layout: string): Promise<void> {
  await keepCardSize(page, "large");
  await open(page, layout, { width: 1180, height: 820 });
  const start = await cast(page);
  const ally = start.allies[0]!;
  const press = await pointer(page, true);
  const rect = (await focusRect(page, `card:${ally}`))!;
  const [at, enemy] = [await middle(page, ally), await middle(page, start.villain)];
  await press.down(at);
  for (let step = 1; step <= 10; step++) {
    await press.move({ x: at.x, y: at.y + ((enemy.y - at.y) * step) / 10 });
    await page.waitForTimeout(16);
    expect(await aimOf(page)).toBeNull();
  }
  await press.up();
  await page.waitForTimeout(400);
  const after = await focusRect(page, `card:${ally}`);
  expect(after === null || Math.abs(after.y - rect.y) > 20, "the table scrolled").toBe(true);
  expect(await activeScenes(page)).not.toContain("InspectOverlay");
  expect(await cast(page)).toEqual(start);
}

/** The cards these drags are about, and what has become of them. */
const abilityTable = (page: Page) =>
  gameFacts<
    Record<"gauntlets" | "helmet" | "team" | "villain" | "minion" | "side", string> & {
      tired: string[];
      damage: Record<string, number>;
      threat: number;
      counters: number;
      asking: boolean;
    }
  >(
    page,
    `({ game }) => {
      const all = Object.keys(game.instances);
      const inPlay = [...game.players[0].playArea, ...game.villainArea];
      const the = (code) => inPlay.find((id) => game.instances[id].cardId === code) ?? all.find((id) => game.instances[id].cardId === code);
      const [gauntlets, helmet, team, minion, side] = ["01038", "01037", "01056", "01101", "01108"].map(the);
      const villain = game.activeVillainId;
      const of = (id) => game.instances[id];
      return {
        gauntlets, helmet, team, minion, side, villain,
        tired: [gauntlets, helmet, team].filter((id) => of(id).exhausted),
        damage: { [villain]: of(villain).damage, [minion]: of(minion)?.damage },
        threat: of(side)?.threat,
        counters: Object.values(of(team).counters ?? {}).reduce((sum, n) => sum + n, 0),
        asking: game.pendingChoice !== null,
      };
    }`,
  );

/**
 * Iron Man's upgrades and Tac Team are dragged onto what their ability is for: the cost is paid as printed, and the
 * enemy it was dropped on is not asked for again, though there were two to choose from.
 */
export async function dragsUpgradesAndSupports(
  page: Page,
  layout: string,
  size: { width: number; height: number },
  touch: boolean,
): Promise<void> {
  const errors = trackPageErrors(page);
  await page.setViewportSize(size);
  await keepLayoutIn(page, layout);
  await openApp(page, "screen=board&unlock=all&fixture=ability-drag", { landing: "Board" });
  const table = () => abilityTable(page);
  await settle(page);
  const start = await table();
  const press = await pointer(page, touch);
  /** Upward first: a row of cards that scrolls keeps the sideways swipe for itself. */
  const pull = async (from: string, to: string) => {
    const at = await middle(page, from);
    await press.down(at);
    await press.move({ x: at.x + 2, y: at.y - 12 });
    await press.move({ x: at.x + 6, y: at.y - 30 });
    await press.move(await middle(page, to));
    await page.waitForTimeout(60);
  };

  // Guard keeps the villain out of an attack: the arrow names the card, and a drop there costs nothing.
  await pull(start.gauntlets, start.villain);
  expect(await aimOf(page)).toMatchObject({ over: start.villain, words: { power: "attack", allowed: false } });
  await press.up();
  await page.waitForTimeout(200);
  expect(await table()).toEqual(start);

  await pull(start.gauntlets, start.minion);
  expect(await aimOf(page)).toMatchObject({ over: start.minion, words: { power: "attack", allowed: true } });
  await press.up();
  await waitFor(async () => (await table()).tired.includes(start.gauntlets), "the Gauntlets to be used");
  await settle(page);
  expect((await table()).damage).toEqual({ ...start.damage, [start.minion]: 1 });

  await pull(start.helmet, start.side);
  expect(await aimOf(page)).toMatchObject({ over: start.side, words: { power: "thwart", allowed: true } });
  await press.up();
  await waitFor(async () => (await table()).threat === start.threat - 1 || null, "the Helmet's thwart");
  await settle(page);

  // Not an attack, so guard does not matter and both enemies could be chosen: only the drop says which.
  await pull(start.team, start.villain);
  expect(await aimOf(page)).toMatchObject({ over: start.villain, words: { allowed: true } });
  await press.up();
  await waitFor(async () => (await table()).damage[start.villain] === 2 || null, "Tac Team's damage");
  const after = await table();
  expect(after).toMatchObject({ asking: false, counters: start.counters - 1 });
  expect(after.damage[start.minion]).toBe(1);
  expect([...after.tired].sort()).toEqual([start.gauntlets, start.helmet, start.team].sort());
  await settle(page);

  // Nothing left in it: the pull says so.
  await pull(start.gauntlets, start.minion);
  expect((await aimOf(page))?.note).toBeTruthy();
  await press.up();

  // A press still opens the card. On a phone the card comes out from under its neighbour first, then its group opens.
  for (let presses = 0; presses < 3 && !(await activeScenes(page)).includes("InspectOverlay"); presses++) {
    await press.down(await middle(page, start.helmet));
    await press.up();
    await settle(page);
  }
  await waitFor(async () => (await activeScenes(page)).includes("InspectOverlay") || null, "the card to open");
  expect(errors).toEqual([]);
}

/** On a phone, a sideways swipe along the opened row of upgrades uses none of them, wherever the finger lifts. */
export async function swipeAlongUpgradesUsesNothing(page: Page, layout: string): Promise<void> {
  await page.setViewportSize({ width: 375, height: 667 });
  await keepLayoutIn(page, layout);
  await openApp(page, "screen=board&unlock=all&fixture=ability-drag", { landing: "Board" });
  await settle(page);
  const start = await abilityTable(page);
  const press = await pointer(page, true);
  const apart = async () => {
    const one = await focusRect(page, `card:${start.gauntlets}`);
    const other = await focusRect(page, `card:${start.helmet}`);
    return one !== null && other !== null && Math.abs(one.x - other.x) >= Math.max(one.width, other.width);
  };
  for (let presses = 0; presses < 3 && !(await apart()); presses++) {
    await press.down(await middle(page, start.helmet));
    await press.up();
    await settle(page);
  }
  expect(await apart(), "the row is open").toBe(true);
  for (const [from, to] of [
    [start.gauntlets, start.minion],
    [start.helmet, start.side],
  ] as const) {
    const [at, over] = [await middle(page, from), await middle(page, to)];
    await press.down(at);
    for (const x of [12, 24, 40]) {
      await press.move({ x: at.x + x, y: at.y + 2 });
      await page.waitForTimeout(16);
    }
    await press.move(over);
    await page.waitForTimeout(60);
    expect(await aimOf(page)).toBeNull();
    await press.up();
    await page.waitForTimeout(300);
    expect(await activeScenes(page)).not.toContain("InspectOverlay");
    expect(await abilityTable(page)).toEqual(start);
  }
}
