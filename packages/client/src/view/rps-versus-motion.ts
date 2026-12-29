/**
 * How Rock, Paper, Scissors' versus plays on a table of loose cards, as drawn (#659): the discarded card comes facedown
 * and turns over, "VS" is stamped, then the loser dims and the winner swells. Times are ms of the scene.
 */
import type { AnimationSound } from "./animation-sounds.js";
import { cueFor, type MotionCue } from "./motion-sounds.js";
import { stopsAt } from "./loose-motion-curve.js";
import { clampedProgress } from "./motion-math.js";
import type { VersusSpotlight } from "./rps-versus.js";

const TURN = { at: 815, half: 139 };
const VS_AT = 950;
const VERDICT_AT = 1450;
const VERDICT_MS = 360;
const WORDS_MS = 174;
/** The discarded card has turned halfway and shows its face. */
export const LOOSE_TURNED_MS = TURN.at;
const VS_MS = 1000;
/** By now everything has stopped moving. */
export const LOOSE_VERSUS_MS = VS_AT + VS_MS;

export interface LooseVersusPose {
  /** The discarded card shows its face, and how wide it stands as it turns. */
  readonly faceUp: boolean;
  readonly across: number;
  readonly vs: { readonly scale: number; readonly alpha: number; readonly angle: number };
  /** How far the loser has dimmed, and the winner's size. */
  readonly dim: number;
  readonly winner: number;
  /** The line under the cards: how much of it shows, and how far below its place it still is. */
  readonly words: { readonly alpha: number; readonly dy: number };
}

/** The cards the Inspect key reads in turn: not the discarded one while it still lies facedown. */
export function versusReads(spot: VersusSpotlight, facedown: boolean): readonly VersusSpotlight["discarded"][] {
  return [facedown ? null : spot.discarded, spot.chosen].filter((id) => id !== null);
}

export function looseVersusAt(ms: number): LooseVersusPose {
  const since = ms - VS_AT;
  const said = clampedProgress(ms - VERDICT_AT, WORDS_MS);
  return {
    faceUp: ms >= TURN.at,
    across: 0.03 + 0.97 * clampedProgress(Math.abs(ms - TURN.at), TURN.half),
    vs: {
      scale: stopsAt(since, [
        [0, 0.4],
        [160, 1.12],
        [260, 1],
        [820, 1],
        [VS_MS, 1.1],
      ]),
      alpha: stopsAt(since, [
        [0, 0],
        [160, 1],
        [820, 1],
        [VS_MS, 0],
      ]),
      angle: stopsAt(since, [
        [0, -10],
        [160, -4],
      ]),
    },
    dim: clampedProgress(ms - VERDICT_AT, VERDICT_MS),
    winner: stopsAt(ms - VERDICT_AT, [
      [0, 1],
      [VERDICT_MS * 0.3, 1.1],
      [VERDICT_MS, 1],
    ]),
    words: { alpha: said, dy: 10 * (1 - said) },
  };
}

/** Its sounds; only a win is cheered. */
export function looseVersusCues(result: VersusSpotlight["result"]): readonly MotionCue[] {
  const cue = (name: AnimationSound, at: number): MotionCue => cueFor(name, at);
  return [
    cue("card-flipped", 580),
    cue("word-stamp", VS_AT),
    ...(result === "win" ? [cue("triumph", VERDICT_AT)] : []),
  ];
}
