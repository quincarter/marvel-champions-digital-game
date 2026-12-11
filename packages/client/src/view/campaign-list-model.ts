/**
 * The campaign browser (docs/campaign-mode-design.md §10.2, `campaign-list-model.ts`): one row per campaign, with
 * the Continue / Abandon affordances a row can offer.
 *
 * Pure: takes the summaries `CampaignStorage.list()` already returned rather than touching storage, so it's plain
 * TypeScript with Vitest tests — the same discipline `results-history.ts` documents.
 *
 * **Compatibility is never guessed.** A row's "can this be resumed?" question is answered from two stamps a
 * `CampaignSummary` already carries: `schema` (`CampaignLog`'s own shape stamp, `CAMPAIGN_LOG_SCHEMA`) and
 * `definitionVersion` (the box's own, bumped whenever an instruction/log-field/node id changes — design §5's
 * versioning table). Neither is retried here; a client never decides whether a log is safe to resume by anything
 * other than comparing these two stamps to what this build actually has registered
 * (`@mc/cards`'s `campaignDefinitionOf`), exactly the same "ask, don't reimplement" discipline `EngineSessionCore`
 * follows for `SaveMeta.schema` (`game-storage.ts`'s `isCurrentSchema`). This module never *writes* `status`; a
 * caller that decides to retire an incompatible row still has to call `CampaignStorage.setStatus` itself.
 */
import { campaignDefinitionOf } from "@mc/cards";
import type { PlayModes } from "@mc/content";
import { CAMPAIGN_LOG_SCHEMA, type CampaignDefinition, type CampaignStatus } from "@mc/engine";
import {
  isAdjustedCampaign,
  summaryOf,
  type CampaignRecord,
  type CampaignSummary,
} from "../engine/campaign-storage.js";
import { t } from "../i18n/translate.js";

export interface CampaignListRow {
  readonly id: string;
  readonly campaignId: string;
  readonly name: string;
  readonly box: string;
  readonly status: CampaignStatus;
  /** "Scenario 3 of 5" for an active linear campaign mid-run; "2 of 5 completed" otherwise (design §10.2). */
  readonly positionLabel: string;
  readonly seats: readonly { readonly seatNumber: number; readonly identityCardId: string }[];
  readonly modes: PlayModes;
  readonly updatedAt: number;
  /** Continue offline: false for an online copy, which is read-only (docs/online-campaigns.md 6.2). */
  readonly canResume: boolean;
  /** The run can be hosted in a room now: in progress and readable by this build. True for an online copy too. */
  readonly canHost: boolean;
  readonly canAbandon: boolean;
  /** Set for a stored online copy (`online.role === "copy"`): who hosted it and the seat this device held. Else null. */
  readonly copy: { readonly hostName: string | null; readonly seatNumber: number | null } | null;
  /** Why `canResume` is false when the campaign is still `active` — null otherwise (finished, or fully compatible). */
  readonly incompatibleReason: string | null;
  /** An adjusted game was folded into this run (`CampaignRecord.adjusted`, issue #791): its win earns nothing. */
  readonly adjusted: boolean;
}

function positionLabelOf(summary: CampaignSummary, definition: CampaignDefinition | undefined): string {
  if (!definition) return "Unknown campaign";
  const total = definition.graph.nodes.length;
  const completed = Object.values(summary.position.resolved).filter((mark) => mark === "completed").length;
  if (summary.status === "active" && definition.graph.kind === "linear") {
    const index = definition.graph.nodes.findIndex((node) => node.id === summary.position.nextNodeId);
    if (index >= 0) return `Scenario ${index + 1} of ${total}`;
  }
  return `${completed} of ${total} completed`;
}

function incompatibleReasonOf(summary: CampaignSummary, definition: CampaignDefinition | undefined): string | null {
  if (summary.status !== "active") return null;
  if (!definition) return t("campaign.incompat.noContent", { box: summary.box });
  if (summary.schema !== CAMPAIGN_LOG_SCHEMA) {
    return t("campaign.incompat.oldLog", { saved: summary.schema, current: CAMPAIGN_LOG_SCHEMA });
  }
  if (summary.definitionVersion !== definition.version) {
    return t("campaign.incompat.changed", {
      name: summary.name,
      was: summary.definitionVersion,
      now: definition.version,
    });
  }
  return null;
}

/**
 * One row per summary, in the order given — `CampaignStorage.list()` already returns most-recently-played first,
 * so this never re-sorts.
 */
export function campaignListRows(
  summaries: readonly CampaignSummary[],
  definitionOf: (
    campaignId: string,
    summary?: CampaignSummary,
  ) => CampaignDefinition | undefined = campaignDefinitionOf,
): readonly CampaignListRow[] {
  return summaries.map((summary) => {
    const definition = definitionOf(summary.campaignId as string, summary);
    const incompatibleReason = incompatibleReasonOf(summary, definition);
    const online = summary.online;
    const copy =
      online?.role === "copy" ? { hostName: online.hostName ?? null, seatNumber: online.seatNumber ?? null } : null;
    const playable = summary.status === "active" && incompatibleReason === null;
    return {
      id: summary.id,
      campaignId: summary.campaignId as string,
      name: summary.name,
      box: summary.box,
      status: summary.status,
      positionLabel: positionLabelOf(summary, definition),
      seats: summary.seats,
      modes: summary.modes,
      updatedAt: summary.updatedAt,
      canResume: playable && copy === null,
      canHost: playable,
      // The service refuses every write on a copy (`ReadOnlyCopyError`): it is deleted, never abandoned.
      canAbandon: summary.status === "active" && copy === null,
      copy,
      incompatibleReason,
      adjusted: isAdjustedCampaign(summary),
    };
  });
}

/**
 * Whether one record can be hosted in a room now: the run picker's `canHost` (active, and readable by this build), for a
 * caller that holds the record rather than a list. `definition` is the one the caller already read, when it has it.
 */
export function campaignRecordCanHost(record: CampaignRecord, definition?: CampaignDefinition): boolean {
  const row = campaignListRows([summaryOf(record)], definition ? () => definition : undefined)[0];
  return row?.canHost === true;
}

/** The stored online copies among `summaries`, in the order given. */
export function campaignCopyRows(
  summaries: readonly CampaignSummary[],
  definitionOf?: Parameters<typeof campaignListRows>[1],
): readonly CampaignListRow[] {
  return campaignListRows(summaries, definitionOf).filter((row) => row.copy !== null);
}
