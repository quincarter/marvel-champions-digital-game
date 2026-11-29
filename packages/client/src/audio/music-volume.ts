/**
 * The one music volume every slider shows and moves (the music player, the Extras Music tab, the now-playing panel): a store
 * with a single source of truth, so two surfaces on screen at once cannot drift. In the Windows app the volume is the game's own
 * entry in the Windows volume mixer (read now, then followed through the shell's change events, except while the slider is in
 * the hand or its last change is still on its way); elsewhere it is the `musicVolume` setting, heard as the slider moves and
 * saved when it is let go.
 *
 * A surface `subscribe`s for as long as it shows a slider (the mixer is followed while anyone is subscribed) and drives it
 * with one contract: `begin()` when the slider is taken, `change(volume)` as it moves (heard, not saved), then `commit()` on
 * release (saved) or `cancel()` (the drag is dropped: what was heard goes back to what was saved). A last unsubscribe
 * during a drag cancels it, so a screen closing mid-drag never leaves an unsaved volume playing.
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

/** How long after the player's own change the mixer's echo is ignored, ms. */
const MIXER_ECHO_MS = 1000;

export class MusicVolumeStore {
  readonly #listeners = new Set<() => void>();
  #volume = 100;
  #changedAt = 0;
  #dragging = false;
  #off: (() => void) | null = null;

  /** The volume shown, 0 to 100. */
  get value(): number {
    return this.#volume;
  }

  /** The slider is in the hand. */
  get dragging(): boolean {
    return this.#dragging;
  }

  /** Calls `listener` whenever the shown volume changes; returns the unsubscribe. The first subscriber reads the volume and follows the mixer. */
  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    if (this.#listeners.size === 1) this.#open();
    let live = true;
    return () => {
      if (!live) return;
      live = false;
      this.#listeners.delete(listener);
      if (this.#listeners.size === 0) this.#close();
    };
  }

  /** The slider was taken. */
  begin(): void {
    this.#dragging = true;
  }

  /** The slider moved: heard now, not saved. */
  change(volume: number): void {
    this.#dragging = true;
    this.#apply(volume, false);
  }

  /** The slider was let go (at `volume`, else where it is): saved. */
  commit(volume: number = this.#volume): void {
    this.#dragging = false;
    this.#apply(volume, true);
  }

  /** The drag is dropped: what was heard goes back to what was saved (or to the mixer's own level). */
  cancel(): void {
    if (!this.#dragging) return;
    this.#dragging = false;
    const session = appSession();
    if (followsWindowsMixer()) {
      this.#volume = clampMusicVolume(knownMixerVolume() ?? this.#volume);
    } else {
      this.#volume = clampMusicVolume(session.settings.musicVolume);
      session.music?.syncSettings(session.settings);
    }
    this.#notify();
  }

  /** The slider's minus (-1) or plus (1): saved. */
  step(direction: -1 | 1): void {
    this.commit(steppedVolume(this.#volume, direction));
  }

  /** A press or drag along a track `share` (0 to 1) of the way; `commit` is the release. */
  slide(share: number, commit: boolean): void {
    const volume = volumeAtTrack(share, { x: 0, width: 1 });
    if (commit) this.commit(volume);
    else this.change(volume);
  }

  #open(): void {
    const mixer = followsWindowsMixer();
    this.#volume = clampMusicVolume(mixer ? (knownMixerVolume() ?? 100) : appSession().settings.musicVolume);
    if (!mixer) return;
    const show = (read: number | null): void => {
      if (this.#listeners.size === 0 || read === null || read === this.#volume || this.#dragging) return;
      if (Date.now() - this.#changedAt < MIXER_ECHO_MS) return;
      this.#volume = read;
      this.#notify();
    };
    void readMixerVolume().then(show);
    this.#off = onMixerChange(({ volume }) => show(volume));
  }

  #close(): void {
    this.#off?.();
    this.#off = null;
    this.cancel();
  }

  /** Heard now; saved only when `save`. The mixer is the Windows app's own slider. */
  #apply(volume: number, save: boolean): void {
    const session = appSession();
    this.#volume = clampMusicVolume(volume);
    if (followsWindowsMixer()) {
      this.#changedAt = Date.now();
      writeMixerVolume(this.#volume);
    } else {
      const next = { ...session.settings, musicVolume: this.#volume };
      session.music?.syncSettings(next);
      if (save) session.settings = next;
    }
    this.#notify();
  }

  #notify(): void {
    for (const listener of [...this.#listeners]) listener();
  }
}

/** The one store the app's sliders share. */
export const musicVolume = new MusicVolumeStore();
