/**
 * C11 — Finale: the campaign's own last page (docs/campaign-mode-design.md §10.2). Reached only for a won run
 * (`Aftermath`'s `#onFolded` routes here the moment `record.status === "won"`); this screen only reads the
 * finished record (`view/campaign-finale-model.ts`) and the box's story (`campaign/story.ts`).
 *
 * Handles 1, 3 or 4 heroes gracefully: the design's own comic grid is drawn for MC10's two heroes, but the hero
 * panel column simply stacks however many seats the run actually had, and `finaleHeroLineFor` reuses the story's
 * last written line for a roster longer than the box wrote dialogue for.
 *
 * **The screen is a routed Lit page**, `mc-finale-route` (`views/finale/mc-finale-route`), drawing `mc-finale-page` from the
 * screen module (`finale/screen.ts`: the load, the presses, the focus rules and the navigation). This scene draws nothing
 * and runs no update: it exists so the scene-keyed machinery that knows "the Finale is up" keeps working unchanged
 * (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the platform Back, the e2e scene list).
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { CampaignFinaleData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run it shows. */
export const campaignFinaleVisits = new SceneVisitSlot<CampaignFinaleData>();

export class CampaignFinaleScene extends Phaser.Scene {
  constructor() {
    super(SCENES.campaignFinale);
  }

  create(data: CampaignFinaleData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    campaignFinaleVisits.open(this, data);
  }
}
