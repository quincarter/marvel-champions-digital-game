/**
 * A main scheme whose coming threat would finish it: the number is the one its bar's stripes show. It covers villain
 * phase step one only (the per round threat, with its acceleration tokens and icons), not what a scheming villain,
 * minion or encounter card adds after it. Pure.
 */

import type { SchemePanel } from "./board-model.js";

export type DangerFacts = Pick<SchemePanel, "isMain" | "target" | "threat" | "perRound">;

/** What is coming to `scheme` next: the stripes on its threat bar. */
export const comingThreat = (scheme: Pick<SchemePanel, "target" | "perRound">): number =>
  scheme.target === null ? 0 : (scheme.perRound?.total ?? 0);

export function schemeInDanger(scheme: DangerFacts): boolean {
  const coming = comingThreat(scheme);
  return scheme.isMain && coming > 0 && scheme.threat + coming >= scheme.target!;
}
