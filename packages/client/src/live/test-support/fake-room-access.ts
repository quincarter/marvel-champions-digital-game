/** A device's room server tokens for the tests: `enter` is the player typing the password. */
import type { RoomAccess } from "../room-access.js";

export class FakeRoomAccess implements RoomAccess {
  readonly #listeners = new Map<() => void, string>();
  constructor(
    readonly tokens: Map<string, string> = new Map(),
    /** A server that never has a password: looked up at once, as the official one is. */
    readonly open: string = "https://official.example",
  ) {}
  token(server: string): Promise<string | null> | null {
    return server === this.open ? null : Promise.resolve(this.tokens.get(server) ?? null);
  }
  onEntered(server: string, listener: () => void): () => void {
    this.#listeners.set(listener, server);
    return () => void this.#listeners.delete(listener);
  }
  enter(server: string, token = "T".repeat(43)): void {
    this.tokens.set(server, token);
    for (const [listener, of] of [...this.#listeners]) if (of === server) listener();
  }
  get waiting(): number {
    return this.#listeners.size;
  }
}
