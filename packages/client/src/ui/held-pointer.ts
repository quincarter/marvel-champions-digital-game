/**
 * One press followed after it has left the control it began on: an arrow pulled from a hero (`scenes/board/drag-aim.ts`)
 * or a card pulled from the hand (`scenes/board/hand-drag.ts`). It says when the press came to an end the player did not
 * choose: a second finger, a window that lost focus, or a lift nobody saw.
 */

import type Phaser from "phaser";

export class HeldPointer {
  readonly pointer: Phaser.Input.Pointer;
  readonly #downTime: number;
  readonly #onLost: () => void;

  constructor(pointer: Phaser.Input.Pointer, onLost: () => void) {
    this.pointer = pointer;
    this.#downTime = pointer.downTime;
    this.#onLost = onLost;
    // A second finger may never reach the game (it follows one touch), and a lost window lifts nothing.
    globalThis.window?.addEventListener("touchstart", this.#secondTouch, true);
    globalThis.window?.addEventListener("blur", onLost);
  }

  /** The press is over, though no lift was heard. Asked once a frame. */
  get lost(): boolean {
    return !this.pointer.isDown || this.pointer.downTime !== this.#downTime;
  }

  release(): void {
    globalThis.window?.removeEventListener("touchstart", this.#secondTouch, true);
    globalThis.window?.removeEventListener("blur", this.#onLost);
  }

  readonly #secondTouch = (event: TouchEvent): void => {
    if (event.touches.length > 1) this.#onLost();
  };
}
