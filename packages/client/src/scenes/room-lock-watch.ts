/**
 * Opens the room password question (`scenes/room-lock.ts`, #1454) over whatever screen is up, each time the room's state
 * says it waits for one. Kept apart from the overlay so `main.ts` loads only this, and the dialog loads when it is needed.
 */
import type Phaser from "phaser";
import { answerRoomPassword, onRoomState } from "../platform/room.js";
import { CHROME_SCENES, SCENES } from "./keys.js";
import type { RoomLockData } from "./room-lock.js";

const NOT_SCREENS: ReadonlySet<string> = new Set([...CHROME_SCENES, SCENES.music, SCENES.boot]);

/** The scene to launch the question from: the screen on top, never the chrome. Null while none is up. */
function screenOf(game: Phaser.Game): Phaser.Scene | null {
  return (
    game.scene
      .getScenes(true)
      .filter((scene) => !NOT_SCREENS.has(scene.scene.key))
      .at(-1) ?? null
  );
}

/**
 * Asks for a room's password over whatever screen is up each time the room's state says it waits for one (#1454). One
 * question stands at a time; after the answer the next ask (a wrong password) is taken only once the room has cleared the
 * first, so a state published before the session heard the answer does not ask twice.
 */
export function startRoomLockWatch(game: Phaser.Game): () => void {
  let open = false;
  let answered = false;
  let scheduled = false;
  let wanted: "ask" | "wrong" | "create" | null = null;
  const ask = (): void => {
    scheduled = false;
    if (open || answered || wanted === null) return;
    const screen = screenOf(game);
    if (!screen) return later();
    open = true;
    const wrong = wanted === "wrong";
    const close = (password: string | null): void => {
      open = false;
      answered = true;
      answerRoomPassword(password);
    };
    screen.scene.launch(SCENES.roomLock, {
      wrong,
      ...(wanted === "create" ? { mode: "create" as const } : {}),
      onDone: (password: string) => close(password),
      onCancel: () => close(null),
    } satisfies RoomLockData);
  };
  const later = (): void => {
    if (scheduled) return;
    scheduled = true;
    game.events.once("poststep", ask);
  };
  const off = onRoomState((state) => {
    wanted = state.roomPasswordAsk ?? null;
    if (wanted === null) answered = false;
    else later();
  });
  return () => {
    off();
    game.events.off("poststep", ask);
  };
}
