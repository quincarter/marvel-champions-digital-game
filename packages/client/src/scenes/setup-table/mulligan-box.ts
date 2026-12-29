/**
 * The yellow box that asks the mulligan on a table of loose cards (#659), and a phone's heading over the cards. It draws
 * what it is told: whose hand, where the others stand and the two small buttons. The setup screen keeps the answers and
 * draws them where `mulliganBoxParts` puts them.
 */

import type Phaser from "phaser";
import { t } from "../../i18n/translate.js";
import { accent, signal, surface, typeRole, type TypeSpec } from "../../tokens.js";
import { addPressShield } from "../../ui/press-shield.js";
import { textStyle } from "../../ui/theme.js";
import { fitText, fitWrapped, McButton } from "../../ui/widgets.js";
import type { Rect } from "../../view/layout.js";
import type { MulliganBoxParts } from "../../view/opening-hand-places.js";

/** A button of the box that only one of several things asks for: the guide, the setup log, another seat. */
export interface BoxLink {
  readonly key: string;
  readonly label: string;
  readonly press: () => void;
}

export interface MulliganBoxInput {
  readonly scene: Phaser.Scene;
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

/** What the box says off a phone: what to do, and where the cards let go of are. */
export const boxWords = (): string => `${t("setupScreen.box.pick")}\n${t("setupScreen.box.discards")}`;

/** A small button on the box's yellow, its press area a finger tall over the empty room beside it. */
function link(input: MulliganBoxInput, at: Rect, { key, label, press }: BoxLink): void {
  const grow = input.phone ? Math.max(0, 40 - at.height) : 0;
  input.button(
    new McButton(input.scene, {
      kind: "secondary",
      label,
      type: small,
      rect: at,
      hit: { ...at, y: at.y - grow, height: at.height + grow },
      tint: { fill: signal.caution.hex, ink: onYellow },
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
  g.fillStyle(signal.caution.hex, 1).fillRect(box.x, box.y, box.width, box.height);
  if (phone) g.fillStyle(onYellow, 1).fillRect(box.x, box.y - 3, box.width, 3);
  else g.lineStyle(3, onYellow, 1).strokeRect(box.x + 1.5, box.y + 1.5, box.width - 3, box.height - 3);

  if (parts.seats && input.seats.length > 0) {
    const each = (parts.seats.width - (input.seats.length - 1) * 6) / input.seats.length;
    input.seats.forEach((seat, i) =>
      link(input, { ...parts.seats!, x: parts.seats!.x + i * (each + 6), width: each }, seat),
    );
  }
  if (input.guide && parts.guide) link(input, parts.guide, input.guide);
  link(input, parts.log, input.log);

  const head = parts.head;
  if (head) {
    const title = scene.add.text(head.x, head.y + 6, t("setupScreen.mulligan"), textStyle(heading(27), onYellow));
    // Beside the title or under it, the words have what is left; over them, the title stops short of the buttons.
    const linksFrom = (parts.guide ?? parts.log).x;
    fitText(title, parts.stacked ? linksFrom - head.x - 10 : head.width * 0.42, 27);
    let nameRight = title.x + title.displayWidth;
    if (input.name) {
      const name = scene.add.text(nameRight + 10, head.y + 14, input.name, textStyle(typeRole.rowTitle, onYellow));
      fitText(name, Math.max(40, (parts.stacked ? linksFrom : head.x + head.width * 0.62) - name.x - 6), 12);
      nameRight = name.x + name.displayWidth;
    }
    const wordsX = parts.stacked ? head.x : nameRight + 12;
    const width = head.x + head.width - wordsX;
    const words = input.refused ?? boxWords();
    const said = scene.add.text(wordsX, 0, words, textStyle({ ...typeRole.body, size: 13, weight: 700 }, onYellow));
    fitWrapped(said, width, parts.stacked ? 3 : 2, 13);
    said.setY(parts.stacked ? head.y + 38 : head.y + (head.height - said.height) / 2);
  }

  if (parts.note) {
    const note = scene.add.text(
      parts.note.x,
      0,
      input.refused ?? t("setupScreen.box.discards"),
      textStyle({ ...typeRole.body, weight: 700 }, onYellow),
    );
    fitWrapped(note, parts.note.width, 2, 11);
    note.setY(parts.note.y + (parts.note.height - note.height) / 2);
  }
}

/** A phone's heading over the cards, on a band dark enough to read it over whatever lies there. */
export function drawHandHeading(scene: Phaser.Scene, rect: Rect, name: string | null): void {
  addPressShield(scene, rect);
  scene.add
    .graphics()
    .fillStyle(surface.void.hex, 0.86)
    .fillRect(rect.x - 8, rect.y, rect.width + 16, rect.height);
  const paper = surface.paperOnInk.hex;
  const two = name !== null && rect.height >= 34;
  const first = two ? rect.y + 11 : rect.y + rect.height / 2;
  const title = scene.add
    .text(rect.x, first, t("setupScreen.mulligan"), textStyle(heading(21), paper))
    .setOrigin(0, 0.5);
  fitText(title, rect.width * 0.5, 21);
  const tap = t("setupScreen.box.tap");
  const style = textStyle({ ...typeRole.body, size: 12, weight: 700 }, paper);
  let beside = title.x + title.displayWidth + 8;
  if (name !== null) {
    const who = scene.add.text(beside, first, name, style).setOrigin(0, 0.5);
    fitText(who, rect.x + rect.width - beside, 12);
    beside += who.displayWidth + 14;
  }
  const words = scene.add
    .text(two ? rect.x : beside, two ? rect.y + rect.height - 9 : first, tap, style)
    .setOrigin(0, 0.5);
  fitText(words, rect.x + rect.width - words.x, 12);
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
