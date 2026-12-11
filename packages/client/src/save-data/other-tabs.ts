/**
 * The app's other open tabs, and an import in one of them (PR #1447 review). Every tab holds its own copies of the settings,
 * unlocks and the rest, read before the import, so the tab that imports tells the others as it finishes: each seals its
 * `mc-*` writes and reloads, a game on its table included (its save was replaced under it). Only storage another tab
 * writes in the moment before the word reaches it is out of reach.
 *
 * One channel object sends and listens, so a tab never hears itself. Two tabs importing at once take turns on the sync lock,
 * and the second may get it while it is already leaving for the first's reload: `begin` refuses it then, so an import is
 * never cut off half way. Where there is no `BroadcastChannel` nothing is sent or heard.
 */
import { sealSaveDataStorage, type SealedStorage } from "./storage-seal.js";

const CHANNEL = "mc-save-data-replaced";

export interface ChannelLike {
  onmessage: ((event: MessageEvent) => void) | null;
  postMessage(message: unknown): void;
}

export interface OtherTabsDeps {
  /** Null where the browser has no such channel. */
  readonly open: () => ChannelLike | null;
  readonly seal: () => SealedStorage;
  readonly reload: () => void;
}

function openChannel(): ChannelLike | null {
  try {
    return typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(CHANNEL);
  } catch {
    return null;
  }
}

export class OtherTabs {
  readonly #deps: OtherTabsDeps;
  #channel: ChannelLike | null = null;
  #importing = false;
  #leaving = false;

  constructor(deps: OtherTabsDeps) {
    this.#deps = deps;
  }

  /** Starts hearing the other tabs' imports. Once; a later call does nothing. */
  listen(): void {
    if (this.#channel) return;
    this.#channel = this.#deps.open();
    if (this.#channel) this.#channel.onmessage = () => this.#replacedElsewhere();
  }

  /** This tab's import is about to write. False: the page is already reloading for another tab's, so it must not. */
  begin(): boolean {
    if (this.#leaving) return false;
    this.#importing = true;
    return true;
  }

  /** The import failed, or the page did not reload after it: other tabs' imports are heard again. */
  failed(): void {
    this.#importing = false;
  }

  /** The import is in: every other tab reloads. */
  announce(): void {
    this.listen();
    try {
      this.#channel?.postMessage("replaced");
    } catch {
      // Best effort: the import stands, and the other tabs are as they were.
    }
  }

  #replacedElsewhere(): void {
    // This tab's own import replaces that data in turn, and reloads every tab when it is done.
    if (this.#importing || this.#leaving) return;
    this.#leaving = true;
    const sealed = this.#deps.seal();
    try {
      this.#deps.reload();
    } catch {
      sealed.release();
      this.#leaving = false;
    }
  }
}

export const otherTabs = new OtherTabs({
  open: openChannel,
  seal: () => sealSaveDataStorage(),
  reload: () => location.reload(),
});
