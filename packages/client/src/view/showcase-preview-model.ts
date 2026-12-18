/**
 * The Showcase preview (#1556) as Deck check's page shows it (`mc-showcase-preview`): the deck picture before it leaves
 * the game, the "Show usage" switch, and the hand-out buttons, Save and Copy on a computer or Share on a phone. Pure:
 * the scene keeps the state and makes the picture; this only words it.
 */
import type { ShowcasePreviewModel } from "../components/deck-check/mc-showcase-preview/mc-showcase-preview.types.js";
import { t } from "../i18n/translate.js";

/** The Showcase preview: open or shut, its picture, its usage switch and what came of the last hand-out. */
export interface ShowcaseState {
  readonly open: boolean;
  /** The picture is being made. */
  readonly busy: boolean;
  /** The picture's object URL; empty until it is made. */
  readonly src: string;
  /** "Show usage" is on. */
  readonly usage: boolean;
  /** A phone hands the picture out through its share sheet; a computer saves it and copies it. */
  readonly phone: boolean;
  /** The share sheet takes the picture: a phone without one (the Android app) offers Save instead of Share. */
  readonly share: boolean;
  /** How many cards the picture on show marks as most used. */
  readonly marks: number;
  /** No picture could be made, and none is being made: Try again remakes it. */
  readonly failed: boolean;
  /** A Copy is still making its picture: Show usage and Try again wait. */
  readonly holding: boolean;
  /** A one-line result, already worded; empty for none. */
  readonly status: string;
  readonly tone: "success" | "error" | "";
}

/** The preview's model, or null while it is shut. */
export function showcasePreviewOf(state: ShowcaseState | undefined, deckName: string): ShowcasePreviewModel | null {
  if (!state?.open) return null;
  return {
    heading: t("showcase.previewTitle"),
    src: state.src,
    alt: t("showcase.pictureAlt", { title: deckName }),
    marks: state.marks,
    busy: state.busy,
    busyLabel: t("deckCheck.showcaseBusy"),
    failed: state.failed,
    failedLabel: t("deckCheck.showcaseFailed"),
    retryLabel: t("showcase.retry"),
    holding: state.holding,
    usage: {
      title: t("showcase.usage"),
      detail: t("showcase.usageDetail"),
      state: t(state.usage ? "settings.toggleOn" : "settings.toggleOff"),
      on: state.usage,
    },
    buttons: state.phone
      ? [state.share ? { id: "share", label: t("deckCheck.showcaseShare") } : { id: "save", label: t("showcase.save") }]
      : [
          { id: "save", label: t("showcase.save") },
          { id: "copy", label: t("showcase.copy") },
        ],
    closeLabel: t("common.close"),
    status: state.status,
    tone: state.tone,
  };
}
