import { FeatureElement } from "../../../dom/feature-element.js";
import { type MusicEventDetail } from "./music-events.types.js";
import { MUSIC_FEATURE } from "./music-events.feature.js";

/** The base of the music player's elements: one typed way to speak to the scene (`mc-music`). */
export abstract class MusicElement extends FeatureElement<MusicEventDetail> {
  protected override readonly feature = MUSIC_FEATURE;

  protected press(key: string): void {
    this.emit({ type: "press", key });
  }
}
