import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickFocus, findText, focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import type { Rect } from "../../wave6-helpers-b.js";
import { cardRect, cast, centre, flight, keepLayout, landed, openGame, rectOf } from "./helpers.js";

/**
 * A card on the move across the two mats (#659): a press ends the flight there and then, and the table catches up on the
 * release, which goes to the control the press went down on.
 */

test.use({ reducedMotion: "no-preference" });

/** The villain's hit points as written on his card, which lag the game while the card flies. */
async function drawnHp(page: Page, villain: string): Promise<string> {
  const card = await cardRect(page, villain);
  const inside = (await findText(page, "1", "Board")).filter(
    (t) => t.x > card.x && t.x < card.x + card.width && t.y > card.y && t.y < card.y + card.height + 8,
  );
  return inside.find((t) => t.text === "14" || t.text === "12")?.text ?? "";
}

const version = (page: Page) => gameFacts<number>(page, "(s) => s.version");

/** Attacks the villain as the hero, and returns while the hero is still on the way to him. */
async function attackInFlight(page: Page): Promise<string> {
  await openGame(page);
  const { villain } = await cast(page);
  await clickFocus(page, "basic:changeForm");
  await waitFor(() => focusRect(page, "basic:attack"), "Attack is offered");
  await landed(page);
  await settle(page);
  const attack = centre((await focusRect(page, "basic:attack"))!);
  await page.mouse.click(attack.x, attack.y);
  await page.waitForFunction(
    () => {
      const now = (
        window as unknown as { __mcBoardDebug: { looseMotion(): { running: boolean; at: number | null } } }
      ).__mcBoardDebug.looseMotion();
      return now.running && now.at !== null;
    },
    undefined,
    { polling: "raf" },
  );
  return villain;
}

/** Puts a finger down at `at` while the card is still short of its hit. */
async function downInFlight(page: Page, at: { x: number; y: number }): Promise<void> {
  await page.mouse.move(at.x, at.y);
  const now = await flight(page);
  // The hit is at 820 ms: until then the picture of the table as it was is up, with his old number.
  expect(now.running && now.at! < 500, `the card is still on its way (${now.at} ms in)`).toBe(true);
  await page.mouse.down();
  await page.waitForTimeout(120);
}

interface FlightFrame {
  readonly moving: boolean;
  readonly pictures: string;
  readonly built: boolean;
}

test("an attack builds the table once, early, and draws over pictures from then on", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openGame(page);
  await clickFocus(page, "basic:changeForm");
  await waitFor(() => focusRect(page, "basic:attack"), "Attack is offered");
  await landed(page);
  await settle(page);
  // A build destroys the table's objects, so one of them is watched on every frame, and then its successor.
  await page.evaluate(() => {
    const w = window as unknown as {
      __mcGame: {
        events: { on(name: string, run: () => void): void };
        scene: { getScene(key: string): { children: { list: { depth: number; scene?: unknown }[] } } };
      };
      __mcBoardDebug: { looseMotion(): { running: boolean; at: number | null; pictures: string } };
      __flight: FlightFrame[];
    };
    const board = w.__mcGame.scene.getScene("Board");
    const tableObject = () => board.children.list.find((object) => object.depth === 0);
    let watched = tableObject();
    w.__flight = [];
    w.__mcGame.events.on("poststep", () => {
      const motion = w.__mcBoardDebug.looseMotion();
      const built = !watched?.scene;
      if (built) watched = tableObject();
      w.__flight.push({ moving: motion.running && motion.at! > 0, pictures: motion.pictures, built });
    });
  });
  const attack = centre((await focusRect(page, "basic:attack"))!);
  await page.mouse.click(attack.x, attack.y);
  await page.waitForFunction(() => {
    const frames = (window as unknown as { __flight: FlightFrame[] }).__flight;
    return frames.some((frame) => frame.moving) && !frames.at(-1)!.moving;
  });
  const frames = await page.evaluate(() => (window as unknown as { __flight: FlightFrame[] }).__flight);
  const moving = frames.slice(
    frames.findIndex((frame) => frame.moving),
    frames.findLastIndex((frame) => frame.moving) + 1,
  );
  expect(moving.length).toBeGreaterThan(5);
  // It moves over the table on screen first; the one build is the frame the pictures come up.
  const up = moving.findIndex((frame) => frame.pictures === "showing");
  expect(up, "the first moving frame is not the build").toBeGreaterThan(0);
  expect(up, "built early").toBeLessThan(moving.length / 3);
  expect(moving.filter((frame) => frame.built)).toHaveLength(1);
  expect(moving[up]!.built).toBe(true);
  expect(new Set(moving.slice(up).map((frame) => frame.pictures))).toEqual(new Set(["showing"]));
  expect(errors).toEqual([]);
});

/** Stops the game on the first frame of the flight at or past `from` ms of its own clock, and says where that is. */
const holdAt = (page: Page, from: number) =>
  page.evaluate(
    (from) =>
      new Promise<number>((done) => {
        const w = window as unknown as {
          __mcGame: {
            loop: { sleep(): void };
            events: { on(name: string, run: () => void): void; off(name: string, run: () => void): void };
          };
          __mcBoardDebug: { looseMotion(): { running: boolean; at: number | null } };
        };
        const check = (): void => {
          const now = w.__mcBoardDebug.looseMotion();
          if (now.running && now.at! < from) return;
          w.__mcGame.events.off("poststep", check);
          w.__mcGame.loop.sleep();
          done(now.running ? now.at! : -1);
        };
        w.__mcGame.events.on("poststep", check);
      }),
    from,
  );

const wake = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mcGame: { loop: { wake(): void } } }).__mcGame.loop.wake());

test("the villain's hit points stay as they were until the hit, on the canvas itself", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openGame(page);
  const { villain } = await cast(page);
  await clickFocus(page, "basic:changeForm");
  await waitFor(() => focusRect(page, "basic:attack"), "Attack is offered");
  await landed(page);
  await settle(page);
  const card = await cardRect(page, villain);
  // The number at the left of the bar along his card's foot.
  const clip = { x: card.x, y: card.y + card.height - 22, width: card.width * 0.5, height: 22 };
  const attack = centre((await focusRect(page, "basic:attack"))!);
  await page.mouse.move(attack.x, attack.y);
  await settle(page);
  const atRest = await page.screenshot({ clip });
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForFunction(
    () =>
      (window as unknown as { __mcBoardDebug: { looseMotion(): { running: boolean } } }).__mcBoardDebug.looseMotion()
        .running,
    undefined,
    { polling: "raf" },
  );
  // The new table is built by now and the card still short of him.
  const early = await holdAt(page, 350);
  expect(early, "still short of the hit").toBeLessThan(500);
  expect((await page.screenshot({ clip })).equals(atRest), "as it was").toBe(true);
  await wake(page);
  const late = await holdAt(page, 1350);
  expect(late, "the flight is still on").toBeGreaterThan(0);
  expect((await page.screenshot({ clip })).equals(atRest), "his new number").toBe(false);
  await wake(page);
  expect(errors).toEqual([]);
});

test("a press on bare table ends the flight, shows the hit and does nothing more", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  const villain = await attackInFlight(page);
  const area = await rectOf(page, "playArea");
  await downInFlight(page, centre(area));
  expect((await flight(page)).running).toBe(false);
  const before = await version(page);
  // The table draws once the finger is up, so the control it went down on is still there to take the release.
  await page.mouse.up();
  await waitFor(async () => ((await drawnHp(page, villain)) === "12" ? true : null), "the hit is on the table");
  await page.waitForTimeout(700);
  expect(await version(page)).toBe(before);
  expect(await activeScenes(page)).toEqual(expect.not.arrayContaining(["InspectOverlay", "ChoiceOverlay"]));
  expect(await focusRect(page, "cancel")).toBeNull();
  expect(errors).toEqual([]);
});

test("a press on a card during the flight opens it once, after the release", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await attackInFlight(page);
  const scheme = (await cast(page)).scheme;
  await downInFlight(page, centre(await cardRect(page, scheme)));
  expect((await flight(page)).running).toBe(false);
  expect(await activeScenes(page), "nothing opens under a finger still down").not.toContain("InspectOverlay");
  await page.mouse.up();
  await waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null), "the scheme opens");
  expect(errors).toEqual([]);
});

test("a key ends the flight", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  const villain = await attackInFlight(page);
  const before = await version(page);
  expect((await flight(page)).at).toBeLessThan(500);
  await page.keyboard.press("Shift");
  await page.waitForTimeout(120);
  expect((await flight(page)).running).toBe(false);
  await waitFor(async () => ((await drawnHp(page, villain)) === "12" ? true : null), "the hit is on the table");
  expect(await version(page)).toBe(before);
  expect(errors).toEqual([]);
});

/** What a tap on a hand card opened: the card read, or the card being paid for. */
const opened = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as {
      __mcGame: {
        scene: {
          isActive(key: string): boolean;
          getScene(key: string): { sys: { settings: { data: { instanceId?: string } } } };
        };
      };
      __mcBoardDebug: { paymentView(): { subject: string | null } | null };
    };
    const scenes = w.__mcGame.scene;
    const read = scenes.isActive("InspectOverlay")
      ? scenes.getScene("InspectOverlay").sys.settings.data.instanceId
      : null;
    return read ?? w.__mcBoardDebug.paymentView()?.subject ?? null;
  });

const handDrawn = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mcBoardDebug: { handDrawn(): string[] } }).__mcBoardDebug.handDrawn());

/** Returns once the flight is inside `window`, in ms of its own clock; `"hit"` stands for the moment of its hit. */
async function inWindow(page: Page, when: "before" | "after"): Promise<void> {
  await page.waitForFunction(
    (after) => {
      const now = (
        window as unknown as {
          __mcBoardDebug: {
            looseMotion(): {
              running: boolean;
              at: number | null;
              pictures: string;
              plan: { releaseAt: number } | null;
            };
          };
        }
      ).__mcBoardDebug.looseMotion();
      if (!now.running || now.at === null) return false;
      // Either side of the hit, with the pictures up: until then the table on screen is the live one.
      return after ? now.at > now.plan!.releaseAt + 40 : now.pictures === "showing" && now.at < now.plan!.releaseAt;
    },
    when === "after",
    { polling: "raf" },
  );
}

/** A hand of more cards than the row holds, so it scrolls: the mission game with a named hand. */
async function openCrowdedHand(page: Page): Promise<void> {
  const hand = Array.from({ length: 22 }, (_, i) => ["01084", "01005", "01060", "01065"][i % 4]).join(",");
  await keepLayout(page);
  await openApp(page, `screen=board&unlock=all&fixture=mission&hand=${hand}`, { landing: "Board" });
  await waitFor(() => focusRect(page, "basic:changeForm"), "the table is up", 60_000);
  await settle(page);
}

/**
 * The hand's cards are drawn over one another, and a crowded row scrolls over a drag surface the width of it. Phaser
 * takes the topmost by what it drew: a card under the pictures must still be the one a tap finds.
 */
const HANDS = [
  {
    hand: "a scrolling hand",
    use: { viewport: { width: 768, height: 1024 } },
    open: openCrowdedHand,
    scrolls: true,
  },
  {
    hand: "an overlapped fan",
    use: { viewport: { width: 1440, height: 900 } },
    open: (page: Page) => openGame(page),
    scrolls: false,
  },
] as const;

/** The strip of a card that lies over its left neighbour: inside both, or inside the drag surface behind. */
const overNeighbour = (cards: readonly Rect[], index: number) => {
  const card = cards[index]!;
  const under = cards[index - 1]!;
  expect(under.x + under.width, "the two cards overlap").toBeGreaterThan(card.x + 14);
  return { x: card.x + 14, y: card.y + card.height * 0.6 };
};

for (const { hand, use, open, scrolls } of HANDS)
  test.describe(hand, () => {
    test.use(use);

    for (const when of ["before", "after"] as const)
      test(`a tap on a card ${when} the hit opens that card`, async ({ page }) => {
        test.setTimeout(180_000);
        const errors = trackPageErrors(page);
        await open(page);
        await clickFocus(page, "basic:changeForm");
        await waitFor(() => focusRect(page, "basic:attack"), "Attack is offered");
        await landed(page);
        await settle(page);
        const scrolling = await page.evaluate(
          () => (window as unknown as { __mcBoardDebug: { handStrip(): unknown } }).__mcBoardDebug.handStrip() !== null,
        );
        expect(scrolling, "the row scrolls or not, as the case says").toBe(scrolls);
        const cards = await handDrawn(page);
        const rects: Rect[] = [];
        for (const id of cards.slice(0, 7)) rects.push(await cardRect(page, id));
        const tap = async (at: { x: number; y: number }): Promise<void> => {
          await page.mouse.click(at.x, at.y);
        };
        const putBack = async (): Promise<void> => {
          for (let i = 0; i < 3 && (await opened(page)) !== null; i++) {
            await page.keyboard.press("Escape");
            await settle(page);
          }
          await page.mouse.move(1, 1);
          await settle(page);
        };
        // At rest first: a card whose tap opens something, and that it opens that card.
        let target: { id: string; at: { x: number; y: number } } | null = null;
        for (let i = 1; i < rects.length && !target; i++) {
          const at = overNeighbour(rects, i);
          await tap(at);
          await settle(page);
          if ((await opened(page)) === cards[i]) target = { id: cards[i]!, at };
          await putBack();
        }
        expect(target, "a tap on some hand card opens it at rest").not.toBeNull();

        const attack = centre((await focusRect(page, "basic:attack"))!);
        await tap(attack);
        await inWindow(page, when);
        await tap(target!.at);
        await waitFor(async () => (await opened(page)) !== null || null, "the tap opens something");
        expect(await opened(page)).toBe(target!.id);
        expect((await flight(page)).running).toBe(false);
        expect(errors).toEqual([]);
      });
  });

test("a drag begun while another attack is still moving picks up the card under it", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await keepLayout(page);
  await openApp(page, "screen=board&unlock=all&fixture=attackers", { landing: "Board" });
  const turn = () =>
    gameFacts<{ hero: string; ally: string; villain: string }>(
      page,
      `(s) => {
        const hero = s.game.players[0].identity.instanceId;
        const actions = s.legal.actions;
        const ally = [...actions.legal, ...actions.illegal].find(
          (e) => e.action.kind === "basicAttack" && e.action.instanceId !== hero,
        ).action.instanceId;
        return { hero, ally, villain: s.game.activeVillainId };
      }`,
    );
  await waitFor(() => turn().catch(() => null), "the turn's actions");
  await settle(page);
  const { hero, ally, villain } = await turn();
  const at = async (id: string) => {
    const rect = (await focusRect(page, `card:${id}`))!;
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height * 0.45 };
  };
  const [fromAlly, fromHero, to] = [await at(ally), await at(hero), await at(villain)];
  const drag = async (from: { x: number; y: number }, over: { x: number; y: number }) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(over.x, over.y, { steps: 8 });
  };
  await drag(fromAlly, to);
  await page.mouse.up();
  await page.waitForFunction(
    () =>
      (window as unknown as { __mcBoardDebug: { looseMotion(): { running: boolean } } }).__mcBoardDebug.looseMotion()
        .running,
    null,
    { polling: "raf" },
  );
  await drag(fromHero, to);
  const aim = () =>
    page.evaluate(
      () =>
        (window as unknown as { __mcBoardDebug: { dragAim(): { source?: string } | null } }).__mcBoardDebug.dragAim()
          ?.source ?? null,
    );
  await waitFor(aim, "an arrow is up");
  expect(await aim()).toBe(hero);
  await page.mouse.up();
  expect(errors).toEqual([]);
});
