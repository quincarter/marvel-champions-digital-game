/**
 * Which enemy attack or scheme each log line belongs to, for the new tables' log (#659), which tells one as a single row.
 * Followed through the engine's own events: an activation runs from its `enemyAttack` / `enemyScheme` beginning to its
 * end, with others nested in it, and its damage or threat lands between its result (`attackResolved`, `schemeResolved`)
 * and what it goes on to trigger (`characterAttacked`, the placement's end). Plain data, kept in `LogState`, since a
 * choice in the middle of an attack splits it over several commands.
 */
import type { GameEvent, InstanceId } from "@mc/engine";

export interface Activation {
  readonly id: string;
  readonly enemy: InstanceId;
  /** Its `enemyAttack` or `enemyScheme` has begun (`enemyActivated` comes before that). */
  readonly begun: boolean;
  /** Its result, once told: whom its damage or which scheme its threat goes to, and what became of it. */
  readonly result?: {
    readonly on: InstanceId;
    /** Damage or threat is still to land. */
    readonly landing: boolean;
    readonly landed: number;
    /** Damage of the attack dealt to others: an indirect or divided attack. */
    readonly elsewhere: number;
    /** Threat prevented. */
    readonly prevented: number;
    /** The newest damage `on` took is this attack's, so a defeat now is its doing. */
    readonly newest: boolean;
  };
}
type Result = NonNullable<Activation["result"]>;

/** What an attack or scheme came to, known when it stops landing. */
export type ActivationOutcome = Pick<Result, "landed" | "elsewhere" | "prevented">;

export interface ActivationState {
  /** The activations under way, the innermost last. */
  readonly open: readonly Activation[];
  /** How many there have been, for their ids. */
  readonly count: number;
}

export const NO_ACTIVATIONS: ActivationState = { open: [], count: 0 };

export interface ActivationStep {
  readonly state: ActivationState;
  /** The activation the event's line is part of. */
  readonly of?: string;
  readonly outcome?: { readonly of: string; readonly came: ActivationOutcome };
}

const RESULT: Omit<Result, "on"> = { landing: true, landed: 0, elsewhere: 0, prevented: 0, newest: false };

/** The enemy whose attack or scheme an event tells the result or the end of. */
function finishing(event: GameEvent): InstanceId | null {
  if (event.type === "attackResolved" || event.type === "schemeResolved") return event.enemyInstanceId;
  if (event.type !== "triggerEvent" || event.phase === "initiated") return null;
  return event.event.kind === "enemyAttack" || event.event.kind === "enemyScheme" ? event.event.enemyInstanceId : null;
}

/** The activations without those that never began, once the one they were made in goes on without them. */
function withoutStale(state: ActivationState, event: GameEvent): ActivationState {
  const enemy = finishing(event);
  const at = enemy === null ? -1 : state.open.map((each) => each.begun && each.enemy === enemy).lastIndexOf(true);
  const above = state.open.slice(at + 1);
  return at < 0 || above.length === 0 || above.some((each) => each.begun)
    ? state
    : { ...state, open: state.open.slice(0, at + 1) };
}

/** `event` taken into the activations under way. */
export function followActivations(before: ActivationState, event: GameEvent): ActivationStep {
  const state = withoutStale(before, event);
  const top = state.open.at(-1);
  const rest = state.open.slice(0, -1);
  const set = (next: Activation, count = state.count): ActivationState => ({ open: [...rest, next], count });
  const start = (enemy: InstanceId, begun: boolean): ActivationStep => {
    const next: Activation = { id: `act-${state.count}`, enemy, begun };
    return { state: { open: [...state.open, next], count: state.count + 1 }, of: next.id };
  };
  /** Its damage or threat is all in. */
  const landedOf = (activation: Activation): Pick<ActivationStep, "outcome"> => {
    const result = activation.result;
    if (!result?.landing) return {};
    const { landed, elsewhere, prevented } = result;
    return { outcome: { of: activation.id, came: { landed, elsewhere, prevented } } };
  };
  const none: ActivationStep = { state };

  switch (event.type) {
    case "enemyActivated":
      return start(event.enemyInstanceId, false);
    // Nothing is under way between turns: an activation that never said it ended goes no further.
    case "roundStarted":
    case "turnStarted":
    case "turnEnded":
      return state.open.length === 0 ? none : { state: { ...state, open: [] } };
    // A stunned or confused enemy discards the status card instead (RRG 1.8 "Stun", "Confuse"): nothing begins.
    case "statusRemoved":
      return top &&
        !top.begun &&
        top.enemy === event.instanceId &&
        (event.reason === "cancelledAttack" || event.reason === "cancelledSchemeOrThwart")
        ? { state: { ...state, open: rest } }
        : none;
    case "triggerEvent": {
      const { event: about, phase } = event;
      if (about.kind === "enemyActivating") {
        return phase === "cancelled" && top && !top.begun && top.enemy === about.enemyInstanceId
          ? { state: { ...state, open: rest } }
          : none;
      }
      if (about.kind === "enemyAttack" || about.kind === "enemyScheme") {
        if (phase === "initiated") {
          return top && !top.begun && top.enemy === about.enemyInstanceId
            ? { state: set({ ...top, begun: true }), of: top.id }
            : start(about.enemyInstanceId, true);
        }
        if (top?.enemy !== about.enemyInstanceId) return none;
        return { state: { ...state, open: rest }, of: top.id, ...landedOf(top) };
      }
      const result = top?.result;
      if (!top || !result?.landing) return none;
      const landed =
        (about.kind === "characterAttacked" && about.attackerInstanceId === top.enemy) ||
        (about.kind === "placeThreat" &&
          phase !== "initiated" &&
          about.sourceInstanceId === top.enemy &&
          about.schemeInstanceId === result.on);
      return landed ? { state: set({ ...top, result: { ...result, landing: false } }), ...landedOf(top) } : none;
    }
    case "boostCardFlipped":
      return top?.enemy === event.enemyInstanceId ? { state, of: top.id } : none;
    case "defenderDeclared":
    case "defenseDeclined":
      return top && !top.result ? { state, of: top.id } : none;
    case "attackResolved":
      return top?.enemy === event.enemyInstanceId
        ? { state: set({ ...top, result: { ...RESULT, on: event.damageTo ?? event.targetInstanceId } }), of: top.id }
        : none;
    case "schemeResolved":
      return top?.enemy === event.enemyInstanceId
        ? { state: set({ ...top, result: { ...RESULT, on: event.schemeInstanceId } }), of: top.id }
        : none;
    default:
  }

  const result = top?.result;
  if (!top || !result) return none;
  const now = (next: Partial<Result>): ActivationState => set({ ...top, result: { ...result, ...next } });
  switch (event.type) {
    case "damageDealt": {
      const own =
        result.landing && event.sourceInstanceId === top.enemy && !event.retaliate && !event.consequentialFrom;
      if (event.targetInstanceId !== result.on)
        return own ? { state: now({ elsewhere: result.elsewhere + event.amount }) } : none;
      return own
        ? { state: now({ landed: result.landed + event.amount, newest: true }), of: top.id }
        : { state: now({ newest: false }) };
    }
    case "damagePrevented":
    case "damageReduced":
      return result.landing && event.targetInstanceId === result.on ? { state, of: top.id } : none;
    case "characterDefeated":
      return result.newest && event.instanceId === result.on ? { state, of: top.id } : none;
    case "threatPrevented":
      return result.landing && event.schemeInstanceId === result.on
        ? { state: now({ prevented: result.prevented + event.amount }) }
        : none;
    case "threatPlaced":
      return result.landing && event.schemeInstanceId === result.on && event.sourceInstanceId === top.enemy
        ? { state: now({ landed: result.landed + event.amount }), of: top.id }
        : none;
    default:
      return none;
  }
}
