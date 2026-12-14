import type { ChromeBox } from "../mc-chrome-layer/mc-chrome-layer.types.js";

/** The properties of `mc-toast`: a short note at the foot of a screen. */
export interface McToastProps {
  /** What it says, already translated. Empty draws nothing. */
  text: string;
}

/**
 * Where a chrome toast stands: in a box, or along an edge of the layer with its own height (`top`: from `box.y` down,
 * as tall as its words and never past `box.height`).
 */
export type ToastAnchor = "box" | "top" | "bottom" | "bottom-center";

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

/** A row of the ready check toast (#1490): who, and their answer in words (never colour alone). */
export interface ReadyToastRow {
  readonly key: string;
  readonly name: string;
  readonly status: string;
  /** A styling hook only: `status` already says it in words. */
  readonly tone: "ready" | "not-yet" | "waiting" | "away" | "none";
}

/** A button of the ready check toast; its press raises `mc-toast-action` with `action`. */
export interface ReadyToastButton {
  readonly action: string;
  readonly label: string;
  /** The answer this device gave: drawn pressed, and announced as pressed. */
  readonly selected: boolean;
  readonly primary: boolean;
  /** The keyboard or controller hint drawn beside the label ("Y", "Enter"), or null. */
  readonly glyph: string | null;
}

/**
 * The room's ready check (#1490): a seated guest's prompt (Ready / Not yet, the time left) or the host's status (the
 * count, each person's answer, Cancel / Ask again). Top right like the room toasts, so it never covers cards.
 */
export interface ReadyToast extends ToastBase {
  readonly variant: "ready";
  readonly heading: string;
  /** "The host asks if you're ready to play." or "2 of 3 ready". */
  readonly detail: string | null;
  /** "2 of 3 ready" heading the status box of a guest's view (the host's is its `detail`); absent or null: none. */
  readonly count?: string | null;
  /** "18 s left", or null once it has ended. */
  readonly time: string | null;
  /** The time left as a share of the whole, 0 to 1, for a thin bar; null: no bar. */
  readonly fraction: number | null;
  readonly rows: readonly ReadyToastRow[];
  readonly buttons: readonly ReadyToastButton[];
  /** The close button's accessible name, or null when it has none (a guest's open prompt). */
  readonly closeName: string | null;
  /**
   * One line in a fixed `box` over the game's top bar (heading, short detail, time, buttons; no rows), so the prompt
   * covers no card during a game. Absent: the panel sizes itself to its words, from `box.y` down (anchor `top`).
   */
  readonly compact?: boolean;
  /**
   * The bar's words are a press that opens the status box (everyone's answer) as a dropdown under it: raises the action
   * `status`. Absent or false: the words take no press.
   */
  readonly expandable?: boolean;
  /** The status box is open now (announced on the words' press). */
  readonly expanded?: boolean;
  /** Folding away: the scene keeps the last content a moment so it can close instead of vanishing. */
  readonly closing?: boolean;
  /** No motion (the game's own reduced-motion setting; the system's is read in CSS): states change at once. */
  readonly still?: boolean;
}

export type ChromeToast =
  | ReadyToast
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
