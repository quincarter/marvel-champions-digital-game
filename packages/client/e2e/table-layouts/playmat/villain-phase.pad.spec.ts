import { expect, test } from "@playwright/test";
import { activeScenes, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { PAD, installPad, padTap, padWake } from "../../pad-e2e-helpers.js";
import { gameFacts } from "../../wave6-helpers-b.js";
import { openGame, PAD_SIZES, sizeName } from "./helpers.js";
import {
  SCENE,
  defenderAsked,
  facts,
  focusStop,
  inspecting,
  interruptOpen,
  manualPhase,
  phaseFocus,
  rect,
  shown,
  toStart,
} from "./villain-helpers.js";

/** The same villain phase as `villain-phase.spec.ts`, with a pad alone once it has started (#659). */

// The last is a window too narrow for the panel beside the table: the phase docks along its foot.
// So does a tablet's at the Tablet density.
for (const [size, density] of [
  ...[...PAD_SIZES, { width: 800, height: 620 }].map((one) => [one, null] as const),
  [{ width: 1180, height: 820 }, "tablet"] as const,
])
  test(`a villain phase by pad alone${sizeName(size)}${density ? " at the Tablet density" : ""}`, async ({ page }) => {
    if (size) await page.setViewportSize(size);
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await installPad(page);
    await manualPhase(page, density ? { tableDensity: density } : {});
    await openGame(page);
    await toStart(page);
    await padWake(page);
    const before = await facts(page);
    await page.waitForTimeout(1500);
    expect(await facts(page), "nothing moves while START waits").toEqual(before);

    const press = async (button: number) => {
      await settle(page);
      await padTap(page, button);
    };
    await press(PAD.a);
    await interruptOpen(page);
    const asked = await facts(page);
    // X is the other answer: let it resolve.
    await press(PAD.x);
    await waitFor(async () => ((await facts(page)).asks === "declareDefender" ? true : null), "let it resolve");
    expect((await facts(page)).hand, "nothing was drawn").toBe(asked.hand);

    await defenderAsked(page);
    expect(await phaseFocus(page), "the ring is on the question").toBe("option:decline");
    const hero = await gameFacts<string>(page, "(s) => s.game.players[0].identity.instanceId");
    const ways = { up: PAD.up, down: PAD.down, left: PAD.left, right: PAD.right } as const;
    const picking = await facts(page);
    await focusStop(page, `option:${hero}`, (way) => press(ways[way]));
    expect(await facts(page), "moving the ring picks nothing").toEqual(picking);
    await press(PAD.a);
    await shown(page, "confirmRect");
    expect((await facts(page)).asks).toBe("declareDefender");
    await press(PAD.start);
    await waitFor(async () => ((await facts(page)).asks !== "declareDefender" ? true : null), "defender declared");
    expect(await inspecting(page)).toBe(false);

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
