/**
 * Where the dedicated defend sheet's sections sit (W6, docs/phase4-screen-gaps.md).
 *
 * Composition, read off the rendered canvases (docs/design-reference.md) rather than guessed:
 *  - **Desktop (D10)**: an ink title bar ("Villain Phase · Step N — X activates against you", authority on the
 *    right), a cream incoming-attack card, a row of cream option cards side by side under "Your options", and a
 *    right-hand ink rail — "The Stack" above, "Waiting on" below it, Confirm at the rail's own width, not the
 *    sheet's.
 *  - **Phone (P15)**: the same sections stacked full-width top to bottom, options as rows rather than a side-by-side
 *    row (there is no width to spare), Confirm full-width at the thumb.
 *  - **Tablet landscape**: desktop's two-column split; the board's own team rail stays legible behind the sheet at
 *    that width (L02's own rule for an interrupt over the table), so this sheet does not claim the *entire* viewport
 *    the way the phone sheet does — see `sheet` below.
 *
 * Pure geometry, no text measurement — same rule every other layout module in this package states for itself
 * (`title-layout.ts`, `overlay-layout.ts`): a caller can test it without a live Phaser scene.
 */

import { hit, minType, typeRole } from "../tokens.js";
import { formFactorFor, type FormFactor, type Rect } from "./layout.js";

/**
 * What a full option card's text stack needs, top to bottom: its pads, the title, the cost line, the damage figure and
 * the HP line (`FULL_CARD_BASE`), then a line for each note it carries (the tag, the windows line, the sentences of Tough
 * / Overkill / Retaliate; `defendNoteLinesOf` counts them). Estimated generously: the stack is drawn at its own size and
 * `defendOptionFit` scales it down when the card is shorter.
 */
const FULL_CARD_BASE = 104;
const FULL_CARD_NOTE = 26;
/**
 * The least a full card's stack may be scaled to. Its smallest text is the 9px label (`typeRole.label`), and no text on a
 * phone draws under `minType.phoneLabel`: below this scale the card is the wrong shape and the compact one takes over.
 */
export const DEFEND_MIN_SCALE = minType.phoneLabel / typeRole.label.size;
/** The height of a full card's text stack with `noteLines` note lines, at full size. */
export const defendFullCardNeed = (noteLines: number): number => FULL_CARD_BASE + FULL_CARD_NOTE * noteLines;
/** The shortest a full card with `noteLines` note lines may be drawn: its stack at the least scale `DEFEND_MIN_SCALE` allows. */
export const defendFullCardFloor = (noteLines: number): number =>
  Math.ceil(defendFullCardNeed(noteLines) * DEFEND_MIN_SCALE);

export interface DefendChoiceLayout {
  readonly formFactor: FormFactor;
  /** The panel itself. Leaves a margin on every side so the dimmed board stays visible around it (tablet L02's rule). */
  readonly sheet: Rect;
  readonly header: Rect;
  /**
   * The card whose effect made the attack (Stampede, Infinite Power), its picture and rules text (#1342): at the top of
   * the right-hand rail on a wide sheet, between the header and the summary on a narrow one. Null when the attack has no
   * such card or the sheet has no room for it.
   */
  readonly source: Rect | null;
  readonly summary: Rect;
  /** Where the option cards/rows go — `defendOptionSlots` splits this further, once the count is known. */
  readonly options: Rect;
  readonly stack: Rect;
  readonly waitingOn: Rect;
  readonly commit: Rect;
  /**
   * Every option is drawn as a compact card (title and damage on a line, then the figures and notes at their own sizes,
   * no picture): the full card's text would need scaling under the phone minimum in the room the options have. Only on a
   * phone, held either way.
   */
  readonly compact: boolean;
  /** The options are a two-column grid (a compact grid on a phone, full cards two by two on a tablet in portrait). */
  readonly grid: boolean;
}

const HEADER_HEIGHT = 64;
const HEADER_HEIGHT_SHORT = 44;
/** The matchup's height on a phone held sideways with four or more options: scans of about 40px (84px with its caption row), as the options need. */
const PHONE_LANDSCAPE_CROWDED_SUMMARY = 84;
/** An option card shorter than this on a phone held sideways is drawn compact (`#drawDefendOption`). */
export const DEFEND_COMPACT_BELOW = 120;
const WAITING_HEIGHT = 36;
const SECTION_GAP = 10;
/** On a phone held sideways with four or more options, whose cards need the height for two note lines. */
const SECTION_GAP_CROWDED = 6;
const SHEET_MARGIN_WIDE = 40;
const SHEET_MARGIN_NARROW = 8;
/**
 * The narrow (phone/tablet-portrait) options list's own floor: one row's title, cost/exhaust line, damage headline
 * and HP-after line (`#drawDefendOption`'s own fixed stack) need about this much before the next row's own panel
 * starts painting over the tail of it — found in browser verification (guided mode G7c follow-up): a plain even
 * split of whatever `options` had left often gave three-option rows nearer 70px, so "5-8 of 10 HP" ran straight
 * under the next card's own panel. `defendChoiceLayout` now reserves this per row *before* splitting the rest of
 * the sheet between the summary and the stack, rather than the other way around, so the options list is the one
 * section that never gets crushed to make room for the others.
 */
const OPTION_MIN_HEIGHT_NARROW = 92;
/** The source card on a wide sheet's rail: the rail is narrow, so its text wraps to more lines than the strip's. */
const SOURCE_HEIGHT_WIDE = 132;
/** The source card's strip on a narrow sheet (`SOURCE_STRIP_HEIGHT`'s shape). */
const SOURCE_HEIGHT_NARROW = 84;
// Hard floors, not the usual comfortable minimums — these only bind in the rare "many defenders, short viewport"
// case where there truly isn't room for everything at once, and the options list is the section that must not
// give any more up past this (`OPTION_MIN_HEIGHT_NARROW`'s own comment): a plain "one line of stack, one line
// of summary" is still legible, a defend option missing its damage headline or HP-after line isn't.
const STACK_MIN_NARROW = 64;
const STACK_MAX_NARROW = 150;
/** The stack's floor on a phone with five defenders: its heading and two rows, which is all it ever shows there. */
const STACK_MIN_CROWDED = 44;
const SUMMARY_MIN_NARROW = 90;
const SUMMARY_MAX_NARROW = 230;

/**
 * A phone held sideways (about 860x360) is wide and short: the one-column stack needs more height than it has, so the
 * stack, the waiting line and CONFIRM went under the matchup and nothing scrolled. It takes the wide shape, with the
 * rail at the right, in the same margins as a phone.
 */
function isWide(formFactor: FormFactor): boolean {
  return formFactor === "desktop" || formFactor === "tabletLandscape" || formFactor === "phoneLandscape";
}

/** `optionCount` defaults to 2 (the usual "No defense" plus one defender) for any caller that doesn't know the
 * real count yet — `defendOptionSlots` is the one place that actually needs it right, so a stale default here
 * only ever makes a first, throwaway layout call slightly too generous, never wrong once the real count is known. */
export function defendChoiceLayout(
  viewport: Rect,
  optionCount = 2,
  withSource = false,
  /** The most note lines (tag, windows, Tough / Overkill / Retaliate) any option carries: a compact card holds them (#1449). */
  noteLines = 0,
): DefendChoiceLayout {
  const formFactor = formFactorFor(viewport.width, viewport.height);
  const wide = isWide(formFactor);
  const margin = wide && formFactor !== "phoneLandscape" ? SHEET_MARGIN_WIDE : SHEET_MARGIN_NARROW;

  const sheet: Rect = {
    x: viewport.x + margin,
    y: viewport.y + margin,
    width: Math.max(280, viewport.width - margin * 2),
    height: Math.max(280, viewport.height - margin * 2),
  };

  const headerHeight = formFactor === "phoneLandscape" ? HEADER_HEIGHT_SHORT : HEADER_HEIGHT;
  const header: Rect = { x: sheet.x, y: sheet.y, width: sheet.width, height: headerHeight };
  // A phone held sideways with four or more options gives the matchup back what the options need to stay readable:
  // two rows of cards at 57px are text at a third of its size (#1449).
  const crowdedSideways = formFactor === "phoneLandscape" && optionCount > 3;
  const gap = crowdedSideways ? SECTION_GAP_CROWDED : SECTION_GAP;
  const bodyTop = header.y + header.height + gap;
  // Two or three options sideways keep full cards where the room under the matchup holds the stack of the most-noted one
  // at a readable scale; with more notes than that they are compact cards too (#1449).
  const sidewaysPlainSummary = Math.min(250, Math.round((sheet.y + sheet.height - bodyTop) * 0.45));
  const sidewaysPlainOptions = sheet.y + sheet.height - gap - (bodyTop + sidewaysPlainSummary + gap);
  const compactSideways =
    crowdedSideways ||
    (formFactor === "phoneLandscape" &&
      optionCount >= 2 &&
      sidewaysPlainOptions < defendFullCardFloor(noteLines) - 0.5);

  if (wide) {
    const railWidth = Math.round(sheet.width * 0.28);
    const mainWidth = sheet.width - railWidth - SECTION_GAP;
    const railX = sheet.x + mainWidth + SECTION_GAP;

    const commit: Rect = {
      x: railX,
      y: sheet.y + sheet.height - hit.primary - gap,
      width: railWidth,
      height: hit.primary,
    };
    const waitingOn: Rect = {
      x: railX,
      y: commit.y - WAITING_HEIGHT - SECTION_GAP,
      width: railWidth,
      height: WAITING_HEIGHT,
    };
    // The source card takes the rail's top while the stack keeps at least a few rows under it.
    const sourceFits = withSource && waitingOn.y - SECTION_GAP - bodyTop - SOURCE_HEIGHT_WIDE - SECTION_GAP >= 80;
    const source: Rect | null = sourceFits
      ? { x: railX, y: bodyTop, width: railWidth, height: SOURCE_HEIGHT_WIDE }
      : null;
    const stackTop = source ? source.y + source.height + SECTION_GAP : bodyTop;
    const stack: Rect = {
      x: railX,
      y: stackTop,
      width: railWidth,
      height: Math.max(0, waitingOn.y - SECTION_GAP - stackTop),
    };

    const summaryHeight = crowdedSideways ? PHONE_LANDSCAPE_CROWDED_SUMMARY : sidewaysPlainSummary;
    const summary: Rect = { x: sheet.x, y: bodyTop, width: mainWidth, height: summaryHeight };
    const options: Rect = {
      x: sheet.x,
      y: summary.y + summary.height + gap,
      width: mainWidth,
      height: Math.max(0, sheet.y + sheet.height - gap - (summary.y + summary.height + gap)),
    };

    return {
      formFactor,
      sheet,
      header,
      source,
      summary,
      options,
      stack,
      waitingOn,
      commit,
      compact: compactSideways,
      grid: false,
    };
  }

  // Narrow: one column, stacked top to bottom, Confirm full-width at the thumb.
  const commit: Rect = {
    x: sheet.x,
    y: sheet.y + sheet.height - hit.primary - SECTION_GAP,
    width: sheet.width,
    height: hit.primary,
  };
  const waitingOn: Rect = {
    x: sheet.x,
    y: commit.y - WAITING_HEIGHT - SECTION_GAP,
    width: sheet.width,
    height: WAITING_HEIGHT,
  };
  const bodyBottomForStack = waitingOn.y - SECTION_GAP;
  const count = Math.max(1, optionCount);
  // A full row holds the stack of the most-noted option at a scale that keeps its smallest text at the phone minimum.
  const rowFloor = Math.max(OPTION_MIN_HEIGHT_NARROW, defendFullCardFloor(noteLines));
  const fullRowsHeight = count * rowFloor + OPTION_GAP * (count - 1);
  const compactRows = Math.ceil(count / 2);
  // A phone's grid cell is a compact card (title, what it exhausts, the HP line, then its notes); a tablet's is a full
  // card with its picture, which the 750px-wide rows lose when squeezed to a compact card (#1449 review N4).
  const gridRow = formFactor === "phone" ? compactRowHeight(noteLines) : TABLET_GRID_ROW;
  const compactGridHeight = compactRows * gridRow + OPTION_GAP * (compactRows - 1);
  const build = (requiredOptionsHeight: number, stackMin = STACK_MIN_NARROW): DefendChoiceLayout => {
    // The source card's strip goes under the header only where the summary and the stack keep their floors beside it.
    const sourceRoom = SOURCE_HEIGHT_NARROW + SECTION_GAP;
    const sourceFits =
      withSource &&
      bodyBottomForStack - bodyTop - sourceRoom - requiredOptionsHeight - SECTION_GAP * 2 >=
        SUMMARY_MIN_NARROW + stackMin;
    const source: Rect | null = sourceFits
      ? { x: sheet.x, y: bodyTop, width: sheet.width, height: SOURCE_HEIGHT_NARROW }
      : null;
    const contentTop = bodyTop + (source ? sourceRoom : 0);
    const contentHeight = bodyBottomForStack - contentTop;

    // The options list is sized first, against its own floor, and the summary/stack split whatever it leaves —
    // the opposite order from the old "options get whatever's left" split, which is what let a cramped viewport
    // crush option rows below their own readable minimum (this file's own `OPTION_MIN_HEIGHT_NARROW` comment).
    const summaryStackFloor = SUMMARY_MIN_NARROW + stackMin;
    const summaryStackBudget = contentHeight - requiredOptionsHeight - SECTION_GAP * 2;
    // Only when even the summary/stack floors can't be met does the options list give any of its own floor back —
    // never below one row's own minimum, so a pathologically short viewport still reads as "too small" rather than
    // silently overlapping again.
    const optionsHeight =
      summaryStackBudget < summaryStackFloor
        ? Math.max(OPTION_MIN_HEIGHT_NARROW, requiredOptionsHeight - (summaryStackFloor - summaryStackBudget))
        : requiredOptionsHeight;
    const summaryStackHeight = Math.max(summaryStackFloor, contentHeight - optionsHeight - SECTION_GAP * 2);

    const stackHeight = Math.min(STACK_MAX_NARROW, Math.max(stackMin, Math.round(summaryStackHeight * 0.36)));
    const stack: Rect = { x: sheet.x, y: bodyBottomForStack - stackHeight, width: sheet.width, height: stackHeight };

    const summaryHeight = Math.min(SUMMARY_MAX_NARROW, Math.max(SUMMARY_MIN_NARROW, summaryStackHeight - stackHeight));
    const summary: Rect = { x: sheet.x, y: contentTop, width: sheet.width, height: summaryHeight };
    const options: Rect = {
      x: sheet.x,
      y: summary.y + summary.height + SECTION_GAP,
      width: sheet.width,
      height: Math.max(0, stack.y - SECTION_GAP - (summary.y + summary.height + SECTION_GAP)),
    };

    return {
      formFactor,
      sheet,
      header,
      source,
      summary,
      options,
      stack,
      waitingOn,
      commit,
      compact: false,
      grid: false,
    };
  };
  // A tablet in portrait is wide enough for two full cards across: four or more go two by two, never as rows.
  if (count >= 4 && formFactor === "tabletPortrait") return { ...build(compactGridHeight), grid: true };
  const rowsLayout = build(fullRowsHeight);
  // On a phone, two or more defenders where full rows would leave each under the height its stack needs at a readable
  // scale (the floor above) go two by two as compact cards, readable at their own size: a card scaled below the phone's
  // minimum text size is the wrong card, not a smaller one (#1449).
  const rowHeight = (rowsLayout.options.height - OPTION_GAP * (count - 1)) / count;
  if (formFactor === "phone" && count >= 2 && rowHeight < rowFloor - 0.5)
    return {
      ...build(compactGridHeight, count >= 4 ? STACK_MIN_CROWDED : STACK_MIN_NARROW),
      compact: true,
      grid: true,
    };
  // Rows of four or more that are readable only as the compact card (under its own height, `DEFEND_COMPACT_BELOW`) are
  // drawn compact, as the dock's are.
  return { ...rowsLayout, compact: formFactor === "phone" && count >= 4 && rowHeight < DEFEND_COMPACT_BELOW };
}

const OPTION_GAP = 8;
/** A compact option card's height in the two-column grid of a crowded narrow sheet (`DEFEND_COMPACT_BELOW` is above it). */
const COMPACT_ROW = 76;
/** A compact card with its notes: 76px holds one note line, a second takes it to 84 and each further one is 14 more. */
export const compactRowHeight = (noteLines: number): number => Math.max(COMPACT_ROW, 56 + noteLines * 14);
/**
 * Whether a compact card with `y` the top of its keyword line ("Tough · Retaliate 1") has no room above `bottom` for the
 * windows line under it, so the two share one: a phone held sideways, whose two rows of cards have no height to grow.
 */
export const compactNotesShareLine = (y: number, bottom: number): boolean => y + 12 + 2 + 12 > bottom + 0.5;
/** Whether two 9px lines from `y` end inside the card, into the pad under `bottom`. */
export const compactNotesStackSmall = (y: number, bottom: number): boolean => y + 11 + 11 <= bottom + 4;
/** A full card's row in a tablet's two-column grid: the scan beside its text, about the card's usual height. */
const TABLET_GRID_ROW = 170;
/** Below this an option card stops holding its defender's scan beside a title, an exhaust line and a damage line. */
const OPTION_MIN_MAIN_AXIS = 220;
/** A phone held sideways has the width for three cards across only at this narrower floor (three defenders, 860x360). */
const OPTION_MIN_MAIN_AXIS_SHORT = 190;

/**
 * One rect per option: a row on phone/tablet-portrait (there's no width to spare for a second column), a side-by-side
 * card on tablet-landscape/desktop (D10's own "Your options" row) — until there isn't room for one at a readable
 * width, at which point it wraps into more rows rather than squeezing every option into an unreadable sliver, the
 * same floor `cardRow`/`wrapChipsToRows` hold for their own content.
 */
export function defendOptionSlots(
  area: Rect,
  count: number,
  formFactor: FormFactor,
  /** Relative height each stacked row needs (1 = a plain option), so a row with a longer consequence line gets more. */
  weights?: readonly number[],
  /** Whether the layout chose the two-column grid (`DefendChoiceLayout.grid`); left out, four or more squeezed rows go to it. */
  grid?: boolean,
): readonly Rect[] {
  if (count <= 0) return [];
  const asGrid =
    grid ??
    (count >= 4 &&
      (formFactor === "tabletPortrait" || (area.height - OPTION_GAP * (count - 1)) / count < OPTION_MIN_HEIGHT_NARROW));
  if (!isWide(formFactor) && asGrid) {
    // The crowded sheet's compact grid (`defendChoiceLayout`): two columns of compact cards.
    const rows = Math.ceil(count / 2);
    const width = (area.width - OPTION_GAP) / 2;
    // A phone's compact cards are never stretched past their own shape when the area has more room than they need.
    const room = (area.height - OPTION_GAP * (rows - 1)) / rows;
    const height = formFactor === "phone" ? Math.min(room, DEFEND_COMPACT_BELOW - 1) : room;
    return Array.from({ length: count }, (_unused, index) => ({
      x: area.x + (index % 2) * (width + OPTION_GAP),
      y: area.y + Math.floor(index / 2) * (height + OPTION_GAP),
      width,
      height,
    }));
  }
  if (!isWide(formFactor) && weights && weights.length === count) {
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    const room = area.height - OPTION_GAP * (count - 1);
    let y = area.y;
    return weights.map((weight) => {
      const height = (room * weight) / total;
      const slot = { x: area.x, y, width: area.width, height };
      y += height + OPTION_GAP;
      return slot;
    });
  }
  if (!isWide(formFactor)) {
    // Divides evenly rather than holding a minimum row height: unlike a fanned hand of cards, a text row has
    // nothing left to show once it's a sliver, so there is no "collapse to a spine" fallback here — a caller with
    // more options than read well at the current height shows the first few plus "+N more", the same overflow
    // `scenes/choice.ts`'s own generic option list already uses.
    const height = (area.height - OPTION_GAP * (count - 1)) / count;
    return Array.from({ length: count }, (_unused, index) => ({
      x: area.x,
      y: area.y + index * (height + OPTION_GAP),
      width: area.width,
      height,
    }));
  }

  const fitsAcross = Math.max(
    1,
    Math.min(
      count,
      Math.floor(
        (area.width + OPTION_GAP) /
          ((formFactor === "phoneLandscape" ? OPTION_MIN_MAIN_AXIS_SHORT : OPTION_MIN_MAIN_AXIS) + OPTION_GAP),
      ),
    ),
  );
  // Four options sideways go two by two, five or six three and two or three: two rows, never a lone card across.
  const perRow = formFactor === "phoneLandscape" && count > 3 ? Math.min(fitsAcross, Math.ceil(count / 2)) : fitsAcross;
  const rows = Math.ceil(count / perRow);
  const rowHeight = (area.height - OPTION_GAP * (rows - 1)) / rows;

  const slots: Rect[] = [];
  for (let row = 0; row < rows; row++) {
    const start = row * perRow;
    const inRow = Math.min(perRow, count - start);
    const width = (area.width - OPTION_GAP * (inRow - 1)) / inRow;
    for (let col = 0; col < inRow; col++) {
      slots.push({
        x: area.x + col * (width + OPTION_GAP),
        y: area.y + row * (rowHeight + OPTION_GAP),
        width,
        height: rowHeight,
      });
    }
  }
  return slots;
}

/** A card scan's width over its height (63mm × 88mm). */
const CARD_ASPECT = 63 / 88;
const MATCHUP_PAD = 12;
const CAPTION_HEIGHT = 16;

/**
 * The incoming-attack card's own insides: the attacker's scan, what it is swinging with, and the character it is
 * aimed at, read left to right like the sentence in the header — then the notes, beside the matchup where there is
 * width for them and under it where there isn't (phone).
 */
export interface DefendMatchupLayout {
  readonly attacker: Rect;
  /** "ATK 3", the arrow, and the facedown boost backs — between the two scans. */
  readonly middle: Rect;
  readonly target: Rect;
  /** One caption line under each scan. */
  readonly attackerCaption: Rect;
  readonly targetCaption: Rect;
  readonly notes: Rect;
}

export function defendMatchupLayout(summary: Rect, formFactor: FormFactor): DefendMatchupLayout {
  const wide = isWide(formFactor);
  const innerTop = summary.y + MATCHUP_PAD + CAPTION_HEIGHT; // the eyebrow line sits above the scans
  const rowHeight = wide
    ? summary.height - MATCHUP_PAD * 2 - CAPTION_HEIGHT * 2
    : Math.round((summary.height - MATCHUP_PAD * 2 - CAPTION_HEIGHT * 2) * 0.62);
  const cardHeight = Math.max(40, rowHeight);
  const cardWidth = Math.round(cardHeight * CARD_ASPECT);
  const middleWidth = Math.max(96, Math.min(150, Math.round(cardWidth * 1.1)));

  const attacker: Rect = { x: summary.x + MATCHUP_PAD, y: innerTop, width: cardWidth, height: cardHeight };
  const middle: Rect = { x: attacker.x + cardWidth + 8, y: innerTop, width: middleWidth, height: cardHeight };
  const target: Rect = { x: middle.x + middleWidth + 8, y: innerTop, width: cardWidth, height: cardHeight };
  const captionY = innerTop + cardHeight + 3;
  const attackerCaption: Rect = {
    x: attacker.x,
    y: captionY,
    width: cardWidth + Math.round(middleWidth * 0.3),
    height: CAPTION_HEIGHT,
  };
  const targetCaption: Rect = {
    x: target.x - Math.round(middleWidth * 0.65),
    y: captionY,
    width: cardWidth + Math.round(middleWidth * 0.65),
    height: CAPTION_HEIGHT,
  };

  const matchupRight = target.x + cardWidth;
  const notes: Rect = wide
    ? {
        x: matchupRight + 16,
        y: innerTop,
        width: Math.max(0, summary.x + summary.width - MATCHUP_PAD - (matchupRight + 16)),
        height: summary.height - MATCHUP_PAD * 2 - CAPTION_HEIGHT,
      }
    : {
        x: summary.x + MATCHUP_PAD,
        y: captionY + CAPTION_HEIGHT + 2,
        width: summary.width - MATCHUP_PAD * 2,
        height: Math.max(0, summary.y + summary.height - MATCHUP_PAD - (captionY + CAPTION_HEIGHT + 2)),
      };
  return { attacker, middle, target, attackerCaption, targetCaption, notes };
}

/** An option card's usual height: it is drawn top-aligned in its cell, no taller than this unless its text needs more. */
export const DEFEND_OPTION_HEIGHT = 190;

/**
 * How tall an option card is drawn in a cell `cellHeight` tall, given the height its text stack needs (pads
 * included), and the scale that stack is drawn at. The card grows past its usual height to hold the stack, up to
 * the whole cell; only when the cell itself is too short does the text step down. The card never ends above its
 * own last line (issue #125: "2-5 of 10 HP" ran out of the bottom of the card).
 */
export function defendOptionFit(cellHeight: number, contentHeight: number): { height: number; scale: number } {
  const height = Math.min(cellHeight, Math.max(DEFEND_OPTION_HEIGHT, contentHeight));
  return { height, scale: contentHeight > height ? height / contentHeight : 1 };
}

/** Where an option card's scan goes, or null when the card is too narrow to hold one beside its text. */
export function defendOptionPicture(slot: Rect): Rect | null {
  const height = Math.min(slot.height - 16, 160);
  const width = Math.round(height * CARD_ASPECT);
  if (height < 40 || slot.width - width - 30 < 120) return null;
  return { x: slot.x + 8, y: slot.y + 8, width, height };
}

/** Height of the one-line captions in the matchup's middle column ("base atk", "+1 boost"). */
const MIDDLE_LABEL_HEIGHT = 12;
/** A stat number's drawn height over its font size, with a little to spare for the glyphs' descent. */
const STAT_HEIGHT_RATIO = 1.2;

/**
 * The matchup's middle column, top to bottom: "BASE ATK", the number, the arrow to the target, the facedown boost
 * backs, "+N BOOST". On a tall column it is the layout the scene always drew; on the short one a phone's summary gives
 * it (about 60 px at 360 wide) the arrow used to run through the "+1 BOOST" caption, so the stack is measured from
 * the caption up: the arrow sits just above it, and the number gives up size, then the "BASE ATK" caption, then the
 * arrow's own height, before anything overlaps.
 */
export interface DefendMiddleLayout {
  /** Where "BASE ATK" goes, or null when the column is too short to spare the line. */
  readonly baseLabelY: number | null;
  readonly atkY: number;
  readonly atkSize: number;
  /** The arrow's centre line, and half its height (the head's). */
  readonly arrowY: number;
  readonly arrowHalf: number;
  /** The facedown backs row's top, and the tallest a back may be drawn (the scene needs 22 to draw any). */
  readonly backsY: number;
  readonly backHeight: number;
  readonly boostLabelY: number;
}

export function defendMiddleLayout(mid: Rect): DefendMiddleLayout {
  const boostLabelY = mid.y + mid.height - MIDDLE_LABEL_HEIGHT;
  const wanted = Math.min(44, Math.max(18, Math.round(mid.height * 0.24)));
  const variants = [
    { label: true, half: 10 },
    { label: false, half: 10 },
    { label: false, half: 6 },
  ] as const;
  let result: DefendMiddleLayout | null = null;
  for (const [index, variant] of variants.entries()) {
    const atkY = mid.y + (variant.label ? 15 : 2);
    const limit = boostLabelY - 2 - variant.half;
    const roomy = atkY + wanted + 16;
    const arrowY = Math.min(roomy, limit);
    // The number may shrink to what fits between its own top and the arrow's.
    const fits = Math.floor((arrowY - variant.half - 2 - atkY) / STAT_HEIGHT_RATIO);
    const atkSize = arrowY === roomy ? wanted : Math.min(wanted, fits);
    const backsY = arrowY + 14;
    result = {
      baseLabelY: variant.label ? mid.y + 2 : null,
      atkY,
      atkSize: Math.max(10, atkSize),
      arrowY,
      arrowHalf: variant.half,
      backsY,
      backHeight: Math.min(64, boostLabelY - 4 - backsY),
      boostLabelY,
    };
    if (atkSize >= 16 || index === variants.length - 1) break;
  }
  return result!;
}
