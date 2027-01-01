/**
 * The Saga shelf (C00b): one row per `SAGA_VOLUMES` entry, each carrying everything `scenes/campaign/saga.ts`
 * needs to draw it — status, the CTA it offers, its roster and issue progress — without the scene itself touching
 * storage or a `CampaignDefinition`.
 *
 * Pure and Vitest-tested, the same discipline `campaign-list-model.ts` documents. Built on top of that module's
 * `campaignListRows` rather than reading `CampaignSummary` twice over: this is "group those rows by box, add the
 * saga's own sequencing rule".
 *
 * **Unlock rule** (design: "win a volume on Standard to open the next"): volume 1 is always open; volume N+1 opens
 * once volume N has a run *won on Standard* (`!modes.campaign?.expertCampaign`). A volume this build has no
 * `CampaignDefinition` for can never be opened regardless of the unlock rule — `campaignDefinitionOf` is the one
 * source of truth for "is this box playable here", exactly as `campaign-list-model.ts`'s own
 * `incompatibleReasonOf` uses it.
 *
 * **Progression** (`progression/unlocks.ts`) sits on top: a volume whose wave the player hasn't opened stays sealed
 * with that wave's own reason ("Beat Rhino to unlock The Rise of Red Skull"), and
 * a volume opened by hand (Settings ▸ Unlocks: one campaign, or "Unlock everything") opens regardless of the
 * Standard-win order.
 *
 * **Adjusted wins** (issue #869): a run an adjusted game was folded into (`CampaignSummary.adjusted`, issue #791) still
 * finishes its volume and still counts for that box's own Expert Campaign (MC10 p. 17), but it opens nothing: the
 * unlock path (`progressOf`) leaves it out, so the shelf does too, and says so on both volumes.
 */
import { campaignDefinitionOf } from "@mc/cards";
import type { CardId } from "@mc/content";
import type { CampaignDefinition } from "@mc/engine";
import type { CampaignSummary } from "../engine/campaign-storage.js";
import { countsForRun, type PlayedInRunSave } from "../engine/room-play.js";
import { campaignListRows, type CampaignListRow } from "./campaign-list-model.js";
import { packRunDefinition } from "../campaign/pack-campaigns.js";
import { SAGA_VOLUMES, storyFor, type SagaVolume } from "../campaign/story.js";
import { lostAtNodeIdOf } from "./campaign-run-model.js";
import type { PipState } from "../ui/campaign-chrome.js";
import { t } from "../i18n/translate.js";

export type SagaVolumeStatus = "live" | "done" | "fresh" | "sealed";

export interface SagaVolumeRow {
  readonly volume: SagaVolume;
  readonly status: SagaVolumeStatus;
  readonly hasDefinition: boolean;
  readonly unlocked: boolean;
  /** Its Free picks switch is off (issue #1833): only the switch opens it, a finished volume's new runs included. */
  readonly closed: boolean;
  /** The run to continue/reread — the most recently updated active run for "live", most recent won run for "done". Null otherwise. */
  readonly runId: string | null;
  readonly wonStandard: boolean;
  readonly wonExpert: boolean;
  /**
   * Won on Standard, but only by adjusted runs (issue #869): the volume is complete, yet it doesn't open the next one.
   */
  readonly wonStandardAdjustedOnly: boolean;
  /**
   * Every won run of this volume, Standard or Expert, was adjusted: the shelf's ADJUSTED stamp and chip. Wider than
   * `wonStandardAdjustedOnly`, which only says why the next volume is sealed.
   */
  readonly wonAdjustedOnly: boolean;
  /** `wonStandardAdjustedOnly`, and the next volume is sealed for that reason (it has `previousWonAdjustedOnly`). */
  readonly adjustedWinKeepsNextSealed: boolean;
  /**
   * For a sealed volume: the volume before it is complete on Standard only by an adjusted run, which is why this one is
   * still sealed. False otherwise.
   */
  readonly previousWonAdjustedOnly: boolean;
  readonly canResume: boolean;
  readonly incompatibleReason: string | null;
  /** 1-based, from the run's own position — only set for "live". */
  readonly issueNumber: number | null;
  readonly totalIssues: number;
  readonly pips: readonly PipState[];
  readonly rosterNames: readonly string[];
  /**
   * Set only for the honest case: the unlock rule would open this volume (the previous one is won on Standard) but
   * this build has no `CampaignDefinition` for it yet. The tile's own generic "Sealed" chip covers every other
   * sealed volume — a still-locked one says so through `unlocked`, not through a stored reason string.
   */
  readonly lockReason: string | null;
  /**
   * The most recent lost run of an open volume that has no live or won run (a lost campaign, MC45 p. 20): the shelf says
   * so and opens it, while the volume stays "fresh" for a new roster. Null otherwise.
   */
  readonly lost: { readonly runId: string; readonly issueNumber: number } | null;
  /**
   * For a pack campaign's run on the shelf: a sentence when the installed pack is not the version the run carries (or is
   * gone), so the player knows the run plays its own copy. Null for a base volume and when the versions agree.
   */
  readonly packNote: string | null;
}

export interface SagaModelOptions {
  /**
   * This device's game saves, so an online copy of a run counts on the shelf only if the device played in that run
   * (`countsForRun`). Absent: no copy counts, and no copy is ever the shelf's active run.
   */
  readonly saves?: readonly PlayedInRunSave[];
  readonly definitionOf?: (campaignId: string) => CampaignDefinition | undefined;
  /** A hero identity's current display name — injected so this stays Vitest-pure, no `@mc/content` pool import. */
  readonly identityNameOf?: (id: CardId) => string;
  /** Why a box's wave is still locked (`Unlocks.campaignLock`), or null. Default: nothing is wave-locked. */
  readonly waveLockOf?: (campaignId: string) => string | null;
  /** Opened by hand in Settings ▸ Unlocks (one campaign, everything, or `?unlock=all`): opens out of order. */
  readonly openedByHandOf?: (campaignId: string) => boolean;
  /** Closed by its own switch, under Free picks (`SagaVolumeRow.closed`). */
  readonly closedOf?: (campaignId: string) => boolean;
  /**
   * The Custom campaigns section (docs/custom-content-packs.md §11.10): pack campaigns after the base volumes, each with
   * the definition to play by. They ignore the unlock rule and every wave lock: nothing in the base game's order gates a pack.
   */
  readonly customVolumes?: readonly CustomSagaVolume[];
}

/** A pack campaign on the shelf: its volume (`SagaVolume.custom` set) and the definition a new run plays by. */
export interface CustomSagaVolume {
  readonly volume: SagaVolume;
  /** Absent for a box set the player has only part of (`SagaVolume.custom.partial`): there is nothing to play yet. */
  readonly definition?: CampaignDefinition;
  /** The version of the pack installed now; absent when the pack is gone (only a stored run still knows it). */
  readonly installedVersion?: string;
}

/** A stand-in for a stored copy, for `countsForRun` (it reads the run structurally). */
const copyRunOf = (id: string): { readonly id: string } =>
  ({ id, online: { role: "copy" } }) as { readonly id: string };

const defaultIdentityNameOf = (id: CardId): string => id as string;

function totalIssuesOf(definition: CampaignDefinition | undefined): number {
  if (definition && definition.graph.kind === "linear") return definition.graph.nodes.length;
  return 5;
}

/** One row per `SAGA_VOLUMES` entry, in volume order. */
export function campaignSagaRows(
  summaries: readonly CampaignSummary[],
  options: SagaModelOptions = {},
): readonly SagaVolumeRow[] {
  const baseDefinitionOf = options.definitionOf ?? campaignDefinitionOf;
  const customVolumes = options.customVolumes ?? [];
  const customDefinitions = new Map(
    customVolumes.flatMap((custom) =>
      custom.definition ? [[custom.volume.campaignId, custom.definition] as const] : [],
    ),
  );
  const definitionOf = (campaignId: string): CampaignDefinition | undefined =>
    baseDefinitionOf(campaignId) ?? customDefinitions.get(campaignId);
  const identityNameOf = options.identityNameOf ?? defaultIdentityNameOf;
  const waveLockOf = options.waveLockOf ?? (() => null);
  const openedByHandOf = options.openedByHandOf ?? (() => false);
  const closedOf = options.closedOf ?? (() => false);
  // A pack campaign's run plays by the definition it kept (`CampaignRecord.pack`), not the installed pack's.
  // A copy is read-only, so it never is a volume's active run; a won one opens the next volume only if this device played it.
  const savedGames = options.saves ?? [];
  const copyIds = new Set(summaries.filter((s) => s.online?.role === "copy").map((s) => s.id));
  const rows = campaignListRows(summaries, (campaignId, summary) =>
    summary?.pack ? packRunDefinition(summary) : definitionOf(campaignId),
  );

  const rowsByCampaign = new Map<string, CampaignListRow[]>();
  for (const row of rows) {
    const list = rowsByCampaign.get(row.campaignId) ?? [];
    list.push(row);
    rowsByCampaign.set(row.campaignId, list);
  }

  let previousWonStandard = true;
  let previousWonAdjustedOnly = false;
  const out: SagaVolumeRow[] = [];
  for (const volume of [...SAGA_VOLUMES, ...customVolumes.map((custom) => custom.volume)]) {
    const custom = volume.custom !== undefined;
    const ownRows = [...(rowsByCampaign.get(volume.campaignId) ?? [])].sort((a, b) => b.updatedAt - a.updatedAt);
    const activeRow = ownRows.find((r) => r.status === "active" && !copyIds.has(r.id)) ?? null;
    const wonRows = ownRows.filter(
      (r) => r.status === "won" && (!copyIds.has(r.id) || countsForRun(copyRunOf(r.id), savedGames)),
    );
    const wonStandard = wonRows.some((r) => r.modes.campaign?.expertCampaign !== true);
    // An adjusted run opens nothing (issue #869), as `progressOf` leaves it out of the waves: the volume opens the next
    // once it is won on Standard and some win of it (Standard or Expert) was played by the rules.
    const wonStandardByRules = wonStandard && wonRows.some((r) => !r.adjusted);
    const wonExpert = wonRows.some((r) => r.modes.campaign?.expertCampaign === true);
    const byHand = !custom && openedByHandOf(volume.campaignId);
    const waveLock = byHand || custom ? null : waveLockOf(volume.campaignId);
    const closed = !custom && closedOf(volume.campaignId);
    const unlocked = custom || byHand || (previousWonStandard && waveLock === null);

    const summary = summaries.find((s) => s.id === (activeRow?.id ?? wonRows[0]?.id ?? "")) ?? null;
    const definition = summary?.pack ? packRunDefinition(summary) : definitionOf(volume.campaignId);
    const hasDefinition = definition !== undefined;

    let status: SagaVolumeStatus;
    let lockReason: string | null = null;
    let featuredRow: CampaignListRow | null = null;
    if (activeRow) {
      status = "live";
      featuredRow = activeRow;
      if (closed) lockReason = waveLock;
    } else if (wonRows.length > 0) {
      status = "done";
      featuredRow = wonRows[0]!;
      if (closed) lockReason = waveLock;
    } else if (unlocked && hasDefinition) {
      status = "fresh";
    } else {
      status = "sealed";
      if (volume.custom?.partial) lockReason = t("saga.lock.partialBox", volume.custom.partial);
      else if (unlocked && !hasDefinition) lockReason = t("saga.lock.notBuilt");
      else if (waveLock !== null) lockReason = waveLock;
    }

    const total = totalIssuesOf(definition);
    let issueNumber: number | null = null;
    let pips: readonly PipState[] = Array.from({ length: total }, () => "empty");
    if (status === "done") pips = Array.from({ length: total }, () => "done");
    else if (status === "live" && summary && definition?.graph.kind === "linear") {
      const nodes = definition.graph.nodes;
      const index = nodes.findIndex((n) => n.id === summary.position.nextNodeId);
      issueNumber = index >= 0 ? index + 1 : null;
      pips = nodes.map((n) => {
        if (n.id === summary.position.nextNodeId) return "current";
        if (summary.position.resolved[n.id] === "completed") return "done";
        return "empty";
      });
    }

    const story = storyFor(volume.campaignId);
    const rosterNames = summary
      ? // A custom hero's name comes from this run's own pack copy (#978), whatever version is installed or open.
        summary.seats.map((seat) => seat.identityName ?? identityNameOf(seat.identityCardId as CardId))
      : (story?.castIdentityIds.map((id) => identityNameOf(id as CardId)) ?? []);

    let lost: SagaVolumeRow["lost"] = null;
    if (status === "fresh") {
      const lostRow = ownRows.find((r) => r.status === "lost");
      const lostSummary = lostRow ? summaries.find((s) => s.id === lostRow.id) : undefined;
      if (lostRow && lostSummary && definition) {
        const nodeIds = definition.graph.nodes.map((n) => n.id);
        const nodeId = lostAtNodeIdOf(lostSummary, nodeIds);
        if (nodeId) lost = { runId: lostRow.id, issueNumber: nodeIds.indexOf(nodeId) + 1 };
      }
    }

    const custom0 = customVolumes.find((entry) => entry.volume.campaignId === volume.campaignId);
    const runPack = summary?.pack;
    const packNote =
      custom && runPack
        ? custom0?.installedVersion === undefined
          ? t("saga.packNote.missing")
          : custom0.installedVersion !== runPack.version
            ? t("saga.packNote.version", { kept: runPack.version, installed: custom0.installedVersion })
            : null
        : null;

    out.push({
      volume,
      status,
      hasDefinition,
      unlocked,
      closed,
      runId: featuredRow?.id ?? null,
      wonStandard,
      wonExpert,
      wonStandardAdjustedOnly: wonStandard && !wonStandardByRules,
      wonAdjustedOnly: wonRows.length > 0 && wonRows.every((r) => r.adjusted),
      adjustedWinKeepsNextSealed: false,
      previousWonAdjustedOnly: status === "sealed" && !unlocked && previousWonAdjustedOnly,
      canResume: activeRow?.canResume ?? false,
      incompatibleReason: activeRow?.incompatibleReason ?? null,
      issueNumber,
      totalIssues: total,
      pips,
      rosterNames,
      lockReason,
      lost,
      packNote,
    });

    if (!custom) {
      previousWonStandard = wonStandardByRules;
      previousWonAdjustedOnly = wonStandard && !wonStandardByRules;
    }
  }
  // Only now is the next volume known: the Complete card says "doesn't open Vol. N+1" only when that is what happened.
  return out.map((row, index) =>
    out[index + 1]?.previousWonAdjustedOnly === true && !row.volume.custom
      ? { ...row, adjustedWinKeepsNextSealed: true }
      : row,
  );
}

/** The volume shown featured by default: the live one, else the first fresh one, else Vol. 1. */
export function defaultFeaturedVolume(rows: readonly SagaVolumeRow[]): number {
  return (
    rows.find((r) => r.status === "live")?.volume.number ??
    rows.find((r) => r.status === "fresh")?.volume.number ??
    rows[0]?.volume.number ??
    1
  );
}

/** How many volumes are open (playable right now) — half of the "N OF TOTAL COMPLETE · N OPEN" header label. */
export function openVolumeCount(rows: readonly SagaVolumeRow[]): number {
  return rows.filter((r) => r.status !== "sealed").length;
}

/** How many volumes are won — the other half of the header label. */
export function doneVolumeCount(rows: readonly SagaVolumeRow[]): number {
  return rows.filter((r) => r.status === "done").length;
}

/** Has any run of `campaignId` been won on Standard — the Cover screen's "Expert Campaign" unlock (MC10 p. 17). */
export function wonStandardOf(campaignId: string, summaries: readonly CampaignSummary[]): boolean {
  return summaries.some(
    (s) => s.campaignId === campaignId && s.status === "won" && s.modes.campaign?.expertCampaign !== true,
  );
}
