/**
 * Find on home network (#1454): while it is on, this server says where it is to games that ask the network, which list it
 * in Play online beside the LAN games. It still has its password.
 */
import { randomUUID } from "node:crypto";
import type { Socket } from "node:dgram";
import { homeServerAnnouncement, LAN_DISCOVERY_PORT } from "@mc/sync-worker/lan-protocol";
import { answerProbes } from "./probe-answers.js";
import { SERVER_VERSION } from "./version.js";

export interface HomeFinderOptions {
  /** Where players connect. */
  readonly port: number;
  readonly name: () => string;
  readonly discoveryPort?: number;
  readonly host?: string;
  readonly log: (line: string) => void;
}

export class HomeFinder {
  readonly #options: HomeFinderOptions;
  readonly #id = randomUUID();
  #socket: Socket | null = null;
  #on = false;
  /** One change at a time: a quick off and on again must not leave two sockets, or none. */
  #changing: Promise<void> = Promise.resolve();

  constructor(options: HomeFinderOptions) {
    this.#options = options;
  }

  /** The port it answers on, or null while it doesn't. */
  get port(): number | null {
    return this.#socket?.address().port ?? null;
  }

  /** Turns it on or off; settles once that is so. A port that can't be had is logged, and tried again at the next call. */
  set(on: boolean): Promise<void> {
    this.#on = on;
    this.#changing = this.#changing.then(() => this.#follow());
    return this.#changing;
  }

  async #follow(): Promise<void> {
    if (!this.#on) {
      this.#socket?.close();
      this.#socket = null;
      return;
    }
    if (this.#socket) return;
    const { port, name, discoveryPort = LAN_DISCOVERY_PORT, host = "0.0.0.0", log } = this.#options;
    const say = (): string => homeServerAnnouncement({ id: this.#id, port, version: SERVER_VERSION, name: name() });
    this.#socket = await answerProbes(say, discoveryPort, host).catch((error: unknown) => {
      log(`Games on this network can't find the server by themselves: ${String(error)}`);
      return null;
    });
  }
}
