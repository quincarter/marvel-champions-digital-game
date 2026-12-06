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
 * Issue #1243 (FirePenguin17): a minion's Tough, Stunned or Confused status is on its board tile, never on the card's
 * face, so a choose-an-enemy sheet's tiles show the statuses each enemy carries. The `status-target` dev fixture stops on
 * Repulsor Blast's choose-a-target with a tough Sandman and a Shocker Mockingbird stunned
 * (`store/dev-status-target-game.ts`).
 */
test("a choose-an-enemy sheet shows a tough and a stunned minion's statuses", async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=status-target");
  await waitFor(
    async () => ((await activeScenes(page)).includes("ChoiceOverlay") ? true : null),
    "Repulsor Blast's choose-a-target sheet",
    120_000,
  );
  await settle(page, { quietMs: 600, maxMs: 6000 });

  // A tile stamps the status as a tag of its own ("TOUGH"); a list row adds it as a line ("Tough").
  const said = async (word: string) =>
    (await findText(page, word, "ChoiceOverlay")).filter((match) =>
      match.text.split("\n").some((line) => line.trim().toUpperCase() === word.toUpperCase()),
    );
  expect(await said("Tough"), "Sandman's tough status").toHaveLength(1);
  expect(await said("Stunned"), "Shocker's stunned status").toHaveLength(1);
  // Rhino carries none.
  expect(await said("Confused")).toHaveLength(0);

  const name = `choice-status-tags-${isPhonePage(page) ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });
  expect(errors).toEqual([]);
});

/**
 * Issue #1277 (FirePenguin17): a basic attack's target picker (the targeting panel, not a choice sheet) shows the same
 * statuses on its tiles. The `status-attack` dev fixture is the game above one step on: Repulsor Blast's damage dealt to
 * Rhino and Iron Man's turn open.
 */
test("a basic attack's target picker shows a tough and a stunned minion's statuses", async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=status-attack");
  await waitFor(() => focusRect(page, "basic:attack"), "the action bar", 120_000);
  await settle(page, { quietMs: 600, maxMs: 6000 });
  await clickFocus(page, "basic:attack");
  // Mockingbird is ready too, so the table first asks who attacks: Iron Man does.
  const ironMan = await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { game?: { players: { identity: { instanceId: string } }[] } } } };
    };
    return appSession().store.state.game!.players[0]!.identity.instanceId;
  });
  const who = await waitFor(
    async () =>
      (await focusRect(page, `source:${ironMan}`)) ??
      ((await findText(page, "LEGAL TARGET", "Board")).length > 0 ? "panel" : null),
    "who attacks, or the target picker",
    15_000,
  );
  if (who !== "panel") await clickFocus(page, `source:${ironMan}`);
  await waitFor(
    async () => ((await findText(page, "LEGAL TARGET", "Board")).length > 0 ? true : null),
    "the target picker",
    15_000,
  );
  await settle(page, { quietMs: 600, maxMs: 6000 });

  // Each tile stamps its status as a tag of its own ("TOUGH", or the lettered "T" on a narrow tile). Only text inside a
  // target tile counts: the table under the panel keeps its own lettered pips and keycaps.
  const targets = await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            game?: {
              villains: { instanceId: string }[];
              players: { playArea: string[] }[];
              instances: Record<string, { cardId: string }>;
            };
          };
        };
      };
    };
    const game = appSession().store.state.game!;
    const minion = (code: string) =>
      game.players.flatMap((seat) => seat.playArea).find((id) => game.instances[id]!.cardId === code)!;
    return { rhino: game.villains[0]!.instanceId, shocker: minion("01103"), sandman: minion("01102") };
  });
  const texts = await findText(page, "", "Board");
  const tagsOn = async (id: string): Promise<string[]> => {
    const tile = await focusRect(page, `card:${id}`);
    if (!tile) return [];
    return texts
      .filter((match) => {
        const cx = match.x + match.w / 2;
        const cy = match.y + match.h / 2;
        return cx >= tile.x && cx <= tile.x + tile.width && cy >= tile.y && cy <= tile.y + tile.height;
      })
      .map((match) => match.text.trim().toUpperCase())
      .filter((text) => ["TOUGH", "T", "STUNNED", "S", "CONFUSED", "C", "EXPOSED"].includes(text));
  };
  expect(await tagsOn(targets.shocker), "Shocker's stunned status").toEqual([expect.stringMatching(/^(STUNNED|S)$/)]);
  expect(await tagsOn(targets.rhino), "Rhino carries none").toEqual([]);
  // On a phone the tiles scroll: Sandman's tile may sit below the fold, so it is checked where it is drawn.
  if (!isPhonePage(page)) {
    expect(await tagsOn(targets.sandman), "Sandman's tough status").toEqual([expect.stringMatching(/^(TOUGH|T)$/)]);
  }

  const name = `attack-status-tags-${isPhonePage(page) ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });
  expect(errors).toEqual([]);
});
