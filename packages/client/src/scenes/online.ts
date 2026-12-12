/**
 * Play online (issue #880): "Host a room" or "Join a room" with its 6-character code. Only an entry point: nothing
 * online starts, no worker and no connection, until the player presses Host or Join, and a device with no connection (or a
 * service that is down) says so here, in a line, and leaves everything else in the game alone. The first time, the
 * player is asked for an online name (`scenes/online-name.ts`).
 *
 * Once the room answers, the lobby opens (`scenes/room-lobby.ts`); a room that cannot open is worded here
 * (`view/room-lobby-model.ts`), never on a screen that is already the lobby.
 *
 * **The screen is a routed Lit page**, `mc-online-route` (`views/online/mc-online-route`), drawing `mc-online-page` over the
 * screen's store (`shared/stores/online.store.ts`) and its flow (`scenes/online/online-flow.ts`). This scene draws nothing,
 * holds no state beyond the visit and runs no update: it exists so the scene-keyed machinery that knows "Play online is up"
 * keeps working unchanged (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the platform Back, the e2e scene
 * list). Phaser's loop sleeps while it is the only screen (`router/loop-rest.ts`).
 */
import Phaser from "phaser";
import type { RoomProblem } from "../live/room-state.js";
import { SCENES } from "./keys.js";

export interface OnlineData {
  /** A room code or id from a `#join=` link: joined as soon as the screen is up (after a name, when none is set). */
  readonly join?: string;
  /** The self-hosted server that link names (#1456): the player is asked before the game uses it. */
  readonly joinServer?: string | undefined;
  /** The room code in the address's `?room=` after a reload: rejoined as the host or a guest once the screen is up (after a name, when none is set). */
  readonly rejoin?: string;
  /** A `#join=` link that named no room. */
  readonly invalidLink?: boolean;
  /** Why the room the player was in is gone (the host closed it): shown in a notice over this screen. */
  readonly closedNotice?: RoomProblem;
  /** With `closedNotice`: the saved game this device kept of the room's game (`platform/room-continue.ts`); the notice then offers to continue it in single player. */
  readonly continueGameId?: string;
  /** The Title's "Play online" panel pressed Host (the room starts opening at once, after a name) or Join (the screen opens, where the code is typed). */
  readonly intent?: "host" | "join";
  /** With `intent: "host"`: a campaign run on this device (an online copy's Continue online) to bind to the room once it is up. */
  readonly hostRun?: string;
}

/** The visit in progress: the scene the page launches overlays from and leaves through, and what it was started with. */
export interface OnlineVisit {
  readonly scene: Phaser.Scene;
  readonly data: OnlineData;
}

let visit: OnlineVisit | null = null;
const waiting: ((visit: OnlineVisit) => void)[] = [];

/** Resolves with the visit once the scene has created it; the page mounts as the route commits, which can be just before. */
export function whenOnlineVisit(signal?: AbortSignal): Promise<OnlineVisit> {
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

export class OnlineScene extends Phaser.Scene {
  #data: OnlineData = {};

  constructor() {
    super(SCENES.online);
  }

  init(data: OnlineData): void {
    this.#data = data ?? {};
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
