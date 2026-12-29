/** What a scheme's small picture tile says beside its name and threat (`view/picture-tile.ts`). */

import { scenarioAreaTag, type SchemePanel } from "./board-model.js";
import { schemeInDanger } from "./scheme-danger.js";
import { schemeTokenStrips } from "./scheme-token-strips.js";
import type { TonedPlate } from "./tile-plates.js";
import { t } from "../i18n/translate.js";

/** The most places a plate draws for the cards under a scheme; a larger limit is said in words. */
const MOST_SLOTS = 6;

const perRoundWords = (total: number): string =>
  t("board.subtitle.perRound", { amount: total < 0 ? `−${-total}` : `+${total}` });

/** Its icons first, then what lies on it; Inspect says it all in full. */
export function schemePlates(
  scheme: SchemePanel,
  facts: {
    readonly usable: boolean;
    /** The ability only the player's other form can use, said in words. */
    readonly locked?: string | null;
    readonly marks: readonly { readonly words: string }[];
  },
): readonly TonedPlate[] {
  const plates: TonedPlate[] = [];
  if (schemeInDanger(scheme)) plates.push({ words: t("scheme.tile.danger"), rank: 0, tone: "danger" });
  for (const { words } of facts.marks) plates.push({ words, rank: 0, tone: "danger" });
  if (facts.usable) plates.push({ words: "▶", rank: 1, tone: "ability" });
  if (scheme.perRound) plates.push({ words: perRoundWords(scheme.perRound.total), rank: 1, tone: "danger" });
  if (scheme.crisis) plates.push({ words: t("scheme.tile.crisis"), rank: 1, tone: "danger" });
  if (scheme.crisisNote)
    plates.push({ words: scheme.crisisNote, short: t("scheme.tile.crisis"), rank: 1, tone: "danger" });
  for (const { icon, count } of scheme.icons ?? []) {
    const times = count > 1 ? ` ×${count}` : "";
    if (icon === "hazard") plates.push({ words: `${t("scheme.tile.hazard")}${times}`, rank: 2, tone: "danger" });
    // A main scheme's own count per round has it already.
    if (icon === "acceleration" && !scheme.perRound) plates.push({ words: `+${count}`, rank: 2, tone: "danger" });
  }
  for (const note of scheme.areaNotes ?? [])
    plates.push({
      words: `${scenarioAreaTag(note)} ${note.caption}`,
      short: scenarioAreaTag(note),
      rank: note.urgent ? 1 : 2,
      tone: note.urgent ? "danger" : "note",
      ...(note.instanceIds.length > 0 ? { area: note.name } : {}),
    });
  for (const token of schemeTokenStrips(scheme))
    if (token.kind === "acceleration") plates.push({ words: token.text, rank: 4, tone: "danger" });
  if (scheme.areaLabel) plates.push({ words: scheme.areaLabel, rank: 4, tone: "note" });
  const { tuckedCount, tuckedLimit } = scheme;
  if (tuckedCount > 0) {
    const under = { words: t("board.under", { count: tuckedCount }), tone: "note", tucked: true } as const;
    // A count that loses the game is seen before the rest.
    plates.push(
      tuckedLimit === undefined || tuckedLimit > MOST_SLOTS
        ? { ...under, rank: 5 }
        : { ...under, rank: 2, slots: { filled: Math.min(tuckedCount, tuckedLimit), of: tuckedLimit } },
    );
  }
  if (scheme.tuckedCount > 0 && scheme.targetNote) plates.push({ words: scheme.targetNote, rank: 5, tone: "note" });
  if (facts.locked) plates.push({ words: facts.locked, rank: 6, tone: "note" });
  return plates;
}
