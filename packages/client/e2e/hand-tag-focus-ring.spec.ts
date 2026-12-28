import { expect, test, type Page } from "@playwright/test";
import { focusRect, settle, waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";
import { boardUp } from "./x-men-helpers.js";

/**
 * Issue #1126: on a phone, What Doesn't Kill Me's "nothing to heal" tag wrapped to two lines, and the keyboard / pad
 * focus ring on the card hid the line on its top edge. The tag now fits one line where a smaller size does, and the
 * ring on a hand card is drawn under the hand's tag layer. Ghost-Spider in hero form, exhausted, with no damage, two
 * What Doesn't Kill Me (27016) and Bait and Switch (27013) stacked into the opening hand.
 */

interface TagOrder {
  readonly ring: number;
  readonly tagLayer: number;
  readonly tags: readonly (readonly string[])[];
}

const tagOrder = (page: Page): Promise<TagOrder> =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { handTagOrder(): TagOrder } }).__mcBoardDebug.handTagOrder(),
  );

const focusedKey = (page: Page): Promise<string | null> =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { focusedKey(): string | null } }).__mcBoardDebug.focusedKey(),
  );

test("the focus ring on a hand card stays under its tag, and NOTHING TO HEAL fits one line, and the notes switch off", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openApp(page);
  const healCards = await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          start: (c: unknown) => Promise<void>;
          dispatch: (c: unknown) => Promise<unknown>;
          state: {
            game: {
              pendingChoice?: { playerId: string; choiceId: string } | null;
              players: { playerId: string; hand: string[]; identity: { form: string; instanceId: string } }[];
              instances: Record<string, { cardId: string }>;
              villains: { instanceId: string }[];
            };
          };
        };
      };
    };
    const store = appSession().store;
    await store.start({
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "ghost-spider" }],
      seed: 1126,
      stack: { players: { 0: ["27016", "27016", "27013"] } },
    });
    for (let i = 0; i < 6; i++) {
      const choice = store.state.game.pendingChoice;
      if (!choice) break;
      await store.dispatch({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: [],
      });
    }
    const me = store.state.game.players[0]!;
    if (me.identity.form !== "hero") await store.dispatch({ type: "changeForm", playerId: me.playerId });
    // What Doesn't Kill Me reads NO TARGET while the hero is ready (#1473), so exhaust Ghost-Spider with a basic
    // attack on Rhino: then only the missing damage holds it back, and the tag reads NOTHING TO HEAL.
    await store.dispatch({
      type: "basicAttack",
      playerId: me.playerId,
      attackerInstanceId: me.identity.instanceId,
      targetInstanceId: store.state.game.villains[0]!.instanceId,
    });
    for (let i = 0; i < 4; i++) {
      const choice = store.state.game.pendingChoice;
      if (!choice) break;
      await store.dispatch({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: [],
      });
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
    const game = store.state.game;
    return game.players[0]!.hand.filter((id) => game.instances[id]!.cardId === "27016");
  });
  expect(healCards).toHaveLength(2);
  await boardUp(page);

  // Keyboard focus onto the first What Doesn't Kill Me.
  const target = `card:${healCards[0]}`;
  await waitFor(
    async () => {
      if ((await focusedKey(page)) === target) return true;
      await page.keyboard.press((await focusedKey(page)) === null ? "ArrowDown" : "ArrowRight");
      await settle(page, { quietMs: 100, maxMs: 600 });
      return null;
    },
    "focus lands on What Doesn't Kill Me",
    30000,
  );

  const order = await tagOrder(page);
  expect(order.ring, "the focus ring is drawn").toBeGreaterThanOrEqual(0);
  expect(order.tagLayer, "the hand's tags have their own layer").toBeGreaterThanOrEqual(0);
  expect(order.ring, "the ring is under the tag layer").toBeLessThan(order.tagLayer);
  const healTags = order.tags.filter((lines) => lines.join(" ").replace(/\s+/g, " ").trim() === "NOTHING TO HEAL");
  expect(healTags, "both copies carry the tag").toHaveLength(2);
  // Both e2e viewports (390 and 1440 wide) have room for it on one line.
  for (const lines of healTags) expect(lines).toHaveLength(1);

  // "Notes on hand cards" off in Settings takes the notes away and leaves the cards; on again brings them back (#659).
  const notes = async (on: boolean): Promise<void> => {
    await page.evaluate(async (handCardNotes) => {
      const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { settings: object } };
      const session = appSession();
      session.settings = { ...session.settings, handCardNotes };
    }, on);
    await settle(page);
  };
  await notes(false);
  await waitFor(async () => ((await tagOrder(page)).tags.length === 0 ? true : null), "the notes are gone", 10_000);
  expect(await focusRect(page, target), "the card is still in hand").not.toBeNull();
  await notes(true);
  await waitFor(async () => ((await tagOrder(page)).tags.length >= 2 ? true : null), "the notes are back", 10_000);
});
