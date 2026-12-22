/**
 * Looks for a newer release of the game than the one this server was built from (#1454), for the admin panel to tell its
 * owners. Only a server with an admin port has one, and only a release asks: a run from source ("dev") or a pre-release
 * (`1.9.0-dev`) has nothing to compare. A build made by hand counts as the release its package.json names.
 *
 * It asks GitHub for the latest release at the start and every 12 hours, and sends nothing about the server or its
 * players. Nothing depends on the answer, so a server with no internet runs as it always does: a question that fails
 * leaves no line in the log and is asked again after a few minutes, then ever less often.
 */
import type { AdminNewerVersion } from "@mc/room-admin/api";

const REPOSITORY = "quincarter/marvel-champions-digital-game";
/** GitHub's own "latest": the newest full release, never a draft or a pre-release. */
export const LATEST_RELEASE_URL = `https://api.github.com/repos/${REPOSITORY}/releases/latest`;
export const UPDATE_CHECK_MS = 12 * 60 * 60 * 1000;
/** The first wait after a question that failed, as when the machine starts before its network; each one doubles it. */
export const RETRY_MS = 5 * 60 * 1000;
/** A release's image is built after the release is published, so one this new is asked about again once the time is up. */
export const IMAGE_READY_MS = 60 * 60 * 1000;
const ANSWER_MS = 15_000;

const RELEASE = /^v?(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/;

/** A full release's three numbers, or null for anything else. */
function numbersOf(version: string): readonly number[] | null {
  const match = RELEASE.exec(version);
  return match && match.slice(1).map(Number);
}

/** Whether a server of this version can be compared with a release at all. */
export const isRelease = (version: string): boolean => numbersOf(version) !== null;

export function isNewer(version: string, than: string): boolean {
  const [a, b] = [numbersOf(version), numbersOf(than)];
  if (!a || !b) return false;
  const differs = a.findIndex((n, i) => n !== b[i]);
  return differs !== -1 && a[differs]! > b[differs]!;
}

export interface UpdateCheckOptions {
  /** The version this server runs. */
  readonly version: string;
  readonly fetch?: typeof fetch;
  readonly now?: () => number;
}

export class UpdateCheck {
  readonly #version: string;
  readonly #fetch: typeof fetch;
  readonly #now: () => number;
  #on = false;
  /** When the next question is due. One that was ended part way leaves it, so it is asked again at once. */
  #dueAt = 0;
  #failures = 0;
  #latest: string | null = null;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #asking: AbortController | null = null;

  constructor({ version, fetch: ask = fetch, now = Date.now }: UpdateCheckOptions) {
    this.#version = version;
    this.#fetch = ask;
    this.#now = now;
  }

  /** The newer release, as far as is known, or null: there is none, nobody could say, or the check is off. */
  get newer(): AdminNewerVersion | null {
    const latest = this.#latest;
    if (!this.#on || latest === null || !isNewer(latest, this.#version)) return null;
    return { version: latest, url: `https://github.com/${REPOSITORY}/releases/tag/v${latest}` };
  }

  /** Starts or stops checking. Turned on again, it asks when it would have. */
  turn(on: boolean): void {
    if (on === this.#on) return;
    this.#on = on;
    if (on) this.#schedule();
    else {
      clearTimeout(this.#timer);
      this.#asking?.abort();
      this.#asking = null;
    }
  }

  #schedule(): void {
    if (!isRelease(this.#version)) return;
    const wait = this.#dueAt - this.#now();
    // A clock set back must not put the next check off for longer than usual.
    this.#timer = setTimeout(() => void this.#ask(), Math.min(Math.max(wait, 0), UPDATE_CHECK_MS));
    // A server that is stopping does not wait for it.
    this.#timer.unref();
  }

  async #ask(): Promise<void> {
    const asking = new AbortController();
    this.#asking = asking;
    /** How long until the next question; null while this one has no answer. */
    let wait: number | null = null;
    try {
      const answer = await this.#fetch(LATEST_RELEASE_URL, {
        headers: { Accept: "application/vnd.github+json", "User-Agent": "mc-room-server" },
        signal: AbortSignal.any([asking.signal, AbortSignal.timeout(ANSWER_MS)]),
      });
      if (answer.ok) {
        wait = this.#take(await answer.json());
      } else await answer.body?.cancel();
    } catch {
      // No internet, or GitHub is not answering: what was known stays.
    }
    if (this.#asking !== asking) return;
    this.#asking = null;
    this.#failures = wait === null ? this.#failures + 1 : 0;
    this.#dueAt = this.#now() + (wait ?? Math.min(RETRY_MS * 2 ** (this.#failures - 1), UPDATE_CHECK_MS));
    this.#schedule();
  }

  /** Keeps the release an answer names, and says how long until the next question. */
  #take(answer: unknown): number {
    const { tag_name, draft, prerelease, published_at } = (answer ?? {}) as Record<string, unknown>;
    if (typeof tag_name !== "string" || !isRelease(tag_name) || draft === true || prerelease === true)
      return UPDATE_CHECK_MS;
    const published = typeof published_at === "string" ? Date.parse(published_at) : Number.NaN;
    const age = this.#now() - published;
    // One from the future means this machine's clock is behind, which says nothing about the image.
    if (age >= 0 && age < IMAGE_READY_MS) return IMAGE_READY_MS - age;
    this.#latest = tag_name.replace(/^v/, "");
    return UPDATE_CHECK_MS;
  }
}
