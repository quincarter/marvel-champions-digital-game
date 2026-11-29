/**
 * The "Building your stats" toast (#529): while older games have their card numbers filled in
 * (`progression/stats-backfill.ts`), a small ink panel at the bottom centre says how far it has got (12 of 40, 30%,
 * with a bar), that it can be closed and keeps going in the background, and, when it is done, that Your stats is up to
 * date. Its ✕ closes it for the rest of the run; a press elsewhere on the panel does nothing, and one beside it lands
 * on the screen underneath. The scene runs only while it shows; `main.ts` starts it when a run begins. It draws
 * nothing: it publishes the toast (`ui/toast-state.ts`) for `mc-toast` in the chrome layer.
 */
import Phaser from "phaser";
import type { BackfillToast } from "@mc/ui";
import { t } from "../i18n/translate.js";
import { backfillProgress, onBackfillProgress } from "../progression/stats-backfill.js";
import { setToasts } from "../ui/toast-state.js";
import {
  BACKFILL_DONE_HOLD_MS,
  backfillToastRect,
  backfillToastShows,
  backfillToastTextOf,
} from "../view/backfill-toast.js";
import { SCENES } from "./keys.js";

const SOURCE = "backfill-toast";

/** Closed by the player: not shown again until the next launch's run. */
let dismissed = false;

export const backfillToastDismissed = (): boolean => dismissed;

export class BackfillToastScene extends Phaser.Scene {
  #off: (() => void) | null = null;

  constructor() {
    super(SCENES.backfillToast);
  }

  create(): void {
    this.#off = onBackfillProgress((progress) => {
      if (!backfillToastShows(progress)) {
        this.scene.stop();
        return;
      }
      this.#publish();
      if (!progress.running) this.time.delayedCall(BACKFILL_DONE_HOLD_MS, () => this.scene.stop());
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#off?.();
      this.#off = null;
      setToasts(SOURCE, []);
    });
    this.#publish();
  }

  /** A resize moves the panel: it is placed again each frame (an unchanged toast costs nothing). */
  override update(): void {
    this.#publish();
  }

  /** The ✕, and X on the Title (the Title's route hands it here while the toast shows). */
  dismiss(): void {
    dismissed = true;
    this.scene.stop();
  }

  #publish(): void {
    const { width, height } = this.scale.gameSize;
    const text = backfillToastTextOf(backfillProgress());
    const toast: BackfillToast = {
      key: SOURCE,
      variant: "backfill",
      box: backfillToastRect(width, height),
      alpha: 1,
      dx: 0,
      dy: 0,
      // The panel takes a press on itself, so one meant for it never reaches what it covers (the rank badge).
      shield: true,
      title: text.title,
      count: text.count,
      fraction: text.fraction,
      note: text.note,
      closeName: t("trophies.close"),
    };
    setToasts(SOURCE, [toast], (_key, action) => {
      if (action === "dismiss") this.dismiss();
    });
  }
}
