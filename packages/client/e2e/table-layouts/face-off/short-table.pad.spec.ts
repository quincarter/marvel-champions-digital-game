/**
 * Couch mode's short table (a 1080p TV at 200%, and at 300%), and a tablet at the Tablet density, which lies the same: a
 * turn and the villain phase after it, by pad alone.
 */
import { expect, test } from "@playwright/test";
import { activeScenes, focusRect, settle, trackPageErrors, waitFor, warnedInBox, zoneRect } from "../../helpers.js";
import { ringArmed } from "../../overlay-helpers.js";
import { PAD, installPad, padTap, padWake } from "../../pad-e2e-helpers.js";
import { declineMulligans, gameFacts, openApp, startGame } from "../../wave6-helpers-b.js";
import { walkTo } from "../layout-helpers.js";
import { defenderAsked, facts, focusStop, interruptOpen, manualPhase, rect, SCENE } from "../villain-helpers.js";
import { cast } from "../shared.js";
import { LAYOUT, drawn } from "./helpers.js";

const WAYS = { up: PAD.up, down: PAD.down, left: PAD.left, right: PAD.right } as const;

for (const size of [
  { width: 960, height: 540 },
  { width: 889, height: 500 },
  { width: 1180, height: 820, density: "tablet" },
])
  test(`a turn and a villain phase by pad alone at ${size.width}x${size.height}${size.density ? " at the Tablet density" : ""}`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: size.width, height: size.height });
    await installPad(page);
    await manualPhase(page, LAYOUT, size.density ? { tableDensity: size.density } : {});
    await openApp(page, "unlock=all");
    await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 7 });
    await declineMulligans(page);
    await padWake(page);
    const press = async (button: number) => {
      await settle(page);
      await padTap(page, button);
    };
    const go = (key: string) => walkTo(page, key, (way) => press(WAYS[way]));
    const hand = () => gameFacts<string[]>(page, "(s) => s.game.players[0].hand");

    // Both sides are stops, and so is every button at the foot.
    const { hero, villain } = await cast(page);
    await go(`card:${villain}`);
    await go(`card:${hero}`);
    await go("basic:changeForm");
    await press(PAD.a);
    await go("basic:attack");
    await press(PAD.a);
    const hit = "(s) => s.game.instances[s.game.villains[0].instanceId].damage > 0 || null";
    await waitFor(() => gameFacts<true | null>(page, hit), "the attack on the villain");

    const card = await gameFacts<string>(
      page,
      "(s) => s.game.players[0].hand.find((id) => s.game.instances[id].cardId === '01063')",
    );
    await go(`card:${card}`);
    await press(PAD.a);
    await waitFor(() => focusRect(page, "cancel"), "the payment is open");
    await ringArmed(page);
    await go(`card:${(await hand()).find((id) => id !== card)}`);
    await press(PAD.a);
    await press(PAD.start);
    await waitFor(async () => ((await hand()).includes(card) ? null : true), "the card in play");

    await go("basic:endTurn");
    await press(PAD.a);
    await waitFor(async () => {
      if (await rect(page, "startRect")) return true;
      const scenes = await activeScenes(page);
      if (await warnedInBox(page)) await press(PAD.a);
      else if (scenes.includes("ChoiceOverlay") && !scenes.includes(SCENE)) await press(PAD.x);
      return null;
    }, "START VILLAIN PHASE");
    await settle(page);

    // It stands along the foot, under the hand and both sides' numbers.
    const panel = (await rect(page, "panelRect"))!;
    const under = await zoneRect(page, "hand");
    expect(panel.width).toBe(size.width);
    expect(under!.y + under!.height).toBeLessThanOrEqual(panel.y + 1);
    for (const words of ["THW", "SCH"]) {
      const stat = await drawn(page, words);
      expect(stat, words).not.toBeNull();
      expect(stat!.y + stat!.height, words).toBeLessThanOrEqual(panel.y + 1);
    }

    await press(PAD.a);
    await interruptOpen(page);
    await press(PAD.x);
    await defenderAsked(page);
    await focusStop(page, `option:${hero}`, (way) => press(WAYS[way]));
    await press(PAD.a);
    await waitFor(() => rect(page, "confirmRect"), "CONFIRM");
    await press(PAD.start);
    await waitFor(async () => ((await facts(page)).asks !== "declareDefender" ? true : null), "defender declared");
    await waitFor(async () => {
      if (await rect(page, "continueRect")) return true;
      if (await rect(page, "resolveRect")) await press(PAD.x);
      else if (await rect(page, "answerRect")) await press(PAD.a);
      return null;
    }, "the recap");
    await press(PAD.a);
    await waitFor(async () => ((await activeScenes(page)).includes(SCENE) ? null : true), "the phase is closed");
    expect(await facts(page)).toMatchObject({ round: 2, phase: "player", asks: null });
    expect(errors).toEqual([]);
  });
