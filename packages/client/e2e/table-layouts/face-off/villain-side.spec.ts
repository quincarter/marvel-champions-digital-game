import { expect, test, type Page } from "@playwright/test";
import { focusRect, pressAt, pressKey, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { PAD, installPad, padTap, padWake } from "../../pad-e2e-helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { padTo } from "../layout-helpers.js";
import { opened } from "../second-villain.js";
import { cardRect, centre, fannedOut, hoverShown } from "../shared.js";
import { focusedKey, keepLayout, rectOf } from "./helpers.js";

/** The villain's cards lie against his side of the table (#659): his piles outermost, then what is his, then the minions. */

/** Escape from the Wrecking Crew's prison: a card on the active villain, three more villains and two minions. */
async function openBreakout(page: Page) {
  const errors = trackPageErrors(page);
  await installPad(page);
  await keepLayout(page);
  await openApp(page, "screen=board&unlock=all&fixture=villains&scenario=breakout&heroes=1&minions=2", {
    landing: "Board",
  });
  await settle(page);
  const { attached, others, minions } = await gameFacts<Record<"attached" | "others" | "minions", string[]>>(
    page,
    `({ game }) => ({
      attached: game.instances[game.activeVillainId].attachments,
      others: game.villains.map((v) => v.instanceId).filter((id) => id !== game.activeVillainId),
      minions: game.players[0].playArea.filter((id) => game.cardPool[game.instances[id].cardId].type === "minion"),
    })`,
  );
  return { errors, attached, others, minions };
}

for (const size of [
  { width: 1440, height: 900 },
  { width: 3440, height: 1440 },
])
  test.describe(`${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    test("lies from his side inward, and a mouse reads and fans it out there", async ({ page }) => {
      test.setTimeout(180_000);
      const { errors, attached, others, minions } = await openBreakout(page);
      const lies = async (ids: readonly string[]) => {
        const rects = await Promise.all(ids.map((id) => cardRect(page, id)));
        return { left: Math.min(...rects.map((r) => r.x)), right: Math.max(...rects.map((r) => r.x + r.width)), rects };
      };
      const [piles, side] = [await rectOf(page, "encounter"), await rectOf(page, "villain")];
      expect(piles.x + piles.width).toBeLessThanOrEqual(side.x);
      const [his, villains, engaged] = [await lies(attached), await lies(others), await lies(minions)];
      expect(his.right).toBeLessThanOrEqual(piles.x);
      expect(piles.x - his.right, "nothing between his cards and his piles").toBeLessThan(30);
      expect(villains.right).toBeLessThanOrEqual(his.left);
      expect(engaged.right).toBeLessThanOrEqual(villains.left);
      // Inside a block they still read from the left.
      expect(engaged.rects[0]!.x).toBeLessThan(engaged.rects[1]!.x);

      for (const id of [attached[0]!, others[0]!]) {
        const at = centre(await cardRect(page, id));
        await page.mouse.move(at.x, at.y);
        await waitFor(async () => ((await hoverShown(page)) === id ? true : null), `${id} shown large`);
        await pressAt(page, at.x, at.y);
        await opened(page, id, "the pressed card");
        await pressKey(page, "Escape");
        await settle(page);
      }

      // The heading stands over the cards, not at the far end of the row.
      const heading = (await waitFor(() => focusRect(page, "strip:group:enemies"), "the minions' heading"))!;
      expect(Math.abs(heading.x - engaged.left)).toBeLessThan(10);
      expect(errors).toEqual([]);
    });

    test("a pad walks it as it is seen: away from his side to the left, and back to the right", async ({ page }) => {
      test.setTimeout(180_000);
      const { errors, attached, others, minions } = await openBreakout(page);
      await padWake(page);
      const middle = async () => {
        const at = await focusRect(page, await focusedKey(page));
        return at ? centre(at).x : NaN;
      };
      const step = async (way: "left" | "right") => {
        await padTap(page, PAD[way]);
        return focusedKey(page);
      };
      const hisOwn = `card:${attached[0]}`;
      await padTo(page, hisOwn);

      const walked = [hisOwn];
      let was = await middle();
      while (!minions.some((id) => walked.at(-1) === `card:${id}`)) {
        walked.push(await step("left"));
        const now = await middle();
        expect(now, walked.join(" ")).toBeLessThan(was);
        was = now;
        expect(walked.length).toBeLessThan(8);
      }
      expect(walked.some((key) => others.includes(key.replace("card:", "")))).toBe(true);
      await step("right");
      expect(await middle()).toBeGreaterThan(was);
      expect(errors).toEqual([]);
    });
  });

test("a stack fanned out stays against his side, its heading and Close over it, and folds where it was", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 3440, height: 1440 });
  await keepLayout(page);
  await page.addInitScript(() => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, minionLayout: "stack" }));
  });
  await openApp(page, "screen=board&unlock=all&fixture=zola-full", { landing: "Board" });
  await settle(page);
  const minions = await gameFacts<string[]>(
    page,
    "(s) => s.game.players[0].playArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type === 'minion')",
  );
  const span = async () => {
    const rects = await Promise.all(minions.map((id) => cardRect(page, id)));
    return { left: Math.min(...rects.map((r) => r.x)), right: Math.max(...rects.map((r) => r.x + r.width)) };
  };
  const press = async (key: string) => {
    const at = centre(await waitFor(() => focusRect(page, key), key));
    await pressAt(page, at.x, at.y);
    await settle(page);
  };
  const closed = await span();
  const piles = await rectOf(page, "encounter");
  await press("strip:group:enemies");
  await fannedOut(page, "enemies");
  const out = await span();
  expect(out.right).toBeLessThanOrEqual(piles.x);
  expect(out.right - out.left).toBeGreaterThan(closed.right - closed.left);
  const close = (await focusRect(page, "strip:close:enemies"))!;
  expect(close.x).toBeGreaterThan(out.left);
  expect(Math.abs(close.x + close.width - out.right), "Close at the fan's own end").toBeLessThan(40);
  await press("strip:close:enemies");
  await fannedOut(page, null);
  expect(await span()).toEqual(closed);
  expect(errors).toEqual([]);
});

for (const [name, size, settings] of [
  ["the Tablet density", { width: 1440, height: 900 }, { tableDensity: "tablet" }],
  ["Couch mode in a low window", { width: 1440, height: 900 }, { couchMode: "175%" }],
] as const)
  test(`${name} has his cards at his side too`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await keepLayout(page);
    await page.addInitScript((own) => {
      const kept = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
      localStorage.setItem("mc-settings", JSON.stringify({ ...kept, ...own }));
    }, settings);
    await openApp(page, "screen=board&unlock=all&fixture=zola-full", { landing: "Board" });
    await settle(page);
    const minions = await gameFacts<string[]>(
      page,
      "(s) => s.game.players[0].playArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type === 'minion')",
    );
    const row = await rectOf(page, "enemies");
    const piles = await rectOf(page, "encounter");
    const face = await rectOf(page, "villain");
    expect(piles.x).toBeGreaterThanOrEqual(row.x + row.width);
    expect(piles.x + piles.width).toBeLessThanOrEqual(face.x + 8);
    const rects = await Promise.all(minions.map((id) => cardRect(page, id)));
    for (const rect of rects) expect(rect.x + rect.width).toBeLessThanOrEqual(piles.x);
    expect(errors).toEqual([]);
  });
