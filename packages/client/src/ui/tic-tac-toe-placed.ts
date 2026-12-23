/**
 * Draws the scene for Tic-Tac-Toe's last space of a row (`view/tic-tac-toe-placed.ts`): the grid with the token landing
 * on it, beside the cards that paid. A press on a card opens its Inspect sheet; a press anywhere else goes on.
 */
import type Phaser from "phaser";
import { cardOf, type GameState, type InstanceId } from "@mc/engine";
import { artFor } from "../art/art-source.js";
import { t } from "../i18n/translate.js";
import { ink, signal, surface, typeRole } from "../tokens.js";
import type { Rect } from "../view/layout.js";
import { shownCardName, versusFrameAt, versusPlaysUntil, type VersusTiming } from "../view/rps-versus.js";
import {
  gridSpotlightLayout,
  gridSpotlightWords,
  type GridSpotlight,
  type GridSpotlightLayout,
} from "../view/tic-tac-toe-placed.js";
import { bangers } from "./campaign-chrome.js";
import { noteHoverCardId } from "./card-hover-preview.js";
import { drawSpotlightCardSide } from "./spotlight-card.js";
import { onTap } from "./tap.js";
import { textStyle } from "./theme.js";
import { drawTicTacToeGrid } from "./tic-tac-toe-grid.js";

export interface GridPlacedDraw {
  readonly spot: GridSpotlight;
  readonly game: GameState;
  readonly view: Rect;
  readonly elapsedMs: number;
  readonly timing: VersusTiming;
  readonly still: boolean;
  readonly onPress: () => void;
  readonly onInspect: (id: InstanceId) => void;
}

export function drawTicTacToePlaced(scene: Phaser.Scene, draw: GridPlacedDraw): GridSpotlightLayout | null {
  const { spot, view, timing, game } = draw;
  const layout = gridSpotlightLayout(view, spot.paidWith.length);
  const all = scene.add
    .zone(view.x, view.y, view.width, view.height)
    .setOrigin(0)
    .setInteractive({ useHandCursor: true });
  onTap(all, draw.onPress, `grid:${spot.key}`);
  if (!layout) return null;

  const objects: Phaser.GameObjects.GameObject[] = [];
  const text = (x: number, y: number, words: string, style: Phaser.Types.GameObjects.Text.TextStyle) => {
    const line = scene.add.text(x, y, words, style).setOrigin(0.5, 0).setAlign("center");
    objects.push(line.setWordWrapWidth(layout.words.width));
    return line;
  };
  const heading = text(
    layout.title.x,
    layout.title.y - 18,
    shownCardName(game, spot.source),
    textStyle(bangers(30), surface.paper.hex),
  );
  const { panel, board } = layout;
  objects.push(
    scene.add.graphics().fillStyle(surface.paper.hex, 1).fillRect(panel.x, panel.y, panel.width, panel.height),
  );
  const drawn = drawTicTacToeGrid(scene, spot.grid, board, spot.placed);
  objects.push(...drawn.objects);
  const [first] = board.cards;
  if (first)
    objects.push(
      scene.add.text(
        first.x,
        board.grid.y,
        t("ticTacToe.paidWith"),
        textStyle(typeRole.label, surface.ink.hex, ink.label),
      ),
    );
  board.cards.forEach((rect, index) => {
    const id = spot.paidWith[index]!;
    const card = cardOf(game, id);
    objects.push(
      drawSpotlightCardSide(scene, rect, card ? artFor(card, { kind: "front" }) : null, shownCardName(game, id)),
    );
    const zone = scene.add
      .zone(rect.x, rect.y, rect.width, rect.height)
      .setOrigin(0)
      .setInteractive({ useHandCursor: true });
    onTap(zone, () => draw.onInspect(id), `grid:${spot.key}:${id}`);
    if (card) noteHoverCardId(scene, card.id, rect);
  });

  const words = gridSpotlightWords(spot);
  const verdict = text(layout.words.x, layout.words.y, words.verdict, textStyle(bangers(24), signal.caution.hex));
  const outcome = text(
    layout.words.x,
    verdict.y + verdict.height + 4,
    words.outcome,
    textStyle(typeRole.body, surface.paper.hex),
  );
  text(
    layout.words.x,
    outcome.y + outcome.height + 4,
    t("villain.boostSpotlight.continue"),
    textStyle(typeRole.label, surface.paper.hex, ink.meta),
  );
  const root = scene.add.container(0, 0, objects);

  const pose = (elapsed: number): void => {
    if (!root.scene) return;
    const f = versusFrameAt(elapsed, timing, draw.still);
    root.setAlpha(f.alpha);
    heading.setAlpha(f.arrive);
    // The token comes down onto its space.
    drawn.token?.setAlpha(f.vsScale).setScale(1 + 1.4 * (1 - f.vsScale));
    verdict.setAlpha(f.verdict);
    outcome.setAlpha(f.verdict);
  };
  pose(draw.elapsedMs);
  const until = versusPlaysUntil(timing);
  if (!draw.still && until > draw.elapsedMs)
    scene.tweens.addCounter({
      from: draw.elapsedMs,
      to: until,
      duration: until - draw.elapsedMs,
      onUpdate: (tween) => {
        if (!root.scene) tween.stop();
        else pose(tween.getValue() ?? until);
      },
    });
  return layout;
}
