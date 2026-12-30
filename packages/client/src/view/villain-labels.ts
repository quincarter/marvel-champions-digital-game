/**
 * Where the labels of the villain in play stand, as the player chose (`Settings.villainLabels`): on his health bar and
 * the foot of his card, or off the card, in rows above or below it. Pure geometry; his card gives up the height.
 */
import { t } from "../i18n/translate.js";
import type { CharacterPanel, VillainPanel } from "./board-model.js";
import { inactiveKeywordNote } from "./keyword-tags.js";
import type { Rect } from "./layout.js";
import { FACE_LEAST } from "./low-table.js";
import { plateWidth } from "./picture-tile.js";
import { villainLead } from "./tile-plates.js";

export const VILLAIN_LABELS = ["health", "above", "below"] as const;
export type VillainLabels = (typeof VILLAIN_LABELS)[number];

export const LABEL_HEIGHT = 14;
const LABEL_GAP = 3;
const LABEL_ROW = LABEL_HEIGHT + LABEL_GAP;
/** One of the villain's labels. */
export interface VillainLabel {
  /** Which it is, whatever its words are. */
  readonly key: string;
  readonly words: string;
  readonly tone: "danger" | "good" | "note";
  /** His health bar says it wherever it stands on his card. */
  readonly onHealth?: true;
}

/**
 * What a bare card does not say: that nothing can hurt him, which of several villains he is (`seat`: active, turn
 * order, area), facedown boost cards, any lasting effect and a switched-off keyword.
 */
export function villainLabelsOf(panel: CharacterPanel, seat?: VillainPanel): readonly VillainLabel[] {
  const note = (key: string, words: string | null): VillainLabel[] => (words ? [{ key, words, tone: "note" }] : []);
  return [
    ...(panel.unhurtable
      ? [
          {
            key: "unhurtable",
            words: t("board.tag.unhurtable"),
            tone: "danger" as const,
            ...(panel.hp ? { onHealth: true as const } : {}),
          },
        ]
      : []),
    // His card prints his stage.
    ...(seat ? villainLead(seat).filter(({ spare }) => !spare) : []).map(({ key, words, tone }) => ({
      ...{ key, words },
      tone: tone === "good" ? ("good" as const) : ("note" as const),
    })),
    ...(panel.boostCount > 0 ? note("boost", t("board.note.boostHidden", { count: panel.boostCount })) : []),
    ...panel.effects.flatMap((words) => note(`effect:${words}`, words)),
    ...note("inactive", inactiveKeywordNote(panel.inactiveKeywords)),
  ];
}

/** His labels as if a boost card were always there: their rows stay taken, so dealing him one never moves him. */
export const steadyLabelsOf = (panel: CharacterPanel, seat?: VillainPanel): readonly string[] =>
  villainLabelsOf({ ...panel, boostCount: Math.max(1, panel.boostCount) }, seat).map(({ words }) => words);

/** What his tile still says with the labels `off` it (`VillainLabel.key`). */
export function panelWithout(panel: CharacterPanel, off: ReadonlySet<string>): CharacterPanel {
  const lost = new Set(off.has("inactive") ? panel.inactiveKeywords.map((word) => word.toLowerCase()) : []);
  const inForce = (word: string): boolean => !lost.has(word.toLowerCase());
  return {
    ...panel,
    unhurtable: panel.unhurtable === true && !off.has("unhurtable"),
    boostCount: off.has("boost") ? 0 : panel.boostCount,
    effects: panel.effects.filter((words) => !off.has(`effect:${words}`)),
    // The tile leaves a switched-off keyword out by this list, so with the note gone the keyword goes too.
    ...(lost.size > 0
      ? {
          inactiveKeywords: [],
          keywords: panel.keywords.filter(inForce),
          grantedKeywords: panel.grantedKeywords.filter(inForce),
        }
      : {}),
  };
}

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
 * `room` parted into his card and the rows of `labels` at its `place`: one row whether or not there is a label now, and
 * a second where `steady`, the labels he is given room for, need it (`steadyLabelsOf`). A row that would leave him
 * too small to read is not taken, and the labels without one stay on his card. `shape`: a whole card keeps its
 * proportions and stays against the side its attachments peek out at (`towards`); a picture tile only gets lower.
 */
export function labelledCard(
  room: Rect,
  place: Exclude<VillainLabels, "health">,
  labels: readonly string[],
  {
    shape,
    towards = "middle",
    steady = labels,
  }: {
    readonly shape: "card" | "tile";
    readonly towards?: "left" | "right" | "middle";
    readonly steady?: readonly string[];
  },
): LabelledCard {
  const withRows = (rows: number) => {
    const height = room.height - rows * LABEL_ROW;
    const width = shape === "card" ? Math.round((room.width * height) / room.height) : room.width;
    return { rows, height, width };
  };
  const readable = ({ width, height }: { readonly width: number; readonly height: number }): boolean =>
    shape === "card" ? width >= FACE_LEAST : height >= TILE_LEAST;
  // A second row makes a whole card narrower, and its lines with it.
  const [one, two] = [withRows(1), withRows(2)];
  const wantsTwo = linesOf(steady, one.width).some(([line]) => line > 0);
  const { rows, height, width } = wantsTwo && readable(two) ? two : readable(one) ? one : withRows(0);
  const lines = linesOf(labels, width);
  const used = Math.min(rows, Math.max(0, ...lines.map(([line]) => line + 1)));
  const spare = room.width - width;
  const card: Rect = {
    x: room.x + (towards === "left" ? 0 : towards === "right" ? spare : Math.round(spare / 2)),
    y: place === "above" ? room.y + rows * LABEL_ROW : room.y,
    width,
    height,
  };
  // Next to his card, with any row kept free past them.
  const top = place === "above" ? room.y + (rows - used) * LABEL_ROW : room.y + height + LABEL_GAP;
  return {
    card,
    spots: lines.map(([line, x, w]) =>
      line < rows ? { x: card.x + x, y: top + line * LABEL_ROW, width: w, height: LABEL_HEIGHT } : null,
    ),
  };
}
