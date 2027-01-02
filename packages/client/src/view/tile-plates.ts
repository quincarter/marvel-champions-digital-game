/**
 * What a character's picture tile (`view/picture-tile.ts`) writes on small plates: everything a table has to say of a
 * card that its cropped picture no longer does, the most pressing first. A tile with no room for them all counts the
 * rest, and Inspect says every one.
 */

import type { InstanceId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import {
  changedHandSizeText,
  pipLabel,
  threatNote,
  tuckedLine,
  type CharacterPanel,
  type PipStatus,
  type VillainPanel,
} from "./board-model.js";
import { retaliateBadge } from "./combat-badges.js";
import { engagedChipRows } from "./engaged-chips.js";
import type { CardMark } from "./loose-marks.js";
import { plateWidth, TILE_INSET, USABLE_RANK, type TilePlate } from "./picture-tile.js";
import { sideTagOf } from "./side-panel-layout.js";

export type PlateTone = "ability" | "danger" | "good" | "note" | "keyword" | "icons" | PipStatus;

export interface TonedPlate extends TilePlate {
  readonly tone: PlateTone;
  /** What it says something of, where a covered card says that in other words. */
  readonly about?: string;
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
  readonly lead?: readonly {
    readonly words: string;
    readonly tone?: PlateTone;
    readonly rank?: number;
    readonly spare?: true;
    /** Which of a villain's labels it is (`VillainLabel.key`). */
    readonly key?: string;
  }[];
  /** An identity's own: Team-Up. */
  readonly notes?: readonly string[];
  readonly width: number;
}

export const isGuard = (keyword: string): boolean => keyword.toLowerCase() === "guard";

/** The keywords in force, each once. */
export const activeKeywords = (panel: CharacterPanel): readonly string[] => {
  const said = new Set(panel.inactiveKeywords.map((word) => word.toLowerCase()));
  return [...panel.keywords, ...panel.grantedKeywords].filter((word) => {
    const key = word.toLowerCase();
    // Retaliate has its own plate, with the total.
    if (said.has(key) || (key.startsWith("retaliate") && (panel.retaliate ?? 0) > 0)) return false;
    said.add(key);
    return true;
  });
};

/** A keyword as a plate writes it. */
export const keywordWord = (keyword: string): string =>
  isGuard(keyword) ? t("board.tag.guard") : keyword.charAt(0).toLocaleUpperCase() + keyword.slice(1);

/** What a villain among several leads with: whose turn it is to act, his place in the order, his area and his stage. */
export function villainLead({
  active,
  activationOrder,
  areaLabel,
  panel,
}: VillainPanel): readonly (NonNullable<PlateFacts["lead"]>[number] & { readonly key: string })[] {
  const stage = sideTagOf(panel.subtitle, "villain");
  return [
    ...(active ? [{ key: "active", words: t("board.chip.active"), tone: "good" as const }] : []),
    ...(activationOrder !== null ? [{ key: "order", words: t("board.chip.order", { order: activationOrder }) }] : []),
    ...(areaLabel ? [{ key: "area", words: areaLabel.toUpperCase() }] : []),
    ...(stage ? [{ key: "stage", words: stage, spare: true as const }] : []),
  ];
}

export function tilePlates(panel: CharacterPanel, facts: PlateFacts): readonly TonedPlate[] {
  const plates: TonedPlate[] = [];
  const add = (words: string | null | undefined, rank: number, tone: PlateTone, abridged = false): void => {
    if (words) plates.push({ words, rank, tone, ...(abridged ? { abridged } : {}) });
  };
  if (panel.defeat)
    add(t(panel.defeat === "sittingOut" ? "board.seat.sittingOutPanel" : "board.seat.defeatedPanel"), 0, "danger");
  // His health bar says it wherever he has one, so it never covers the picture.
  if (panel.unhurtable && !panel.hp) add(t("board.tag.unhurtable"), 1, "danger");
  for (const { words, short, tone } of facts.marks) {
    const whole = plateWidth(words) <= facts.width - (TILE_INSET + 1) * 2;
    add(whole ? words : (short ?? words), 1, tone === "info" ? "note" : tone, !whole);
  }
  for (const { status, count } of panel.statuses)
    plates.push({ words: facts.status(status, count), short: pipLabel({ status, count }), rank: 2, tone: status });
  for (const { words, rank = 3, tone = "note", spare } of facts.lead ?? [])
    plates.push({ words, rank, tone, ...(spare ? { spare } : {}) });
  for (const row of engagedChipRows(panel, Infinity, facts.width)) add(row.words, 3, "note");
  // The gold edge says so too; the sign keeps it from resting on colour alone.
  if (facts.usable) add("▶", USABLE_RANK, "ability");
  const narrow = facts.width < 100;
  const retaliate = retaliateBadge(panel, narrow);
  if (retaliate)
    plates.push({
      words: retaliate,
      rank: 5,
      tone: "keyword",
      about: "retaliate",
      ...(narrow ? { abridged: true } : {}),
    });
  for (const keyword of activeKeywords(panel)) add(keywordWord(keyword), 5, "keyword");
  add(panel.damageNote, 5, "danger");
  add(threatNote(panel.threat), 5, "danger");
  if (panel.boostCount > 0) add(t("board.note.boost", { count: panel.boostCount }), 6, "note");
  if (panel.tuckedCount > 0) plates.push({ words: tuckedLine(panel, false), rank: 7, tone: "note", tucked: true });
  add(changedHandSizeText(panel.handSize), 7, "note");
  for (const line of facts.refused) add(line, 7, "note");
  if (panel.ownerName) add(t("board.note.from", { name: panel.ownerName }), 8, "note");
  const rest = [panel.ownedBy, panel.countNote, ...panel.effects, ...(panel.traitNotes ?? []), ...(facts.notes ?? [])];
  for (const words of rest) add(words, 9, "note");
  return plates;
}
