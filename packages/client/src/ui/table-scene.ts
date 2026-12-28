/**
 * The parts a card's scene over the table draws alike (`view/table-scene.ts`): the presses, the words under it, and the
 * clock that poses it.
 */
import type Phaser from "phaser";
import { cardOf, type GameState, type InstanceId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { ink, signal, surface, typeRole } from "../tokens.js";
import type { Rect } from "../view/layout.js";
import {
  tableSceneFrameAt,
  tableScenePlaysUntil,
  type TableSceneFrame,
  type TableSceneTiming,
} from "../view/table-scene.js";
import { bangers } from "./campaign-chrome.js";
import { noteHoverCardId } from "./card-hover-preview.js";
import { onTap } from "./tap.js";
import { textStyle } from "./theme.js";

export interface TableSceneDraw {
  readonly game: GameState;
  readonly view: Rect;
  readonly elapsedMs: number;
  readonly timing: TableSceneTiming;
  readonly still: boolean;
  readonly onPress: () => void;
  readonly onInspect: (id: InstanceId) => void;
}

/** Any press goes on, but one on a card reads that card: a phone has no hover to read it with. */
export function sceneZones(
  scene: Phaser.Scene,
  draw: TableSceneDraw,
  key: string,
  /** `ready` false: still facedown, so a press on it goes on like any other and it notes its own hover once up. */
  cards: readonly { readonly id: InstanceId; readonly rect: Rect; readonly ready?: () => boolean }[],
): void {
  const zone = ({ x, y, width, height }: Rect, id: string, press: () => void): void =>
    onTap(scene.add.zone(x, y, width, height).setOrigin(0).setInteractive({ useHandCursor: true }), press, id);
  zone(draw.view, key, draw.onPress);
  for (const { id, rect, ready } of cards) {
    zone(rect, `${key}:${id}`, () => (ready && !ready() ? draw.onPress() : draw.onInspect(id)));
    const card = ready ? undefined : cardOf(draw.game, id);
    if (card) noteHoverCardId(scene, card.id, rect);
  }
}

/** The verdict, what came of it, and how to go on, down from `at`. `readable`: there is a card to tap. */
export function sceneWords(
  scene: Phaser.Scene,
  at: { readonly x: number; readonly y: number; readonly width: number },
  words: { readonly verdict: string; readonly outcome: string },
  readable: boolean,
): { readonly objects: readonly Phaser.GameObjects.Text[]; readonly pose: (frame: TableSceneFrame) => void } {
  const line = (y: number, text: string, style: Phaser.Types.GameObjects.Text.TextStyle): Phaser.GameObjects.Text =>
    scene.add.text(at.x, y, text, style).setOrigin(0.5, 0).setAlign("center").setWordWrapWidth(at.width);
  const verdict = line(at.y, words.verdict, textStyle(bangers(24), signal.caution.hex));
  const outcome = line(verdict.y + verdict.height + 4, words.outcome, textStyle(typeRole.body, surface.paper.hex));
  const prompt = line(
    outcome.y + outcome.height + 4,
    t(readable ? "tableScene.continue" : "villain.boostSpotlight.continue"),
    textStyle(typeRole.label, surface.paper.hex, ink.meta),
  );
  const pose = (frame: TableSceneFrame): void => {
    verdict.setAlpha(frame.verdict);
    outcome.setAlpha(frame.verdict);
  };
  return { objects: [verdict, outcome, prompt], pose };
}

/** Poses the scene as it stands now, then on every frame until it rests, for as long as `root` is there. */
export function playTableScene(
  scene: Phaser.Scene,
  draw: TableSceneDraw,
  root: Phaser.GameObjects.Container,
  pose: (frame: TableSceneFrame, elapsed: number) => void,
  /** It goes on moving at least this long, where its motion outlasts the shared one. */
  playsMs = 0,
): void {
  const at = (elapsed: number): void => {
    const frame = tableSceneFrameAt(elapsed, draw.timing, draw.still);
    root.setAlpha(frame.alpha);
    pose(frame, draw.still ? Number.POSITIVE_INFINITY : elapsed);
  };
  at(draw.elapsedMs);
  const until = Math.max(tableScenePlaysUntil(draw.timing), playsMs);
  if (draw.still || until <= draw.elapsedMs) return;
  scene.tweens.addCounter({
    from: draw.elapsedMs,
    to: until,
    duration: until - draw.elapsedMs,
    onUpdate: (tween) => {
      if (!root.scene) tween.stop();
      else at(tween.getValue() ?? until);
    },
  });
}
