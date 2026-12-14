/**
 * Checks the passes players bring from the official service (`@mc/sync-worker/server-pass-protocol`), each once. The
 * service's key is fetched when the first pass comes and kept; when it doesn't fit a pass it is fetched again, as the
 * service may have a new one.
 */
import {
  readServerPass,
  SERVER_PASS_CLOCK_SLACK_MS,
  SERVER_PASS_KEY_PATH,
  serverPassKey,
  type ServerPassClaims,
} from "@mc/sync-worker/server-pass-protocol";

const KEY_TIMEOUT_MS = 5_000;
/** The service is asked for its key at most this often, whatever players send. */
export const KEY_RETRY_MS = 30_000;
/** The log says at most this often that a pass had run out. */
const LATE_LOG_MS = 10 * 60_000;

/** `unreachable`: the service did not give its key, so nobody can be checked. `bad`: not for this server, used, or run out. */
export type PassAnswer = ServerPassClaims | "unreachable" | "bad";

export interface ServerPassesOptions {
  /** This server's id, which its passes are made for. */
  readonly id: string;
  /** The official service; null when its address is not known. */
  readonly service: string | null;
  readonly fetch?: typeof fetch;
  readonly log?: (line: string) => void;
}

export class ServerPasses {
  readonly id: string;
  #key: CryptoKey | null = null;
  #asking: Promise<void> | null = null;
  #askedAt = Number.NEGATIVE_INFINITY;
  #saidLateAt = Number.NEGATIVE_INFINITY;
  /** The passes taken, until they run out by themselves. */
  readonly #used = new Map<string, number>();

  constructor(private readonly options: ServerPassesOptions) {
    this.id = options.id;
  }

  async read(pass: string, now: number): Promise<PassAnswer> {
    const before = this.#key;
    let claims = await this.#check(pass, now);
    if (!claims) {
      await this.#fetchKey(now);
      if (!this.#key) return "unreachable";
      if (this.#key !== before) claims = await this.#check(pass, now);
    }
    if (!claims) {
      await this.#sayIfLate(pass, now);
      return "bad";
    }
    for (const [id, until] of this.#used) if (until <= now) this.#used.delete(id);
    if (this.#used.has(claims.id)) return "bad";
    this.#used.set(claims.id, claims.expiresAt + SERVER_PASS_CLOCK_SLACK_MS);
    return claims;
  }

  async #check(pass: string, now: number): Promise<ServerPassClaims | null> {
    return this.#key && readServerPass(pass, { key: this.#key, server: this.id, now });
  }

  /** A good pass that ran out may mean that this machine's clock is wrong, which nothing else would show. */
  async #sayIfLate(pass: string, now: number): Promise<void> {
    if (!this.options.log || now - this.#saidLateAt < LATE_LOG_MS) return;
    const claims = await this.#check(pass, 0);
    if (!claims || claims.expiresAt + SERVER_PASS_CLOCK_SLACK_MS > now) return;
    this.#saidLateAt = now;
    const minutes = Math.round((now - claims.expiresAt) / 60_000);
    this.options.log(`A player's pass ran out ${minutes} minutes ago by this machine's clock. Is its clock right?`);
  }

  /** Players who come together wait for the same answer. The key that was there stays when there is no new one. */
  #fetchKey(now: number): Promise<void> {
    if (this.#asking) return this.#asking;
    if (now - this.#askedAt < KEY_RETRY_MS) return Promise.resolve();
    this.#askedAt = now;
    this.#asking = this.#ask().finally(() => {
      this.#asking = null;
    });
    return this.#asking;
  }

  async #ask(): Promise<void> {
    const { service, log } = this.options;
    if (!service) return;
    try {
      const answer = await (this.options.fetch ?? fetch)(`${service}${SERVER_PASS_KEY_PATH}`, {
        signal: AbortSignal.timeout(KEY_TIMEOUT_MS),
      });
      const key = answer.ok ? await serverPassKey(await answer.json()) : null;
      if (!key) throw new Error(`it answered ${answer.status} without a key`);
      this.#key = key;
    } catch (error) {
      log?.(`The official service, which confirms codes and accounts, could not be asked: ${String(error)}`);
    }
  }
}
