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
 * local player makes, else null. `local`: the choice is this device's to answer (not another seat's, not a watcher's).
 * Answered even right after the play while Back out would show (the owner's call, 2026-12-02, #1135): Undo still takes
 * it back where Undo is on.
 */
export function soleMandatoryTargetOf(choice: PendingChoice, local: boolean): string | null {
  if (!local) return null;
  // A decision made for the encounter side (first-player targets, the enemy team) is the villain phase's to show.
  if (choice.authority !== "player") return null;
  if (choice.prompt.kind !== "chooseTarget" || ENGINE_SLOTS.has(choice.prompt.slot)) return null;
  if (choice.minSelections !== 1 || choice.maxSelections !== 1 || choice.ordered) return null;
  if (choice.options.length !== 1) return null;
  return choice.options[0]!.optionId;
}

/**
 * The choices this device has auto-answered, so one is never answered twice. Choice ids come from the engine's
 * `nextChoiceSeq`, which Undo rewinds, so an id can come back for a different choice: each answer is remembered with
 * the table version it was made at (the version the choice was asked at), and a rewind to before it forgets it. A
 * rewind to that very version is Undo landing on the same question: it stays answered, so the sheet opens there
 * instead of the pick being sent again (#1135 review).
 */
export class SoleTargetMemory {
  readonly #answered = new Map<string, number>();

  has(choiceId: string): boolean {
    return this.#answered.has(choiceId);
  }

  remember(choiceId: string, version: number): void {
    this.#answered.set(choiceId, version);
  }

  /** The table went back to `version`: answers to choices asked after it never happened. */
  rewoundTo(version: number): void {
    for (const [id, at] of [...this.#answered]) if (at > version) this.#answered.delete(id);
  }

  clear(): void {
    this.#answered.clear();
  }
}
