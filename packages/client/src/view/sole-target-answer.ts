/**
 * A mandatory pick of one target with a single candidate has nothing to decide ("deal 1 damage to a minion" with one
 * minion in play): the Board answers it itself, through the same `resolveChoice` an answered sheet sends, so the engine
 * still checks and logs it as any pick (`targetChosen`). The engine already skips a one-option "choose a player"
 * (#1006/#1016); this is the client's counterpart for a target pick, which the engine keeps asking so that every
 * required choice with one candidate stays a prompt for the tests and the owner-facing log.
 *
 * Only the decision a card forces on the local player qualifies. Anything with a way out (`minSelections` 0: a "may" or
 * "up to"), a pick of several, a search (`chooseCards`), a payment, an order or a damage split is a real decision and is
 * asked as before.
 */
import type { PendingChoice } from "@mc/engine";

/**
 * The slots the engine fills itself for something other than a card's "choose a target": a cost's discard, a damage
 * split, the host of an attachment or the ability to use. They are payments or placements, not forced picks.
 */
const ENGINE_SLOTS: ReadonlySet<string> = new Set([
  "discard",
  "assignDamage",
  "putIntoPlayHost",
  "playFromHandHost",
  "useActionAbility",
]);

/**
 * The option id to answer with when `choice` is a mandatory single-target pick with exactly one candidate that the
 * local player makes, else null. `local`: the choice is this device's to answer (not another seat's, not a watcher's). `canBackOut`: the play that asked can still be backed out (`view/back-out.ts`).
 */
export function soleMandatoryTargetOf(choice: PendingChoice, local: boolean, canBackOut = false): string | null {
  if (!local) return null;
  // A play the owner can still back out keeps its sheet, so a misclicked card with one legal target has a way back.
  if (canBackOut) return null;
  // A decision made for the encounter side (first-player targets, the enemy team) is the villain phase's to show.
  if (choice.authority !== "player") return null;
  if (choice.prompt.kind !== "chooseTarget" || ENGINE_SLOTS.has(choice.prompt.slot)) return null;
  if (choice.minSelections !== 1 || choice.maxSelections !== 1 || choice.ordered) return null;
  if (choice.options.length !== 1) return null;
  return choice.options[0]!.optionId;
}
