/**
 * Feeds the room's notices from its state (issue #880): who joined or left (the toast, `scenes/room-toast.ts`), the
 * "room-enter" sound when someone else joins or, on the host, when a guest asks for an Undo or a change, and the
 * "chat-message" sound for a line from someone else while this window is not in front, at most once every 3 s. Runs for the whole session and does nothing outside a room, so
 * single player and offline play never see it.
 */
import type Phaser from "phaser";
import { leaveRoom, onRoomState, roomState, type RoomState } from "../platform/room.js";
import { keepClosedRoomGame } from "../platform/room-continue.js";
import { clearRoomTable } from "../view/room-table-setup.js";
import type { RoomProblem } from "../live/room-state.js";
import { goToScreen } from "../ui/transitions.js";
import type { OnlineData } from "./online.js";
import { appSession } from "../session.js";
import { t } from "../i18n/translate.js";
import { askToConfirm } from "./end-turn-confirm.js";
import {
  ChatSoundGate,
  IN_GAME_SCENES,
  newChatFromOthers,
  requestsForHostToAnswer,
  participantChanges,
  roomClosedInGame,
  roomLockedInGame,
  windowFocused,
} from "../view/room-notices.js";
import { roomToasts } from "../view/room-toast.js";
import { CHROME_SCENES, SCENES } from "./keys.js";
import { sceneLoader } from "./scene-loader.js";

/**
 * The room closed under a player who is in a game: leave the room (the seat follower and the room's connection end
 * with it; a seated guest's game is saved first, as a single-player game they can continue), stop every game scene, and go to Play
 * online, which says why. Works from any in-game scene because it reads the room, not the screen.
 */
function leaveToClosedRoom(game: Phaser.Game, problem: RoomProblem, state: RoomState): void {
  // A seated guest's game is kept before the room is left (the log is the room worker's, handed over as the room ended):
  // Play online then offers to carry on with it in single player.
  const kept = keepClosedRoomGame(state, problem);
  leaveRoom();
  const main = stopGameScenes(game);
  if (!main) return;
  void kept.then((continueGameId) =>
    goToScreen(main, SCENES.online, {
      closedNotice: problem,
      ...(continueGameId ? { continueGameId } : {}),
    } satisfies OnlineData),
  );
}

const gameSceneOf = (active: readonly Phaser.Scene[]): Phaser.Scene | undefined =>
  active.find((scene) => scene.scene.key === SCENES.board) ?? active.find((s) => IN_GAME_SCENES.has(s.scene.key));

/** Stops what is over the game and drops the room's table; the game's own scene is returned, to leave from. */
function stopGameScenes(game: Phaser.Game): Phaser.Scene | undefined {
  clearRoomTable();
  const active = game.scene.getScenes(true);
  const main = gameSceneOf(active);
  if (!main) return undefined;
  for (const scene of active) {
    const key = scene.scene.key;
    if (scene === main || CHROME_SCENES.has(key) || key === SCENES.music || key === SCENES.boot) continue;
    scene.scene.stop();
  }
  return main;
}

/** The server wants its (new) password: Play online goes back to this room, asks for it, and returns to the game. */
function leaveForPassword(game: Phaser.Game, code: string): void {
  leaveRoom({ comingBack: true });
  const main = stopGameScenes(game);
  if (main) goToScreen(main, SCENES.online, { rejoin: code } satisfies OnlineData);
}

/**
 * The server stopped taking a player in a game. A guest has no game without the room, so they go and type the password.
 * A host has the whole game here: they are asked, and Cancel plays on without the room.
 */
function askForPassword(game: Phaser.Game, state: RoomState): void {
  const { code, roomId } = state;
  if (!code) return;
  if (state.role !== "host") return leaveForPassword(game, code);
  const ask = (): void => {
    // The host may have left, or gone back in, while another question was up.
    const now = roomState();
    const main = gameSceneOf(game.scene.getScenes(true));
    if (!main || now.roomId !== roomId || now.problem !== "password") return;
    const other = game.scene.getScene(SCENES.endTurnConfirm);
    if (other && game.scene.isActive(SCENES.endTurnConfirm)) {
      other.events.once("shutdown", () => setTimeout(ask, 0));
      return;
    }
    askToConfirm(main, t("room.problem.password"), t("room.lockedInGame"), t("room.enterPassword"), () =>
      leaveForPassword(game, code),
    );
  };
  ask();
}

export function startRoomNoticeWatch(game: Phaser.Game): () => void {
  const gate = new ChatSoundGate();
  let previous: RoomState | null = null;
  const showToasts = (): void => {
    const start = (): void => {
      if (roomToasts.toasts.length > 0 && !game.scene.isActive(SCENES.roomToast)) game.scene.start(SCENES.roomToast);
    };
    const loader = sceneLoader();
    if (loader) void loader.load(SCENES.roomToast).then(start);
    else start();
  };
  // The host prompt's feed (#884, `scenes/room-host-feed.ts`) is loaded only once a room that offers hand-over is up: a
  // device that never joins one (single player, offline) never fetches it or the host modules it reads.
  let hostFeed: (() => void) | "loading" | null = null;
  const watchHostNotice = (state: RoomState): void => {
    if (state.role === "none" || !state.succession) {
      if (typeof hostFeed === "function") hostFeed();
      if (hostFeed !== "loading") hostFeed = null;
      return;
    }
    if (hostFeed !== null) return;
    hostFeed = "loading";
    void import("./room-host-feed.js").then((m) => {
      const stillWanted = roomState().role !== "none" && roomState().succession;
      hostFeed = stillWanted ? m.startRoomHostFeed() : null;
    });
  };
  const off = onRoomState((state) => {
    watchHostNotice(state);
    const before = previous;
    previous = state;
    if (before) {
      const active = game.scene.getScenes(true).map((scene) => scene.scene.key);
      const closed = roomClosedInGame(before, state, active);
      if (closed) {
        leaveToClosedRoom(game, closed, state);
        return;
      }
      if (roomLockedInGame(before, state, active)) {
        askForPassword(game, state);
        return;
      }
    }
    if (!before || state.role === "none") {
      if (state.role === "none") roomToasts.clear();
      return;
    }
    const changes = participantChanges(before, state);
    if (changes.length > 0) {
      const now = performance.now();
      for (const change of changes) roomToasts.push(change, now);
      if (changes.some((change) => change.kind === "joined")) appSession().music?.playEffect("room-enter");
      showToasts();
    }
    if (
      newChatFromOthers(before, state).length > 0 &&
      gate.take(performance.now(), windowFocused(globalThis.document))
    ) {
      appSession().music?.playEffect("chat-message");
    }
    // A guest asked the host for an Undo or a change: always heard, so the host does not leave them waiting.
    if (requestsForHostToAnswer(before, state).length > 0) appSession().music?.playEffect("room-enter");
  });
  if (__MC_TEST_HOOKS__) {
    // Dev hook: `window.__mcRoomToast("joined", "quin", "android")` shows a toast (screenshots use it with --eval).
    (window as unknown as Record<string, unknown>)["__mcRoomToast"] = (
      kind = "joined",
      name = "quin",
      platform = "android",
    ): void => {
      roomToasts.push(
        {
          kind: kind === "left" ? "left" : "joined",
          id: `dev-${name}`,
          name,
          device: { platform: platform as "android", form: platform === "windows" ? "desktop" : "phone" },
        },
        performance.now(),
      );
      showToasts();
    };
  }
  return off;
}
