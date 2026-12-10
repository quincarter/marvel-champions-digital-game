/**
 * A host who reloaded mid-game, rejoining their room from Play online. The worker names the save in progress for this
 * room (`onRejoinGame`) before the room has answered, so the board waits for two things: the save loaded, and the room
 * confirming this device as the host of the same room. A host token the room rejects falls back to a guest session, a
 * gone room ends: the loaded game is then put away and the player lands in the guest lobby or on Play online, never on a
 * host board (`view/host-game-resume.ts` is the decision).
 */
import { clearGameAddress, suppressGameAddress } from "../../platform/game-address.js";
import { rememberRoom } from "../../platform/recent-rooms.js";
import { onRejoinGame, roomState } from "../../platform/room.js";
import { hostGameStep } from "../../view/host-game-resume.js";
import { SCENES } from "../keys.js";
import { resumeLocalSave } from "../resume-save.js";

/** A host game being resumed after a reload: its save id, the screen it opens on once loaded (undefined: still loading, null: could not be resumed), and the room the rejoin named. */
interface Pending {
  readonly gameId: string;
  screen: string | null | undefined;
  hostRoomId: string | null;
}

/** What the resume needs from Play online. */
export interface HostGameHost {
  /** The scene is still up. */
  alive(): boolean;
  /** A room is being opened. */
  busy(): boolean;
  /** Stops waiting on the room (and the Rejoining sheet). */
  stopWaiting(): void;
  /** Leaves Play online for `screen`. */
  goTo(screen: string): void;
}

export class HostGameResume {
  readonly #host: HostGameHost;
  #pending: Pending | null = null;
  #off: (() => void) | null = null;
  /** Bumped when a rejoin is given up, so a save still loading for it knows it was abandoned. */
  #ticket = 0;

  constructor(host: HostGameHost) {
    this.#host = host;
  }

  /** A game is being resumed: the room's state waits on it. */
  get pending(): boolean {
    return this.#pending !== null;
  }

  /** Starts listening for the worker to name this room's game (replaces an earlier listener). */
  listen(): void {
    this.#off?.();
    this.#off = onRejoinGame((gameId) => void this.#resume(gameId));
  }

  /** Stops listening (the scene is shutting down). */
  stop(): void {
    this.#off?.();
    this.#off = null;
  }

  async #resume(gameId: string): Promise<void> {
    if (!this.#host.alive() || !this.#host.busy()) return;
    const ticket = ++this.#ticket;
    const pending: Pending = { gameId, screen: undefined, hostRoomId: null };
    this.#pending = pending;
    const screen = await resumeLocalSave(gameId);
    // Another request's game took the session first: nothing of this rejoin's was loaded, so nothing is put away or opened.
    if (screen === false) {
      if (ticket === this.#ticket) this.#pending = null;
      return;
    }
    // Cancel, Back or the room ending came while the save loaded: the player has left, so the loaded game is put away
    // (not taken to the board, and kept out of the address). The worker already dropped its room records on the leave.
    if (ticket !== this.#ticket || !this.#host.alive() || !this.#host.busy()) {
      this.#putAway(gameId);
      return;
    }
    pending.screen = screen;
    this.settle();
  }

  /** The loaded game stays where it is, unattached and out of the address (Title's Continue can still pick it up). */
  #putAway(gameId: string): void {
    suppressGameAddress(gameId);
    clearGameAddress();
  }

  /** Gives up a pending host game (Cancel, Back, the room ending): a save that finished loading is put away. */
  abandon(): void {
    this.#ticket++;
    const pending = this.#pending;
    this.#pending = null;
    if (pending && pending.screen !== undefined) this.#putAway(pending.gameId);
  }

  /**
   * Runs on every room state and when the save finishes loading. The board opens only once this device is the connected
   * host of the room the rejoin named; a guest fallback puts the game away and goes to the guest lobby.
   */
  settle(): void {
    const pending = this.#pending;
    if (!pending || pending.screen === undefined || !this.#host.alive() || !this.#host.busy()) return;
    const state = roomState();
    const { step, hostRoomId } = hostGameStep(
      { screenLoaded: true, resumed: pending.screen !== null },
      pending.hostRoomId,
      state,
    );
    pending.hostRoomId = hostRoomId;
    if (step.kind === "wait") return;
    this.#pending = null;
    if (step.kind === "open") {
      if (state.code) rememberRoom(state.code, "host", Date.now(), state.server);
      this.#host.stopWaiting();
      // A save that could not be resumed (no screen): the room itself stands, so the host lands in its lobby.
      this.#host.goTo(step.toLobby ? SCENES.roomLobby : (pending.screen ?? SCENES.roomLobby));
      return;
    }
    // The host token was not honoured (or the room changed hands): this device is not the host of that game. The game is
    // put away; a guest session that is still connecting takes the normal path to the lobby once it is up.
    this.#putAway(pending.gameId);
    if (step.toLobby) {
      if (state.code) rememberRoom(state.code, "guest", Date.now(), state.server);
      this.#host.stopWaiting();
      this.#host.goTo(SCENES.roomLobby);
    }
  }
}
