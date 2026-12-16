import { expect, test, type Page } from "@playwright/test";
import { pressAt, settle, waitFor } from "./helpers.js";
import { villainDebugRect } from "./overlay-helpers.js";
import { installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import type { Rect } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1342: the villain phase gave a boost card's Boost ability and a revealed card's attack no beat of their own.
 * With "Hold each encounter card" on (the default), the docked phase now stops on a boost card with a Boost ability
 * before it resolves (Tiger Shark: "Give the villain a tough status card"), with the card and its text and a Continue
 * button. The defend panel for an attack a card made (Stampede) shows that card and its text before the player picks a
 * defender, and the phase log says what happened after the hit (the stun) while the screen is held on it.
 *
 * Played from the `?screen=villain-card-attack` jump: a real Spider-Man game against Rhino and Masters of Evil.
 */

// The suite runs with motion off; the paced reveal is what holds a card.
test.use({ reducedMotion: "no-preference" });

const debug = <T>(page: Page, name: string): Promise<T | null> =>
  page.evaluate(
    (n) =>
      ((
        window as unknown as { __mcVillainPhaseDebug?: Record<string, (() => unknown) | undefined> }
      ).__mcVillainPhaseDebug?.[n]?.() ?? null) as never,
    name,
  );

const cardCode = (page: Page, instanceId: string): Promise<string | null> =>
  page.evaluate(async (id) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { game: { instances: Record<string, { cardId: string }> } | null } } };
    };
    return appSession().store.state.game?.instances[id]?.cardId ?? null;
  }, instanceId);

const press = async (page: Page, rect: Rect): Promise<void> => {
  await settle(page);
  await pressAt(page, rect.x + rect.width / 2, rect.y + rect.height / 2);
  await settle(page);
};

/** Picks "No defense" on the docked defend panel and confirms it. */
async function declineDefense(page: Page): Promise<void> {
  const ids = (await debug<string[]>(page, "defendOptionIds")) ?? [];
  const decline = await page.evaluate(
    (id) =>
      (
        window as unknown as { __mcVillainPhaseDebug?: { defendOptionRect?: (id: string) => Rect | null } }
      ).__mcVillainPhaseDebug?.defendOptionRect?.(id) ?? null,
    ids[0]!,
  );
  expect(decline, "the No defense option").not.toBeNull();
  await press(page, decline!);
  await press(page, (await villainDebugRect(page, "confirmRect"))!);
}

/**
 * Presses whatever moves the phase on (START, Let it resolve, ANSWER, Flip, Next card) until `until` says it is there,
 * never pressing Continue on a held boost card or confirming a defend: those are the spec's own steps.
 */
async function playUntil(page: Page, label: string, until: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (await until()) return;
    if ((await debug<string>(page, "heldBoostId")) !== null) throw new Error(`held on a boost card before ${label}`);
    let pressed = false;
    for (const name of ["startRect", "resolveRect", "answerRect", "flipRect", "nextRect"]) {
      const rect = await villainDebugRect(page, name);
      if (rect) {
        await press(page, rect);
        pressed = true;
        break;
      }
    }
    if (!pressed) await page.waitForTimeout(400);
  }
  throw new Error(`timed out waiting for ${label}`);
}

/**
 * A boost card's spotlight (#1388) plays over the panel first, waiting for the player under the default "Click to
 * continue": Enter sends it on, and the hold's Continue is the next press once it is gone.
 */
async function spotlightPlayed(page: Page): Promise<void> {
  const playing = (): Promise<boolean> =>
    page.evaluate(() => (window as { __mcBoostSpotlightDebug?: unknown }).__mcBoostSpotlightDebug != null);
  await waitFor(async () => ((await playing()) ? true : null), "the boost spotlight", 10_000);
  await page.keyboard.press("Enter");
  await waitFor(async () => ((await playing()) ? null : true), "the boost spotlight has played", 5_000);
}

test("issue #1342: a Boost ability gets its own stop, and the defend panel shows the card that made the attack", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({
        version: 1,
        villainAutoAdvance: "off",
        holdEncounterCards: true,
        flipEncounterCards: true,
        encounterSpotlight: "off",
      }),
    ),
  );
  await installWave6Helpers(page);
  await page.goto("/?screen=villain-card-attack");

  // Rhino's own attack: an ordinary activation, so no card strip on the defend panel.
  await playUntil(page, "Rhino's attack", async () => (await villainDebugRect(page, "confirmRect")) !== null);
  expect(await debug(page, "defendSourceId")).toBeNull();
  await declineDefense(page);

  // Tiger Shark turns up as the boost card. Its spotlight plays first (the held card is not published while it does,
  // so the panel under it cannot show the card early), then the phase stops on it, its Boost ability not yet resolved.
  await spotlightPlayed(page);
  const shark = await waitFor(() => debug<string>(page, "heldBoostId"), "the held boost card", 30_000);
  expect(await cardCode(page, shark)).toBe("01131");
  const villainTough = (): Promise<boolean> =>
    page.evaluate(async () => {
      const { appSession } = (await import("/src/session.ts")) as unknown as {
        appSession: () => {
          store: {
            state: {
              game: {
                villains: { instanceId: string }[];
                instances: Record<string, { statuses: { tough: number } }>;
              } | null;
            };
          };
        };
      };
      const game = appSession().store.state.game!;
      return (game.instances[game.villains[0]!.instanceId]?.statuses.tough ?? 0) > 0;
    });
  // The table's game: the replay's beat while the walkthrough is behind the engine (`__mcBoardDebug.tableGame`).
  const tableTough = (): Promise<boolean> =>
    page.evaluate(() => {
      type Game = { villains: { instanceId: string }[]; instances: Record<string, { statuses: { tough: number } }> };
      const game = (window as unknown as { __mcBoardDebug: { tableGame(): Game | null } }).__mcBoardDebug.tableGame();
      return game ? (game.instances[game.villains[0]!.instanceId]?.statuses.tough ?? 0) > 0 : false;
    });
  // The engine already resolved it (the whole phase is one burst); the screen is what waits: the table still draws
  // Rhino without Tough while the boost card is held.
  expect(await villainTough()).toBe(true);
  expect(await tableTough(), "the table shows Tough before Continue").toBe(false);
  const log = (await debug<string[]>(page, "logTexts")) ?? [];
  expect(
    log.some((line) => /tough/i.test(line)),
    "the tough status is not told before Continue",
  ).toBe(false);
  if (SHOT) await page.screenshot({ path: `${SHOT}/villain-boost-hold-${test.info().project.name}.png` });
  const next = await villainDebugRect(page, "nextRect");
  expect(next, "Continue on the held boost card").not.toBeNull();
  await press(page, next!);
  // Past the hold, the table catches up to the boost's effect.
  await waitFor(async () => ((await tableTough()) ? true : null), "Rhino tough on the table after Continue", 30_000);

  // Stampede's attack: the defend panel carries Stampede itself.
  await playUntil(page, "Stampede's attack", async () => (await debug<string>(page, "defendSourceId")) !== null);
  const source = (await debug<string>(page, "defendSourceId"))!;
  expect(await cardCode(page, source)).toBe("01106");
  const strip = await villainDebugRect(page, "defendSourceRect");
  const panel = await villainDebugRect(page, "panelRect");
  expect(strip!.y).toBeGreaterThanOrEqual(panel!.y);
  expect(strip!.y + strip!.height).toBeLessThanOrEqual(panel!.y + panel!.height);
  if (SHOT) await page.screenshot({ path: `${SHOT}/villain-defend-source-${test.info().project.name}.png` });
  await declineDefense(page);

  // Melter is this attack's boost card (Boost: exhaust each ally): its spotlight, another stop, then the hit and its stun.
  await spotlightPlayed(page);
  const melter = await waitFor(() => debug<string>(page, "heldBoostId"), "Melter held", 30_000);
  expect(await cardCode(page, melter)).toBe("01132");
  await press(page, (await villainDebugRect(page, "nextRect"))!);

  // Held at Stampede's end: the stun is the beat on screen, and the log says it.
  await waitFor(
    async () => ((await debug<string[]>(page, "logTexts")) ?? []).some((line) => /stunned/i.test(line)) || null,
    "the stun in the phase log",
    30_000,
  );
  expect(errors).toEqual([]);
});
