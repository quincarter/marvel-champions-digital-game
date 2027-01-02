/**
 * How to play's decisions, off the routed page (`mc-how-to-play-route`): every `mc-learn` press (a lesson, an aspect, the
 * Rules reference, a box page, Continue learning, the close) and what each opens. It reads and writes `HowToPlayStore` and
 * leaves or launches only through the visit's `ScreenHost`, so a press, or a lesson's game finishing its setup, after the
 * player left goes nowhere.
 *
 * Lesson 1 ("How to win") opens its pre-game screen, which starts the tutorial game itself; the other lessons start the
 * tutorial game here, replayed to that lesson's own checkpoint (`guide/start-tutorial.ts`, which also sets the run-only
 * Full level), then go to the Board. Back always returns to the Title: the hub never carries a `backTo`.
 */
import type { LearnEventDetail } from "../../components/learn/shared/learn-events.types.js";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import { startTutorialGame } from "../../guide/start-tutorial.js";
import type { TutorialLessonId } from "../../guide/tutorial-checkpoints.js";
import type { ScreenHost } from "../../services/screen-host.js";
import type { HowToPlayStore } from "../../shared/stores/how-to-play.store.js";
import {
  continueLearningLesson,
  type AspectRowInfo,
  type BoxRowInfo,
  type LessonRowInfo,
} from "../../view/how-to-play-model.js";
import type { AspectLessonSceneData } from "../aspect-lesson.js";
import type { HowToWinSceneData } from "../how-to-win.js";
import { SCENES } from "../keys.js";
import type { NewInBoxSceneData } from "../new-in-box.js";
import type { RulesSceneData } from "../rules.js";
import { buildHowToPlayPage, type HowToPlayPageBuild } from "./how-to-play-page-model.js";

export interface HowToPlayFlowDeps {
  readonly host: ScreenHost;
  readonly store: HowToPlayStore;
  /** The visit's signal: a lesson's game still being prepared when it aborts is given up, not started over the next page. */
  readonly signal?: AbortSignal;
}

export class HowToPlayFlow {
  readonly #deps: HowToPlayFlowDeps;

  constructor(deps: HowToPlayFlowDeps) {
    this.#deps = deps;
  }

  get #st() {
    return this.#deps.store.st;
  }

  /** The page's model from the guide prefs and the state; the rows it shows are what a press opens. */
  build(size: { readonly width: number; readonly height: number }, glyphs: ControlGlyphs): HowToPlayPageBuild {
    const build = buildHowToPlayPage({ size, starting: this.#st.starting, glyphs });
    this.#st.modules = build.modules;
    return build;
  }

  /** The page said something (a tap, or the focus service's press on a stop). */
  heard(detail: LearnEventDetail): void {
    const modules = this.#st.modules;
    switch (detail.type) {
      case "close":
        return this.leave();
      case "lesson": {
        const lesson = modules?.lessons.find((l) => l.id === detail.id);
        if (lesson) void this.openLesson(lesson);
        return;
      }
      case "aspect": {
        const aspect = modules?.aspects.find((a) => a.aspect === detail.aspect);
        if (aspect) this.#openAspectLesson(aspect);
        return;
      }
      case "reference":
        return this.#openReference();
      case "box": {
        const box = modules?.boxes.find((b) => b.id === detail.id);
        if (box) this.#openBoxPage(box);
        return;
      }
      case "continue":
        if (modules) void this.continueLearning();
        return;
      default:
        return;
    }
  }

  /** Back, × and B: always the Title. */
  leave(): void {
    this.#deps.host.leave(SCENES.title);
  }

  /** Continue learning: the first lesson not done yet (the first of all once every one is). */
  async continueLearning(): Promise<void> {
    const modules = this.#st.modules;
    if (this.#st.starting || !modules) return;
    await this.openLesson(continueLearningLesson(modules));
  }

  /**
   * Lesson 1 opens the pre-game screen; every other lesson starts the tutorial game, replayed straight to that lesson's
   * checkpoint, and goes to the Board once it is set up (unless the player left meanwhile).
   */
  async openLesson(lesson: LessonRowInfo): Promise<void> {
    const { host, store } = this.#deps;
    if (this.#st.starting) return;
    if (lesson.id === "how-to-win") {
      host.leave(SCENES.howToWin, { backTo: "howToPlay" } satisfies HowToWinSceneData);
      return;
    }
    this.#st.starting = true;
    store.changed();
    const { signal } = this.#deps;
    const opened = await startTutorialGame({
      startAtLesson: lesson.id as TutorialLessonId,
      ...(signal ? { signal } : {}),
    });
    if (!host.alive()) return;
    // Superseded by a newer open: nothing of this page's opened, so the lesson can start again and nothing navigates.
    if (!opened) {
      this.#st.starting = false;
      store.changed();
      return;
    }
    host.leave(SCENES.board);
  }

  /** An aspect's lesson page (G10c), which comes back here on Back. */
  #openAspectLesson(aspect: AspectRowInfo): void {
    this.#deps.host.leave(SCENES.aspectLesson, {
      aspect: aspect.aspect,
      backTo: "howToPlay",
    } satisfies AspectLessonSceneData);
  }

  /** Rules & glossary opens the Rules reference over the hub, on its glossary. */
  #openReference(): void {
    this.#deps.host.launch(SCENES.rules, { initialTab: "glossary" } satisfies RulesSceneData);
  }

  #openBoxPage(box: BoxRowInfo): void {
    this.#deps.host.leave(SCENES.newInBox, { boxId: box.id } satisfies NewInBoxSceneData);
  }
}
