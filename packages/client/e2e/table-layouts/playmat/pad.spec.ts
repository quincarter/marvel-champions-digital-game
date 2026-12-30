import { expect, test, type Page } from "@playwright/test";
import { activeScenes, focusRect, hasText, pressKey, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { PAD, glyphIn, installPad, padHold, padTap, padWake } from "../../pad-e2e-helpers.js";
import { installWave6Helpers } from "../../wave6-helpers-a.js";
import { gameFacts } from "../../wave6-helpers-b.js";
import { cast, focusedKey, keepLayout, laidOut, openGame, PAD_SIZES, sizeName, walkTo } from "./helpers.js";
import { teamUpGone } from "../layout-helpers.js";

/** A turn on the two mats (#659) with the keyboard alone, and one with a pad alone: the ring goes where each stop lies. */

interface Hands {
  go(key: string): Promise<void>;
  select(): Promise<void>;
  pay(): Promise<void>;
}

const facts = (page: Page) =>
  gameFacts<{ form: string; damage: number; inPlay: number; hand: string[]; round: number; phase: string }>(
    page,
    `(s) => ({
      form: s.game.players[0].identity.form,
      damage: s.game.instances[s.game.villains[0].instanceId].damage,
      inPlay: s.game.players[0].playArea.length,
      hand: s.game.players[0].hand,
      round: s.game.round,
      phase: s.game.step.phase,
    })`,
  );

const until = (page: Page, what: string, test: (now: Awaited<ReturnType<typeof facts>>) => boolean) =>
  waitFor(async () => (test(await facts(page)) ? true : null), what, 30_000);

/** Change form, attack, play Interrogation Room by paying for it, and end the turn. */
async function turn(page: Page, hands: Hands): Promise<void> {
  const { villain, hero } = await cast(page);
  const room = await gameFacts<string>(
    page,
    "(s) => s.game.players[0].hand.find((i) => s.game.instances[i].cardId === '01063')",
  );
  // The ring gets to both sides of the table: each mat's own card.
  await hands.go(`card:${villain}`);
  await hands.go(`card:${hero}`);

  const form = (await facts(page)).form;
  await hands.go("basic:changeForm");
  await hands.select();
  await until(page, "the change of form", (now) => now.form !== form);
  await settle(page);

  await hands.go("basic:attack");
  await hands.select();
  await until(page, "the attack on the villain", (now) => now.damage === 2);
  await settle(page);

  await hands.go(`card:${room}`);
  await hands.select();
  await waitFor(() => focusRect(page, "cancel"), "the payment is open");
  await settle(page);
  // Another card of the hand pays the 1 it costs.
  const [payer] = (await facts(page)).hand.filter((id) => id !== room);
  await hands.go(`card:${payer}`);
  await hands.select();
  await settle(page);
  await hands.pay();
  await until(page, "the card in play", (now) => now.inPlay === 1);
  await settle(page);
}

test("a turn by keyboard alone", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await openGame(page);
  const arrows = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" } as const;
  await turn(page, {
    go: (key) => walkTo(page, key, (way) => pressKey(page, arrows[way])),
    select: () => page.keyboard.press("Space"),
    pay: async () => {
      await walkTo(page, "bar:0", (way) => pressKey(page, arrows[way]));
      await page.keyboard.press("Space");
    },
  });
  await walkTo(page, "basic:endTurn", (way) => pressKey(page, arrows[way]));
  await page.keyboard.press("Space");
  await turnIsOver(
    page,
    () => page.keyboard.press("Space"),
    () => page.keyboard.press("g"),
  );
  expect(errors).toEqual([]);
});

for (const size of PAD_SIZES)
  test(`a turn by pad alone${sizeName(size)}`, async ({ page }) => {
    if (size) await page.setViewportSize(size);
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await installPad(page);
    await openGame(page);
    await padWake(page);
    const press = { up: PAD.up, down: PAD.down, left: PAD.left, right: PAD.right } as const;
    await turn(page, {
      go: (key) => walkTo(page, key, (way) => padTap(page, press[way])),
      select: () => padTap(page, PAD.a),
      pay: () => padTap(page, PAD.start),
    });
    await walkTo(page, "basic:endTurn", (way) => padTap(page, press[way]));
    await padTap(page, PAD.a);
    await turnIsOver(
      page,
      () => padTap(page, PAD.a),
      () => padTap(page, PAD.x),
    );
    expect(errors).toEqual([]);
  });

/** Gives the turn up: the end-turn warning, if one comes, takes the same button, and "discard any cards?" none. */
async function turnIsOver(page: Page, confirm: () => Promise<void>, decline: () => Promise<void>): Promise<void> {
  await waitFor(async () => {
    const scenes = await activeScenes(page);
    if (scenes.includes("EndTurnConfirmOverlay")) await confirm();
    else if (scenes.includes("ChoiceOverlay")) await decline();
    await settle(page);
    return (await facts(page)).phase !== "player" ? true : null;
  }, "the turn is over");
}

/** The scenes running now. A dev jump skips the title, so the helpers' own list is never set up. */
const running = (page: Page) =>
  page.evaluate(() => {
    const game = (window as unknown as { __mcGame: { scene: { getScenes(on: boolean): { sys: any }[] } } }).__mcGame;
    return game.scene.getScenes(true).map((each) => each.sys.settings.key as string);
  });

/** The dev table named by `query`, its cards on the mats. */
async function devTable(page: Page, query: string): Promise<void> {
  await keepLayout(page);
  // No guide: its warnings stand between End turn and the villain phase.
  await page.addInitScript(() =>
    localStorage.setItem("mc-guide", JSON.stringify({ version: 1, level: "off", chooserSeen: true })),
  );
  await page.goto(`/?screen=board&${query}`);
  await laidOut(page);
  await settle(page);
}

test("the bumpers step the five zones in screen order, onto drawn stops only", async ({ page }) => {
  const errors = trackPageErrors(page);
  await installPad(page);
  await devTable(page, "fixture=abilities");
  await padWake(page);
  const { villain, hero, scheme } = await cast(page);
  const zoneOf = async () => {
    const key = await focusedKey(page);
    expect(await focusRect(page, key), `a ring for ${key}`).not.toBeNull();
    if (key === `card:${villain}` || key === `card:${scheme}`) return "villain";
    if (key === `card:${hero}`) return "yours";
    if (key.startsWith("basic:")) return "buttons";
    return key.startsWith("card:") ? "hand" : "title bar";
  };
  await padTap(page, PAD.rb);
  const seen = [await zoneOf()];
  for (let step = 1; step < 5; step++) {
    await padTap(page, PAD.rb);
    seen.push(await zoneOf());
  }
  const order = ["title bar", "villain", "yours", "hand", "buttons"];
  const from = order.indexOf(seen[0]!);
  expect(seen).toEqual([...order.slice(from), ...order.slice(0, from)]);
  expect(errors).toEqual([]);
});

test("A fans a crowded group out with every copy to read, and on its heading folds it again", async ({ page }) => {
  const errors = trackPageErrors(page);
  await installPad(page);
  await devTable(page, "fixture=play-area-full&cards=25");
  await teamUpGone(page);
  await padWake(page);
  // Three copies of one upgrade are among the crowded ones in this game.
  const stack = await gameFacts<string[]>(
    page,
    `(s) => s.game.players[0].playArea.filter((i, _n, all) =>
      all.filter((j) => s.game.instances[j].cardId === s.game.instances[i].cardId).length === 3)`,
  );
  let front: string | null = null;
  for (const id of stack) if (await focusRect(page, `card:${id}`)) front = id;
  expect(front, "the top copy of the stack").not.toBeNull();
  await walkTo(page, `card:${front}`, (way) => padTap(page, PAD[way]));
  await padTap(page, PAD.a);
  await waitFor(() => focusRect(page, "strip:close:upgrade"), "the upgrades fanned out");
  await settle(page);
  expect(await focusedKey(page), "still on the same card").toBe(`card:${front}`);
  for (const id of stack) expect(await focusRect(page, `card:${id}`), "a copy lying by itself").not.toBeNull();
  await padTap(page, PAD.a);
  await waitFor(async () => ((await running(page)).includes("InspectOverlay") ? true : null), "the card read");
  await padTap(page, PAD.b);
  await waitFor(async () => ((await running(page)).includes("InspectOverlay") ? null : true), "it put back");
  await settle(page);
  await walkTo(page, "playGroup:upgrade", (way) => padTap(page, PAD[way]));
  await padTap(page, PAD.a);
  await waitFor(async () => ((await focusRect(page, "strip:close:upgrade")) ? null : true), "its heading folds it");
  expect(errors).toEqual([]);
});

test("the RT button makes room for the Close of a group fanned out on a small table", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await installPad(page);
  await devTable(page, "fixture=play-area-full&cards=25");
  await teamUpGone(page);
  await padWake(page);
  await walkTo(page, "playGroup:ally", (way) => padTap(page, PAD[way]));
  await padTap(page, PAD.a);
  const close = await waitFor(() => focusRect(page, "strip:close:ally"), "the allies fanned out");
  await settle(page);
  expect(await glyphIn(page, "Board", "RT", { x: 0, y: 0, width: 375, height: 667 }), "RT is shown").toBe(true);
  expect(await glyphIn(page, "Board", "RT", close), "RT lies on Close").toBe(false);
});
test("P confirms in the docked villain phase, and the ring and key strip step aside behind its recap", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await devTable(page, "fixture=abilities");
  await page.keyboard.press("v");
  await settle(page);
  await page.keyboard.press("Shift+Space");
  const prompt = () => gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.prompt.kind ?? null");
  await waitFor(async () => {
    const scenes = await running(page);
    const asked = await prompt();
    if (asked === "declareDefender" && scenes.includes("VillainPhaseOverlay")) return true;
    if (scenes.includes("EndTurnConfirmOverlay")) {
      // Past Keep playing to End turn.
      await pressKey(page, "ArrowRight");
      await pressKey(page, "ArrowRight");
      await page.keyboard.press("Space");
    } else if (asked !== null && asked !== "declareDefender") {
      // "Discard any cards?" with none picked: its Confirm waits, so this is its Decline key (G), not P.
      await page.keyboard.press("g");
    }
    await settle(page);
    return null;
  }, "the defender to be asked for");
  await settle(page);
  await pressKey(page, "ArrowRight");
  await page.keyboard.press("Space");
  await settle(page);
  await page.keyboard.press("p");
  await waitFor(async () => ((await prompt()) !== "declareDefender" ? true : null), "the defender declared");

  // The rest of the phase, by the same keys: a choice takes the first answer that way, then P.
  await waitFor(
    async () => {
      const asked = await prompt();
      const now = await facts(page);
      if (now.phase === "player" && asked === null && !(await running(page)).includes("VillainPhaseOverlay"))
        return true;
      await page.keyboard.press("p");
      await settle(page);
      if (asked !== null && (await prompt()) === asked) {
        await pressKey(page, "ArrowDown");
        await page.keyboard.press("Space");
        await settle(page);
      }
      return null;
    },
    "the phase to be over",
    60_000,
  );
  await settle(page);

  const shown = () =>
    page.evaluate(() => {
      const debug = (window as unknown as { __mcBoardDebug: { focusRingShown(): boolean; legendRect(): unknown } })
        .__mcBoardDebug;
      return { ring: debug.focusRingShown(), strip: debug.legendRect() !== null };
    });
  await pressKey(page, "ArrowRight");
  await settle(page);
  expect(await shown(), "on the table").toEqual({ ring: true, strip: true });
  await page.keyboard.press("b");
  await waitFor(async () => ((await running(page)).includes("VillainPhaseOverlay") ? true : null), "the recap");
  await settle(page);
  expect(await shown(), "behind the recap").toEqual({ ring: false, strip: false });
  expect(errors).toEqual([]);
});

test("the ring on a greyed power says why, and a step away takes it back from a resting mouse too", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await installWave6Helpers(page);
  await devTable(page, "fixture=mission");
  const arrow = (way: string) => pressKey(page, `Arrow${way[0]!.toUpperCase()}${way.slice(1)}`);
  // Peter Parker has no damage to heal.
  const why = await gameFacts<string>(
    page,
    "(s) => s.legal.actions.illegal.find((e) => e.action.kind === 'basicRecover').message",
  );
  const said = () => hasText(page, why.slice(1), "Board");
  const hero = await gameFacts<string>(page, "(s) => s.game.players[0].identity.instanceId");
  await walkTo(page, `card:${hero}`, arrow);
  await settle(page);
  expect(await said()).toBe(false);
  await walkTo(page, "basic:recover", arrow);
  await settle(page);
  expect(await said(), "the ring shows the reason").toBe(true);
  await walkTo(page, `card:${hero}`, arrow);
  await settle(page);
  expect(await said(), "a step away takes it back").toBe(false);

  const { x, y, width, height } = (await focusRect(page, "basic:recover"))!;
  await page.mouse.move(x + width / 2, y + height / 2, { steps: 4 });
  await settle(page);
  expect(await said(), "the mouse shows it").toBe(true);
  // A table drawn again for something else leaves it up: neither the mouse nor the ring has moved.
  await page.evaluate(() => {
    const { scale } = window.__mcGame as unknown as {
      scale: { gameSize: object; baseSize: object; displaySize: object; emit(event: string, ...sizes: object[]): void };
    };
    scale.emit("resize", scale.gameSize, scale.baseSize, scale.displaySize);
  });
  await settle(page);
  expect(await said(), "a redraw leaves it up").toBe(true);
  await arrow("up");
  await settle(page);
  expect(await focusedKey(page)).not.toBe("basic:recover");
  expect(await said(), "a step of the ring takes it back").toBe(false);
  expect(errors).toEqual([]);
});

/** The key and pad caps on a phone's action buttons and under its title bar's icons, by stop. */
const CAPS = [
  ["basic:thwart", "X"],
  ["basic:attack", "Z"],
  ["basic:changeForm", "V"],
  ["basic:endTurn", "Space"],
  ["tableView", "V"],
] as const;

test.describe("a phone's buttons and a keyboard", () => {
  test.use({ hasTouch: true });
  for (const size of [
    { width: 375, height: 667 },
    { width: 412, height: 924 },
  ])
    test(`wear their keys once a key is pressed, never for touch, ${size.width} wide`, async ({ page }) => {
      await page.setViewportSize(size);
      const errors = trackPageErrors(page);
      await devTable(page, "fixture=abilities");
      const shown = async () => {
        const found: string[] = [];
        for (const [stop, key] of CAPS)
          if (await glyphIn(page, "Board", key, (await focusRect(page, stop))!)) found.push(stop);
        return found;
      };
      // The bar's words, which take no press.
      await page.touchscreen.tap(100, 20);
      await settle(page);
      expect(await shown(), "by touch alone").toEqual([]);
      await pressKey(page, "ArrowRight");
      await settle(page);
      expect(await shown(), "with a keyboard").toEqual(CAPS.map(([stop]) => stop));
      expect(errors).toEqual([]);
    });
});

test("a phone's buttons wear the pad's buttons while LT is held", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  const errors = trackPageErrors(page);
  await installPad(page);
  await devTable(page, "fixture=abilities");
  await padWake(page);
  const at = async (stop: string, glyph: string) => glyphIn(page, "Board", glyph, (await focusRect(page, stop))!);
  expect(await at("basic:attack", "LT")).toBe(true);
  await padHold(page, PAD.lt);
  expect(await at("basic:attack", "A")).toBe(true);
  expect(await at("basic:thwart", "X")).toBe(true);
  expect(await at("basic:endTurn", "RB")).toBe(true);
  expect(errors).toEqual([]);
});
