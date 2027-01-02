/**
 * The motion of one command on a table of loose cards (#659), planned from its events: who moves, when it hits and when
 * the new table may show. Plain data with times from 0; `scenes/board/loose/motion.ts` draws it. It reads what the
 * engine says happened and decides nothing.
 */
import { cueFor, type MotionCue } from "./motion-sounds.js";
import { NUMBER_POP_MS } from "./number-pop.js";
import { motion } from "../tokens.js";
import {
  EVENT_FADE_MS,
  EVENT_HIT_MS,
  EVENT_LANDS_MS,
  EVENT_RISE_MS,
  EVENT_STAY_MS,
  EVENT_STRIKE_MS,
  HELD_HIT_MS,
  PAY_GAP_MS,
  PAY_LEAD_MS,
  SPEND_MS,
} from "./loose-throw.js";
import type { GameEvent, InstanceId, PlayerId } from "@mc/engine";
import { CLIPS, POWER_LEAD_MS, powerAfterMs, powerExtraMs, powerHoldsMs, type PowerClip } from "./power-clips.js";
import type { CampaignChange } from "./loose-campaign-changes.js";
import { planCampaignMotion, stillCampaign, type CampaignAct } from "./loose-campaign-motion.js";
import {
  planSpecialMoves,
  secondDeckOf,
  stillSpecial,
  type SpecialAct,
  type SpecialInput,
} from "./loose-motion-special.js";
import { CARD_ASPECT, type Rect } from "./layout.js";

/** What a card is to the motion. */
export type MotionRole = "hero" | "ally" | "event" | "upgrade" | "support" | "enemy" | "scheme" | "other";

export interface MotionCard {
  readonly role: MotionRole;
  /** Whose card it is; null for the encounter side. */
  readonly playerId: PlayerId | null;
}

export type MotionTone = "damage" | "threat";

/** How long a beat such as "Defeated" floats over its card (`BoardMotion.drawBeats`). */
export const DEFEATED_BEAT_MS = motion.damageMs * 2.4;

/** An attacker is home upright this long before it tilts and dims (attack JSON: home at 1,970, exhausted at 2,039). */
export const TILT_REST_MS = 69;

/** One thing on the move. Every time is ms from the start of the plan. */
export type MotionAct =
  | SpecialAct
  | CampaignAct
  /** A hero or ally goes to its target and comes back. */
  | {
      readonly kind: "lunge";
      readonly card: InstanceId;
      readonly target: InstanceId;
      readonly tone: MotionTone;
      /** It was dropped on its target: no line of aim, since the arrow was one. */
      readonly dropped?: true;
      readonly start: number;
      readonly hit: number;
      readonly end: number;
      /** How long it then stands upright at home before the table shows it exhausted. */
      readonly rest?: number;
    }
  /**
   * A card is held up, then flies: an event into its target, an upgrade or support used on one, a chosen discard onto
   * its pile. `target` null with `pile` set flies to that pile; both null, it is only held up. `pile` with a target:
   * the card is also on its way to that discard pile, which waits for the hit.
   */
  | {
      readonly kind: "throw";
      readonly card: InstanceId;
      readonly from: "hand" | "table";
      readonly target: InstanceId | null;
      readonly pile: PlayerId | null;
      readonly tone: MotionTone;
      /** Already held up by the command before: no rise. */
      readonly held: boolean;
      readonly start: number;
      readonly fly: number;
      readonly hit: number;
      /** When it lies on its pile, where that is after the hit. */
      readonly lands?: number;
      readonly end: number;
    }
  /** A resource card spent for an event leaves the hand. */
  | {
      readonly kind: "spend";
      readonly card: InstanceId;
      readonly playerId: PlayerId;
      readonly start: number;
      readonly end: number;
    }
  /** A defeated card stays where it was, then lifts and drops onto its discard pile. */
  | {
      readonly kind: "defeat";
      readonly card: InstanceId;
      /** Whose pile; null for the encounter discard. */
      readonly playerId: PlayerId | null;
      /** It goes to the victory display, not a discard pile. */
      readonly victory?: true;
      /** Drawn from here (the new table may already be without it). */
      readonly start: number;
      readonly lift: number;
      readonly end: number;
    }
  /** The power of whoever lunged or threw the card, on the first enemy it hit. */
  | {
      readonly kind: "power";
      readonly card: InstanceId;
      readonly target: InstanceId;
      /** The others the same blow hit: only what the power leaves shows on them. */
      readonly also: readonly InstanceId[];
      /** Everyone it damaged who leaves their place at the blow: what it leaves there is soon over. */
      readonly gone: readonly InstanceId[];
      readonly clip: PowerClip;
      readonly start: number;
      readonly hit: number;
      readonly end: number;
    }
  /** The number on what was hit. */
  | {
      readonly kind: "burst";
      readonly target: InstanceId;
      readonly texts: readonly string[];
      readonly tone: MotionTone;
      readonly start: number;
      readonly end: number;
    };

/** A sound of the motion, and when it starts (`view/motion-sounds.ts`). */
export type { MotionCue };

export interface LooseMotionPlan {
  readonly acts: readonly MotionAct[];
  readonly cues: readonly MotionCue[];
  /** When the table may show the new state; 0 when there is nothing to hold back. */
  readonly releaseAt: number;
  readonly endAt: number;
  /** Targets whose number is a burst here, so no floating beat says it again. */
  readonly burst: ReadonlySet<InstanceId>;
  /** Cards flown here, so their ordinary travel chip is not drawn too. */
  readonly flown: ReadonlySet<InstanceId>;
  /** Cards to leave out of the old hand while it is still shown. */
  readonly leftHand: ReadonlySet<InstanceId>;
  /** An event held up while its target is picked: the next command's throw starts from the hand-held place. */
  readonly holding: InstanceId | null;
  /** An upgrade or support used with its target still to be picked: what the next command does is its doing. */
  readonly using: InstanceId | null;
}

export interface LooseMotionInput {
  readonly events: readonly GameEvent[];
  readonly card: (id: InstanceId) => MotionCard;
  /** The numbers and words floating over each card (`view/beats.ts`). */
  readonly beats: readonly { readonly anchor: InstanceId; readonly text: string }[];
  /** A decision is open after this command: the table must show the new state at once. */
  readonly choicePending: boolean;
  /** The event the command before held up, if any. */
  readonly held?: InstanceId | null;
  /** The upgrade or support the command before used, its target then still open. */
  readonly using?: InstanceId | null;
  /** What a change of form is read from; absent, none is shown. */
  readonly identity?: SpecialInput["identity"];
  readonly cardId?: SpecialInput["cardId"];
  /** What the damage a card deals looks like; absent or null, only its lunge or flight. */
  readonly power?: (card: InstanceId) => PowerClip | null;
  readonly deckOf?: SpecialInput["deckOf"];
  readonly onSide?: SpecialInput["onSide"];
  /** The character just dropped on its target: it strikes at once, since the arrow has shown where it goes. */
  readonly dropped?: InstanceId | null;
  readonly seat?: SpecialInput["seat"];
  /** Still in play after this command, though it may be defeated: a question holds it there, for one. */
  readonly inPlay?: (id: InstanceId) => boolean;
  /** What a campaign box's cards did in this command (`loose-campaign-changes.ts`). */
  readonly campaign?: readonly CampaignChange[];
}

/** Past this, what is left of a command lands plainly. Only a power longer than most may run on (`powerExtraMs`). */
export const LOOSE_MOTION_CAP_MS = 4000;

const ATTACK = { hit: 820, total: 1500, own: 1500 };
const THWART = { hit: 1045, total: 1700, own: 1045 + 760 };
/** After a drop on the target, for an attack and a thwart alike. */
const DROPPED = { hit: 331, total: 920, own: 1000 };
/** A thrown card drops into its discard pile this long after it struck. */
const DISCARD_AFTER_HIT = 620;
const USE = { fly: 1110, hit: 1500, total: 1900 };
const DISCARD = { fly: 1110, hit: 1500, total: 1500 };
/**
 * An event held up for its pick is let go this long after it starts to rise. With the end of the hold in the next
 * command's `HELD_HIT_MS`, that is the drawn hold when the pick follows at once.
 */
const PRELUDE_MS = EVENT_RISE_MS + 380;
export const DEFEAT_AFTER_HIT = 620;
const DEFEAT_AFTER_DROP = 900 - DROPPED.hit;
const DEFEAT_MS = 650;
const DEFEAT_LANDS = 650;
/** How long a number stands under reduced motion, where it only fades. */
const STILL_BURST_MS = 900;
/** A blow leaves its power's marks on no more than this many, and its number on them all. */
const MARKED_MOST = 4;
/** The next actor starts this long after the one before has hit. */
const CHAIN_AFTER_HIT = 150;

interface Act {
  readonly card: InstanceId;
  readonly role: MotionRole;
  tone: MotionTone;
  readonly targets: InstanceId[];
  /** Those of them it dealt damage to, whatever else it did first. */
  readonly damaged: InstanceId[];
  /** Nothing to burst: the target's own floating words say what happened. */
  readonly plain?: true;
}

const VILLAIN_STEPS: ReadonlySet<string> = new Set(["stepChanged", "roundStarted"]);

/** Villain phase commands (and their beats) are drawn by their own overlay, never here. */
function outOfScope(events: readonly GameEvent[]): boolean {
  return events.some((event) => VILLAIN_STEPS.has(event.type) || event.type === "gameCreated");
}

export function planLooseMotion(input: LooseMotionInput): LooseMotionPlan | null {
  const { events, card } = input;
  if (outOfScope(events)) return null;

  const playedEvent = events.flatMap((event) => {
    if (event.type === "cardPlayed" && card(event.instanceId).role === "event") return [event.instanceId];
    // The event leaving "resolving" for its pile: played by the command before, resolving in this one.
    if (
      event.type === "cardMoved" &&
      event.from.kind === "resolving" &&
      card(event.instanceId).role === "event" &&
      secondDeckOf(event, input.deckOf?.(event.instanceId) ?? null) === null
    )
      return [event.instanceId];
    return [];
  })[0];
  const eventOwner = playedEvent ? card(playedEvent).playerId : null;

  const specialInput: SpecialInput = {
    events,
    identity: input.identity ?? (() => null),
    cardId: input.cardId ?? (() => null),
    deckOf: input.deckOf ?? (() => null),
    onSide: input.onSide ?? (() => false),
    seat: input.seat ?? null,
  };
  // An Invocation's damage and threat are the card's: no character goes to them, and it has its own motion, not a power.
  const claimed = planSpecialMoves(specialInput, 0, LOOSE_MOTION_CAP_MS).claimsAt !== null;
  const acts: Act[] = [];
  const own: { readonly actor: InstanceId; readonly from: "attack" | "thwart" }[] = [];
  let acting: InstanceId | null = null;
  const hit = (source: InstanceId | null, target: InstanceId, tone: MotionTone): void => {
    if (source === null || claimed) return;
    let actor = source;
    let { role, playerId } = card(actor);
    // A labeled attack or thwart event is made by the identity: the card is what flies.
    if (playedEvent && role === "hero" && playerId === eventOwner) {
      actor = playedEvent;
      ({ role, playerId } = card(actor));
    }
    if (playerId === null || role === "enemy" || role === "scheme" || role === "other") return;
    if (actor === target) return;
    let act = acts.find((each) => each.card === actor);
    if (!act) acts.push((act = { card: actor, role, tone, targets: [], damaged: [] }));
    if (!act.targets.includes(target)) act.targets.push(target);
    if (tone === "damage" && !act.damaged.includes(target)) act.damaged.push(target);
  };

  for (const event of events) {
    switch (event.type) {
      case "cardExhausted":
        if (card(event.instanceId).role === "hero" || card(event.instanceId).role === "ally") acting = event.instanceId;
        break;
      case "basicPowerInstructed":
        acting = event.characterInstanceId;
        break;
      case "damageDealt":
        if (event.consequentialFrom) own.push({ actor: event.targetInstanceId, from: event.consequentialFrom });
        else if (!event.retaliate && event.amount > 0) {
          // An upgrade or support that makes its hero's attack is the card that was used: it is the one that flies.
          const via = event.viaInstanceId ? card(event.viaInstanceId).role : null;
          const source = via === "upgrade" || via === "support" ? event.viaInstanceId! : event.sourceInstanceId;
          hit(source, event.targetInstanceId, "damage");
        }
        break;
      // These name no source: the one acting, when the target is the encounter's.
      case "damagePrevented":
      case "damageNotDealt":
        if (card(event.targetInstanceId).role === "enemy") hit(playedEvent ?? acting, event.targetInstanceId, "damage");
        break;
      case "threatRemoved":
        hit(event.sourceInstanceId, event.schemeInstanceId, "threat");
        break;
      case "threatPrevented":
      case "threatRemovalBlocked":
        hit(playedEvent ?? acting, event.schemeInstanceId, "threat");
        break;
      default:
        break;
    }
  }

  // A use that deals nothing and removes nothing (a status, a heal) still flies to who it was for, with no burst.
  const used = events.flatMap((event) => {
    if (event.type !== "abilityResolved") return [];
    const { role } = card(event.instanceId);
    return role === "upgrade" || role === "support" ? [event.instanceId] : [];
  })[0];
  const user = playedEvent ?? used ?? input.using ?? null;
  if (user !== null && !acts.some((act) => act.card === user)) {
    const targets = events.flatMap((event) => {
      if (event.type === "statusGiven") return [event.instanceId];
      return event.type === "damageHealed" ? [event.targetInstanceId] : [];
    });
    const { role } = card(user);
    const others = [...new Set(targets)].filter((target) => target !== user);
    if (others.length > 0) acts.push({ card: user, role, tone: "damage", targets: others, damaged: [], plain: true });
  }

  const discarded = new Set(
    events.flatMap((event) => (event.type === "cardMoved" && event.to.kind === "discard" ? [event.instanceId] : [])),
  );
  const out: MotionAct[] = [];
  const cues: MotionCue[] = [];
  const burst = new Set<InstanceId>();
  const flown = new Set<InstanceId>();
  const leftHand = new Set<InstanceId>();
  const textsOf = (target: InstanceId): string[] =>
    input.beats.flatMap((beat) => (beat.anchor === target ? [beat.text] : []));
  const addBurst = (target: InstanceId, tone: MotionTone, at: number): void => {
    const texts = textsOf(target);
    if (texts.length === 0) return;
    burst.add(target);
    out.push({ kind: "burst", target, texts, tone, start: at, end: at + NUMBER_POP_MS });
  };

  // What was spent on the event leaves first; the event follows the last of it.
  const spent =
    playedEvent === undefined
      ? []
      : events.flatMap((event) =>
          event.type === "cardDiscardedFromHand" && event.why?.kind === "spent" ? [event] : [],
        );
  const eventStart = spent.length === 0 ? 0 : PAY_LEAD_MS + (spent.length - 1) * PAY_GAP_MS;

  let holding: InstanceId | null = null;
  let releaseAt = 0;
  let start = 0;
  /** When the motion is over at the latest: later with a power that takes longer than most. */
  let cap = LOOSE_MOTION_CAP_MS;
  const movedTo = (id: InstanceId) =>
    events.flatMap((event) => (event.type === "cardMoved" && event.instanceId === id ? [event.to] : []))[0] ?? null;
  /** The pile the table shows that a defeated card is on its way to, if it goes to one. */
  const pileOf = (id: InstanceId) => {
    const to = movedTo(id);
    return to?.kind === "discard" || to?.kind === "encounterDiscard" || to?.kind === "victoryDisplay" ? to : null;
  };
  // Who is gone from their place at the blow that beats them, for the next one to take. One on its way to a pile is
  // held there first, one whose When Defeated asks something has yet to leave, and the last of them stays as the game
  // ends. A villain's own next stage is still that villain.
  const ended = events.some((event) => event.type === "gameEnded");
  const gone = new Set([
    ...(input.campaign ?? []).flatMap((change) => (change.kind === "activated" ? [change.old] : [])),
    ...events.flatMap((event) =>
      event.type === "characterDefeated" &&
      !ended &&
      !pileOf(event.instanceId) &&
      // One that moved within play, as onto an ally it attaches to, has left its place too.
      (movedTo(event.instanceId) || !input.inPlay?.(event.instanceId))
        ? [event.instanceId]
        : [],
    ),
  ]);
  const hitTimes = new Map<InstanceId, number>();
  for (const act of acts) {
    const thwart = act.tone === "threat";
    const inHand = act.role === "event";
    const held = inHand && input.held === act.card;
    let next: MotionAct;
    if (act.role === "hero" || act.role === "ally") {
      const dropped = input.dropped === act.card;
      const times = dropped ? DROPPED : thwart ? THWART : ATTACK;
      next = {
        kind: "lunge",
        ...(dropped ? { dropped: true as const } : {}),
        ...(events.some((each) => each.type === "cardExhausted" && each.instanceId === act.card)
          ? { rest: TILT_REST_MS }
          : {}),
        card: act.card,
        target: act.targets[0]!,
        tone: act.tone,
        start,
        hit: start + times.hit,
        end: start + times.total,
      };
    } else {
      const pile = discarded.has(act.card) ? card(act.card).playerId : null;
      const from = inHand && !held ? Math.max(start, eventStart) : start;
      const hit = from + (!inHand ? USE.hit : held ? HELD_HIT_MS : EVENT_HIT_MS);
      const lands = inHand && pile !== null ? hit + EVENT_LANDS_MS : null;
      next = {
        kind: "throw",
        card: act.card,
        from: inHand ? "hand" : "table",
        target: act.targets[0]!,
        pile,
        tone: act.tone,
        held,
        start: from,
        fly: inHand ? hit - EVENT_STRIKE_MS : from + USE.fly,
        hit,
        ...(lands === null ? {} : { lands }),
        end: !inHand ? from + USE.total : (lands ?? hit + EVENT_STAY_MS + EVENT_FADE_MS),
      };
    }
    if (next.end > LOOSE_MOTION_CAP_MS) break;
    out.push(next);
    if (inHand) {
      flown.add(act.card);
      leftHand.add(act.card);
    }
    if (next.kind === "lunge") {
      if (!thwart) cues.push(cueFor("lunge", next.hit), cueFor("basic-attack", next.hit));
    } else {
      // One held up for its target was heard as it rose.
      if (!held) cues.push(cueFor("event-rise", next.start));
      if (!thwart) cues.push(cueFor("event-strike", next.hit));
      if (next.pile !== null) cues.push(cueFor("card-discarded", Math.min(next.hit + DISCARD_AFTER_HIT, next.end)));
    }
    if (thwart) cues.push(cueFor("basic-thwart", next.hit));
    // Not on a scheme its excess damage thwarts, or a friend it also touches.
    const [struck, ...also] = act.damaged.filter((target) => card(target).role === "enemy");
    const power = struck !== undefined ? (input.power?.(act.card) ?? null) : null;
    // A drawing to be read would be drawn on the bare table, or on who has just come in: the blow is the lunge alone.
    const clip = power && CLIPS[power].draws && act.damaged.some((target) => gone.has(target)) ? null : power;
    // One the cap would cut short is left out. One longer than most may run past it by that much.
    const room = LOOSE_MOTION_CAP_MS + (clip ? powerExtraMs(clip) : 0);
    if (struck !== undefined && clip && next.hit + powerAfterMs(clip) <= room) {
      cap = Math.max(cap, room, next.hit + powerHoldsMs(clip) + DEFEAT_MS);
      out.push({
        kind: "power",
        card: act.card,
        target: struck,
        also: also.slice(0, MARKED_MOST - 1),
        gone: act.damaged.filter((target) => gone.has(target)),
        clip,
        start: Math.max(next.start, next.hit - POWER_LEAD_MS),
        hit: next.hit,
        end: next.hit + powerAfterMs(clip),
      });
    }
    for (const target of act.targets) {
      hitTimes.set(target, next.hit);
      if (!act.plain) addBurst(target, act.tone, next.hit);
    }
    if (releaseAt === 0) releaseAt = next.hit;
    start = next.hit + CHAIN_AFTER_HIT;
  }

  // An ally's own damage follows its blow.
  for (const { actor, from } of own) {
    const act = out.find((each) => each.kind === "lunge" && each.card === actor);
    if (!act || act.kind !== "lunge") continue;
    const at = act.start + (act.dropped ? DROPPED : from === "thwart" ? THWART : ATTACK).own;
    addBurst(actor, "damage", at);
  }

  // Resource cards spent for the event: they leave first, one after the other.
  if (playedEvent !== undefined) {
    for (const [index, event] of spent.entries()) {
      const at = index * PAY_GAP_MS;
      out.push({ kind: "spend", card: event.instanceId, playerId: event.playerId, start: at, end: at + SPEND_MS });
      cues.push(cueFor("card-spent", at));
      flown.add(event.instanceId);
      leftHand.add(event.instanceId);
    }
    // Its target is still to be picked: hold it up until the pick.
    if (input.choicePending && acts.length === 0) {
      holding = playedEvent;
      out.push({
        kind: "throw",
        card: playedEvent,
        from: "hand",
        target: null,
        pile: null,
        tone: "damage",
        held: false,
        start: eventStart,
        fly: eventStart + PRELUDE_MS,
        hit: eventStart + PRELUDE_MS,
        end: eventStart + PRELUDE_MS,
      });
      cues.push(cueFor("event-rise", eventStart));
      flown.add(playedEvent);
      leftHand.add(playedEvent);
    }
  }

  // A card chosen and discarded from a hand.
  for (const event of events) {
    if (event.type !== "cardDiscardedFromHand") continue;
    if (event.why?.kind !== "cost" && event.why?.kind !== "effect") continue;
    if (start + DISCARD.total > LOOSE_MOTION_CAP_MS) break;
    out.push({
      kind: "throw",
      card: event.instanceId,
      from: "hand",
      target: null,
      pile: event.playerId,
      tone: "damage",
      held: false,
      start,
      fly: start + DISCARD.fly,
      hit: start + DISCARD.hit,
      end: start + DISCARD.total,
    });
    cues.push(cueFor("event-rise", start), cueFor("card-discarded", start + DISCARD.hit));
    flown.add(event.instanceId);
    leftHand.add(event.instanceId);
    start += CHAIN_AFTER_HIT;
  }

  // Forms and second decks follow what the characters did.
  const busy = new Map(out.flatMap((act) => (act.kind === "lunge" ? [[act.card, act.end] as const] : [])));
  const special = planSpecialMoves(specialInput, start, LOOSE_MOTION_CAP_MS, busy);
  cues.push(...special.cues);
  for (const id of special.flown) flown.add(id);
  if (releaseAt === 0) releaseAt = special.releaseAt;
  out.push(...special.acts.map((act) => (act.kind === "wash" ? act : { ...act, tableAt: releaseAt })));
  if (special.claimsAt !== null) {
    for (const event of events) {
      if (event.type === "damageDealt" && event.amount > 0 && !hitTimes.has(event.targetInstanceId)) {
        hitTimes.set(event.targetInstanceId, special.claimsAt);
        addBurst(event.targetInstanceId, "damage", special.claimsAt);
      } else if (event.type === "threatRemoved" && !hitTimes.has(event.schemeInstanceId)) {
        hitTimes.set(event.schemeInstanceId, special.claimsAt);
        addBurst(event.schemeInstanceId, "threat", special.claimsAt);
      }
    }
  }

  // Defeated by one of the hits above (or by an ally's own damage).
  for (const event of events) {
    if (event.type !== "characterDefeated" && event.type !== "schemeDefeated") continue;
    const { role, playerId: ownerId } = card(event.instanceId);
    if (role === "hero") continue;
    // Only a card on its way to a pile the table shows drops onto it; any other keeps the ordinary travel.
    const moved = pileOf(event.instanceId);
    if (!moved) continue;
    // The pile it is really on its way to: a facedown Drone goes to its player's, not the encounter's.
    const playerId = moved.kind === "discard" ? moved.playerId : moved.kind === "encounterDiscard" ? null : ownerId;
    const struck =
      hitTimes.get(event.instanceId) ??
      out.find((each) => each.kind === "burst" && each.target === event.instanceId)?.start;
    // With its blow in an earlier command (a response came between), it goes at once.
    const byDrop = out.some((each) => each.kind === "lunge" && each.dropped && each.hit === struck);
    // What a power draws on it is read first, and who still touches it is done.
    const held = out.flatMap((each) =>
      each.kind === "power" && [each.target, ...each.also].includes(event.instanceId)
        ? [each.hit + powerHoldsMs(each.clip)]
        : [],
    );
    const lift = struck === undefined ? 0 : Math.max(struck + (byDrop ? DEFEAT_AFTER_DROP : DEFEAT_AFTER_HIT), ...held);
    if (lift + DEFEAT_MS > cap) continue;
    const victory = moved.kind === "victoryDisplay";
    // The table lets go of it at the first hit, or it is in the air from its own lunge: either way the copy takes over
    // there, so it never blinks out before its own blow.
    const lunge = out.find((each) => each.kind === "lunge" && each.card === event.instanceId);
    const takesOver = struck === undefined ? 0 : Math.min(lunge ? lunge.end : releaseAt, lift);
    out.push({
      kind: "defeat",
      card: event.instanceId,
      playerId,
      ...(victory ? { victory: true as const } : {}),
      start: takesOver,
      lift,
      end: lift + DEFEAT_MS,
    });
    cues.push(cueFor("card-discarded", lift));
    flown.add(event.instanceId);
  }

  // A campaign box's cards follow the blow that set them off; their copies stand in until each lands. "My turn!"
  // waits for the last villain's "Defeated" to be over: the end of the burst that says it, else of the floating word.
  const fallen = events.flatMap((event) => (event.type === "characterDefeated" ? [event.instanceId] : []));
  const said = out.flatMap((act) => (act.kind === "burst" && fallen.includes(act.target) ? [act.end] : []));
  const quiet = said.length > 0 ? Math.max(...said) : fallen.length > 0 ? releaseAt + DEFEATED_BEAT_MS : 0;
  const campaign = planCampaignMotion(input.campaign ?? [], releaseAt, LOOSE_MOTION_CAP_MS, quiet);
  out.push(...campaign.acts);
  cues.push(...campaign.cues);
  for (const id of campaign.flown) flown.add(id);
  for (const { target, text, at, tone = "damage" } of campaign.bursts) {
    // A card this command hit already bursts with its own number.
    if (!burst.has(target))
      out.push({ kind: "burst", target, texts: [text], tone, start: at, end: at + NUMBER_POP_MS });
  }
  for (const id of campaign.said) burst.add(id);
  if (releaseAt === 0 && campaign.acts.length + campaign.bursts.length > 0) releaseAt = 1;

  if (out.length === 0 && !(input.choicePending && used !== undefined)) return null;
  // The motion lasts until the hand has closed up.
  const handLands = handLandsAt(out, leftHand);
  const closed = handLands === 0 ? 0 : handLands + HAND_CLOSE_MS;
  return {
    acts: out,
    cues: cues.sort((a, b) => a.at - b.at),
    releaseAt,
    endAt: Math.min(
      cap,
      Math.max(special.endAt, closed, ...out.map((each) => each.end + (each.kind === "lunge" ? (each.rest ?? 0) : 0))),
    ),
    burst,
    flown,
    leftHand,
    holding,
    using: input.choicePending && acts.length === 0 ? (used ?? null) : null,
  };
}

/** A plan of a campaign box's motion alone, for a step of the villain phase, which already shows the new table. */
export function campaignStepPlan(changes: readonly CampaignChange[], delay: number): LooseMotionPlan | null {
  // The phase's own floating words say its numbers, so no burst here says them again.
  const campaign = planCampaignMotion(changes, delay, LOOSE_MOTION_CAP_MS);
  if (campaign.acts.length === 0) return null;
  return {
    acts: campaign.acts,
    cues: [...campaign.cues].sort((a, b) => a.at - b.at),
    releaseAt: 0,
    endAt: Math.min(LOOSE_MOTION_CAP_MS, Math.max(...campaign.acts.map((act) => act.end))),
    burst: new Set(),
    flown: campaign.flown,
    leftHand: new Set(),
    holding: null,
    using: null,
  };
}

/** The hand closes over the places its cards left, in this long, once the last of them has landed. */
export const HAND_CLOSE_MS = 320;

/** When the last card that left the hand has landed; 0 with none. A card only held up for its target has not. */
export function handLandsAt(acts: readonly MotionAct[], leftHand: ReadonlySet<InstanceId>): number {
  let at = 0;
  for (const act of acts) {
    if (act.kind === "spend") at = Math.max(at, act.end);
    else if (act.kind === "throw" && leftHand.has(act.card) && (act.target !== null || act.pile !== null))
      at = Math.max(at, act.lands ?? act.hit);
  }
  return at;
}

/** When the last card on its way to this pile (null: the encounter discard) lands on it; 0 with none. */
export function pileLandsAt(plan: LooseMotionPlan, pile: PlayerId | "victory" | null): number {
  const playerId = pile === "victory" ? undefined : pile;
  let at = 0;
  for (const act of plan.acts) {
    if (act.kind === "spend" && act.playerId === playerId) at = Math.max(at, act.end);
    else if (act.kind === "throw" && act.pile !== null && act.pile === playerId)
      at = Math.max(at, act.lands ?? act.hit);
    else if (act.kind === "defeat" && (act.victory ? pile === "victory" : act.playerId === playerId))
      at = Math.max(at, act.lift + DEFEAT_LANDS);
  }
  return Math.min(at, plan.endAt);
}

/** Reduced motion: nothing travels and nothing is held back; the numbers and a defeated card only fade. */
export function stillPlan(plan: LooseMotionPlan): LooseMotionPlan | null {
  const acts = plan.acts.flatMap((act): MotionAct[] => {
    if (act.kind === "burst") return [{ ...act, start: 0, end: STILL_BURST_MS }];
    if (act.kind === "defeat") return [{ ...act, start: 0, lift: 0, end: DEFEAT_MS }];
    if (act.kind === "lunge" || act.kind === "throw" || act.kind === "spend" || act.kind === "power") return [];
    if (act.kind === "form" || act.kind === "turn" || act.kind === "travel") return stillSpecial(act, DEFEAT_MS);
    return stillCampaign(act, DEFEAT_MS);
  });
  if (acts.length === 0) return null;
  return {
    ...plan,
    acts,
    cues: [],
    releaseAt: 0,
    endAt: Math.max(...acts.map((act) => act.end)),
    flown: new Set(acts.flatMap((act) => (act.kind === "defeat" || act.kind === "travel" ? [act.card] : []))),
    leftHand: new Set(),
    holding: null,
    using: null,
  };
}

/**
 * How tall a hero's or villain's own card is drawn when it leaves its place. Where they fill a whole side of the table,
 * taller than any card, the card fits across that side; anywhere else it is as tall as the place it lies in.
 */
export const sideCardHeight = (place: Rect): number =>
  place.height * CARD_ASPECT <= place.width * 1.02 ? place.height : (place.width * 0.92) / CARD_ASPECT;
