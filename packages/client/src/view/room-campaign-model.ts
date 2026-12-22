/**
 * What a campaign room's screens read: the run picker's rows (the host's runs in progress), the words for why a run could
 * not be bound, and the run's record out of the room's copy. Plain data; the lobby, the run picker and the read-only log
 * call these. The campaign logic itself is `live/campaign-room.ts`.
 */
import { hydrateCampaignRecord } from "../live/campaign-room.js";
import { loadedPacks } from "../packs/pack-registry.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import type { CampaignRecord, CampaignSummary } from "../engine/campaign-storage.js";
import type { UnfoldedResult } from "../campaign/unfolded-game.js";
import { t, type MessageKey } from "../i18n/translate.js";
import { campaignListRows } from "./campaign-list-model.js";

/** The reasons the platform gives for a run that could not be bound to the room (`hostCampaignRun`). */
export type CampaignBindFailure = "not-host" | "no-run" | "mods" | "server-mods" | "lobby" | "cloud-run";

const FAILURE_KEYS: Readonly<Record<CampaignBindFailure, MessageKey>> = {
  "not-host": "room.campaign.fail.not-host",
  "no-run": "room.campaign.fail.no-run",
  mods: "room.campaign.fail.mods",
  "server-mods": "room.campaign.fail.server-mods",
  lobby: "room.campaign.fail.lobby",
  "cloud-run": "room.campaign.fail.cloud-run",
};

export const campaignFailureKey = (reason: CampaignBindFailure): MessageKey => FAILURE_KEYS[reason];

/** One run the host may bring to the room. */
export interface RunPickRow {
  readonly id: string;
  readonly name: string;
  /** The box and where the run stands: "Galaxy's Most Wanted · Scenario 2 of 5". */
  readonly detail: string;
  /** The heroes, joined: "Spider-Man, Captain Marvel". */
  readonly heroes: string;
  /** A stored online copy of a table's run: the picker marks it with the "Online copy" chip. */
  readonly copy?: boolean;
}

/**
 * The host's runs that can be played now (in progress and readable by this build, a copy too), in the order given (the storage
 * lists the most recently played first). A finished, abandoned or incompatible run is not offered.
 */
export function runPickRows(
  summaries: readonly CampaignSummary[],
  heroName: (identityCardId: string) => string,
  definitionOf?: Parameters<typeof campaignListRows>[1],
  toRecord: ReadonlyMap<string, UnfoldedResult> = new Map(),
): readonly RunPickRow[] {
  const byId = new Map(summaries.map((summary) => [summary.id, summary] as const));
  return campaignListRows(summaries, definitionOf)
    .filter((row) => row.canHost)
    .map((row) => ({
      id: row.id,
      name: row.name,
      detail: [row.box, row.positionLabel, toRecordLabel(toRecord.get(row.id))].filter(Boolean).join(" · "),
      // A custom hero is named by the copy its run carries; a base hero by the pool.
      heroes: (byId.get(row.id)?.seats ?? row.seats)
        .map((seat) => ("identityName" in seat && seat.identityName) || heroName(seat.identityCardId as string))
        .join(", "),
      ...(row.copy !== null ? { copy: true } : {}),
    }));
}

/**
 * A run whose issue was played to the end but not folded yet (issue #1568): its position still names that issue, so the row
 * says the result is waiting to be recorded (the Briefing does it once the room opens the run).
 */
const toRecordLabel = (result: UnfoldedResult | undefined): string | null =>
  result ? t(result === "win" ? "room.campaign.pick.toRecord.win" : "room.campaign.pick.toRecord.loss") : null;

/**
 * The run the room's guests are shown: the copy's record, read as the campaign log expects it. Null for no copy, text that
 * is not JSON or JSON that is not a run (a guest never trusts the copy further than it can read it).
 */
export function recordOfCopy(
  copy: { readonly record: string } | null,
  installed: readonly PackRuntime[] = loadedPacks(),
): CampaignRecord | null {
  if (!copy) return null;
  try {
    const value: unknown = JSON.parse(copy.record);
    if (typeof value !== "object" || value === null) return null;
    const record = value as Partial<CampaignRecord>;
    if (typeof record.id !== "string" || !Array.isArray(record.seats) || !record.position || !record.campaignId) {
      return null;
    }
    // The copy carries each pack by reference: the installed ones give their cards back, a missing one stays empty.
    return hydrateCampaignRecord(record as CampaignRecord, installed);
  } catch {
    return null;
  }
}
