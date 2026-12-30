/**
 * Where the labels of the villain in play stand, as the player chose (`Settings.villainLabels`): on his health bar and
 * the foot of his card, or off the card, in rows above or below it. Pure geometry; his card gives up the height.
 */
import type { Rect } from "./layout.js";
import { FACE_LEAST } from "./low-table.js";
import { plateWidth } from "./picture-tile.js";

export const VILLAIN_LABELS = ["health", "above", "below"] as const;
export type VillainLabels = (typeof VILLAIN_LABELS)[number];

export const LABEL_HEIGHT = 14;
const LABEL_GAP = 3;
const LABEL_ROW = LABEL_HEIGHT + LABEL_GAP;
/** The least height a picture tile keeps under its labels: less is only its numbers and its health. */
const TILE_LEAST = 64;

/**
 * The room a side of the table keeps free beside his labels of these `heights` before they may leave his health, a
 * `strip` each: as if two always stood there, so that being dealt a boost card never sends them all back and forth.
 */
export const steadyLabelRoom = (heights: readonly number[], strip: number): number =>
  Math.max(0, 2 * strip - heights.reduce((sum, height) => sum + height, 0));

export interface LabelledCard {
  /** His card, less the labels' rows. */
  readonly card: Rect;
  /** Where each label stands, in order; null for one there is no row for. */
  readonly spots: readonly (Rect | null)[];
}

/** The labels in lines `width` wide, each line holding as many as fit. */
function linesOf(labels: readonly string[], width: number): readonly (readonly [line: number, x: number, w: number])[] {
  let [line, x] = [0, 0];
  return labels.map((words) => {
    const wanted = Math.min(width, plateWidth(words.toLocaleUpperCase()));
    if (x > 0 && x + wanted > width) [line, x] = [line + 1, 0];
    const at = [line, x, wanted] as const;
    x += wanted + LABEL_GAP;
    return at;
  });
}

/**
 * `room` parted into his card and the rows of `labels` at its `place`: one row whether or not there is a label now, so
 * a boost card that comes and goes never moves him, and a second where the labels need it. A row that would leave him
 * too small to read is not taken, and the labels without one stay on his card. `shape`: a whole card keeps its
 * proportions and stays against the side its attachments peek out at (`towards`); a picture tile only gets lower.
 */
export function labelledCard(
  room: Rect,
  place: Exclude<VillainLabels, "health">,
  labels: readonly string[],
  { shape, towards = "middle" }: { readonly shape: "card" | "tile"; readonly towards?: "left" | "right" | "middle" },
): LabelledCard {
  const withRows = (rows: number) => {
    const height = room.height - rows * LABEL_ROW;
    const width = shape === "card" ? Math.round((room.width * height) / room.height) : room.width;
    return { rows, height, width, lines: linesOf(labels, width) };
  };
  const readable = ({ width, height }: { readonly width: number; readonly height: number }): boolean =>
    shape === "card" ? width >= FACE_LEAST : height >= TILE_LEAST;
  // A second row makes a whole card narrower, and its lines with it.
  const [one, two] = [withRows(1), withRows(2)];
  const wantsTwo = one.lines.some(([line]) => line > 0);
  const { rows, height, width, lines } = wantsTwo && readable(two) ? two : readable(one) ? one : withRows(0);
  const spare = room.width - width;
  const card: Rect = {
    x: room.x + (towards === "left" ? 0 : towards === "right" ? spare : Math.round(spare / 2)),
    y: place === "above" ? room.y + rows * LABEL_ROW : room.y,
    width,
    height,
  };
  const top = place === "above" ? room.y : room.y + height + LABEL_GAP;
  return {
    card,
    spots: lines.map(([line, x, w]) =>
      line < rows ? { x: card.x + x, y: top + line * LABEL_ROW, width: w, height: LABEL_HEIGHT } : null,
    ),
  };
}
