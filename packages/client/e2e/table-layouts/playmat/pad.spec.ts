import { expect, test, type Page } from "@playwright/test";
import { activeScenes, focusRect, pressKey, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { PAD, installPad, padTap, padWake } from "../../pad-e2e-helpers.js";
import { gameFacts } from "../../wave6-helpers-b.js";
import { cast, openGame, walkTo } from "./helpers.js";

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

test("a turn by pad alone", async ({ page }) => {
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
