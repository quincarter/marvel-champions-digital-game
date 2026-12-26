import type { ControlGlyph } from "@mc/ui";

/** One thing this mission does differently: its headline and short line, and the rest for the open view. */
export interface MissionCardPoint {
  readonly id: string;
  readonly title: string;
  readonly lead: string;
  readonly text: string;
  readonly items: readonly string[];
  /** The rulebook page it restates. */
  readonly page?: string;
}

/** The line of story over the points. `speaker` null is the narrator. */
export interface MissionCardStory {
  readonly speaker: string | null;
  readonly text: string;
  /** What the line means for the game, shown in parentheses after it. */
  readonly meaning: string | null;
  readonly note: string | null;
  readonly citation: string | null;
}

/** Everything the card says, already translated. */
export interface MissionCardModel {
  /** The scenario's name; a new one replays the entrance. */
  readonly mission: string;
  readonly heading: string;
  readonly story: MissionCardStory | null;
  readonly points: readonly MissionCardPoint[];
  /** False: each point shows its title and lead. True: its title, text, items and page. */
  readonly open: boolean;
  /** `more` is already the right word for `open`. */
  readonly labels: { readonly more: string; readonly guide: string; readonly close: string };
  /** The key or pad glyph hung on the close button, as `mc-game-log`'s. */
  readonly closeGlyph: ControlGlyph | null;
}

export interface MissionCardDetail {
  readonly type: "more" | "guide" | "close";
}

declare global {
  interface HTMLElementEventMap {
    "mc-mission-card": CustomEvent<MissionCardDetail>;
  }
}
