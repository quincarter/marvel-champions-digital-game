import type { EngineDeps } from "./abilities.js";
import type { InstanceId } from "./ids.js";
import { statBonus } from "./modifiers.js";
import { cardOf, getInstance } from "./query.js";
import type { GameState } from "./state.js";

/**
 * The consequential damage `characterId` takes after it attacks or thwarts: its printed value plus the standing
 * modifiers on it, never below 0. Null for a character that takes no consequential damage at all (a hero, an ally
 * treated as a minion). Read-only, so the board can show the number the engine will use.
 *
 * `column` is the stat the printed value is read under. RRG 1.8 "Assault" (p. 8): "If the thwarting character is an
 * ally, it takes the consequential damage listed under its ATK instead of its THW after the thwart." It is still
 * damage from thwarting, so the standing modifiers read are the thwart's ("after it thwarts"), not the attack's.
 */
export function consequentialAmountOf(
  state: GameState,
  deps: EngineDeps,
  characterId: InstanceId,
  kind: "attack" | "thwart",
  column: "attack" | "thwart" = kind,
): number | null {
  const card = cardOf(state, characterId);
  const treated = getInstance(state, characterId)?.treatedAs;
  // A minion treated as an ally "takes 1 consequential damage after it thwarts or attacks" (§3.29 of wave 4); an ally
  // treated as a minion takes none.
  if (treated) {
    if (treated.kind !== "ally") return null;
  } else if (card?.type !== "ally") return null;
  const printed =
    treated?.kind === "ally"
      ? treated.consequential
      : card?.type === "ally"
        ? column === "attack"
          ? card.consequentialDamage.attack
          : card.consequentialDamage.thwart
        : 0;
  // "Takes +1 consequential damage after it attacks" (Enraged): a modifier on the printed value.
  return Math.max(
    0,
    printed + statBonus(state, deps, characterId, kind === "attack" ? "consequentialAttack" : "consequentialThwart"),
  );
}
