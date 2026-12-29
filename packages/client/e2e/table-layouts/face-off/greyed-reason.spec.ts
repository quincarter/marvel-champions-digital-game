import { expect, test, type Page } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { PAD, installPad, padTap, padWake } from "../../pad-e2e-helpers.js";
import { openApp } from "../../wave6-helpers-b.js";
import { padTo } from "../layout-helpers.js";
import { focusedKey, keepLayout } from "./helpers.js";

/** Why a basic power is greyed is said on the hero's picture, or on a phone over the hand's cards: over none of his hit points, name, numbers or buttons (#659). */

type Box = {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};
type Shown = { readonly note: Box | null; readonly words: readonly Box[] };

/** The note that is up, and every other word on the table that is showing. */
const shown = (page: Page): Promise<Shown> =>
  page.evaluate(() => {
    type Node = {
      name: string;
      type: string;
      text: string;
      visible: boolean;
      alpha: number;
      list?: Node[];
      getBounds(): { x: number; y: number; width: number; height: number };
    };
    const { list } = (
      window as unknown as { __mcGame: { scene: { getScene(key: string): { children: { list: Node[] } } } } }
    ).__mcGame.scene.getScene("Board").children;
    const box = (node: Node, text: string) => {
      const { x, y, width, height } = node.getBounds();
      return { text, x, y, width, height };
    };
    const texts = (nodes: Node[]): Node[] =>
      nodes.flatMap((node) =>
        !node.visible || node.alpha === 0 ? [] : node.list ? texts(node.list) : node.type === "Text" ? [node] : [],
      );
    const notes = list.filter((node) => node.name === "whyLine" && node.visible && node.list?.length);
    const note = notes.length === 1 ? box(notes[0]!, texts(notes)[0]!.text) : null;
    const others = list.filter((node) => node.name !== "whyLine");
    return {
      note,
      words: texts(others)
        .filter((node) => node.text.trim())
        .map((node) => box(node, node.text)),
    };
  });

const meet = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function openTired(page: Page, settings: object): Promise<void> {
  await keepLayout(page);
  await page.addInitScript((more) => {
    const kept = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...kept, ...more }));
  }, settings);
  await openApp(page, "screen=board&unlock=all&fixture=attackers", { landing: "Board" });
  // Everyone attacks, so nobody is left to attack, thwart or change form again.
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts" as string)) as {
      appSession(): {
        store: {
          state: { legal: { actions: { legal?: { action: { kind: string }; example: unknown }[] } } | null };
          dispatch(command: unknown): Promise<unknown>;
        };
      };
    };
    const { store } = appSession();
    for (let i = 0; i < 8; i++) {
      const next = store.state.legal?.actions.legal?.find(({ action }) => action.kind === "basicAttack");
      if (!next) return;
      await store.dispatch(next.example);
    }
  });
  await waitFor(
    () =>
      page.evaluate(
        () =>
          (
            window as unknown as { __mcBoardDebug: { basicButton(key: string): { enabled: boolean } | null } }
          ).__mcBoardDebug.basicButton("attack")?.enabled === false || null,
      ),
    "a greyed Attack",
  );
  await settle(page);
}

const isPhone = (page: Page): boolean => Math.min(page.viewportSize()!.width, page.viewportSize()!.height) < 500;

/** The cards that reach down beside the hand's Sort: the hand's own, and none of the table's. */
async function handCards(page: Page): Promise<Box[]> {
  const sort = (await focusRect(page, "handSort"))!;
  const rects = await page.evaluate(() =>
    (
      window as unknown as { __mcBoardDebug: { allFocusRects(): [string, Omit<Box, "text">][] } }
    ).__mcBoardDebug.allFocusRects(),
  );
  return rects
    .filter(([key, { y, height }]) => key.startsWith("card:") && y + height > sort.y + sort.height / 2)
    .map(([key, rect]) => ({ text: key, ...rect }));
}

async function expectClear(page: Page, says?: RegExp): Promise<void> {
  const { note, words } = await waitFor(async () => {
    const now = await shown(page);
    return now.note ? now : null;
  }, "the one note");
  if (says) expect(note!.text).toMatch(says);
  expect(
    words.some(({ text }) => /12/.test(text)),
    "the hit points are among the words",
  ).toBe(true);
  // A phone has no picture to spare: there it stands over the cards in hand, which may be marked, and nothing else.
  const cards = isPhone(page) ? await handCards(page) : [];
  const covered = words.filter((word) => meet(note!, word) && !cards.some((card) => meet(card, word)));
  expect(covered.map(({ text }) => text)).toEqual([]);
  const keys = ["basic:thwart", "basic:attack", "basic:changeForm"];
  for (const key of isPhone(page) ? [...keys, "handSort", "undo", "basic:endTurn"] : keys)
    expect(meet(note!, { text: key, ...(await focusRect(page, key))! }), `the note is clear of ${key}`).toBe(false);
}

const SPANISH = { language: "es", cardLanguage: "es" };

for (const [name, size, settings, says] of [
  ["a desktop", { width: 1440, height: 900 }, {}, /exhausted/],
  [
    "a tablet in Spanish with the largest cards",
    { width: 1024, height: 768 },
    { ...SPANISH, cardSize: "xlarge" },
    /agotado/,
  ],
  ["a short couch table in Spanish", { width: 889, height: 500 }, SPANISH, /agotado/],
  ["an upright iPhone SE", { width: 375, height: 667 }, {}, /exhausted/],
  ["an upright iPhone SE in Spanish", { width: 375, height: 667 }, SPANISH, /agotado/],
  ["an iPhone SE held sideways", { width: 667, height: 375 }, {}, /exhausted/],
  ["an iPhone SE held sideways in Spanish", { width: 667, height: 375 }, SPANISH, /agotado/],
] as const)
  for (const touch of [false, true])
    test(`${touch ? "a tap" : "the mouse"} on a greyed power, on ${name}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const context = await browser.newContext({ viewport: size, hasTouch: touch });
      const page = await context.newPage();
      const errors = trackPageErrors(page);
      await openTired(page, settings);
      for (const key of ["basic:attack", "basic:thwart", "basic:changeForm"]) {
        const rect = (await focusRect(page, key))!;
        const at = [rect.x + rect.width / 2, rect.y + rect.height / 2] as const;
        if (touch) await page.touchscreen.tap(...at);
        else {
          await page.mouse.move(...at);
          // Buttons built again in the very frame of a move hear of the mouse at its next one, a pixel on.
          let nudge = 0;
          await waitFor(async () => {
            if ((await shown(page)).note) return true;
            await page.mouse.move(at[0] + (++nudge % 2), at[1]);
            return null;
          }, "the note under the mouse");
        }
        await expectClear(page, key === "basic:changeForm" ? undefined : says);
      }
      expect(errors).toEqual([]);
      await context.close();
    });

for (const pad of [false, true])
  test(`${pad ? "a pad" : "the keyboard"} on a greyed power reads why, and leaving it takes the note away`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    if (pad) await installPad(page);
    await openTired(page, {});
    if (pad) {
      await padWake(page);
      await padTo(page, "basic:attack");
    } else await page.keyboard.press("z");
    await waitFor(async () => (await focusedKey(page)) === "basic:attack" || null, "the ring on Attack");
    await expectClear(page, /exhausted/);
    // On to a stop that is no basic power: the next one is greyed for the same reason.
    for (let i = 0; i < 8 && (await focusedKey(page)).startsWith("basic:"); i++)
      if (pad) await padTap(page, PAD.right);
      else await page.keyboard.press("Tab");
    expect(await focusedKey(page)).not.toMatch(/^basic:/);
    await settle(page);
    const { note } = await shown(page);
    expect(note?.text ?? "").not.toMatch(/Character is exhausted/);
    expect(errors).toEqual([]);
  });

test("the ring takes the note over from a mouse left on another greyed power, and keeps it", async ({ page }) => {
  test.setTimeout(120_000);
  await openTired(page, {});
  const over = async (key: string) => {
    const rect = (await focusRect(page, key))!;
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  };
  const says = (words: RegExp) =>
    waitFor(async () => words.test((await shown(page)).note?.text ?? "") || null, `the note ${words}`);
  await over("basic:changeForm");
  await says(/once each round/);
  await page.keyboard.press("z");
  await says(/exhausted/);
  // The mouse passes over the other one and leaves: the ring's own reason comes back.
  await over("basic:changeForm");
  await page.mouse.move(700, 300);
  await says(/exhausted/);
});
