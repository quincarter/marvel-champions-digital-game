/**
 * The Decks & Collection scene identity (PLAN.md Phase 9 / W9b, docs/phase4-screen-gaps.md section 3, D14). The screen is drawn
 * by a Lit page of the shell (`views/decks/mc-decks-route`, a routed page with no canvas under it) over the screen state
 * (`shared/stores/decks.store.ts`, `scenes/decks/`): every precon plus every saved or imported deck with its legality and
 * playability status, a searchable list, the selected deck's card pool and stats, the tested community decks, import by paste
 * and MarvelCDB link, save, delete, duplicate, export and "Play this deck". Every legality, playability and record fact shown is
 * `@mc/engine`'s own (`view/deck-list-model.ts`, `view/deck-status.ts`, `view/results-history.ts`): nothing decides here whether
 * a deck is legal.
 *
 * This scene draws nothing, holds no state beyond the visit and runs no update: it exists so the scene-keyed machinery that knows
 * "Decks is up" keeps working unchanged (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the platform Back, the e2e
 * scene list). Phaser's loop sleeps while it is the only screen (`router/loop-rest.ts`).
 */
import Phaser from "phaser";
import { appSession } from "../session.js";
import { SCENES } from "./keys.js";
import type { DecksSceneData } from "./decks/decks-state.js";

export type { DecksSceneData } from "./decks/decks-state.js";

/** The visit in progress: the scene the page launches overlays from and leaves through, and what it was started with. */
export interface DecksVisit {
  readonly scene: Phaser.Scene;
  readonly data: DecksSceneData;
}

let visit: DecksVisit | null = null;
const waiting: ((visit: DecksVisit) => void)[] = [];

/** The Decks visit while it is up (after `create`), or null. */
export const decksVisit = (): DecksVisit | null => visit;

/** Resolves with the visit once the scene has created it; the page mounts as the route commits, which can be just before. */
export function whenDecksVisit(): Promise<DecksVisit> {
  return visit ? Promise.resolve(visit) : new Promise((resolve) => waiting.push(resolve));
}

export class DecksScene extends Phaser.Scene {
  constructor() {
    super(SCENES.decks);
  }

  create(data: DecksSceneData = {}): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    visit = { scene: this, data };
    for (const resolve of waiting.splice(0)) resolve(visit);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (visit?.scene === this) visit = null;
    });
    appSession().music?.playTitle();
  }
}
