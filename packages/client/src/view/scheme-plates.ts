/** What a scheme's small picture tile says beside its name and threat (`view/picture-tile.ts`). */

import { scenarioAreaTag, type SchemePanel } from "./board-model.js";
import { plateWidth, TILE_INSET } from "./picture-tile.js";
import { schemeInDanger } from "./scheme-danger.js";
import { schemeCounterWords, schemeTokenStrips } from "./scheme-token-strips.js";
import type { TonedPlate } from "./tile-plates.js";
import { t } from "../i18n/translate.js";

/** The most places a plate draws for the cards under a scheme (3 more than four players); past it words say both. */
const MOST_SLOTS = 7;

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
    /** The tile's width, for the counts it has no room to name. */
    readonly width?: number;
  },
): readonly TonedPlate[] {
  const plates: TonedPlate[] = [];
  if (schemeInDanger(scheme)) plates.push({ words: t("scheme.tile.danger"), rank: 0, tone: "danger" });
  for (const { words } of facts.marks) plates.push({ words, rank: 0, tone: "danger" });
  if (scheme.stateNote) plates.push({ words: scheme.stateNote, rank: 0, tone: "danger" });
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
  for (const counter of scheme.counters) {
    const said = schemeCounterWords(counter);
    const bare = said.short && plateWidth(said.short) > (facts.width ?? Infinity) - (TILE_INSET + 1) * 2;
    plates.push({ ...said, ...(bare ? { short: `${counter.count}/${counter.limit}` } : {}), rank: 2, tone: "note" });
  }
  for (const token of schemeTokenStrips(scheme))
    if (token.kind === "acceleration") plates.push({ words: token.text, rank: 4, tone: "danger" });
  if (scheme.areaLabel) plates.push({ words: scheme.areaLabel, rank: 4, tone: "note" });
  const { tuckedCount, tuckedLimit } = scheme;
  if (tuckedCount > 0) {
    const plate = { tone: "note", tucked: true } as const;
    if (tuckedLimit === undefined) plates.push({ ...plate, words: t("board.under", { count: tuckedCount }), rank: 5 });
    // A count that loses the game is seen before the rest.
    else
      plates.push({
        ...plate,
        words: t("board.underOf", { count: tuckedCount, limit: tuckedLimit }),
        short: `${tuckedCount}/${tuckedLimit}`,
        rank: 2,
        ...(tuckedLimit > MOST_SLOTS ? {} : { slots: { filled: Math.min(tuckedCount, tuckedLimit), of: tuckedLimit } }),
      });
  }
  if (scheme.tuckedCount > 0 && scheme.targetNote) plates.push({ words: scheme.targetNote, rank: 5, tone: "note" });
  if (facts.locked) plates.push({ words: facts.locked, rank: 6, tone: "note" });
  return plates;
}
