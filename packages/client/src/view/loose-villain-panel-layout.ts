/**
 * Where the step panel of a docked villain phase puts its parts (#659): a tall side panel
 * beside the table, or a short dock along its foot. Pure rectangles; `ui/loose-villain-panel.ts` draws into them.
 */
import type { Rect } from "./layout.js";

export type StepPanelShape = "side" | "dock";

/** The dock's height on an upright tablet: the five steps in a row, what is happening, and the named button. */
export const VILLAIN_SHORT_DOCK = 158;
/** On a phone held sideways: the steps' row over one of the words beside the buttons. */
export const VILLAIN_LOW_DOCK = 88;
/** On a short table: the same, with room for the keys that hang over its buttons. */
export const VILLAIN_SHORT_TABLE_DOCK = 122;
/** The same opened for "All details": the most that leaves the table above it whole on the shortest tablet. */
export const VILLAIN_OPEN_DOCK = 280;

export interface StepPanelNeeds {
  /** Choices offered as buttons of their own (who defends); 0 for one named button, or none. */
  readonly choices: number;
  /** A second button beside the named one (Skip it, Nevermind). */
  readonly second: boolean;
  /** False with nothing to "Show that again": a dock's answers then take that button's place too. */
  readonly again?: boolean;
  /** The choices are sentences: an upright phone's dock gives each a row. */
  readonly rows?: boolean;
}

const SENTENCE_ROW = 40;

/** The height an upright phone's dock needs for `rows` choices that each take a row, with the card and Confirm. */
export const sentenceDockHeight = (rows: number): number => 158 + rows * (SENTENCE_ROW + 4);

export interface StepPanelLayout {
  readonly shape: StepPanelShape;
  readonly panel: Rect;
  /** Empty in the dock, where the title bar already says which round and phase it is. */
  readonly title: Rect;
  readonly auto: Rect;
  readonly skip: Rect;
  readonly hide: Rect;
  readonly log: Rect;
  /** "All details": the dock's last control; in the side panel, where "Show that again" otherwise stands. */
  readonly details: Rect;
  readonly steps: readonly Rect[];
  /** The dock's row the steps share out (`dockSteps`); empty in the side panel. */
  readonly stepsRow: Rect;
  /**
   * Opens the five controls over the steps' row, on a dock too narrow for both (an upright phone's). Empty where they
   * stand beside the steps.
   */
  readonly menu: Rect;
  /** "Happening now"; empty in the dock. */
  readonly nowLabel: Rect;
  readonly card: Rect;
  readonly headline: Rect;
  readonly text: Rect;
  /** The last lines of the phase's log; empty in the dock and where the panel has no room. */
  readonly recent: Rect;
  /** The framed box at the foot of the side panel; empty in the dock. */
  readonly box: Rect;
  readonly boxTitle: Rect;
  readonly choices: readonly Rect[];
  readonly primary: Rect;
  readonly second: Rect;
  readonly footnote: Rect;
  readonly again: Rect;
}

const NONE: Rect = { x: 0, y: 0, width: 0, height: 0 };

/** `count` equal cells across `row`. */
function across(row: Rect, count: number, gap: number): Rect[] {
  const width = (row.width - gap * (count - 1)) / count;
  return Array.from({ length: count }, (_, index) => ({ ...row, x: row.x + index * (width + gap), width }));
}

const MENU_WIDTH = 36;
/** "Show that again" in a dock is a symbol. */
const AGAIN_WIDTH = 56;

/**
 * The dock's steps in `row`: the `active` one wide enough for its name, the others for their number (-1: all alike). With
 * `details` wide room kept at the end for "All details".
 */
export function dockSteps(
  row: Rect,
  active: number,
  details: number,
): { readonly steps: readonly Rect[]; readonly details: Rect } {
  const gap = 4;
  const width = row.width - (details > 0 ? details + gap : 0);
  const beside = { ...row, x: row.x + width + gap, width: details };
  if (active < 0) return { steps: across({ ...row, width }, 5, gap), details: details > 0 ? beside : NONE };
  const small = Math.round(Math.min(64, Math.max(26, width * 0.13)));
  let x = row.x;
  const steps = Array.from({ length: 5 }, (_, index) => {
    const step = { ...row, x, width: index === active ? width - (small + gap) * 4 : small };
    x += step.width + gap;
    return step;
  });
  return { steps, details: details > 0 ? beside : NONE };
}

function dockLayout(panel: Rect, needs: StepPanelNeeds): StepPanelLayout {
  const pad = 8;
  const gap = 4;
  const x = panel.x + pad;
  const width = panel.width - pad * 2;
  const top: Rect = { x, y: panel.y + pad, width, height: 28 };
  const narrow = panel.width < 600;
  // Auto, Skip, Hide and Log stand at the end of the steps' row, or behind one button there.
  const all = narrow ? MENU_WIDTH : 62 * 5 + gap * 4;
  const stepsRow: Rect = { ...top, width: width - all - gap };
  const end: Rect = { ...top, x: x + width - all, width: all };
  const menu = narrow ? end : NONE;
  const controls = across(narrow ? stepsRow : end, 5, gap);
  const { steps } = dockSteps(stepsRow, -1, 0);
  const parts = { panel, controls, steps, stepsRow, menu, top } as const;
  if (panel.height < VILLAIN_SHORT_DOCK) return lowDock(parts, needs);
  if (needs.rows && needs.choices > 0) return sentenceDock(parts, needs);
  if (narrow && needs.choices > 0) return choiceDock(parts, needs);
  const foot: Rect = { x, y: panel.y + panel.height - pad - 42, width, height: 42 };
  const middle: Rect = { x, y: top.y + top.height + gap, width, height: foot.y - gap - (top.y + top.height + gap) };
  // The picture is a thumbnail (a tap reads it): opened, the room goes to the words.
  const cardWidth = Math.min(72, Math.round(middle.height * 0.716));
  const card: Rect = { ...middle, width: cardWidth, height: Math.round(cardWidth / 0.716) };
  const textX = card.x + card.width + 10;
  const textWidth = x + width - textX;
  const headline: Rect = { x: textX, y: middle.y, width: textWidth, height: 25 };
  const text: Rect = { x: textX, y: headline.y + 26, width: textWidth, height: Math.max(0, middle.height - 26) };
  // As wide as the named button needs once one of several choices is picked, else a symbol's.
  const last = needs.choices > 0 ? 132 : AGAIN_WIDTH;
  const again: Rect = { ...foot, x: x + width - last, width: last };
  const alone = needs.again === false && needs.choices === 0;
  const answers: Rect = alone ? foot : { ...foot, width: width - again.width - gap };
  // Several choices and a second answer share the row; the named button then takes "Show that again"'s place.
  const cells = needs.choices > 0 ? across(answers, needs.choices + (needs.second ? 1 : 0), gap) : [];
  const [primary, second] = cells.length
    ? [again, needs.second ? cells.at(-1)! : NONE]
    : needs.second
      ? across(answers, 2, gap)
      : [answers, NONE];
  return {
    ...dockRow(parts),
    card,
    headline,
    text,
    choices: cells.slice(0, needs.choices),
    primary: primary!,
    second: second!,
    again,
  };
}

interface DockParts {
  readonly panel: Rect;
  readonly top: Rect;
  readonly controls: readonly Rect[];
  readonly steps: readonly Rect[];
  readonly stepsRow: Rect;
  readonly menu: Rect;
}

/** What every dock has alike: the steps' row, and nothing of the side panel's own. */
const dockRow = ({ panel, controls, steps, stepsRow, menu }: DockParts) =>
  ({
    shape: "dock",
    panel,
    title: NONE,
    auto: controls[0]!,
    skip: controls[1]!,
    hide: controls[2]!,
    log: controls[3]!,
    details: controls[4]!,
    steps,
    stepsRow,
    menu,
    nowLabel: NONE,
    recent: NONE,
    box: NONE,
    boxTitle: NONE,
    footnote: NONE,
  }) as const;

/** The choices, the second answer and the named button, which is drawn at `again` while there are choices. */
const answerCells = (cells: readonly Rect[], needs: StepPanelNeeds) => {
  const named = cells.at(-1)!;
  return {
    choices: cells.slice(0, needs.choices),
    second: needs.second ? cells[needs.choices]! : NONE,
    primary: named,
    again: named,
  };
};

/** One row under the steps: the words, and every button beside them. */
function lowDock(parts: DockParts, needs: StepPanelNeeds): StepPanelLayout {
  const { panel, top } = parts;
  const gap = 4;
  const row = 40;
  const y = top.y + top.height + gap;
  const height = panel.y + panel.height - 8 - y;
  const count = needs.choices + (needs.second ? 1 : 0) + 1;
  const wordsWidth = Math.round(top.width * (needs.choices > 2 ? 0.28 : 0.46));
  const card: Rect = { x: top.x, y, width: Math.round(Math.min(height, 90) * 0.716), height: Math.min(height, 90) };
  const textX = card.x + card.width + 8;
  const textWidth = top.x + wordsWidth - textX;
  const foot: Rect = {
    x: top.x + wordsWidth + gap * 2,
    y: panel.y + panel.height - 8 - row,
    width: top.width - wordsWidth - gap * 2,
    height: row,
  };
  const base = {
    ...dockRow(parts),
    card,
    headline: { x: textX, y, width: textWidth, height: 20 },
    text: { x: textX, y: y + 21, width: textWidth, height: Math.max(0, height - 21) },
  };
  if (needs.choices > 0) return { ...base, ...answerCells(across(foot, count, gap), needs) };
  const again: Rect = { ...foot, x: foot.x + foot.width - AGAIN_WIDTH, width: AGAIN_WIDTH };
  const room = needs.again === false ? foot : { ...foot, width: foot.width - again.width - gap };
  const answers = across(room, count, gap);
  return {
    ...base,
    choices: [],
    ...(needs.second ? { primary: answers[0]!, second: answers[1]! } : { primary: room, second: NONE }),
    again,
  };
}

/** An upright phone's: the choices in rows of three or four, which take the words' place when one row is not enough. */
function choiceDock(parts: DockParts, needs: StepPanelNeeds): StepPanelLayout {
  const { panel, top } = parts;
  const gap = 4;
  const count = needs.choices + (needs.second ? 1 : 0) + 1;
  const perRow = count <= 3 ? count : count <= 6 ? 3 : 4;
  const rows = Math.ceil(count / perRow);
  const height = rows > 1 ? 38 : 42;
  const footY = panel.y + panel.height - 8 - rows * height - (rows - 1) * gap;
  const cells = Array.from({ length: rows }, (_, row) =>
    across(
      { ...top, y: footY + row * (height + gap), height },
      // The last row's cells share the whole width.
      row < rows - 1 ? perRow : count - perRow * (rows - 1),
      gap,
    ),
  ).flat();
  const y = top.y + top.height + gap;
  const room = footY - gap - y;
  const cardWidth = Math.round(Math.min(room, 60) * 0.716);
  const card: Rect = { x: top.x, y, width: cardWidth, height: Math.min(room, 60) };
  const textX = card.x + card.width + 8;
  const textWidth = top.x + top.width - textX;
  return {
    ...dockRow(parts),
    card,
    headline: { x: textX, y, width: textWidth, height: Math.min(room, 24) },
    text: { x: textX, y: y + 25, width: textWidth, height: Math.max(0, room - 25) },
    ...answerCells(cells, needs),
  };
}

/** An upright phone's "choose one": a row for each option, as wide as the dock, and Confirm under them. */
function sentenceDock(parts: DockParts, needs: StepPanelNeeds): StepPanelLayout {
  const { panel, top } = parts;
  const gap = 4;
  const foot: Rect = { ...top, y: panel.y + panel.height - 8 - 42, height: 42 };
  const firstRow = foot.y - needs.choices * (SENTENCE_ROW + gap);
  const choices = Array.from({ length: needs.choices }, (_, index) => ({
    ...top,
    y: firstRow + index * (SENTENCE_ROW + gap),
    height: SENTENCE_ROW,
  }));
  const y = top.y + top.height + gap;
  const room = Math.max(0, firstRow - gap - y);
  const cardHeight = Math.min(room, 90);
  const card: Rect = { x: top.x, y, width: Math.round(cardHeight * 0.716), height: cardHeight };
  const textX = card.x + card.width + 8;
  const textWidth = top.x + top.width - textX;
  return {
    ...dockRow(parts),
    card,
    headline: { x: textX, y, width: textWidth, height: Math.min(room, 24) },
    text: { x: textX, y: y + 25, width: textWidth, height: Math.max(0, room - 25) },
    choices,
    second: NONE,
    primary: foot,
    again: foot,
  };
}

/** A headline shorter than a line of its type is not drawn, and a card narrower than this pictures nothing. */
const HEADLINE_LINE = 25;
const CARD_LEAST = 40;
/** The height a long ally's answer takes, at its smallest type. */
const LONG_ANSWER = 52;
/** The least a picture keeps in the roomy arrangement before the tight one is taken. */
const CARD_ROOMY = 56;
/** Below this the roomy step rows leave the words a line or so, whatever is asked. */
const ROOMY_LEAST = 560;

/** `tight`: thinner step rows and buttons, for a panel the roomy arrangement does not fit. */
function sideLayout(panel: Rect, needs: StepPanelNeeds, tight: boolean): StepPanelLayout {
  const pad = panel.width < 480 ? 12 : 16;
  const gap = 8;
  const x = panel.x + pad;
  const width = panel.width - pad * 2;
  const header: Rect = { x, y: panel.y + 12, width, height: 40 };
  const hide: Rect = { ...header, x: x + width - 84, width: 84 };
  const auto: Rect = { ...header, x: hide.x - gap - 96, width: 96 };
  const title: Rect = { ...header, width: auto.x - gap - x };
  // A short screen takes thinner step rows, so the box at the foot keeps its room.
  const short = panel.height < 800;
  const stepHeight = tight ? 20 : short ? 26 : 32;
  const stepGap = tight ? 2 : short ? 4 : 6;
  const steps = Array.from({ length: 5 }, (_, index) => ({
    x,
    y: header.y + header.height + (tight ? 6 : 10) + index * (stepHeight + stepGap),
    width,
    height: stepHeight,
  }));
  const bottom = panel.y + panel.height - 12;
  const footer: Rect = { x, y: bottom - 36, width, height: 30 };
  const [log, again, skip] = across(footer, 3, gap);
  const inner = 12;

  // Choices in one row while each keeps 108 px; else in two rows of two or three.
  const across108 = Math.floor((width - inner * 2) / 108);
  const perRow =
    needs.choices === 0
      ? 0
      : needs.choices <= across108
        ? needs.choices
        : Math.max(2, Math.min(3, Math.ceil(needs.choices / 2)));
  const rows = perRow === 0 ? 0 : Math.ceil(needs.choices / perRow);
  // The named button's row is kept before it has a button: no choice moves when one is picked.
  const answerHeight = tight ? 40 : 52;
  // Tight, "Nothing moves until you press" gives its line up.
  const noteHeight = tight ? 0 : 16;
  // Under the named button: room for a key glyph that hangs there. Tight, its glyph sits on it.
  const under = tight ? 8 : 14 + inner;
  // Tight, a choice takes what the steps and a small picture leave: a long ally's answer needs more than one line.
  // Where that is too little for one, the picture gives way and only the headline's line is kept.
  const spare = footer.y - 10 - (steps[4]!.y + stepHeight + 6) - (34 + under + noteHeight + answerHeight);
  const each = (kept: number): number => Math.floor((spare - kept) / Math.max(1, rows)) - gap;
  const fitted = Math.max(40, Math.min(64, each(CARD_ROOMY + 10)), Math.min(LONG_ANSWER, each(HEADLINE_LINE + 4)));
  const choiceHeight = tight ? fitted : rows > 1 ? 58 : 78;
  const boxHeight = 30 + 4 + noteHeight + rows * (choiceHeight + gap) + answerHeight + under;
  const box: Rect = { x, y: footer.y - 10 - boxHeight, width, height: boxHeight };
  const boxTitle: Rect = { x: x + inner, y: box.y + 10, width: width - inner * 2, height: 16 };
  // The footnote stands over the answers: their key glyphs hang under them.
  const footnote: Rect = {
    x: x + inner,
    y: boxTitle.y + boxTitle.height + 4,
    width: width - inner * 2,
    height: noteHeight,
  };
  const choicesTop = footnote.y + footnote.height + 6;
  const choices = Array.from({ length: needs.choices }, (_, index) => {
    const row = across({ x: x + inner, y: 0, width: width - inner * 2, height: choiceHeight }, perRow, gap);
    return { ...row[index % perRow]!, y: choicesTop + Math.floor(index / perRow) * (choiceHeight + gap) };
  });
  const answers: Rect = {
    x: x + inner,
    y: choicesTop + rows * (choiceHeight + gap),
    width: width - inner * 2,
    height: answerHeight,
  };
  const [primary, second] = needs.second ? across(answers, 2, gap) : [answers, NONE];

  const nowLabel: Rect = tight ? NONE : { x, y: steps[4]!.y + stepHeight + 12, width, height: 16 };
  const cardTop = tight ? steps[4]!.y + stepHeight + 6 : nowLabel.y + nowLabel.height + 6;
  const wanted = Math.min(132, Math.round(width * 0.26), Math.max(0, Math.round((box.y - 10 - cardTop) * 0.716)));
  const cardWidth = wanted < CARD_LEAST ? 0 : wanted;
  const card: Rect = { x, y: cardTop, width: cardWidth, height: Math.round(cardWidth / 0.716) };
  const textX = card.x + (cardWidth === 0 ? 0 : cardWidth + 12);
  const room = Math.min(56, box.y - 4 - cardTop);
  const headlineHeight = room < HEADLINE_LINE ? 0 : room;
  const headline: Rect = { x: textX, y: cardTop, width: x + width - textX, height: headlineHeight };
  const textHeight = Math.max(0, Math.min(card.height - 60, box.y - 10 - (cardTop + 60)));
  const text: Rect = { x: textX, y: cardTop + 60, width: headline.width, height: Math.max(textHeight, 0) };
  const recentTop = cardTop + Math.max(card.height, 60 + text.height) + 10;
  const recent: Rect = { x, y: recentTop, width, height: Math.max(0, box.y - 10 - recentTop) };
  return {
    shape: "side",
    panel,
    title,
    auto,
    skip: skip!,
    hide,
    log: log!,
    details: again!,
    steps,
    stepsRow: NONE,
    menu: NONE,
    nowLabel,
    card,
    headline,
    text,
    recent,
    box,
    boxTitle,
    choices,
    primary: primary!,
    second: second!,
    footnote,
    again: again!,
  };
}

/** What a character of the words takes at the size they are drawn, a line of them, and the least a button can say. */
const WORDS = { char: 7.4, line: 18 } as const;
const LEAST_ANSWER = 84;

/**
 * Whether the dock can ask about these interrupts: every answer wide enough to read and clear of the steps, a line of
 * words over them, and all of the warning that the damage is a cost (#1655).
 */
export function dockAsksInterrupt(panel: Rect, interrupts: number, warning: string | null): boolean {
  const { choices, text, steps } = dockLayout(panel, { choices: interrupts > 1 ? interrupts : 0, second: true });
  const under = steps[0]!.y + steps[0]!.height;
  if (choices.some((at) => at.width < LEAST_ANSWER || at.y < under)) return false;
  const lines = Math.floor((text.height + 1) / WORDS.line);
  const perLine = Math.floor(text.width / WORDS.char);
  return lines >= 1 && (warning === null || lines * perLine >= warning.length);
}

export function stepPanelLayout(shape: StepPanelShape, panel: Rect, needs: StepPanelNeeds): StepPanelLayout {
  if (shape === "dock") return dockLayout(panel, needs);
  const roomy = panel.height >= ROOMY_LEAST ? sideLayout(panel, needs, false) : null;
  return roomy && roomy.card.height >= CARD_ROOMY ? roomy : sideLayout(panel, needs, true);
}

/** Whether the panel holds the steps and every answer apart. Where it cannot, the question takes the full screen. */
export function stepPanelFits(shape: StepPanelShape, panel: Rect, needs: StepPanelNeeds): boolean {
  if (shape === "dock") return true;
  const { steps, box } = stepPanelLayout(shape, panel, needs);
  return box.y >= steps[4]!.y + steps[4]!.height;
}
