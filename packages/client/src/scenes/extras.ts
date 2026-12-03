/**
 * Extras: the comics, rulebooks, artwork, promo cards, hero and villain files and the soundtrack, reached from Title.
 * Eight tabs (Stories, Side Stories, Rulebooks, Heroes, Villains, Artwork, Promo Cards, Music), each a shelf of tiles,
 * and a ninth, Mod settings (#1135), listing the switches and choices the loaded packs declare. A locked tile shows
 * its picture as a gray ghost and says what opens it; an open one reads, views or plays.
 *
 * - **Stories** start the campaign opener with no run behind it (`CampaignOpenerData`'s Extras read), which comes
 *   back here to the same tab.
 * - **Rulebooks** open the reader (`scenes/extras-reader.ts`): the book as plain text, with links to its PDFs.
 * - **Side Stories** open the side-story reader (`scenes/side-story-reader.ts`): the comic beat by beat.
 * - **Heroes, Villains, Artwork, Promo Cards** open the viewer overlay (`scenes/extras-viewer.ts`) over this screen.
 *   A promo card's viewer is where it is picked for use, and it tells this scene to redraw (`PROMO_CHANGED`).
 * - **Music** plays the song through the music controller's jukebox, until Title (or any other screen) asks for its
 *   own music again. With shuffle on (#191) the shuffle carries on from it instead.
 *
 * **The screen is a routed Lit page**, `mc-extras-route` (`views/extras/mc-extras-route`), drawing `mc-extras-page` over
 * the screen's store (`shared/stores/extras.store.ts`) and its flow (`extras/flow.ts`). This scene draws nothing, holds no
 * state beyond the visit and runs no update: it exists so the scene-keyed machinery that knows "Extras is up" keeps working
 * unchanged (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the viewer's `PROMO_CHANGED` on its events, the
 * platform Back, the e2e scene list). Phaser's loop sleeps while it is the only screen (`router/loop-rest.ts`).
 */
import Phaser from "phaser";
import type { ExtrasPageTab } from "../view/extras-model.js";
import { surface } from "../tokens.js";
import { cssOf } from "../ui/theme.js";
import { SCENES } from "./keys.js";
import { SceneVisitSlot } from "./scene-visit.js";

export interface ExtrasSceneData {
  /** The tab to open on: a story read comes back to Stories. Defaults to the tab open last time. */
  readonly tab?: ExtrasPageTab;
}

/** Emitted on this scene by the viewer when a promo card is picked or dropped. */
export const PROMO_CHANGED = "promo-changed";

/** The visit in progress: the scene the page leaves through, and the tab it opens on. */
export const extrasVisits = new SceneVisitSlot<ExtrasSceneData>();

export class ExtrasScene extends Phaser.Scene {
  constructor() {
    super(SCENES.extras);
  }

  create(data?: ExtrasSceneData): void {
    // The ground the viewer's scrim is drawn over while it is up (the canvas shows then, and the page hides under it).
    this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    // Phaser reuses this scene: nothing from the last visit carries over.
    extrasVisits.open(this, data ?? {});
  }
}
