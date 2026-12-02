/**
 * The Trophy Room: every achievement (`progression/achievements.ts`, docs/achievements.md) in one scrolling list under
 * a header that shows the player's rank, lifetime points and the way to the next rank. Reached from Title and from
 * Extras; Back returns to Title. "Your stats" at the top bar's right (X on a pad) opens the Stats screen
 * (`scenes/player-stats.ts`).
 *
 * Read-only. Each family is a heading that folds and opens with a tap or A (#479); every one starts folded and the
 * room remembers which the player opened. A Filters bar under the header folds away too (Y on a pad): it sorts the
 * families and the achievements in them by category, completion, points or name, either way, and Expand all / Collapse
 * all (R3) opens or folds every family. A pad or keyboard walks the headings and achievement cards; A on an achievement
 * opens it in a sheet that spells out the whole line, B closes it, then B leaves. LB / RB jump between the headings.
 *
 * **The screen is a routed Lit page**, `mc-trophy-room-route` (`views/trophy-room/mc-trophy-room-route`), drawing
 * `mc-trophy-room-page` over the screen's store (`shared/stores/trophy-room.store.ts`) and its flow
 * (`trophy-room/flow.ts`). This scene draws nothing, holds no state beyond the visit and runs no update: it exists so the
 * scene-keyed machinery that knows "the Trophy Room is up" keeps working unchanged (`goToScreen`'s fade and
 * `scene.start`, the overlays' `from`, the platform Back, the e2e scene list). Phaser's loop sleeps while it is the only
 * screen (`router/loop-rest.ts`).
 */
import Phaser from "phaser";
import { SCENES } from "./keys.js";
import { SceneVisitSlot } from "./scene-visit.js";

/** The Trophy Room is started with no data. */
export type TrophyRoomData = Record<string, never>;

/** The visit in progress: the scene the page leaves through. */
export const trophyRoomVisits = new SceneVisitSlot<TrophyRoomData>();

export class TrophyRoomScene extends Phaser.Scene {
  constructor() {
    super(SCENES.trophyRoom);
  }

  create(): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    trophyRoomVisits.open(this, {});
  }
}
