/**
 * Take your seats (docs/phase4-screen-gaps.md section 3 W2/W2b, D03/P03/T-P02): four selectable seat cards over an
 * **active-seat model**: the pack-shelf hero roster picks a hero *for the active seat* (`view/setup-draft.ts`), with a hero
 * detail panel, "Use preconstructed for all seats", "Play N heroes" on to Table setup and "Deck check" for the *active*
 * seat's own deck.
 *
 * **The screen is a routed Lit page**, `mc-seats-route` (`views/seats/mc-seats-route`), drawing `mc-seats-page` over the
 * screen's store (`shared/stores/seats.store.ts`), its screen (`seats/seats-screen.ts`) and its presses
 * (`seats/seats-actions.ts`). This scene draws nothing, holds no state beyond the visit and runs no update: it exists so the
 * scene-keyed machinery that knows "Take your seats is up" keeps working unchanged (`goToScreen`'s fade and `scene.start`,
 * the overlays' `from`, the platform Back, the e2e scene list). Phaser's loop sleeps while it is the only screen
 * (`router/loop-rest.ts`).
 */
import Phaser from "phaser";
import type { Deck } from "@mc/content";
import { appSession } from "../session.js";
import type { SetupDraft } from "../view/setup-draft.js";
import { SCENES } from "./keys.js";
import { SceneVisitSlot } from "./scene-visit.js";

export interface SeatsData {
  readonly draft: SetupDraft;
  /** Decks to list before `deckStorage().list()` resolves: "Play this deck" (W9) seeds the one it seats. */
  readonly seedDecks?: readonly Deck[];
  /** Open the "Cards that can't be played" sheet on arrival (Deck check's Start game with a clash still open). */
  readonly promptConflicts?: boolean;
  /** Back returns to the Civil War builder (the draft came from it) rather than to Scenario select. */
  readonly backTo?: "civil-war-builder";
  /**
   * A deck just built or imported for the active seat (the Tinkerer's Create deck / Import deck, #1558): seated once the
   * saved decks are read, as a press on it would seat it. The deck builder and Decks hand it back under this name.
   */
  readonly focusDeckId?: string;
}

/** The visit in progress: the scene the page launches overlays from and leaves through, and what it was started with. */
export const seatsVisits = new SceneVisitSlot<SeatsData>();

export class SeatsScene extends Phaser.Scene {
  constructor() {
    super(SCENES.seats);
  }

  create(data: SeatsData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    seatsVisits.open(this, data);
    appSession().music?.playTitle();
  }
}
