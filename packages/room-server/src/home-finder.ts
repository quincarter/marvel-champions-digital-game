/**
 * Find on home network (#1454): while it is on, this server says where it is to games that ask the network, which list it
 * in Play online beside the LAN games. It still has its password.
 */
import type { Socket } from "node:dgram";
import { homeServerAnnouncement, LAN_DISCOVERY_PORT } from "@mc/sync-worker/lan-protocol";
import { answerProbes } from "./probe-answers.js";
import { SERVER_VERSION } from "./version.js";

/** Another program can have the port for a while: a LAN game hosted here by a game from before the port was shared. */
const RETRY_MS = 30_000;

export interface HomeFinderOptions {
  /** The same at every start, so games that have the list open don't list it twice after a restart. */
  readonly id: string;
  /** Where players connect. */
  readonly port: number;
  readonly name: () => string;
  /** The addresses players at home can use, now. */
  readonly addresses: () => readonly string[];
  readonly discoveryPort?: number;
  readonly host?: string;
  readonly retryMs?: number;
  readonly log: (line: string) => void;
}

export class HomeFinder {
  readonly #options: HomeFinderOptions;
  #socket: Socket | null = null;
  #on = false;
  #portTaken = false;
  #retry: NodeJS.Timeout | undefined;
  /** One change at a time: a quick off and on again must not leave two sockets, or none. */
  #changing: Promise<void> = Promise.resolve();

  constructor(options: HomeFinderOptions) {
    this.#options = options;
  }

  /** The port it answers on, or null while it doesn't. */
  get port(): number | null {
    return this.#socket?.address().port ?? null;
  }

  /** It is on, but another program has the port: it is tried again until it is free. */
  get portTaken(): boolean {
    return this.#portTaken;
  }

  /** Turns it on or off; settles once that is so, or once the port turned out to be taken. */
  set(on: boolean): Promise<void> {
    this.#on = on;
    this.#changing = this.#changing.then(() => this.#follow());
    return this.#changing;
  }

  async #follow(): Promise<void> {
    clearTimeout(this.#retry);
    if (!this.#on) {
      this.#socket?.close();
      this.#socket = null;
      this.#portTaken = false;
      return;
    }
    if (this.#socket) return;
    const {
      id,
      port,
      name,
      addresses,
      discoveryPort = LAN_DISCOVERY_PORT,
      host = "0.0.0.0",
      retryMs = RETRY_MS,
      log,
    } = this.#options;
    const say = (): string =>
      homeServerAnnouncement({ id, port, version: SERVER_VERSION, name: name(), addresses: addresses() });
    this.#socket = await answerProbes(say, discoveryPort, host).catch((error: unknown) => {
      if (!this.#portTaken) log(`Games on this network can't find the server by themselves: ${String(error)}`);
      return null;
    });
    this.#portTaken = this.#socket === null;
    if (this.#portTaken) this.#retry = setTimeout(() => void this.set(this.#on), retryMs).unref();
  }
}
