/**
 * Lets the game's music and sounds play with an iPhone's silent switch on (#1085).
 *
 * WebKit plays Web Audio, which is all Phaser's sound manager uses, as ambient sound: the ring/silent switch mutes it.
 * A player with the switch on saw the music player say a song was playing and heard nothing. WebKit's Audio Session
 * API (`navigator.audioSession`, iOS 16.4 and later, in Safari and in the iOS app's web view) changes that:
 * `"playback"` is what a music or video app uses, heard over the switch.
 *
 * Only while a song is meant to be heard (`MusicScene#syncAudioSession`: sound on, music not paused or stopped). Then
 * the session goes back to `"ambient"`, so the game never stops a podcast or another app's music when it has nothing
 * to play. Browsers without the API (everything but WebKit) are left alone.
 */

/** The session types the game uses; WebKit has more (`"transient"`, `"play-and-record"`, ...). */
export type GameAudioSessionType = "playback" | "ambient";

/** WebKit's `AudioSession`, the one property the game sets. */
export interface AudioSessionLike {
  type: string;
}

/** Whether the game's music is meant to be heard right now: the sound setting on, and a song neither paused nor stopped. */
export function musicAudible(state: {
  readonly soundOn: boolean;
  readonly paused: boolean;
  readonly stopped: boolean;
}): boolean {
  return state.soundOn && !state.paused && !state.stopped;
}

/** The session type for whether the game's music is meant to be heard right now. */
export function audioSessionTypeFor(audible: boolean): GameAudioSessionType {
  return audible ? "playback" : "ambient";
}

/** Sets the page's audio session; does nothing where the browser has no audio session. */
export function applyAudioSession(
  audible: boolean,
  session: AudioSessionLike | undefined = (globalThis.navigator as { audioSession?: AudioSessionLike } | undefined)
    ?.audioSession,
): void {
  if (session === undefined) return;
  const type = audioSessionTypeFor(audible);
  if (session.type === type) return;
  try {
    session.type = type;
  } catch {
    // A type the browser does not know throws; the sound then plays as it did before.
  }
}
