/**
 * Draws the scene for Tic-Tac-Toe's three in a line (`view/tic-tac-toe-placed.ts`): the grid with the token landing on
 * it and the line struck through, beside the cards that paid. A press on a card opens its Inspect sheet; a press
 * anywhere else goes on.
 */
import type Phaser from "phaser";
import { cardOf } from "@mc/engine";
import { artFor } from "../art/art-source.js";
import { t } from "../i18n/translate.js";
import { ink, signal, surface, typeRole } from "../tokens.js";
import { sceneCardName } from "../view/table-scene.js";
import type { GridLayout, GridSpace } from "../view/tic-tac-toe-grid.js";
import {
  gridSpotlightLayout,
  gridSpotlightWords,
  type GridSpotlight,
  type GridSpotlightLayout,
} from "../view/tic-tac-toe-placed.js";
import { bangers } from "./campaign-chrome.js";
import { drawSpotlightCardSide } from "./spotlight-card.js";
import { playTableScene, sceneWords, sceneZones, type TableSceneDraw } from "./table-scene.js";
import { textStyle } from "./theme.js";
import { drawTicTacToeGrid } from "./tic-tac-toe-grid.js";

export interface GridPlacedDraw extends TableSceneDraw {
  readonly spot: GridSpotlight;
}

export function drawTicTacToePlaced(scene: Phaser.Scene, draw: GridPlacedDraw): GridSpotlightLayout {
  const { spot, game } = draw;
  const layout = gridSpotlightLayout(draw.view, spot.paidWith.length);
  const { title, shown } = layout;
  const heading = scene.add
    .text(title.x, title.y, sceneCardName(game, spot.source), textStyle(bangers(30), surface.paper.hex))
    .setOrigin(0.5);
  const root = scene.add.container(0, 0, [heading]);
  const strike = scene.add.graphics();
  let token: Phaser.GameObjects.Container | null = null;
  if (shown) {
    const { panel, board } = shown;
    const paper = scene.add.graphics().fillStyle(surface.paper.hex, 1);
    paper.fillRect(panel.x, panel.y, panel.width, panel.height);
    const drawn = drawTicTacToeGrid(scene, spot.grid, board, spot.placed);
    token = drawn.token;
    for (const line of spot.lines) strikeThrough(strike, spot, board, line);
    root.add([paper, ...drawn.objects, strike]);
    const caption = textStyle(typeRole.label, surface.ink.hex, ink.label);
    if (board.paid) {
      const middle = board.paid.x + board.paid.width / 2;
      root.add(scene.add.text(middle, board.grid.y, t("ticTacToe.paidWith"), caption).setOrigin(0.5, 0));
    }
    board.cards.forEach((rect, index) => {
      const id = spot.paidWith[index]!;
      const card = cardOf(game, id);
      const local = { x: -rect.width / 2, y: -rect.height / 2, width: rect.width, height: rect.height };
      const art = card ? artFor(card, { kind: "front" }) : null;
      const side = drawSpotlightCardSide(scene, local, art, sceneCardName(game, id));
      root.add(side.setPosition(rect.x + rect.width / 2, rect.y + rect.height / 2));
    });
  }
  const paid = (shown?.board.cards ?? []).map((rect, index) => ({ id: spot.paidWith[index]!, rect }));
  const words = sceneWords(scene, layout.words, gridSpotlightWords(spot), paid.length > 0);
  root.add([...words.objects]);

  playTableScene(scene, draw, root, (f) => {
    heading.setAlpha(f.arrive);
    // The token comes down onto its space.
    token?.setAlpha(f.land).setScale(1 + 1.4 * (1 - f.land));
    strike.setAlpha(f.verdict);
    words.pose(f);
  });
  sceneZones(scene, draw, `grid:${spot.key}`, paid);
  return layout;
}

/** The line drawn through three tokens, a little past the middle of each end. */
function strikeThrough(
  g: Phaser.GameObjects.Graphics,
  spot: GridSpotlight,
  board: GridLayout,
  line: readonly GridSpace[],
): void {
  const middleOf = (space: GridSpace) => {
    const rect = board.spaces[spot.grid.spaces.indexOf(space)]!;
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  };
  const [from, to] = [middleOf(line[0]!), middleOf(line.at(-1)!)];
  const [dx, dy] = [(to.x - from.x) * 0.16, (to.y - from.y) * 0.16];
  g.lineStyle(Math.max(6, Math.round(board.grid.height * 0.03)), signal.caution.hex, 1);
  g.lineBetween(from.x - dx, from.y - dy, to.x + dx, to.y + dy);
}
