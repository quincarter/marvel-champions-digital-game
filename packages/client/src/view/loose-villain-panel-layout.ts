/**
 * Where the step panel of a docked villain phase puts its parts (#659): a tall side panel
 * beside the table, or a short dock along its foot. Pure rectangles; `ui/loose-villain-panel.ts` draws into them.
 */
import type { Rect } from "./layout.js";

export type StepPanelShape = "side" | "dock";

/** The dock's height on an upright tablet: the five steps in a row, what is happening, and the named button. */
export const VILLAIN_SHORT_DOCK = 158;
/** The same opened for "All details": the most that leaves the table above it whole on the shortest tablet. */
export const VILLAIN_OPEN_DOCK = 280;

export interface StepPanelNeeds {
  /** Choices offered as buttons of their own (who defends); 0 for one named button, or none. */
  readonly choices: number;
  /** A second button beside the named one (Skip it, Nevermind). */
  readonly second: boolean;
}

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

function dockLayout(panel: Rect, needs: StepPanelNeeds): StepPanelLayout {
  const pad = 8;
  const gap = 4;
  const x = panel.x + pad;
  const width = panel.width - pad * 2;
  const top: Rect = { x, y: panel.y + pad, width, height: 28 };
  // Auto, Skip, Hide and Log stand at the end of the steps' row.
  const control = 62;
  const all = control * 5 + gap * 4;
  const controls = across({ ...top, x: x + width - all, width: all }, 5, gap);
  const steps = across({ ...top, width: width - all - gap }, 5, 4);
  const foot: Rect = { x, y: panel.y + panel.height - pad - 42, width, height: 42 };
  const middle: Rect = { x, y: top.y + top.height + gap, width, height: foot.y - gap - (top.y + top.height + gap) };
  // The picture is a thumbnail (a tap reads it): opened, the room goes to the words.
  const cardWidth = Math.min(72, Math.round(middle.height * 0.716));
  const card: Rect = { ...middle, width: cardWidth, height: Math.round(cardWidth / 0.716) };
  const textX = card.x + card.width + 10;
  const textWidth = x + width - textX;
  const headline: Rect = { x: textX, y: middle.y, width: textWidth, height: 25 };
  const text: Rect = { x: textX, y: headline.y + 26, width: textWidth, height: Math.max(0, middle.height - 26) };
  const again: Rect = { ...foot, x: x + width - 132, width: 132 };
  const answers: Rect = { ...foot, width: width - again.width - gap };
  // Several choices and a second answer share the row; the named button then takes "Show that again"'s place.
  const cells = needs.choices > 0 ? across(answers, needs.choices + (needs.second ? 1 : 0), gap) : [];
  const [primary, second] = cells.length
    ? [again, needs.second ? cells.at(-1)! : NONE]
    : needs.second
      ? across(answers, 2, gap)
      : [answers, NONE];
  return {
    shape: "dock",
    panel,
    title: NONE,
    auto: controls[0]!,
    skip: controls[1]!,
    hide: controls[2]!,
    log: controls[3]!,
    details: controls[4]!,
    steps,
    nowLabel: NONE,
    card,
    headline,
    text,
    recent: NONE,
    box: NONE,
    boxTitle: NONE,
    choices: cells.slice(0, needs.choices),
    primary: primary!,
    second: second!,
    footnote: NONE,
    again,
  };
}

function sideLayout(panel: Rect, needs: StepPanelNeeds): StepPanelLayout {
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
  const stepHeight = short ? 26 : 32;
  const stepGap = short ? 4 : 6;
  const steps = Array.from({ length: 5 }, (_, index) => ({
    x,
    y: header.y + header.height + 10 + index * (stepHeight + stepGap),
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
  const choiceHeight = rows > 1 ? 58 : 78;
  const boxHeight = 30 + 20 + rows * (choiceHeight + gap) + 52 + 14 + inner;
  const box: Rect = { x, y: footer.y - 10 - boxHeight, width, height: boxHeight };
  const boxTitle: Rect = { x: x + inner, y: box.y + 10, width: width - inner * 2, height: 16 };
  // The footnote stands over the answers: their key glyphs hang under them.
  const footnote: Rect = { x: x + inner, y: boxTitle.y + boxTitle.height + 4, width: width - inner * 2, height: 16 };
  const choicesTop = footnote.y + footnote.height + 6;
  const choices = Array.from({ length: needs.choices }, (_, index) => {
    const row = across({ x: x + inner, y: 0, width: width - inner * 2, height: choiceHeight }, perRow, gap);
    return { ...row[index % perRow]!, y: choicesTop + Math.floor(index / perRow) * (choiceHeight + gap) };
  });
  const answers: Rect = {
    x: x + inner,
    y: choicesTop + rows * (choiceHeight + gap),
    width: width - inner * 2,
    height: 52,
  };
  const [primary, second] = needs.second ? across(answers, 2, gap) : [answers, NONE];

  const nowLabel: Rect = { x, y: steps[4]!.y + stepHeight + 12, width, height: 16 };
  const cardTop = nowLabel.y + nowLabel.height + 6;
  const cardWidth = Math.min(132, Math.round(width * 0.26), Math.max(0, Math.round((box.y - 10 - cardTop) * 0.716)));
  const card: Rect = { x, y: cardTop, width: cardWidth, height: Math.round(cardWidth / 0.716) };
  const textX = card.x + card.width + 12;
  const headline: Rect = { x: textX, y: cardTop, width: x + width - textX, height: 56 };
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

export function stepPanelLayout(shape: StepPanelShape, panel: Rect, needs: StepPanelNeeds): StepPanelLayout {
  return shape === "dock" ? dockLayout(panel, needs) : sideLayout(panel, needs);
}
