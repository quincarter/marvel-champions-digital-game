/**
 * `EffectSpec discardFacedownBoostCards.pick: "fewestBoostIcons"` (Stolen Proto Spectrolyzer, `ff-annihilus-dh`; #1216):
 * which facedown boost cards go. The `count` with the fewest boost icons (`boostIconsFor`: printed plus modifiers; a star
 * icon is not a boost icon, RRG 1.8 "Boost, Boost Icon", p. 11). Where the cut falls inside a tie, the cards short of the
 * tie go for certain (`sure`) and the first player chooses `need` of the `tied` ones (RRG 1.8 "First Player", p. 19: the
 * card is an encounter card's and names no player), so a tie never reveals a card.
 */

import type { EngineDeps } from "./abilities.js";
import type { InstanceId } from "./ids.js";
import { boostIconsFor } from "./modifiers.js";
import type { GameState } from "./state.js";

export interface FewestBoostIcons {
  /** Cards that go whatever the tie is decided: strictly fewer icons than the cut. */
  readonly sure: readonly InstanceId[];
  /** The cards at the cut, in the order dealt. */
  readonly tied: readonly InstanceId[];
  /** How many of `tied` go (0 when the cut falls between two icon counts). */
  readonly need: number;
}

/** `facedown` is in the order dealt; a count of 0 or fewer cards than `count` is settled with nothing to ask. */
export function fewestBoostIcons(
  state: GameState,
  deps: EngineDeps,
  facedown: readonly InstanceId[],
  count: number,
): FewestBoostIcons {
  if (count <= 0) return { sure: [], tied: [], need: 0 };
  if (facedown.length <= count) return { sure: facedown, tied: [], need: 0 };
  const icons = new Map(facedown.map((id) => [id, boostIconsFor(state, deps, id)] as const));
  const ranked = [...facedown].sort((a, b) => icons.get(a)! - icons.get(b)!);
  const cut = icons.get(ranked[count - 1]!)!;
  const sure = facedown.filter((id) => icons.get(id)! < cut);
  const tied = facedown.filter((id) => icons.get(id)! === cut);
  const need = count - sure.length;
  return tied.length <= need ? { sure: [...sure, ...tied], tied: [], need: 0 } : { sure, tied, need };
}
