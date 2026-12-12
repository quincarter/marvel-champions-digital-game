/**
 * Asks for a room server's password over whatever screen is up, when something on this device waits for it
 * (`platform/room-password.ts`). Entering it is all the player does: the room, the game and the watchers go on where they
 * were. Asked once each time a server starts to want it; after Cancel, the lobby and Pause offer it again.
 */
import type Phaser from "phaser";
import { declinePassword, onPasswordWait, passwordWait, watchPasswordWaits } from "../platform/room-password.js";
import { IN_GAME_SCENES } from "../view/room-notices.js";
import { CHROME_SCENES, SCENES } from "./keys.js";
import type { RoomServerData } from "./room-server.js";

/** What the Room server dialog is opened with to ask for the password, or null when nothing waits for one. */
export function roomPasswordDialog(inGame: boolean): RoomServerData | null {
  const wait = passwordWait();
  if (!wait) return null;
  return {
    join: { address: wait.server, locked: inGame ? "game" : "room" },
    onDone: () => undefined,
    onCancel: () => declinePassword(wait),
  };
}

const NOT_SCREENS: ReadonlySet<string> = new Set([...CHROME_SCENES, SCENES.music, SCENES.boot]);

export function startRoomPasswordWatch(game: Phaser.Game): () => void {
  /** The server last asked for, until nothing waits for it. Room and watchers of one server are one question. */
  let asked: string | null = null;
  let waiting = false;
  /** After a frame, so that a dialog that closed for this change is gone, and a screen that is coming is up. */
  const ask = (): void => {
    waiting = false;
    const server = passwordWait()?.server ?? null;
    if (server === asked) return;
    const active = game.scene.getScenes(true);
    const screen = active.filter((scene) => !NOT_SCREENS.has(scene.scene.key)).at(-1);
    if (server !== null && !screen) return later();
    asked = server;
    const data = roomPasswordDialog(active.some((scene) => IN_GAME_SCENES.has(scene.scene.key)));
    if (data) screen?.scene.launch(SCENES.roomServer, data);
  };
  const later = (): void => {
    if (waiting) return;
    waiting = true;
    game.events.once("poststep", ask);
  };
  const off = onPasswordWait(later);
  const stop = watchPasswordWaits();
  return () => {
    off();
    stop();
    game.events.off("poststep", ask);
  };
}
