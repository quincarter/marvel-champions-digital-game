/**
 * What the last won issue changed, so the Dossier can make it stand out until the player has seen it (#1680): the log
 * lines, the fields and the issue itself. Each tab is seen on its own, the first time it is opened after the win.
 */
import type { CampaignLog } from "@mc/engine";
import type { CardId } from "@mc/content";
import type { CampaignMarkTone } from "../components/campaign/mc-campaign-mark/mc-campaign-mark.types.js";
import { HERO_RECORDED_FIELDS, type DossierHeroCampaignCard, type DossierLog } from "./campaign-dossier-model.js";
import { resolvedWritesOf } from "./campaign-log-deltas.js";
import { logChangeTone, type LogToneLookups } from "./campaign-log-tone.js";

export interface DossierFresh {
  /** Which attempt of the run made them, from 1: what "seen" is counted in. */
  readonly attempts: number;
  readonly nodeId: string;
  /** The log lines it wrote, by key. */
  readonly entries: ReadonlyMap<string, CampaignMarkTone>;
  /** The fields it wrote, by `freshFieldKey`. */
  readonly fields: ReadonlyMap<string, CampaignMarkTone>;
  /** The campaign cards it gave each hero, or they recorded, by `freshFieldKey` of the card's id. */
  readonly cards: ReadonlyMap<string, CampaignMarkTone>;
}

/** A field of one seat, or a shared one (`seatNumber` null). */
export const freshFieldKey = (field: string, seatNumber: number | null = null): string =>
  `${field}:${seatNumber ?? "shared"}`;

/** How a hero's campaign card counts when the last win brought it: an older copy of the same card is not new. */
export const freshCardTone = (
  fresh: DossierFresh,
  seatNumber: number,
  { cardId, grantedAtNodeId }: Pick<DossierHeroCampaignCard, "cardId" | "grantedAtNodeId">,
): CampaignMarkTone | undefined =>
  grantedAtNodeId === null || grantedAtNodeId === fresh.nodeId
    ? fresh.cards.get(freshFieldKey(cardId, seatNumber))
    : undefined;

/** The latest win's changes; null for a run with none. A loss since then put the log back to right after that win. */
export function dossierFreshOf(
  record: Pick<CampaignLog, "history" | "position" | "seats">,
  log: DossierLog,
  lookups: LogToneLookups,
): DossierFresh | null {
  const last = record.history
    .filter((entry) => entry.outcome === "won" && record.position.resolved[entry.nodeId] === "completed")
    .at(-1);
  if (!last) return null;
  const section = log.sections.find((candidate) => candidate.nodeId === last.nodeId);
  if (!section) return null;
  const entries = new Map<string, CampaignMarkTone>();
  const fields = new Map<string, CampaignMarkTone>();
  for (const entry of section.entries) {
    if (!entry.source) continue;
    const { change } = entry.source;
    const tone = logChangeTone(change, lookups);
    entries.set(entry.key, tone);
    if (change.kind === "write") fields.set(freshFieldKey(change.field, change.seatNumber), tone);
  }
  const cards = new Map<string, CampaignMarkTone>();
  const bring = (cardId: CardId, seatNumber: number): void =>
    void cards.set(freshFieldKey(cardId, seatNumber), logChangeTone({ kind: "grant", cardId }, lookups));
  for (const seat of record.seats)
    for (const grant of seat.grants) if (grant.grantedAtNodeId === last.nodeId) bring(grant.cardId, seat.seatNumber);
  // A seat's card write is named by its grant's line, not its own: the field still changed. A flag that is off is
  // nothing to mark.
  // An "add" of nothing holds the total so far, so the change is what counts, not the value.
  for (const { field, seatNumber, value } of resolvedWritesOf(last)) {
    const key = freshFieldKey(field, seatNumber);
    if (!fields.has(key) && !isNothing(value))
      fields.set(key, logChangeTone({ kind: "write", field, seatNumber, value }, lookups));
    if (seatNumber !== null && value.kind === "cardList" && HERO_RECORDED_FIELDS.includes(field))
      for (const cardId of value.cardIds) bring(cardId, seatNumber);
  }
  return { attempts: record.history.indexOf(last) + 1, nodeId: last.nodeId, entries, fields, cards };
}

const isNothing = (value: CampaignLog["shared"][string]): boolean =>
  (value.kind === "number" && value.value === 0) ||
  (value.kind === "flag" && !value.value) ||
  (value.kind === "cardList" && value.cardIds.length === 0) ||
  (value.kind === "cardRef" && (value.cardId as string) === "") ||
  (value.kind === "strikeList" && value.struck.length === 0);
