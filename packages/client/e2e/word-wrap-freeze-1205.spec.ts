import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { activeScenes, findText, pressAt, settle, waitFor } from "./helpers.js";
import { villainDebugRect } from "./overlay-helpers.js";
import { installWave6Helpers } from "./wave6-helpers-a.js";
import { openApp, type Rect } from "./wave6-helpers-b.js";
import { SHOT, boardUp } from "./x-men-helpers.js";

/**
 * Issue #1205: the game froze while declaring a defender, in Spanish, in the desktop app at 1366x697. The report's
 * snapshot held "wordWrapWidth < a single character", thrown by Phaser out of the board's redraw during a tween: a
 * label laid out narrower than one letter mid-resize. The frame guard dropped the tween and the table was left half
 * drawn, with no option to press. The game is the reporter's own (Magneto vs Unus in the Age of Apocalypse campaign,
 * seed 748089141), replayed from the issue to round 4's villain phase, where Unus attacks.
 */

const REPLAY_FILE = fileURLToPath(new URL("./fixtures/issue-1205-replay.json", import.meta.url));

interface Replay {
  config: unknown;
  commands: { playerId: string; command: unknown }[];
}

// The report's conditions: motion on (the panels resize over a tween) and the game in Spanish.
test.use({ reducedMotion: "no-preference", locale: "es-ES" });

/** Every error the frame guard and its nets recorded: a throw mid-redraw leaves the table half drawn. */
const recordedErrors = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    const { recentErrors } = (await import("/src/ui/error-log.ts")) as unknown as {
      recentErrors: () => readonly { message: string; where: string }[];
    };
    return recentErrors().map((error) => `${error.where}: ${error.message}`);
  });

/** Where the defend panel draws one option (`decline` is No defense). */
const defendRect = (page: Page, optionId: string): Promise<Rect | null> =>
  page.evaluate(
    (id) =>
      (
        window as unknown as { __mcVillainPhaseDebug?: { defendOptionRect?: (id: string) => Rect | null } }
      ).__mcVillainPhaseDebug?.defendOptionRect?.(id) ?? null,
    optionId,
  );

const pendingChoiceId = (page: Page): Promise<string | null> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { game?: { pendingChoice?: { choiceId: string } | null } } } };
    };
    return appSession().store.state.game?.pendingChoice?.choiceId ?? null;
  });

const pendingKind = (page: Page): Promise<string | null> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { game?: { pendingChoice?: { prompt: { kind: string } } | null } } } };
    };
    return appSession().store.state.game?.pendingChoice?.prompt.kind ?? null;
  });

test("declaring a defender in Spanish at 1366x697 never throws out of the board's redraw", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "the report's window is a desktop one");
  test.setTimeout(180_000);
  const replay = JSON.parse(readFileSync(REPLAY_FILE, "utf8")) as Replay;
  await page.setViewportSize({ width: 1366, height: 697 });
  // The suite's own settings (auto-advance on, no held encounter cards), in Spanish.
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({
        version: 1,
        boostSpotlight: "auto",
        boostSpotlightTime: "1.5s",
        encounterSpotlight: "off",
        cardLanguage: "es",
        villainAutoAdvance: "on",
        flipEncounterCards: false,
        holdEncounterCards: false,
      }),
    ),
  );
  await installWave6Helpers(page);
  await openApp(page);
  await page.evaluate(async (game) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { start: (c: unknown) => Promise<void>; dispatch: (c: unknown) => Promise<unknown> } };
    };
    const store = appSession().store;
    await store.start(game.config);
    // Every command but the last, the end of round 4's turn: the Board ends it, so its villain phase plays on screen.
    for (const { command } of game.commands.slice(0, -1)) await store.dispatch(command);
    const scenes = (
      window as unknown as {
        __mcGame: {
          scene: {
            getScenes: (a: boolean) => { sys: { settings: { key: string } } }[];
            stop: (k: string) => void;
            start: (k: string) => void;
          };
        };
      }
    ).__mcGame.scene;
    for (const s of scenes.getScenes(true)) scenes.stop(s.sys.settings.key);
    scenes.start("Board");
  }, replay);
  await boardUp(page);

  await page.evaluate(async (last) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { dispatch: (c: unknown) => Promise<unknown> } };
    };
    await appSession().store.dispatch(last);
  }, replay.commands.at(-1)!.command);

  // The villain phase plays out to Unus's attack and stops on the defender choice.
  await waitFor(
    async () => ((await pendingKind(page)) === "declareDefender" ? true : null),
    "Unus's attack asks for a defender",
    60_000,
  );
  await settle(page, { quietMs: 1500, maxMs: 15_000 });
  if (SHOT) await page.screenshot({ path: `${SHOT}/issue-1205-defender.png` });

  expect(await recordedErrors(page)).toEqual([]);
  expect(await activeScenes(page)).toContain("Board");

  // The choice the report could not answer: pick no defense and confirm, and the attack goes on.
  const unusAttack = await pendingChoiceId(page);
  const decline = await waitFor(() => defendRect(page, "decline"), "the No defense option", 10_000);
  await pressAt(page, decline.x + decline.width / 2, decline.y + decline.height / 2);
  await waitFor(
    async () => ((await findText(page, "Sin defensa ✓", "VillainPhaseOverlay")).length > 0 ? true : null),
    "No defense picked",
    10_000,
  );
  const confirm = (await villainDebugRect(page, "confirmRect"))!;
  await pressAt(page, confirm.x + confirm.width / 2, confirm.y + confirm.height / 2);
  await waitFor(
    async () => ((await pendingChoiceId(page)) !== unusAttack ? true : null),
    "Unus's attack moves on",
    15_000,
  );
  expect(await recordedErrors(page)).toEqual([]);
});
