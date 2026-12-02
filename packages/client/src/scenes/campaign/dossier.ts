/**
 * C10/C10b/C10c — Dossier: the printed campaign log sheet, tabbed OVERVIEW / LOG / HEROES / ISSUES under the top bar
 * (Campaign - Desktop #12/#13/#14). Every number, note and citation comes from `view/campaign-dossier-model.ts` over the real
 * `CampaignRecord` and `CampaignDefinition`; Issues reuses `campaignRunModel`'s rows.
 *
 * **The screen is a routed Lit page**, `mc-dossier-route` (`views/dossier/mc-dossier-route`), drawing `mc-dossier-page` from the
 * screen module (`dossier/screen.ts`: the load of the record, the model, the presses, the focus rules and the navigation). This
 * scene draws nothing and runs no update: it exists so the scene-keyed machinery that knows "the Dossier is up" keeps working
 * unchanged (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the platform Back, the e2e scene list). It only reads
 * the campaign record: looking at the Dossier writes nothing.
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { CampaignDossierData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run (and tab and seat) it shows. */
export const campaignDossierVisits = new SceneVisitSlot<CampaignDossierData>();

export class CampaignDossierScene extends Phaser.Scene {
  constructor() {
    super(SCENES.campaignDossier);
  }

  create(data: CampaignDossierData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    campaignDossierVisits.open(this, data);
  }
}
