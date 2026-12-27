/** A team's villain phase on the smallest phones: whoever is about to attack, and what they do it to, stay in sight. */
import { expect, test } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { cast } from "../shared.js";
import { keepLayout } from "./helpers.js";

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`four heroes see every engaged enemy over the villain phase at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    const errors = trackPageErrors(page);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=drones&seats=4", { landing: "Board" });
    await settle(page);
    await page.evaluate(async () => {
      const { appSession } = (await import("/src/session.ts" as string)) as { appSession: () => { store: any } };
      const { store } = appSession();
      const open = () => (window as unknown as { __mcGame: any }).__mcGame.scene.isActive("VillainPhaseOverlay");
      for (let i = 0; i < 14 && !open(); i++) {
        const actions = store.state.legal?.actions;
        if (actions?.kind === "choice") {
          const { choice } = actions;
          await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o: any) => o.optionId));
        } else await store.dispatch({ type: "endTurn", playerId: store.state.game.step.activePlayerId });
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    });
    const panel = await waitFor(
      () =>
        page.evaluate(
          () =>
            (
              window as unknown as { __mcVillainPhaseDebug?: { panelRect?(): Rect | null } }
            ).__mcVillainPhaseDebug?.panelRect?.() ?? null,
        ),
      "the villain phase's panel",
    );
    await settle(page);
    const hand = await waitFor(async () => {
      const rect = await zoneRect(page, "hand");
      return rect && rect.y + rect.height <= panel.y + 1 ? rect : null;
    }, "the hand over the panel");
    const { villain, scheme } = await cast(page);
    const minions = await gameFacts<string[]>(
      page,
      "(s) => Object.values(s.game.instances).filter((one) => one.engagedWith).map((one) => one.instanceId)",
    );
    // A teammate's stand at their own table.
    const here: Rect[] = [];
    for (const id of minions) {
      const card = await focusRect(page, `card:${id}`);
      if (card) here.push(card);
    }
    expect(here).toHaveLength(4);
    for (const card of [(await focusRect(page, `card:${scheme}`))!, ...here]) {
      expect(card.y + card.height).toBeLessThanOrEqual(hand.y + 1);
      expect(card.x + card.width).toBeLessThanOrEqual(size.width + 1);
    }
    expect(await focusRect(page, `card:${villain}`)).not.toBeNull();
    const enemies = (await zoneRect(page, "enemies"))!;
    expect(enemies.y + enemies.height).toBeLessThanOrEqual(hand.y + 1);
    const sort = (await focusRect(page, "handSort"))!;
    expect(sort.y + sort.height, "the hand's Sort is whole").toBeLessThanOrEqual(panel.y);
    expect(errors).toEqual([]);
  });
