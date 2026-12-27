/**
 * A game log line kept as words in no language yet (issue #1560): `log-lines.ts` builds each line from the pieces here
 * instead of finished text, and the line is worded when it is drawn, in the app language of that moment, with the card
 * names that language has loaded by then. A language switch or a names table arriving late needs no rebuild.
 *
 * The pieces are plain strings with private-use markers, so the builders' own joins keep working on them:
 * - `msg` / `msgPlural`: a catalog message, its params pieces themselves;
 * - `cardWord`: a card's printed name, worded in the language's own name once its table is in;
 * - `capWord`: a capital at the start; `listWord`: a list joined the language's way; `perLanguage`: words a helper
 *   could only give per language, kept for each.
 * `renderWords` turns them into text, with where each card name sits in it.
 */
import { CARD_LANGUAGES, type CardLanguage } from "../art/card-language.js";
import {
  inLanguage,
  languageNow,
  t,
  tPlural,
  type MessageKey,
  type Params,
  type PluralBase,
} from "../i18n/translate.js";
import { cardNamesReady, localizedNameOf } from "./card-names.js";
import type { LogCardMention } from "./log-card-mentions.js";
import type { LogEntry, LogLine, LogState } from "./log-lines.js";

const MSG_OPEN = "\u{E010}";
const MSG_SEP = "\u{E011}";
const MSG_CLOSE = "\u{E012}";
const CARD_OPEN = "\u{E013}";
const CARD_SEP = "\u{E014}";
const CARD_CLOSE = "\u{E015}";
const CAP_OPEN = "\u{E016}";
const CAP_CLOSE = "\u{E017}";
const SLOT_OPEN = "\u{E018}";
const SLOT_CLOSE = "\u{E019}";
const LIST_OPEN = "\u{E01A}";
const LIST_CLOSE = "\u{E01B}";
const LANG_OPEN = "\u{E01C}";
const LANG_CLOSE = "\u{E01D}";
const OPENERS = new Set([MSG_OPEN, CARD_OPEN, CAP_OPEN, LIST_OPEN, LANG_OPEN]);

/** Marks the viewer's own seat name ("You"), so it takes a small letter mid-sentence and is never a card's "You". */
export const SEAT_MARK = "\u{E000}";
/** The param a plural message keeps its count in. */
const COUNT = "#";

/** A catalog message, its params worded with the line. */
export const msg = (key: MessageKey, params?: Params): string =>
  `${MSG_OPEN}${key}${MSG_SEP}${JSON.stringify(params ?? {})}${MSG_CLOSE}`;

/** A plural catalog message (`tPlural`). */
export const msgPlural = (base: PluralBase, count: number, params?: Params): string =>
  `${MSG_OPEN}${COUNT}${base}${MSG_SEP}${JSON.stringify({ ...params, [COUNT]: count })}${MSG_CLOSE}`;

/** Card `cardId`'s printed name, `english`: worded in the line's language once that language's names are in. */
export const cardWord = (cardId: string, english: string): string =>
  `${CARD_OPEN}${cardId}${CARD_SEP}${english}${CARD_CLOSE}`;

/** `words` with a capital first letter once worded. */
export const capWord = (words: string): string => `${CAP_OPEN}${words}${CAP_CLOSE}`;

/**
 * A list: `and` joins English with "and" between every item (as the log always has), `andOrComma` with "and" between
 * two and commas between more; another language lists them its own way (`Intl.ListFormat`, Spanish "y" / "e").
 */
export const listWord = (items: readonly string[], style: "and" | "andOrComma" = "and"): string =>
  `${LIST_OPEN}${JSON.stringify({ style, items })}${LIST_CLOSE}`;

let namingCards = false;

/**
 * Whether a helper that names cards (`names-shown.ts`, `ability-refusal.ts`) is wording for a log line, and so names
 * a card by `cardWord` for the line to word when it is drawn, rather than in the language of the moment.
 */
export const namingCardsAsWords = (): boolean => namingCards;

/**
 * What a helper that translates as it goes says for a log line (issue #1560): kept for every language, each copy
 * worded in that language (`inLanguage`: its messages and traits), its card names as `cardWord`s named when drawn.
 */
export const helperWords = (word: () => string): string =>
  perLanguage((lang) => {
    const was = namingCards;
    namingCards = true;
    try {
      return inLanguage(lang, word);
    } finally {
      namingCards = was;
    }
  });

/** Words a helper gives only for one language at a time (it translates as it goes): kept for every language. */
export const perLanguage = (word: (lang: CardLanguage) => string): string =>
  `${LANG_OPEN}${JSON.stringify(Object.fromEntries(CARD_LANGUAGES.map((lang) => [lang, word(lang)])))}${LANG_CLOSE}`;

/** How a line is worded: a language, and whether its card names are in (English needs none). */
export interface Wording {
  readonly lang: CardLanguage;
  readonly names: boolean;
}

/** The wording the app uses now (or the language `inLanguage` asks for: the export, in the replay worker). */
export function wordingNow(): Wording {
  const lang = languageNow();
  return { lang, names: cardNamesReady(lang) };
}

/** English, with the printed names: the wording links are found in when a line is added. */
export const ENGLISH: Wording = { lang: "en", names: false };

export const wordingKey = (wording: Wording): string => `${wording.lang}:${wording.names ? 1 : 0}`;

/** A card name's place in worded text: `index` counts the line's `cardWord`s in the order the line was built. */
export interface WordedCard {
  readonly start: number;
  readonly end: number;
  readonly cardId: string;
  readonly index: number;
}

export interface Worded {
  readonly text: string;
  readonly cards: readonly WordedCard[];
}

interface Builder {
  text: string;
  cards: WordedCard[];
}

/** Where the piece opening at `from` closes, counting nested pieces of its kind. */
function closing(text: string, from: number, open: string, close: string): number {
  let depth = 0;
  for (let i = from; i < text.length; i++) {
    if (text[i] === open) depth++;
    else if (text[i] === close && --depth === 0) return i;
  }
  return text.length;
}

const append = (out: Builder, piece: Worded): void => {
  const at = out.text.length;
  out.text += piece.text;
  for (const card of piece.cards) out.cards.push({ ...card, start: card.start + at, end: card.end + at });
};

/** Counts the card names in build order, whatever order a language's sentence puts them in. */
interface Counter {
  next: number;
}

function render(words: string, wording: Wording, counter: Counter): Worded {
  const out: Builder = { text: "", cards: [] };
  let i = 0;
  while (i < words.length) {
    const char = words[i]!;
    if (char === CARD_OPEN) {
      const sep = words.indexOf(CARD_SEP, i);
      const end = words.indexOf(CARD_CLOSE, sep);
      const cardId = words.slice(i + 1, sep);
      const english = words.slice(sep + 1, end);
      const local = wording.lang !== "en" && wording.names ? localizedNameOf(cardId, wording.lang) : null;
      const name = local ?? english;
      out.cards.push({ start: out.text.length, end: out.text.length + name.length, cardId, index: counter.next++ });
      out.text += name;
      i = end + 1;
    } else if (char === CAP_OPEN) {
      const end = closing(words, i, CAP_OPEN, CAP_CLOSE);
      const inner = render(words.slice(i + 1, end), wording, counter);
      append(out, { ...inner, text: inner.text.charAt(0).toUpperCase() + inner.text.slice(1) });
      i = end + 1;
    } else if (char === MSG_OPEN) {
      const end = closing(words, i, MSG_OPEN, MSG_CLOSE);
      const body = words.slice(i + 1, end);
      const sep = body.indexOf(MSG_SEP);
      const params = JSON.parse(body.slice(sep + 1)) as Record<string, string | number>;
      append(out, renderMessage(body.slice(0, sep), params, wording, counter));
      i = end + 1;
    } else if (char === LIST_OPEN) {
      const end = closing(words, i, LIST_OPEN, LIST_CLOSE);
      const list = JSON.parse(words.slice(i + 1, end)) as { style: "and" | "andOrComma"; items: string[] };
      append(out, renderList(list.style, list.items, wording, counter));
      i = end + 1;
    } else if (char === LANG_OPEN) {
      const end = closing(words, i, LANG_OPEN, LANG_CLOSE);
      const each = JSON.parse(words.slice(i + 1, end)) as Record<string, string>;
      append(out, render(each[wording.lang] ?? each.en ?? "", wording, counter));
      i = end + 1;
    } else {
      let next = i + 1;
      while (next < words.length && !OPENERS.has(words[next]!)) next++;
      out.text += words.slice(i, next);
      i = next;
    }
  }
  return out;
}

/** A message in the wording's language, each param worded in build order and put where the sentence wants it. */
function renderMessage(
  key: string,
  params: Record<string, string | number>,
  wording: Wording,
  counter: Counter,
): Worded {
  const worded = new Map<string, Worded>();
  const slots: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(params)) {
    if (name === COUNT) continue;
    if (typeof value === "string") worded.set(name, render(value, wording, counter));
    slots[name] = typeof value === "string" ? `${SLOT_OPEN}${name}${SLOT_CLOSE}` : value;
  }
  const shape = key.startsWith(COUNT)
    ? tPlural(key.slice(1) as PluralBase, Number(params[COUNT]), slots, wording.lang)
    : t(key as MessageKey, slots, wording.lang);
  const out: Builder = { text: "", cards: [] };
  let i = 0;
  while (i < shape.length) {
    const open = shape.indexOf(SLOT_OPEN, i);
    if (open < 0) {
      out.text += shape.slice(i);
      break;
    }
    out.text += shape.slice(i, open);
    const close = shape.indexOf(SLOT_CLOSE, open);
    const piece = worded.get(shape.slice(open + 1, close));
    if (piece) append(out, piece);
    i = close + 1;
  }
  return out;
}

function renderList(style: "and" | "andOrComma", items: readonly string[], wording: Wording, counter: Counter): Worded {
  const pieces = items.map((item) => render(item, wording, counter));
  const out: Builder = { text: "", cards: [] };
  if (wording.lang === "en") {
    const and = t("logLine.and", undefined, "en");
    const separator = style === "and" || pieces.length === 2 ? and : ", ";
    pieces.forEach((piece, at) => {
      if (at > 0) out.text += separator;
      append(out, piece);
    });
    return out;
  }
  const parts = new Intl.ListFormat(wording.lang, { style: "long", type: "conjunction" }).formatToParts(
    pieces.map((piece) => piece.text),
  );
  let next = 0;
  for (const part of parts) {
    if (part.type === "element") append(out, pieces[next++]!);
    else out.text += part.value;
  }
  return out;
}

const SETTLES_AFTER = /[a-z\u00DF-\u00FF,;]/;

/**
 * `words` as text in `wording`. The viewer's seat name said mid-sentence (after a lower-case word or a comma, and a
 * space) takes a small letter: "Wrecker schemes against you." Another language's line starts with a capital, since a
 * translation puts a lower-case fragment ("una carta") wherever its sentence needs it; English keeps its builders' own.
 * `sentence` false words a fragment that goes after other words, which keeps its first letter as it is.
 */
export function renderWords(words: string, wording: Wording, sentence = true): Worded {
  const raw = render(words, wording, { next: 0 });
  let text = raw.text;
  let cards = raw.cards;
  if (text.includes(SEAT_MARK)) {
    let settled = "";
    /** For each index of the raw text, how many marks were dropped before it. */
    const dropped: number[] = [];
    let marks = 0;
    for (let i = 0; i < text.length; i++) {
      dropped[i] = marks;
      const char = text[i]!;
      if (char !== SEAT_MARK) {
        settled += char;
        continue;
      }
      marks++;
      const mid = settled.endsWith(" ") && SETTLES_AFTER.test(settled.charAt(settled.length - 2));
      const following = text[i + 1];
      if (mid && following !== undefined && following !== following.toLowerCase()) {
        dropped[i + 1] = marks;
        settled += following.toLowerCase();
        i++;
      }
    }
    dropped[text.length] = marks;
    cards = cards.map((card) => ({
      ...card,
      start: card.start - dropped[card.start]!,
      end: card.end - dropped[card.end]!,
    }));
    text = settled;
  }
  if (sentence && wording.lang !== "en") text = text.charAt(0).toUpperCase() + text.slice(1);
  return { text, cards };
}

/** `words` in English with the printed names, as plain text: for a builder that compares or tests what words say. */
export const englishOf = (words: string): string => renderWords(words, ENGLISH).text;

/**
 * A card name a line links (`LogLine.cards`), kept without its place in the text, which depends on the language the
 * line is worded in: either the line's `index`-th card name (`cardWord`, counted in build order), or a name the line
 * prints as it is (a seat's hero), the `nth` time it appears.
 */
export type LineLink = { readonly cardId: string; readonly face?: LogCardMention["face"] } & (
  | { readonly index: number }
  | { readonly name: string; readonly nth: number }
);

/** Where a line's links sit in its worded text; a name the wording no longer prints is left unlinked. */
function placeLinks(worded: Worded, links: readonly LineLink[]): readonly LogCardMention[] {
  const out: LogCardMention[] = [];
  for (const link of links) {
    const face = link.face ? { face: link.face } : {};
    if ("index" in link) {
      const at = worded.cards.find((card) => card.index === link.index);
      if (at) out.push({ start: at.start, end: at.end, cardId: link.cardId, ...face });
      continue;
    }
    let from = -1;
    for (let n = 0; n <= link.nth; n++) {
      from = worded.text.indexOf(link.name, from + 1);
      if (from < 0) break;
    }
    if (from >= 0) out.push({ start: from, end: from + link.name.length, cardId: link.cardId, ...face });
  }
  return out.sort((a, b) => a.start - b.start);
}

/** `mentions` of plain `text` as links by name: for a line made from text already worded (a villain phase beat). */
export function linksByName(text: string, mentions: readonly LogCardMention[]): readonly LineLink[] {
  return mentions.map((mention): LineLink => {
    const face = mention.face ? { face: mention.face } : {};
    const name = text.slice(mention.start, mention.end);
    let nth = 0;
    for (let from = text.indexOf(name); from >= 0 && from < mention.start; from = text.indexOf(name, from + 1)) nth++;
    return { cardId: mention.cardId, ...face, name, nth };
  });
}

/** Each line's last wording, kept per line and wording: a draw rewords only what changed language or names. */
const shownCache = new WeakMap<LogEntry, { readonly key: string; readonly line: LogLine }>();

/**
 * A log line as it is shown now (issue #1560): its words in the app's language, with the card names that language has
 * loaded, and its links placed in that text. The only place a kept line (`LogEntry`) becomes text.
 */
export function shownLine(entry: LogEntry): LogLine {
  const wording = wordingNow();
  const key = wordingKey(wording);
  const cached = shownCache.get(entry);
  if (cached?.key === key) return cached.line;
  const worded = renderWords(entry.words, wording);
  const cards = placeLinks(worded, entry.links);
  const line: LogLine = {
    id: entry.id,
    ref: entry.room ? t("log.ref.room", undefined, wording.lang) : entry.ref,
    ...(entry.room ? { room: true as const } : {}),
    round: entry.round,
    text: worded.text,
    tags: entry.tags,
    voice: entry.voice,
    ...(cards.length > 0 ? { cards } : {}),
  };
  shownCache.set(entry, { key, line });
  return line;
}

/** Every line of `log` as shown now (`shownLine`). */
export const shownLines = (log: LogState): readonly LogLine[] => log.lines.map(shownLine);
