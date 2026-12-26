/**
 * A campaign's signature moment on the Aftermath (#1682): the picture that makes this box's running story felt. A union by
 * `kind`, one per box that has one; a box without one shows nothing extra.
 */
import type { PictureSource } from "@mc/ui";
import type { CampaignMarkModel } from "../../components/campaign/mc-campaign-mark/mc-campaign-mark.types.js";

interface MomentBase {
  /** One entrance a session for this run's issue. */
  readonly key: string;
  /** The log field the moment tells in full, so the recap under it does not say it again. */
  readonly covers: string;
  /** The app's Reduced motion setting. */
  readonly reducedMotion: boolean;
}

/** The hero a moment pictures. */
export interface MomentPictureHero {
  readonly cardId: string;
  readonly name: string;
  readonly face: PictureSource | null;
}

export interface WebMomentEffect {
  readonly mark: CampaignMarkModel;
  readonly text: string;
}

/** A reward node this win crossed, with what it gave and what it costs. */
export interface WebMomentNode {
  readonly at: number;
  readonly title: string;
  readonly effects: readonly WebMomentEffect[];
}

/** Sinister Motives: the reputation track as a web over the city (MC27 pp. 5, 22). */
export interface WebMomentModel extends MomentBase {
  readonly kind: "web";
  readonly heading: string;
  /** What happened to the number, as a sentence. */
  readonly summary: string;
  /** The picture in words, for a screen reader. */
  readonly pictureLabel: string;
  readonly before: number;
  readonly after: number;
  /** The track's last step drawn: the printed end, or further when the score has passed it. */
  readonly max: number;
  /** The nodes that do something. */
  readonly rewards: readonly { readonly at: number; readonly label: string }[];
  readonly crossed: readonly WebMomentNode[];
  /** How far the next reward node is, or that nothing is left to come; null when there is neither to say. */
  readonly note: string | null;
  /** How the number was counted, and the page that says so. */
  readonly why: string;
  readonly hero: MomentPictureHero;
}

/** One earlier case of the run, as a side story. */
export interface FrontPageStory {
  readonly mark: CampaignMarkModel;
  readonly title: string;
  readonly text: string;
}

/** Fear No Evil: the Daily Bugle's front page on the case just closed (MC60 pp. 8, 28). */
export interface FrontPageMomentModel extends MomentBase {
  readonly kind: "front-page";
  /** The section's name, for a screen reader. */
  readonly heading: string;
  readonly masthead: string;
  readonly edition: string;
  readonly flash: string;
  readonly headline: string;
  readonly deck: string;
  readonly hero: MomentPictureHero;
  readonly photoLabel: string;
  readonly caption: string;
  readonly storiesTitle: string;
  readonly stories: readonly FrontPageStory[];
  /** What comes next in the rules, with its page; null when nothing does. */
  readonly note: string | null;
}

export interface BoardMomentMember {
  readonly id: string;
  readonly name: string;
  readonly secrets: number;
  /** Flipped to its attachment side. */
  readonly turned: boolean;
  readonly secretsText: string;
  /** What this scenario changed, or null. */
  readonly change: string | null;
  readonly turnedText: string | null;
}

/** Agents of S.H.I.E.L.D.: the Executive Board as the log records it (MC50 pp. 6, 9). Says nothing of the mole. */
export interface BoardMomentModel extends MomentBase {
  readonly kind: "board";
  readonly heading: string;
  readonly summary: string;
  readonly pictureLabel: string;
  /** How bright the lamp burns, 0 to 1. */
  readonly light: number;
  readonly members: readonly BoardMomentMember[];
  readonly note: string | null;
}

export interface ShardMomentShard {
  readonly id: string;
  readonly name: string;
  readonly state: "won" | "lost" | "unplayed";
  readonly stateText: string;
  /** This scenario's mission: it lights now. */
  readonly newest: boolean;
}

/** Age of Apocalypse: a crystal of one shard a mission of the log sheet (MC45 pp. 5, 24). */
export interface ShardsMomentModel extends MomentBase {
  readonly kind: "shards";
  readonly heading: string;
  readonly summary: string;
  readonly pictureLabel: string;
  readonly shards: readonly ShardMomentShard[];
  readonly overseer: string | null;
  readonly earlierOverseers: string | null;
  readonly note: string | null;
}

export type CampaignMomentModel = WebMomentModel | FrontPageMomentModel | BoardMomentModel | ShardsMomentModel;
