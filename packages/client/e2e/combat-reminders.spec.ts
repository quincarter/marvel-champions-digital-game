import { expect, test } from "@playwright/test";
import {
  activeScenes,
  clickFocus,
  findText,
  focusRect,
  installPageHelpers,
  isPhonePage,
  settle,
  waitFor,
} from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1424: the combat prompts remind the player what is about to happen before they commit.
 *
 * - An ally's basic attack on an enemy with Retaliate says so on the enemy's target tile, "Retaliate 1: Hawkeye takes 1
 *   damage" (and "and is defeated" when it is). The `retaliate-ally` dev fixture is the attackers game (Captain Marvel
 *   against Rhino with three ready allies) with a Whiplash engaged (`store/dev-combat-reminders-game.ts`).
 * - A "when you attack" interrupt's choose-an-enemy pick marks the enemy under attack with what the attack will do to
 *   it, "Being attacked: 2 damage". The `sidearm-attack` fixture is Winter Soldier attacking Shocker with S.H.I.E.L.D.
 *   Sidearm taken: Shocker and Rhino on offer.
 *
 * The defense reminders and the Backflip tag on the defend panel are proved against real engine games in
 * `view/combat-reminders.test.ts`.
 */
test("an ally's attack target picker warns of the enemy's Retaliate", async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=retaliate-ally");
  await waitFor(() => focusRect(page, "basic:attack"), "the action bar", 120_000);
  await settle(page, { quietMs: 600, maxMs: 6000 });
  await clickFocus(page, "basic:attack");

  // Three allies are ready besides the hero, so the table first asks who attacks: an ally does.
  const ally = await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            game?: {
              players: { playArea: string[] }[];
              instances: Record<string, { cardId: string; exhausted: boolean }>;
            };
          };
        };
      };
    };
    const game = appSession().store.state.game!;
    // Maria Hill, Spider-Woman, Hawkeye, Mockingbird: the starter deck's cheaper allies (`dev-attackers-game.ts`).
    const allies = new Set(["01067", "01011", "01066", "01083"]);
    return (
      game.players[0]!.playArea.find(
        (id) => allies.has(game.instances[id]!.cardId) && !game.instances[id]!.exhausted,
      ) ?? null
    );
  });
  expect(ally, "an ally in play").not.toBeNull();
  const who = await waitFor(
    async () =>
      (await focusRect(page, `source:${ally}`)) ??
      ((await findText(page, "LEGAL TARGET", "Board")).length > 0 ? "panel" : null),
    "who attacks, or the target picker",
    15_000,
  );
  if (who !== "panel") await clickFocus(page, `source:${ally}`);
  await waitFor(
    async () => ((await findText(page, "LEGAL TARGET", "Board")).length > 0 ? true : null),
    "the target picker",
    15_000,
  );
  await settle(page, { quietMs: 600, maxMs: 6000 });

  // Whiplash has Retaliate 1; Rhino has none, so exactly one tile carries the warning, with its "!" so it is not colour
  // only.
  const warned = (await findText(page, "Retaliate 1:", "Board")).filter((match) =>
    /^! Retaliate 1: .+ takes 1 damage( and is defeated)?$/.test(match.text.trim()),
  );
  expect(warned, "the Retaliate warning on Whiplash's tile").toHaveLength(1);

  const name = `combat-reminders-retaliate-${isPhonePage(page) ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });
  expect(errors).toEqual([]);
});

test("a when-you-attack pick marks the enemy being attacked with what the attack will do", async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=sidearm-attack");
  await waitFor(
    async () => ((await activeScenes(page)).includes("ChoiceOverlay") ? true : null),
    "S.H.I.E.L.D. Sidearm's choose-an-enemy sheet",
    120_000,
  );
  await settle(page, { quietMs: 600, maxMs: 6000 });

  // Winter Soldier's basic attack deals 2 to Shocker (3 hit points): the mark says so on Shocker's option only. A narrow
  // tile (a phone's) says it in a shorter wording, "Attacked: 2 dmg" or "Attacked", rather than an ellipsis that would cut the
  // number from its unit.
  const wordings = ["Being attacked", "Attacked"];
  const found = (await Promise.all(wordings.map((words) => findText(page, words, "ChoiceOverlay")))).flat();
  expect(found, "the attacked Shocker's mark, on Shocker's option only").toHaveLength(1);
  expect(found[0]!.text).toMatch(/^(Being attacked: 2|Attacked: 2 dmg|Attacked$)/);

  const name = `combat-reminders-attacked-${isPhonePage(page) ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });
  expect(errors).toEqual([]);
});
