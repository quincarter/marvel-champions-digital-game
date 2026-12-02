/**
 * The filter chips' fold on Scenario select and Take your seats (`view/filters-layout.ts` has the rules): behind a
 * Filters button while a controller is in use or below the width breakpoint, opened and closed with Y (pad) or the
 * button. One per scene.
 */

import type Phaser from "phaser";
import { onInputDeviceChange, padInputTracked } from "../platform/input-device.js";
import { asHost, type ScreenHost } from "../services/screen-host.js";
import { appSession } from "../session.js";
import { filtersBehindButton } from "../view/filters-layout.js";
import { padModeFor } from "../view/pad-filters.js";

/** What a screen keeps between visits, so the chips come back open if they were left open (as Decks does). */
export interface FiltersMemory {
  opened: boolean;
}

export class PadFilters {
  #opened = false;
  #lastBehind: boolean | null = null;
  readonly #memory: FiltersMemory | undefined;

  /** `onChange`: pad mode began or ended, so the screen (a scene, or a routed page's host) redraws with or without the chips. */
  constructor(
    screen: Phaser.Scene | ScreenHost,
    onChange: () => void,
    private readonly breakpoint?: number,
    memory?: FiltersMemory,
  ) {
    this.#memory = memory;
    this.#opened = memory?.opened ?? false;
    const host = asHost(screen);
    let lastPad = this.padMode;
    const off = onInputDeviceChange(() => {
      const now = this.padMode;
      if (now === lastPad) return;
      lastPad = now;
      this.#set(false);
      if (host.alive()) onChange();
    });
    host.onEnd(off);
  }

  /** A controller is the input in use (the "Show hints for" setting can pin it). */
  get padMode(): boolean {
    return padModeFor(padInputTracked(), appSession().settings.glyphSource);
  }

  /** Whether the chips are behind the Filters button at this game width. Crossing the breakpoint shuts them again. */
  behindButton(gameWidth: number): boolean {
    const behind = filtersBehindButton(gameWidth, this.padMode, this.breakpoint);
    if (behind !== this.#lastBehind) {
      // The first look at a visit keeps what was remembered; a later crossing of the breakpoint shuts them.
      if (this.#lastBehind !== null) this.#set(false);
      this.#lastBehind = behind;
    }
    return behind;
  }

  /** Whether the chips are folded away right now: behind the button and not opened. */
  folded(gameWidth: number): boolean {
    return this.behindButton(gameWidth) && !this.#opened;
  }

  /** Opens the chips if folded, folds them if open. */
  toggle(): void {
    this.#set(!this.#opened);
  }

  open(): void {
    this.#set(true);
  }

  /** Back to folded (a new visit to the screen). */
  reset(): void {
    this.#set(false);
    this.#lastBehind = null;
  }

  #set(opened: boolean): void {
    this.#opened = opened;
    if (this.#memory) this.#memory.opened = opened;
  }
}
