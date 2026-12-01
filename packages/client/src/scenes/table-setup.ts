/**
 * Set up the table (step 4 of 4): difficulty, the modular sets, seating and first player, the encounter deck being built,
 * the game you will get, the seed, and the one red action, "Deal it out", which starts the engine.
 *
 * **The screen is a routed Lit page**, `mc-table-setup-route` (`views/table-setup/mc-table-setup-route`), drawing
 * `mc-table-setup-page` over the screen's store (`shared/stores/table-setup.store.ts`) and its flow
 * (`table-setup/flow.ts`). This scene draws nothing, holds no state beyond the visit and runs no update: it exists so the
 * scene-keyed machinery that knows "Set up the table is up" keeps working unchanged (`goToScreen`'s fade and
 * `scene.start`, the overlays' `from`, the platform Back, the e2e scene list). Phaser's loop sleeps while it is the only
 * screen (`router/loop-rest.ts`). The setup deal animation that follows is its own scene (`setup-deal.ts`) and stays Phaser.
 */
import Phaser from "phaser";
import { appSession } from "../session.js";
import type { SetupDraft } from "../view/setup-draft.js";
import { SCENES } from "./keys.js";
import { reportRoomSetup } from "./room-setup-report.js";
import { SceneVisitSlot } from "./scene-visit.js";

export interface TableSetupData {
  readonly draft: SetupDraft;
}

/** The visit in progress: the scene the page launches overlays from and leaves through, and what it was started with. */
export const tableSetupVisits = new SceneVisitSlot<TableSetupData>();

export class TableSetupScene extends Phaser.Scene {
  constructor() {
    super(SCENES.setup);
  }

  create(data: TableSetupData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    tableSetupVisits.open(this, data);
    reportRoomSetup("table", data.draft.scenarioId as string);
    appSession().music?.playTitle();
  }
}
