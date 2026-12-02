/**
 * A room's lobby (issue #880, docs/live-game-rooms.md section 8): the code and a Copy link button, the people in the
 * room, the seats (one per hero the host set up) with who holds each, the table's settings (the host's to change,
 * everyone's to read) and chat. The host sets the table up with the existing New game flow in room mode and presses
 * Start once every seat is held; a guest follows the started game as a watcher with their seats marked.
 *
 * The room owns every fact on this screen (`platform/room.ts`, `RoomState`). **The screen is a routed Lit page**,
 * `mc-room-lobby-route` (`views/room-lobby/mc-room-lobby-route`), drawing `mc-room-lobby-page` (`views/room-lobby/`, the
 * sections in `components/room-lobby/`) over the screen's store (`shared/stores/room-lobby.store.ts`) and its screen logic
 * (`lobby-screen.ts`: the room's state as it arrives, the tab, the chat's window, the flows and navigation). This scene draws
 * nothing, holds no state beyond the visit and runs no update: it exists so the scene-keyed machinery that knows "the lobby is
 * up" keeps working unchanged (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the platform Back, the e2e scene
 * list). Phaser's loop sleeps while it is the only screen (`router/loop-rest.ts`).
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import type { RoomLobbyData } from "./lobby-screen.js";

export type { RoomLobbyData } from "./lobby-screen.js";
export type { LobbyEvent } from "../../components/room-lobby/room-lobby.types.js";

/** The visit in progress: the scene the page launches overlays from and leaves through, and what it was started with. */
export interface RoomLobbyVisit {
  readonly scene: Phaser.Scene;
  readonly data: RoomLobbyData | undefined;
}

let visit: RoomLobbyVisit | null = null;
const waiting: ((visit: RoomLobbyVisit) => void)[] = [];

/** The lobby's visit while it is up (after `create`), or null. */
export const roomLobbyVisit = (): RoomLobbyVisit | null => visit;

/** Resolves with the visit once the scene has created it; the page mounts as the route commits, which can be just before. */
export function whenRoomLobbyVisit(signal?: AbortSignal): Promise<RoomLobbyVisit> {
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

export class RoomLobbyScene extends Phaser.Scene {
  #data: RoomLobbyData | undefined;

  constructor() {
    super(SCENES.roomLobby);
  }

  init(data: RoomLobbyData | undefined): void {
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
