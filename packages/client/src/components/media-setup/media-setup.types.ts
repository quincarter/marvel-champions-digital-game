/** One language the first screen offers. */
export interface MediaLanguageOption {
  readonly id: string;
  /** The language's own name: English, Español. */
  readonly name: string;
  /** What choosing it gives, and whether it matches the device. */
  readonly sub: string;
}

/** One row of the What to download screen. */
export interface MediaPartRow {
  readonly id: string;
  readonly name: string;
  readonly sub: string;
  /** Already formatted, `+` first for the extra English set. */
  readonly size: string;
  readonly on: boolean;
  /** A part the game cannot do without: shown ticked, not a switch. */
  readonly required: boolean;
}

/** One line of the splash's per-part list. */
export interface MediaSplashPart {
  readonly name: string;
  readonly state: string;
  readonly size: string;
  readonly status: "done" | "active" | "queued" | "failed";
}

export const MEDIA_PICK_EVENT = "mc-media-pick";
export const MEDIA_NEXT_EVENT = "mc-media-next";
export const MEDIA_BACK_EVENT = "mc-media-back";
export const MEDIA_TOGGLE_EVENT = "mc-media-toggle";
export const MEDIA_START_EVENT = "mc-media-start";
export const MEDIA_LATER_EVENT = "mc-media-later";
export const MEDIA_PLAY_EVENT = "mc-media-play";
export const MEDIA_RETRY_EVENT = "mc-media-retry";
/** The page drew a step (or redrew it): the routed page reads its controls again as focus stops. */
export const MEDIA_STEP_EVENT = "mc-media-step";
export interface MediaStepDetail {
  readonly step: string;
}
export const MEDIA_MOBILE_EVENT = "mc-media-mobile";

export interface MediaStartDetail {
  /** Stop on mobile data. */
  readonly wifiOnly: boolean;
}
