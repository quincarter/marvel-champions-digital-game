/**
 * When the live-room worker reads a room server's branding (#1454): once per room connection, after the room is up, for a
 * self-hosted server only, and only while the page wants it (the player has the setting on and a lobby is open). It never
 * waits on, or fails, the room: a read that goes wrong leaves the lobby as it was.
 */
import type { RoomBrandingPictures } from "./room-branding.js";
import { onOwnNetwork } from "./own-network.js";
import type { RoomState } from "./room-state.js";

/** To the page: the branding of the room it is in, or (`server` null) none, because the room changed. */
export interface RoomBrandingOut {
  readonly kind: "room-branding";
  readonly server: string | null;
  readonly pictures: RoomBrandingPictures | null;
}

export interface RoomBrandingFeedDeps {
  readonly load: (server: string) => Promise<RoomBrandingPictures | null>;
  readonly post: (message: RoomBrandingOut) => void;
  /** The build's own room server. */
  readonly official: () => string | null;
  /** The server the player chose in Settings (a room on another one on their own network is a LAN game's). */
  readonly chosen: () => string | null;
}

const bare = (url: string | null): string => (url ?? "").replace(/\/+$/, "");

export class RoomBrandingFeed {
  readonly #d: RoomBrandingFeedDeps;
  #wanted = false;
  #key: string | null = null;
  #server: string | null = null;
  #up = false;
  #read: "idle" | "reading" | "done" = "idle";
  #posted = false;
  /** Changes whenever a read in flight stops mattering. */
  #serial = 0;

  constructor(deps: RoomBrandingFeedDeps) {
    this.#d = deps;
  }

  /**
   * The page asks for the branding (the setting is on and a lobby is open) or no longer does (the lobby closed, or the
   * setting went off). A read that was in flight is dropped and may start again; one that finished stays done, so the same
   * room's lobby opened again shows what was read without another request. `forget`: the player turned it off, so the
   * finished read is dropped too, and turning it on reads again.
   */
  setWanted(on: boolean, forget = false): void {
    if (on === this.#wanted && !forget) return;
    this.#wanted = on;
    if (on) return this.#start();
    this.#serial++;
    if (forget || this.#read === "reading") this.#read = "idle";
  }

  /** Every state of the room session, with the server it is on. */
  onRoom(state: RoomState, server: string | null): void {
    const key = state.role === "none" || state.roomId === null || server === null ? null : `${server}|${state.roomId}`;
    if (key !== this.#key) {
      this.#serial++;
      this.#read = "idle";
      this.#key = key;
      if (this.#posted) {
        this.#posted = false;
        this.#d.post({ kind: "room-branding", server: null, pictures: null });
      }
    }
    this.#server = server;
    this.#up = state.connection === "connected";
    this.#start();
  }

  #eligible(server: string): boolean {
    if (bare(server) === bare(this.#d.official())) return false;
    return !(onOwnNetwork(server) && bare(this.#d.chosen()) !== bare(server));
  }

  #start(): void {
    const server = this.#server;
    if (!this.#wanted || this.#key === null || !this.#up || this.#read !== "idle" || server === null) return;
    if (!this.#eligible(server)) return;
    this.#read = "reading";
    const serial = this.#serial;
    this.#d.load(server.replace(/\/+$/, "")).then(
      (pictures) => this.#answer(serial, server, pictures),
      () => this.#answer(serial, server, null),
    );
  }

  #answer(serial: number, server: string, pictures: RoomBrandingPictures | null): void {
    if (serial !== this.#serial) return;
    this.#read = "done";
    this.#posted = true;
    this.#d.post({ kind: "room-branding", server, pictures });
  }
}
