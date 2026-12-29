import { expect, type Page } from "@playwright/test";
import { activeScenes, pressEndTurn, settle, trackPageErrors, waitFor } from "../helpers.js";
import { PAD, frames, installPad, padTap, padWake, setAxis } from "../pad-e2e-helpers.js";
import { answerChoiceSheet } from "../wave6-helpers-a.js";
import { openApp, type Rect } from "../wave6-helpers-b.js";
import { SCENE, clickStop, facts, focusStop, manualPhase, phaseFocus, stops } from "./villain-helpers.js";

/** The recap's Grid | List switch (#659): by mouse or finger, by pad, and the choice kept over a reload. */

const QUERY = "screen=board&unlock=all&fixture=attackers";

const keys = async (page: Page): Promise<string[]> => (await stops(page)).map((stop) => stop.key);
const lines = async (page: Page): Promise<number> =>
  (await keys(page)).filter((key) => key.startsWith("recap-line:")).length;
const stopRect = async (page: Page, key: string): Promise<Rect> =>
  (await stops(page)).find((stop) => stop.key === key)!.rect;

const storedView = (page: Page) =>
  page.evaluate(
    () => (JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as { villainRecapView?: string }).villainRecapView,
  );

/** Ends the turn and presses the phase on, step by step, until the recap holds. */
async function toRecap(page: Page, press: (key: string) => Promise<void>): Promise<void> {
  await pressEndTurn(page);
  await waitFor(
    async () => {
      if ((await keys(page)).includes("recap-view")) return true;
      const offered = (await stops(page)).filter((stop) => !stop.disabled).map((stop) => stop.key);
      const next = ["start", "flip", "next", "answer", "confirm", "option:decline", "resolve"].find((key) =>
        offered.includes(key),
      );
      if (next) await press(next).catch(() => {});
      else if ((await activeScenes(page)).includes("ChoiceOverlay")) await answerChoiceSheet(page);
      // A question just opened ignores a press for a moment.
      await page.waitForTimeout(300);
      return null;
    },
    "the recap",
    90_000,
  );
  await settle(page);
}

const closed = (page: Page) =>
  waitFor(async () => ((await activeScenes(page)).includes(SCENE) ? null : true), "the player phase");

export async function switchesByPress(page: Page, layout: string, phone: boolean): Promise<void> {
  const errors = trackPageErrors(page);
  await manualPhase(page, layout);
  await openApp(page, QUERY, { landing: "Board" });
  await settle(page);

  /** A real tap or click at a point of the recap. */
  const at = async (x: number, y: number) => {
    await settle(page);
    if (phone) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await settle(page);
  };
  const press = async (key: string) => {
    if (!phone) return clickStop(page, key);
    await settle(page);
    const { x, y, width, height } = await stopRect(page, key);
    await at(x + width / 2, y + height / 2);
  };
  /** The switch's left half is Grid, its right half List. */
  const pick = async (view: "grid" | "list") => {
    const { x, y, width, height } = await stopRect(page, "recap-view");
    await at(x + width * (view === "grid" ? 0.25 : 0.75), y + height / 2);
  };

  await toRecap(page, press);
  expect(await lines(page), "the grid is the recap as it first comes").toBe(0);
  const game = await facts(page);

  await pick("list");
  await waitFor(async () => ((await lines(page)) > 0 ? true : null), "the list");
  expect(await storedView(page)).toBe("list");
  expect(await keys(page)).toEqual(expect.arrayContaining(["continue", "full-log", "toggle", "recap-view"]));
  expect(await facts(page), "switching replays and changes nothing").toEqual(game);
  await pick("list");
  expect(await lines(page), "pressing the view shown keeps it").toBeGreaterThan(0);
  await pick("grid");
  await waitFor(async () => ((await lines(page)) === 0 ? true : null), "the grid again");
  await pick("list");
  await waitFor(async () => ((await lines(page)) > 0 ? true : null), "the list again");

  if (phone) {
    // The list scrolls right above the footer and under the switch: a swipe that lifts on either presses nothing (#227).
    const first = (await stops(page)).find((stop) => stop.key.startsWith("recap-line:"))!.rect;
    const cdp = await page.context().newCDPSession(page);
    const swipe = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
      const touch = (type: "touchStart" | "touchMove" | "touchEnd", point?: { x: number; y: number }) =>
        cdp.send("Input.dispatchTouchEvent", { type, touchPoints: point ? [{ ...point, id: 1 }] : [] });
      await touch("touchStart", from);
      for (let i = 1; i <= 10; i++)
        await touch("touchMove", {
          x: from.x + ((to.x - from.x) * i) / 10,
          y: from.y + ((to.y - from.y) * i) / 10,
        });
      await touch("touchEnd");
      await page.waitForTimeout(500);
    };
    for (const key of ["continue", "recap-view", "full-log", "toggle"]) {
      const target = await stopRect(page, key);
      const lift = { x: target.x + target.width * 0.3, y: target.y + target.height / 2 };
      await swipe({ x: lift.x, y: first.y + first.height * 1.5 }, lift);
      expect(await lines(page), `a swipe lifting on ${key} leaves the list up`).toBeGreaterThan(0);
      expect(await activeScenes(page)).toContain(SCENE);
      expect(await activeScenes(page)).not.toContain("InspectOverlay");
    }
    await cdp.detach();
    expect(await facts(page)).toEqual(game);
    await page.waitForTimeout(700);
  }

  await press("continue");
  await closed(page);

  // Kept over a reload: the next recap comes up as a list.
  await openApp(page, QUERY, { landing: "Board" });
  await settle(page);
  expect(await storedView(page)).toBe("list");
  await toRecap(page, press);
  expect(await lines(page), "the list was remembered").toBeGreaterThan(0);
  expect(errors).toEqual([]);
}

export async function switchesByPad(page: Page, layout: string): Promise<void> {
  const errors = trackPageErrors(page);
  await installPad(page);
  await manualPhase(page, layout);
  await openApp(page, QUERY, { landing: "Board" });
  await settle(page);
  await padWake(page);

  const tap = async (button: number) => {
    await settle(page);
    await padTap(page, button);
  };
  const ways = { up: PAD.up, down: PAD.down, left: PAD.left, right: PAD.right } as const;
  const reach = (key: string) => focusStop(page, key, (way) => tap(ways[way]));

  await toRecap(page, (key) => clickStop(page, key));
  await padWake(page);
  const game = await facts(page);
  await reach("recap-view");
  await tap(PAD.a);
  await waitFor(async () => ((await lines(page)) > 0 ? true : null), "the list, by one press");
  expect(await phaseFocus(page), "the ring stays on the switch").toBe("recap-view");
  // Down into the lines, which scroll to whichever one the ring is on.
  const last = (await keys(page)).filter((key) => key.startsWith("recap-line:")).at(-1)!;
  for (let i = 0; i < 60 && (await phaseFocus(page)) !== last; i++) await tap(PAD.down);
  expect(await phaseFocus(page), "the pad reaches the last line").toBe(last);
  // Back up, line by line, to the switch.
  for (let i = 0; i < 60 && (await phaseFocus(page)) !== "recap-view"; i++) await tap(PAD.up);
  expect(await phaseFocus(page), "Up from the first line is the switch").toBe("recap-view");
  await tap(PAD.a);
  await waitFor(async () => ((await lines(page)) === 0 ? true : null), "the grid, by one press");
  expect(await facts(page)).toEqual(game);
  expect(errors).toEqual([]);
}

/** By pad alone: the right stick scrolls the grid, and Down from a list line opens one of its boost cards. */
export async function readsAndScrollsByPad(page: Page, layout: string): Promise<void> {
  const errors = trackPageErrors(page);
  await installPad(page);
  // Low enough that the grid has more than it shows.
  await page.setViewportSize({ width: 900, height: 600 });
  await manualPhase(page, layout);
  await openApp(page, QUERY, { landing: "Board" });
  await settle(page);
  await toRecap(page, (key) => clickStop(page, key));
  await padWake(page);
  const game = await facts(page);

  const tap = async (button: number) => {
    await settle(page);
    await padTap(page, button);
  };
  const shot = async () => {
    await settle(page);
    await frames(page, 8);
    return (await page.screenshot({ animations: "disabled" })).toString("base64");
  };
  const stick = async (value: number) => {
    await setAxis(page, 3, value);
    await frames(page, 45);
    await setAxis(page, 3, 0);
  };
  const top = await shot();
  await stick(1);
  await waitFor(async () => ((await shot()) !== top ? true : null), "the grid scrolled by the stick");
  await stick(-1);

  // Up the footer to the sheet's top row, then across to the switch.
  for (let i = 0; i < 6 && !["recap-view", "full-log", "expand"].includes((await phaseFocus(page)) ?? ""); i++)
    await tap(PAD.up);
  for (let i = 0; i < 4 && (await phaseFocus(page)) !== "recap-view"; i++) await tap(PAD.left);
  expect(await phaseFocus(page), "the pad reaches the switch").toBe("recap-view");
  await tap(PAD.a);
  await waitFor(async () => ((await lines(page)) > 0 ? true : null), "the list");
  const onBoost = async () => (await phaseFocus(page))?.includes(":boost:") === true;
  for (let i = 0; i < 40 && !(await onBoost()); i++) await tap(PAD.down);
  expect(await onBoost(), "Down reaches a boost card").toBe(true);
  await tap(PAD.a);
  await waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null), "the card, read");
  await tap(PAD.b);
  await waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? null : true), "back to the list");
  expect(await facts(page)).toEqual(game);
  expect(errors).toEqual([]);
}
