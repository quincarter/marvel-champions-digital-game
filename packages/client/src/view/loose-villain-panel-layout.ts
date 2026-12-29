/**
 * Where the step panel of a docked villain phase puts its parts (#659): a tall side panel
 * beside the table, or a short dock along its foot. Pure rectangles; `ui/loose-villain-panel.ts` draws into them.
 */
import type { Rect } from "./layout.js";

export type StepPanelShape = "side" | "dock";

/** The dock's height on an upright tablet: the five steps in a row, what is happening, and the named button. */
export const VILLAIN_SHORT_DOCK = 158;
/** On a phone held sideways: one row of pictures and buttons. */
export const VILLAIN_LOW_DOCK = 88;
/** On a short table: the same, with room for the keys that hang over its buttons. */
export const VILLAIN_SHORT_TABLE_DOCK = 122;
/** The same opened for "All details": the most that leaves the table above it whole on the shortest tablet. */
export const VILLAIN_OPEN_DOCK = 280;

export interface StepPanelNeeds {
  /** Answers picked from (who defends, which interrupts); 0 for one named button, or none. */
  readonly choices: number;
  /** A second button beside the named one (Let it resolve, Nevermind). */
  readonly second: boolean;
  /** The one card on offer, shown as the answers are but answered by the named button. */
  readonly offer?: boolean;
  /** The attack (or scheme) is pictured: who, how much, at whom. */
  readonly attack?: boolean;
  /** With no attack to picture, the card the answers are about (one being revealed). */
  readonly card?: boolean;
  /** The question must say whose it is: its line stays, over the picture. */
  readonly named?: boolean;
  /** The answers carry their cards' own words (interrupts, minions): a narrow dock gives them the attack's room. */
  readonly worded?: boolean;
  /** Its sum is added up in boxes: a narrow dock gives the picture's room to them. */
  readonly sum?: boolean;
  /** False with nothing to "Show that again". */
  readonly again?: boolean;
  /** An answer wears the plate that says what it prevents. */
  readonly stamped?: boolean;
  /** The choices are sentences, with no picture: a dock gives each a row. */
  readonly rows?: boolean;
  /** How long a warning is that must be read before anything is pressed (#1655), in characters. */
  readonly warning?: number;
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
  /** "All details"; in the side panel, where "Show that again" otherwise stands. */
  readonly details: Rect;
  /** A narrow dock's button that lays the five controls over the steps' row, or, with no such row, over the middle. */
  readonly menu: Rect;
  /** Empty on a dock too low for the row; the title bar says which step it is. */
  readonly steps: readonly Rect[];
  /** The steps stand one to a row, with what each did; only the side panel. */
  readonly stepRows?: boolean;
  /** The dock's row the steps share out (`dockSteps`); empty where they have none. */
  readonly stepsRow: Rect;
  /** "Happening now"; empty in the dock. */
  readonly nowLabel: Rect;
  readonly card: Rect;
  /** Where the attack is pictured, in place of the card; empty with no attack. */
  readonly attack: Rect;
  readonly headline: Rect;
  readonly text: Rect;
  /** The last lines of the phase's log; empty in the dock and where the panel has no room. */
  readonly recent: Rect;
  /** The framed box at the foot of the side panel; empty in the dock. */
  readonly box: Rect;
  readonly boxTitle: Rect;
  /** One for each choice, or the one for the card on offer. */
  readonly choices: readonly Rect[];
  readonly primary: Rect;
  readonly second: Rect;
  readonly footnote: Rect;
  /** Beside a dock's named button, or, while the dock asks, the last of its controls. */
  readonly again: Rect;
}

const NONE: Rect = { x: 0, y: 0, width: 0, height: 0 };
const CARD_RATIO = 0.716;
const bottomOf = (rect: Rect): number => rect.y + rect.height;

/** `count` equal cells across `row`. */
function across(row: Rect, count: number, gap: number): Rect[] {
  const width = (row.width - gap * (count - 1)) / count;
  return Array.from({ length: count }, (_, index) => ({ ...row, x: row.x + index * (width + gap), width }));
}

/** `count` cells in rows of `perRow`, each row filled edge to edge. */
function grid(area: Rect, count: number, perRow: number, gap: number): Rect[] {
  const rows = Math.ceil(count / perRow);
  const height = (area.height - gap * (rows - 1)) / rows;
  return Array.from({ length: rows }, (_, row) =>
    across({ ...area, y: area.y + row * (height + gap), height }, Math.min(perRow, count - row * perRow), gap),
  ).flat();
}

/** The answers shown with their cards: the choices, or the one on offer. */
const tilesOf = (needs: StepPanelNeeds): number => (needs.choices > 0 ? needs.choices : needs.offer ? 1 : 0);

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

/** Narrower than this the controls fold behind one button, and what is asked stands over its answers. */
const DOCK_NARROW = 600;
/** Lower than this the row of steps gives its line to the cards. */
const DOCK_LOW = 130;
/** With nothing asked the words are what a dock opens for, and beside the steps they would get less than unopened. */
const DOCK_LOW_TELLING = 141;
/** Narrower than this an answer has no room for its card's picture. */
export const TILE_PICTURED = 104;
/** The least height of an answer that has a line to itself. */
const TILE_LINE = 40;
const LINE = 18;
/** The least height of an answer in its card's own words. */
const TILE_WORDED = 56;
/** What a character of the words takes at the size they are drawn. */
const CHARACTER = 7.4;

interface DockParts {
  readonly panel: Rect;
  /** Under the steps, or the whole of a low dock beside its two buttons. */
  readonly body: Rect;
  readonly controls: readonly Rect[];
  readonly steps: readonly Rect[];
  readonly stepsRow: Rect;
  readonly menu: Rect;
}

/** Answers with their cards, or in words: "Show that again" then stands with the controls, out of the answers' room. */
const dockAsks = (needs: StepPanelNeeds): boolean => tilesOf(needs) > 0;

/** What every dock has alike: the steps' row or a low dock's two buttons, and nothing of the side panel's own. */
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
    attack: NONE,
    again: controls[5] ?? NONE,
  }) as const;

function dockLayout(panel: Rect, needs: StepPanelNeeds): StepPanelLayout {
  const pad = 8;
  const gap = 4;
  const inside: Rect = {
    x: panel.x + pad,
    y: panel.y + pad,
    width: panel.width - pad * 2,
    height: panel.height - pad * 2,
  };
  const count = dockAsks(needs) && needs.again !== false ? 6 : 5;
  let parts: DockParts;
  if (panel.height < (dockAsks(needs) || panel.width < DOCK_NARROW ? DOCK_LOW : DOCK_LOW_TELLING)) {
    // The controls stand at the end, one over the other: the cards take the whole height.
    const column: Rect = { ...inside, x: inside.x + inside.width - 44, width: 44 };
    const [menu, hide] = grid(column, 2, 1, gap) as [Rect, Rect];
    const body: Rect = { ...inside, width: inside.width - 44 - gap };
    const [auto, skip, log, details, ...again] = across(body, count - 1, gap) as [Rect, Rect, Rect, Rect];
    parts = { panel, body, controls: [auto, skip, hide, log, details, ...again], steps: [], stepsRow: NONE, menu };
  } else {
    const top: Rect = { ...inside, height: 28 };
    const narrow = panel.width < DOCK_NARROW;
    const all = narrow ? MENU_WIDTH : 62 * count + gap * (count - 1);
    const stepsRow: Rect = { ...top, width: top.width - all - gap };
    const end: Rect = { ...top, x: top.x + top.width - all, width: all };
    parts = {
      panel,
      body: { ...inside, y: bottomOf(top) + gap, height: inside.height - top.height - gap },
      controls: across(narrow ? stepsRow : end, count, gap),
      steps: dockSteps(stepsRow, -1, 0).steps,
      stepsRow,
      menu: narrow ? end : NONE,
    };
  }
  if (needs.rows && needs.choices > 0) return sentenceDock(parts, needs);
  return dockAsks(needs) ? askingDock(parts, needs) : tellingDock(parts, needs);
}

/** Nothing to pick: what is happening, and the named button. */
function tellingDock(parts: DockParts, needs: StepPanelNeeds): StepPanelLayout {
  const { body } = parts;
  const gap = 4;
  const low = parts.steps.length === 0;
  const row = low ? 48 : 42;
  const foot: Rect = low
    ? {
        ...body,
        x: body.x + body.width * 0.56,
        y: body.y + (body.height - row) / 2,
        width: body.width * 0.44,
        height: row,
      }
    : { ...body, y: bottomOf(body) - row, height: row };
  const told: Rect = low ? { ...body, width: body.width * 0.56 - 8 } : { ...body, height: body.height - row - gap };
  const again: Rect = { ...foot, x: foot.x + foot.width - AGAIN_WIDTH, width: AGAIN_WIDTH };
  const answers = needs.again === false ? foot : { ...foot, width: foot.width - AGAIN_WIDTH - gap };
  const [primary, second] = needs.second ? (across(answers, 2, gap) as [Rect, Rect]) : [answers, NONE];
  // The picture is a thumbnail (a tap reads it): opened, the room goes to the words.
  const height = Math.min(100, told.height);
  const pictured = needs.attack === true && !(needs.sum && told.width < DOCK_NARROW);
  const width = Math.round(pictured ? Math.min(height * CARD_RATIO * 2 + 64, told.width * 0.5) : height * CARD_RATIO);
  const picture: Rect = { ...told, width, height };
  const x = told.x + width + 10;
  const headline: Rect = { x, y: told.y, width: told.x + told.width - x, height: 24 };
  return {
    ...dockRow(parts),
    card: pictured ? NONE : picture,
    attack: pictured ? picture : NONE,
    headline,
    text: { ...headline, y: headline.y + 25, height: Math.max(0, told.height - 25) },
    choices: [],
    primary,
    second,
    again,
  };
}

/** Answers told with their cards; the buttons that answer stand in a column at the end. */
function askingDock(parts: DockParts, needs: StepPanelNeeds): StepPanelLayout {
  const { body, panel } = parts;
  const gap = 4;
  const tiles = tilesOf(needs);
  const low = panel.height < DOCK_LOW;
  const stacked = body.width < 560;
  const pictured = needs.attack === true && !(stacked && needs.worded);
  const line = 20;
  const warned = (width: number): number => Math.ceil((needs.warning ?? 0) / Math.floor(width / CHARACTER)) * LINE;
  let told: Rect;
  let answers: Rect;
  if (stacked) {
    // On the shortest, the question's line gives way to the picture, which says the same.
    // The card being revealed takes what the answers can spare.
    const spare = body.height - gap - tiles * (TILE_WORDED + gap) + gap;
    // Where an answer prevents damage, the question keeps its sum and the health at stake.
    const roomy = body.height - tiles * ((tiles > 2 ? TILE_WORDED : STAMPED_LEAST) + gap);
    const wanted = line + (tiles === 1 ? 64 : 46);
    const asked =
      needs.card && !pictured
        ? Math.max(line, Math.min(56, spare))
        : needs.stamped && !needs.warning
          ? Math.max(line, Math.min(wanted, roomy))
          : line;
    const height = pictured ? (body.height >= 140 ? 66 : 40) : asked + (needs.warning ? 2 + warned(body.width) : 0);
    told = { ...body, height };
    answers = { ...body, y: body.y + height + gap, height: body.height - height - gap };
  } else {
    // Many answers need the width more than the picture's names do.
    const share = Math.round(body.width * (tiles > 2 ? 0.26 : low ? 0.3 : 0.32));
    told = { ...body, width: Math.min(300, share) };
    answers = { ...body, x: body.x + told.width + 8, width: body.width - told.width - 8 };
  }
  // Low, two buttons over each other would be too thin for a thumb: they stand side by side.
  const sideBySide = low && needs.second;
  const pair = tiles > 2 ? 132 : 156;
  const buttons = sideBySide ? pair : Math.round(Math.min(140, Math.max(88, body.width * (low ? 0.14 : 0.18))));
  const column: Rect = { ...answers, x: answers.x + answers.width - buttons, width: buttons };
  const [primary, second] = needs.second ? (grid(column, 2, sideBySide ? 2 : 1, gap) as [Rect, Rect]) : [column, NONE];
  const area: Rect = { ...answers, width: answers.width - buttons - gap };
  const heightAt = (each: number): number => (area.height + gap) / Math.ceil(tiles / each) - gap;
  const widthAt = (each: number): number => (area.width + gap) / each - gap;
  const counts = Array.from({ length: tiles }, (_, index) => index + 1);
  // Upright as few to a row as thumbs allow, beside the question as many as keep their pictures.
  const fitting = stacked
    ? counts.find((each) => heightAt(each) >= TILE_LINE)
    : counts.reverse().find((each) => widthAt(each) >= TILE_PICTURED && heightAt(each) >= TILE_LINE);
  const perRow = fitting ?? (area.height < 80 ? tiles : Math.ceil(tiles / 2));
  const choices = grid(area, tiles, perRow, gap);

  // Low, the picture has the whole height and the title bar says the rest.
  // The card being revealed has its height, with the words beside it.
  if (needs.card && !pictured) {
    const height = Math.min(100, told.height);
    const card: Rect = { ...told, width: Math.round(height * CARD_RATIO), height };
    const x = card.x + card.width + 8;
    const beside: Rect = { ...told, x, width: told.x + told.width - x };
    const asked: Rect = { ...beside, height: Math.min(line * 2, height) };
    const y = bottomOf(asked) + 2;
    const text: Rect = { ...beside, y, height: Math.max(0, bottomOf(told) - y) };
    return { ...dockRow(parts), card, headline: asked, text, choices, primary, second };
  }
  const headline: Rect =
    pictured && !needs.named && (low || told.height < 64)
      ? NONE
      : { ...told, height: low && !pictured ? line * 2 : line };
  const top = headline.height > 0 ? bottomOf(headline) + 2 : told.y;
  const attack: Rect = pictured ? { ...told, y: top, height: Math.min(100, bottomOf(told) - top) } : NONE;
  const under = pictured ? bottomOf(attack) + 4 : top;
  const text: Rect = { ...told, y: under, height: Math.max(0, bottomOf(told) - under) };
  return { ...dockRow(parts), card: NONE, attack, headline, text, choices, primary, second };
}

/** An upright phone's "choose one": a row for each option, as wide as the dock, and Confirm under them. */
function sentenceDock(parts: DockParts, needs: StepPanelNeeds): StepPanelLayout {
  const { panel, body } = parts;
  const gap = 4;
  const foot: Rect = { ...body, y: panel.y + panel.height - 8 - 42, height: 42 };
  const firstRow = foot.y - needs.choices * (SENTENCE_ROW + gap);
  const choices = Array.from({ length: needs.choices }, (_, index) => ({
    ...body,
    y: firstRow + index * (SENTENCE_ROW + gap),
    height: SENTENCE_ROW,
  }));
  const y = body.y;
  const room = Math.max(0, firstRow - gap - y);
  const cardHeight = Math.min(room, 90);
  const card: Rect = { x: body.x, y, width: Math.round(cardHeight * 0.716), height: cardHeight };
  const textX = card.x + card.width + 8;
  const textWidth = body.x + body.width - textX;
  return {
    ...dockRow(parts),
    card,
    headline: { x: textX, y, width: textWidth, height: Math.min(room, 24) },
    text: { x: textX, y: y + 25, width: textWidth, height: Math.max(0, room - 25) },
    choices,
    second: NONE,
    primary: foot,
  };
}

/** A headline shorter than a line of its type is not drawn, and a card narrower than this pictures nothing. */
const HEADLINE_LINE = 25;
const CARD_LEAST = 40;
/** The answers stand one to a row, as wide as the panel, while each keeps this. */
const TILE_ROW_LEAST = 72;
/** The least an answer is ever given, and the most: past it the picture says no more. */
const TILE_LEAST = 40;
const TILE_MOST = 128;
/** A choice in words alone. */
const WORDS_MOST = 56;
/** Below this the roomy rows leave the words a line or so, whatever is asked. */
const ROOMY_LEAST = 620;
/** From this height the listed steps are not set so close. */
const TALL_ROWS = 940;
/** The least an answer with its prevention plate keeps: the plate, its name and a line of its words. */
const STAMPED_LEAST = 76;

/** `tight`: thinner rows and buttons, for a panel the roomy arrangement does not fit. */
function sideLayout(panel: Rect, needs: StepPanelNeeds, tight: boolean, listed = false): StepPanelLayout {
  const pad = panel.width < 480 ? 12 : 16;
  const gap = 8;
  const x = panel.x + pad;
  const width = panel.width - pad * 2;
  const header: Rect = { x, y: panel.y + 12, width, height: 40 };
  const hide: Rect = { ...header, x: x + width - 84, width: 84 };
  const auto: Rect = { ...header, x: hide.x - gap - 96, width: 96 };
  const title: Rect = { ...header, width: auto.x - gap - x };
  const stepsTop = bottomOf(header) + (tight ? 6 : 10);
  const rowHeight = panel.height >= TALL_ROWS ? 32 : 26;
  const steps = listed
    ? Array.from({ length: 5 }, (_, row) => ({ x, y: stepsTop + row * (rowHeight + 3), width, height: rowHeight }))
    : across({ x, y: stepsTop, width, height: tight ? 26 : 34 }, 5, 4);
  const stepsEnd = bottomOf(steps[4]!);
  const bottom = panel.y + panel.height - 12;
  const footer: Rect = { x, y: bottom - 36, width, height: 30 };
  const [log, again, skip] = across(footer, 3, gap) as [Rect, Rect, Rect];
  const inner = 12;

  const nowLabel: Rect = tight ? NONE : { x, y: stepsEnd + 12, width, height: 16 };
  const headTop = tight ? stepsEnd + 6 : bottomOf(nowLabel) + 6;

  const tiles = tilesOf(needs);
  // The named button's row is kept before it has a button: no choice moves when one is picked.
  const answerHeight = tight ? 40 : 52;
  // Tight, "Nothing moves until you press" gives its line up.
  const noteHeight = tight ? 0 : 16;
  // Under the named button: room for a key glyph that hangs there. Tight, its glyph sits on it.
  const under = tight ? 8 : 14 + inner;
  const frame = 34 + noteHeight + answerHeight + under;
  // What is happening keeps its picture; the answers share what is left.
  // Tight, a card's own words need the picture's room more: the headline says who attacks.
  const kept = needs.attack ? (tight ? (needs.worded ? 29 : 29 + 68) : 28 + 104 + 28) : tight ? 29 : 132;
  const spare = footer.y - 10 - headTop - kept - frame;
  const each = (perRow: number): number => Math.floor(spare / Math.max(1, Math.ceil(tiles / perRow))) - gap;
  const perRow = tiles < 2 || each(1) >= (needs.rows ? TILE_LEAST : TILE_ROW_LEAST) ? 1 : 2;
  const rows = tiles === 0 ? 0 : Math.ceil(tiles / perRow);
  const tileHeight = Math.min(needs.rows ? WORDS_MOST : TILE_MOST, Math.max(TILE_LEAST, each(perRow)));
  const boxHeight = frame + rows * (tileHeight + gap);
  const box: Rect = { x, y: footer.y - 10 - boxHeight, width, height: boxHeight };
  const boxTitle: Rect = { x: x + inner, y: box.y + 10, width: width - inner * 2, height: 16 };
  // The footnote stands over the answers: their key glyphs hang under them.
  const footnote: Rect = { ...boxTitle, y: bottomOf(boxTitle) + 4, height: noteHeight };
  const tilesTop = footnote.y + footnote.height + 4;
  const area: Rect = {
    ...boxTitle,
    y: tilesTop,
    height: rows * (tileHeight + gap) - (rows > 0 ? gap : 0),
  };
  const choices = rows > 0 ? grid(area, tiles, perRow, gap) : [];
  const answers: Rect = { ...boxTitle, y: tilesTop + rows * (tileHeight + gap), height: answerHeight };
  const [primary, second] = needs.second ? (across(answers, 2, gap) as [Rect, Rect]) : [answers, NONE];

  const room = box.y - 10 - headTop;
  let card = NONE;
  let attack = NONE;
  let headline: Rect;
  let text: Rect;
  let told: number;
  if (needs.attack) {
    headline = { x, y: headTop, width, height: box.y - 4 - headTop < HEADLINE_LINE ? 0 : HEADLINE_LINE };
    const left = room - headline.height - 4;
    const height = Math.min(tight ? 76 : 120, left);
    if (height >= 36) attack = { x, y: bottomOf(headline) + 4, width, height };
    told = attack.height > 0 ? bottomOf(attack) + 8 : bottomOf(headline) + 4;
    text = { x, y: told, width, height: Math.max(0, box.y - 10 - told) };
  } else {
    const wanted = Math.min(132, Math.round(width * 0.26), Math.max(0, Math.round(room * CARD_RATIO)));
    const cardWidth = wanted < CARD_LEAST ? 0 : wanted;
    card = { x, y: headTop, width: cardWidth, height: Math.round(cardWidth / CARD_RATIO) };
    const textX = x + (cardWidth === 0 ? 0 : cardWidth + 12);
    const most = Math.min(56, box.y - 4 - headTop);
    headline = { x: textX, y: headTop, width: x + width - textX, height: most < HEADLINE_LINE ? 0 : most };
    text = { ...headline, y: headTop + 60, height: Math.max(0, Math.min(card.height - 60, room - 60)) };
    told = headTop + Math.max(card.height, 60 + text.height) + 10;
  }
  return {
    shape: "side",
    panel,
    title,
    auto,
    skip,
    hide,
    log,
    details: again,
    menu: NONE,
    steps,
    ...(listed ? { stepRows: true } : {}),
    stepsRow: NONE,
    nowLabel,
    card,
    attack,
    headline,
    text,
    recent: { x, y: told, width, height: Math.max(0, box.y - 10 - told) },
    box,
    boxTitle,
    choices,
    primary,
    second,
    footnote,
    again,
  };
}

/**
 * The height of a narrow dock that asks: enough for the attack's picture or the question over an answer with its card
 * and words, and for a third. `stamped` answers prevent damage: the sum and the health at stake stand over them. On a
 * short upright phone one such answer asks in less, so the piles above the hand stay in sight.
 */
export const askingDockHeight = (tiles: number, stamped = false, screenHeight = Infinity): number => {
  if (!stamped) return tiles > 2 ? 252 : 206;
  if (tiles === 1) return screenHeight < SHORT_PHONE ? STAMPED_SHORT : 264;
  return tiles === 2 ? 278 : 300;
};
const SHORT_PHONE = 700;
const STAMPED_SHORT = 226;

/** An upright tablet's dock with a prevention on offer: the health at stake under the pictured attack. */
export const VILLAIN_STAMPED_DOCK = 214;

/** Narrower than this an interrupt's own words do not read beside its card on an upright phone. */
const WORDED_LINE = 200;

/** Whether the dock can ask about these interrupts: every answer readable, and all of the warning (#1655). */
export function dockAsksInterrupt(panel: Rect, interrupts: number, warning: string | null): boolean {
  const { choices, text } = dockLayout(panel, {
    choices: interrupts > 1 ? interrupts : 0,
    offer: interrupts === 1,
    second: true,
    worded: true,
    ...(warning === null ? { attack: true } : { warning: warning.length }),
  });
  if (
    choices.some(
      (at) => at.width < (panel.width < DOCK_NARROW ? WORDED_LINE : TILE_PICTURED) || at.height < TILE_WORDED,
    )
  )
    return false;
  if (warning === null) return true;
  return Math.floor((text.height + 1) / LINE) * Math.floor(text.width / CHARACTER) >= warning.length;
}

/** Whether a dock shows every one of `tiles` answers with its card's picture. Where it cannot, the question takes a sheet. */
export const dockPictures = (panel: Rect, tiles: number): boolean =>
  dockLayout(panel, { choices: tiles, second: false, attack: true }).choices.every((at) => at.width >= TILE_PICTURED);

export function stepPanelLayout(shape: StepPanelShape, panel: Rect, needs: StepPanelNeeds): StepPanelLayout {
  if (shape === "dock") return dockLayout(panel, needs);
  const least = needs.rows ? TILE_LEAST : needs.stamped ? STAMPED_LEAST : 60;
  const holds = (at: StepPanelLayout): boolean =>
    at.choices.every((tile) => tile.height >= least) && (needs.attack ? at.attack.height >= 80 : at.card.height >= 60);
  if (panel.height >= ROOMY_LEAST) {
    // The steps listed with their results where that leaves the attack and every answer their room.
    const listed = sideLayout(panel, needs, false, true);
    if (holds(listed)) return listed;
    const roomy = sideLayout(panel, needs, false);
    if (holds(roomy)) return roomy;
  }
  return sideLayout(panel, needs, true);
}

/** Whether the panel holds the steps and every answer apart. Where it cannot, the question takes the full screen. */
export function stepPanelFits(shape: StepPanelShape, panel: Rect, needs: StepPanelNeeds): boolean {
  if (shape === "dock") return true;
  const { steps, box } = stepPanelLayout(shape, panel, needs);
  return box.y >= bottomOf(steps[4]!);
}
