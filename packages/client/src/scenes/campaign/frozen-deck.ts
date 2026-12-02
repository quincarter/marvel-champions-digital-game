/**
 * The frozen-deck screen (design tile 20, "Deck edit — Expert"): what `scenes/campaign/deck-edit.ts` shows in
 * place of the ordinary deck builder once MC16 p. 5's Expert Campaign freeze has locked a seat's deck. A read-only
 * summary of what's locked, what's still open (campaign cards), and when The Market next opens.
 *
 * **The screen is a routed Lit page**, `mc-frozen-deck-route` (`views/frozen-deck/mc-frozen-deck-route`), drawing
 * `mc-frozen-deck-page` from the screen module (`frozen-deck/screen.ts`: the load, the presses, the focus rules and the
 * navigation, including the hand-over back to Deck edit). This scene draws nothing and runs no update: it exists so the
 * scene-keyed machinery that knows "the Frozen deck is up" keeps working unchanged (`goToScreen`'s fade and
 * `scene.start`, the overlays' `from`, the platform Back, the e2e scene list).
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { CampaignFrozenDeckData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run, seat and return it shows. */
export const campaignFrozenDeckVisits = new SceneVisitSlot<CampaignFrozenDeckData>();

export class CampaignFrozenDeckScene extends Phaser.Scene {
  constructor() {
    super(SCENES.campaignFrozenDeck);
  }

  create(data: CampaignFrozenDeckData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    campaignFrozenDeckVisits.open(this, data);
  }
}
