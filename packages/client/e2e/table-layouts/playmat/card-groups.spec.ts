import { expect, test, type Page } from "@playwright/test";
import {
  activeScenes,
  findText,
  focusRect,
  pressAt,
  pressKey,
  settle,
  trackPageErrors,
  waitFor,
} from "../../helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { fingerAttackTest } from "../finger-attack.js";
import { cast, finger, stops } from "../shared.js";
import { cardRect, centre, focusedKey, keepLayout, laidOut, walkTo } from "./helpers.js";

/**
 * A crowded late game (#659): the minions lie as a stack that a swipe thumbs through, and fan out where they lie. The
 * same steps on a tablet held sideways, and on a desktop where the player asked for a stack: there is the width there to
 * open them as a row of whole cards, in which none is in front of another.
 */

const SIZES = [
  { width: 1180, height: 820, finger: true },
  { width: 1440, height: 900, finger: false },
] as const;

const CLOSE = "strip:close:enemies";

/** The minions as they lie from the left, and the one in front: the widest. */
async function minions(page: Page) {
  const ids = await gameFacts<string[]>(
    page,
    "(s) => s.game.players[0].playArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type === 'minion')",
  );
  const cards = (await stops(page))
    .filter(([key]) => ids.includes(key.replace("card:", "")))
    .sort(([, a], [, b]) => a.x - b.x);
  const front = [...cards].sort(([, a], [, b]) => b.width - a.width)[0]![0];
  return { cards, front };
}

const inFront = (page: Page, key: string) =>
  waitFor(async () => ((await minions(page)).front === key ? true : null), `${key} in front`);

const opened = (page: Page, open: boolean) =>
  waitFor(async () => (((await focusRect(page, CLOSE)) !== null) === open ? true : null), `the minions ${open}`);

async function nothingOver(page: Page): Promise<void> {
  // Longer than a press takes to open what it opens.
  await page.waitForTimeout(500);
  for (const scene of ["InspectOverlay", "PauseOverlay", "ChoiceOverlay"])
    expect(await activeScenes(page)).not.toContain(scene);
}

for (const { finger: touch, ...size } of SIZES)
  test.describe(`${size.width}x${size.height}`, () => {
    test.use({ viewport: size, hasTouch: touch });

    test.beforeEach(async ({ page }) => {
      test.setTimeout(180_000);
      await keepLayout(page);
      await page.addInitScript(
        (minionLayout) => {
          const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
          localStorage.setItem("mc-settings", JSON.stringify({ ...settings, minionLayout }));
        },
        touch ? "auto" : "stack",
      );
      await openApp(page, "screen=board&unlock=all&fixture=zola-full", { landing: "Board" });
      await laidOut(page);
      await settle(page);
    });

    test("swipe, press a strip, open, press in the fan, close, and Escape", async ({ page }) => {
      const errors = trackPageErrors(page);
      const start = await minions(page);
      expect(start.cards).toHaveLength(6);
      const key = (index: number) => start.cards[index]![0];
      const at = async (card: string) => centre((await focusRect(page, card))!);
      // A swipe of two steps to the left, lifted over another card.
      const from = await at(key(3));
      const to = { x: from.x - 75, y: from.y };
      if (touch) await (await finger(page)).swipe(from, to, 30);
      else {
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(to.x, to.y, { steps: 8 });
        await page.mouse.up();
      }
      const front = await waitFor(async () => {
        const now = (await minions(page)).front;
        return now === start.front ? null : now;
      }, "another minion in front");
      await opened(page, false);
      await nothingOver(page);

      const strip = key(5);
      expect(front).not.toBe(strip);
      const press = async (card: string) => {
        await settle(page);
        const spot = await at(card);
        await pressAt(page, spot.x, spot.y);
      };
      await press(strip);
      await inFront(page, strip);
      await opened(page, false);

      const rest = (await focusRect(page, strip))!;
      await press(strip);
      await opened(page, true);
      await settle(page);
      expect((await focusRect(page, strip))!.height, "as large in the fan").toBeGreaterThan(
        rest.height * (touch ? 0.85 : 0.66),
      );
      const { villain, scheme } = await cast(page);
      for (const card of [villain, scheme]) await cardRect(page, card);

      if (touch) {
        await press(key(1));
        await inFront(page, key(1));
        await nothingOver(page);
      }
      await press(key(1));
      await waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null), "the card read");
      await pressKey(page, "Escape");
      await waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? null : true), "it put down");

      await press(CLOSE);
      await opened(page, false);
      const last = touch ? key(1) : strip;
      expect((await minions(page)).front, "the last one stays in front").toBe(last);

      await press(last);
      await opened(page, true);
      await pressKey(page, "Escape");
      await opened(page, false);
      await nothingOver(page);
      expect(errors).toEqual([]);
    });

    test("the keyboard thumbs, opens and folds them", async ({ page }) => {
      const errors = trackPageErrors(page);
      const { cards } = await minions(page);
      const last = cards.at(-1)![0];
      const way = async (direction: string) => {
        await pressKey(page, `Arrow${direction[0]!.toUpperCase()}${direction.slice(1)}`);
      };
      await pressKey(page, "ArrowUp");
      await walkTo(page, last, way);
      await inFront(page, last);
      await pressKey(page, "Space");
      await opened(page, true);
      expect(await focusedKey(page)).toBe(last);
      await pressKey(page, "ArrowLeft");
      expect(await focusedKey(page)).toBe(cards.at(-2)![0]);
      if (touch) await inFront(page, cards.at(-2)![0]);
      await pressKey(page, "Escape");
      await opened(page, false);
      await nothingOver(page);
      expect(errors).toEqual([]);
    });

    test("an attack fans them out, and a press picks one", async ({ page }) => {
      const errors = trackPageErrors(page);
      const attack = centre((await focusRect(page, "basic:attack"))!);
      await pressAt(page, attack.x, attack.y);
      await settle(page);
      await pressKey(page, "1");
      await opened(page, true);
      await settle(page);
      const { cards } = await minions(page);
      // Not the one in front, and one with the health to live through it.
      const id = cards[1]![0].replace("card:", "");
      const damage = () => gameFacts<number>(page, `(s) => s.game.instances["${id}"].damage`);
      const before = await damage();
      const spot = centre((await focusRect(page, `card:${id}`))!);
      await pressAt(page, spot.x, spot.y);
      await waitFor(async () => ((await damage()) === before ? null : true), "the pressed minion hit");
      await opened(page, false);
      await settle(page);
      // Its shake once drew the whole card far to the right of its place.
      const at = (await focusRect(page, `card:${id}`))!;
      const lies = (await findText(page, "/", "Board")).some(
        (text) =>
          /^\s*\/\s*\d+$/.test(text.text) &&
          text.x > at.x &&
          text.x < at.x + at.width &&
          text.y > at.y &&
          text.y < at.y + at.height,
      );
      expect(lies).toBe(true);
      expect(errors).toEqual([]);
    });
  });

fingerAttackTest(keepLayout);
