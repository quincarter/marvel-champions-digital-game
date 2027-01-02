import { expect, test, type Page } from "@playwright/test";
import { activeScenes, findText, focusRect, pressAt, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { gameFacts, hook, openApp } from "../../wave6-helpers-b.js";
import { centre, stops, type Box } from "../shared.js";
import { keepLayout } from "./helpers.js";

/** A crowded late game on the smallest sideways tablet (#659): no group that opens takes another's numbers away. */

const MINIONS =
  "(s) => s.game.players[0].playArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type === 'minion')";
const SCHEMES =
  "(s) => Object.keys(s.game.instances).filter((i) => s.game.cardPool[s.game.instances[i].cardId].type === 'side_scheme')";

/** The places of the cards `facts` names that are on the table, from the left. */
async function lying(page: Page, facts: string): Promise<[string, Box][]> {
  const ids = await gameFacts<string[]>(page, facts);
  return (await stops(page))
    .filter(([key]) => ids.includes(key.replace("card:", "")))
    .sort(([, a], [, b]) => a.x - b.x);
}
const widest = (cards: readonly [string, Box][]): [string, Box] =>
  [...cards].sort(([, a], [, b]) => b.width - a.width)[0]!;

/** Presses the group's front card until it fans out: the first press may only bring it forward. */
async function fanOut(page: Page, facts: string, group: string): Promise<void> {
  const [key] = widest(await lying(page, facts));
  const spot = centre((await focusRect(page, key))!);
  await pressAt(page, spot.x, spot.y);
  await waitFor(async () => ((await focusRect(page, `strip:close:${group}`)) ? true : null), `${group} fanned out`);
  await settle(page);
}

test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

async function open(page: Page, fixture: string): Promise<void> {
  test.setTimeout(180_000);
  await keepLayout(page);
  await openApp(page, `screen=board&unlock=all&fixture=${fixture}`, { landing: "Board" });
  await waitFor(async () => ((await lying(page, MINIONS)).length > 0 ? true : null), "the table");
  await settle(page);
  // Past the banner that names the phase, which lies over the table.
  await waitFor(async () => {
    const band = await hook<{ deferred: boolean; elapsedMs: number } | null>(page, "__mcBoardDebug", "phaseBand");
    return band === null || (!band.deferred && band.elapsedMs >= 3500) ? true : null;
  }, "the phase's banner to go");
}

test("opened minions are no smaller than at rest", async ({ page }, info) => {
  const errors = trackPageErrors(page);
  await open(page, "zola-full");
  await page.screenshot({ path: info.outputPath("rest.png") });
  const [, before] = widest(await lying(page, MINIONS));
  await fanOut(page, MINIONS, "enemies");
  await page.screenshot({ path: info.outputPath("minions.png") });
  const [, after] = widest(await lying(page, MINIONS));
  expect(after.width).toBeGreaterThanOrEqual(before.width);
  expect(after.height).toBeGreaterThanOrEqual(before.height);
  expect(errors).toEqual([]);
});

test("opened side schemes leave every minion in view", async ({ page }, info) => {
  const errors = trackPageErrors(page);
  await open(page, "zola-late&heroes=3");
  const before = (await lying(page, MINIONS)).length;
  await page.screenshot({ path: info.outputPath("rest.png") });
  await fanOut(page, SCHEMES, "schemes");
  await page.screenshot({ path: info.outputPath("schemes.png") });
  const minions = await lying(page, MINIONS);
  expect(minions).toHaveLength(before);
  for (const [, rect] of minions) {
    expect(rect.width).toBeGreaterThanOrEqual(40);
    expect(rect.height).toBeGreaterThanOrEqual(36);
  }
  expect(errors).toEqual([]);
});

test("an attachment on a covered side scheme is picked once its scheme comes forward", async ({ page }, info) => {
  const errors = trackPageErrors(page);
  await open(page, "zola-late&heroes=3&extras=1");
  await page.screenshot({ path: info.outputPath("rest.png") });
  const held = await gameFacts<[string, string]>(
    page,
    "(s) => Object.values(s.game.instances).filter((i) => i.attachedTo && s.game.cardPool[s.game.instances[i.attachedTo].cardId].type === 'side_scheme').map((i) => [i.instanceId, i.attachedTo])[0]",
  );
  const [card, scheme] = held;
  expect(await focusRect(page, `card:${card}`), "covered at rest").toBeNull();
  const press = async (key: string) => {
    const spot = centre((await focusRect(page, key))!);
    await pressAt(page, spot.x, spot.y);
    await settle(page);
  };
  await press(`card:${scheme}`);
  await waitFor(async () => ((await focusRect(page, `card:${card}`)) ? true : null), "the scheme's attachment");
  // Until its picture has loaded its name stands for it, somewhere else on the scheme.
  await waitFor(async () => {
    const named = (await findText(page, "Charge", "Board")).some(({ text }) => text === "Charge");
    return named ? null : true;
  }, "the attachment's picture");
  await settle(page);
  await page.screenshot({ path: info.outputPath("holder.png") });
  await press(`card:${card}`);
  await waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null), "the card read");
  await page.screenshot({ path: info.outputPath("picked.png") });
  expect(errors).toEqual([]);
});

test("the minions beside folded cards", async ({ page }, info) => {
  const errors = trackPageErrors(page);
  await open(page, "zola-late&heroes=3&extras=1");
  await fanOut(page, MINIONS, "enemies");
  await page.screenshot({ path: info.outputPath("minions.png") });
  expect(errors).toEqual([]);
});
