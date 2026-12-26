/**
 * Full-page pictures at a campaign's story moments (#1682), read on their own screen between screens
 * (`scenes/campaign-story.ts`). Data only and flavor only: `view/story-page-model.ts` picks what is due from the run,
 * and nothing here is read by a rule. A box writes its pages in `<campaignId>.ts`.
 */
import type { LogCondition } from "../battle/battle-story.js";

/** A part of a picture, as fractions of its width and height. */
export interface StoryCrop {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** The part kept on a tall screen and on a wide one. */
export interface StoryFocus {
  readonly tall: StoryCrop;
  readonly wide: StoryCrop;
}

/** A corner or an edge of the screen, between the header and the buttons. */
export type StoryAnchor = "top-left" | "top-right" | "top" | "bottom-left" | "bottom-right" | "bottom";

/** Where a box of lettering sits on a tall screen and on a wide one: somewhere it covers no face and no balloon. */
export interface StoryAnchors {
  readonly tall: StoryAnchor;
  readonly wide: StoryAnchor;
}

export interface StorySpeech {
  /** Bottom right unless said. */
  readonly at?: StoryAnchors;
  /** Who says it, billed over the bubble. */
  readonly name: string;
  readonly nameEs: string;
  readonly text: string;
}

export interface StoryPicture {
  /** `art/campaigns/<campaignId>/story/<name>.<ext>`. */
  readonly name: string;
  readonly focus: StoryFocus;
  /** The caption's anchor; bottom left unless said. */
  readonly at?: StoryAnchors;
  /** `{you}` is the first seat's hero, `{friend}` the second's, `{holder}` the hero the `when` field names. */
  readonly caption: string;
  /** The caption when there is no second hero. Required when `caption` names `{friend}`. */
  readonly solo?: string;
  readonly speech?: StorySpeech;
  /** A small picture: framed like a comic panel, never stretched much past its own size. */
  readonly framed?: true;
}

export type StoryMoment =
  /** The scenario's briefing is ready. */
  | { readonly kind: "before"; readonly scenarioId: string }
  /** The Market opens while this scenario is being set up; if it never does, shown with the `before` pages. */
  | { readonly kind: "market"; readonly scenarioId: string }
  /**
   * The scenario is over. Without `when` it plays between the game and the Aftermath. With `when` the log has to be
   * written first, so it plays at the next briefing.
   */
  | {
      readonly kind: "after";
      readonly scenarioId: string;
      readonly result: "won" | "lost";
      readonly when?: LogCondition;
    };

export interface StoryPage {
  /** Unique in its box: what "already read" is remembered by. */
  readonly id: string;
  readonly moment: StoryMoment;
  /** `sequence`: each picture in turn. `alternatives`: one per run, always the same one for that run. */
  readonly show: "sequence" | "alternatives";
  readonly pictures: readonly StoryPicture[];
}
