/**
 * The one music volume every slider shows and moves (the music player, the Extras Music tab): a store with a single source of
 * truth, so two surfaces on screen at once cannot drift. In the Windows app the volume is the game's own entry in the Windows
 * volume mixer (read now, then followed through the shell's change events, except while a slider is in the hand or its last
 * change is still on its way); elsewhere it is the `musicVolume` setting, heard as the slider moves and saved when it is let go.
 *
 * A surface `subscribe`s for as long as it shows a slider and gets its own `VolumeSurface` handle (the mixer is followed while
 * any handle is open). A drag belongs to the handle that started it: `begin()` / `change(volume)` claim the store and are
 * refused (return false) while another handle holds it, and only the owner's `commit()` (saved on release) or `cancel()`
 * (what was heard goes back to what was saved) end it. Closing the owner's handle mid-drag cancels the drag even while other
 * surfaces stay subscribed, so a screen closing never leaves an unsaved volume playing or the store stuck dragging. A step or
 * a tap-to-set (`step`, `slide(share, true)`) is a one-shot commit and is refused only while another handle is mid-drag.
 *
 * In the Windows app a drag writes the mixer on every move, so the volume from when the drag began is kept and a cancel (or
 * the owner closing) writes it back through the same write queue. A mixer change from outside during a drag is ignored, and
 * the cancel puts the begin volume back over it. Every asynchronous mixer read is fenced by a version that a write, a mixer
 * event, a drag claim and the last surface closing all bump, so a read that resolves after any of them is dropped.
 */
import { appSession } from "../session.js";
import { clampMusicVolume } from "../settings.js";
import {
  followsWindowsMixer,
  knownMixerVolume,
  onMixerChange,
  readMixerVolume,
  writeMixerVolume,
} from "../platform/app-volume.js";
import { steppedVolume, volumeAtTrack } from "../view/music-player.js";

/** How long after the player's own write the mixer's echo of it can still be expected, ms. */
const MIXER_ECHO_MS = 1000;

/** One surface's handle on the shared volume. */
export class VolumeSurface {
  readonly #store: MusicVolumeStore;
  #open = true;

  /** @internal Made by `MusicVolumeStore.subscribe`. */
  constructor(store: MusicVolumeStore) {
    this.#store = store;
  }

  /** The volume shown, 0 to 100. */
  get value(): number {
    return this.#store.value;
  }

  /** This surface has the slider in the hand. */
  get dragging(): boolean {
    return this.#store.ownedBy(this);
  }

  /** The slider was taken. False when another surface holds it (or this handle is closed). */
  begin(): boolean {
    return this.#open && this.#store.claim(this);
  }

  /** The slider moved: heard now, not saved. False when another surface holds the drag. */
  change(volume: number): boolean {
    return this.#open && this.#store.move(this, volume);
  }

  /** The slider was let go (at `volume`, else where it is): saved. False when another surface holds the drag. */
  commit(volume?: number): boolean {
    return this.#open && this.#store.save(this, volume);
  }

  /** This surface's drag is dropped: what was heard goes back to what was saved. A no-op for a non-owner. */
  cancel(): void {
    this.#store.drop(this);
  }

  /** The slider's minus (-1) or plus (1): saved. */
  step(direction: -1 | 1): boolean {
    return this.commit(steppedVolume(this.#store.value, direction));
  }

  /** A press or drag along a track `share` (0 to 1) of the way; `commit` is the release. */
  slide(share: number, commit: boolean): boolean {
    const volume = volumeAtTrack(share, { x: 0, width: 1 });
    return commit ? this.commit(volume) : this.change(volume);
  }

  /** Stops listening (idempotent); an owner's drag is cancelled first. */
  close(): void {
    if (!this.#open) return;
    this.#open = false;
    this.#store.release(this);
  }
}

export class MusicVolumeStore {
  readonly #surfaces = new Map<VolumeSurface, () => void>();
  #volume = 100;
  /** The values this store wrote to the mixer that its echo has not yet confirmed, with when each was written. */
  #echoes: { readonly volume: number; readonly at: number }[] = [];
  #owner: VolumeSurface | null = null;
  /** The volume when the current drag was claimed: what a cancel goes back to in the Windows app. */
  #beginVolume = 100;
  /** Bumped by anything that makes a pending mixer read stale. */
  #version = 0;
  #off: (() => void) | null = null;

  /** The volume shown, 0 to 100. */
  get value(): number {
    return this.#volume;
  }

  /** Some surface has the slider in the hand. */
  get dragging(): boolean {
    return this.#owner !== null;
  }

  /** Opens a surface: `listener` is called whenever the shown volume changes. The first one reads the volume and follows the mixer. */
  subscribe(listener: () => void): VolumeSurface {
    const surface = new VolumeSurface(this);
    this.#surfaces.set(surface, listener);
    if (this.#surfaces.size === 1) this.#start();
    return surface;
  }

  /** @internal */
  ownedBy(surface: VolumeSurface): boolean {
    return this.#owner === surface;
  }

  /** @internal */
  claim(surface: VolumeSurface): boolean {
    if (!this.#surfaces.has(surface)) return false;
    if (this.#owner !== null && this.#owner !== surface) return false;
    if (this.#owner === null) {
      this.#owner = surface;
      this.#beginVolume = this.#volume;
      this.#version++;
    }
    return true;
  }

  /** @internal */
  move(surface: VolumeSurface, volume: number): boolean {
    if (!this.claim(surface)) return false;
    this.#apply(volume, false);
    return true;
  }

  /** @internal */
  save(surface: VolumeSurface, volume: number = this.#volume): boolean {
    if (!this.#surfaces.has(surface)) return false;
    if (this.#owner !== null && this.#owner !== surface) return false;
    this.#owner = null;
    this.#apply(volume, true);
    return true;
  }

  /** @internal */
  drop(surface: VolumeSurface): void {
    if (this.#owner !== surface) return;
    this.#owner = null;
    const session = appSession();
    if (followsWindowsMixer()) {
      // The drag wrote every move to the mixer, so the mixer must be written back too, not merely read.
      this.#volume = this.#beginVolume;
      this.#wrote(this.#volume);
      writeMixerVolume(this.#volume);
    } else {
      this.#volume = clampMusicVolume(session.settings.musicVolume);
      session.music?.syncSettings(session.settings);
    }
    this.#notify();
  }

  /** @internal */
  release(surface: VolumeSurface): void {
    this.drop(surface);
    this.#surfaces.delete(surface);
    if (this.#surfaces.size === 0) {
      this.#off?.();
      this.#off = null;
      this.#version++;
    }
  }

  #start(): void {
    const mixer = followsWindowsMixer();
    this.#volume = clampMusicVolume(mixer ? (knownMixerVolume() ?? 100) : appSession().settings.musicVolume);
    if (!mixer) return;
    const show = (read: number | null): void => {
      if (this.#surfaces.size === 0 || read === null || this.#owner !== null) return;
      // The echo is taken (and so used up) even when it matches what is shown, so it cannot swallow a later change.
      if (this.#isEcho(read) || read === this.#volume) return;
      this.#volume = read;
      this.#notify();
    };
    const token = ++this.#version;
    void readMixerVolume().then((read) => {
      if (token === this.#version) show(read);
    });
    this.#off = onMixerChange(({ volume }) => {
      this.#version++;
      show(volume);
    });
  }

  /** Notes a write to the mixer: its echo is expected, and any read still on its way is now stale. */
  #wrote(volume: number): void {
    this.#version++;
    // The mixer reports a value once however often it was written, so a repeat is one expected echo.
    this.#echoes = this.#echoes.filter((echo) => echo.volume !== volume);
    this.#echoes.push({ volume, at: Date.now() });
  }

  /**
   * Whether a mixer notification is the echo of one of this store's own recent writes: only the exact value written, within
   * the window, and a match clears that expectation and every older one. Any other value is a genuine change from outside
   * and is shown, even a moment after a write (the watcher sends only on a change, so dropping it would leave the slider
   * wrong until the next one).
   */
  #isEcho(volume: number): boolean {
    const now = Date.now();
    this.#echoes = this.#echoes.filter((echo) => now - echo.at < MIXER_ECHO_MS);
    const at = this.#echoes.findIndex((echo) => echo.volume === volume);
    if (at < 0) return false;
    this.#echoes.splice(0, at + 1);
    return true;
  }

  /** Heard now; saved only when `save`. The mixer is the Windows app's own slider. */
  #apply(volume: number, save: boolean): void {
    const session = appSession();
    this.#volume = clampMusicVolume(volume);
    if (followsWindowsMixer()) {
      this.#wrote(this.#volume);
      writeMixerVolume(this.#volume);
    } else {
      const next = { ...session.settings, musicVolume: this.#volume };
      session.music?.syncSettings(next);
      if (save) session.settings = next;
    }
    this.#notify();
  }

  #notify(): void {
    for (const listener of [...this.#surfaces.values()]) listener();
  }
}

/** The one store the app's sliders share. */
export const musicVolume = new MusicVolumeStore();
