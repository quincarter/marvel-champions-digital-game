import type { ShowcasePreviewAction } from "../shared/deck-check-events.types.js";

export type { ShowcasePreviewAction };

/** A hand-out button: Save and Copy on a computer, Share on a phone. */
export interface ShowcasePreviewButton {
  readonly id: Extract<ShowcasePreviewAction, "save" | "copy" | "share">;
  readonly label: string;
}

/** Everything the Showcase preview shows, already translated. */
export interface ShowcasePreviewModel {
  readonly heading: string;
  /** The picture's URL (the JPEG's object URL); empty while it is being made. */
  readonly src: string;
  /** The picture's text alternative. */
  readonly alt: string;
  /** How many cards the picture marks as most used (on the picture as `data-marks`, for the tests to read). */
  readonly marks: number;
  /** The picture is being made: the hand-out buttons and the switch wait. */
  readonly busy: boolean;
  readonly busyLabel: string;
  /** No picture could be made: the frame says so and offers Try again (`retry`), with the switch as it is. */
  readonly failed: boolean;
  readonly failedLabel: string;
  readonly retryLabel: string;
  /** A Copy is still making its picture: the switch and Try again wait, so the picture it copies stays. */
  readonly holding: boolean;
  /** The "Show usage" switch. */
  readonly usage: { readonly title: string; readonly detail: string; readonly state: string; readonly on: boolean };
  readonly buttons: readonly ShowcasePreviewButton[];
  readonly closeLabel: string;
  /** A one-line result ("Picture saved."); empty for none. */
  readonly status: string;
  readonly tone: "success" | "error" | "";
}

export interface McShowcasePreviewProps {
  preview: ShowcasePreviewModel | null;
}
