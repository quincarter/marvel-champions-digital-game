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
  readonly hero: { readonly name: string; readonly face: PictureSource | null };
}

export type CampaignMomentModel = WebMomentModel;
