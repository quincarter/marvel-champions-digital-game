/**
 * How to play's screen state as a store: whether a lesson's game is being set up, and the rows the last draw showed (what a
 * press on a row opens), with one revision signal so the routed page draws again when any of it changed (`RevisionStore`).
 */
import type { HowToPlayModules } from "../../view/how-to-play-model.js";
import { RevisionStore } from "./revision-store.js";

export class HowToPlayState {
  /** A lesson's game is being set up: every other press waits, and Continue learning says "suiting up". */
  starting = false;
  /** The lessons, aspects, reference and box pages the last draw showed; null before the first. */
  modules: HowToPlayModules | null = null;
}

export class HowToPlayStore extends RevisionStore<HowToPlayState> {
  constructor(st: HowToPlayState = new HowToPlayState()) {
    super(st);
  }
}
