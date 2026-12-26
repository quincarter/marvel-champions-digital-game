/**
 * A one-off scenario's intro (`campaign/scenario-intros.ts`): its artboard read beat by beat — the camera pans and
 * zooms from one crop to the next, then the reader's own caption, SFX and speech bubbles letter the beat — before
 * the deal. The same guided comic reader a campaign issue opens on (`ui/comic-reader.ts`), without a run behind it.
 *
 * Reached from Table setup once the game has started, so leaving (the last beat's "SUIT UP ▸", SKIP, or Escape)
 * goes wherever that screen would have: the deal & mulligan while the game is still in setup, else the Board.
 */
import { artLanguageNow } from "../art/art-source.js";
import { introPictureFor } from "../art/intro-picture.js";
import type { ComicBeat } from "../campaign/story.js";
import { scenarioIntroIn, type ScenarioIntro } from "../campaign/scenario-intros.js";
import { t } from "../i18n/translate.js";
import { appSession } from "../session.js";
import { drawComicLettering, drawComicReaderPicture, type ComicReaderTween } from "../ui/comic-reader.js";
import { goToScreen } from "../ui/transitions.js";
import {
  comicReaderViewOf,
  introCtaLabelOf,
  resolveComicBeats,
  type ResolvedComicBeat,
} from "../view/comic-reader-model.js";
import type { Rect } from "../view/layout.js";
import { GuidedComicScene } from "./guided-comic.js";
import { SCENES } from "./keys.js";

export interface ScenarioIntroData {
  readonly scenarioId: string;
}

export class ScenarioIntroScene extends GuidedComicScene {
  #intro: ScenarioIntro | null = null;
  #steps: readonly ResolvedComicBeat[] = [];
  #scenarioId = "";

  constructor() {
    super(SCENES.scenarioIntro);
  }

  /** The intro lettered in the current language: read again on a language switch, the beat index kept. */
  protected relettered(): void {
    this.#intro = scenarioIntroIn(this.#scenarioId, artLanguageNow());
    const page = this.#intro?.page;
    this.#steps = page
      ? resolveComicBeats(
          [page],
          page.beats.map((_, beatIndex) => ({ page: page.file, beatIndex })),
        )
      : [];
  }

  init(data: ScenarioIntroData): void {
    this.#scenarioId = data.scenarioId;
    this.relettered();
    this.resetReading();
  }

  protected beatCount(): number {
    return this.#steps.length;
  }

  /** No picture to read it over (its art not downloaded yet, #1486) leaves as no intro does, however it was reached. */
  protected readable(): boolean {
    return this.#intro !== null && this.#steps.length > 0 && introPictureFor(this.#intro) !== null;
  }

  protected override opened(): void {
    // As a campaign issue's opener does: the comic opens on the villain's theme, which Setup and the Board then keep.
    appSession().music?.playVillainTheme(this.#intro!.scenarioId);
  }

  protected heading(): { readonly kicker: string; readonly title: string } {
    return { kicker: t("scenario.oneShot"), title: this.#intro!.title };
  }

  protected ctaLabel(isLast: boolean): string {
    return introCtaLabelOf(isLast, artLanguageNow());
  }

  protected override panelOf(beat: number): ComicBeat["panel"] | null {
    return this.#steps[beat]?.beat.panel ?? null;
  }

  /** Where Table setup would have gone: the deal while the game is still in setup, else the Board. */
  protected leave(): void {
    this.scale.off("resize", this.redraw, this);
    const phase = appSession().store.state.game?.step.phase;
    goToScreen(this, phase === "setup" ? SCENES.setupDeal : SCENES.board);
  }

  protected drawBeat(rect: Rect, tween: ComicReaderTween | undefined): void {
    const intro = this.#intro!;
    const { game } = appSession().store.state;
    const rosterIds = game?.players.map((player) => game.instances[player.identity.instanceId]?.cardId ?? "") ?? [];
    const view = comicReaderViewOf(this.#steps, this.current, rosterIds);
    // Dev e2e hook (never referenced by product code): which beat this is and how each line is lettered, a hero's
    // own line as a bubble or its fallback as narration.
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcScenarioIntroDebug?: unknown }).__mcScenarioIntroDebug = {
        beat: () => this.current,
        beats: () => this.#steps.length,
        lines: () => view.step.lines.map((l) => ({ speaker: l.speaker.kind, text: l.text })),
      };
    }
    // The intro's own picture: a scenario's own artboard, or the box's rulebook page (`ScenarioIntro.art`).
    const { lit } = drawComicReaderPicture(this, rect, introPictureFor(intro), view.step, () => this.redraw(), tween);
    // The artboard carries no lettering of its own, so the reader letters it — once the camera has settled.
    if (lit && !tween) drawComicLettering(this, rect, lit, view.step);
  }
}
