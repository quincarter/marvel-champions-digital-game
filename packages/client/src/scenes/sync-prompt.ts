/**
 * Device sync's watcher (issue #276, step 2), running for the whole session from Boot and drawing nothing but one
 * line of text while it has something to say:
 *  - a game both devices changed: it opens `scenes/sync-conflict.ts` over whatever screen is up, one game at a time,
 *    and the next when that is answered;
 *  - Continue waiting on the check for newer saves: "Checking your other devices…" once it takes longer than a beat.
 * The line takes no input, so it is a chrome scene (`CHROME_SCENES`). It is drawn as an `mc-toast` in the chrome layer
 * (`ui/toast-state.ts`).
 */
import { t } from "../i18n/translate.js";
import Phaser from "phaser";
import { syncService } from "../sync/sync-wiring.js";
import type { PendingConflict } from "../sync/sync-service.js";
import type { SyncConflictSceneData } from "./sync-conflict.js";
import { setToasts } from "../ui/toast-state.js";
import { SCENES } from "./keys.js";
import { CONFLICT_CLOSED } from "../view/sync-model.js";

/** How long Continue may wait before the line shows: a quick check should not flash text. */
export const CHECKING_DELAY_MS = 300;
const SOURCE = "sync-prompt";
export const checkingText = (): string => t("sync.checkingText");

export class SyncPromptScene extends Phaser.Scene {
  #queue: PendingConflict[] = [];
  #line = false;
  #timer: Phaser.Time.TimerEvent | null = null;
  #checking = false;
  /** A prompt has been launched and has not closed yet (it may still be loading, so `isActive` can't say). */
  #open = false;

  constructor() {
    super(SCENES.syncPrompt);
  }

  create(): void {
    this.#queue = [];
    const service = syncService();
    const stopConflicts = service.onConflict((pending) => {
      this.#queue.push(pending);
      this.#openNext();
    });
    const stopChecking = service.onResumeChecking((checking) => this.#setChecking(checking));
    // The overlay says so when it closes (it may still be loading when launched, so its events can't be waited on).
    const onClosed = (): void => {
      this.#open = false;
      this.time.delayedCall(0, () => this.#openNext());
    };
    this.game.events.on(CONFLICT_CLOSED, onClosed);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stopConflicts();
      stopChecking();
      this.game.events.off(CONFLICT_CLOSED, onClosed);
      setToasts(SOURCE, []);
    });
  }

  #setChecking(checking: boolean): void {
    this.#checking = checking;
    this.#timer?.remove(false);
    this.#timer = null;
    if (!checking) {
      this.#line = false;
      setToasts(SOURCE, []);
      return;
    }
    this.#timer = this.time.delayedCall(CHECKING_DELAY_MS, () => {
      this.#timer = null;
      if (!this.#checking || this.#line) return;
      this.#line = true;
      // Along the bottom edge, centred, on an ink ground.
      setToasts(SOURCE, [
        {
          key: SOURCE,
          variant: "line",
          box: { x: 0, y: 0, width: 0, height: 0 },
          anchor: "bottom-center",
          bottom: 24,
          alpha: 1,
          dx: 0,
          dy: 0,
          text: checkingText(),
        },
      ]);
    });
  }

  #openNext(): void {
    if (this.#open) return;
    const service = syncService();
    // A question already answered (unlink, or answered elsewhere) is no longer pending.
    while (this.#queue.length > 0 && !service.pendingConflicts().includes(this.#queue[0]!)) this.#queue.shift();
    const next = this.#queue.shift();
    if (!next) return;
    this.#open = true;
    this.scene.launch(SCENES.syncConflict, { pending: next } satisfies SyncConflictSceneData);
  }
}
