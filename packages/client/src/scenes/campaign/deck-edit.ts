/**
 * Between-issue deck editing (MC10 p. 3; docs/campaign-mode-design.md §8): a seat's identity is locked for the
 * whole campaign, but the player may change aspects and the rest of the deck's contents. It reuses the in-app deck
 * builder rather than a second card grid, and shows the campaign status page (a wait, or an error with Back) while it works.
 *
 * **The screen is a routed Lit page**, `mc-deck-edit-route` (`views/campaign-status/mc-deck-edit-route`), drawing
 * `mc-campaign-status-page` from the screen module (`deck-edit/screen.ts`: the read, the write transaction, the hand-over to
 * the builder or to the frozen-deck summary, and Back). This scene draws nothing and runs no update: it exists so the
 * scene-keyed machinery that knows "Deck edit is up" keeps working unchanged (`goToScreen`'s fade and `scene.start`, the
 * overlays' `from`, the platform Back, the e2e scene list).
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { CampaignDeckEditData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run and seat it edits. */
export const campaignDeckEditVisits = new SceneVisitSlot<CampaignDeckEditData>();

export class CampaignDeckEditScene extends Phaser.Scene {
  constructor() {
    super(SCENES.campaignDeckEdit);
  }

  create(data: CampaignDeckEditData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    campaignDeckEditVisits.open(this, data);
  }
}
