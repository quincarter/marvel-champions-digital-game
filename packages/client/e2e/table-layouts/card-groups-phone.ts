import { expect, test, type Page } from "@playwright/test";
import { activeScenes, focusRect, pressKey, settle, trackPageErrors, waitFor } from "../helpers.js";
import { gameFacts, openApp } from "../wave6-helpers-b.js";
import { centre, expectOnScreen, facts, fannedOut, finger, stops } from "./shared.js";

/**
 * A crowded game on a phone (#659): the groups lie closed, a finger thumbs through one, the one that is out fans in a
 * row of its own, and the threats and every health stay on screen.
 */

const SHEET = "PlaySheetOverlay";

const idsOf = (page: Page, type: string) =>
  gameFacts<string[]>(
    page,
    `(s) => s.game.players[0].playArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type === '${type}')`,
  );

/** The group's card in front: the widest of those that lie on the table. */
async function front(page: Page, ids: readonly string[]): Promise<string> {
  const cards = (await stops(page)).filter(([key]) => ids.some((id) => key === `card:${id}`));
  const widest = Math.max(...cards.map(([, r]) => r.width));
  return cards
    .filter(([, r]) => r.width === widest)
    .map(([key]) => key)
    .sort()
    .join();
}

const closer = async (page: Page) => (await stops(page)).find(([key]) => key.startsWith("strip:close:"))?.[0] ?? null;

const out = (page: Page, open: boolean) =>
  waitFor(async () => (((await closer(page)) !== null) === open ? true : null), `a group ${open ? "out" : "away"}`);

export function phoneCardGroups(keepLayout: (page: Page) => Promise<void>): void {
  for (const size of [
    { width: 375, height: 667 },
    { width: 412, height: 924 },
    { width: 860, height: 360 },
  ])
    test(`crowded groups by touch at ${size.width}x${size.height}`, async ({ page }) => {
      test.setTimeout(180_000);
      const errors = trackPageErrors(page);
      await page.setViewportSize(size);
      await keepLayout(page);
      await openApp(page, "screen=board&unlock=all&fixture=zola-full", { landing: "Board" });
      await settle(page);
      const { swipe, tap } = await finger(page);
      const at = async (key: string) => centre((await focusRect(page, key))!);

      const upgrades = await idsOf(page, "upgrade");
      const minions = await idsOf(page, "minion");
      const schemes = await gameFacts<string[]>(
        page,
        "(s) => s.game.villainArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type.includes('scheme'))",
      );
      const inView = async (what: string) => {
        for (const id of [...minions, ...schemes]) {
          const rect = await focusRect(page, `card:${id}`);
          expect(rect, `${id} ${what}`).not.toBeNull();
          expectOnScreen(page, rect!, `${id} ${what}`);
        }
      };
      await inView("at rest");

      // Sideways the row is wide enough for some groups to lie whole; upright the upgrades are always a stack.
      if (size.height > size.width) {
        const before = await facts(page);
        const first = await front(page, upgrades);
        const stack = (await stops(page)).filter(([key]) => upgrades.some((id) => key === `card:${id}`));
        const right = stack.map(([, r]) => r).sort((a, b) => b.x - a.x)[0]!;
        await swipe(centre(right), { x: centre(right).x - 70, y: centre(right).y }, 30);
        await waitFor(async () => ((await front(page, upgrades)) === first ? null : true), "another card in front");
        await settle(page);
        // Lifted over End turn.
        await swipe(centre(right), await at("basic:endTurn"), 30);
        await page.waitForTimeout(700);
        expect(await closer(page), "a swipe opens nothing").toBeNull();
        expect(await facts(page), "nor plays anything").toEqual(before);
        for (const scene of ["InspectOverlay", SHEET]) expect(await activeScenes(page)).not.toContain(scene);
      }

      const game = (await facts(page)).game;
      // A press on the card in front fans its group out; Close, then Escape, put it away.
      for (const close of ["Close", "Escape"]) {
        const [card] = (await front(page, upgrades)).split(",");
        await tap(await at(card!));
        await out(page, true);
        await settle(page);
        await inView("with the upgrades out");
        if (close === "Close") await tap(await at((await closer(page))!));
        else await pressKey(page, "Escape");
        await out(page, false);
        await settle(page);
      }

      // "+2": the minion steps out with what is attached to it.
      const attached = await gameFacts<string[]>(
        page,
        "(s) => Object.values(s.game.instances).filter((i) => i.attachments?.length === 2 && s.game.players[0].playArea.includes(i.instanceId))[0].attachments",
      );
      await tap(await at(`card:${attached[0]}`));
      await out(page, true);
      await settle(page);
      await inView("with a minion out");
      for (const id of attached) expectOnScreen(page, (await focusRect(page, `card:${id}`))!, `attachment ${id}`);
      await tap(await at((await closer(page))!));
      await out(page, false);
      await settle(page);

      // A heading does the same as its cards: the group fans out, and folds again.
      await tap(await at("playGroup:upgrade"));
      await fannedOut(page, "upgrade");
      await settle(page);
      await tap(await at("playGroup:upgrade"));
      await fannedOut(page, null);
      for (const scene of ["InspectOverlay", SHEET]) expect(await activeScenes(page)).not.toContain(scene);

      expect((await facts(page)).game, "looking about makes no move").toEqual(game);
      expect(errors).toEqual([]);
    });
}
