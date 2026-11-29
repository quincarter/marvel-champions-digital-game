/**
 * The feature-neutral presenter for a button that may be dimmed but can still say why: a feature gives the `action` a tap
 * raises, whether the button is `enabled`, and (optionally) the `blocked` action a tap on the dimmed button raises instead (the
 * screen's way of saying why). Which of the three a tap means, whether the dimmed button stays pressable, and how the
 * `mc-pressed` is raised live here once, so no feature repeats the availability policy. The caller owns the meaning of both
 * actions; a feature keeps its own wrapper for domain-specific stamps.
 */
import { PRESS_EVENT, type PressDetail } from "@mc/ui";

export interface ExplainablePress<A> {
  readonly enabled: boolean;
  /** What a tap raises while enabled. */
  readonly action: A | null;
  /** What a tap raises while disabled; null makes a disabled tap do nothing. */
  readonly blocked?: A | null;
}

/** The action a tap means now: the command when enabled, the blocked explanation when not, null for nothing. */
export function pressActionOf<A>(press: ExplainablePress<A>): A | null {
  return press.enabled ? press.action : (press.blocked ?? null);
}

/** Whether a disabled button should still take a tap (so it can say why): disabled with a blocked action to raise. */
export function pressableWhenBlocked<A>(press: ExplainablePress<A>): boolean {
  return !press.enabled && (press.blocked ?? null) !== null;
}

/** Raise `mc-pressed` from `host` for what a tap means now; nothing when it means nothing. Returns whether one was raised. */
export function raisePressed<A>(host: EventTarget, press: ExplainablePress<A>): boolean {
  const action = pressActionOf(press);
  if (action === null) return false;
  host.dispatchEvent(
    new CustomEvent<PressDetail>(PRESS_EVENT, { detail: { action, hold: false }, bubbles: true, composed: true }),
  );
  return true;
}
