/**
 * The readable beats of a command: what just happened, and to what.
 *
 * The design's brief for motion is "enough to make state changes readable, not
 * spectacle for its own sake" (PLAN.md Phase 4). The thing a player actually
 * loses track of in a card game is not *that* the board changed but *where* —
 * four damage landing on a minion and four landing on your identity look
 * identical in a log line and completely different at the table.
 *
 * So a beat is a number and a place: "−4" over Rhino, "+2 THREAT" over the main
 * scheme, "STUNNED" over the minion that just got stunned. The Board tweens
 * them off their anchor and lets them go.
 *
 * This module is plain data — no Phaser, no positions. It says what to say and
 * which card to say it over; the scene knows where that card currently is.
 */

import { shownCounterName } from "./grid-space-name.js";
import { t } from "../i18n/translate.js";
import { signedBonus } from "./log-lines.js";
import type { GameEvent, InstanceId } from "@mc/engine";

/** Which of the design's signal colors a beat speaks in. */
export type BeatTone = "damage" | "heal" | "threat" | "status" | "defeat";

export interface Beat {
  /** Stable within one command, so a list can key on it. */
  readonly id: string;
  /** The card the beat floats over. */
  readonly anchor: InstanceId;
  /** "−4", "+2 THREAT", "STUNNED". Short enough to read in one glance. */
  readonly text: string;
  readonly tone: BeatTone;
  /** Damage prevented, and whether a tough status card did it. */
  readonly prevented?: "tough" | "other";
}

/**
 * Beats for one command's events, in the order they happened.
 *
 * Only events that change a number or a state a player tracks produce one.
 * Bookkeeping (stack frames, timing windows, trigger announcements) produces
 * nothing, for the same reason the game log drops it: it is the engine talking
 * to itself.
 */
export function beatsFrom(events: readonly GameEvent[]): readonly Beat[] {
  return [...beatsByEvent(events).values()].flat();
}

/** `beatsFrom`, kept by the index of the event each came from, in order. */
export function beatsByEvent(events: readonly GameEvent[]): ReadonlyMap<number, readonly Beat[]> {
  const beats = new Map<number, Beat[]>();
  let at = 0;
  let count = 0;
  const push = (anchor: InstanceId, text: string, tone: BeatTone, prevented?: Beat["prevented"]): void => {
    const beat: Beat = { id: `${count++}`, anchor, text, tone, ...(prevented ? { prevented } : {}) };
    beats.set(at, [...(beats.get(at) ?? []), beat]);
  };

  const toughSpent = new Set(
    events.flatMap((event) =>
      event.type === "damagePrevented" && event.reason === "tough" ? [event.targetInstanceId] : [],
    ),
  );
  for (const [index, event] of events.entries()) {
    at = index;
    switch (event.type) {
      case "damageDealt":
      case "damagePlaced":
        if (event.amount > 0) push(event.targetInstanceId, `−${event.amount}`, "damage");
        break;
      case "damageHealed":
        if (event.amount > 0) push(event.targetInstanceId, `+${event.amount}`, "heal");
        break;
      case "damagePrevented":
        // "0" is the whole point of Toughness: the attack happened and did nothing.
        if (event.reason === "tough") push(event.targetInstanceId, t("beat.tough"), "status", "tough");
        else push(event.targetInstanceId, t("beat.prevented"), "status", "other");
        break;
      case "damageNotDealt":
        // "Cannot be dealt damage" (docs/phase7-wave11-scenarios.md §S3.5): nothing was dealt, so nothing prevented.
        push(event.targetInstanceId, t("beat.noDamage"), "status");
        break;
      case "threatPlaced":
        if (event.amount > 0) push(event.schemeInstanceId, t("beat.threat", { amount: `+${event.amount}` }), "threat");
        break;
      case "threatRemoved":
        if (event.amount > 0) push(event.schemeInstanceId, t("beat.threat", { amount: `−${event.amount}` }), "heal");
        break;
      case "threatPrevented":
        push(event.schemeInstanceId, t("beat.threatPrevented"), "status");
        break;
      case "threatRemovalBlocked":
        // Crisis is the commonest reason a thwart silently does nothing.
        push(event.schemeInstanceId, event.reason === "crisis" ? t("beat.crisis") : t("beat.blocked"), "status");
        break;
      case "statusGiven":
        push(event.instanceId, t(`log.status.${event.status}`).toUpperCase(), "status");
        break;
      case "statusRemoved":
        // A status card leaving says so over its card, as one arriving does (#1589 follow-up). A tough card spent on
        // damage already floats "TOUGH" from its `damagePrevented`, so it does not say it twice. Keyed by card: one
        // that loses a tough to damage and another to an effect in the same batch shows only "TOUGH" (rare, acceptable).
        if (event.status === "tough" && toughSpent.has(event.instanceId)) break;
        // A weakened or empowered card says what it did as it goes, or what it went instead of (#1827).
        if (event.reason === "activated" && event.activation) {
          const { bonus, power } = event.activation;
          const words = {
            status: t(`log.status.${event.status}`).toUpperCase(),
            amount: signedBonus(bonus),
            power: t(`beat.power.${power}`),
          };
          push(event.instanceId, t("beat.statusActivated", words), "status");
          break;
        }
        if (event.reason === "opposed" && event.insteadOf) {
          const words = {
            status: t(`log.status.${event.status}`).toUpperCase(),
            other: t(`log.status.${event.insteadOf}`).toUpperCase(),
          };
          push(event.instanceId, t("beat.statusOpposed", words), "status");
          break;
        }
        push(event.instanceId, `−${t(`log.status.${event.status}`).toUpperCase()}`, "status");
        break;
      case "characterDefeated":
      case "schemeDefeated":
        push(event.instanceId, t("beat.defeated"), "defeat");
        break;
      case "overkillSpilled":
        push(event.toInstanceId, t("beat.overkill", { amount: `−${event.amount}` }), "damage");
        break;
      case "counterAdded":
        if (event.amount > 0) push(event.instanceId, `+${event.amount} ${shownCounterName(event.counterType)}`, "heal");
        break;
      case "counterRemoved":
        if (event.amount > 0)
          push(event.instanceId, `−${event.amount} ${shownCounterName(event.counterType)}`, "damage");
        break;
      /**
       * A resolved ability's own effects usually produce their own beats
       * (damage, threat, a status), but not always — Winds of Watoomb's
       * Special just draws 3 cards, an event this module has no case for, so
       * without this a Special that only draws or moves cards fired with no
       * visible change at all. The anchor is the resolving card itself: an
       * Invocation card's own instance id, which still resolves to a rect
       * once it's sitting atop its deck (returned) or its own discard
       * (`scenes/board/zones.ts`'s `drawSeparateDecks`), so "resolve →
       * discard / return-to-top" reads as one card's own beat rather than
       * requiring a special "which pile" case here.
       */
      case "abilityResolved":
        push(event.instanceId, t("beat.resolved"), "status");
        break;
      default:
        break;
    }
  }
  return beats;
}
