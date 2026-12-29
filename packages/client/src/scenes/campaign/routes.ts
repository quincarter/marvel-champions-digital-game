/**
 * What each campaign screen is started with — the contract between screens built by different hands. Every screen
 * takes a `runId` (a stored `CampaignRecord.id`) and loads the record itself through `campaignService()`, so no
 * screen hands another a stale copy of the log: the store is the one source of truth, exactly as the game store is
 * for the Board.
 *
 * The flow (C00b → C11):
 *
 *   Title ─▶ Saga ─▶ Cover ─▶ (new run) Roster ─▶ Opener ─▶ Briefing ─▶ [game: setup deal → Board ⇄ Beat overlay]
 *                       │                                                    │
 *                       ├─▶ Run ─▶ Issue detail                         Game over ─▶ Aftermath ─▶ Opener (next issue)
 *                       └─▶ Dossier (overview/log/heroes/issues)                   │        └─▶ Finale (last issue)
 *                                                                                  └─▶ Rewind (a loss) ─▶ Briefing
 *
 * `CampaignDeckEdit` is reachable from Briefing, Rewind and Dossier › Heroes and returns to `returnTo`.
 */
import type { CampaignChoiceAnswer } from "@mc/engine";
import type { GmwBalancedToggleId } from "@mc/cards";
import type { SCENES } from "../keys.js";

/** Where a screen goes back to, as a scene key plus that scene's own start data. */
export interface CampaignReturn {
  readonly key: (typeof SCENES)[keyof typeof SCENES];
  readonly data?: object;
}

/** C00b. Title's Campaign button. No data: the shelf is read from storage. */
export type CampaignSagaData = Record<string, never>;

/** C01. A volume's cover: an existing run (`runId`), or a fresh one to sign for (`campaignId` only). */
export interface CampaignCoverData {
  readonly campaignId: string;
  readonly runId?: string;
}

/** C02. Signing a new run of `campaignId`. `expertCampaign` is the Expert Campaign modifier (MC10 p. 17). */
export interface CampaignRosterData {
  readonly campaignId: string;
  readonly expertCampaign?: boolean;
  /** Galaxy's Most Wanted's Balanced house rule (issue #609), chosen on C01b: absent for Normal. */
  readonly balanced?: { readonly toggles: readonly GmwBalancedToggleId[] };
}

/** C01b. Galaxy's Most Wanted only: Play as normal or Rebalance, then on to the Roster (`CampaignRosterData`). */
export interface CampaignBalancedData {
  readonly campaignId: string;
  readonly expertCampaign?: boolean;
}

/**
 * C03. The opener of the run's next issue (`record.position.nextNodeId`), continuing to Briefing. With `nodeId` it
 * is a reread of a finished issue (C07b's "Reread issue #2"): the same panels, then back to `returnTo`. With no
 * `runId` it is a read from Extras: `campaignId` names the box, `nodeId` the issue, and `returnTo` where to go after.
 */
export interface CampaignOpenerData {
  readonly runId?: string;
  readonly campaignId?: string;
  readonly nodeId?: string;
  readonly returnTo?: CampaignReturn;
  /** Read the box's finale page (`finale.comicBeats`) instead of an issue's opener; `returnTo` is where it ends. */
  readonly finale?: boolean;
  /** Read the installed pack's story, never a run's remembered copy: a one-off game's opener (#1276). */
  readonly installedStory?: boolean;
}

/**
 * Story pages (#1682), one after another, then on to `returnTo`. `seed` is the run's id (which alternative it shows, and
 * what is remembered as read).
 */
export interface CampaignStoryData {
  readonly campaignId: string;
  readonly pageIds: readonly string[];
  readonly seed: string;
  /** The seats' identity cards, first seat first. */
  readonly heroIds: readonly string[];
  /** The identity the log field a page waits on names. */
  readonly holderId?: string;
  readonly returnTo: CampaignReturn;
  /** A dev jump: nothing is remembered as read. */
  readonly preview?: true;
  /** A dev jump: read only this picture, whichever the run would pick. */
  readonly only?: string;
}

/**
 * C08. Composes the next issue (answering its setup choices), shows decks, and starts the game. `answers`
 * carries over a bounce back from the Market screen (`market.ts`'s own doc comment): the questions already
 * answered before a Market-shaped pending choice sent the flow there, so composing resumes rather than restarts.
 */
export interface CampaignBriefingData {
  readonly runId: string;
  readonly answers?: readonly CampaignChoiceAnswer[];
  /** Rewind's "Same hands": open the issue on this seed instead of the composed attempt's fresh one. */
  readonly replaySeed?: number;
  /**
   * The issue whose opener was already read: a deck edit threw the composed issue away and hands its pick back, so
   * composing that issue again goes straight to the Briefing (#451). Another issue still plays its own opener.
   */
  readonly openerReadNodeId?: string;
}

/**
 * The Market — a between-games shopping trip built from a Market-shaped pending choice (`view/campaign-market-
 * model.ts`'s `isMarketPendingChoice`), reached only from Briefing's own composing loop. `answers` is everything
 * already decided before the Market-shaped choice appeared; this screen keeps composing from there and hands the
 * same shape back once it's done (`CampaignBriefingData.answers`).
 */
export interface CampaignMarketData {
  readonly runId: string;
  readonly answers: readonly CampaignChoiceAnswer[];
  /** Carried back to Briefing unchanged (`CampaignBriefingData.replaySeed`). */
  readonly replaySeed?: number;
}

/**
 * C05/C06. Reached from Game over for a finished campaign game: folds the game into the log, asking the victory
 * choices (TECH, Condition, Improved) as it goes. A loss folds and hands straight on to Rewind.
 */
export interface CampaignAftermathData {
  readonly runId: string;
}

/** C09. After a lost issue has been folded (the log is back at the issue's start). */
export interface CampaignRewindData {
  readonly runId: string;
  /** The issue that was lost. */
  readonly nodeId: string;
  /** It was lost just now: the villain tears through the page, once. */
  readonly fresh?: true;
}

/** C07. Every issue of the run. */
export interface CampaignRunData {
  readonly runId: string;
  /** On a campaign's map, the place the player left it from: selected, in view, and with no entrance played again. */
  readonly place?: string;
}

/** C07b. One finished issue: its attempts and what it wrote to the log. */
export interface CampaignIssueData {
  readonly runId: string;
  readonly nodeId: string;
}

export type DossierTab = "overview" | "log" | "heroes" | "issues";

/** C10/C10b/C10c. */
export interface CampaignDossierData {
  readonly runId: string;
  readonly tab?: DossierTab;
  /** Dossier › Heroes: which seat's sheet is open. */
  readonly seatNumber?: number;
  /**
   * A guest's read of the room's campaign log: the record is the copy the room holds (`RoomState.campaignCopy`, whose
   * `runId` this is), read-only. Nothing is read from or written to storage, no edit or issue opens, and Back returns to
   * the room's lobby.
   */
  readonly fromRoom?: true;
  /**
   * A stored online copy (docs/online-campaigns.md 6.4): read from this device's storage and read-only. No edit, hero switch or
   * issue opens; its one action is Continue online, and Back returns to the Saga.
   */
  readonly copy?: true;
  /** Where Back goes instead of the run's cover: the Rewind page it was opened from to edit the decks. */
  readonly returnTo?: CampaignReturn;
}

/** C11. The run is won. */
export interface CampaignFinaleData {
  readonly runId: string;
}

/**
 * The unlock splash (#1524): what winning `campaignId` opened (`view/unlock-splash-model.ts`), played from the Finale's
 * "Show what I unlocked" or by the Saga on its next visit when never seen. Its own two ways out are "Continue to" the
 * next box (its run in progress's Cover, else signing its first run) and Back to the saga.
 */
export interface CampaignUnlocksData {
  /** The box whose win opened what the splash shows. */
  readonly campaignId: string;
  /** The won run was an Expert campaign. */
  readonly expertRun: boolean;
  /** The box's Expert campaign was open before this win: the splash leaves out "Expert campaign unlocked". */
  readonly expertAlreadyOpen: boolean;
}

/** Between issues: one seat's deck, edited under the campaign's deck rules (identity locked, grants pinned). */
export interface CampaignDeckEditData {
  readonly runId: string;
  readonly seatNumber: number;
  /** The identity of a hero switch the seat is taking (`CampaignOp offerHeroSwitch`): the builder starts an empty deck for it. */
  readonly switchTo?: string;
  readonly returnTo: CampaignReturn;
}

/**
 * The frozen-deck summary (design tile 20): what `CampaignDeckEditData` becomes once MC16 p. 5's Expert freeze has
 * locked in (`scenes/campaign/deck-edit.ts` detects this from `frozenNonCampaignCardsOf`, never from `campaignId`,
 * and starts this scene instead of `deckBuilder`). Same shape as `CampaignDeckEditData` plus the seat's own title.
 */
export interface CampaignFrozenDeckData {
  readonly runId: string;
  readonly seatNumber: number;
  readonly returnTo: CampaignReturn;
  readonly title: string;
}

/** C04, launched over the Board: a villain flipped to `stage` in a campaign game. */
export interface CampaignBeatData {
  readonly campaignId: string;
  readonly nodeId: string;
  readonly stage: number;
  readonly round: number;
  /** The villain card's id and English name, worded for the top bar when the splash is drawn (`beatVillainName`). */
  readonly villainCardId?: string;
  readonly villainName: string;
  readonly scenarioId: string;
}
