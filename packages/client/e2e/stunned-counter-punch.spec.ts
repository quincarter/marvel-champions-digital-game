import { expect, test } from "@playwright/test";
import { activeScenes, clickText, findText, installPageHelpers, settle, waitFor } from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";

/**
 * Issue #1591: a stunned hero who picks Counter-Punch in the response window after defending is warned first, as a
 * play from the hand is (#1589): the stunned card would cancel it once paid for (RRG 1.8 "Labeled Ability", p. 26).
 * The `stunned-counter-punch` dev fixture opens on that window (`store/dev-stunned-counter-punch-game.ts`). Cancel keeps
 * the choice sheet; Pay anyway plays Counter-Punch, which deals Rhino nothing and spends the stunned card.
 */

interface Snapshot {
  readonly window: boolean;
  readonly stunned: number;
  readonly rhinoDamage: number;
}

async function snapshot(page: import("@playwright/test").Page): Promise<Snapshot> {
  return page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            game?: {
              activeVillainId: string;
              players: { identity: { instanceId: string } }[];
              instances: Record<string, { cardId: string; damage: number; statuses: { stunned: number } }>;
              pendingChoice: {
                prompt: { kind: string };
                options: { ref: { kind: string; instanceId?: string } }[];
              } | null;
            };
          };
        };
      };
    };
    const game = appSession().store.state.game!;
    const choice = game.pendingChoice;
    return {
      window:
        choice?.prompt.kind === "chooseTriggers" &&
        choice.options.some(
          (option) => option.ref.kind === "ability" && game.instances[option.ref.instanceId!]?.cardId === "01077",
        ),
      stunned: game.instances[game.players[0]!.identity.instanceId]!.statuses.stunned,
      rhinoDamage: game.instances[game.activeVillainId]!.damage,
    };
  });
}

test("a stunned hero is warned before Counter-Punch in the defend window", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=stunned-counter-punch");
  await waitFor(
    async () => ((await activeScenes(page)).includes("ChoiceOverlay") ? true : null),
    "the response window's sheet",
    120_000,
  );
  await settle(page, { quietMs: 600, maxMs: 6000 });
  const before = await snapshot(page);
  expect(before.window).toBe(true);
  expect(before.stunned).toBe(1);

  const pickCounterPunch = async () => {
    if ((await findText(page, "SELECTED 1", "ChoiceOverlay")).length === 0)
      await clickText(page, "COUNTER-PUNCH", { sceneKey: "ChoiceOverlay", minY: 300 });
    await clickText(page, "CONFIRM", { sceneKey: "ChoiceOverlay" });
    await waitFor(
      async () => ((await activeScenes(page)).includes("EndTurnConfirmOverlay") ? true : null),
      "the stunned warning",
      15_000,
    );
  };

  await pickCounterPunch();
  expect((await findText(page, "IS STUNNED", "EndTurnConfirmOverlay")).length).toBeGreaterThan(0);
  await clickText(page, "CANCEL", { sceneKey: "EndTurnConfirmOverlay" });
  await waitFor(
    async () => ((await activeScenes(page)).includes("EndTurnConfirmOverlay") ? null : true),
    "the warning closed",
    15_000,
  );
  // Backed out: nothing was paid, and the window is still open on the sheet.
  expect(await snapshot(page)).toEqual(before);
  expect(await activeScenes(page)).toContain("ChoiceOverlay");

  await pickCounterPunch();
  await clickText(page, "PAY ANYWAY", { sceneKey: "EndTurnConfirmOverlay" });
  const after = await waitFor(
    async () => {
      const now = await snapshot(page);
      return now.stunned === 0 ? now : null;
    },
    "Counter-Punch played and the stunned card spent",
    30_000,
  );
  expect(after.rhinoDamage).toBe(before.rhinoDamage);
  expect(errors).toEqual([]);
});
