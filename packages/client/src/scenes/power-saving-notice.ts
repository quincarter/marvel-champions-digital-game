/**
 * The power saving notice: a short note that drops in over whatever screen is up when the device's power saving mode
 * turns on or off (`platform/power-saving.ts`), saying what the game changed. It looks like the music button's
 * "New song earned" notice, at the bottom of the screen.
 *
 * It runs for the whole session from Boot and takes no input, so it is chrome (`CHROME_SCENES`): it never covers a
 * search field or the Report button's slot. It draws nothing: it times the notice and publishes it
 * (`ui/toast-state.ts`) for `mc-toast` in the chrome layer.
 */
import Phaser from "phaser";
import type { NoticeToast } from "@mc/ui";
import { appSession } from "../session.js";
import { onPowerSavingChange, powerSavingState } from "../platform/power-saving.js";
import { setToasts } from "../ui/toast-state.js";
import { powerSavingNoticeOf } from "../view/power-saving-notice.js";
import { formFactorFor, type Rect } from "../view/layout.js";
import { SCENES } from "./keys.js";

/** How long a notice stays up, and how long it slides when motion is allowed. */
const HOLD_MS = 5000;
const SLIDE_MS = 260;
const SOURCE = "power-saving-notice";

export class PowerSavingNoticeScene extends Phaser.Scene {
  #showing = false;
  #unsubscribe: (() => void) | null = null;
  /** The notice's own tweens and timer, so a newer notice replaces them. */
  #tweens: Phaser.Tweens.Tween[] = [];
  #timer: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super(SCENES.powerSavingNotice);
  }

  create(): void {
    // Only the device's mode changing drops a notice in; the player's own Settings toggle needs none.
    this.#unsubscribe = onPowerSavingChange((state, change) => {
      if (change === "detected") this.show(state.detected);
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#unsubscribe?.();
      this.#remove();
    });
    // The mode may have been read before this scene existed (`?powersave=1`).
    if (powerSavingState().detected) this.show(true);
  }

  /** Read by the debug snapshot (`ui/debug-dump.ts`) and the e2e specs. */
  debugState(): Record<string, unknown> {
    return { showing: this.#showing, powerSaving: powerSavingState().detected };
  }

  #remove(): void {
    for (const tween of this.#tweens) tween.stop();
    this.#tweens = [];
    this.#timer?.remove(false);
    this.#timer = null;
    this.#showing = false;
    setToasts(SOURCE, []);
  }

  /** Drops the notice in for `on`, replacing one already up. */
  show(on: boolean): void {
    this.#remove();
    const { heading, body } = powerSavingNoticeOf(on, appSession().settings, powerSavingState().applied);
    const { width, height } = this.scale.gameSize;
    const formFactor = formFactorFor(width, height);
    const phone = formFactor === "phone" || formFactor === "phoneLandscape";
    // Along the bottom edge, clear of every screen's top bar and its Report and music buttons. It takes no input, so a
    // tap on whatever it covers still lands.
    const margin = phone ? 8 : 16;
    const boxWidth = phone ? width - 2 * margin : Math.min(420, width - 2 * margin);
    const rect: Rect = { x: (width - boxWidth) / 2, y: height - margin - 62, width: boxWidth, height: 62 };
    const publish = (dy: number): void => {
      const toast: NoticeToast = {
        key: SOURCE,
        variant: "notice",
        box: rect,
        alpha: 1,
        dx: 0,
        dy,
        heading,
        body,
        accent: on ? "caution" : "paper",
        icon: on ? "battery-low" : "battery-full",
        phone,
      };
      setToasts(SOURCE, [toast]);
    };
    this.#showing = true;
    const remove = (): void => {
      if (this.#showing) this.#remove();
    };
    if (appSession().settings.reducedMotion) {
      publish(0);
      this.#timer = this.time.delayedCall(HOLD_MS, remove);
      return;
    }
    const away = height - rect.y + 12;
    const state = { y: away };
    publish(away);
    this.#tweens.push(
      this.tweens.add({
        targets: state,
        y: 0,
        duration: SLIDE_MS,
        ease: "Back.easeOut",
        onUpdate: () => publish(state.y),
        onComplete: () => {
          this.#tweens.push(
            this.tweens.add({
              targets: state,
              y: away,
              delay: HOLD_MS,
              duration: SLIDE_MS,
              ease: "Quad.easeIn",
              onUpdate: () => publish(state.y),
              onComplete: remove,
            }),
          );
        },
      }),
    );
  }
}
