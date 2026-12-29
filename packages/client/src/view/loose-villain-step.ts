/**
 * What the table remembers between the steps of one replayed villain phase, so each step's own changes move once: the
 * table it began from, the one its last step left, what moved beside that step and who has been declared to defend.
 * All of it is one phase's: whatever ends the phase, or leaves its game, forgets all of it.
 */
import type { GameState, InstanceId } from "@mc/engine";

export class VillainStepMemory<Plan, Step> {
  #began: GameState | null = null;
  #from: GameState | null = null;
  #shown: { readonly plan: Plan; step: Step | null } | null = null;
  #defender: InstanceId | null = null;

  /** The character the phase's steps have last declared as a defender, while the replay's tables do not show it. */
  get defender(): InstanceId | null {
    return this.#defender;
  }

  forget(): void {
    this.#began = null;
    this.#from = null;
    this.#shown = null;
    this.#defender = null;
  }

  /** The phase is told again from its first table: going back to it moves nothing. */
  rewind(first: GameState): void {
    this.forget();
    this.#from = first;
  }

  /** The engine moved on while the table is held: the first step is read from what was on screen. */
  held(drawn: GameState | null): void {
    this.#from ??= drawn;
  }

  /** A step's motion landed. The same plan again is "Show that again": what moved beside it is returned to move again. */
  landed(plan: Plan, defender: InstanceId | null): Step | null {
    if (defender !== null) this.#defender = defender;
    if (plan === this.#shown?.plan) return this.#shown.step;
    this.#shown = { plan, step: null };
    return null;
  }

  /** The replay shows `after`: the two tables to read, and the phase's first. Null when nothing was drawn before it. */
  advance(after: GameState, drawn: GameState | null): { readonly before: GameState; readonly began: GameState } | null {
    const before = this.#from ?? drawn;
    this.#from = after;
    if (!before || before === after) return null;
    this.#began ??= before;
    return { before, began: this.#began };
  }

  /** What moved for the step just shown: kept from the first table that moved for its plan. */
  moved(step: Step): void {
    if (this.#shown && this.#shown.step === null) this.#shown.step = step;
  }

  /** A table of the replay shows the defender exhausted: from there on the tables say it themselves. */
  caughtUp(table: GameState): void {
    if (this.#defender !== null && table.instances[this.#defender]?.exhausted) this.#defender = null;
  }
}
