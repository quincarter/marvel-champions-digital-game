/**
 * The Dossier's own state: what a visit loads once (the models over the run's record, built here and never again while the
 * screen is up) and what the player has chosen (the tab, the seat). A display screen: it only reads the campaign record.
 */
import type { CampaignDefinition } from "@mc/engine";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import type { DossierHero, DossierLog, DossierOverview } from "../../../view/campaign-dossier-model.js";
import type { DossierFresh } from "../../../view/campaign-dossier-fresh.js";
import type { RunIssueRow } from "../../../view/campaign-run-model.js";
import type { CampaignDossierData, DossierTab } from "../routes.js";

export interface LoadedDossier {
  readonly campaignName: string;
  readonly box: string;
  readonly campaignId: string;
  readonly issueNumber: number;
  readonly totalIssues: number;
  /** The last node marked `completed`, by its 1-based issue number; null on a run with nothing finished yet. */
  readonly lastCompletedNumber: number | null;
  /** "Campaign lost at issue #5" on a lost run, else null. */
  readonly lostLine: string | null;
  /** A won, lost or abandoned run has no deck left to edit. */
  readonly finishedRun: boolean;
  /** The run can be hosted now (active and readable by this build: the run picker's `canHost`): Continue online is offered only then. */
  readonly canHost: boolean;
  readonly overview: DossierOverview;
  readonly log: DossierLog;
  readonly issues: readonly RunIssueRow[];
  readonly seatNumbers: readonly number[];
  readonly record: CampaignRecord;
  /** A stored online copy (read-only): who hosted it and the seat this device held; null for a run. */
  readonly copy: { readonly hostName: string | null; readonly seatNumber: number | null } | null;
  readonly definition: CampaignDefinition;
  /** What the last won issue changed; null for a run with no win. */
  readonly fresh: DossierFresh | null;
  /** The tabs that had not shown those changes when this visit began: their marks stay up for the whole visit. */
  readonly unseen: ReadonlySet<DossierTab>;
  /** Each seat's Heroes sheet, built the first time the seat is looked at and kept for the visit. */
  readonly heroes: Map<number, DossierHero | null>;
}

export interface DossierState {
  data: CampaignDossierData;
  loaded: LoadedDossier | null;
  tab: DossierTab;
  seatNumber: number;
  /** "Loading…" or why there is nothing to show; the scene sets it. */
  status: "loading" | "notFound" | "error" | "refused";
  /** Why Continue online did nothing (a pack the copy needs is not installed); null for none. */
  notice: string | null;
}

export const TABS: readonly DossierTab[] = ["overview", "log", "heroes", "issues"];

/**
 * The tabs of this visit: a read of the room's copy, or of a stored online copy, has no Issues tab (an issue's own screen
 * reads the run's storage and offers to play it).
 */
export const tabsOf = (state: Pick<DossierState, "data">): readonly DossierTab[] =>
  state.data.fromRoom || state.data.copy ? TABS.filter((tab) => tab !== "issues") : TABS;

/** Below this width the Heroes tab is one scrolling column (seat switcher, then the hero panel). */
export const STACKED_HEROES_BELOW = 1000;

export function newDossierState(data: CampaignDossierData): DossierState {
  return {
    data,
    loaded: null,
    tab: data.tab ?? "overview",
    seatNumber: data.seatNumber ?? 1,
    status: "loading",
    notice: null,
  };
}
