/**
 * The Title's state: what it learns after it is drawn, and holds between redraws. Saved games (Continue and the list), the
 * update state (a newer release, a downloaded update waiting on a restart, the Steam script's record), the web game's
 * old-save notice, the latest release the news bar names and how many rooms are live.
 *
 * Every fact is a signal, so a page reads them and redraws when one changes (`read()` touches them all, for a watcher that
 * wants "anything changed"). The store knows no scene: `live` says whether the screen is still up (an answer that lands after
 * it left changes nothing), and `start` takes the way to register a teardown. Timers are browser timers, not Phaser clock events,
 * so the Title can rest and the loop can sleep on it (`router/loop-rest.ts`).
 */
import { artLanguageNow } from "../../art/art-source.js";
import type { SaveMeta } from "../../engine/game-storage.js";
import { onArtChange, onLanguageChange } from "../../language-change.js";
import { fetchListedRooms } from "../../platform/live-servers.js";
import { oldSaveNoticeWanted } from "../../platform/old-save-notice.js";
import { detectPlatform } from "../../platform/platform.js";
import { lastUpdateFailed, readyUpdateVersion, selfUpdateInfo, type SelfUpdate } from "../../platform/self-update.js";
import { onSteamInstallChange, steamInstall, type SteamInstall } from "../../platform/steam-install.js";
import { fetchUpdateMedia, updateMediaStatus } from "../../platform/update-media.js";
import { checkForUpdate, latestReleaseVersion, type AvailableUpdate } from "../../platform/update-check.js";
import { dismissedUpdateVersion, isUpdateDismissed } from "../../platform/update-dismissal.js";
import { appSession } from "../../session.js";
import { shouldShowGamesList } from "../../view/games-list-model.js";
import { mediaOffer, type MediaOffer } from "../../view/media-offer.js";
import { RELEASE_NOTICE_FOLLOW_LATEST, RELEASE_NOTICE_VERSION, noticeVersionOf } from "../../view/release-notice.js";
import { loadMediaStore, mediaStoreNow } from "./media-store-loader.js";
import { state, watch } from "./signals.js";

/** How long the saves read may take before the Title says it has not loaded (#871). A slow phone reads well inside it. */
const SAVES_STUCK_MS = 8000;
/** How long the media banner waits to hear whether an update is on offer. */
const UPDATE_ANSWER_MS = 5000;
/** How often the Title asks whether a background update download has finished (`checkReady`). */
const READY_CHECK_MS = 2000;

export class TitleStore {
  readonly #continuable = state<SaveMeta | null>(null);
  readonly #games = state<readonly SaveMeta[]>([]);
  readonly #savesStuck = state(false);
  readonly #removing = state<string | null>(null);
  readonly #removeBusy = state(false);
  readonly #removeError = state<string | null>(null);
  readonly #update = state<AvailableUpdate | null>(null);
  readonly #oldSave = state(false);
  readonly #steam = state<SteamInstall | null>(null);
  readonly #selfUpdate = state<SelfUpdate | null>(null);
  readonly #readyVersion = state<string | null>(null);
  readonly #readyDismissed = state<string | null>(null);
  readonly #updateFailed = state(false);
  #mediaHeld = false;
  readonly #media = state<MediaOffer | null>(null);
  readonly #noticeVersion = state(RELEASE_NOTICE_VERSION);
  readonly #liveCount = state<number | null>(null);
  #liveAsked = false;
  /** Saves reads started, across visits: only the newest one's answer is used. */
  static #savesRead = 0;
  readonly #live: () => boolean;

  /** `live` is whether the screen is still up; an answer that arrives after it left is dropped. */
  constructor(live: () => boolean) {
    this.#live = live;
  }

  /** The game in progress when the screen opened, if any: looked up asynchronously, the screen draws without it first. */
  get continuable(): SaveMeta | null {
    return this.#continuable.get();
  }
  set continuable(value: SaveMeta | null) {
    this.#continuable.set(value);
  }
  /** Every game in progress (several can be, #276), newest first, without guided lesson saves. */
  get games(): readonly SaveMeta[] {
    return this.#games.get();
  }
  set games(value: readonly SaveMeta[]) {
    this.#games.set(value);
  }
  /** The saved games could not be read: the read failed, or is still pending `SAVES_STUCK_MS` in (iOS, #871). */
  get savesStuck(): boolean {
    return this.#savesStuck.get();
  }
  set savesStuck(value: boolean) {
    this.#savesStuck.set(value);
  }
  /** The game the list is asking "Remove this game?" about, or null while it lists. */
  get removing(): string | null {
    return this.#removing.get();
  }
  set removing(value: string | null) {
    this.#removing.set(value);
  }
  get removeBusy(): boolean {
    return this.#removeBusy.get();
  }
  set removeBusy(value: boolean) {
    this.#removeBusy.set(value);
  }
  /** Why the last Remove failed, shown in the question until it is answered again. */
  get removeError(): string | null {
    return this.#removeError.get();
  }
  set removeError(value: string | null) {
    this.#removeError.set(value);
  }
  /** A newer release with an installer for this platform (native apps only), once GitHub has answered. */
  get update(): AvailableUpdate | null {
    return this.#update.get();
  }
  set update(value: AvailableUpdate | null) {
    this.#update.set(value);
  }
  /** The web game's "Looking for your old save?" banner, until it is closed. */
  get oldSave(): boolean {
    return this.#oldSave.get();
  }
  set oldSave(value: boolean) {
    this.#oldSave.set(value);
  }
  /** The Install for Steam script's record of this install, once read. */
  get steam(): SteamInstall | null {
    return this.#steam.get();
  }
  set steam(value: SteamInstall | null) {
    this.#steam.set(value);
  }
  /** Whether this install updates itself, once the shell has said. */
  get selfUpdate(): SelfUpdate | null {
    return this.#selfUpdate.get();
  }
  set selfUpdate(value: SelfUpdate | null) {
    this.#selfUpdate.set(value);
  }
  /** A downloaded update waiting for the game to restart (or, for the Steam script, to quit), by its version. */
  get readyVersion(): string | null {
    return this.#readyVersion.get();
  }
  set readyVersion(value: string | null) {
    this.#readyVersion.set(value);
  }
  /** The ready version whose banner the player closed this visit: the recheck must not bring it back. */
  get readyDismissed(): string | null {
    return this.#readyDismissed.get();
  }
  set readyDismissed(value: string | null) {
    this.#readyDismissed.set(value);
  }
  /** The last update was downloaded and the game quit for it, but it did not install (the old game started again). */
  get updateFailed(): boolean {
    return this.#updateFailed.get();
  }
  set updateFailed(value: boolean) {
    this.#updateFailed.set(value);
  }
  /** Media to download, or waiting for Wi-Fi (installed app), as `checkMedia` last found it. */
  get media(): MediaOffer | null {
    return this.#media.get();
  }
  set media(value: MediaOffer | null) {
    this.#media.set(value);
  }
  /** The release the news bar names: the pinned one until GitHub names the latest. */
  get noticeVersion(): string {
    return this.#noticeVersion.get();
  }
  set noticeVersion(value: string) {
    this.#noticeVersion.set(value);
  }
  /** How many public rooms were live when the Title opened (one fetch, never polled), or null before an answer. */
  get liveCount(): number | null {
    return this.#liveCount.get();
  }
  set liveCount(value: number | null) {
    this.#liveCount.set(value);
  }

  /** Touches every fact, so a watcher over this read hears any of them change. */
  read(): readonly unknown[] {
    return [
      this.continuable,
      this.games,
      this.savesStuck,
      this.removing,
      this.removeBusy,
      this.removeError,
      this.update,
      this.oldSave,
      this.steam,
      this.selfUpdate,
      this.readyVersion,
      this.readyDismissed,
      this.updateFailed,
      this.media,
      this.noticeVersion,
      this.liveCount,
    ];
  }

  /** State from a previous visit must not survive into this one (the Title scene instance is reused). */
  reset(): void {
    this.continuable = null;
    this.games = [];
    this.removing = null;
    this.removeBusy = false;
    this.removeError = null;
    this.savesStuck = false;
    this.readyDismissed = null;
    this.#mediaHeld = false;
    this.media = null;
    this.oldSave = oldSaveNoticeWanted(detectPlatform());
  }

  /** The games the list shows: all of them, or none when Continue already is the only one (`shouldShowGamesList`). */
  listed(): readonly SaveMeta[] {
    return shouldShowGamesList(
      this.games.map((save) => save.id),
      this.continuable?.id ?? null,
    )
      ? this.games
      : [];
  }

  /**
   * Reads the newest game (Continue) and every game in progress (the list) again. Only the newest read counts: an older one
   * that lands late, or one from an earlier visit, changes nothing. A read that fails, or is still the newest and pending
   * after `SAVES_STUCK_MS`, puts up the Reload banner (#871) rather than a menu with no games on it that looks normal; a
   * read that works takes it down.
   */
  async refreshSaves(): Promise<void> {
    const read = ++TitleStore.#savesRead;
    let settled = false;
    const stuck = globalThis.setTimeout(() => {
      if (settled || read !== TitleStore.#savesRead || this.savesStuck || !this.#live()) return;
      this.savesStuck = true;
    }, SAVES_STUCK_MS);
    const { latest, games, failed } = await appSession().store.titleSaves();
    settled = true;
    globalThis.clearTimeout(stuck);
    if (read !== TitleStore.#savesRead || !this.#live()) return;
    this.continuable = latest;
    this.games = games;
    // Nor may the media banner slip under a finger on its way to Reload.
    if (this.savesStuck && !failed) this.holdMedia();
    this.savesStuck = failed;
    // A game asked about that has since gone (synced away, removed on another screen): drop the question.
    if (this.removing !== null && !games.some((save) => save.id === this.removing)) this.removing = null;
  }

  /** "Remove" confirmed: the game is retired (counts as played, cannot be resumed) and the list reads again. */
  async removeGame(id: string): Promise<void> {
    if (this.removeBusy) return;
    // Drawn unavailable while the write is in flight, so a second tap cannot ask twice.
    this.removeBusy = true;
    this.removeError = null;
    try {
      await appSession().store.retireSave(id);
      this.removing = null;
    } catch (cause) {
      this.removeError = `Could not remove it: ${cause instanceof Error ? cause.message : String(cause)}`;
    }
    this.removeBusy = false;
    if (!this.#live()) return;
    await this.refreshSaves();
  }

  /** Asks whether a downloaded update is waiting, and shows the banner for it (on arrival, and when the panel closes). */
  checkReady(): void {
    void readyUpdateVersion().then((downloaded) => {
      // The new version's media comes first (`platform/update-media.ts`): the banner asks for the restart once it is in.
      if (downloaded !== null) fetchUpdateMedia(downloaded, true);
      const ready = updateMediaStatus() === null ? downloaded : null;
      // A version closed this visit stays closed; a newer one that becomes ready shows.
      const version = ready === this.readyDismissed ? null : ready;
      if (version === this.readyVersion || !this.#live()) return;
      this.readyVersion = version;
    });
  }

  /** Reads the media offer again. It changes only with what it says, so a download's progress does not redraw the Title. */
  checkMedia(): void {
    const news = mediaOffer(mediaStoreNow(), artLanguageNow());
    const next = this.#mediaHeld && news?.kind !== "failed" && news?.kind !== "missing" ? null : news;
    if (JSON.stringify(next) !== JSON.stringify(this.media)) this.media = next;
  }

  /**
   * No media banner for the rest of this visit, except for a download that stops or a missing folder: the player
   * closed a banner, and another one in its place would take the second press of a double press as its own answer.
   */
  holdMedia(): void {
    this.#mediaHeld = true;
    this.media = null;
  }

  /** One fetch of the live rooms when the Online panel is first drawn, never polled; every failure is an empty answer. */
  askLive(): void {
    if (this.#liveAsked) return;
    this.#liveAsked = true;
    fetchListedRooms((rooms) => {
      if (rooms.length === 0 || !this.#live()) return;
      this.liveCount = rooms.length;
    });
  }

  /**
   * Starts every read the screen makes after it opens. The saves read is the scene's (it holds the fade for it). `onEnd`
   * registers a teardown to run when the screen goes (the subscription and the poll below).
   */
  start(onEnd: (teardown: () => void) => void): void {
    onEnd(
      onSteamInstallChange((install) => {
        if (!this.#live()) return;
        this.steam = install;
      }),
    );
    void steamInstall().then((install) => {
      if (!install || !this.#live()) return;
      this.steam = install;
    });
    void selfUpdateInfo().then((info) => {
      if (!info || !this.#live()) return;
      this.selfUpdate = info;
    });
    this.checkReady();
    // A download left going in the background can finish while the player stays here: ask again now and then, so the
    // banner turns to "restart to apply" without leaving the screen.
    if (detectPlatform() === "tauri") {
      const poll = globalThis.setInterval(() => this.checkReady(), READY_CHECK_MS);
      onEnd(() => globalThis.clearInterval(poll));
    }
    void lastUpdateFailed().then((failed) => {
      if (!failed || !this.#live()) return;
      this.updateFailed = true;
    });
    const updateAsked = checkForUpdate();
    void updateAsked.then((update) => {
      // A banner the player closed for this very release stays closed; a newer release brings it back.
      if (!update || !this.#live() || isUpdateDismissed(update.version, dismissedUpdateVersion())) return;
      this.update = update;
    });
    void loadMediaStore().then(async (store) => {
      if (!store) return;
      // An update on offer goes before the media. It must not take the banner from under a press meant for the media,
      // so the media waits for that answer, but not for long: with a poor connection there may be none.
      await Promise.race([updateAsked, new Promise((resolve) => globalThis.setTimeout(resolve, UPDATE_ANSWER_MS))]);
      if (!this.#live()) return;
      const check = (): void => this.checkMedia();
      onEnd(watch(() => mediaOffer(store, artLanguageNow()), check));
      onEnd(onLanguageChange(check));
      // Settings opened over the Title can turn the version 2 style on or off, which the offer follows.
      onEnd(onArtChange(check));
      check();
    });
    // The news bar names the latest release once GitHub has answered.
    if (RELEASE_NOTICE_FOLLOW_LATEST) {
      void latestReleaseVersion().then((latest) => {
        this.noticeVersion = noticeVersionOf(latest);
      });
    }
  }
}
