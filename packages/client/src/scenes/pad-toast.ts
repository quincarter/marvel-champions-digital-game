/**
 * The "Controller connected" / "Controller disconnected" toast (`docs/controller-support.md`, On-screen hints): an
 * ink panel with a paper border, a controller outline, one line of what happened and, on a connect, a Controls
 * button. It takes no focus and no pad input: only its own button (a pointer press) opens Controls. The scene runs
 * only while a toast shows and stops itself after; `scenes/pad-toast-watch.ts` starts it. It draws nothing: it times
 * the toast and publishes it (`ui/toast-state.ts`) for `mc-toast` in the chrome layer.
 */
import Phaser from "phaser";
import { overlays } from "../services/overlays.js";
import type { PadToast } from "@mc/ui";
import { appSession } from "../session.js";
import { setToasts } from "../ui/toast-state.js";
import { padToastFrameAt, padToastRect, type PadToastMessage } from "../view/pad-toast.js";
import { SCENES } from "./keys.js";

export interface PadToastSceneData {
  readonly message: PadToastMessage;
}

const SOURCE = "pad-toast";

export class PadToastScene extends Phaser.Scene {
  #message: PadToastMessage | null = null;
  #startedAt = 0;

  constructor() {
    super(SCENES.padToast);
  }

  init(data: PadToastSceneData): void {
    this.#message = data.message;
  }

  create(): void {
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setToasts(SOURCE, []));
    this.#startedAt = this.time.now;
    this.#publish(0, 0);
  }

  override update(time: number): void {
    const message = this.#message;
    if (!message) return;
    const frame = padToastFrameAt(time - this.#startedAt, message.holdMs, appSession().settings.reducedMotion);
    if (frame.done) {
      this.scene.stop();
      return;
    }
    this.#publish(frame.alpha, -frame.lift);
  }

  debugState(): Record<string, unknown> {
    return { message: this.#message, hasButton: this.#message?.controlsButton === true };
  }

  #openControls(): void {
    if (!this.#message?.controlsButton) return;
    this.scene.stop();
    // Through Settings, which holds the screen underneath while it and Controls are up (the Board and the routes
    // already block on Settings), and lands back on Settings when Controls closes.
    if (!this.scene.isActive(SCENES.controls)) overlays.openSettings({ openControls: true });
  }

  #publish(alpha: number, dy: number): void {
    const message = this.#message;
    if (!message) return;
    const { width, height } = this.scale.gameSize;
    const box = padToastRect(width, height, message.controlsButton);
    const toast: PadToast = {
      key: SOURCE,
      variant: "pad",
      box,
      alpha,
      dx: 0,
      dy,
      heading: message.heading,
      detail: message.detail ?? null,
      off: message.kind === "disconnected",
      button: message.controlsButton ? { label: "Controls", stacked: box.height > 64 } : null,
    };
    setToasts(SOURCE, [toast], (_key, action) => {
      if (action === "controls") this.#openControls();
    });
  }
}
