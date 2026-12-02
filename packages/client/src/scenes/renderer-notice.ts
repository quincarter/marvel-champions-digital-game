/**
 * "Drawing without WebGL": a one-time notice over Title when the browser had no WebGL and the game fell back to the
 * Canvas renderer by itself (`platform/renderer-options.ts`). It says why the game may run slower and look softer, and
 * how to turn WebGL back on in this browser (`view/webgl-help.ts`). Launched by `maybeShowRendererNotice`
 * (`scenes/renderer-notice-launch.ts`).
 *
 * Closing it (the button, Escape or the pad's B) is remembered on this device, so it never comes again. The box is
 * `mc-confirm-prompt` in the DOM (`scenes/overlay/prompt-scene.ts`), a locked ink box with its one button.
 */
import Phaser from "phaser";
import { t } from "../i18n/translate.js";
import { onLanguageChange } from "../language-change.js";
import { markRendererNoticeSeen, webglHelpText } from "../view/webgl-help.js";
import { SCENES } from "./keys.js";
import { PromptScene, type Prompt } from "./overlay/prompt-scene.js";
import { rendererNoticeWanted } from "./renderer-notice-launch.js";

function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export class RendererNoticeOverlay extends PromptScene {
  #closed = false;

  constructor() {
    super(SCENES.rendererNotice);
  }

  create(): void {
    if (!rendererNoticeWanted()) {
      this.scene.stop();
      return;
    }
    this.#closed = false;
    this.sys.setVisible(true);
    const offLanguage = onLanguageChange(() => this.redrawPrompt());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, offLanguage);
    this.begin({ silence: SCENES.title, primary: () => "ok" });
  }

  /** Read by the debug snapshot (`ui/debug-dump.ts`) and the e2e specs. */
  debugState(): Record<string, unknown> {
    return { closed: this.#closed };
  }

  protected prompt(): Prompt {
    const ua = globalThis.navigator?.userAgent ?? "";
    return {
      heading: t("rendererNotice.heading"),
      body: `${t("rendererNotice.body")}\n\n${t("rendererNotice.stepsHeading")}\n${webglHelpText(ua)}`,
      buttons: [{ key: "ok", label: t("rendererNotice.ok"), kind: "primary" }],
      tone: "ink",
      plain: true,
      width: 560,
      locked: true,
    };
  }

  protected pressed(key: string): void {
    if (key === "ok") this.#close();
  }

  protected dismissed(): void {
    this.#close();
  }

  #close(): void {
    if (this.#closed || this.leaving) return;
    this.#closed = true;
    markRendererNoticeSeen(browserStorage());
    this.close();
  }
}
