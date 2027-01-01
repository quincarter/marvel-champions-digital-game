/**
 * The pay step's line about overpaying (issue #1827): the card's own printed sentence about it, in the card language,
 * lit once the picks overpay what the card reads. Which cards read it, which types, and whether the picks have enough are
 * all the engine's (`PaymentQuery.overpayReads`, `overpaidBy`); this only words it.
 */
import type { AnyCard } from "@mc/content";
import type { OverpaidKind } from "@mc/engine";
import type { CardLanguage } from "../art/card-language.js";
import { t } from "../i18n/translate.js";
import { cardTextDisplay, cardTextDisplayEs } from "./card-text-display.js";
import { localizedFaceTextOf, textOf } from "./localized-face.js";

export interface OverpayHint {
  readonly text: string;
  /** The picks overpay at least 1 of what the card reads. */
  readonly met: boolean;
}

/** How a printed sentence speaks of overpaying: "overpaid", "overpay"; "pagado de más", "pagas de más". */
const SPEAKS_OF_IT: Readonly<Record<CardLanguage, RegExp>> = {
  en: /\boverpa(?:y|ys|id|ying)\b/i,
  es: /\bpag\p{L}*\s+de\s+más(?!\p{L})/iu,
};

/** An ability's header ("Hero Action (thwart): ", "Interrupción: "), which the pay step does without. */
const HEADER =
  /^[^.:]{0,60}?(?:Action|Interrupt|Response|Resource|Acción|Interrupción|Respuesta|Recurso)[^.:]{0,40}:\s+/;

/** The first sentence of `text` that speaks of overpaying, without its header; null when none does. */
export function overpaySentence(text: string, lang: CardLanguage): string | null {
  const found = text
    .split("\n")
    .flatMap((line) => line.split(/(?<=[.!?])\s+(?=[\p{Lu}¡¿([])/u))
    .find((sentence) => SPEAKS_OF_IT[lang].test(sentence));
  if (found === undefined) return null;
  const bare = found.trim().replace(HEADER, "");
  return bare.charAt(0).toUpperCase() + bare.slice(1);
}

/** A run of one resource icon as a count ("3 [energy]"): the pay step's line only; card text elsewhere keeps the icons. */
const countedIcons = (text: string): string =>
  text.replace(
    /\[(energy|mental|physical|wild)\](?:\s*\[\1\])+/g,
    (run: string, type: string) => `${run.split("[").length - 1} [${type}]`,
  );

/** What the card says about overpaying in `lang`, as the app writes card text; null when its text doesn't say. */
function printedSentence(card: AnyCard, lang: CardLanguage): string | null {
  const text =
    lang === "en" ? textOf(card).current : (localizedFaceTextOf(card, { kind: "front" }, lang)?.text ?? null);
  const sentence = text === null ? null : overpaySentence(text, lang);
  if (sentence === null) return null;
  const counted = countedIcons(sentence);
  return lang === "es" ? cardTextDisplayEs(counted) : cardTextDisplay(counted);
}

/** For a card whose text can't be quoted: the resource type it reads, or that overpaying does something at all. */
function fallback(reads: readonly OverpaidKind[]): string {
  if (reads.includes("total")) return t("board.bar.overpay.any");
  const types = reads.map((type) => t(`board.bar.overpay.type.${type as Exclude<OverpaidKind, "total">}`));
  return t("board.bar.overpay.typed", { type: types.join(t("board.bar.overpay.or")) });
}

/** `metBy`: how many resources the picks overpay, once they overpay what the card reads; null until then. */
export function overpayHint(
  card: AnyCard,
  reads: readonly OverpaidKind[],
  metBy: number | null,
  lang: CardLanguage,
): OverpayHint {
  const sentence = printedSentence(card, lang);
  const text = sentence ?? fallback(reads);
  if (metBy !== null) return { text: t("board.bar.overpay.met", { n: metBy, text }), met: true };
  return { text: sentence === null ? text : t("board.bar.overpay.hint", { text }), met: false };
}
