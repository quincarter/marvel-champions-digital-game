import { FeatureElement } from "../../../dom/feature-element.js";
import { MUSIC_EVENT, type MusicEventDetail } from "./music-events.types.js";

/** The base of the music player's elements: one typed way to speak to the scene (`mc-music`). */
export abstract class MusicElement extends FeatureElement<MusicEventDetail> {
  static override featureEvent = MUSIC_EVENT;

  protected press(key: string): void {
    this.emit({ type: "press", key });
  }
}
