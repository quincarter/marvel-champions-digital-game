/**
 * The room's deck picker (issue #880): the decks on THIS device, saved, imported and precon, as tiles or rows with the hero's
 * picture, searched with the shared fuzzy match. A seated player picks one for their seat; the host presets one for any
 * seat. It only chooses: whether a deck may be seated is the engine's verdict on each `DeckOption`.
 *
 * **The screen is a routed Lit page**, `mc-room-deck-picker-route` (`views/room-deck-picker/mc-room-deck-picker-route`),
 * drawing `mc-room-deck-picker-page` over the screen's store (`shared/stores/room-deck-picker.store.ts`) and its flow
 * (`room-deck-picker/picker-flow.ts`). This scene draws nothing, holds no state beyond the visit and runs no update: it exists
 * so the scene-keyed machinery that knows "the picker is up" keeps working unchanged (`goToScreen`'s fade and `scene.start`,
 * the overlays' `from`, the platform Back, the e2e scene list). Phaser's loop sleeps while it is the only screen
 * (`router/loop-rest.ts`).
 */
import Phaser from "phaser";
import { SCENES } from "./keys.js";
import type { RoomDeckPickerData } from "./room-deck-picker/picker-data.js";

export type { RoomDeckPickerData, RoomDeckPickerReturn } from "./room-deck-picker/picker-data.js";

/** The visit in progress: the scene the page launches overlays from and leaves through, and what it was started with. */
export interface RoomDeckPickerVisit {
  readonly scene: Phaser.Scene;
  readonly data: RoomDeckPickerData;
}

let visit: RoomDeckPickerVisit | null = null;
const waiting: ((visit: RoomDeckPickerVisit) => void)[] = [];

/** The picker's visit while it is up (after `create`), or null. */
export const roomDeckPickerVisit = (): RoomDeckPickerVisit | null => visit;

/** Resolves with the visit once the scene has created it; the page mounts as the route commits, which can be just before. */
export function whenRoomDeckPickerVisit(signal?: AbortSignal): Promise<RoomDeckPickerVisit> {
  if (visit) return Promise.resolve(visit);
  return new Promise((resolve) => {
    waiting.push(resolve);
    // A page that went before the scene came up stops waiting: nothing is left holding it.
    signal?.addEventListener("abort", () => {
      const at = waiting.indexOf(resolve);
      if (at >= 0) waiting.splice(at, 1);
    });
  });
}

export class RoomDeckPickerScene extends Phaser.Scene {
  #data!: RoomDeckPickerData;

  constructor() {
    super(SCENES.roomDeckPicker);
  }

  init(data: RoomDeckPickerData): void {
    this.#data = data;
  }

  create(): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    visit = { scene: this, data: this.#data };
    for (const resolve of waiting.splice(0)) resolve(visit);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (visit?.scene === this) visit = null;
    });
  }
}
