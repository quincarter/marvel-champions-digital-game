/**
 * C07b — Issue detail: one finished node's attempts and everything the winning attempt wrote to the log.
 *
 * Wide (Campaign - Desktop #09): the villain in color with a WON stamp and a recap caption on the left, a paper
 * panel on the right with the ATTEMPTS and WROTE TO THE LOG lists, a prev/next switcher and REREAD at the bottom.
 * Phone composition stacks the same pieces.
 *
 * **The screen is a routed Lit page**, `mc-issue-route` (`views/issue/mc-issue-route`), drawing `mc-issue-page` from the
 * screen module (`issue/screen.ts`: the load, the presses, the focus rules and the navigation). This scene draws nothing
 * and runs no update: it exists so the scene-keyed machinery that knows "the Issue is up" keeps working unchanged
 * (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the platform Back, the e2e scene list).
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { CampaignIssueData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run and issue it shows. */
export const campaignIssueVisits = new SceneVisitSlot<CampaignIssueData>();

export class CampaignIssueScene extends Phaser.Scene {
  constructor() {
    super(SCENES.campaignIssue);
  }

  create(data: CampaignIssueData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    campaignIssueVisits.open(this, data);
  }
}
