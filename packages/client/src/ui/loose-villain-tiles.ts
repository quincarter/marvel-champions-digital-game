/**
 * The pictured parts of the villain phase's step panel (#659): an answer with its card, its tags, its words and the
 * damage it comes to, and the attack itself as attacker, arrow and target. The same facts today's rail and defend
 * panel draw, fitted into whatever rectangle the layout gives them: what does not fit is left out from the end.
 */
import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { accent, border, ink, signal, typeRole } from "../tokens.js";
import type { Rect } from "../view/layout.js";
import { TILE_PICTURED } from "../view/loose-villain-panel-layout.js";
import type { StepAttack, StepTile } from "../view/loose-villain-panel-model.js";
import { tag, tagWidth } from "./villain-rail-panel.js";
import { textStyle } from "./theme.js";
import { CAPTION_FLOOR, fitText } from "./widgets.js";

const CARD_RATIO = 0.716;
/** A tile lower than this holds one line of name and one of facts. */
const THIN = 56;
const TAG_ROW = 22;
/** White on the green of a prevention, as the stamp of today's panel is. */
const STAMP_INK = 0xffffff;

/** Draws a card's picture in `rect`, with its presses. */
export type DrawPicture = (instanceId: InstanceId, rect: Rect, key: string) => void;

/** `content` wrapped into what is left of a column, as many whole lines as fit; returns where it ends. */
function lines(
  scene: Phaser.Scene,
  at: Rect,
  bottom: number,
  content: string,
  style: Phaser.Types.GameObjects.Text.TextStyle,
  most = Infinity,
): { readonly bottom: number; readonly cut: boolean } {
  const text = scene.add.text(at.x, at.y, content, style).setWordWrapWidth(at.width);
  const shrink = (over: () => boolean): void => {
    for (let size = Number.parseFloat(String(text.style.fontSize)); over() && size > CAPTION_FLOOR; size--)
      text.setFontSize(size - 1);
  };
  // A word wider than the column is never cut: the type steps down until it fits. So does a name given `most` lines,
  // which takes one more where even the smallest type leaves some of it out.
  const wide = (): boolean => text.width > at.width + 0.5;
  const long = (): boolean => most < Infinity && text.getWrappedText(content).length > most;
  shrink(() => wide() || long());
  if (long()) {
    most++;
    text.setFontSize(style.fontSize ?? CAPTION_FLOOR);
    shrink(() => wide() || long());
  }
  const wrapped = Math.max(1, text.getWrappedText(content).length);
  const room = Math.min(most, Math.floor((bottom - at.y + 1) / (text.height / wrapped)));
  if (room < 1) {
    text.destroy();
    return { bottom: at.y, cut: true };
  }
  text.setMaxLines(room);
  return { bottom: at.y + text.height, cut: wrapped > room };
}

/** The smallest type a thin tile's one line of facts is set in before it says fewer of them. */
const THIN_FACTS_MIN = 9;

/** An answer's picture and words over its button; true when some of its words did not fit. */
export function drawStepTile(
  scene: Phaser.Scene,
  rect: Rect,
  tile: StepTile,
  answer: { readonly label: string; readonly words: number; readonly accent: number },
  picture: DrawPicture,
  key: string,
): boolean {
  const color = answer.words;
  const thin = rect.height < THIN;
  const PAD = thin ? 3 : 6;
  const pictured = rect.width >= TILE_PICTURED;
  const height = rect.height - PAD * 2;
  const width = Math.min(height * CARD_RATIO, rect.width * 0.42);
  const card: Rect = { x: rect.x + PAD, y: rect.y + PAD, width, height: width / CARD_RATIO };
  if (pictured) picture(tile.card, card, key);
  const x = pictured ? card.x + card.width + 8 : rect.x + PAD;
  const bottom = rect.y + rect.height - PAD;
  let column = rect.x + rect.width - PAD - x;
  let y = rect.y + PAD - 1;

  // What it saves comes first and whole, on a plate of its own: nothing after it can push it off.
  if (tile.stamp) {
    const size = thin ? 12 : rect.height < 90 ? 14 : 20;
    const words = scene.add
      .text(x + 6, 0, tile.stamp.toUpperCase(), textStyle({ ...typeRole.barTitle, size }, STAMP_INK))
      .setOrigin(0, 0.5);
    fitText(words, column - 12, size);
    const height = words.height + (thin ? 0 : 4);
    scene.add
      .graphics()
      .fillStyle(signal.heal.hex, 1)
      .fillRect(x, y + 1, column, height)
      .lineStyle(border.detail, STAMP_INK, 1)
      .strokeRect(x, y + 1, column, height);
    scene.children.bringToTop(words.setY(y + 1 + height / 2));
    y += height + (thin ? 2 : 5);
  }

  // The number stands at the right of a wide tile and under the name of a narrow one.
  const { figure } = tile;
  const wide = column >= 200;
  const drawFigure = (fx: number, fy: number, right: boolean, size: number): Phaser.GameObjects.Text =>
    scene.add
      .text(
        fx,
        fy,
        `${figure!.value} ${figure!.unit}`.toUpperCase(),
        textStyle({ ...typeRole.barTitle, size }, answer.accent),
      )
      .setOrigin(right ? 1 : 0, 0);
  const across = column;
  if (figure && wide) column -= drawFigure(rect.x + rect.width - PAD - 4, y, true, thin ? 17 : 24).width + 12;

  const name = lines(
    scene,
    { x, y, width: column, height: 0 },
    bottom,
    answer.label,
    textStyle({ ...typeRole.rowTitle, size: rect.height < 76 ? 13 : 15 }, color),
    thin ? 1 : 2,
  );
  y = name.bottom + 1;
  let cut = name.cut;
  if (figure && !wide) {
    const size = rect.height < 76 ? 15 : 19;
    if (y + size <= bottom) {
      const drawn = drawFigure(x, y, false, size);
      fitText(drawn, column, size);
      y += drawn.height;
    } else cut = true;
  }
  if (tile.tags?.length) {
    const stamp = answer.accent;
    const row = tile.tags.reduce((sum, words) => sum + tagWidth(scene, words) + 6, -6);
    // Low, the stamps would leave the card's own words no line.
    if (row <= column && rect.height >= 80) {
      let tx = x;
      tile.tags.forEach((words, index) => {
        tx += tag(scene, tx, y + 2, words, index === 0, index === 0 ? stamp : color) + 6;
      });
      y += TAG_ROW + 4;
    } else {
      // Too narrow for stamps in a row: the same words as one line.
      const line = tile.tags.join(" · ");
      const drawn = lines(scene, { x, y, width: column, height: 0 }, bottom, line, textStyle(typeRole.label, stamp), 2);
      y = drawn.bottom + 2;
      cut ||= drawn.cut;
    }
  }
  if (thin && tile.facts?.length) {
    // Under the number too: one line, shrunk to the tile.
    const facts = scene.add.text(x, bottom, "", textStyle({ ...typeRole.body, size: 12 }, color)).setOrigin(0, 1);
    // What still runs over at the smallest type is left to All details whole, never cut inside a word.
    const said = tile.facts.join(" · ").split(" · ");
    const over = (): boolean =>
      facts.setFontSize(THIN_FACTS_MIN).setText(said.join(" · ").replace(/\.$/, "")).width > across;
    while (over() && said.length > 1) {
      said.pop();
      cut = true;
    }
    fitText(facts, across, 12);
    return cut;
  }
  for (const fact of tile.facts ?? []) {
    const drawn = lines(
      scene,
      { x, y, width: column, height: 0 },
      bottom,
      fact,
      textStyle({ ...typeRole.body, size: 12 }, color, 1),
      2,
    );
    y = drawn.bottom + 1;
    cut ||= drawn.cut;
  }
  if (tile.text) {
    const style = textStyle({ ...typeRole.body, size: 13 }, color, 1);
    const whole = scene.add.text(x, y + 1, tile.text, style).setWordWrapWidth(column);
    const fits = whole.y + whole.height <= bottom + 1;
    whole.destroy();
    // Too little room for all of it: what the card does comes first, and "All details" has the rest.
    const told = fits ? tile.text : (tile.brief ?? tile.text);
    lines(scene, { x, y: y + 1, width: column, height: 0 }, bottom, told, style);
    cut ||= !fits;
  }
  return cut;
}

/** Who attacks (or schemes) and how hard, an arrow, and at whom. */
export function drawStepAttack(
  scene: Phaser.Scene,
  rect: Rect,
  attack: StepAttack,
  color: number,
  picture: DrawPicture,
): void {
  // Names stand under the pictures where there is height for both, else beside them.
  const under = rect.height >= 84;
  const height = rect.height - (under ? 18 : 0) - 4;
  const width = height * CARD_RATIO;
  const { attacker, target } = attack;
  const beside = under ? 0 : Math.max(0, Math.min(92, (rect.width - width * 2 - 90) / 2 - 6));
  const named = (who: string, card: Rect, right: boolean): void => {
    if (!under && beside < 34) return;
    const text = scene.add
      .text(
        under ? card.x + (right ? card.width : 0) : right ? card.x - 6 : card.x + card.width + 6,
        under ? card.y + card.height + 3 : card.y + card.height / 2,
        who,
        textStyle({ ...typeRole.rowTitle, size: 13 }, color),
      )
      .setOrigin(right ? 1 : 0, under ? 0 : 0.5);
    fitText(text, under ? rect.width / 2 - 6 : beside, 13);
  };
  const from: Rect = { x: rect.x + 2, y: rect.y + 2, width, height };
  picture(attacker.instanceId, from, `step-card:${attacker.instanceId}`);
  named(attacker.name, from, false);
  const left = from.x + from.width + (under ? 8 : beside + 12);
  // Wide, the pair stays together rather than at the panel's two edges.
  const middle = Math.min(150, rect.x + rect.width - 2 - width - (under ? 8 : beside + 12) - left);
  const to: Rect = { ...from, x: left + middle + (under ? 8 : beside + 12) };
  const g = scene.add.graphics();
  if (target) {
    picture(target.instanceId, to, `step-card:${target.instanceId}`);
    g.lineStyle(border.object, accent.heroRed.hex, 1).strokeRect(to.x - 2, to.y - 2, to.width + 4, to.height + 4);
    named(target.name, to, true);
  }
  const x = left + middle / 2;
  const y = rect.y + 2 + height / 2 + (attack.figure === null ? 0 : 4);
  const half = rect.height < 60 ? 6 : 9;
  g.fillStyle(accent.heroRed.hex, 1).fillRect(left, y - 2.5, middle - half * 1.6, 5);
  g.fillTriangle(left + middle - half * 1.8, y - half, left + middle - half * 1.8, y + half, left + middle, y);
  if (attack.figure !== null)
    scene.add
      .text(x, y - half + 1, attack.figure, textStyle({ ...typeRole.stat, size: rect.height < 60 ? 18 : 26 }, color))
      .setOrigin(0.5, 1);
  else if (rect.height >= 60)
    scene.add
      .text(
        x,
        y - half,
        t(attack.kind === "attack" ? "villain.steps.attacks" : "villain.steps.schemes"),
        textStyle(typeRole.label, color, ink.body),
      )
      .setOrigin(0.5, 1);
  if (attack.boost) {
    const boost = scene.add
      .text(x, y + half, attack.boost, textStyle(typeRole.label, color, ink.body))
      .setOrigin(0.5, 0);
    // The label's wide letters are the first thing a narrow gap gives up.
    if (boost.width > middle) boost.setLetterSpacing(0);
    fitText(boost, middle, typeRole.label.size);
  }
}
