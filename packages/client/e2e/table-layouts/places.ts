/** What the browser tests of places, shows and ships lying beside the schemes share: each takes the layout's id. */
import { expect, type Page } from "@playwright/test";
import { activeScenes, focusRect, settle, trackPageErrors, waitFor } from "../helpers.js";
import { installPad, PAD, padTap, padWake } from "../pad-e2e-helpers.js";
import { startOnBoard } from "../qa-wave10-recheck-helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import { keepLayoutIn, padTo } from "./layout-helpers.js";
import { centre, hoverShown } from "./shared.js";

export interface PlaceGame {
  readonly environments: readonly string[];
  readonly scheme: string;
}

/** A dealt game of `scenarioId` on `layout`, past the mulligan, once its environments are on the table. */
export async function openPlaces(page: Page, layout: string, scenarioId: string): Promise<PlaceGame> {
  await keepLayoutIn(page, layout);
  await openApp(page);
  await startOnBoard(page, {
    scenarioId,
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 2026,
  });
  const [environments, scheme] = await gameFacts<[string[], string]>(
    page,
    "(s) => [s.game.villainArea, s.game.mainScheme.instanceId]",
  );
  return { environments, scheme };
}

export const rectOfCard = (page: Page, id: string): Promise<Rect> =>
  waitFor(() => focusRect(page, `card:${id}`), `the card ${id} on the table`);

/** The place is a strip: wider than tall, by the schemes, clear of the main scheme. */
export async function expectStrip(page: Page, id: string, scheme: string): Promise<void> {
  const place = await rectOfCard(page, id);
  const main = await rectOfCard(page, scheme);
  expect(place.width, "wider than it is tall").toBeGreaterThan(place.height);
  const apart =
    place.x >= main.x + main.width - 1 || place.y >= main.y + main.height - 1 || main.x >= place.x + place.width - 1;
  expect(apart, "clear of the main scheme").toBe(true);
}

export const inspectUp = (page: Page) =>
  waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null), "the card read large");

async function inspectGone(page: Page): Promise<void> {
  await waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? null : true), "it is put away");
  await settle(page);
}

/** The card read large is `id`. */
async function readsLarge(page: Page, id: string): Promise<void> {
  await inspectUp(page);
  const read = () =>
    page.evaluate(() => {
      const { scene } = (window as unknown as { __mcGame: { scene: { getScene(key: string): unknown } } }).__mcGame;
      const overlay = scene.getScene("InspectOverlay") as { sys: { settings: { data: { instanceId?: string } } } };
      return overlay.sys.settings.data.instanceId;
    });
  await expect.poll(read).toBe(id);
}

/** Puts a side scheme of the encounter deck into play, by state surgery, and draws the table again. */
const sideSchemeOut = (page: Page): Promise<string> =>
  page.evaluate(async () => {
    const session = (await import("/src/session.ts" as string)) as any;
    const { DevStateHost } = (await import("/src/engine/dev-state-host.ts" as string)) as any;
    const { POOL_DEPS } = (await import("/src/content/pool.ts" as string)) as any;
    const { store } = session.appSession();
    const { game, config } = store.state;
    const typeOf = (id: string) => game.cardPool[game.instances[id].cardId].type;
    const [deckKey, pile] = Object.entries(game.encounterDecks as Record<string, { deck: string[] }>)[0]!;
    const id = pile.deck.find((each) => typeOf(each) === "side_scheme")!;
    const staged = {
      ...game,
      encounterDecks: { ...game.encounterDecks, [deckKey]: { ...pile, deck: pile.deck.filter((each) => each !== id) } },
      villainArea: [...game.villainArea, id],
      instances: { ...game.instances, [id]: { ...game.instances[id], faceup: true, threat: 3 } },
    };
    session.useDevHost(new DevStateHost(staged, POOL_DEPS));
    await session.appSession().store.start(config);
    const scenes = (window as any).__mcGame.scene;
    for (const each of scenes.getScenes(true)) scenes.stop(each.sys.settings.key);
    scenes.start("Board");
    return id;
  });

/** A mouse rests on the place (its whole card comes up), a click reads it, and a pad does the same. */
export async function deskPlace(page: Page, layout: string): Promise<void> {
  const errors = trackPageErrors(page);
  await installPad(page);
  const { environments, scheme } = await openPlaces(page, layout, "absorbing-man");
  const [place] = environments;
  await expectStrip(page, place!, scheme);

  const at = centre(await rectOfCard(page, place!));
  await page.mouse.move(at.x, at.y);
  await expect.poll(() => hoverShown(page)).toBe(place);
  await page.mouse.click(at.x, at.y);
  await readsLarge(page, place!);
  await page.keyboard.press("Escape");
  await inspectGone(page);
  await page.mouse.move(2, 2);

  await padWake(page);
  await padTo(page, `card:${place!}`);
  await padTap(page, PAD.a);
  await readsLarge(page, place!);
  await padTap(page, PAD.b);
  await inspectGone(page);
  expect(errors).toEqual([]);
}

/** A finger reads the place, and it keeps its strip once a side scheme is out beside it. */
export async function phonePlace(page: Page, layout: string): Promise<void> {
  const errors = trackPageErrors(page);
  const { environments, scheme } = await openPlaces(page, layout, "absorbing-man");
  const [place] = environments;
  await expectStrip(page, place!, scheme);
  const tap = async () => {
    const at = centre(await rectOfCard(page, place!));
    await page.touchscreen.tap(at.x, at.y);
    await readsLarge(page, place!);
  };
  await tap();

  const side = await sideSchemeOut(page);
  const sideRect = await rectOfCard(page, side);
  await settle(page);
  await expectStrip(page, place!, scheme);
  const strip = await rectOfCard(page, place!);
  // In a row it stands between the schemes and the place; in a column, beside the place or over it.
  const apart =
    sideRect.x >= strip.x + strip.width - 1 ||
    strip.x >= sideRect.x + sideRect.width - 1 ||
    strip.y >= sideRect.y + sideRect.height - 1;
  expect(apart, "the side scheme lies clear of the place").toBe(true);
  await tap();
  expect(errors).toEqual([]);
}
