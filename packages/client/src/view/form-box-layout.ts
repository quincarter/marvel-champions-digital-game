/**
 * Where "Which form?" stands in the yellow box, in each of the looks a player may pick (`Settings.formPicker`): pure
 * geometry. The box keeps the prompt's bottom edge and grows upward. Pictures need more height than the hand's row has,
 * so it does not spread to `PromptRect.reach` as boxes of words do: it lies over the end of the play area until answered.
 */
import { hit } from "../tokens.js";
import type { FormPicker } from "./form-picker.js";
import type { FormSize } from "./form-panels.js";
import { CARD_ASPECT, formFactorFor, type PromptRect, type Rect } from "./layout.js";

/** A form to place: its size, whether its scan is a wide one (Archangel's fold-out card), and how many stats it has. */
export interface FormShape {
  readonly size: FormSize;
  readonly wide: boolean;
  readonly stats: number;
}

export interface FormSlot {
  /** All of the form's picture and words: what is pressed. */
  readonly rect: Rect;
  /** The art, or the whole card with `picker: "cards"`. */
  readonly picture: Rect;
  /** The form's name, on its middle line; null on a card, which prints it. */
  readonly name: Rect | null;
  /** The row of stats and the hand size; `icon` is a burst's side. */
  readonly stats: { readonly x: number; readonly y: number; readonly icon: number } | null;
}

export interface FormBoxLayout {
  readonly picker: FormPicker;
  readonly box: Rect;
  readonly title: Rect;
  readonly cancel: Rect;
  readonly slots: readonly FormSlot[];
}

const PAD = 10;
const GAP = 8;
/** The title's own line over the forms. */
const HEAD = 34;
/** The column of the title and Cancel on a phone held sideways, which has no height to give them. */
const SIDE = 128;
/** The most the words take where they stand beside a panel's art, which has the rest. */
const SIDE_WORDS = { least: 130, most: 176 } as const;
/** From this height a desktop's screen is read from further away, and its box is that much larger. */
const TALL_SCREEN = 1300;
const TALL_SCALE = 1.55;
/**
 * As wide as the box needs to be. A short table's question has the whole foot of the screen: the box closes up to this,
 * or to its cards where they are wider, at the right of it, where every other table's box is.
 */
const MOST_WIDTH = 460;
/** A small tablet's corner is too narrow for two forms side by side: the box spreads over the hand to this. */
const LEAST_WIDTH = 372;
/** The room between two bursts, and what the hand size takes after them. */
const STAT_GAP = 2;
const HAND = 1.25;
/** Where a word starts under the top of its burst. */
const WORD_TOP = 0.74;
/** Below these a panel's numbers, or a card, are too small to read. */
const LEAST_ICON = 24;
const LEAST_CARD = 78;
const LEAST_BUTTON_NAME = 72;
/** The most of the screen's height the box may take. */
const MOST_SCREEN = 0.72;

/** The width of a row of stats: the bursts, then the hand size. */
export const formStatsWidth = (stats: number, icon: number): number => stats * (icon + STAT_GAP) + icon * HAND;
/** The size of the word under a burst, which grows with the larger bursts of a tall screen. */
export const formStatWord = (icon: number): number => Math.max(10, Math.round(icon * 0.25));
/** The bursts lie over their words' top edge: how tall the row is. */
export const formStatsHeight = (icon: number): number => Math.round(icon * WORD_TOP + formStatWord(icon) + 3);
/** Where the parts of the row are: each burst's left edge, the middle of the hand size, and the top of the words. */
export const formStatPlaces = ({ x, y, icon }: { readonly x: number; readonly y: number; readonly icon: number }) => ({
  burst: (index: number): number => x + index * (icon + STAT_GAP),
  hand: (stats: number): number => x + stats * (icon + STAT_GAP) + (icon * HAND) / 2,
  words: y + icon * WORD_TOP,
});

/** The largest burst, up to `wanted`, with which `stats` of them and the hand size fit across `width`. */
const iconIn = (width: number, stats: number, wanted: number): number =>
  Math.min(wanted, Math.floor((width - stats * STAT_GAP) / (stats + HAND)));

interface Room {
  readonly corner: PromptRect;
  readonly short: boolean;
  readonly phone: boolean;
  readonly scale: number;
  /** The tallest the box may be, with what stands out over it. */
  readonly tallest: number;
}

function roomOf(
  prompt: PromptRect,
  screen: { readonly width: number; readonly height: number },
  highest: number,
): Room {
  const formFactor = formFactorFor(screen.width, screen.height);
  const scale = formFactor === "desktop" && screen.height >= TALL_SCREEN ? TALL_SCALE : 1;
  const right = prompt.x + prompt.width;
  // On a phone the prompt starts at the edge of the screen, and so does its box.
  const left = Math.max(
    Math.min(prompt.x, PAD),
    Math.min(prompt.x, right - Math.max(prompt.width, LEAST_WIDTH) * scale),
  );
  return {
    corner: { ...prompt, x: left, width: right - left },
    short: screen.height < 500,
    phone: formFactor === "phone",
    scale,
    tallest: Math.min(screen.height * MOST_SCREEN, prompt.y + prompt.height - highest),
  };
}

/** `corner` no wider than `most`, keeping its right edge. */
const closedUp = (corner: Rect, most: number): Rect => {
  const width = Math.min(corner.width, most);
  return { ...corner, x: corner.x + corner.width - width, width };
};

const grown = (corner: Rect, height: number): Rect => ({
  x: corner.x,
  y: corner.y + corner.height - height,
  width: corner.width,
  height,
});

/** The title and Cancel in a column of their own, on a phone held sideways. */
const sideColumn = (box: Rect): Pick<FormBoxLayout, "title" | "cancel"> => ({
  title: { x: box.x + PAD, y: box.y + 8, width: SIDE - GAP, height: 26 },
  cancel: { x: box.x + PAD, y: box.y + box.height - PAD - hit.target, width: SIDE - GAP, height: hit.target },
});

/** How much wider than a plain panel a form's is. */
const weightOf = ({ size, wide }: FormShape): number => (wide ? 1.38 : size === "giant" ? 1.27 : 1);

/** What the words take of a panel `width` across, where they stand beside its art: a small one's art keeps a third. */
const sideWords = (width: number): number =>
  Math.min(width * 0.67, Math.max(width * 0.58, SIDE_WORDS.least), SIDE_WORDS.most);

/**
 * A panel of art for each form. The first stands between the title and Cancel; the others have the box's whole height
 * and stand out over its top edge.
 */
function panels({ corner, short, phone, scale }: Room, forms: readonly FormShape[]): FormBoxLayout | null {
  const ground = short ? corner : closedUp(corner, MOST_WIDTH * scale);
  const box = grown(ground, Math.max(corner.height, short ? 128 : phone ? 206 : 232 * scale));
  const over = short ? 20 : phone ? 28 : 38 * scale;
  const side = short ? SIDE : 0;
  const room = box.width - PAD * (forms.length + 1) - side;
  const total = forms.reduce((sum, form) => sum + weightOf(form), 0);
  let x = box.x + PAD + side;
  const slots = forms.map((form, index): FormSlot | null => {
    const width = Math.floor((room * weightOf(form)) / total);
    const first = index === 0;
    const inset = form.size === "tiny" && first ? 6 : 0;
    const top = !first ? box.y - over : box.y + PAD + (short ? 0 : HEAD - GAP) + inset;
    const foot = box.y + box.height - PAD - (first && !short ? hit.target + GAP : 0);
    const rect: Rect = { x, y: top, width, height: foot - top };
    x += width + PAD;
    const wanted = first ? (short || phone ? 28 : 32 * scale) : short || phone ? 34 : 40 * scale;
    const nameSize = first ? 24 * scale : short ? 28 : 36 * scale;
    // In a long low panel the words stand beside the art; elsewhere under it, so that no face is behind the numbers.
    const beside = short || rect.width > rect.height * 2;
    const words = beside ? sideWords(rect.width) : rect.width;
    const icon = iconIn(words - GAP * 2, form.stats, wanted);
    if (icon < LEAST_ICON) return null;
    const row = formStatsHeight(icon);
    const statsTop = rect.y + rect.height - row - 4;
    const name: Rect = { x: rect.x + GAP, y: statsTop - nameSize - 2, width: words - GAP * 2, height: nameSize };
    const picture: Rect = beside
      ? { x: rect.x + words, y: rect.y, width: rect.width - words, height: rect.height }
      : { ...rect, height: name.y + nameSize * 0.45 - rect.y };
    return { rect, picture, name, stats: { x: rect.x + GAP, y: statsTop, icon } };
  });
  if (slots.some((slot) => slot === null)) return null;
  const first = slots[0]!.rect;
  const head = short
    ? sideColumn(box)
    : {
        title: { x: box.x + PAD, y: box.y + 8, width: first.width, height: 26 },
        cancel: { x: box.x + PAD, y: box.y + box.height - PAD - hit.target, width: first.width, height: hit.target },
      };
  return { picker: "panels", box, ...head, slots: slots as FormSlot[] };
}

/** The title at the left of a line of its own and Cancel at its right. */
const headLine = (box: Rect): Pick<FormBoxLayout, "title" | "cancel"> => {
  const cancel = Math.min(132, box.width * 0.36);
  return {
    title: { x: box.x + PAD, y: box.y + 14, width: box.width - PAD * 2 - GAP - cancel, height: 26 },
    cancel: { x: box.x + box.width - PAD - cancel, y: box.y + 5, width: cancel, height: hit.target },
  };
};
const HEAD_LINE = 5 + hit.target + GAP;

/** The cards themselves, a tiny form's smaller and a giant's larger, on one foot. */
function cards(
  { corner, short, phone, scale, tallest: most }: Room,
  forms: readonly FormShape[],
): FormBoxLayout | null {
  const tall = short ? 190 : phone ? 268 : 330 * scale;
  const side = short ? SIDE : 0;
  const room = corner.width - PAD * (forms.length + 1) - side;
  const wanted = forms.map(({ size, wide }) => {
    const height = tall * (size === "tiny" ? 0.78 : 1);
    return { width: wide ? height / CARD_ASPECT : height * CARD_ASPECT, height };
  });
  const across = wanted.reduce((sum, card) => sum + card.width, 0);
  const chrome = PAD * 2 + (short ? 0 : HEAD_LINE - PAD);
  const shrink = Math.min(1, room / across, (most - chrome) / Math.max(...wanted.map((card) => card.height)));
  if (wanted.some((card) => card.width * shrink < LEAST_CARD)) return null;
  const tallest = Math.max(...wanted.map((card) => card.height)) * shrink;
  const used = side + across * shrink + PAD * (forms.length + 1);
  const ground = closedUp(corner, short ? used : Math.max(used, MOST_WIDTH * scale));
  const box = grown(ground, Math.max(corner.height, Math.floor(tallest + chrome)));
  let x = box.x + side + PAD + (box.width - used) / 2;
  const slots = wanted.map((card): FormSlot => {
    const [width, height] = [card.width * shrink, card.height * shrink];
    const rect: Rect = { x, y: box.y + box.height - PAD - height, width, height };
    x += width + PAD;
    return { rect, picture: rect, name: null, stats: null };
  });
  return { picker: "cards", box, ...(short ? sideColumn(box) : headLine(box)), slots };
}

/** A button for each form with its portrait, name and stats: under one another, or side by side on a sideways phone. */
function buttons({ corner, short, phone, scale }: Room, forms: readonly FormShape[]): FormBoxLayout | null {
  const side = short ? SIDE : 0;
  const columns = short ? forms.length : 1;
  const rows = short ? 1 : forms.length;
  const least = short ? 80 : phone ? 62 : 54 * scale;
  const head = short ? PAD : HEAD_LINE;
  const ground = short ? corner : closedUp(corner, MOST_WIDTH * scale);
  const box = grown(ground, Math.max(corner.height, head + rows * least + (rows - 1) * GAP + PAD));
  const width = (box.width - PAD * (columns + 1) - side) / columns;
  const height = (box.height - head - PAD - (rows - 1) * GAP) / rows;
  const slots = forms.map(({ stats }, index): FormSlot | null => {
    const rect: Rect = {
      x: box.x + PAD + side + (short ? index * (width + PAD) : 0),
      y: box.y + head + (short ? 0 : index * (height + GAP)),
      width,
      height,
    };
    const portrait = Math.min(118 * scale, width * (short ? 0.34 : 0.3));
    const picture: Rect = { ...rect, width: portrait };
    const left = rect.x + portrait + PAD;
    const words = rect.x + width - GAP - left;
    if (short) {
      // Two lines: the name over its numbers.
      const icon = iconIn(words, stats, 28);
      if (icon < LEAST_ICON) return null;
      const row = formStatsHeight(icon);
      const name: Rect = { x: left, y: rect.y + 6, width: words, height: 24 };
      return { rect, picture, name, stats: { x: left, y: rect.y + height - row - 4, icon } };
    }
    const icon = Math.min(iconIn(words - LEAST_BUTTON_NAME - GAP, stats, 34 * scale), Math.floor((height - 17) / 0.99));
    if (icon < LEAST_ICON) return null;
    const statsWidth = formStatsWidth(stats, icon);
    const name: Rect = {
      x: left,
      y: rect.y + height / 2 - 14 * scale,
      width: words - statsWidth - GAP,
      height: 28 * scale,
    };
    const y = rect.y + (height - formStatsHeight(icon)) / 2;
    return { rect, picture, name, stats: { x: rect.x + width - GAP - statsWidth, y, icon } };
  });
  if (slots.some((slot) => slot === null)) return null;
  return { picker: "buttons", box, ...(short ? sideColumn(box) : headLine(box)), slots: slots as FormSlot[] };
}

/** All that the box covers, with the panels that stand out over it. */
export function formBoxCover({ box, slots }: FormBoxLayout): Rect {
  const top = Math.min(box.y, ...slots.map(({ rect }) => rect.y));
  return { ...box, y: top, height: box.y + box.height - top };
}

const LOOKS = { panels, cards, buttons } as const;

/**
 * The look picked, or the buttons where more forms than two leave it no room; null where not even they fit, which
 * leaves the question to plain buttons of words (`scenes/board/prompt-box.ts`).
 */
export function formBoxLayout(
  picker: FormPicker,
  prompt: PromptRect,
  screen: { readonly width: number; readonly height: number },
  forms: readonly FormShape[],
  /** Nothing of it stands above this: what the table keeps in sight there (`highestOver`). */
  highest = 0,
): FormBoxLayout | null {
  if (forms.length === 0) return null;
  const room = roomOf(prompt, screen, highest);
  const top = prompt.y + prompt.height - room.tallest;
  const fits = (layout: FormBoxLayout | null): FormBoxLayout | null =>
    layout && formBoxCover(layout).y >= top ? layout : null;
  return fits(LOOKS[picker](room, forms)) ?? fits(buttons(room, forms));
}
