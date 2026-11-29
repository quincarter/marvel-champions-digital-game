import type { ChromeBox } from "../mc-chrome-layer/mc-chrome-layer.types.js";

/** The properties of `mc-toast`: a short note at the foot of a screen. */
export interface McToastProps {
  /** What it says, already translated. Empty draws nothing. */
  text: string;
}

/** Where a chrome toast stands: in a box, or along an edge of the layer with its own height. */
export type ToastAnchor = "box" | "bottom" | "bottom-center";

/** What every chrome toast carries: where it is, and its frame of the entrance and exit. */
export interface ToastBase {
  /** Names it among the toasts up, and in the action it raises. */
  readonly key: string;
  readonly box: ChromeBox;
  /** `bottom`: `box.x` and `box.width` place it and `bottom` px sit under it; `bottom-center`: centred, `bottom` under it. */
  readonly anchor?: ToastAnchor;
  readonly bottom?: number;
  readonly alpha: number;
  /** How far it is slid from its place, in px. */
  readonly dx: number;
  readonly dy: number;
  /** A tap anywhere on it raises this action; null or absent: it takes no press (a press lands on what is under it). */
  readonly tap?: string | null;
  /** Takes a press on itself that does nothing, so none reaches what it covers. */
  readonly shield?: boolean;
}

/** The "Controller connected" toast: an outline with a slash through it when off, and a Controls button on a connect. */
export interface PadToast extends ToastBase {
  readonly variant: "pad";
  readonly heading: string;
  readonly detail: string | null;
  readonly off: boolean;
  readonly button: { readonly label: string; readonly stacked: boolean } | null;
}

/** The room's "joined" / "left" toast, with its close button. */
export interface RoomToast extends ToastBase {
  readonly variant: "room";
  readonly line: string;
  readonly detail: string | null;
  readonly joined: boolean;
  readonly closeName: string;
}

/** "Building your stats": a count, a bar and a note, with a close button. */
export interface BackfillToast extends ToastBase {
  readonly variant: "backfill";
  readonly title: string;
  readonly count: string;
  readonly fraction: number;
  readonly note: string;
  readonly closeName: string;
}

/** A note along the bottom edge: the power saving notice and the sync "where to find it later" note. */
export interface NoticeToast extends ToastBase {
  readonly variant: "notice";
  readonly heading: string;
  readonly body: string;
  readonly accent: "caution" | "paper";
  readonly icon: "battery-low" | "battery-full" | null;
  readonly phone: boolean;
}

/** One line on an ink ground ("Checking your other devices…"). */
export interface LineToast extends ToastBase {
  readonly variant: "line";
  readonly text: string;
}

/** The "Achievement unlocked" popup: a badge and a bar that opens out of it. */
export interface AchievementToast extends ToastBase {
  readonly variant: "achievement";
  readonly bar: ChromeBox;
  readonly badge: { readonly cx: number; readonly cy: number; readonly r: number };
  readonly badgeKind: "trophy" | "music" | "star";
  readonly badgeScale: number;
  readonly open: number;
  readonly slim: boolean;
  readonly heading: string;
  readonly title: string;
  readonly reward: string;
  /** The monogram inside the trophy's bowl: its centre and font size in px. */
  readonly monogram: { readonly cx: number; readonly cy: number; readonly size: number } | null;
  /** Text sizes and offsets in px (the Settings scale is already applied). */
  readonly labelSize: number;
  readonly titleSize: number;
  readonly textX: number;
  readonly headingY: number;
  readonly titleY: number;
  readonly rightX: number;
}

/** The panel of a stack opening into its list or closing back into the popup, with the screen dimming in step. */
export interface AchievementMotionToast extends ToastBase {
  readonly variant: "achievement-motion";
  readonly panel: ChromeBox;
  /** 0 to 1: how far the screen has dimmed. */
  readonly dim: number;
}

/** An opened stack: every line, with Collapse and Dismiss. `box` is the whole layer (the scrim). */
export interface AchievementListToast extends ToastBase {
  readonly variant: "achievement-list";
  readonly panel: ChromeBox;
  readonly heading: { readonly box: ChromeBox; readonly text: string };
  readonly rows: readonly { readonly box: ChromeBox; readonly title: string; readonly detail: string }[];
  readonly more: { readonly box: ChromeBox; readonly text: string } | null;
  readonly collapse: { readonly box: ChromeBox; readonly label: string };
  readonly dismiss: { readonly box: ChromeBox; readonly label: string };
}

/** "Now playing": a pill that opens out of the note on a tablet or desktop, a banner that slides down on a phone. */
export interface NowPlayingToast extends ToastBase {
  readonly variant: "now-playing";
  readonly phone: boolean;
  /** 0 folded, 1 open. */
  readonly progress: number;
  readonly label: string;
  readonly name: string;
  /** A short bar has room for one line only. */
  readonly oneLine: boolean;
  /** The pill's width once open: its words keep their place while it opens out. */
  readonly finalWidth: number;
}

export type ChromeToast =
  | PadToast
  | RoomToast
  | BackfillToast
  | NoticeToast
  | LineToast
  | AchievementToast
  | AchievementMotionToast
  | AchievementListToast
  | NowPlayingToast;

/** `mc-toast-action`'s detail: a tap on a chrome toast (or one of its buttons). */
export interface ToastActionDetail {
  readonly key: string;
  /** `tap` for the body; else the button: `controls`, `dismiss`, `collapse`. */
  readonly action: string;
}
