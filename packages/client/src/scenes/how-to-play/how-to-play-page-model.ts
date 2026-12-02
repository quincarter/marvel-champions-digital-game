/** How to play's whole page model, from the guide prefs, the unlocked box pages and the screen's own state: the pure side of the hub. */
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import { guidePrefs } from "../../guide/guide-store.js";
import { t } from "../../i18n/translate.js";
import { unlocks } from "../../progression/progression.js";
import { howToPlayModules, type HowToPlayModules } from "../../view/how-to-play-model.js";
import { formFactorFor } from "../../view/layout.js";
import { boxPages, type BoxPage } from "../../view/new-in-box-model.js";
import type {
  HowToPlayMode,
  HowToPlayPageModel,
} from "../../views/how-to-play/mc-how-to-play-page/mc-how-to-play-page.types.js";

/** The height the close's Cancel glyph is drawn for. */
const CLOSE_HINT_HEIGHT = 30;

/**
 * The box pages the player has unlocked right now: `scenes/new-in-box.ts#openBoxPages`'s rule, kept here so the routed
 * page does not pull the New in this box scene (a lazy chunk) into the main bundle.
 */
export function openBoxPagesNow(): readonly BoxPage[] {
  return boxPages((unlockKey) => unlocks().waveLock(unlockKey) === null);
}

export interface HowToPlayPageInput {
  /** The page's own box: a desktop or a landscape tablet draws two columns. */
  readonly size: { readonly width: number; readonly height: number };
  /** A lesson's game is being set up: Continue learning says so and takes no press. */
  readonly starting: boolean;
  readonly glyphs: ControlGlyphs;
}

export interface HowToPlayPageBuild {
  readonly model: HowToPlayPageModel;
  readonly mode: HowToPlayMode;
  /** The rows shown, for what a press on one opens. */
  readonly modules: HowToPlayModules;
}

export function buildHowToPlayPage(input: HowToPlayPageInput): HowToPlayPageBuild {
  const { size, starting, glyphs } = input;
  const form = formFactorFor(size.width, size.height);
  const mode: HowToPlayMode = form === "desktop" || form === "tabletLandscape" ? "wide" : "narrow";
  const modules = howToPlayModules(guidePrefs(), openBoxPagesNow());
  const done = t("howToPlay.done");
  const model: HowToPlayPageModel = {
    header: {
      heading: t("title.howToPlay"),
      closeLabel: t("scenario.back"),
      // The close is a drawn ×, not a button: its Cancel glyph follows the title.
      glyph: glyphs.glyph("close", ["cancel"], "ink", CLOSE_HINT_HEIGHT),
    },
    lessons: {
      heading: t("howToPlay.basics"),
      rows: modules.lessons.map((lesson) => ({
        id: lesson.id,
        index: lesson.index,
        title: lesson.title,
        done: lesson.done,
        recommended: lesson.recommended,
        doneLabel: done,
        nextLabel: t("howToPlay.next"),
      })),
    },
    aspects: {
      heading: t("howToPlay.aspects"),
      rows: modules.aspects.map((aspect) => ({
        aspect: aspect.aspect,
        name: aspect.name,
        tagline: aspect.tagline,
        done: aspect.done,
        doneLabel: done,
      })),
    },
    reference: {
      heading: t("howToPlay.reference"),
      rows: [
        {
          stop: "reference",
          heading: modules.reference.title,
          detail: modules.reference.detail,
          action: { type: "reference" },
        },
      ],
    },
    boxes: {
      heading: t("howToPlay.newInBox"),
      rows: modules.boxes.map((box) => ({
        stop: `box:${box.id}`,
        heading: box.title,
        detail: box.summary,
        action: { type: "box", id: box.id },
      })),
    },
    continue: {
      label: starting
        ? t("howToPlay.suitingUp")
        : modules.recommendedLessonIndex === null
          ? t("howToPlay.playAgain")
          : t("howToPlay.continue"),
      starting,
    },
  };
  return { model, mode, modules };
}
