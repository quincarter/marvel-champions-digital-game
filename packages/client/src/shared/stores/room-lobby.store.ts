/**
 * The room lobby's screen state as a store: `LobbyState` (the room's state as last heard from the network, and the screen's own
 * decisions: the tab, the open "give to" list, the chat's window, what the host's last Start said) wrapped with one revision
 * signal, so the routed page draws again when anything the screen shows changed. The room owns every fact on the screen
 * (`platform/room.ts`); the store only says "something changed".
 */
import { LobbyState } from "../../scenes/room-lobby/lobby-state.js";
import { state } from "./signals.js";

export class RoomLobbyStore {
  readonly st: LobbyState;
  readonly #revision = state(0);

  constructor(st: LobbyState = new LobbyState()) {
    this.st = st;
  }

  /** Read inside a page's render: tracked, so the page draws again after `changed()`. */
  get revision(): number {
    return this.#revision.get();
  }

  /** The room or the screen's state changed (a room update, a press, a note timing out): the page draws again. */
  changed(): void {
    this.#revision.set(this.#revision.get() + 1);
  }
}
