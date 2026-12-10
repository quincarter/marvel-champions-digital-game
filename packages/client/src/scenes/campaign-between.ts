/**
 * The guest's Between scenarios page of an online campaign (docs/online-campaigns.md section 5.4): while the host runs the
 * Aftermath, the deck edits and the Briefing, a guest answers its own seat's questions, marks the group's proposals Fine or Wait
 * and changes its own hero's rewards and deck, over the room. The host stays the only writer: every press here is a request the
 * host judges (`platform/room.ts`: `sendCampaignAnswer`, `sendCampaignEdit`, `sendCampaignMark`).
 *
 * **The screen is a routed Lit page**, `mc-campaign-between-route` (`views/campaign-between/mc-campaign-between-route`), drawing
 * `mc-campaign-between-page` from the screen module (`campaign-between/screen.ts`: the room's state as it arrives, the picks, the
 * requests and the navigation). This scene draws nothing and runs no update: it exists so the scene-keyed machinery that knows
 * "the page is up" keeps working unchanged (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the platform Back, the
 * e2e scene list).
 */
import Phaser from "phaser";
import type { RoomState } from "../live/room-state.js";
import { SCENES } from "./keys.js";
import { SceneVisitSlot } from "./scene-visit.js";

/** What opens the page: nothing in a live room; a dev preview brings a made-up room (`view/campaign-between-fixture.ts`). */
export interface CampaignBetweenData {
  /** Dev only: a made-up room instead of the live one; nothing is sent. */
  readonly preview?: RoomState;
}

/** The visit in progress: the scene the page leaves through, and what it was started with. */
export const campaignBetweenVisits = new SceneVisitSlot<CampaignBetweenData>();

export class CampaignBetweenScene extends Phaser.Scene {
  constructor() {
    super(SCENES.campaignBetween);
  }

  create(data: CampaignBetweenData | undefined): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    campaignBetweenVisits.open(this, data ?? {});
  }
}
