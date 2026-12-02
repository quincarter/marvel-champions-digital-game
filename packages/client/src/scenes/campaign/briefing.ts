/**
 * C08 - Briefing: composes the next issue's between-games setup (answering any question it asks), shows what happened
 * automatically and what the player still has to decide, shows the two decks, and starts the game.
 *
 * **The screen is a routed Lit page**, `mc-briefing-route` (`views/briefing/mc-briefing-route`), drawing
 * `mc-briefing-page` from the screen module (`briefing/screen.ts`: Inspect, the model, compose / answer / open / edit decks
 * and navigation). This scene draws nothing and runs no update: it exists so the scene-keyed machinery that knows "the
 * Briefing is up" keeps working unchanged (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the e2e scene list).
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { CampaignBriefingData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run it briefs. */
export const campaignBriefingVisits = new SceneVisitSlot<CampaignBriefingData>();

export class CampaignBriefingScene extends Phaser.Scene {
  constructor() {
    super(SCENES.campaignBriefing);
  }

  create(data: CampaignBriefingData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    campaignBriefingVisits.open(this, data);
  }
}
