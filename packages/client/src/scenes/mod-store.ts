/**
 * Title > Mod Store (docs/custom-content-packs.md §11.6): browse the catalog of community packs, open one, install,
 * update or remove it.
 *
 * Two views in one page. **Browse** is six tabs (All, Heroes, Scenarios, Extras, Installed, Credits) over a grid of pack
 * tiles, with a search box, a sort and tag chips over it (issue #734) and an offline strip when the catalog is the saved
 * copy; each tile leads with the pack's featured card (thumbnail, picture, or the pack's initial). Credits lists the
 * creators instead, and picking one shows their packs. **Pack** is one pack's page: the cover and featured card(s), the
 * title, scrolling text, a gallery of the pack's cards (from the preview before an install, from the installed pack
 * after), a status line (progress bar or error) and the buttons its state offers. The first time the store opens, a
 * heads-up about mods shows over it (and from About mods).
 *
 * **The screen is a routed Lit page**, `mc-mod-store-route` (`views/mod-store/mc-mod-store-route`), drawing
 * `mc-mod-store-page` (`views/mod-store/`, made of the section elements in `components/mod-store/`) over the screen's store
 * (`shared/stores/mod-store.store.ts`) and its flow (`mod-store/flow.ts`). The state and what it does is
 * `mod-store/store-controller.ts`; the words are `view/mod-store-page-model.ts`'s and `view/mod-store-detail-model.ts`'s;
 * whether a pack can be installed is `packs/pack-state.ts`'s. This scene draws nothing, holds no state beyond the visit and
 * runs no update: it exists so the scene-keyed machinery that knows "the Mod Store is up" keeps working unchanged
 * (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the platform Back, the e2e scene list). Phaser's loop sleeps
 * while it is the only screen (`router/loop-rest.ts`).
 *
 * Pad and keyboard: Back, About, the tabs (LB / RB step them), the search box, sort and chips, then every tile; on a pack
 * page, Back, About, its buttons and then the gallery's cards.
 */
import Phaser from "phaser";
import { SCENES } from "./keys.js";
import { SceneVisitSlot } from "./scene-visit.js";

export interface ModStoreSceneData {
  /** Dev only (`?screen=mod-store&catalog=`): a catalog address other than the store's own. */
  readonly catalogUrl?: string;
  /** Opens straight onto this pack's page (dev jumps). */
  readonly packId?: string;
  /** The scene Back returns to from the list (a screen that sent the player here, such as the room lobby); the Title otherwise. */
  readonly returnTo?: string;
}

/** The visit in progress: the scene the page leaves through, and what it was started with. */
export const modStoreVisits = new SceneVisitSlot<ModStoreSceneData>();

export class ModStoreScene extends Phaser.Scene {
  constructor() {
    super(SCENES.modStore);
  }

  create(data: ModStoreSceneData = {}): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    modStoreVisits.open(this, data);
  }
}
