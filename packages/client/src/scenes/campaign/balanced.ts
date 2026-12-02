/**
 * The Balanced prompt (issue #609): shown when a Galaxy's Most Wanted campaign is started, before the Roster. Play as
 * normal (the default) or Rebalance the campaign, with the changes listed and optional toggles that put some
 * challenge back.
 *
 * **The screen is a routed Lit page**, `mc-balanced-route` (`views/balanced/mc-balanced-route`), drawing
 * `mc-balanced-page` from the screen module (`balanced/screen.ts`: the choice, the presses, the focus rules and the
 * navigation). This scene draws nothing and runs no update: it exists so the scene-keyed machinery that knows "the
 * Balanced prompt is up" keeps working unchanged.
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { CampaignBalancedData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the campaign it asks about. */
export const campaignBalancedVisits = new SceneVisitSlot<CampaignBalancedData>();

export class CampaignBalancedScene extends Phaser.Scene {
  constructor() {
    super(SCENES.campaignBalanced);
  }

  create(data: CampaignBalancedData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    campaignBalancedVisits.open(this, data);
  }
}
