/**
 * A press on a hand card that cannot be played, on the new tables: the card hops and a line says why
 * (`scenes/board/refusal-note.ts`). The words are the engine's own reason, never a judgement made here.
 */
import { languageNow, t } from "../i18n/translate.js";
import { basicRefusalWords } from "./basic-refusal-words.js";
import { bezier } from "./setup-timeline.js";

export const REFUSAL = { hopMs: 320, rise: 18, top: 0.4, noteMs: 4000 } as const;

/** How far up the card is, `ms` into its hop. */
export function hopOffset(ms: number): number {
  const t = ms / REFUSAL.hopMs;
  if (t <= 0 || t >= 1) return 0;
  const easeOut = (share: number): number => bezier(0, 0, 0.58, 1, share);
  return t < REFUSAL.top
    ? -REFUSAL.rise * easeOut(t / REFUSAL.top)
    : -REFUSAL.rise * (1 - easeOut((t - REFUSAL.top) / (1 - REFUSAL.top)));
}

/**
 * The line: the card that bars it where one does, else the engine's sentence in the app's language, and the hand tag's
 * word where there is no translation of it.
 */
export function refusalWords(message: string, tag: string | null, barredBy: string | null): string {
  if (barredBy) return t("inspect.attackBarredBy", { card: barredBy });
  const words = basicRefusalWords(message);
  const line = languageNow() !== "en" && words === message && tag ? tag : words;
  return `${line.charAt(0).toUpperCase()}${line.slice(1).replace(/\.$/, "")}.`;
}
