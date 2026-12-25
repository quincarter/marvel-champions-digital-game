/**
 * The museum's glass case and label (#1682), drawn from shapes over a card's own picture: a brass-framed pane with a
 * glint in one corner, a plinth under it, and a small label. Nothing here takes a press.
 */
import type Phaser from "phaser";
import { surface, typeRole } from "../tokens.js";
import type { Rect } from "../view/layout.js";
import type { ExhibitLabel } from "../view/museum-model.js";
import { textStyle } from "./theme.js";
import { fitText } from "./widgets.js";

/** Literal colors, so dark mode (which swaps the grounds' tokens) leaves the museum's brass and card stock alone. */
const BRASS = 0xc9a24a;
const BRASS_DARK = 0x6e5522;
const GLASS = 0xcfe8ff;
const LABEL_STOCK = 0xf1e6c8;

/** How long the case takes to close over a card, and then its label to drop in. */
export const CASE_CLOSE_MS = 450;
export const PLAQUE_DROP_MS = 250;
export const EXHIBIT_MS = CASE_CLOSE_MS + PLAQUE_DROP_MS;
/** A label's height: three lines of the label type. */
export const PLAQUE_HEIGHT = 46;

const PAD = 3;

/** The case around `rect`, the card's picture: its own container, so it can be lowered over the card and lifted off. */
export function drawExhibitCase(scene: Phaser.Scene, rect: Rect, depth: number): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  const x = rect.x - PAD;
  const y = rect.y - PAD;
  const width = rect.width + 2 * PAD;
  const height = rect.height + 2 * PAD;
  // Faint glass, so the card under it reads as before.
  g.fillStyle(GLASS, 0.08).fillRect(x, y, width, height);
  // The glint: two slanted strips held in the top left corner, clear of the middle of the card.
  const reach = Math.min(width, height) * 0.34;
  g.fillStyle(0xffffff, 0.22);
  for (const [from, to] of [
    [0.45, 0.66],
    [0.78, 0.86],
  ] as const) {
    g.fillTriangle(x, y + reach * from, x + reach * from, y, x + reach * to, y);
    g.fillTriangle(x, y + reach * from, x + reach * to, y, x, y + reach * to);
  }
  g.lineStyle(3, BRASS, 1).strokeRect(x, y, width, height);
  g.lineStyle(1, BRASS_DARK, 1).strokeRect(x - 2, y - 2, width + 4, height + 4);
  const corner = Math.max(5, Math.round(rect.width * 0.1));
  g.fillStyle(BRASS, 1);
  g.fillTriangle(x, y, x + corner, y, x, y + corner);
  g.fillTriangle(x + width, y, x + width - corner, y, x + width, y + corner);
  g.fillTriangle(x, y + height, x + corner, y + height, x, y + height - corner);
  g.fillTriangle(x + width, y + height, x + width - corner, y + height, x + width, y + height - corner);
  // The plinth it stands on.
  g.fillStyle(BRASS_DARK, 1).fillRect(x - 4, y + height, width + 8, 4);
  g.fillStyle(BRASS, 1).fillRect(x - 4, y + height, width + 8, 1);
  return scene.add.container(0, 0, [g]).setDepth(depth);
}

/** Whose card, as a shape beside the words: a disc for a hero's, a diamond for the encounter deck's. */
function drawMark(g: Phaser.GameObjects.Graphics, source: ExhibitLabel["source"], x: number, y: number): void {
  g.fillStyle(surface.inkOnHue.hex, 1);
  if (source === "player") g.fillCircle(x, y, 4);
  else if (source === "encounter") {
    g.fillTriangle(x - 5, y, x, y - 5, x + 5, y);
    g.fillTriangle(x - 5, y, x, y + 5, x + 5, y);
  } else g.lineStyle(1.5, surface.inkOnHue.hex, 1).strokeRect(x - 4, y - 4, 8, 8);
}

/** A label whose lines stand taller than it (a long hero's name on a narrow case) shrinks them to fit. */
function fitHeight(lines: readonly Phaser.GameObjects.Text[], rect: Rect): void {
  const room = rect.height - 4;
  const total = lines.reduce((sum, text) => sum + text.height, 0);
  if (total <= room) return;
  const scale = room / total;
  let y = rect.y + 2;
  for (const text of lines) {
    const height = text.height * scale;
    text.setScale(scale * Math.min(1, text.scaleX)).setY(y + height / 2);
    y += height;
  }
}

/**
 * The museum label in `rect`, in its own container: the exhibit number, the card's name and whose it is. `oneLine`
 * puts them side by side, where a row of several cards shares one label each.
 */
export function drawPlaque(
  scene: Phaser.Scene,
  rect: Rect,
  label: ExhibitLabel,
  depth: number,
  oneLine = false,
): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  g.fillStyle(LABEL_STOCK, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  g.lineStyle(2, BRASS, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
  const parts: Phaser.GameObjects.GameObject[] = [g];
  const center = rect.x + rect.width / 2;
  const room = rect.width - 8;
  // A tall label (the gallery's, under one card) wraps whose it is rather than shrinking it past reading.
  const wraps = rect.height > PLAQUE_HEIGHT;
  const marked: Phaser.GameObjects.Text[] = [];
  const line = (words: string, y: number, spec: typeof typeRole.label | typeof typeRole.rowTitle): void => {
    const text = scene.add.text(center, y, words, textStyle(spec, surface.inkOnHue.hex)).setOrigin(0.5);
    if (wraps && words === label.loan) text.setAlign("center").setWordWrapWidth(room - 20);
    else fitText(text, room - 20, spec.size);
    parts.push(text);
    if (words === label.loan || (oneLine && label.loan !== null)) marked.push(text);
  };
  const mark = (): void => {
    for (const text of marked)
      drawMark(g, label.source, Math.max(rect.x + 8, center - text.displayWidth / 2 - 9), text.y);
  };
  if (oneLine) {
    line([label.number, label.name, label.loan].filter(Boolean).join(" · "), rect.y + rect.height / 2, typeRole.label);
  } else {
    const lines = [label.number, label.name, label.loan].filter((words): words is string => !!words);
    // The wrapped line takes two slots.
    const slots = lines.length + (wraps && label.loan !== null ? 1 : 0);
    const step = rect.height / slots;
    lines.forEach((words, index) =>
      line(
        words,
        rect.y + step * (index + (wraps && words === label.loan ? 1 : 0.5)),
        words === label.name ? typeRole.rowTitle : typeRole.label,
      ),
    );
    if (wraps) fitHeight(parts.slice(1) as Phaser.GameObjects.Text[], rect);
  }
  mark();
  return scene.add.container(0, 0, parts).setDepth(depth);
}

/**
 * Lowers `glass` onto its card, then drops `plaque` in, from `elapsed` ms into the beat (a redraw goes on where it
 * was). `still` draws both in place. Returns the tween to stop on the next draw, or null when nothing moves.
 */
export function closeExhibit(
  scene: Phaser.Scene,
  glass: Phaser.GameObjects.Container,
  plaque: Phaser.GameObjects.Container | null,
  lift: number,
  elapsed: number,
  still: boolean,
): Phaser.Tweens.Tween | null {
  if (still || elapsed >= EXHIBIT_MS) return null;
  const place = (at: number): void => {
    if (!glass.active) return;
    const closed = Math.min(1, at / CASE_CLOSE_MS);
    const eased = 1 - (1 - closed) ** 3;
    glass.setPosition(0, -lift * (1 - eased)).setAlpha(Math.min(1, closed * 2));
    if (!plaque?.active) return;
    const dropped = Math.min(1, Math.max(0, (at - CASE_CLOSE_MS) / PLAQUE_DROP_MS));
    plaque.setPosition(0, -8 * (1 - dropped)).setAlpha(dropped);
  };
  place(elapsed);
  return scene.tweens.addCounter({
    from: elapsed,
    to: EXHIBIT_MS,
    duration: EXHIBIT_MS - elapsed,
    onUpdate: (tween) => place(tween.getValue() ?? EXHIBIT_MS),
  });
}

const ROW_HEIGHT = 18;
/** A row on two lines, so whose card it is never gets cut off under a narrow strip. */
const TALL_ROW_HEIGHT = 30;
const ROW_GAP = 3;
const MOST_ROWS = 3;

/** How tall the labels under a strip of `count` exhibits stand; `short` (a phone held sideways) keeps to lines. */
export const exhibitRowsHeight = (count: number, short = false): number => {
  if (count <= 1 && !short) return PLAQUE_HEIGHT;
  if (short) return ROW_HEIGHT;
  return Math.min(count, MOST_ROWS) * (TALL_ROW_HEIGHT + ROW_GAP) - ROW_GAP;
};

/**
 * The labels under a strip's cards, within `rect`'s width from its top: one card's own label, else a row each (two
 * lines; one on a short screen), the last row counting any that do not fit.
 */
export function drawExhibitRows(
  scene: Phaser.Scene,
  rect: { readonly x: number; readonly y: number; readonly width: number },
  labels: readonly ExhibitLabel[],
  depth: number,
  short = false,
): Phaser.GameObjects.Container[] {
  const most = short ? 1 : MOST_ROWS;
  if (labels.length === 1 && !short) {
    const width = Math.min(rect.width, 260);
    const own = { x: rect.x + (rect.width - width) / 2, y: rect.y, width, height: PLAQUE_HEIGHT };
    return [drawPlaque(scene, own, labels[0]!, depth)];
  }
  // With one line only, the newest card has it.
  const fits = labels.length > most ? Math.max(1, most - 1) : labels.length;
  const width = Math.min(rect.width, 420);
  const height = short ? ROW_HEIGHT : TALL_ROW_HEIGHT;
  const rowAt = (index: number): Rect => ({
    x: rect.x + (rect.width - width) / 2,
    y: rect.y + index * (height + ROW_GAP),
    width,
    height,
  });
  const shownLabels = short ? labels.slice(-1) : labels.slice(0, fits);
  const rows = shownLabels.map((label, index) =>
    short
      ? drawPlaque(scene, rowAt(index), label, depth, true)
      : drawPlaque(scene, rowAt(index), { ...label, number: `${label.number} · ${label.name}`, name: "" }, depth),
  );
  if (fits < labels.length && !short)
    rows.push(
      drawPlaque(
        scene,
        rowAt(fits),
        { number: `+${labels.length - fits}`, name: "", loan: null, source: "facedown" },
        depth,
        true,
      ),
    );
  return rows;
}
