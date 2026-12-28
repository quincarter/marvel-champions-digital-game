import { expect, type Page } from "@playwright/test";
import { activeScenes, settle, trackPageErrors, waitFor } from "../helpers.js";
import { reachVillainRecap } from "../overlay-helpers.js";
import { openApp, type Rect } from "../wave6-helpers-b.js";
import { SCENE, clickStop, facts, manualPhase, stops } from "./villain-helpers.js";

/** The main scheme's threat as the table writes it, wherever this layout puts it. */
const drawnThreat = (page: Page): Promise<number> =>
  page.evaluate(() => {
    type Drawn = { type: string; text?: string; visible: boolean; list?: Drawn[] };
    const board = (
      window as unknown as { __mcGame: { scene: { getScene(k: string): { children: { list: Drawn[] } } } } }
    ).__mcGame.scene.getScene("Board");
    const texts: string[] = [];
    const walk = (list: readonly Drawn[]): void =>
      list.forEach((each) => {
        if (!each.visible) return;
        if (each.type === "Text" && each.text) texts.push(each.text);
        if (each.list) walk(each.list);
      });
    walk(board.children.list);
    const threat = texts.findIndex((text) => /^\s*\/\s*7 threat/.test(text));
    return Number(texts[threat - 1] ?? NaN);
  });

/** The recap's Watch again plays the whole phase over on the table and comes back, and Skip cuts it short. */
export async function watchesAgain(page: Page, layout: string, phone: boolean): Promise<void> {
  const errors = trackPageErrors(page);
  await manualPhase(page, layout);
  await openApp(page, "screen=board&unlock=all&fixture=attackers", { landing: "Board" });
  await settle(page);
  await reachVillainRecap(page, phone);
  const recapUp = async () => ((await stops(page)).some((stop) => stop.key === "watch-again") ? true : null);
  const press = async (key: string) => {
    if (!phone) return clickStop(page, key);
    const { x, y, width, height }: Rect = (await stops(page)).find((stop) => stop.key === key)!.rect;
    await page.touchscreen.tap(x + width / 2, y + height / 2);
  };

  await waitFor(recapUp, "the recap with Watch again");
  await settle(page);
  const game = await facts(page);
  const threat = await drawnThreat(page);
  expect(threat).toBe(game.threat);

  if (phone) {
    // The steps scroll right above the button: a swipe of them that lifts on it leaves it alone (#227).
    const { x, y, width, height }: Rect = (await stops(page)).find((stop) => stop.key === "watch-again")!.rect;
    const at = { x: x + width / 2, lift: y + height / 2 };
    const from = at.lift - 130;
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", to?: number) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: to === undefined ? [] : [{ x: at.x, y: to, id: 1 }] });
    await touch("touchStart", from);
    for (let i = 1; i <= 10; i++) await touch("touchMove", from + ((at.lift - from) * i) / 10);
    await touch("touchEnd");
    await cdp.detach();
    await page.waitForTimeout(500);
    expect(await recapUp(), "a swipe that lifted on Watch again leaves the recap up").toBe(true);
  }

  await press("watch-again");
  await waitFor(async () => ((await drawnThreat(page)) === threat - 1 ? true : null), "the table as the phase began");
  expect(await recapUp(), "the recap made way").toBeNull();
  await waitFor(recapUp, "the recap again, with nothing pressed", 60_000);
  expect(await drawnThreat(page)).toBe(threat);

  await press("watch-again");
  await waitFor(async () => ((await drawnThreat(page)) === threat - 1 ? true : null), "the phase from its start again");
  await waitFor(async () => (await stops(page)).some((stop) => stop.key === "skip") || null, "Skip");
  // A quick second press answers neither here nor on the recap, so each waits as a player reading would.
  await page.waitForTimeout(700);
  await press("skip");
  await waitFor(recapUp, "Skip goes back to the recap, not out of the phase", 5000);
  expect(await drawnThreat(page)).toBe(threat);
  expect(await facts(page), "watching changes nothing in the game").toEqual(game);

  await page.waitForTimeout(700);
  await press("continue");
  await waitFor(async () => ((await activeScenes(page)).includes(SCENE) ? null : true), "the player phase");
  expect(errors).toEqual([]);
}
