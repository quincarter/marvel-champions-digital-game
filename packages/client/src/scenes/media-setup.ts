/**
 * The installed app's first launch (#1486): language, the one-time "why it downloads" note, what to download, and the splash
 * while the cards come in. The screen is a routed Lit page, `mc-media-setup-route` (`views/media-setup/`), so Phaser's loop
 * sleeps under it and a controller drives it through the page focus service; this scene draws nothing and only marks "this
 * screen is up" for the scene-keyed machinery (`goToScreen`, the overlays, the platform Back).
 *
 * Lazy (`scenes/scene-table.ts`) and importing the page, so the web build never loads either: the web has no media bridge
 * and never routes here.
 */
import Phaser from "phaser";
import "../views/media-setup/mc-media-setup-route/mc-media-setup-route.js";
import { SCENES } from "./keys.js";
import { SceneVisitSlot } from "./scene-visit.js";

/** The visit in progress: the scene the page leaves through. */
export const mediaSetupVisits = new SceneVisitSlot<object>();

export class MediaSetupScene extends Phaser.Scene {
  constructor() {
    super(SCENES.mediaSetup);
  }

  create(data?: object): void {
    mediaSetupVisits.open(this, data ?? {});
  }
}
