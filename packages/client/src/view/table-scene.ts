/**
 * What the scenes a card plays over the table share (#1655): Rock, Paper, Scissors' versus (`view/rps-versus.ts`) and
 * Tic-Tac-Toe's three in a line (`view/tic-tac-toe-placed.ts`). Each arrives, lands its middle (the "VS", the token),
 * shows its verdict and goes on its own; `ui/table-scene.ts` has the parts they draw alike.
 */
import { cardOf, type GameState, type InstanceId } from "@mc/engine";
import { artLanguageNow } from "../art/art-source.js";
import { localizedNameOf } from "./card-names.js";
import { cardName } from "./names.js";

/** The card's name in the language its picture is in, even once it is shuffled facedown into a deck: it was seen. */
export function sceneCardName(game: GameState, id: InstanceId): string {
  const card = cardOf(game, id);
  return card ? (localizedNameOf(card.id, artLanguageNow()) ?? card.name) : cardName(game, id);
}

/** Measured from the start. */
const ARRIVE_MS = 450;
const VERDICT_AT_MS = 1000;
const VERDICT_MS = 250;
const LEAVE_MS = 250;
const TOTAL_MS = 4500;

/** When the scene goes on its own, or null once Inspect was opened on one of its cards: then it waits for a press. */
export interface TableSceneTiming {
  readonly endMs: number | null;
}
export const TABLE_SCENE_TIMING: TableSceneTiming = { endMs: TOTAL_MS };
export const tableSceneEndAt = (timing: TableSceneTiming): number => timing.endMs ?? Infinity;
/** How long there is something moving, from the start: past it the scene rests until it leaves. */
export const tableScenePlaysUntil = (timing: TableSceneTiming): number => timing.endMs ?? VERDICT_AT_MS + VERDICT_MS;

export interface TableSceneFrame {
  /** 0 as it starts, 1 with everything in place. */
  readonly arrive: number;
  /** 0 before the middle of the scene lands, 1 once it has. */
  readonly land: number;
  /** 0 before the verdict is known, 1 once it shows. */
  readonly verdict: number;
  readonly alpha: number;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const easeOut = (x: number): number => 1 - (1 - x) ** 3;

/** Under reduced motion nothing travels, grows or fades: the scene is its settled frame for as long as it is up. */
export function tableSceneFrameAt(elapsedMs: number, timing: TableSceneTiming, still: boolean): TableSceneFrame {
  if (still) return { arrive: 1, land: 1, verdict: 1, alpha: 1 };
  return {
    arrive: easeOut(clamp01(elapsedMs / ARRIVE_MS)),
    land: easeOut(clamp01((elapsedMs - ARRIVE_MS * 0.6) / 300)),
    verdict: easeOut(clamp01((elapsedMs - VERDICT_AT_MS) / VERDICT_MS)),
    alpha: timing.endMs === null ? 1 : 1 - clamp01((elapsedMs - (timing.endMs - LEAVE_MS)) / LEAVE_MS),
  };
}
