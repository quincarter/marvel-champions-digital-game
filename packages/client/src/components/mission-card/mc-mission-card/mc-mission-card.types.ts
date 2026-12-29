import type { ControlGlyph, PictureSource } from "@mc/ui";
import type { CardFace } from "../../../art/art-source.js";

/** A card the mission has in play, as a picture under the points. */
export interface MissionCardThumb {
  readonly cardId: string;
  readonly name: string;
  readonly picture: PictureSource;
  /** A scheme is printed sideways; anything else keeps a card's upright shape. */
  readonly wide: boolean;
  readonly face: CardFace;
}

/** One thing this mission does differently: its headline, and what it says in full. */
export interface MissionCardPoint {
  readonly id: string;
  readonly title: string;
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
  /** The mission itself, whatever language its name is in: a new one replays the entrance. */
  readonly id: string;
  /** The scenario's name. */
  readonly mission: string;
  readonly heading: string;
  readonly story: MissionCardStory | null;
  readonly points: readonly MissionCardPoint[];
  /** "Issue #2", said before the mission's name on the sheet; absent where the issue has no number to say. */
  readonly issue?: string;
  /** The schemes and environments in play, drawn on the sheet where there is room. */
  readonly cards?: readonly MissionCardThumb[];
  readonly labels: { readonly guide: string; readonly close: string };
  /** The key or pad glyph hung on the close button, as `mc-game-log`'s. */
  readonly closeGlyph: ControlGlyph | null;
}

export type MissionCardDetail = { readonly type: "guide" | "close" };

declare global {
  interface HTMLElementEventMap {
    "mc-mission-card": CustomEvent<MissionCardDetail>;
  }
}
