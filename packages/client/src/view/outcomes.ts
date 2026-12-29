/**
 * How a view model asks what playing a hand card would do (`engine/card-outcomes.ts`): the preview service answers off
 * the main thread once installed (`engine/preview-service.ts`), null until then; with none installed (tests, headless
 * tools) the engine is asked there and then.
 */
import type { Command, EngineDeps, GameState } from "@mc/engine";
import { cardOutcomesOf, type CardOutcomes } from "../engine/card-outcomes.js";

export type OutcomesAsk = (state: GameState, command: Command, deps: EngineDeps) => CardOutcomes | null;

let source: OutcomesAsk = cardOutcomesOf;

export const askCardOutcomes: OutcomesAsk = (state, command, deps) => source(state, command, deps);

/** The app's service takes over the answers; no argument puts the engine's own back (tests). */
export function setOutcomesSource(next: OutcomesAsk = cardOutcomesOf): void {
  source = next;
}
