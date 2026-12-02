/**
 * C02 — Sign the roster: the seats a fresh campaign run is signed with. Pre-filled with the box's own cast
 * (`story.castIdentityIds`' precons); any seat can be reassigned to any legal deck through this screen's own picker
 * (there is no separate tile for it — design tiles show only the filled state).
 *
 * `view/campaign-roster-model.ts` owns every rule this screen enforces (1-4 seats, unique identities, deck
 * legality); the screen only turns a tap into a seat edit or the sign action.
 *
 * **The screen is a routed Lit page**, `mc-roster-route` (`views/roster/mc-roster-route`), drawing `mc-roster-page` from the
 * screen module (`roster/screen.ts`: the picker and its search worker, Inspect, the name conflict sheet, signing, the focus
 * rules and the navigation). This scene draws nothing and runs no update: it exists so the scene-keyed machinery that knows
 * "the Roster is up" keeps working unchanged (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the platform
 * Back, the e2e scene list).
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { CampaignRosterData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the campaign it signs a run for. */
export const campaignRosterVisits = new SceneVisitSlot<CampaignRosterData>();

export class CampaignRosterScene extends Phaser.Scene {
  constructor() {
    super(SCENES.campaignRoster);
  }

  create(data: CampaignRosterData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    campaignRosterVisits.open(this, data);
  }
}
