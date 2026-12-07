import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { findText, pressAt, settle, waitFor } from "./helpers.js";
import { villainDebugRect } from "./overlay-helpers.js";
import { installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import { openApp, type Rect } from "./wave6-helpers-b.js";
import { SHOT, boardUp } from "./x-men-helpers.js";

/**
 * Issue #1251: Spider-Man 2099's cost line wrapped ("Exhausts Spider-Man / 2099.") and pushed "DEFEATED AT 3+" past
 * the bottom of its option card in the docked defend panel. The damage headline now shrinks to make room, and a card
 * still too short with the headline at its floor falls back to the dense shape. Whatever the size, every line an
 * option draws stays inside its card.
 *
 * The game is the reporter's own (Taskmaster on Expert, Hawkeye, Spider-Woman and Ant-Man), replayed to round 9's
 * villain phase and walked to Taskmaster's attack on Spider-Woman, so the panel is the docked one the report shows.
 */

const REPLAY = JSON.parse(
  readFileSync(new URL("../src/view/fixtures/issue-1251-replay.json", import.meta.url), "utf8"),
) as { readonly config: unknown; readonly commands: readonly { readonly command: unknown }[] };

/**
 * The commands before the reporter ended round 9's player phase (the next is the end of the last turn). The fixture
 * answers Jessica Drew's look with one deck choice since #1289 (it was an option, then a player), so it holds one
 * command fewer than the reporter's log.
 */
const BEFORE_VILLAIN_PHASE = 416;

// The reporter's desktop, the tablets both ways, and the sizes whose option cards come out at 87-89px, where the
// threshold ran off the card even with the headline at its floor (#1283 review). Narrower than about 580px the attack
// opens on the full choice sheet instead.
const SIZES: readonly (readonly [number, number])[] = [
  [1536, 960],
  [1180, 820],
  [820, 1180],
  [1280, 660],
  [740, 940],
  [660, 940],
  [820, 940],
  [580, 940],
];

const debug = <T>(page: Page, name: string, ...args: unknown[]): Promise<T | null> =>
  page.evaluate(
    ([n, a]) => {
      const dbg = (window as unknown as { __mcVillainPhaseDebug?: Record<string, (...x: unknown[]) => unknown> })
        .__mcVillainPhaseDebug;
      return (dbg?.[n as string]?.(...(a as unknown[])) ?? null) as never;
    },
    [name, args] as const,
  );

/** Plays `REPLAY.commands` from index `from` on. A refused command fails here, naming its fixture index and the store's
 * error, so an engine change that shifts the replay reads as one, not as a UI timeout. */
const dispatch = (page: Page, from: number, to?: number): Promise<void> =>
  page.evaluate(
    async ({ list, start }) => {
      const { appSession } = (await import("/src/session.ts")) as unknown as {
        appSession: () => {
          store: { dispatch: (c: unknown) => Promise<unknown>; state: { error: string | null } };
        };
      };
      const store = appSession().store;
      for (const [i, { command }] of list.entries()) {
        if ((await store.dispatch(command)) === false) {
          throw new Error(
            `replay command ${start + i} was refused (${store.state.error ?? "no store error"}): ${JSON.stringify(command)}`,
          );
        }
      }
    },
    { list: REPLAY.commands.slice(from, to), start: from } as never,
  );

test("issue #1251: every line of a defend option stays inside its card, at every size", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = trackErrors(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, villainAutoAdvance: "off", flipEncounterCards: false, holdEncounterCards: false }),
    ),
  );
  await installWave6Helpers(page);
  await openApp(page);
  await page.evaluate(
    async ({ config, commands }) => {
      const { appSession } = (await import("/src/session.ts")) as unknown as {
        appSession: () => {
          store: {
            start: (c: unknown) => Promise<void>;
            dispatch: (c: unknown) => Promise<unknown>;
            state: { error: string | null };
          };
        };
      };
      const store = appSession().store;
      await store.start(config);
      for (const [i, { command }] of commands.entries()) {
        if ((await store.dispatch(command)) === false) {
          throw new Error(
            `replay command ${i} was refused (${store.state.error ?? "no store error"}): ${JSON.stringify(command)}`,
          );
        }
      }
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
    },
    { config: REPLAY.config, commands: REPLAY.commands.slice(0, BEFORE_VILLAIN_PHASE) } as never,
  );
  await boardUp(page);

  // The villain phase only collects its beats while the Board is up: end the last turn here, start the phase, play the
  // reporter's choices up to the attack, and answer it.
  await dispatch(page, BEFORE_VILLAIN_PHASE, BEFORE_VILLAIN_PHASE + 1);
  const start = await waitFor(() => villainDebugRect(page, "startRect"), "START VILLAIN PHASE", 30_000);
  await settle(page);
  await pressAt(page, start.x + start.width / 2, start.y + start.height / 2);
  await settle(page);
  await dispatch(page, BEFORE_VILLAIN_PHASE + 1);
  await waitFor(
    async () => {
      const answer = await villainDebugRect(page, "answerRect");
      if (answer) {
        await settle(page);
        await pressAt(page, answer.x + answer.width / 2, answer.y + answer.height / 2);
        await settle(page);
      }
      const options = await debug<string[]>(page, "defendOptionIds");
      return options && options.length === 5 ? options : null;
    },
    "the defend panel on Taskmaster's attack",
    30_000,
  );

  let checked = 0;
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await settle(page, { quietMs: 600, maxMs: 4000 });
    const ids = await debug<string[]>(page, "defendOptionIds");
    // A size where the attack opens on the full choice sheet instead of the docked panel has no option cards here.
    if (!ids || ids.length === 0) continue;
    const texts = await findText(page, "", "VillainPhaseOverlay");
    let thresholds = 0;
    for (const id of ids) {
      const card = await debug<Rect>(page, "defendOptionRect", id);
      if (!card) continue;
      // Every line whose top-left corner is on the card, so a line that runs off the bottom is still counted.
      const mine = texts.filter((t) => {
        const left = t.x - t.w / 2;
        const top = t.y - t.h / 2;
        return left >= card.x - 1 && left <= card.x + card.width && top >= card.y - 1 && top <= card.y + card.height;
      });
      for (const t of mine) {
        const where = `${width}x${height}: "${t.text}" on option ${id} (${Math.round(card.height)}px tall)`;
        expect.soft(t.x + t.w / 2, where).toBeLessThanOrEqual(card.x + card.width + 1);
        expect.soft(t.y + t.h / 2, where).toBeLessThanOrEqual(card.y + card.height + 1);
      }
      // The HP left is said whole too: every option here has a range, and its "→ n LEFT" end is never cut.
      expect
        .soft(mine.map((t) => t.text.replace(/\s+/g, " ")).join(" | "), `${width}x${height}: HP on option ${id}`)
        .toMatch(/→ \d+(–\d+)? LEFT/);
      if (mine.some((t) => /DEFEATED AT \d+\+/.test(t.text))) thresholds += 1;
    }
    // Each defense value is said whole, whatever a long name gives up: Spider-Woman's DEF 3 and Hawkeye's DEF 5.
    const said = texts.map((t) => t.text.replace(/\s+/g, " ")).join(" | ");
    for (const def of ["DEF 3.", "DEF 5."]) expect.soft(said, `${width}x${height}: ${def}`).toContain(def);
    // Spider-Man 2099 and Elektra both fall to 3 damage.
    expect.soft(thresholds, `${width}x${height}: both defeat thresholds are on their cards`).toBe(2);
    if (SHOT) await page.screenshot({ path: `${SHOT}/issue-1251-defend-${width}x${height}.png` });
    checked += 1;
  }
  expect(checked, "at least one size docks the defend panel").toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
