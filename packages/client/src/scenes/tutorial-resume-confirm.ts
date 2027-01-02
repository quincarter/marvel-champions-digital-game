/**
 * "Resume the tutorial at lesson 3: Hero & alter-ego?" (guided mode §3.12, `docs/guided-mode.md`): Title's own
 * Continue launches this over itself when the save it's about to resume was a guided run
 * (`guide/tutorial-resume.ts#tutorialResumeDecisionFor`). The box is `mc-confirm-prompt` in the DOM (`scenes/overlay/prompt-scene.ts`):
 * it draws its own scrim and takes the scene underneath's pointer while it is up. The caller supplies the exact copy and labels,
 * so this scene stays dumb and reusable for both the tutorial's per-lesson wording and an aspect "Try it" save's own.
 *
 * Three outcomes, not two: "Resume tutorial"/"Restart" fast-forwards a fresh guided game
 * (`onResume`); "Continue as a normal game" opens the save as-is, guide off (`onContinuePlain`); Escape cancels
 * the whole Continue back to Title (§3.10) — neither callback fires, so no game starts and nothing about the
 * save changes. Start is "forward": it resumes the lesson (not `primary`, so A with nothing focused never chooses for the player).
 */
import { t } from "../i18n/translate.js";
import type Phaser from "phaser";
import { SCENES } from "./keys.js";
import { PromptScene, type Prompt } from "./overlay/prompt-scene.js";

export interface TutorialResumeConfirmData {
  readonly title: string;
  readonly body: string;
  /** "Resume tutorial" for the scripted tutorial, "Restart <aspect> Try it" for an aspect save. */
  readonly resumeLabel: string;
  /** The scene that asked: its pointer input is off while this is up. */
  readonly from: string;
  readonly onResume: () => void;
  readonly onContinuePlain: () => void;
}

export class TutorialResumeConfirmOverlay extends PromptScene {
  #data!: TutorialResumeConfirmData;

  constructor() {
    super(SCENES.tutorialResumeConfirm);
  }

  create(data: TutorialResumeConfirmData): void {
    this.#data = data;
    this.begin({ silence: data.from, onPause: () => this.#choose("resume") });
  }

  protected prompt(): Prompt {
    return {
      heading: this.#data.title,
      body: this.#data.body,
      buttons: [
        { key: "resume", label: this.#data.resumeLabel, kind: "primary" },
        { key: "plain", label: t("lesson.resume.plain"), kind: "secondary" },
      ],
    };
  }

  protected pressed(key: string): void {
    if (key === "resume" || key === "plain") this.#choose(key);
  }

  protected dismissed(): void {
    // Escape cancels back to Title (§3.10): neither `onResume` nor `onContinuePlain` fires.
    this.close();
  }

  #choose(outcome: "resume" | "plain"): void {
    const { onResume, onContinuePlain } = this.#data;
    this.close(() => (outcome === "resume" ? onResume() : onContinuePlain()));
  }
}

/** Asks whether to resume guidance or open `data` plainly, over `scene`. Refuses a second launch while one is
 * already up (same guard `askToEndTurn` uses). */
export function askToResumeTutorial(scene: Phaser.Scene, data: Omit<TutorialResumeConfirmData, "from">): void {
  if (scene.scene.isActive(SCENES.tutorialResumeConfirm)) return;
  scene.scene.launch(SCENES.tutorialResumeConfirm, {
    ...data,
    from: scene.scene.key,
  } satisfies TutorialResumeConfirmData);
}
