/**
 * How the team rail's View and Act chips, and the shortcut glyph left of each (#1079), fit a seat's row
 * (`view/team-layout.ts` lays the rows out; `scenes/board/zones.ts#drawTeam` draws them).
 *
 * The glyphs' widths come from the caller, measured from the glyphs as they will be drawn (`McInputGlyph.fullWidth` at
 * the hint size in use), so a pad's pictures, a long key label or a larger hint size never outgrow the room kept for
 * them. A row keeps a share of its width for the hero's own text where that text shares the chips' line. When
 * everything does not fit, the row gives way in steps: narrower chips and smaller glyphs first, then Act's glyph, then
 * every glyph, and only then the chips shrink to their words with nothing beside them.
 *
 * Pure.
 */

export type SeatChipButton = "view" | "act";

/** A glyph's drawn size, in px. */
export interface GlyphSize {
  readonly width: number;
  readonly height: number;
}

/** Chip width, glyph base height (before the hint size scales it) and the space after each chip, largest first. */
const TIERS: readonly (readonly [chip: number, glyph: number, gap: number])[] = [
  [64, 14, 6],
  [52, 14, 6],
  [44, 12, 4],
  [40, 11, 3],
];

/** The narrowest chip that still holds its word (VIEW, ACT, BACK). */
export const SEAT_CHIP_MIN = 40;

/**
 * Width a row keeps for its own text when that text shares the chips' line: a one-line row, or a two-line row too short
 * for a line of chips of its own (`drawLiveSeat` gives the chips the detail line below 52px).
 */
export function seatTextBudget(rowStyle: "two-line" | "one-line", rowHeight: number): number {
  if (rowStyle === "one-line") return 96;
  return rowHeight < 52 ? 96 : 0;
}

export interface SeatChipFitInput {
  readonly rowWidth: number;
  /** Width left for the row's text on the chips' line (`seatTextBudget`). */
  readonly textBudget: number;
  readonly views: boolean;
  readonly acts: boolean;
  /** The chips' height: a glyph taller than this is not drawn, so it cannot count as fitting. */
  readonly chipHeight: number;
  /**
   * The drawn size of a chip's glyph at a base height (null: that chip has no glyph), or null when no glyphs are in
   * use at all (touch, hints off, a small screen).
   */
  readonly measure: ((button: SeatChipButton, baseHeight: number) => GlyphSize | null) | null;
}

export interface SeatChipFit {
  /** Each chip's width. */
  readonly chip: number;
  /** The space after each chip, the row's right edge included. */
  readonly gap: number;
  /** The room between View and Act for Act's glyph (0: none). */
  readonly actGap: number;
  /** The room left of the first chip for its glyph (0: none). */
  readonly leadGap: number;
  /** The glyphs' base height, or null when no glyph is drawn. */
  readonly glyph: number | null;
  /** Whether View wears its glyph. */
  readonly viewGlyph: boolean;
  /** Whether Act wears its glyph. */
  readonly actGlyph: boolean;
}

export function seatChipFit(input: SeatChipFitInput): SeatChipFit {
  const { views, acts, measure } = input;
  const count = (views ? 1 : 0) + (acts ? 1 : 0);
  // The row keeps its own padding at the left edge, so a glyph never sits on the frame.
  const room = input.rowWidth - input.textBudget - 6;
  const none = (chip: number, gap: number): SeatChipFit => ({
    chip,
    gap,
    actGap: 0,
    leadGap: 0,
    glyph: null,
    viewGlyph: false,
    actGlyph: false,
  });
  if (count === 0) return none(64, 6);
  const total = (chip: number, gap: number, glyphs: number): number => count * (chip + gap) + glyphs;
  if (measure) {
    const lead: SeatChipButton = views ? "view" : "act";
    // A glyph counts only when it is drawn: it has a size, and that size fits the chip's height.
    const room1 = (button: SeatChipButton, glyph: number, gap: number): number | null => {
      const size = measure(button, glyph);
      return size && size.width > 0 && size.height <= input.chipHeight ? Math.ceil(size.width) + gap : null;
    };
    // Both glyphs (or the one chip's), at each size in turn.
    for (const [chip, glyph, gap] of TIERS) {
      const leadGap = room1(lead, glyph, gap);
      const actGap = views && acts ? room1("act", glyph, gap) : 0;
      if (leadGap === null || actGap === null) continue;
      if (total(chip, gap, leadGap + actGap) <= room) {
        return { chip, gap, actGap, leadGap, glyph, viewGlyph: views, actGlyph: acts };
      }
    }
    // Then View's glyph alone, Act's chip beside it bare.
    if (views && acts) {
      for (const [chip, glyph, gap] of TIERS) {
        const leadGap = room1("view", glyph, gap);
        if (leadGap !== null && total(chip, gap, leadGap) <= room) {
          return { chip, gap, actGap: 0, leadGap, glyph, viewGlyph: true, actGlyph: false };
        }
      }
    }
  }
  // No glyphs: the widest chips that fit, and at worst chips no narrower than their words.
  for (const [chip, , gap] of TIERS) if (total(chip, gap, 0) <= room) return none(chip, gap);
  return none(SEAT_CHIP_MIN, 3);
}

/** The width the row's text keeps clear of at its right end: the chips, and the glyphs between and before them. */
export function seatChipReserve(fit: SeatChipFit, views: boolean, acts: boolean): number {
  return (views ? fit.chip + fit.gap : 0) + (acts ? fit.chip + fit.gap : 0) + fit.actGap + fit.leadGap;
}

/**
 * The fit that leaves the first of `budgets` (each a `textBudget`, the most wanted first) that the chips can leave at
 * all. Where none can be met, the fit for the last one.
 */
export function seatChipFitFor(input: Omit<SeatChipFitInput, "textBudget">, budgets: readonly number[]): SeatChipFit {
  const { rowWidth, views, acts } = input;
  let fit = seatChipFit({ ...input, textBudget: 0 });
  for (const textBudget of budgets) {
    fit = seatChipFit({ ...input, textBudget });
    if (rowWidth - 6 - seatChipReserve(fit, views, acts) >= textBudget) return fit;
  }
  return fit;
}
