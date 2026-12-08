/**
 * An action ability the engine refused only because of the player's form (issue #1339): The Grand Collection's
 * "Hero Action: … → discard 1 card from The Collection" while the player is an alter-ego. The engine's refusal is a
 * sentence for the log ("16073b.the-grand-collection-action requires hero form"), so the table words it here: which
 * form the ability needs, from the form the player is in now (a `wrong_form` refusal always means the other one).
 */
import type { Form, GameState, InstanceId, LegalActions, PlayerId } from "@mc/engine";
import type { AbilityId } from "@mc/content";
import { t } from "../i18n/translate.js";

export interface FormLockedAbility {
  readonly abilityId: AbilityId;
  /** The form the player has to flip to before the ability can be used. */
  readonly needs: Form;
}

/**
 * The ability on `instanceId` that the player could use but for their form, or null: none refused for its form, or one
 * of the card's abilities is usable now (that one is offered instead).
 */
export function formLockedAbility(
  state: GameState,
  legal: LegalActions | null,
  playerId: PlayerId,
  instanceId: InstanceId,
): FormLockedAbility | null {
  if (!legal || (legal.kind !== "turn" && legal.kind !== "notYourTurn")) return null;
  const usable = legal.legal.some(
    (entry) => entry.action.kind === "useAbility" && entry.action.instanceId === instanceId,
  );
  if (usable) return null;
  const refused = legal.illegal.find(
    (entry) =>
      entry.action.kind === "useAbility" && entry.action.instanceId === instanceId && entry.reason === "wrong_form",
  );
  if (!refused || refused.action.kind !== "useAbility") return null;
  const needs = neededForm(state, playerId);
  return needs ? { abilityId: refused.action.abilityId, needs } : null;
}

/** The form a `wrong_form` refusal asks of `playerId`: the one they are not in (a form is hero or alter-ego). */
export function neededForm(state: GameState, playerId: PlayerId): Form | null {
  const form = state.players.find((player) => player.playerId === playerId)?.identity.form;
  return form ? (form === "hero" ? "alterEgo" : "hero") : null;
}

/**
 * Inspect's "Right now" line for a form-locked ability: what to do about it. Off their turn (one person playing every
 * seat, looking at the other seat's turn) a player cannot flip yet, so the line says when (RRG v1.8 "Changing Form").
 */
export function formLockedSentence(needs: Form, ownTurn = true): string {
  if (needs === "hero") return t(ownTurn ? "refusal.needsHeroForm" : "refusal.needsHeroFormOnYourTurn");
  return t(ownTurn ? "refusal.needsAlterEgoForm" : "refusal.needsAlterEgoFormOnYourTurn");
}

/** The short line a scheme row draws under its name, with the ability's cost after it. */
export function formLockedLine(needs: Form, what: string): string {
  return t(needs === "hero" ? "refusal.heroFormOnly" : "refusal.alterEgoFormOnly", { what });
}
