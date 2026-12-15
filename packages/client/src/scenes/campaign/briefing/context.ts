/**
 * What the Briefing scene and the models that feed its page share: the scene state, and the stops the pad treats as the screen one
 * forward button. The page itself is one element (`views/briefing/mc-briefing-page`); the scene is the thin owner of the panel, the
 * focus route, hover, compose, answer, open and navigation, and builds the page model from this state (`page-model.ts`).
 */
import type { CampaignChoiceAnswer, CampaignDefinition, CampaignPendingChoice } from "@mc/engine";
import type { IssueStory } from "../../../campaign/story.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import type { CampaignBriefingData } from "../routes.js";

/** The stops Start (and A with nothing focused) takes, best first: a confirm, or the issue Open button. */
export const FORWARD_STOPS: readonly string[] = ["rb-confirm", "role-confirm", "call-confirm", "open"];

export interface BriefingState {
  data: CampaignBriefingData;
  record: CampaignRecord | null;
  story: IssueStory | null;
  definition: CampaignDefinition | null;
  nodeIds: readonly string[];
  issueNumber: number;
  /**
   * The issue the run was on when this screen opened: null for a `choice` graph (Fear No Evil) still to pick one. The
   * pick settles the issue mid-Briefing, after the opener would have played, so its comic plays then.
   */
  nodeAtLoad: string | null;
  /** True when this issue game is already on the table: the CTA continues it instead of opening a new one. */
  inProgress: boolean;
  /** The current unanswered question; nothing half-answered is ever shown as settled. */
  pending: CampaignPendingChoice | null;
  /** The answers accumulated across re-entries of `compose`. */
  answers: CampaignChoiceAnswer[];
  composing: boolean;
  /** The run could not be loaded (storage, the definition): the page says so with Try again and Back, never a blank page. */
  loadError: string | null;
  /** The last compose was rejected (storage or engine): the page says so and offers Try again. */
  composeFailed: boolean;
  /** A deck edit is discarding the composed attempt: Open, the modes and a second edit wait for it. */
  editing: boolean;
  starting: boolean;
  /** The easier-start / mode toggle is being saved: Open waits, so the issue never opens on the pre-toggle record. */
  toggling: boolean;
  /** "Let people watch this game" (#876): starts from the Always allow setting; sent on the config at Open issue. */
  watchable: boolean;
  startError: string | null;
  /** The "which deck?" chooser EDIT DECKS opens when several seats could be meant and none is the problem. */
  seatPicker: boolean;
  /** The seats whose deck setup would refuse, computed once per composed attempt. */
  deckProblemsFor: {
    readonly key: unknown;
    /** `packSettingsEpoch()` it was worked out under: a pack setting written since asks again (issue #1443 §1). */
    readonly epoch: number;
    /** The campaign seats this device held when it was worked out (`campaignSeatsHeldHere`). */
    readonly held: string;
    readonly problems: ReadonlyMap<number, string>;
  } | null;
}

/**
 * The shared store or the saved run is being changed (a game is being created, the composed attempt discarded, a mode saved): the
 * controller's B and the page take no input until it is done, so the screen is never left while a late result is on its way.
 */
export const briefingBusy = (state: Pick<BriefingState, "starting" | "editing" | "toggling">): boolean =>
  state.starting || state.editing || state.toggling;

/** A fresh state for a visit to the screen. */
export function newBriefingState(data: CampaignBriefingData, watchable: boolean): BriefingState {
  return {
    data,
    record: null,
    story: null,
    definition: null,
    nodeIds: [],
    issueNumber: 1,
    nodeAtLoad: null,
    inProgress: false,
    pending: null,
    answers: data.answers ? [...data.answers] : [],
    composing: false,
    loadError: null,
    composeFailed: false,
    editing: false,
    starting: false,
    toggling: false,
    watchable,
    startError: null,
    seatPicker: false,
    deckProblemsFor: null,
  };
}
