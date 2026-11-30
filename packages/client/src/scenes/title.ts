/**
 * The Title's scene identity. The Title is drawn by a Lit page of the shell (`views/title/mc-title-route`, a routed page with
 * no canvas under it), so this scene draws nothing, holds no state and runs no update: it exists so the scene-keyed
 * machinery that knows "the Title is up" keeps working unchanged: the chrome slots the top-bar buttons follow, an overlay's
 * `from`, `goToScreen`'s fade and `scene.start`, the platform Back, the e2e scene list. Phaser's loop sleeps while it is the
 * only screen (`router/loop-rest.ts`).
 *
 * What it does on each visit is the Title's hygiene: leave a room, take a finished game, watch or room out of the address, and
 * hand "Play this deck" straight to Take your seats (W9, #958): the Title does not draw in that case. The page reads the visit
 * (`titleVisit`) and does the rest.
 */

import Phaser from "phaser";
import type { Deck } from "@mc/content";
import type { MessageKey } from "../i18n/translate.js";
import { clearWatchAddress } from "../live/watch-link.js";
import { clearGameAddress, releaseGameAddress } from "../platform/game-address.js";
import { leaveRoomAtTitle } from "../platform/live-watch.js";
import { appSession } from "../session.js";
import { goToScreen } from "../ui/transitions.js";
import { withSeatOne } from "../view/setup-draft.js";
import { SCENES } from "./keys.js";
import type { ScenarioSelectData } from "./scenario-select.js";
import { newGameDraft } from "./title-draft.js";

export { newGameDraft } from "./title-draft.js";

/**
 * "Play this deck ▸" (W9, docs/phase4-screen-gaps.md §3): the Decks screen starts Title with the deck to seat.
 * Title doesn't draw in that case: it builds a fresh draft with that deck alone in seat 1 (`withSeatOne`) and
 * goes straight to Take your seats, seeding the deck into that screen's list so it's seatable before
 * `deckStorage().list()` resolves (Seats prunes unknown seats on every rebuild).
 */
export interface TitleSceneData {
  readonly initialSeatDeckId?: string;
  /** The deck itself; ignored if its `id` doesn't match `initialSeatDeckId`. */
  readonly initialSeatDeck?: Deck;
  /** Why a shared replay's link didn't open after all (`scenes/replay-versus.ts`, #858): said at the top for a moment. */
  readonly replayProblem?: MessageKey;
}

/** The visit in progress: the scene the page launches overlays from and leaves through, and what it was started with. */
export interface TitleVisit {
  readonly scene: Phaser.Scene;
  readonly data: TitleSceneData;
}

let visit: TitleVisit | null = null;
const waiting: ((visit: TitleVisit) => void)[] = [];

/** The Title's visit while it is up (after `create`), or null. */
export const titleVisit = (): TitleVisit | null => visit;

/** Resolves with the visit once the scene has created it; the page mounts as the route commits, which can be just before. */
export function whenTitleVisit(): Promise<TitleVisit> {
  return visit ? Promise.resolve(visit) : new Promise((resolve) => waiting.push(resolve));
}

export class TitleScene extends Phaser.Scene {
  constructor() {
    super(SCENES.title);
  }

  create(data: TitleSceneData = {}): void {
    // A room's game hands back here: leave the room (a no-op for every single-player visit).
    leaveRoomAtTitle();
    // Title is where a game, a watch or a room is left: none of them belongs in the address any more.
    releaseGameAddress();
    clearGameAddress();
    clearWatchAddress();
    if (data.initialSeatDeckId) {
      // The Title does not draw on this visit: a page waiting for it must not be resolved by a later one.
      waiting.length = 0;
      // The player still picks what to play against first; the deck waits in seat one on Take your seats (#958).
      const draft = withSeatOne(newGameDraft(), data.initialSeatDeckId);
      const seedDecks =
        data.initialSeatDeck && data.initialSeatDeck.id === data.initialSeatDeckId ? [data.initialSeatDeck] : [];
      goToScreen(this, SCENES.scenarioSelect, { draft, seedDecks } satisfies ScenarioSelectData);
      return;
    }
    visit = { scene: this, data };
    for (const resolve of waiting.splice(0)) resolve(visit);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (visit?.scene === this) visit = null;
    });
    appSession().music?.playTitle();
  }
}
