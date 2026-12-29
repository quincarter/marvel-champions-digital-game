/**
 * The docked villain phase's geometry on desktop (the "rail", D1/D2 in `artifacts/design-screenshots/villain-phase/`).
 *
 * The phase sits on the right, under the chrome band, in the rectangle the Board leaves for it
 * (`view/villain-dock.ts`). Top to bottom:
 *  - the header: "VILLAIN PHASE — ROUND N" with SKIP and HIDE ▸ beside it, and the subtitle under it;
 *  - the five steps, as a vertical list (D1), or as one row of chips while encounter cards are revealed (D2) or when
 *    the list would squeeze the body under its floor (a 900px-tall desktop with an interrupt open);
 *  - during the reveal step, "ENCOUNTER CARDS THIS ROUND · N OF M" and a strip of tiles, one per card dealt (#128);
 *  - the body: "HAPPENING NOW" with the enemy's thumbnail, or the revealed encounter card large enough to read;
 *  - the inline interrupt window, when the player has one to answer;
 *  - the phase log in whatever height is left;
 *  - the footer with the AUTO-ADVANCE toggle.
 *
 * When the panel is short the log goes first, then the interrupt window gives back to its floor, then the body
 * shrinks; the footer keeps its height, and the interrupt window never drops below the room its buttons need. Pure: no text measurement, like every other layout module.
 */
import { hit } from "../tokens.js";
import type { Rect } from "./layout.js";

/** A card's printed ratio, width over height. */
const CARD_RATIO = 2.5 / 3.5;

export const RAIL_PAD = 20;
const HEADER_HEIGHT = 50;
const SUBTITLE_HEIGHT = 22;
const STEP_ROW_HEIGHT = 40;
const STEP_ROW_GAP = 8;
const CHIP_ROW_HEIGHT = 40;
const STRIP_LABEL_HEIGHT = 24;
const STRIP_HEIGHT = 56;
const SECTION_GAP = 14;
const FOOTER_HEIGHT = 76;
/** The interrupt window with one option: title, card and text, then the buttons. */
const INTERRUPT_HEIGHT_ONE = 300;
/** How far the interrupt window gives back on a short panel: room for a readable card and the two buttons. */
const INTERRUPT_HEIGHT_MIN = 240;
/** The most options the interrupt window has buttons for. */
export const INLINE_INTERRUPT_MAX = 4;
/** Each further option adds a compact row. */
const INTERRUPT_EXTRA_ROW = 56;
const INTERRUPT_MAX_ROWS = INLINE_INTERRUPT_MAX - 1;
/** The hit points line under the interrupt's card (#394), and the room it takes with its gap. */
export const INTERRUPT_HP_LINE = 20;
const HP_LINE_ROOM = INTERRUPT_HP_LINE + 6;
/** The cost warning (#1655), two lines across the window, and the room it takes with its gap. */
const INTERRUPT_WARNING = 36;
const WARNING_ROOM = INTERRUPT_WARNING + 6;
/** The same in a short window, in smaller type. */
const SHORT_WARNING = 30;
/** What the text column of a short window keeps for the interrupt's name. */
const SHORT_NAME = 26;

/** What the lines under the interrupt's card take together. */
const noteRoom = (withHpLine = false, withWarning = false): number =>
  (withHpLine ? HP_LINE_ROOM : 0) + (withWarning ? WARNING_ROOM : 0);

/** Those lines, stacked from `top`: the warning first, then the hit points. */
function noteRects(
  at: { readonly x: number; readonly width: number },
  top: number,
  withHpLine = false,
  withWarning = false,
): Pick<VillainRailInterruptLayout, "warning" | "hpLine"> {
  return {
    warning: withWarning ? { x: at.x, y: top, width: at.width, height: INTERRUPT_WARNING } : null,
    hpLine: withHpLine
      ? { x: at.x, y: top + noteRoom(false, withWarning), width: at.width, height: INTERRUPT_HP_LINE }
      : null,
  };
}
const BODY_MIN = 150;
const BODY_LEAST = 60;
/** The revealed card never grows past this; the rest goes to the log. */
const REVEAL_BODY_MAX = 330;
const HAPPENING_BODY_MAX = 210;
const LOG_MIN = 60;
const LOG_BUTTON_WIDTH = 92;
/** "Happening now" on a phone: the label, a two-line headline, a two-line breakdown and the boost card row. */
const PHONE_HAPPENING_MAX = 240;
/** What it keeps when the log has nothing to give. */
const PHONE_HAPPENING_FLOOR = 180;

export interface VillainRailInput {
  /** Where the Board left room for the phase (`VillainDockRects.panel`). */
  readonly panel: Rect;
  /** True while encounter cards are being revealed: chips instead of the step list, and the encounter strip. */
  readonly revealing: boolean;
  /**
   * The body shows a card at reveal size (its picture and rules text) rather than "happening now". Defaults to
   * `revealing`; also true for a boost card held before its Boost ability resolves (#1342), which has no strip.
   */
  readonly cardBody?: boolean;
  /** How many options the inline interrupt window offers; 0 when there is no window. */
  readonly interruptOptions: number;
  /** The window says the hit points now and if it resolves (#394): it grows by that line. */
  readonly interruptHpLine?: boolean;
  /** The window warns that the damage is a cost (#1655): it grows by that too. */
  readonly interruptWarning?: boolean;
  /**
   * The global Card size (`cardSizeFactor`: 1, 1.25, 1.5): the enemy, the revealed card and the interrupt card are
   * drawn that much larger where the panel has the room, the log giving way first. Defaults to 1.
   */
  readonly cardScale?: number;
}

/** A share of a width scaled by the card size, never past `cap`. */
const scaledShare = (share: number, scale: number, cap: number): number => Math.min(cap, share * scale);

export interface VillainRailInterruptLayout {
  readonly frame: Rect;
  readonly title: Rect;
  /** The first option's card, drawn large. */
  readonly card: Rect;
  /** Name, tags and rules text beside the card. */
  readonly text: Rect;
  /** One row per further option, under the first (empty with one option). */
  readonly extraRows: readonly Rect[];
  /** "Spider-Man: 10 HP now · 8 HP if it resolves" across the window, under the card; null without it (#394). */
  readonly hpLine: Rect | null;
  /** "This damage is a cost…", under the card or the name; null without it (#1655). */
  readonly warning: Rect | null;
  /**
   * Every option's button, where a short window has no room for the first one's card and name: then those and
   * `extraRows` are empty. Null otherwise.
   */
  readonly picks: readonly Rect[] | null;
  /** The yellow USE / PLAY button. */
  readonly use: Rect;
  /** LET IT RESOLVE ▸. */
  readonly resolve: Rect;
}

export interface VillainRailLayout {
  /** Which docked shape: the desktop rail (D1/D2), the tablet landscape band (T1) or the tabbed panel (P1/P2/T2). */
  readonly kind: "rail" | "band" | "tab";
  readonly panel: Rect;
  readonly title: Rect;
  readonly skip: Rect;
  readonly hide: Rect;
  /** LOG: the game log in this panel (issue #550). Zero width where the header has no room: the title bar's line opens it. */
  readonly logButton: Rect;
  readonly subtitle: Rect;
  /** Five rects: rows of the step list, or chips in one row. None where the interrupt window needs their room. */
  readonly steps: readonly Rect[];
  readonly stepMode: "list" | "chips";
  /** "ENCOUNTER CARDS THIS ROUND" and the "N OF M" counter; null outside the reveal step or without room. */
  readonly encounterLabel: Rect | null;
  /** The strip of encounter-card tiles; null outside the reveal step or without room. */
  readonly encounterStrip: Rect | null;
  /** "Happening now" or the revealed card. */
  readonly body: Rect;
  /** The card art inside the body: the enemy's thumbnail, or the revealed card large. */
  readonly bodyArt: Rect;
  /** Headline and text beside the art. */
  readonly bodyText: Rect;
  readonly interrupt: VillainRailInterruptLayout | null;
  /** The phase log; zero height when there is no room for it. */
  readonly log: Rect;
  /** The footer band (top rule to the panel's foot). */
  readonly footer: Rect;
  /** "AUTO-ADVANCE" and its one-line explanation beside the toggle; null where only the toggle fits. */
  readonly footerText: Rect | null;
  /** The AUTO-ADVANCE OFF / ON toggle at the footer's right. */
  readonly toggle: Rect;
}

/** The interrupt window's inner geometry for `frame`, with `options` options (at least one). */
export function villainRailInterruptLayout(
  frame: Rect,
  options: number,
  cardScale = 1,
  withHpLine = false,
  withWarning = false,
): VillainRailInterruptLayout {
  const pad = 18;
  const inner = { x: frame.x + pad, width: frame.width - pad * 2 };
  const title: Rect = { x: inner.x, y: frame.y + 14, width: inner.width, height: 18 };
  const notes = noteRoom(withHpLine, withWarning);
  const extras = Math.max(0, Math.min(INTERRUPT_MAX_ROWS, options - 1));
  if (frame.height - notes - extras * INTERRUPT_EXTRA_ROW < INTERRUPT_HEIGHT_MIN) {
    return shortInterruptLayout(frame, options, inner, title, pad, cardScale, withHpLine, withWarning);
  }
  const buttonHeight = hit.primary + 12;
  const buttonsY = frame.y + frame.height - pad - buttonHeight;
  const extraHeight = extras * INTERRUPT_EXTRA_ROW;
  const cardTop = title.y + title.height + 12;
  const cardBottom = buttonsY - 14 - extraHeight - notes;
  const cardHeight = Math.max(0, cardBottom - cardTop);
  const cardWidth = Math.min(
    Math.round(cardHeight * CARD_RATIO),
    Math.round(inner.width * scaledShare(0.34, cardScale, 0.46)),
  );
  const card: Rect = { x: inner.x, y: cardTop, width: cardWidth, height: Math.round(cardWidth / CARD_RATIO) };
  const text: Rect = {
    x: card.x + card.width + 16,
    y: cardTop,
    width: Math.max(0, inner.x + inner.width - (card.x + card.width + 16)),
    height: cardHeight,
  };
  const extraRows = Array.from({ length: extras }, (_, i) => ({
    x: inner.x,
    y: cardBottom + notes + 6 + i * INTERRUPT_EXTRA_ROW,
    width: inner.width,
    height: INTERRUPT_EXTRA_ROW - 8,
  }));
  const resolveWidth = Math.round(inner.width * 0.36);
  return {
    frame,
    title,
    card,
    text,
    extraRows,
    ...noteRects(inner, cardBottom + 6, withHpLine, withWarning),
    picks: null,
    use: { x: inner.x, y: buttonsY, width: inner.width - resolveWidth - 12, height: buttonHeight },
    resolve: { x: inner.x + inner.width - resolveWidth, y: buttonsY, width: resolveWidth, height: buttonHeight },
  };
}

/**
 * A short window (the tablet band, T1; a laptop's rail with several options): no height to stack the card over the
 * buttons, so the card runs the window's full height on the left, and the text, any further options and the two buttons
 * stand beside it. The warning comes before the hit point line, and every option before the card (`picksLayout`).
 */
function shortInterruptLayout(
  frame: Rect,
  options: number,
  inner: { readonly x: number; readonly width: number },
  title: Rect,
  pad: number,
  cardScale: number,
  withHpLine: boolean,
  withWarning: boolean,
): VillainRailInterruptLayout {
  const cardTop = title.y + title.height + 10;
  const cardHeight = Math.max(0, frame.y + frame.height - pad - cardTop);
  const cardWidth = Math.min(
    Math.round(cardHeight * CARD_RATIO),
    Math.round(inner.width * scaledShare(0.3, cardScale, 0.4)),
  );
  const card: Rect = { x: inner.x, y: cardTop, width: cardWidth, height: Math.round(cardWidth / CARD_RATIO) };
  const right = { x: card.x + card.width + 14, width: Math.max(0, inner.x + inner.width - (card.x + card.width + 14)) };
  const buttonsY = frame.y + frame.height - pad - hit.primary;
  const extras = Math.max(0, Math.min(INTERRUPT_MAX_ROWS, options - 1));
  /** A row's span at `y`: beside the card, or the whole window once past its foot (a narrow rail's card is short). */
  const spanAt = (y: number): { readonly x: number; readonly width: number } =>
    y >= card.y + card.height + 4 ? inner : right;
  const extraRows = Array.from({ length: extras }, (_, i) => {
    const y = buttonsY - 8 - (extras - i) * hit.target;
    const span = spanAt(y);
    return { x: span.x, y, width: span.width, height: hit.target - 4 };
  });
  const hpBottom = (extraRows[0]?.y ?? buttonsY) - 6;
  const warningRoom = withWarning ? SHORT_WARNING + 4 : 0;
  // The first of several options is picked by a button under its name (`hit.target` with its gap).
  const textFloor = SHORT_NAME + (extras > 0 ? hit.target : 0);
  if (extras > 0 && hpBottom - 2 - warningRoom - cardTop < textFloor) {
    return picksLayout(frame, extras + 1, inner, null, withHpLine, withWarning);
  }
  const hpFits = hpBottom - HP_LINE_ROOM - warningRoom - cardTop >= textFloor;
  const hpLine: Rect | null =
    withHpLine && hpFits
      ? { x: right.x, y: hpBottom - INTERRUPT_HP_LINE, width: right.width, height: INTERRUPT_HP_LINE }
      : null;
  const notesTop = hpLine ? hpLine.y - 6 : hpBottom - 2;
  const warning: Rect | null = withWarning
    ? { x: right.x, y: notesTop - SHORT_WARNING, width: right.width, height: SHORT_WARNING }
    : null;
  const textBottom = notesTop - warningRoom;
  const answers = spanAt(buttonsY);
  const resolveWidth = Math.round(answers.width * 0.4);
  return {
    frame,
    title,
    card,
    text: { x: right.x, y: cardTop, width: right.width, height: Math.max(0, textBottom - cardTop) },
    extraRows,
    hpLine,
    warning,
    picks: null,
    use: { x: answers.x, y: buttonsY, width: answers.width - resolveWidth - 10, height: hit.primary },
    resolve: { x: answers.x + answers.width - resolveWidth, y: buttonsY, width: resolveWidth, height: hit.primary },
  };
}

/** What the title takes at the top of a window of picks. */
const PICKS_TOP = 22;
/** A window this wide says the cost warning on one line. */
const ONE_LINE_WARNING = 560;
const warningHeightOf = (width: number): number => (width >= ONE_LINE_WARNING ? 16 : SHORT_WARNING);
/** Under the last line of a window of picks. */
const PICKS_FOOT = 8;
/** The narrowest button that still says which card it uses and how many uses it has left. */
export const PICK_MIN_WIDTH = 150;

/** The least height a window of picks takes: its title, the warning, and one line of buttons when there are several. */
const picksNeedOf = (options: number, width: number, withWarning = false): number =>
  PICKS_TOP + (withWarning ? warningHeightOf(width) + 4 : 0) + (options > 1 ? hit.target : 0) + PICKS_FOOT;

/**
 * Several options in a window with no room for a card: the lines and one button per option, as wide as the height
 * allows (a row each, two to a row, or all in one), over the answers. `answers` are its own, or on a tab the action
 * bar's, outside the frame. The hit point line goes when the options would not fit two to a row with it. A single
 * option needs no pick: its answer button names it.
 */
function picksLayout(
  frame: Rect,
  options: number,
  inner: { readonly x: number; readonly width: number },
  answers: Pick<VillainRailInterruptLayout, "use" | "resolve"> | null,
  withHpLine: boolean,
  withWarning: boolean,
): VillainRailInterruptLayout {
  const foot = frame.y + frame.height - PICKS_FOOT;
  const buttonsY = foot - hit.primary;
  const resolveWidth = Math.round(inner.width * 0.4);
  const bottom = answers ? foot : buttonsY - 4;
  const warningHeight = warningHeightOf(inner.width);
  const room = bottom - frame.y - PICKS_TOP - (withWarning ? warningHeight + 4 : 0);
  const picked = options > 1 ? options : 0;
  const rowsAt = (perRow: number): number => Math.ceil(picked / perRow);
  const fits = (perRow: number, hp: boolean): boolean => rowsAt(perRow) * hit.target + (hp ? HP_LINE_ROOM : 0) <= room;
  const hp = withHpLine && fits(2, true);
  const perRow = [1, 2].find((n) => fits(n, hp)) ?? options;
  const picksY = bottom - rowsAt(perRow) * hit.target + 4;
  const pickWidth = (inner.width - 8 * (perRow - 1)) / perRow;
  const none: Rect = { x: inner.x, y: frame.y + PICKS_TOP, width: 0, height: 0 };
  const hpY = picksY - HP_LINE_ROOM;
  return {
    frame,
    title: { x: inner.x, y: frame.y + 8, width: inner.width, height: 14 },
    card: none,
    text: none,
    extraRows: [],
    hpLine: hp ? { x: inner.x, y: hpY, width: inner.width, height: INTERRUPT_HP_LINE } : null,
    warning: withWarning
      ? { x: inner.x, y: (hp ? hpY : picksY) - 4 - warningHeight, width: inner.width, height: warningHeight }
      : null,
    picks: Array.from({ length: picked }, (_, i) => ({
      x: inner.x + (i % perRow) * (pickWidth + 8),
      y: picksY + Math.floor(i / perRow) * hit.target,
      width: pickWidth,
      height: hit.target - 4,
    })),
    ...(answers ?? {
      use: { x: inner.x, y: buttonsY, width: inner.width - resolveWidth - 10, height: hit.primary },
      resolve: { x: inner.x + inner.width - resolveWidth, y: buttonsY, width: resolveWidth, height: hit.primary },
    }),
  };
}

/** Several options, or the cost warning: what needs more room than one plain interrupt does. */
const needsRoom = ({ interruptOptions, interruptWarning }: VillainRailInput): boolean =>
  interruptOptions > 1 || interruptWarning === true;

/** No room for the first card's name, the options or the warning under the title, or buttons too narrow to read. */
const isCramped = ({ picks, text, title, warning }: VillainRailInterruptLayout): boolean =>
  (warning !== null && warning.y < title.y + title.height) ||
  (picks
    ? picks.some((pick) => pick.width < PICK_MIN_WIDTH || pick.y < title.y + title.height)
    : text.height < SHORT_NAME - 6);

/**
 * Whether the band or the rail has room for what the interrupt window must say. Couch mode at 250% leaves a band that
 * has not, even in the revealed card's place: the phase then takes the full screen (issue #1655).
 */
export function dockHoldsInterrupt(kind: "band" | "rail", input: VillainRailInput): boolean {
  const { interrupt } = kind === "band" ? villainBandLayout(input) : villainRailLayout(input);
  return interrupt === null || !needsRoom(input) || !isCramped(interrupt);
}

export function villainRailLayout(input: VillainRailInput): VillainRailLayout {
  const layout = railLayout(input, input.revealing);
  // On a very short window the strip of encounter cards gives its room to the interrupt (issue #1655).
  const cramped = layout.interrupt !== null && isCramped(layout.interrupt);
  return cramped && input.revealing ? railLayout(input, false) : layout;
}

function railLayout(input: VillainRailInput, withStrip: boolean): VillainRailLayout {
  const { panel, revealing } = input;
  const x = panel.x + RAIL_PAD;
  const width = Math.max(0, panel.width - RAIL_PAD * 2);
  const bottom = panel.y + panel.height;

  const buttonWidth = 92;
  const hide: Rect = { x: x + width - buttonWidth, y: panel.y + RAIL_PAD, width: buttonWidth, height: HEADER_HEIGHT };
  const skip: Rect = { x: hide.x - 10 - buttonWidth, y: hide.y, width: buttonWidth, height: HEADER_HEIGHT };
  const title: Rect = { x, y: hide.y, width: Math.max(0, skip.x - 12 - x), height: HEADER_HEIGHT };
  const subtitle: Rect = { x, y: title.y + title.height + 2, width, height: SUBTITLE_HEIGHT };
  const stepsTop = subtitle.y + subtitle.height + 12;

  const footer: Rect = { x: panel.x, y: bottom - FOOTER_HEIGHT, width: panel.width, height: FOOTER_HEIGHT };
  const toggle: Rect = {
    x: x + width - 150,
    y: footer.y + (FOOTER_HEIGHT - hit.primary) / 2,
    width: 150,
    height: hit.primary,
  };
  // In the footer: beside SKIP and HIDE it would leave the title no room, and the subtitle needs its whole row.
  const logButton: Rect = { ...toggle, x: toggle.x - 10 - LOG_BUTTON_WIDTH, width: LOG_BUTTON_WIDTH };

  const extras = Math.max(0, Math.min(INTERRUPT_MAX_ROWS, input.interruptOptions - 1));
  const scale = input.cardScale ?? 1;
  const notes = noteRoom(input.interruptHpLine, input.interruptWarning);
  const interruptPreferred =
    input.interruptOptions > 0 ? Math.round(INTERRUPT_HEIGHT_ONE * scale) + extras * INTERRUPT_EXTRA_ROW + notes : 0;
  const interruptFloor = input.interruptOptions > 0 ? INTERRUPT_HEIGHT_MIN + extras * INTERRUPT_EXTRA_ROW + notes : 0;
  const stripHeight = withStrip ? STRIP_LABEL_HEIGHT + 6 + STRIP_HEIGHT + SECTION_GAP : 0;
  const listHeight = 5 * STEP_ROW_HEIGHT + 4 * STEP_ROW_GAP + SECTION_GAP;
  const chipsHeight = CHIP_ROW_HEIGHT + SECTION_GAP;
  /** What body + interrupt + log share once the steps and the strip are drawn. */
  const roomAfter = (stepsHeight: number): number => footer.y - SECTION_GAP - stepsTop - stepsHeight - stripHeight;
  const interruptGap = interruptPreferred > 0 ? SECTION_GAP : 0;
  // The vertical list (D1) only while it leaves the body its floor; otherwise (and always while revealing, D2) chips.
  // With the hit points line or the warning the window and the body ask for their full heights: short of them the card
  // and rules text would shrink to make room for it, so the steps fold into chips first.
  const noteNeeds = notes > 0 ? interruptPreferred + Math.round(HAPPENING_BODY_MAX * scale) : 0;
  const stepMode: "list" | "chips" =
    revealing ||
    roomAfter(listHeight) - interruptFloor - interruptGap < BODY_MIN ||
    roomAfter(listHeight) - interruptGap - SECTION_GAP < noteNeeds
      ? "chips"
      : "list";
  const room = roomAfter(stepMode === "list" ? listHeight : chipsHeight) - interruptGap;

  const steps: Rect[] = [];
  for (let i = 0; i < 5; i++) {
    if (stepMode === "chips") {
      const gap = 8;
      const chipWidth = (width - gap * 4) / 5;
      steps.push({ x: x + i * (chipWidth + gap), y: stepsTop, width: chipWidth, height: CHIP_ROW_HEIGHT });
    } else {
      steps.push({ x, y: stepsTop + i * (STEP_ROW_HEIGHT + STEP_ROW_GAP), width, height: STEP_ROW_HEIGHT });
    }
  }
  let cursor = stepsTop + (stepMode === "list" ? listHeight : chipsHeight);

  let encounterLabel: Rect | null = null;
  let encounterStrip: Rect | null = null;
  if (withStrip) {
    encounterLabel = { x, y: cursor, width, height: STRIP_LABEL_HEIGHT };
    encounterStrip = { x, y: cursor + STRIP_LABEL_HEIGHT + 6, width, height: STRIP_HEIGHT };
    cursor = encounterStrip.y + encounterStrip.height + SECTION_GAP;
  }

  // The body takes its full height first while the log still gets its floor; short of that the log goes, then the
  // interrupt window gives back down to its floor, then the body shrinks.
  const cardBody = input.cardBody ?? revealing;
  const bodyMax = Math.round((cardBody ? REVEAL_BODY_MAX : HAPPENING_BODY_MAX) * scale);
  let interruptHeight = interruptPreferred;
  let bodyHeight: number;
  if (room - interruptHeight - bodyMax - SECTION_GAP >= LOG_MIN) bodyHeight = bodyMax;
  else {
    // The body takes what the interrupt window's floor leaves, up to its own full height; the window then takes the
    // rest, up to its preferred height. The two never add up to more than the room.
    bodyHeight = Math.min(bodyMax, Math.max(0, room - interruptFloor));
    // A strip too low for its title is no body at all: the window has better use for it.
    if (interruptPreferred > 0 && bodyHeight < BODY_LEAST) bodyHeight = 0;
    // Never past the room, whatever its floor: its answers must stay clear of the footer (`shortInterruptLayout`).
    const left = bodyHeight > 0 ? room - bodyHeight : room + SECTION_GAP;
    interruptHeight = interruptPreferred > 0 ? Math.max(0, Math.min(interruptPreferred, left)) : 0;
  }
  const body: Rect = { x, y: cursor, width, height: Math.max(0, bodyHeight) };
  cursor = bodyHeight > 0 ? body.y + body.height + SECTION_GAP : body.y;

  const artHeight = cardBody ? body.height : Math.min(body.height, Math.round(170 * scale));
  const artShare = cardBody ? scaledShare(0.44, scale, 0.6) : scaledShare(0.28, scale, 0.4);
  const artWidth = Math.min(Math.round(artHeight * CARD_RATIO), Math.round(width * artShare));
  const bodyArt: Rect = { x, y: body.y, width: artWidth, height: Math.round(artWidth / CARD_RATIO) };
  const bodyText: Rect = {
    x: bodyArt.x + bodyArt.width + 18,
    y: body.y,
    width: Math.max(0, x + width - (bodyArt.x + bodyArt.width + 18)),
    height: body.height,
  };

  let interrupt: VillainRailInterruptLayout | null = null;
  if (interruptHeight > 0) {
    interrupt = villainRailInterruptLayout(
      { x, y: cursor, width, height: interruptHeight },
      input.interruptOptions,
      scale,
      input.interruptHpLine,
      input.interruptWarning,
    );
    cursor += interruptHeight + SECTION_GAP;
  }

  const logHeight = Math.max(0, footer.y - SECTION_GAP - cursor);
  const log: Rect = { x, y: cursor, width, height: logHeight >= LOG_MIN ? logHeight : 0 };

  return {
    kind: "rail",
    panel,
    title,
    skip,
    hide,
    logButton,
    subtitle,
    steps,
    stepMode,
    encounterLabel,
    encounterStrip,
    body,
    bodyArt,
    bodyText,
    interrupt,
    log,
    footer,
    footerText: { x, y: footer.y + 14, width: Math.max(0, logButton.x - 12 - x), height: FOOTER_HEIGHT - 28 },
    toggle,
  };
}

const BAND_PAD = 16;
const BAND_HEADER = 44;
const BAND_NARROW = 900;
/**
 * A second row of controls is for a band along the screen's foot, which starts lower than this and is tall. The one
 * over the table starts under the title bar, and lower only where rows added there leave it even less height.
 */
const BAND_FOOT_FROM = 200;
const BAND_TWO_ROWS_FROM = 300;
const BAND_NARROW_TOGGLE = 170;

/**
 * Tablet landscape (T1): the phase takes the villain band, under the chrome and above the player's hero, play area and
 * hand, which stay in view. One header row (title, the five step chips, SKIP and HIDE ▸), then columns: the body (the
 * enemy or the revealed card), the interrupt window when one is open, and a narrow right column with the phase log
 * (the encounter cards of the round while revealing) over the AUTO-ADVANCE toggle.
 *
 * A band along the foot narrower than `BAND_NARROW` (an upright tablet's) has no width for all that side by side, and
 * height to spare: the step chips and the toggle take a second row, and the log, which its button still opens, leaves
 * the columns.
 */
export function villainBandLayout(input: VillainRailInput): VillainRailLayout {
  const { panel, revealing } = input;
  const x = panel.x + BAND_PAD;
  const width = Math.max(0, panel.width - BAND_PAD * 2);
  const top = panel.y + 12;
  const bottom = panel.y + panel.height - 12;

  const buttonWidth = 84;
  const hide: Rect = { x: x + width - buttonWidth, y: top, width: buttonWidth, height: BAND_HEADER };
  const skip: Rect = { x: hide.x - 8 - buttonWidth, y: top, width: buttonWidth, height: BAND_HEADER };
  const logButton: Rect = { x: skip.x - 8 - buttonWidth, y: top, width: buttonWidth, height: BAND_HEADER };
  const narrow = panel.width < BAND_NARROW && panel.y >= BAND_FOOT_FROM && panel.height >= BAND_TWO_ROWS_FROM;
  const secondRow = top + BAND_HEADER + 8;
  const titleWidth = narrow ? Math.max(0, logButton.x - 12 - x) : Math.round(width * 0.36);
  const title: Rect = { x, y: top, width: titleWidth, height: BAND_HEADER };
  const chipsLeft = narrow ? x : title.x + title.width + 12;
  const chipsWidth = narrow ? width - BAND_NARROW_TOGGLE - 16 : Math.max(0, logButton.x - 16 - chipsLeft);
  const gap = 6;
  const chipWidth = (chipsWidth - gap * 4) / 5;
  const chipHeight = 36;
  const steps: Rect[] = Array.from({ length: 5 }, (_, i) => ({
    x: chipsLeft + i * (chipWidth + gap),
    y: (narrow ? secondRow : top) + (BAND_HEADER - chipHeight) / 2,
    width: chipWidth,
    height: chipHeight,
  }));

  const contentTop = (narrow ? secondRow : top) + BAND_HEADER + 12;
  const contentHeight = Math.max(0, bottom - contentTop);
  // The round's encounter cards stand in a slim column on a narrow band; without them the body has the whole width.
  const rightWidth = !narrow ? Math.max(200, Math.round(width * 0.22)) : revealing ? 132 : 0;
  const rightX = x + width - rightWidth;
  const mainWidth = rightWidth > 0 ? Math.max(0, rightX - 16 - x) : width;
  const interruptWidth = input.interruptOptions > 0 ? Math.round(mainWidth * 0.55) : 0;
  const bodyWidth = interruptWidth > 0 ? mainWidth - interruptWidth - 16 : mainWidth;

  let interrupt =
    interruptWidth > 0
      ? villainRailInterruptLayout(
          { x: x + bodyWidth + 16, y: contentTop, width: interruptWidth, height: contentHeight },
          input.interruptOptions,
          input.cardScale ?? 1,
          input.interruptHpLine,
          input.interruptWarning,
        )
      : null;
  // A very low band (Couch mode at 200%, a low tablet's online room) has no room for the lines and the options beside
  // the body, so the window takes the body's place (issue #1655).
  const takesBody = interrupt !== null && needsRoom(input) && isCramped(interrupt);
  if (takesBody) {
    interrupt = picksLayout(
      { x, y: contentTop, width: mainWidth, height: contentHeight },
      Math.min(INLINE_INTERRUPT_MAX, input.interruptOptions),
      { x: x + 18, width: mainWidth - 36 },
      null,
      input.interruptHpLine === true,
      input.interruptWarning === true,
    );
  }

  const body: Rect = { x, y: contentTop, width: bodyWidth, height: takesBody ? 0 : contentHeight };
  const artWidth = Math.min(
    Math.round(body.height * CARD_RATIO),
    Math.round(body.width * scaledShare(0.42, input.cardScale ?? 1, 0.56)),
  );
  const bodyArt: Rect = { x, y: body.y, width: artWidth, height: Math.round(artWidth / CARD_RATIO) };
  const bodyText: Rect = {
    x: bodyArt.x + bodyArt.width + 14,
    y: body.y,
    width: Math.max(0, x + bodyWidth - (bodyArt.x + bodyArt.width + 14)),
    height: body.height,
  };

  // The right column holds the phase log, or while revealing the encounter cards of the round, stacked: the band has
  // no height to spare over the revealed card (#128).
  const toggle: Rect = narrow
    ? { x: x + width - BAND_NARROW_TOGGLE, y: secondRow, width: BAND_NARROW_TOGGLE, height: BAND_HEADER }
    : { x: rightX, y: bottom - hit.target, width: rightWidth, height: hit.target };
  const columnHeight = narrow ? contentHeight : Math.max(0, toggle.y - 12 - contentTop);
  let encounterLabel: Rect | null = null;
  let encounterStrip: Rect | null = null;
  if (revealing) {
    encounterLabel = { x: rightX, y: contentTop, width: rightWidth, height: STRIP_LABEL_HEIGHT };
    encounterStrip = {
      x: rightX,
      y: contentTop + STRIP_LABEL_HEIGHT + 4,
      width: rightWidth,
      height: Math.max(0, columnHeight - STRIP_LABEL_HEIGHT - 4),
    };
  }
  const log: Rect = {
    x: rightX,
    y: contentTop,
    width: rightWidth,
    height: !narrow && !revealing && columnHeight >= LOG_MIN ? columnHeight : 0,
  };

  return {
    kind: "band",
    panel,
    title,
    skip,
    hide,
    logButton,
    subtitle: { x, y: top, width: 0, height: 0 },
    steps,
    stepMode: "chips",
    encounterLabel,
    encounterStrip,
    body,
    bodyArt,
    bodyText,
    interrupt,
    log,
    footer: toggle,
    footerText: null,
    toggle,
  };
}

const TAB_PAD = 12;
/** Inside a tab's interrupt window. */
const WINDOW_PAD = 14;

/**
 * Phone and tablet portrait (P1/P2, T2): the phase takes everything between the chrome and the hand, which stays in
 * view under it, and its own two buttons (USE / PLAY, and RESOLVE ▸) take the action bar's place at the thumb
 * (`footer`, the action bar's rectangle). Top to bottom: the header (title, PEEK AT TABLE ▾ in HIDE's place, SKIP),
 * the step chips, the encounter strip while revealing, the body, the interrupt window (its card and text; the buttons
 * are in the footer), then the phase log in what is left. There is no AUTO-ADVANCE toggle here (it is in Settings
 * and on the recap).
 */
export function villainTabLayout(input: VillainTabInput): VillainRailLayout {
  // A small phone on its side: what the interrupt window must say comes before the strip of encounter cards, and that
  // before the step chips (issue #1655).
  const shapes = [
    { strip: input.revealing, chips: true },
    { strip: false, chips: true },
    { strip: false, chips: false },
  ];
  const layouts = shapes.map((shape) => tabLayout(input, shape));
  const fitting = layouts.filter(
    ({ interrupt }) => !interrupt || !needsRoom(input) || endsAbove(interrupt, input.footer),
  );
  return fitting.find(({ interrupt }) => !interrupt || !isCramped(interrupt)) ?? fitting[0] ?? layouts[0]!;
}

type VillainTabInput = VillainRailInput & { readonly footer: Rect };

const endsAbove = ({ frame }: VillainRailInterruptLayout, footer: Rect): boolean => frame.y + frame.height <= footer.y;

function tabLayout(
  input: VillainTabInput,
  shape: { readonly strip: boolean; readonly chips: boolean },
): VillainRailLayout {
  const { panel, revealing, footer } = input;
  const x = panel.x + TAB_PAD;
  const width = Math.max(0, panel.width - TAB_PAD * 2);
  const bottom = panel.y + panel.height - TAB_PAD;
  const narrow = width < 500;

  const headerHeight = hit.target;
  const skipWidth = narrow ? 64 : 92;
  const peekWidth = narrow ? 132 : 170;
  const skip: Rect = { x: x + width - skipWidth, y: panel.y + TAB_PAD, width: skipWidth, height: headerHeight };
  const hide: Rect = { x: skip.x - 8 - peekWidth, y: skip.y, width: peekWidth, height: headerHeight };
  const logWidth = narrow ? 0 : LOG_BUTTON_WIDTH;
  const logButton: Rect = { x: hide.x - 8 - logWidth, y: skip.y, width: logWidth, height: headerHeight };
  const title: Rect = {
    x,
    y: skip.y,
    width: Math.max(0, (narrow ? hide.x : logButton.x) - 10 - x),
    height: headerHeight,
  };

  let cursor = title.y + title.height + 10;
  const chipGap = 6;
  const chipWidth = (width - chipGap * 4) / 5;
  const steps: Rect[] = Array.from({ length: shape.chips ? 5 : 0 }, (_, i) => ({
    x: x + i * (chipWidth + chipGap),
    y: cursor,
    width: chipWidth,
    height: 36,
  }));
  if (shape.chips) cursor += 36 + 10;

  let encounterLabel: Rect | null = null;
  let encounterStrip: Rect | null = null;
  if (shape.strip) {
    encounterLabel = { x, y: cursor, width, height: STRIP_LABEL_HEIGHT };
    encounterStrip = { x, y: cursor + STRIP_LABEL_HEIGHT + 4, width, height: 52 };
    cursor = encounterStrip.y + encounterStrip.height + 10;
  }

  const extras = Math.max(0, Math.min(INTERRUPT_MAX_ROWS, input.interruptOptions - 1));
  // A phone's window is as tall as a tablet's: its tags stack beside the narrower card, and the rules text keeps its
  // lines under them (#394).
  const notes = noteRoom(input.interruptHpLine, input.interruptWarning);
  const interruptWanted = input.interruptOptions > 0 ? 220 + extras * hit.target + notes : 0;
  // On the smallest phone the lines and the options take their room from the card rather than run under the answers,
  // and past what its name needs, all of it (`picksLayout`). One plain interrupt on a phone on its side has room for
  // neither (issue #1381): there the window keeps its size, cut off at the foot.
  const aboveAnswers = footer.y - 6 - cursor;
  const nameNeeds = 54 + SHORT_NAME + (extras > 0 ? hit.target : 0) + extras * hit.target + notes;
  const picksNeed = picksNeedOf(extras + 1, width - WINDOW_PAD * 2, input.interruptWarning);
  const asPicks = needsRoom(input) && aboveAnswers < nameNeeds && aboveAnswers >= picksNeed;
  const interruptHeight =
    asPicks || aboveAnswers >= nameNeeds ? Math.min(interruptWanted, aboveAnswers) : interruptWanted;
  const room = Math.max(0, bottom - cursor - (interruptHeight > 0 ? interruptHeight + 10 : 0));
  const scale = input.cardScale ?? 1;
  const cardBody = input.cardBody ?? revealing;
  const bodyMax = Math.round((cardBody ? (narrow ? 250 : 380) : narrow ? PHONE_HAPPENING_MAX : 230) * scale);
  const bodyFloor = cardBody || !narrow ? bodyMax : Math.round(PHONE_HAPPENING_FLOOR * scale);
  // On a phone "happening now" grows past its floor out of the log's spare room: a headline that wraps, the
  // breakdown and a boost card's row don't fit the floor together (#285).
  const bodyHeight = Math.min(room, Math.max(bodyFloor, Math.min(bodyMax, room - 10 - LOG_MIN)));
  const body: Rect = { x, y: cursor, width, height: bodyHeight };
  const artShare = cardBody ? scaledShare(0.42, scale, 0.58) : scaledShare(0.3, scale, 0.42);
  const artWidth = Math.min(Math.round((body.height - 16) * CARD_RATIO), Math.round(width * artShare));
  const bodyArt: Rect = { x: x + 8, y: body.y + 8, width: artWidth, height: Math.round(artWidth / CARD_RATIO) };
  const bodyText: Rect = {
    x: bodyArt.x + bodyArt.width + 14,
    y: body.y + 8,
    width: Math.max(0, x + width - 8 - (bodyArt.x + bodyArt.width + 14)),
    height: Math.max(0, body.height - 16),
  };
  cursor = body.height > 0 ? body.y + body.height + 10 : body.y;

  let interrupt: VillainRailInterruptLayout | null = null;
  if (interruptHeight > 0) {
    const frame: Rect = { x, y: cursor, width, height: interruptHeight };
    const pad = WINDOW_PAD;
    const titleRect: Rect = { x: x + pad, y: frame.y + 12, width: width - pad * 2, height: 18 };
    const cardTop = titleRect.y + titleRect.height + 10;
    const cardBottom = frame.y + frame.height - pad - extras * hit.target - notes;
    const cardWidth = Math.min(
      Math.round((cardBottom - cardTop) * CARD_RATIO),
      Math.round(width * scaledShare(0.3, scale, 0.42)),
    );
    const cardHeight = Math.min(cardBottom - cardTop, Math.round(cardWidth / CARD_RATIO));
    const card: Rect = { x: x + pad, y: cardTop, width: cardWidth, height: cardHeight };
    const textX = card.x + card.width + 14;
    // The answer is the action bar's: USE / PLAY on the left, RESOLVE ▸ on the right, at the thumb.
    const resolveWidth = Math.round((footer.width - 24) * 0.38);
    const answerHeight = Math.max(hit.target, footer.height - 12);
    const answers = {
      use: { x: footer.x + 8, y: footer.y + 6, width: footer.width - 24 - resolveWidth, height: answerHeight },
      resolve: {
        x: footer.x + footer.width - 8 - resolveWidth,
        y: footer.y + 6,
        width: resolveWidth,
        height: answerHeight,
      },
    };
    const inner = { x: x + pad, width: width - pad * 2 };
    const withCard: VillainRailInterruptLayout = {
      frame,
      title: titleRect,
      card,
      text: { x: textX, y: cardTop, width: Math.max(0, x + width - pad - textX), height: cardBottom - cardTop },
      ...noteRects(inner, cardBottom + 6, input.interruptHpLine, input.interruptWarning),
      picks: null,
      extraRows: Array.from({ length: extras }, (_, i) => ({
        x: x + pad,
        y: cardBottom + notes + i * hit.target,
        width: width - pad * 2,
        height: hit.target - 4,
      })),
      ...answers,
    };
    interrupt = asPicks
      ? picksLayout(frame, extras + 1, inner, answers, input.interruptHpLine === true, input.interruptWarning === true)
      : withCard;
    cursor += interruptHeight + 10;
  }

  const logHeight = Math.max(0, bottom - cursor);
  const log: Rect = { x, y: cursor, width, height: logHeight >= LOG_MIN ? logHeight : 0 };

  return {
    kind: "tab",
    panel,
    title,
    skip,
    hide,
    logButton,
    subtitle: { x, y: panel.y, width: 0, height: 0 },
    steps,
    stepMode: "chips",
    encounterLabel,
    encounterStrip,
    body,
    bodyArt,
    bodyText,
    interrupt,
    log,
    footer,
    footerText: null,
    toggle: { x: footer.x, y: footer.y, width: 0, height: 0 },
  };
}
