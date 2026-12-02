/**
 * C00b — The Saga: the campaign shelf. One featured volume (art, status, its own CTA) plus an "ALL VOLUMES" grid of tiles
 * (desktop and a sideways tablet) or, stacked under it, tiles or a list (phone and an upright tablet) of all the boxes in
 * release order (`SAGA_VOLUMES`).
 *
 * **The screen is a routed Lit page**, `mc-saga-route` (`views/saga/mc-saga-route`), drawing `mc-saga-page` from the
 * screen module (`saga/screen.ts`: the load, the presses, Start over's archive, the focus rules and the navigation). This
 * scene draws nothing and runs no update: it exists so the scene-keyed machinery that knows "the Saga is up" keeps working
 * unchanged (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the platform Back, the e2e scene list).
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { CampaignSagaData } from "./routes.js";

/** The visit in progress: the scene the page leaves through. */
export const campaignSagaVisits = new SceneVisitSlot<CampaignSagaData>();

export class CampaignSagaScene extends Phaser.Scene {
  constructor() {
    super(SCENES.campaignSaga);
  }

  create(data: CampaignSagaData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    campaignSagaVisits.open(this, data);
  }
}
