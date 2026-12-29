/**
 * The strips a scheme row draws for what sits on the card itself (issue #1135): each counter kind it holds as its own
 * "test counters ×3" line, whatever the kind (no card ids), and acceleration tokens as "ACCELERATION TOKENS ×2".
 * Plain data from the panel; the scene only paints it.
 */
import { shownCounterName } from "./grid-space-name.js";
import { t, tPlural } from "../i18n/translate.js";
import type { SchemePanel } from "./board-model.js";

/** The count its own text waits for beside it ("Attempt 1 of 4"), or how many there are. */
export function schemeCounterWords({ name, count, limit }: SchemePanel["counters"][number]): {
  readonly words: string;
  readonly short?: string;
} {
  const shown = shownCounterName(name);
  const kind = shown.charAt(0).toLocaleUpperCase() + shown.slice(1);
  if (limit === undefined) return { words: `${kind} ×${count}` };
  return { words: t("scheme.counterOf", { name: kind, count, limit }), short: `${kind} ${count}/${limit}` };
}

export interface SchemeTokenStrip {
  readonly kind: "counter" | "acceleration";
  readonly text: string;
}

/** One strip per counter kind on the scheme, then one for acceleration tokens when it holds any. */
export function schemeTokenStrips(
  scheme: Pick<SchemePanel, "counters" | "accelerationTokens" | "perRound">,
  lang?: Parameters<typeof t>[2],
): readonly SchemeTokenStrip[] {
  const strips: SchemeTokenStrip[] = scheme.counters.map((counter) => ({
    kind: "counter",
    text: tPlural("scheme.counterStrip", counter.count, { name: shownCounterName(counter.name, lang) }, lang),
  }));
  // With no per-round figure the subtitle already says "Accel ×N" (`schemePanel`), so the strip would repeat it. The
  // strip claims no threat of its own: "+M per round" in the subtitle already includes the tokens.
  if (scheme.accelerationTokens > 0 && scheme.perRound)
    strips.push({
      kind: "acceleration",
      text: t("scheme.accelerationStrip", { count: scheme.accelerationTokens }, lang),
    });
  return strips;
}

/** The same on a loose scheme, whose counters say what they count toward. */
export const looseTokenStrips = (scheme: SchemePanel): readonly SchemeTokenStrip[] =>
  schemeTokenStrips(scheme).map((strip, index) => {
    const counter = scheme.counters[index];
    return counter?.limit === undefined ? strip : { ...strip, text: schemeCounterWords(counter).words };
  });

/**
 * The strips a short row can draw: each on its own line when `fits` says they all do, else one joined line of every
 * strip ("TEST COUNTER ×1 · ACCELERATION TOKENS ×2") when that still reads on one line, else the strips as they are
 * (the row draws the ones that fit, counters first). `oneLine` is whether a text fits a single line in the row.
 */
export function schemeTokenStripsForRoom(
  strips: readonly SchemeTokenStrip[],
  fitsAll: boolean,
  oneLine: (text: string) => boolean,
): readonly SchemeTokenStrip[] {
  if (fitsAll || strips.length < 2) return strips;
  const joined = strips.map((strip) => strip.text).join(" · ");
  if (!oneLine(joined)) return strips;
  // The threat-red acceleration tone only when every part is acceleration: a counter in the line keeps it neutral.
  return [{ kind: strips.every((strip) => strip.kind === "acceleration") ? "acceleration" : "counter", text: joined }];
}
