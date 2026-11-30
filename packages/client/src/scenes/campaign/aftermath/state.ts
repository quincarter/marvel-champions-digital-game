/**
 * The Aftermath's own state: the run being folded, the finished game's save, the answers composed so far, the open victory-choice
 * group with every seat's local pick, and the collection picker's search and filter. See `flow.ts` for how the fold is driven.
 */
import type { CoreAspect } from "@mc/content";
import type { CampaignChoiceAnswer } from "@mc/engine";
import type { PickerSearch } from "../roster/picker-search.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import type { SavedGame } from "../../../engine/host.js";
import type { AftermathChoiceGroup, AftermathSeat } from "../../../view/campaign-aftermath-model.js";
import type { ResolvedComicBeat } from "../../../view/comic-reader-model.js";
import type { CampaignAftermathData } from "../routes.js";

export type AftermathPhase = "loading" | "group" | "summary" | "error";

export type PickerAspect = CoreAspect | "basic" | "identity" | null;

export interface AftermathState {
  data: CampaignAftermathData;
  record: CampaignRecord | null;
  nodeId: string | null;
  saved: SavedGame | null;
  gameId: string | null;
  answers: CampaignChoiceAnswer[];
  group: AftermathChoiceGroup | null;
  seats: readonly AftermathSeat[];
  phase: AftermathPhase;
  /** A fold is in flight: the bar waits and a second press does nothing. */
  busy: boolean;
  /** Why the fold failed; set with the "error" phase, which offers Retry and a way out. */
  error: string | null;
  /** Set only once the fold reaches "summary" for a page-based box's issue that names `aftermathBeats`; empty keeps the plain summary. */
  comicSteps: readonly ResolvedComicBeat[];
  comicCurrent: number;
  /** MC27 p. 22's node 9 collection picker: its search (the epoch-safe state machine Roster's picker uses) and the aspect chip. Reset with each new group. */
  readonly search: PickerSearch;
  pickerAspect: PickerAspect;
  /**
   * Where the visit goes once the fold is committed (Rewind, the Finale), set when the hand-over is first asked. A refused hand-over
   * leaves this set, so Retry only asks the hand-over again and never folds the committed result a second time.
   */
  exit: { readonly key: string; readonly data?: object } | null;
}

export function newAftermathState(data: CampaignAftermathData, search: PickerSearch): AftermathState {
  return {
    data,
    record: null,
    nodeId: null,
    saved: null,
    gameId: null,
    answers: [],
    group: null,
    seats: [],
    phase: "loading",
    busy: false,
    error: null,
    comicSteps: [],
    comicCurrent: 0,
    search,
    pickerAspect: null,
    exit: null,
  };
}
