import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { findText, focusRect, settle, waitFor } from "./helpers.js";
import { installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { SHOT, boardUp, facts, press } from "./x-men-helpers.js";

/**
 * Issue #1441: the reporter's SP//dr (Peni Parker) started round 8 exhausted, from Inherited Burden's "Exhaust Peni
 * Parker" in round 7's villain phase, so Recover was greyed and said nothing; they changed form instead and Undo would
 * not take it back. Now a press on the greyed Recover says why, and Undo takes back the change of form.
 *
 * The game is the reporter's own, replayed to the start of their round 8 turn.
 */

const REPLAY = JSON.parse(
  readFileSync(new URL("../src/view/fixtures/issue-1441-replay.json", import.meta.url), "utf8"),
) as { readonly config: unknown; readonly commands: readonly { readonly command: unknown }[] };

/** Every command before the reporter's change of form (then Aunt May & Uncle Ben). */
const AT_TURN_START = REPLAY.commands.length - 2;

test("issue #1441: a greyed Recover says why, and Undo takes back SP//dr's change of form", async ({ page }, info) => {
  test.setTimeout(240_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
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
          throw new Error(`replay command ${i} was refused (${store.state.error ?? "no store error"})`);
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
    { config: REPLAY.config, commands: REPLAY.commands.slice(0, AT_TURN_START) } as never,
  );
  await boardUp(page);
  const peniForm = () =>
    facts(page, (g) => g.players.find((p: { playerId: string }) => p.playerId === "p2").identity.form);
  expect(await peniForm()).toBe("alterEgo");

  // The greyed Recover answers a press with its reason.
  const recover = await waitFor(() => focusRect(page, "basic:recover"), "the Recover control", 15_000);
  await press(page, phone, recover.x + recover.width / 2, recover.y + recover.height / 2);
  await settle(page, { quietMs: 200, maxMs: 1000 });
  const why = await waitFor(
    async () => (await findText(page, "alter-ego is exhausted", "Board"))[0] ?? null,
    "Recover's reason",
    5_000,
  );
  expect(why.text).toMatch(/normally readies at the end of the player phase/);
  expect(await peniForm()).toBe("alterEgo");
  if (SHOT) await page.screenshot({ path: `${SHOT}/spdr-recover-why-${info.project.name}.png` });

  // Changing form to SP//dr, then Undo, puts Peni Parker back.
  const flip = await waitFor(() => focusRect(page, "basic:changeForm"), "the flip control", 15_000);
  await press(page, phone, flip.x + flip.width / 2, flip.y + flip.height / 2);
  await waitFor(async () => ((await peniForm()) === "hero" ? true : null), "SP//dr in hero form", 15_000);
  await settle(page, { quietMs: 300, maxMs: 2000 });
  if (SHOT) await page.screenshot({ path: `${SHOT}/spdr-flipped-undo-${info.project.name}.png` });

  // In hero form both Recover and Flip are greyed: tapping one then the other leaves only the latest reason up
  // (#1444 review: a phone tap's plate outlived its touch and stacked under the next one).
  const reasonOf = async (action: string): Promise<string> => {
    const mark = await page.evaluate(
      (a) =>
        (
          window as unknown as {
            __mcBoardDebug: { basicButton: (x: string) => { enabled: boolean; reason: string | null } | null };
          }
        ).__mcBoardDebug.basicButton(a),
      action,
    );
    expect(mark?.enabled, `${action} is greyed in hero form`).toBe(false);
    return mark!.reason!.slice(1);
  };
  const recoverWhy = await reasonOf("recover");
  const flipWhy = await reasonOf("changeForm");
  const shown = async (text: string): Promise<boolean> => (await findText(page, text, "Board")).length > 0;
  for (const [key, mine, other] of [
    ["basic:recover", recoverWhy, flipWhy],
    ["basic:changeForm", flipWhy, recoverWhy],
  ] as const) {
    const rect = (await focusRect(page, key))!;
    await press(page, phone, rect.x + rect.width / 2, rect.y + rect.height / 2);
    await settle(page, { quietMs: 200, maxMs: 1000 });
    await waitFor(async () => ((await shown(mine)) ? true : null), `${key}'s reason`, 5_000);
    expect(await shown(other), `only ${key}'s reason is up`).toBe(false);
  }
  const undo = await waitFor(() => focusRect(page, "undo"), "the Undo control", 10_000);
  await press(page, phone, undo.x + undo.width / 2, undo.y + undo.height / 2);
  await waitFor(async () => ((await peniForm()) === "alterEgo" ? true : null), "Peni Parker back", 15_000);
  expect(errors).toEqual([]);
});
