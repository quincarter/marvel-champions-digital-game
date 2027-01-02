/**
 * The yellow box that asks the mulligan on a table of loose cards (#659), and a phone's heading over the cards. It draws
 * what it is told: whose hand, where the others stand and the two small buttons. The setup screen keeps the answers and
 * draws them where `mulliganBoxParts` puts them.
 */

import type Phaser from "phaser";
import { t } from "../../i18n/translate.js";
import { accent, surface, typeRole, type TypeSpec } from "../../tokens.js";
import { addPressShield } from "../../ui/press-shield.js";
import { textStyle } from "../../ui/theme.js";
import { fitText, fitWrapped, McButton } from "../../ui/widgets.js";
import type { Rect } from "../../view/layout.js";
import type { BoxText, MulliganBoxParts, Press } from "../../view/opening-hand-places.js";
import { paintYellowBox, YELLOW_TINT } from "../yellow-box.js";

/** A button of the box that only one of several things asks for: the guide, the setup log, another seat. */
export interface BoxLink {
  readonly key: string;
  readonly label: string;
  readonly press: () => void;
}

/** What the box and a phone's heading say: the mulligan's own, or the wait after it (#1827). */
export interface BoxWords {
  readonly title: string;
  /** The box's words off a phone, and a phone heading's line. */
  readonly words: string;
  readonly tap: string;
}

export const mulliganWords = (): BoxWords => ({
  title: t("setupScreen.mulligan"),
  words: `${t("setupScreen.box.pick")}\n${t("setupScreen.box.discards")}`,
  tap: t("setupScreen.box.tap"),
});

export const reviewWords = (): BoxWords => ({
  title: t("setupScreen.review.title"),
  words: `${t("setupScreen.review.words")}.\n${t("setupScreen.box.discards")}`,
  tap: t("setupScreen.review.words"),
});

export interface MulliganBoxInput {
  readonly scene: Phaser.Scene;
  readonly said: BoxWords;
  readonly box: Rect;
  readonly parts: MulliganBoxParts;
  readonly phone: boolean;
  /** Whose hand, at a table of several. */
  readonly name: string | null;
  /** Why the last answer was turned down, in place of the words. */
  readonly refused: string | null;
  readonly seats: readonly BoxLink[];
  readonly guide: BoxLink | null;
  readonly log: BoxLink;
  readonly placed: (key: string, rect: Rect) => void;
  readonly button: (made: McButton) => void;
}

const heading = (size: number): TypeSpec => ({ ...typeRole.barTitle, size });
const small: TypeSpec = { ...typeRole.label, size: 10, letterSpacing: 0.6 };
const onYellow = surface.inkOnHue.hex;

const HEADING_SIZE = 27;
const wordsStyle = () => textStyle({ ...typeRole.body, size: 13, weight: 700 }, onYellow);

/** The heading and words as they will be drawn, for the box to size itself by. */
export function measureBoxText(scene: Phaser.Scene, refused: string | null, words = mulliganWords()): BoxText {
  const title = scene.add.text(0, 0, words.title, textStyle(heading(HEADING_SIZE), onYellow));
  const wide = title.width;
  title.destroy();
  return {
    heading: wide,
    words: (width) => {
      const said = scene.add.text(0, 0, refused ?? words.words, wordsStyle()).setWordWrapWidth(width, true);
      const tall = said.height;
      said.destroy();
      return tall;
    },
  };
}

/** A small button on the box's yellow. */
function link(input: MulliganBoxInput, { at, hit }: Press, { key, label, press }: BoxLink): void {
  input.button(
    new McButton(input.scene, {
      kind: "secondary",
      label,
      type: small,
      rect: at,
      hit,
      tint: YELLOW_TINT.outlined,
      onClick: press,
    }),
  );
  input.placed(key, at);
}

export function drawMulliganBox(input: MulliganBoxInput): void {
  const { scene, box, parts, phone } = input;
  addPressShield(scene, box);
  const g = scene.add.graphics();
  if (!phone) g.fillStyle(surface.void.hex, 0.45).fillRect(box.x + 4, box.y + 8, box.width, box.height);
  paintYellowBox(g, box, phone ? 0 : 3);
  if (phone) g.fillStyle(onYellow, 1).fillRect(box.x, box.y - 3, box.width, 3);

  if (parts.seats && input.seats.length > 0) {
    const { at, hit } = parts.seats;
    const each = (at.width - (input.seats.length - 1) * 6) / input.seats.length;
    input.seats.forEach((seat, i) => {
      const across = { x: at.x + i * (each + 6), width: each };
      link(input, { at: { ...at, ...across }, hit: { ...hit, ...across } }, seat);
    });
  }
  if (input.guide && parts.guide) link(input, parts.guide, input.guide);
  link(input, parts.log, input.log);

  const head = parts.head;
  if (head) {
    const title = scene.add.text(head.x, head.y + 6, input.said.title, textStyle(heading(HEADING_SIZE), onYellow));
    fitText(title, head.width, HEADING_SIZE);
    if (input.name) {
      const x = title.x + title.displayWidth + 10;
      const name = scene.add.text(x, head.y + 14, input.name, textStyle(typeRole.rowTitle, onYellow));
      fitText(name, Math.max(40, head.x + head.width - x), 12);
    }
  }
  const words = parts.words;
  if (words) {
    const said = scene.add.text(words.x, words.y, input.refused ?? input.said.words, wordsStyle());
    fitWrapped(said, words.width, Math.ceil(words.height / 16), 13);
    if (!parts.stacked) said.setY(words.y + (words.height - said.height) / 2);
  }

  if (parts.note) {
    const note = scene.add.text(
      parts.note.x,
      0,
      t("setupScreen.box.discards"),
      textStyle({ ...typeRole.body, weight: 700 }, onYellow),
    );
    fitWrapped(note, parts.note.width, 2, 11);
    note.setY(parts.note.y + (parts.note.height - note.height) / 2);
  }
}

/**
 * A phone's heading over the cards, on a band dark enough to read it over whatever lies there. A refused answer's reason
 * takes its whole place. `discards` adds where the cards let go of are, when the box has no room to say it.
 */
export function drawHandHeading(
  scene: Phaser.Scene,
  rect: Rect,
  name: string | null,
  refused: string | null,
  discards: boolean,
  words = mulliganWords(),
): void {
  addPressShield(scene, rect);
  scene.add
    .graphics()
    .fillStyle(surface.void.hex, 0.86)
    .fillRect(rect.x - 8, rect.y, rect.width + 16, rect.height);
  const paper = surface.paperOnInk.hex;
  if (refused !== null) {
    const said = scene.add.text(rect.x, 0, refused, textStyle({ ...typeRole.body, size: 12, weight: 700 }, paper));
    fitWrapped(said, rect.width, 3, 12);
    said.setY(rect.y + (rect.height - said.height) / 2);
    return;
  }
  const two = name !== null && rect.height >= 34;
  const first = two ? rect.y + 11 : rect.y + rect.height / 2;
  const title = scene.add.text(rect.x, first, words.title, textStyle(heading(21), paper)).setOrigin(0, 0.5);
  fitText(title, rect.width * 0.5, 21);
  const tap = discards ? `${words.tap}. ${t("setupScreen.box.discards")}` : words.tap;
  const style = textStyle({ ...typeRole.body, size: 12, weight: 700 }, paper);
  let beside = title.x + title.displayWidth + 8;
  if (name !== null) {
    const who = scene.add.text(beside, first, name, style).setOrigin(0, 0.5);
    fitText(who, rect.x + rect.width - beside, 12);
    beside += who.displayWidth + 14;
  }
  const line = scene.add
    .text(two ? rect.x : beside, two ? rect.y + rect.height - 9 : first, tap, style)
    .setOrigin(0, 0.5);
  fitText(line, rect.x + rect.width - line.x, 12);
}

/** A picked card's mark beside its red frame: a word, so the state is not color alone. */
export function drawSwapStamp(scene: Phaser.Scene, card: Rect, word: string): void {
  const inner: Rect = { x: card.x + 3, y: card.y + 3, width: card.width - 6, height: card.height - 6 };
  const g = scene.add.graphics();
  g.fillStyle(surface.void.hex, 0.55).fillRect(inner.x, inner.y, inner.width, inner.height);
  g.lineStyle(5, accent.heroRed.hex, 1).strokeRect(card.x - 1.5, card.y - 1.5, card.width + 3, card.height + 3);
  const size = Math.round(Math.max(15, Math.min(30, card.width * 0.19)));
  const text = scene.add
    .text(0, 0, word.toUpperCase(), textStyle(heading(size), surface.paperOnInk.hex))
    .setOrigin(0.5);
  fitText(text, card.width - 18, size);
  const width = text.displayWidth + 18;
  const height = text.displayHeight + 8;
  const band = scene.add.graphics();
  band.fillStyle(accent.heroRed.hex, 1).fillRect(-width / 2, -height / 2, width, height);
  band.lineStyle(2, surface.paperOnInk.hex, 1).strokeRect(-width / 2, -height / 2, width, height);
  scene.add.container(card.x + card.width / 2, card.y + card.height * 0.44, [band, text]).setAngle(-8);
}
