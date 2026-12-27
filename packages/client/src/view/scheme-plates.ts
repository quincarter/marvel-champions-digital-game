/** What a scheme's small picture tile says beside its name and threat (`view/picture-tile.ts`). */

import type { SchemePanel } from "./board-model.js";
import type { TonedPlate } from "./tile-plates.js";
import { t } from "../i18n/translate.js";

const perRoundWords = (total: number): string =>
  t("board.subtitle.perRound", { amount: total < 0 ? `−${-total}` : `+${total}` });

/** Its icons first, then what lies on it; Inspect says it all in full. */
export function schemePlates(
  scheme: SchemePanel,
  facts: { readonly usable: boolean; readonly marks: readonly { readonly words: string }[] },
): readonly TonedPlate[] {
  const plates: TonedPlate[] = [];
  for (const { words } of facts.marks) plates.push({ words, rank: 0, tone: "danger" });
  if (facts.usable) plates.push({ words: "▶", rank: 1, tone: "ability" });
  if (scheme.perRound) plates.push({ words: perRoundWords(scheme.perRound.total), rank: 1, tone: "danger" });
  if (scheme.crisis) plates.push({ words: t("scheme.tile.crisis"), rank: 1, tone: "danger" });
  for (const { icon, count } of scheme.icons ?? []) {
    const times = count > 1 ? ` ×${count}` : "";
    if (icon === "hazard") plates.push({ words: `${t("scheme.tile.hazard")}${times}`, rank: 2, tone: "danger" });
    // A main scheme's own count per round has it already.
    if (icon === "acceleration" && !scheme.perRound) plates.push({ words: `+${count}`, rank: 2, tone: "danger" });
  }
  for (const note of scheme.areaNotes ?? [])
    plates.push({ words: note.caption, rank: note.urgent ? 1 : 5, tone: note.urgent ? "danger" : "note" });
  if (scheme.areaLabel) plates.push({ words: scheme.areaLabel, rank: 4, tone: "note" });
  if (scheme.tuckedCount > 0)
    plates.push({ words: t("board.under", { count: scheme.tuckedCount }), rank: 5, tone: "note", tucked: true });
  return plates;
}
