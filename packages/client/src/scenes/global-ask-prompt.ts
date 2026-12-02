/**
 * The one-time "Share your results?" question for the global win rates, launched over Title by
 * `maybeAskGlobalStats` (`scenes/global-ask-launch.ts`), which decides whether it is due.
 *
 * It says exactly what is sent and offers two buttons of equal weight: Share and No thanks. Neither is drawn as the
 * forward action and Start presses neither, so declining is as easy as accepting. Escape is No thanks. Either answer
 * is remembered at once through `global-stats/global-consent.ts` (Share by `turnOnGlobalStats` with the games already
 * finished, so they are never sent), and the question never comes again. The box is `mc-confirm-prompt` in the DOM
 * (`scenes/overlay/prompt-scene.ts`), a locked ink box: a tap beside it answers nothing.
 */
import { appSession } from "../session.js";
import { finishedIdsOf, turnOffGlobalStats, turnOnGlobalStats } from "../global-stats/global-consent.js";
import {
  GLOBAL_ASK_BODY,
  GLOBAL_ASK_BUTTONS,
  GLOBAL_ASK_TITLE,
  askAnswerAllowed,
  type GlobalAskAnswer,
} from "../view/global-ask.js";
import { SCENES } from "./keys.js";
import { PromptScene, type Prompt } from "./overlay/prompt-scene.js";

export class GlobalStatsPromptOverlay extends PromptScene {
  #answered = false;
  /** When the question opened (ms), so a stray press in its first moments is ignored. */
  #openedAt = 0;

  constructor() {
    super(SCENES.globalStatsPrompt);
  }

  create(): void {
    this.#answered = false;
    this.#openedAt = performance.now();
    // No `primary` and no Start: Start is not "Share". Escape and B are No thanks, the same as the sync question's Not now.
    this.begin({ silence: SCENES.title });
  }

  protected prompt(): Prompt {
    return {
      heading: GLOBAL_ASK_TITLE,
      body: GLOBAL_ASK_BODY,
      buttons: [
        // Both secondary: the same size, the same look.
        { key: "share", label: GLOBAL_ASK_BUTTONS.share, kind: "secondary" },
        { key: "decline", label: GLOBAL_ASK_BUTTONS.decline, kind: "secondary" },
      ],
      tone: "ink",
      plain: true,
      width: 520,
      locked: true,
    };
  }

  protected pressed(key: string): void {
    if (key === "share" || key === "decline") void this.#answer(key);
  }

  protected dismissed(): void {
    void this.#answer("decline");
  }

  async #answer(answer: GlobalAskAnswer): Promise<void> {
    if (this.#answered || this.leaving || !askAnswerAllowed(this.#openedAt, performance.now())) return;
    this.#answered = true;
    if (answer === "decline") turnOffGlobalStats();
    else {
      try {
        // The games finished so far are marked sent first, so only games finished from now on are ever shared.
        turnOnGlobalStats(finishedIdsOf(await appSession().store.listSaves()));
      } catch {
        // Not saved: still off, and the question comes back on a later visit.
      }
    }
    if (this.sys.isActive()) this.close();
  }
}
