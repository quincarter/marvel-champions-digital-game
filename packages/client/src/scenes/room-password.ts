/**
 * Asks for a room server's password, or for a room's own (#1454), over whatever screen is up, when something on this device
 * waits for it (`platform/room-password.ts`): one queue, one watch, one question at a time. The server's password is all
 * the player does: the room, the game and the watchers go on where they were; each wait is asked about once, and after
 * Cancel the lobby, Pause and a watched game's bar offer it again. A room's own password goes to whoever asked
 * (`answerRoomQuestion`); Cancel there ends the join, so there is nothing to offer again.
 */
import type Phaser from "phaser";
import {
  answerRoomQuestion,
  declinePassword,
  onPasswordWait,
  passwordWait,
  passwordWaitKey,
  passwordWaits,
  watchPasswordWaits,
  type PasswordWait,
  type PasswordWaiter,
} from "../platform/room-password.js";
import { IN_GAME_SCENES } from "../view/room-notices.js";
import { CHROME_SCENES, SCENES } from "./keys.js";
import type { RoomServerData } from "./room-server.js";
import type { RoomTextData } from "./room-text.js";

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

/** What the dialog for a room's own password is opened with: the answer goes to whoever asked. */
export function roomQuestionDialog(wait: PasswordWait): RoomTextData {
  return {
    wrong: wait.room === "wrong",
    ...(wait.room === "create" ? { mode: "create" as const } : {}),
    onDone: (password) => answerRoomQuestion(wait, password),
    onCancel: () => answerRoomQuestion(wait, null),
    // Over without the player (the room closed, the link was given up): the question goes with it.
    closeWhen: (close) =>
      onPasswordWait(() => {
        if (!passwordWaits().some((now) => now.who === wait.who && passwordWaitKey(now) === passwordWaitKey(wait)))
          close();
      }),
  };
}

const NOT_SCREENS: ReadonlySet<string> = new Set([...CHROME_SCENES, SCENES.music, SCENES.boot]);

export function startRoomPasswordWatch(game: Phaser.Game): () => void {
  /** The waits a question already stood for, each until it is over (its server and kind of password). */
  const asked = new Map<PasswordWaiter, string>();
  let asking: string | null = null;
  let scheduled = false;
  const open = (): PasswordWait[] => passwordWaits().filter((wait) => asked.get(wait.who) !== passwordWaitKey(wait));
  /** One question stands for everything that waits for the same server's password, or for the same room's. */
  const cover = (key: string): void => {
    asking = key;
    for (const wait of open()) if (passwordWaitKey(wait) === key) asked.set(wait.who, key);
  };
  /** Either dialog is up: one question at a time, whatever it asks. */
  const dialogUp = (): boolean => game.scene.isActive(SCENES.roomServer) || game.scene.isActive(SCENES.roomText);
  /** After a frame, so that a dialog that closed for this change is gone, and a screen that is coming is up. */
  const ask = (): void => {
    scheduled = false;
    if (dialogUp()) {
      if (asking !== null) cover(asking);
      if (open().length > 0) later();
      return;
    }
    asking = null;
    const wait = open()[0];
    if (!wait) return;
    const active = game.scene.getScenes(true);
    // A watch link being opened asks over Boot's own loading screen, where nothing else is up.
    const screen =
      active.filter((scene) => !NOT_SCREENS.has(scene.scene.key)).at(-1) ??
      (wait.who === "open" ? active.find((scene) => scene.scene.key === SCENES.boot) : undefined);
    if (!screen) return later();
    const up = (keys: ReadonlySet<string>) => active.some((scene) => keys.has(scene.scene.key));
    cover(passwordWaitKey(wait));
    if (wait.room) {
      screen.scene.launch(SCENES.roomText, roomQuestionDialog(wait));
      return;
    }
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
    for (const [who, key] of asked) {
      if (!waits.some((wait) => wait.who === who && passwordWaitKey(wait) === key)) asked.delete(who);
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
