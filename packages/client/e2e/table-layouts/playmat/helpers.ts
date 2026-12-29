import { type Page } from "@playwright/test";
import { isSceneUp, settle, waitFor, zoneRect } from "../../helpers.js";
import { answerChoice, declineMulligans, gameFacts, openApp, startGame } from "../../wave6-helpers-b.js";
import { keepLayoutIn } from "../layout-helpers.js";

export { focusedKey, rectOf, walkTo } from "../layout-helpers.js";

export { cardRect, cast, centre, expectOnScreen, hoverShown } from "../shared.js";

export const LAYOUT = "playmat";

export const HERO_DECK = "core-spider-man-justice";

/** The tables a pad plays on: the project's own size, and couch mode's short ones (a 1080p TV at 200%, and at 300%). */
export const PAD_SIZES = [null, { width: 960, height: 540 }, { width: 889, height: 500 }] as const;
export const sizeName = (size: { readonly width: number; readonly height: number } | null) =>
  size ? ` at ${size.width}x${size.height}` : "";

/** Every visit opens with this layout already chosen in Settings, whatever else the app has saved there. */
export const keepLayout = (page: Page) => keepLayoutIn(page, LAYOUT);

/** Waits until the table drawn is this layout's: only it gives the villain a spot of his own. */
export const laidOut = (page: Page) => waitFor(() => zoneRect(page, "villain"), "the table of this layout", 30_000);

/** A game started on the Board at the first turn, on this layout. */
export async function newGame(page: Page, scenarioId = "rhino", seed = 7): Promise<void> {
  await startGame(page, { scenarioId, decks: [HERO_DECK], seed });
  while (await isSceneUp(page, "ChoiceOverlay")) {
    const facts = await gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.prompt.kind ?? null");
    if (facts === "mulligan" || facts === null) break;
    await answerChoice(page);
  }
  await declineMulligans(page);
  await laidOut(page);
  await settle(page);
}

export async function openGame(page: Page, query = "unlock=all", seed = 7): Promise<void> {
  await keepLayout(page);
  await openApp(page, query);
  await newGame(page, "rhino", seed);
  // With motion on, the first press while "Round 1, your turn" plays only ends it.
  await waitFor(
    () =>
      page.evaluate(
        () =>
          !(window as unknown as { __mcBoardDebug: { openingTurn(): boolean } }).__mcBoardDebug.openingTurn() || null,
      ),
    "the first turn's stamp is over",
  );
}

/** The hand's cards that stand up out of the fan. */
export const lifted = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { handLifted(): readonly string[] } }).__mcBoardDebug.handLifted(),
  );

export interface Flight {
  readonly running: boolean;
  /** Ms into the motion, null with none. */
  readonly at: number | null;
}

/** Where the cards' motion stands (`scenes/board/loose/motion.ts`). */
export const flight = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { looseMotion(): Flight } }).__mcBoardDebug.looseMotion(),
  ) as Promise<Flight>;

export const landed = (page: Page) =>
  waitFor(async () => ((await flight(page)).running ? null : true), "the cards have landed", 15_000);

/** The colour that leads the hero's mat as printed: the lower of the two mats on the table. */
const heroMat = (page: Page) =>
  page.evaluate(() => {
    type Image = { y: number; visible: boolean; texture: { key: string; getSourceImage(): CanvasImageSource } };
    const game = (
      window as unknown as { __mcGame: { scene: { getScene(k: string): { children: { list: Image[] } } } } }
    ).__mcGame;
    const mats = game.scene
      .getScene("Board")
      .children.list.filter((made) => made.visible && made.texture?.key.startsWith("table-mat:"))
      .sort((a, b) => a.y - b.y);
    if (mats.length < 2) return "none";
    const dot = document.createElement("canvas");
    dot.width = dot.height = 1;
    const draw = dot.getContext("2d")!;
    draw.drawImage(mats.at(-1)!.texture.getSourceImage(), 0, 0, 1, 1);
    const [red = 0, , blue = 0] = draw.getImageData(0, 0, 1, 1).data;
    return red > blue + 20 ? "red" : blue > red + 20 ? "blue" : "neither";
  });

export const heroMatIs = (page: Page, colour: "red" | "blue") =>
  waitFor(async () => ((await heroMat(page)) === colour ? true : null), `a ${colour} mat under the hero`);
