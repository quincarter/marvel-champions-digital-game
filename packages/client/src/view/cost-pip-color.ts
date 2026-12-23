import { accent, signal, surface } from "../tokens.js";

/**
 * The per-cost hue P04 and D04 both key a cost to (`0`→blue, `1`→green,
 * `2`→red, `3`→amber, `4`-or-more→dark) — the same five `signal`/`accent`
 * hues everywhere else in the app, just read off a card's own printed cost
 * rather than off a keyword or a status. Shared by `drawRainbowCurveBars`
 * (`ui/deck-stats-widgets.ts`) and Deck check's own card-grid cost pip, so a bar's color and a
 * card's own pip agree on what "cost 2" looks like.
 */
export function costPipColor(cost: number): number {
  const hues = [signal.cost.hex, signal.heal.hex, accent.heroRed.hex, signal.caution.hex, signal.spent.hex];
  return hues[Math.min(Math.max(0, cost), hues.length - 1)] ?? surface.ink.hex;
}
