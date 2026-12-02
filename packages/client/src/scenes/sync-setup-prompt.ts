/**
 * The one-time "Set up cross-device sync?" prompt (issue #276, step 2) and the note that follows its "Not now".
 *
 * The prompt is launched over Title by `maybeShowSyncSetupPrompt` (`scenes/sync-setup-prompt-launch.ts`), which decides
 * whether it is due (`view/sync-setup-prompt.ts`). It says what sync does and offers Set up, Join with a code and Not
 * now. Set up and Join hand over to the Sync across devices screen (`scenes/sync-data.ts`, opened at the setup or the
 * join step), so the recovery code, its acknowledge and the join field are that screen's, not copies of them; the prompt
 * steps aside while it is up and closes once sync is on (it comes back if the player backs out without turning it on).
 *
 * Any answer is remembered at once (`mcsync.prompted`), so it never comes again. Escape is Not now. While it is up it
 * owns the keyboard and the pad (`conflictPromptOwnsInput`), like the conflict prompt. The box is `mc-confirm-prompt` in the
 * DOM (`scenes/overlay/prompt-scene.ts`), a locked ink box; "More information" is a button of it that opens the guide and
 * leaves the question up.
 *
 * "Not now" launches `SyncSetupNotice`: a few seconds of text along the bottom edge saying where to find sync later. It
 * takes no input, so a tap lands on the screen under it (`CHROME_SCENES`).
 */
import Phaser from "phaser";
import { appSession } from "../session.js";
import { setToasts } from "../ui/toast-state.js";
import { formFactorFor } from "../view/layout.js";
import {
  syncNoticeBody,
  syncNoticeHeading,
  SYNC_NOTICE_HOLD_MS,
  syncSetupBody,
  syncSetupButtons,
  syncSetupLater,
  syncSetupTitle,
  markSyncPromptAnswered,
  syncSetupAnswerOutcome,
  type SyncSetupAnswer,
} from "../view/sync-setup-prompt.js";
import { syncService } from "../sync/sync-wiring.js";
import { isNativeShell, openExternal } from "../platform/platform.js";
import { SYNC_INFO_LABEL, syncInfoUrl } from "../view/sync-info-link.js";
import { BETA_TAG_TEXT, SHOW_BETA_TAGS } from "../view/beta-tag.js";
import { SCENES } from "./keys.js";
import { PromptScene, type Prompt } from "./overlay/prompt-scene.js";
import type { SyncDataSceneData } from "./sync-data.js";

const SOURCE = "sync-setup-notice";

function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export class SyncSetupPromptOverlay extends PromptScene {
  #answered = false;

  constructor() {
    super(SCENES.syncSetupPrompt);
  }

  create(): void {
    this.#answered = false;
    this.sys.setVisible(true);
    // The sync screen it opens has its own route and owns Escape while it is up; Start is "forward": Set up sync.
    this.begin({ silence: SCENES.title, primary: () => "set-up", blocked: () => this.scene.isActive(SCENES.syncData) });
  }

  protected prompt(): Prompt {
    return {
      heading: syncSetupTitle(),
      body: `${syncSetupBody()}\n\n${syncSetupLater()}`,
      buttons: [
        { key: "set-up", label: syncSetupButtons.setUp, kind: "primary" },
        { key: "join", label: syncSetupButtons.join, kind: "secondary" },
        { key: "not-now", label: syncSetupButtons.notNow, kind: "secondary" },
        // Smaller than the three answers, and not one of them: it opens the guide and the question stays up.
        { key: "more-info", label: SYNC_INFO_LABEL, kind: "secondary", size: "small" },
      ],
      tone: "ink",
      plain: true,
      // The small BETA tag beside the heading, behind the one switch every sync screen shares.
      tag: SHOW_BETA_TAGS ? BETA_TAG_TEXT : "",
      width: 520,
      locked: true,
    };
  }

  protected pressed(key: string): void {
    if (key === "more-info") {
      openExternal(syncInfoUrl(globalThis.location?.href ?? "", isNativeShell()));
      return;
    }
    if (key === "set-up" || key === "join" || key === "not-now") this.#answer(key);
  }

  protected dismissed(): void {
    this.#answer("not-now");
  }

  #answer(answer: SyncSetupAnswer): void {
    if (this.#answered || this.leaving) return;
    this.#answered = true;
    markSyncPromptAnswered(browserStorage());
    const outcome = syncSetupAnswerOutcome(answer);
    if (outcome.openSyncScreen) {
      this.#openSync(outcome.openSyncScreen);
      return;
    }
    if (outcome.notice) this.scene.launch(SCENES.syncSetupNotice);
    this.close();
  }

  /** The sync screen draws its own full-screen panel; this one steps aside until it closes. */
  #openSync(start: "setup" | "join"): void {
    this.input.enabled = false;
    this.sys.setVisible(false);
    this.scene.launch(SCENES.syncData, { start } satisfies SyncDataSceneData);
    this.scene.get(SCENES.syncData)?.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (!this.sys.isActive()) return;
      this.input.enabled = true;
      if (syncService().isOn()) {
        this.close();
        return;
      }
      // Backed out without turning sync on: the question is still open.
      this.#answered = false;
      this.sys.setVisible(true);
      this.redrawPrompt();
    });
  }
}

/**
 * The note after "Not now": where sync lives later. Stops itself after `SYNC_NOTICE_HOLD_MS`. It draws nothing: it
 * times the note and publishes it (`ui/toast-state.ts`) for `mc-toast` in the chrome layer, along the bottom edge.
 */
export class SyncSetupNotice extends Phaser.Scene {
  #tweens: Phaser.Tweens.Tween[] = [];
  #timer: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super(SCENES.syncSetupNotice);
  }

  create(): void {
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const tween of this.#tweens) tween.stop();
      this.#tweens = [];
      this.#timer?.remove(false);
      setToasts(SOURCE, []);
    });
    const { width, height } = this.scale.gameSize;
    const phone = formFactorFor(width, height) === "phone" || formFactorFor(width, height) === "phoneLandscape";
    const margin = phone ? 8 : 16;
    const boxWidth = phone ? width - 2 * margin : Math.min(480, width - 2 * margin);
    const publish = (dy: number): void =>
      setToasts(SOURCE, [
        {
          key: SOURCE,
          variant: "notice",
          box: { x: Math.round((width - boxWidth) / 2), y: 0, width: boxWidth, height: 0 },
          anchor: "bottom",
          bottom: margin,
          alpha: 1,
          dx: 0,
          dy,
          heading: syncNoticeHeading(),
          body: syncNoticeBody(),
          accent: "paper",
          icon: null,
          phone,
        },
      ]);
    const stop = (): void => {
      if (this.sys.isActive()) this.scene.stop();
    };
    if (appSession().settings.reducedMotion) {
      publish(0);
      this.#timer = this.time.delayedCall(SYNC_NOTICE_HOLD_MS, stop);
      return;
    }
    // Slides up from below the edge: far enough to start out of sight whatever the words' height.
    const away = 200;
    const state = { y: away };
    publish(away);
    this.#tweens.push(
      this.tweens.add({
        targets: state,
        y: 0,
        duration: 260,
        ease: "Back.easeOut",
        onUpdate: () => publish(state.y),
        onComplete: () => {
          this.#tweens.push(
            this.tweens.add({
              targets: state,
              y: away,
              delay: SYNC_NOTICE_HOLD_MS,
              duration: 260,
              ease: "Quad.easeIn",
              onUpdate: () => publish(state.y),
              onComplete: stop,
            }),
          );
        },
      }),
    );
  }
}
