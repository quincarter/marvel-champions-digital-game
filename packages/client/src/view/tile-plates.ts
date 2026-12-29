/**
 * What a character's picture tile (`view/picture-tile.ts`) writes on small plates: everything a table has to say of a
 * card that its cropped picture no longer does, the most pressing first. A tile with no room for them all counts the
 * rest, and Inspect says every one.
 */

import type { InstanceId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import {
  handSizeChipText,
  pipLabel,
  threatNote,
  tuckedLine,
  type CharacterPanel,
  type PipStatus,
} from "./board-model.js";
import { retaliateBadge } from "./combat-badges.js";
import { engagedChipRows } from "./engaged-chips.js";
import type { CardMark } from "./loose-marks.js";
import { plateWidth, TILE_INSET, type TilePlate } from "./picture-tile.js";

export type PlateTone = "ability" | "danger" | "good" | "note" | "keyword" | "icons" | PipStatus;

export interface TonedPlate extends TilePlate {
  readonly tone: PlateTone;
  /** The plate stands for the cards tucked here: a press opens them. */
  readonly tucked?: true;
  /** It speaks for this attached card: a press is that card's. */
  readonly attached?: InstanceId;
  /** It speaks for this scenario area: a press opens it. */
  readonly area?: string;
}

export interface PlateFacts {
  /** The card has an ability to use now. */
  readonly usable: boolean;
  /** Why an ability of it cannot be used. */
  readonly refused: readonly string[];
  /** How the tile words a status in full; its initial is the short form. */
  readonly status: (status: PipStatus, count: number) => string;
  readonly marks: readonly Pick<CardMark, "words" | "short" | "tone">[];
  /**
   * Said right after the statuses: a villain of several's place in the order, a count toward a line, or the icons that
   * discard an attachment (in the icon font).
   */
  readonly lead?: readonly { readonly words: string; readonly tone?: PlateTone; readonly rank?: number }[];
  /** An identity's own: its form, Team-Up. */
  readonly notes?: readonly string[];
  readonly width: number;
}

const keywordWords = (panel: CharacterPanel): readonly string[] => {
  const said = new Set(panel.inactiveKeywords.map((word) => word.toLowerCase()));
  return [...panel.keywords, ...panel.grantedKeywords]
    .filter((word) => {
      const key = word.toLowerCase();
      // Retaliate has its own plate, with the total.
      if (said.has(key) || (key.startsWith("retaliate") && (panel.retaliate ?? 0) > 0)) return false;
      said.add(key);
      return true;
    })
    .map((word) => word.charAt(0).toLocaleUpperCase() + word.slice(1));
};

export function tilePlates(panel: CharacterPanel, facts: PlateFacts): readonly TonedPlate[] {
  const plates: TonedPlate[] = [];
  const add = (words: string | null | undefined, rank: number, tone: PlateTone): void => {
    if (words) plates.push({ words, rank, tone });
  };
  if (panel.defeat)
    add(t(panel.defeat === "sittingOut" ? "board.seat.sittingOutPanel" : "board.seat.defeatedPanel"), 0, "danger");
  if (panel.unhurtable) add(t("board.tag.unhurtable"), 1, "danger");
  for (const { words, short, tone } of facts.marks) {
    const whole = plateWidth(words) <= facts.width - (TILE_INSET + 1) * 2;
    add(whole ? words : (short ?? words), 1, tone === "info" ? "note" : tone);
  }
  for (const { status, count } of panel.statuses)
    plates.push({ words: facts.status(status, count), short: pipLabel({ status, count }), rank: 2, tone: status });
  for (const lead of facts.lead ?? []) add(lead.words, lead.rank ?? 3, lead.tone ?? "note");
  for (const row of engagedChipRows(panel, Infinity, facts.width)) add(row.words, 3, "note");
  // The gold edge says so too; the sign keeps it from resting on colour alone.
  if (facts.usable) add("▶", 4, "ability");
  add(retaliateBadge(panel, facts.width < 100), 5, "keyword");
  for (const word of keywordWords(panel)) add(word, 5, "keyword");
  add(panel.damageNote, 5, "danger");
  add(threatNote(panel.threat), 5, "danger");
  if (panel.boostCount > 0) add(t("board.note.boost", { count: panel.boostCount }), 6, "note");
  if (panel.tuckedCount > 0) plates.push({ words: tuckedLine(panel, false), rank: 7, tone: "note", tucked: true });
  if (panel.handSize && panel.handSize.value !== panel.handSize.printed)
    add(handSizeChipText(panel.handSize), 7, "note");
  for (const line of facts.refused) add(line, 7, "note");
  if (panel.ownerName) add(t("board.note.from", { name: panel.ownerName }), 8, "note");
  const rest = [panel.ownedBy, panel.countNote, ...panel.effects, ...(panel.traitNotes ?? []), ...(facts.notes ?? [])];
  for (const words of rest) add(words, 9, "note");
  return plates;
}
