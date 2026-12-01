/**
 * Scenario select (docs/phase4-screen-gaps.md §3 W2/W2b, D02/P02): a searchable pack-shelf roster of every scenario in the
 * pool (S8), drill-in to one pack as a full grid, a detail panel for whichever scenario is selected (stage boxes, the
 * played record, data only: §4, no blurb), Back to the Title menu, and "Choose heroes ▸" into Take your seats.
 *
 * **The screen is a routed Lit page**, `mc-scenario-select-route` (`views/scenario-select/mc-scenario-select-route`), drawing
 * `mc-scenario-select-page` over the screen's store (`shared/stores/scenario-select.store.ts`) and its flow
 * (`scenario-select/flow.ts`). This scene draws nothing, holds no state beyond the visit and runs no update: it exists so the
 * scene-keyed machinery that knows "Scenario select is up" keeps working unchanged (`goToScreen`'s fade and `scene.start`,
 * the overlays' `from`, the platform Back, the e2e scene list). Phaser's loop sleeps while it is the only screen
 * (`router/loop-rest.ts`).
 */
import Phaser from "phaser";
import type { Deck } from "@mc/content";
import { appSession } from "../session.js";
import type { SetupDraft } from "../view/setup-draft.js";
import { SCENES } from "./keys.js";
import { reportRoomSetup } from "./room-setup-report.js";
import { SceneVisitSlot } from "./scene-visit.js";

export interface ScenarioSelectData {
  readonly draft: SetupDraft;
  /** Decks Take your seats should know before its own list loads (Decks & Collection's "Play this deck"). */
  readonly seedDecks?: readonly Deck[];
}

/** The visit in progress: the scene the page launches overlays from and leaves through, and what it was started with. */
export const scenarioSelectVisits = new SceneVisitSlot<ScenarioSelectData>();

export class ScenarioSelectScene extends Phaser.Scene {
  constructor() {
    super(SCENES.scenarioSelect);
  }

  create(data: ScenarioSelectData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    scenarioSelectVisits.open(this, data);
    reportRoomSetup("scenario");
    appSession().music?.playTitle();
  }
}
