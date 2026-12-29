/**
 * Which enemy attack or scheme each log line belongs to, for the new tables' log (#659), which tells one as a single row.
 * Followed through the engine's own events: an activation runs from its `enemyAttack` / `enemyScheme` beginning to its
 * end. Others may begin meanwhile and wait for it (a quickstrike minion put into play by an interrupt attacks after the
 * villain's attack, RRG 1.8 "Activation", p. 6), so each event goes to its own enemy's activation. Its damage or threat
 * lands between its result (`attackResolved`, `schemeResolved`) and what it goes on to trigger (`characterAttacked`,
 * the placement's end). Plain data, kept in `LogState`, since a choice in the middle of an attack splits it over
 * several commands.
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
  /** The activations under way, the last begun last. */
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
  const open = at < 0 ? state.open : state.open.filter((each, index) => index <= at || each.begun);
  return open.length === state.open.length ? state : { ...state, open };
}

/** The last of `open` that `is` holds for. */
const lastOf = (open: readonly Activation[], is: (each: Activation) => boolean): Activation | undefined =>
  open.filter(is).at(-1);

/** `event` taken into the activations under way. */
export function followActivations(before: ActivationState, event: GameEvent): ActivationStep {
  const state = withoutStale(before, event);
  /** The activation of `enemy` that has begun, or that has yet to. */
  const own = (enemy: InstanceId | null, begun = true): Activation | undefined =>
    lastOf(state.open, (each) => each.enemy === enemy && each.begun === begun);
  /** The one whose damage or threat lands now. */
  const told = lastOf(state.open, (each) => each.result !== undefined);
  const set = (next: Activation): ActivationState => ({
    ...state,
    open: state.open.map((each) => (each.id === next.id ? next : each)),
  });
  const without = (gone: Activation | undefined): ActivationStep =>
    gone ? { state: { ...state, open: state.open.filter((each) => each !== gone) } } : { state };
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
      return event.reason === "cancelledAttack" || event.reason === "cancelledSchemeOrThwart"
        ? without(own(event.instanceId, false))
        : none;
    case "triggerEvent": {
      const { event: about, phase } = event;
      if (about.kind === "enemyActivating")
        return phase === "cancelled" ? without(own(about.enemyInstanceId, false)) : none;
      if (about.kind === "enemyAttack" || about.kind === "enemyScheme") {
        if (phase === "initiated") {
          const waiting = own(about.enemyInstanceId, false);
          return waiting
            ? { state: set({ ...waiting, begun: true }), of: waiting.id }
            : start(about.enemyInstanceId, true);
        }
        const ending = own(about.enemyInstanceId);
        return ending ? { ...without(ending), of: ending.id, ...landedOf(ending) } : none;
      }
      const result = told?.result;
      if (!told || !result?.landing) return none;
      const landed =
        (about.kind === "characterAttacked" && about.attackerInstanceId === told.enemy) ||
        (about.kind === "placeThreat" &&
          phase !== "initiated" &&
          about.sourceInstanceId === told.enemy &&
          about.schemeInstanceId === result.on);
      return landed ? { state: set({ ...told, result: { ...result, landing: false } }), ...landedOf(told) } : none;
    }
    case "boostCardFlipped": {
      const boosted = own(event.enemyInstanceId);
      return boosted ? { state, of: boosted.id } : none;
    }
    case "defenderDeclared":
    case "defenseDeclined": {
      const defended = own(event.attackInstanceId);
      return defended && !defended.result ? { state, of: defended.id } : none;
    }
    case "attackResolved":
    case "schemeResolved": {
      const resolved = own(event.enemyInstanceId);
      if (!resolved) return none;
      const on = event.type === "schemeResolved" ? event.schemeInstanceId : (event.damageTo ?? event.targetInstanceId);
      return { state: set({ ...resolved, result: { ...RESULT, on } }), of: resolved.id };
    }
    default:
  }

  const result = told?.result;
  if (!told || !result) return none;
  const now = (next: Partial<Result>): ActivationState => set({ ...told, result: { ...result, ...next } });
  switch (event.type) {
    case "damageDealt": {
      const its =
        result.landing && event.sourceInstanceId === told.enemy && !event.retaliate && !event.consequentialFrom;
      if (event.targetInstanceId !== result.on)
        return its ? { state: now({ elsewhere: result.elsewhere + event.amount }) } : none;
      return its
        ? { state: now({ landed: result.landed + event.amount, newest: true }), of: told.id }
        : { state: now({ newest: false }) };
    }
    case "damagePrevented":
    case "damageReduced":
      return result.landing && event.targetInstanceId === result.on ? { state, of: told.id } : none;
    case "characterDefeated":
      return result.newest && event.instanceId === result.on ? { state, of: told.id } : none;
    case "threatPrevented":
      return result.landing && event.schemeInstanceId === result.on
        ? { state: now({ prevented: result.prevented + event.amount }) }
        : none;
    case "threatPlaced":
      return result.landing && event.schemeInstanceId === result.on && event.sourceInstanceId === told.enemy
        ? { state: now({ landed: result.landed + event.amount }), of: told.id }
        : none;
    default:
      return none;
  }
}
