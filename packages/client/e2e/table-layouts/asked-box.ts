/**
 * A question asked beside the card that asks it (#659): one of several effects and an ability to use in a yellow box,
 * and a pick of schemes on the table itself. Each layout's own specs call these with its way of opening the app.
 */
import { expect, test, type Page } from "@playwright/test";
import { isSceneUp, settle, trackPageErrors, waitFor } from "../helpers.js";
import { installPad, PAD, padTap, padWake } from "../pad-e2e-helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import { centre, expectOnScreen, finger, hoverShown } from "./shared.js";

/** A layout's way of opening the app, and its own name for the screenshots. */
export interface Layout {
  readonly keep: (page: Page) => Promise<unknown>;
  readonly name: string;
}

type Pick = "effects" | "response" | "scheme";
const PROMPTS = { effects: "chooseOption", response: "chooseTriggers", scheme: "chooseTarget" } as const;

interface Hook {
  __mcChoiceDebug: {
    askedBox(): Rect | null;
    allRects(): [string, Rect | null][];
    focusKey(): string | null;
    hoverShown(): string | null;
  };
}

const pending = (page: Page) => gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.prompt.kind ?? null");
const options = (page: Page) =>
  gameFacts<{ optionId: string; label: string; ref: { instanceId?: string } }[]>(
    page,
    "(s) => s.game.pendingChoice.options",
  );
const handSize = (page: Page) => gameFacts<number>(page, "(s) => s.game.players[0].hand.length");
const instance = (page: Page, id: string) =>
  gameFacts<string>(page, `(s) => JSON.stringify(s.game.instances["${id}"])`);

/** The villain as the game holds him: Daredevil's damage takes his tough status or his hit points. */
const villain = (page: Page) =>
  gameFacts<string>(page, "(s) => JSON.stringify(s.game.instances[s.game.villains[0].instanceId])");

/** The Response was used: its damage lands on the only enemy there is, or the game asks which of several takes it. */
async function used(page: Page, before: string): Promise<void> {
  await waitFor(
    async () => (await pending(page)) === "chooseTarget" || (await villain(page)) !== before || null,
    "Daredevil's Response is used",
  );
  expect(await pending(page)).not.toBe("chooseTriggers");
}

const askedBox = (page: Page) => page.evaluate(() => (window as unknown as Hook).__mcChoiceDebug.askedBox());
const stop = (page: Page, key: string) =>
  page.evaluate(
    (name) => (window as unknown as Hook).__mcChoiceDebug.allRects().find(([each]) => each === name)?.[1] ?? null,
    key,
  );
const stopAt = (page: Page, key: string) => waitFor(() => stop(page, key), `the stop ${key}`);
const focused = (page: Page) => page.evaluate(() => (window as unknown as Hook).__mcChoiceDebug.focusKey());

/** A question answers no press for its first moment (`INLINE_ARM_MS`). */
const ready = async (page: Page) => {
  await settle(page);
  await page.waitForTimeout(600);
};

async function open(page: Page, layout: Layout, pick: Pick, seats = 1): Promise<void> {
  await layout.keep(page);
  await openApp(page, `screen=board&unlock=all&fixture=asked-box&pick=${pick}&seats=${seats}`, { landing: "Board" });
  await waitFor(async () => (await pending(page)) === PROMPTS[pick], "the question", 60_000);
  await stopAt(page, "option:held-source");
  await ready(page);
}

const shot = async (page: Page, layout: string, name: string) => {
  const { width, height } = page.viewportSize()!;
  if (process.env.SHOT_DIR)
    await page.screenshot({ path: `${process.env.SHOT_DIR}/${layout}-${name}-${width}x${height}.png` });
};

/** Walks the ring to `key` with d-pad presses, each the first of the shortest way there by the game's own rule. */
async function padTo(page: Page, key: string): Promise<void> {
  const tried: string[] = [];
  for (let i = 0; i < 20; i++) {
    const from = await focused(page);
    if (from === key) return;
    const way = await page.evaluate(async (goal) => {
      const { spatialStep } = (await import("/src/view/spatial-nav.ts" as string)) as {
        spatialStep: (keys: string[], rectOf: (k: string) => unknown, from: string, way: string) => string | null;
      };
      const hook = (window as unknown as Hook).__mcChoiceDebug;
      const rects = new Map(hook.allRects());
      const start = hook.focusKey();
      // With no ring yet, any direction wakes it.
      if (!start) return "down";
      const first = new Map<string, string>();
      const queue = [start];
      for (const at of queue)
        for (const step of ["up", "down", "left", "right"]) {
          const next = spatialStep([...rects.keys()], (k) => rects.get(k), at, step);
          if (!next || next === start || first.has(next)) continue;
          first.set(next, first.get(at) ?? step);
          queue.push(next);
        }
      return first.get(goal) ?? null;
    }, key);
    expect(way, `a way from ${from} to ${key} (${tried.join()})`).not.toBeNull();
    tried.push(`${from}:${way}`);
    await padTap(page, PAD[way as "up" | "down" | "left" | "right"]);
  }
  expect(await focused(page), `the ring reaches its stop (${tried.join()})`).toBe(key);
}

const inspectUp = (page: Page) =>
  waitFor(async () => (await isSceneUp(page, "InspectOverlay")) || null, "Inspect opens");
const inspectGone = (page: Page) =>
  waitFor(async () => !(await isSceneUp(page, "InspectOverlay")) || null, "Inspect closes");

type Hand = "mouse" | "finger";

async function presser(page: Page, hand: Hand) {
  if (hand === "mouse") return (rect: Rect) => page.mouse.click(centre(rect).x, centre(rect).y);
  const { tap } = await finger(page);
  return (rect: Rect) => tap(centre(rect));
}

/** The asking card's picture reads the whole card: on hover with a mouse, and by a press. */
async function readsTheCard(page: Page, press: (rect: Rect) => Promise<void>, hand: Hand): Promise<void> {
  const picture = await stopAt(page, "option:held-source");
  expectOnScreen(page, picture, "the asking card");
  if (hand === "mouse") {
    await page.mouse.move(centre(picture).x, centre(picture).y);
    // The box's picture shows large over the box's own scene, the table's question over the Board.
    const overBox = () => page.evaluate(() => (window as unknown as Hook).__mcChoiceDebug.hoverShown());
    await waitFor(async () => (await overBox()) ?? (await hoverShown(page)), "the card shows large");
  }
  await press(picture);
  await inspectUp(page);
  await page.keyboard.press("Escape");
  await inspectGone(page);
  await ready(page);
}

function mouseOrFinger(layout: Layout, hand: Hand) {
  test(`one of several effects is answered beside its card, by ${hand}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "effects");
    const box = await waitFor(() => askedBox(page), "the yellow box");
    expectOnScreen(page, box, "the box");
    await shot(page, layout.name, "effects");
    const press = await presser(page, hand);
    await readsTheCard(page, press, hand);
    const draw = (await options(page)).find(({ label }) => /draw/i.test(label))!;
    const held = await handSize(page);
    await press(await stopAt(page, `option:${draw.optionId}`));
    await waitFor(async () => (await handSize(page)) === held + 3 || null, "3 cards are drawn");
    expect(await pending(page)).toBeNull();
    expect(errors).toEqual([]);
  });

  test(`a Response is used beside its card, by ${hand}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "response");
    await shot(page, layout.name, "response");
    const press = await presser(page, hand);
    await readsTheCard(page, press, hand);
    // The lone ability starts picked, so its button is the sheet's own forward stop.
    const before = await villain(page);
    await press(await stopAt(page, "confirm"));
    await used(page, before);
    expect(errors).toEqual([]);
  });

  test(`a Response is passed beside its card, by ${hand}`, async ({ page }) => {
    test.setTimeout(150_000);
    await open(page, layout, "response");
    const press = await presser(page, hand);
    await press(await stopAt(page, "decline"));
    await waitFor(async () => (await pending(page)) === null || null, "the Response is passed");
  });

  test(`a scheme is picked on the table, with its card in the box, by ${hand}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "scheme");
    expect(await askedBox(page), "no box of answers: the schemes are the answers").toBeNull();
    await shot(page, layout.name, "scheme");
    const press = await presser(page, hand);
    await readsTheCard(page, press, hand);
    const side = (await options(page)).at(-1)!;
    const before = await instance(page, side.ref.instanceId!);
    const card = await stopAt(page, `option:${side.optionId}`);
    await press(card);
    // A finger's first press may read what would come of it; the next one picks.
    if (hand === "finger" && (await pending(page)) === "chooseTarget") {
      await ready(page);
      if ((await pending(page)) === "chooseTarget") await press(await stopAt(page, `option:${side.optionId}`));
    }
    await waitFor(async () => (await pending(page)) === null || null, "the scheme is picked");
    expect(await instance(page, side.ref.instanceId!)).not.toBe(before);
    expect(errors).toEqual([]);
  });
}

function byController(layout: Layout) {
  const start = async (page: Page, pick: Pick) => {
    await installPad(page);
    await open(page, layout, pick);
    await padWake(page);
  };
  const reads = async (page: Page) => {
    await padTo(page, "option:held-source");
    await padTap(page, PAD.a);
    await inspectUp(page);
    await padTap(page, PAD.b);
    await inspectGone(page);
    await ready(page);
  };
  const answer = async (page: Page, key: string) => {
    await padTo(page, key);
    await padTap(page, PAD.a);
  };

  test("a controller reads the asking card and answers one of several effects", async ({ page }) => {
    test.setTimeout(150_000);
    await start(page, "effects");
    await reads(page);
    const draw = (await options(page)).find(({ label }) => /draw/i.test(label))!;
    const held = await handSize(page);
    await answer(page, `option:${draw.optionId}`);
    await waitFor(async () => (await handSize(page)) === held + 3 || null, "3 cards are drawn");
  });

  test("a controller uses a Response", async ({ page }) => {
    test.setTimeout(150_000);
    await start(page, "response");
    await reads(page);
    const before = await villain(page);
    await answer(page, "confirm");
    await used(page, before);
  });

  test("a controller passes a Response", async ({ page }) => {
    test.setTimeout(150_000);
    await start(page, "response");
    await answer(page, "decline");
    await waitFor(async () => (await pending(page)) === null || null, "the Response is passed");
  });

  test("a controller reads the asking card and picks a side scheme", async ({ page }) => {
    test.setTimeout(150_000);
    await start(page, "scheme");
    await reads(page);
    const side = (await options(page)).at(-1)!;
    await answer(page, `option:${side.optionId}`);
    await waitFor(async () => (await pending(page)) === null || null, "the scheme is picked");
  });
}

export function askedBoxTests(layout: Layout): void {
  test.describe("a question beside its card", () => {
    mouseOrFinger(layout, "mouse");
    byController(layout);
  });
}

export function askedBoxPhoneTests(layout: Layout): void {
  test.describe("a question beside its card, on a phone", () => {
    mouseOrFinger(layout, "finger");
    byController(layout);
  });
}
