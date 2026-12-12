/**
 * Asks for a room server's password over whatever screen is up, when something on this device waits for it
 * (`platform/room-password.ts`). Entering it is all the player does: the room, the game and the watchers go on where they
 * were. Each wait is asked about once; after Cancel, the lobby, Pause and a watched game's bar offer it again.
 */
import type Phaser from "phaser";
import {
  declinePassword,
  onPasswordWait,
  passwordWait,
  passwordWaits,
  watchPasswordWaits,
  type PasswordWait,
  type PasswordWaiter,
} from "../platform/room-password.js";
import { IN_GAME_SCENES } from "../view/room-notices.js";
import { CHROME_SCENES, SCENES } from "./keys.js";
import type { RoomServerData } from "./room-server.js";

/** What the question is asked over, which is where it can be asked for again after Cancel. */
export type PasswordOver = "room" | "game" | "watch";
/** What the dialog says it is for. `stream`: only the people who watch this device's game are held up, not the game. */
export type PasswordFor = PasswordOver | "stream";

/** What the Room server dialog is opened with to ask for the password, or null when nothing waits for one. */
export function roomPasswordDialog(over: PasswordOver, wait = passwordWait()): RoomServerData | null {
  if (!wait) return null;
  return {
    ask: { kind: "locked", address: wait.server, waiting: wait.who === "stream" ? "stream" : over },
    onDone: () => undefined,
    onCancel: () => declinePassword(wait.server),
  };
}

const NOT_SCREENS: ReadonlySet<string> = new Set([...CHROME_SCENES, SCENES.music, SCENES.boot]);

export function startRoomPasswordWatch(game: Phaser.Game): () => void {
  /** The waits a question already stood for, each until it is over. */
  const asked = new Map<PasswordWaiter, string>();
  let asking: string | null = null;
  let scheduled = false;
  const open = (): PasswordWait[] => passwordWaits().filter(({ who, server }) => asked.get(who) !== server);
  /** One question stands for everything that waits for the same server. */
  const cover = (server: string): void => {
    asking = server;
    for (const wait of open()) if (wait.server === server) asked.set(wait.who, server);
  };
  /** After a frame, so that a dialog that closed for this change is gone, and a screen that is coming is up. */
  const ask = (): void => {
    scheduled = false;
    if (game.scene.isActive(SCENES.roomServer)) {
      if (asking !== null) cover(asking);
      if (open().length > 0) later();
      return;
    }
    asking = null;
    const wait = open()[0];
    if (!wait) return;
    const active = game.scene.getScenes(true);
    const screen = active.filter((scene) => !NOT_SCREENS.has(scene.scene.key)).at(-1);
    if (!screen) return later();
    const up = (keys: ReadonlySet<string>) => active.some((scene) => keys.has(scene.scene.key));
    cover(wait.server);
    const over = up(new Set([SCENES.replayTransport])) ? "watch" : up(IN_GAME_SCENES) ? "game" : "room";
    screen.scene.launch(SCENES.roomServer, roomPasswordDialog(over, wait)!);
  };
  const later = (): void => {
    if (scheduled) return;
    scheduled = true;
    game.events.once("poststep", ask);
  };
  const off = onPasswordWait(() => {
    const waits = passwordWaits();
    for (const [who, server] of asked) {
      if (!waits.some((wait) => wait.who === who && wait.server === server)) asked.delete(who);
    }
    if (open().length > 0) later();
  });
  const stop = watchPasswordWaits();
  return () => {
    off();
    stop();
    game.events.off("poststep", ask);
  };
}
