/**
 * The two notes a defend option can carry (#1424), drawn the same on the docked defend panel and the full sheet:
 *
 * - the tag on "No defense" ("Backflip in hand"): a green square and the words, as a "prevents" note on a tile is, so
 *   the colour is never all of it;
 * - the reminders on "You defend": a small heading and one line per interrupt or response the player holds for this
 *   hero defending, "Card: what it does", as many as the room allows.
 *
 * Both are words only (no card face), so the card hover popover has nothing to open here.
 */
import type Phaser from "phaser";
import { t } from "../i18n/translate.js";
import { defendWindowsShortLine } from "../view/defend-windows-short.js";
import { ink, signal, surface, typeRole } from "../tokens.js";
import { textStyle } from "./theme.js";
import { fitText } from "./widgets.js";

/** The marker and its words, left to right from `x`; the first object's height is the line's. Fitted to `width`. */
export function drawDefendTag(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  words: string,
  size: number,
): Phaser.GameObjects.Text[] {
  const style = { ...typeRole.label, size };
  const marker = scene.add.text(x, y, "■", textStyle(style, signal.heal.hex));
  const text = scene.add.text(x + marker.width + 5, y, words.toUpperCase(), textStyle(style, surface.ink.hex));
  fitText(text, Math.max(1, width - marker.width - 5), size);
  return [marker, text];
}

/**
 * The short form on one line, or wrapped onto as many as `lines`, shrunk to the width when needed. `names` is one name per
 * card (a card with two windows once), so the count says cards.
 */
export function makeDefendWindowsShort(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  names: readonly string[],
  size = 10,
  lines = 1,
): Phaser.GameObjects.Text {
  // Body type, not the spaced capitals of a label: it is a sentence, and it has to fit the card.
  const style = textStyle({ ...typeRole.body, size }, surface.ink.hex, ink.secondary);
  const probe = scene.add.text(x, y, "", style);
  if (lines > 1) probe.setWordWrapWidth(width);
  const line = defendWindowsShortLine(names, (words) => {
    probe.setText(words);
    return probe.width <= width && probe.getWrappedText().length <= lines;
  });
  probe.setText(line);
  if (lines === 1) fitText(probe, width, size);
  return probe;
}

/**
 * `makeDefendWindowsShort`, for a caller that only needs the y below it. Given the card's `bottom`, on two lines where they
 * fit, so a narrow card with room below still names the cards.
 */
export function drawDefendWindowsShort(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  names: readonly string[],
  size = 10,
  bottom = y,
): number {
  const lines = Math.min(2, Math.max(1, Math.floor((bottom - y) / (size + 4))));
  return y + makeDefendWindowsShort(scene, x, y, width, names, size, lines).height + 2;
}

/**
 * The reminders as a heading and wrapped lines down to `bottom`: each line keeps the first words of its card. When
 * they do not all fit the room, none is drawn in full and the short form ("2 cards may answer this: ...") takes their
 * place, so the player is never shown part of the list as if it were the whole. Returns the y below the last.
 */
export function drawDefendReminders(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  bottom: number,
  reminders: readonly string[],
  names: readonly string[],
  size = 11,
): number {
  const made: Phaser.GameObjects.Text[] = [];
  const heading = scene.add.text(
    x,
    y,
    t("combat.windows").toUpperCase(),
    textStyle({ ...typeRole.label, size: size - 1 }, surface.ink.hex, ink.label),
  );
  // A narrow card (a hero's own card while it defends) wraps the heading rather than letting it run past its edge.
  heading.setWordWrapWidth(width);
  made.push(heading);
  let at = y + heading.height + 2;
  const lineHeight = size + 4;
  let all = true;
  for (const reminder of reminders) {
    const room = Math.floor((bottom - at) / lineHeight);
    if (room < 1) {
      all = false;
      break;
    }
    const line = scene.add
      .text(x, at, `• ${reminder}`, textStyle({ ...typeRole.body, size }, surface.ink.hex, ink.secondary))
      .setWordWrapWidth(width);
    made.push(line);
    // Up to three lines of a long reminder (it keeps the first words of its card); but one that needs more lines than
    // the room holds is not shown cut: the short form takes over for all of them.
    const wanted = Math.min(3, Math.max(1, line.getWrappedText().length));
    if (wanted > room) {
      all = false;
      break;
    }
    line.setMaxLines(wanted);
    at += line.height + 2;
  }
  if (all) return at;
  for (const object of made) object.destroy();
  return drawDefendWindowsShort(scene, x, y, width, names, size, bottom);
}
