/**
 * The villain phase's motion on a table of loose cards (#659): what moves as the phase's reveal steps on, planned from
 * the table drawn before and the table drawn now. Plain data with times from 0; `scenes/board/loose/villain-motion.ts`
 * draws it. The sequence and the pacing are the walkthrough's; this only reads what changed between two of its tables.
 */
import { t } from "../i18n/translate.js";
import { animationSoundCueMs, type AnimationSound } from "./animation-sounds.js";
import { NUMBER_POP_MS } from "./number-pop.js";
import { cardOf, type GameEvent, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import type { Beat, BeatTone } from "./beats.js";

export type VillainTone = BeatTone;

export type VillainAct =
  /** The villain or a minion goes at its target and comes back. */
  | {
      readonly kind: "lunge";
      readonly card: InstanceId;
      readonly target: InstanceId;
      readonly tone: VillainTone;
      /** The aim line is drawn first ("Defends!" has not just drawn it). */
      readonly aim: boolean;
      /** Damage landed, so the target flashes and shakes. */
      readonly struck: boolean;
    }
  /** What happened to a card, said over it: a number, or a word ("TOUGH", "DEFEATED"). */
  | {
      readonly kind: "burst";
      readonly target: InstanceId;
      readonly text: string;
      readonly tone: VillainTone;
      tint?: number;
    }
  /** An encounter card dealt facedown to a player. */
  | { readonly kind: "deal"; readonly card: InstanceId; readonly playerId: PlayerId }
  /** A character steps up: "Defends!" over it, then the aim line from the enemy to it. */
  | { readonly kind: "defend"; readonly card: InstanceId; readonly enemy: InstanceId }
  /** A character that left play lifts and drops onto its pile, `hit` being when it lifts. */
  | ({ readonly kind: "defeat" } & Defeated)
  /** A revealed encounter card, resolved, goes from the phase's panel to the encounter discard. */
  | { readonly kind: "discard"; readonly card: InstanceId }
  /** A boost card dealt facedown to an enemy. */
  | { readonly kind: "boost"; readonly card: InstanceId; readonly enemy: InstanceId }
  /** "Villain phase" sweeping across the table. */
  | { readonly kind: "banner" };

/** One act and when it runs, ms from the start of its plan. `hit` is a lunge's moment of contact. */
export type TimedVillainAct = VillainAct & { readonly start: number; readonly hit: number; readonly end: number };

/** A sound and when it starts, ms from the start of the plan. */
export interface VillainCue {
  readonly name: AnimationSound;
  readonly at: number;
  /** A defeated card leaving: timed again with it (`liftAfterHits`). */
  readonly lift?: true;
}

const liftCue = (at: number): VillainCue => ({ ...heardAt("card-discarded", at), lift: true });

/** `cues` in order, with one sound never started twice at once. */
function once(cues: readonly VillainCue[]): VillainCue[] {
  const heard = new Map(cues.map((cue) => [`${cue.name} ${cue.at} ${cue.lift ?? false}`, cue]));
  return [...heard.values()].sort((a, b) => a.at - b.at);
}

/** `name` started early enough that its own moment meets `moment` on screen. */
const heardAt = (name: AnimationSound, moment: number): VillainCue => ({
  name,
  at: Math.max(0, moment - animationSoundCueMs(name)),
});

export interface VillainMotionPlan {
  readonly acts: readonly TimedVillainAct[];
  readonly cues: readonly VillainCue[];
  /** When the table may show its new numbers; 0 when nothing is held back. */
  readonly releaseAt: number;
  readonly endAt: number;
  /** Reduced motion: what shows only fades. */
  readonly still: boolean;
}

/** The aim line's head start on the lunge, and how long it is drawn (villain-attack.json). */
export const LUNGE_AIM_LEAD_MS = 420;
export const AIM_MS = 620;
/** From the start of the lunge itself: leaning back, the hit, when the way home starts and ends. */
export const LUNGE_LEAN_MS = 210;
export const LUNGE_STRIKE_MS = 400;
export const LUNGE_BACK_MS = 630;
export const LUNGE_HOME_MS = 1050;
/** The lunge's act runs on past home: a card tucked under its side is still sliding back. */
export const LUNGE_BODY_MS = 1500;
/** A lunge with its aim line, from the step: the hit, and home again. */
export const LUNGE_HIT_MS = LUNGE_AIM_LEAD_MS + LUNGE_STRIKE_MS;
export const LUNGE_MS = LUNGE_AIM_LEAD_MS + LUNGE_BODY_MS;
/** A defender's moment: the word at once, the aim line drawn once it has been read. */
export const DEFEND_WORD_AT = 60;
export const DEFEND_AIM_AT = 360;
export const DEFEND_MS = 1160;
/** How long "Defends!" is up, from when it is stamped: it bursts as a number does. */
export const DEFEND_WORD_MS = NUMBER_POP_MS;
export const DEAL_MS = 420;
export const DEAL_GAP_MS = 260;
export const BANNER_SWEEP_MS = 1250;
/** When the banner has swept in and is held to be read. */
export const BANNER_HELD_AT = 250;
/** A defeated character lifts this long after the blow, and takes this long to reach its pile (ally-defeated.json). */
export const DEFEAT_AFTER_HIT_MS = 760;
export const DEFEAT_MS = 650;
/** The least a defeated card stays to be seen, when its blow was some steps ago. */
export const DEFEAT_LEAST_MS = 200;
/** A resolved encounter card goes once what it did has burst (encounter-effect.json). */
export const DISCARD_AFTER_EFFECT_MS = 1000;
export const DISCARD_MS = 480;
/** A boost card flies to its enemy, then lies there a moment (boost-dealt.json). */
export const BOOST_FLY_MS = 480;
export const BOOST_DEAL_MS = 600;
/** A fade, which is all reduced motion shows. */
export const STILL_MS = 700;

/** The longest a still plan's texts stay up. */
export const STILL_MOST_MS = 2500;
const STILL_MORE_MS = 400;

/**
 * The reveal cursor the table has moved to (`moved`, null for a resumed phase, which lands with nothing moving) as the
 * screen shows `to`: the step to move, if any. It never goes back within a phase, so a beat shown again (a spotlight
 * draws the table one behind) does not play twice.
 */
export function motionStep(
  moved: number | null,
  to: number,
): { readonly moved: number; readonly step: { readonly from: number; readonly to: number } | null } {
  if (moved === null) return { moved: to, step: null };
  return to > moved ? { moved: to, step: { from: moved, to } } : { moved, step: null };
}

/**
 * Where the text in `slot` over a card stands: each further one `gap` on toward the middle of the table's `window`, and
 * none outside it.
 */
export function burstY(
  cardY: number,
  radius: number,
  gap: number,
  slot: number,
  window: { readonly y: number; readonly height: number },
): number {
  const top = window.y + radius;
  const bottom = Math.max(top, window.y + window.height - radius);
  const down = cardY < window.y + window.height / 2;
  const from = Math.min(bottom, Math.max(top, cardY));
  return Math.min(bottom, Math.max(top, from + (down ? gap : -gap) * slot));
}

/** `floats` as a still plan says them: numbers of one kind on a card added up, each word once. */
function summed(floats: readonly Beat[]): Beat[] {
  const seenBy = new Map<string, { beat: Beat; amount: number }>();
  for (const beat of floats) {
    const [, sign, amount, what] = /^([+−])(\d+)(.*)$/.exec(beat.text) ?? [];
    const key = JSON.stringify([beat.anchor, beat.tone, sign ?? "", what ?? beat.text]);
    const seen = seenBy.get(key);
    if (!seen) seenBy.set(key, { beat, amount: Number(amount ?? 0) });
    else if (sign) {
      seen.amount += Number(amount);
      seen.beat = { ...beat, text: `${sign}${seen.amount}${what}` };
    }
  }
  return [...seenBy.values()].map((entry) => entry.beat);
}

/**
 * An attack that was prevented whole says "Dodged!" once, on the step it strikes, in place of what that step would say
 * was prevented: the prevention itself may have been told on an earlier step.
 */
function dodged(floats: readonly Beat[], target: InstanceId): readonly Beat[] {
  return [
    ...floats.filter((float) => float.anchor !== target || float.prevented !== "other"),
    { id: "dodged", anchor: target, text: t("motion.word.dodged"), tone: "heal" },
  ];
}

/** An attack or a scheme that has just resolved: who went, and at whom. */
export interface VillainActivation {
  readonly enemy: InstanceId;
  readonly target: InstanceId;
  readonly tone: VillainTone;
  /** A character stepped up, so "Defends!" has drawn the aim line. */
  readonly defended?: true;
  /** The hit is closed with nothing dealt, and no tough status card was what stopped it. */
  readonly dodged?: true;
}

/** A character gone from play, and whose pile it is on: null for the encounter discard or the victory display. */
export interface Defeated {
  readonly card: InstanceId;
  readonly playerId: PlayerId | null;
  readonly victory?: true;
}

function pileOf(game: GameState, id: InstanceId): Omit<Defeated, "card"> | null {
  const owner = game.players.find((player) => player.discard.includes(id));
  if (owner) return { playerId: owner.playerId };
  if (Object.values(game.encounterDecks).some((deck) => deck.discard.includes(id))) return { playerId: null };
  return game.victoryDisplay.includes(id) ? { playerId: null, victory: true } : null;
}

/**
 * What went to a pile between the tables `before` and `after`: allies and minions that were in play, and those of the
 * phase's `revealed` cards that are treacheries.
 */
export function leftBetween(
  before: GameState,
  after: GameState,
  revealed: readonly InstanceId[],
): { readonly defeated: readonly Defeated[]; readonly discarded: readonly InstanceId[] } {
  const inPlay = [...before.villainArea, ...before.players.flatMap((player) => player.playArea)];
  const defeated = inPlay.flatMap((card): Defeated[] => {
    const type = cardOf(before, card)?.type;
    const character = type === "ally" || type === "minion" || Boolean(before.instances[card]?.facedownAs);
    const pile = character ? pileOf(after, card) : null;
    return pile ? [{ card, ...pile }] : [];
  });
  const discarded = [...new Set(revealed)].filter(
    (card) =>
      cardOf(after, card)?.type === "treachery" &&
      !pileOf(before, card) &&
      // One that goes to the victory display does not fly to the encounter discard.
      pileOf(after, card)?.playerId === null &&
      !pileOf(after, card)?.victory,
  );
  return { defeated, discarded };
}

export interface DealtBoost {
  readonly card: InstanceId;
  readonly enemy: InstanceId;
}

/** The boost cards dealt to an enemy between the tables `before` and `after`. */
export function boostsBetween(before: GameState, after: GameState): readonly DealtBoost[] {
  return Object.values(after.instances).flatMap((instance) => {
    const had = before.instances[instance.instanceId]?.boostCards ?? [];
    return (instance.boostCards ?? [])
      .filter((card) => !had.includes(card))
      .map((card) => ({ card, enemy: instance.instanceId }));
  });
}

export interface VillainMotionInput {
  readonly boosts?: readonly DealtBoost[];
  readonly defeated?: readonly Defeated[];
  readonly discarded?: readonly InstanceId[];
  /** The attack or scheme that strikes on this step, if one does. */
  readonly activation: VillainActivation | null;
  /** What floats over the cards on this step (`WalkthroughBeat.floats`). */
  readonly floats: readonly Beat[];
  /** Cards newly in a facedown pile, in the order dealt. */
  readonly dealt: readonly { readonly instanceId: InstanceId; readonly playerId: PlayerId }[];
  /** The phase has just begun. */
  readonly opening: boolean;
  readonly still: boolean;
  /** A character declared as a defender on this step, and whom it defends against. */
  readonly defense?: { readonly defender: InstanceId; readonly enemy: InstanceId } | null;
}

export function planVillainMotion(input: VillainMotionInput): VillainMotionPlan | null {
  const { activation, floats, dealt, opening, still } = input;
  const acts: TimedVillainAct[] = [];
  const cues: VillainCue[] = [];

  if (opening && !still) {
    acts.push({ kind: "banner", start: 0, hit: 0, end: BANNER_SWEEP_MS });
    cues.push(heardAt("phase-banner", BANNER_HELD_AT));
  }
  const lunges = activation !== null && !still && activation.enemy !== activation.target;
  let at = 0;
  if (lunges) {
    const aim = !activation.defended;
    at = aim ? LUNGE_HIT_MS : LUNGE_STRIKE_MS;
    acts.push({
      kind: "lunge",
      card: activation.enemy,
      target: activation.target,
      tone: activation.tone,
      aim,
      struck:
        activation.tone === "damage" &&
        floats.some((float) => float.anchor === activation.target && float.tone === "damage"),
      start: 0,
      hit: at,
      end: at - LUNGE_STRIKE_MS + LUNGE_BODY_MS,
    });
    cues.push(heardAt("lunge", at));
  }
  // "RESOLVED" says nothing a player can act on, and on a card mid-phase reads as if something ended.
  const told = floats.filter((float) => float.text !== "RESOLVED");
  const said = lunges && activation.dodged ? dodged(told, activation.target) : told;
  for (const { anchor, text, tone } of still ? summed(said) : said) {
    // A still text that stands for several, or shares its card with others, is given longer to be read.
    const told = still ? said.filter((float) => float.anchor === anchor).length : 1;
    const length = still ? Math.min(STILL_MOST_MS, STILL_MS + STILL_MORE_MS * (told - 1)) : NUMBER_POP_MS;
    acts.push({ kind: "burst", target: anchor, text, tone, start: at, hit: at, end: at + length });
    const sound = tone === "damage" ? "villain-strike" : tone === "threat" ? "threat-added" : null;
    // Several numbers that land together are one blow to the ear.
    if (sound && !cues.some((cue) => cue.name === sound && cue.at === at)) cues.push(heardAt(sound, at));
  }
  if (!still) {
    const blow = lunges ? at : 0;
    for (const gone of input.defeated ?? []) {
      const lift = blow + DEFEAT_AFTER_HIT_MS;
      acts.push({ kind: "defeat", ...gone, start: 0, hit: lift, end: lift + DEFEAT_MS });
      cues.push(liftCue(lift));
    }
    const after = said.length > 0 ? DISCARD_AFTER_EFFECT_MS : 0;
    for (const card of input.discarded ?? []) {
      acts.push({ kind: "discard", card, start: after, hit: after, end: after + DISCARD_MS });
      cues.push(heardAt("card-discarded", after));
    }
  }
  if (!still)
    for (const { card, enemy } of input.boosts ?? []) {
      acts.push({ kind: "boost", card, enemy, start: 0, hit: BOOST_FLY_MS, end: BOOST_DEAL_MS });
      cues.push(heardAt("encounter-dealt", 0));
    }
  if (input.defense) {
    const { defender, enemy } = input.defense;
    acts.push({ kind: "defend", card: defender, enemy, start: 0, hit: DEFEND_WORD_AT, end: DEFEND_MS });
    cues.push(heardAt("word-stamp", DEFEND_WORD_AT));
  }
  if (!still)
    dealt.forEach((card, index) => {
      const start = index * DEAL_GAP_MS;
      acts.push({
        kind: "deal",
        card: card.instanceId,
        playerId: card.playerId,
        start,
        hit: start + DEAL_MS,
        end: start + DEAL_MS,
      });
      cues.push(heardAt("encounter-dealt", start));
    });
  if (acts.length === 0) return null;
  return {
    acts,
    cues: still ? [] : once(cues),
    // Only a lunge holds the table as it was: everything else lands as it shows.
    releaseAt: at,
    endAt: Math.max(...acts.map((act) => act.end)),
    still,
  };
}

/**
 * Where each card `plan` shows something at lay as it landed: on the table as last drawn, else where a step still
 * moving had it. A defeated card goes only from where it is drawn now, or its owner's portrait; with neither it has no
 * entry and does not fly.
 */
export function placesFor<R>(
  plan: VillainMotionPlan,
  drawn: (card: InstanceId) => R | undefined,
  earlier: (card: InstanceId) => R | undefined,
  portraitOf: (playerId: PlayerId) => R | undefined,
): ReadonlyMap<InstanceId, R> {
  const places = new Map<InstanceId, R>();
  const put = (card: InstanceId, place: R | undefined): void => {
    if (place !== undefined) places.set(card, place);
  };
  const last = (card: InstanceId): void => put(card, drawn(card) ?? earlier(card));
  for (const act of plan.acts) {
    if (act.kind === "lunge") [act.card, act.target].forEach(last);
    else if (act.kind === "burst") last(act.target);
    else if (act.kind === "defend") [act.card, act.enemy].forEach(last);
    else if (act.kind === "boost") last(act.enemy);
    else if (act.kind === "defeat")
      put(act.card, drawn(act.card) ?? (act.playerId === null ? undefined : portraitOf(act.playerId)));
  }
  return places;
}

/** A defeated card's tilt in the air, in degrees. */
const LIFT_TILT = -5;

/** How a card lies: its turn in degrees, its size and the dark over it. */
export interface LaidPose {
  readonly angle: number;
  readonly scale: number;
  readonly shade: number;
}

/** A defeated card `rise` of the way up and `fall` of the way to its pile, from how it lay to `landed` of its size. */
export function defeatPose(lay: LaidPose, rise: number, fall: number, landed: number): LaidPose {
  const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
  return {
    angle: mix(mix(lay.angle, LIFT_TILT, rise), 0, fall),
    scale: mix(mix(lay.scale, 1.06, rise), landed, fall),
    shade: mix(lay.shade, 0, rise),
  };
}

/** How long, `elapsed` ms in, until the blow has landed and what it says and does has been seen. */
export function readRemaining(plan: VillainMotionPlan, elapsed: number): number {
  if (plan.still) return 0;
  const ends = plan.acts.flatMap((act) => {
    if (act.kind === "lunge") return [act.hit];
    return act.kind === "burst" || act.kind === "defeat" || act.kind === "defend" ? [act.end] : [];
  });
  return Math.max(0, ...ends.map((end) => end - elapsed));
}

/**
 * `plan` while an earlier lunge has `remaining` ms still to strike: what it says over the cards waits for the strike, as
 * the table does (an overkill or a retaliate told at Fast, before the blow has landed).
 */
export function afterStrike(plan: VillainMotionPlan, remaining: number): VillainMotionPlan {
  if (remaining <= 0 || plan.acts.some((act) => act.kind === "lunge")) return plan;
  const acts = plan.acts.map((act) => {
    const wait = act.kind === "burst" ? Math.max(0, remaining - act.start) : 0;
    return { ...act, start: act.start + wait, hit: act.hit + wait, end: act.end + wait };
  });
  return {
    ...plan,
    acts,
    cues: plan.cues
      .map((cue) =>
        cue.name === "villain-strike" || cue.name === "threat-added"
          ? { ...cue, at: Math.max(cue.at, remaining) }
          : cue,
      )
      .sort((a, b) => a.at - b.at),
    endAt: Math.max(...acts.map((act) => act.end)),
  };
}

/**
 * `plan` with each defeat timed from its card's blow where that was struck in an earlier step: `sinceHit` is how long
 * ago (negative: still to come), or null when the card was not seen struck.
 */
export function liftAfterHits(
  plan: VillainMotionPlan,
  sinceHit: (card: InstanceId) => number | null,
): VillainMotionPlan {
  let moved = false;
  const acts = plan.acts.map((act) => {
    const since = act.kind === "defeat" ? sinceHit(act.card) : null;
    if (since === null) return act;
    const lift = Math.max(DEFEAT_LEAST_MS, DEFEAT_AFTER_HIT_MS - since);
    moved = true;
    return { ...act, hit: lift, end: lift + DEFEAT_MS };
  });
  if (!moved) return plan;
  const lifts = acts.flatMap((act) => (act.kind === "defeat" ? [liftCue(act.hit)] : []));
  const cues = once([...plan.cues.filter((cue) => !cue.lift), ...lifts]);
  return { ...plan, acts, cues, endAt: Math.max(...acts.map((act) => act.end)) };
}

/**
 * `plan` without the leaving of the cards `elsewhere` shows: their lift and landing, sounds and all. A card a player
 * picked is the picked-card motion's (`scenes/board/chosen-discard-motion.ts`), so it flies and is heard once.
 */
export function withoutDefeats(plan: VillainMotionPlan, elsewhere: (card: InstanceId) => boolean): VillainMotionPlan {
  const acts = plan.acts.filter((act) => act.kind !== "defeat" || !elsewhere(act.card));
  if (acts.length === plan.acts.length) return plan;
  const lifts = acts.flatMap((act) => (act.kind === "defeat" ? [liftCue(act.hit)] : []));
  const cues = once([...plan.cues.filter((cue) => !cue.lift), ...lifts]);
  return { ...plan, acts, cues, endAt: Math.max(0, ...acts.map((act) => act.end)) };
}

/** The defender declared between the reveal cursor at `from` and at `to`; null for none, or an attack left alone. */
export function defenseBetween(
  beats: readonly VillainBeatLike[],
  from: number,
  to: number,
): { readonly defender: InstanceId; readonly enemy: InstanceId } | null {
  for (const beat of beats.slice(from, to)) {
    const defender = beat.activation?.defender?.instanceId;
    if (beat.eventType === "defenderDeclared" && defender) return { defender, enemy: beat.activation!.enemyInstanceId };
  }
  return null;
}

/** What is not floated over a card: all of it, or the one word. */
export interface Hush {
  readonly target: InstanceId;
  readonly text?: string;
}

export function hushedPlan(plan: VillainMotionPlan, hushed: readonly Hush[]): VillainMotionPlan {
  if (hushed.length === 0) return plan;
  const acts = plan.acts.filter(
    (act) =>
      act.kind !== "burst" ||
      !hushed.some((each) => each.target === act.target && (each.text === undefined || each.text === act.text)),
  );
  return acts.length === plan.acts.length ? plan : { ...plan, acts };
}

/** `plan` with the words it says of a status in `tint`; the same plan when it says none. */
export function tintedStatus(plan: VillainMotionPlan, tint: number): VillainMotionPlan {
  if (!plan.acts.some((act) => act.kind === "burst" && act.tone === "status")) return plan;
  return {
    ...plan,
    acts: plan.acts.map((act) => (act.kind === "burst" && act.tone === "status" ? { ...act, tint } : act)),
  };
}

/** The little of a walkthrough beat this reads. */
export interface VillainBeatLike {
  /** With `took`: how many beats the phase had before the command that closed the hit. */
  readonly closedFrom?: number;
  readonly eventType?: GameEvent["type"];
  readonly floats?: readonly Beat[];
  /** What the hit came to once closed, on the resolving beat (`WalkthroughBeat.took`). */
  readonly took?: number;
  readonly activation:
    | {
        readonly kind: "attack" | "scheme";
        readonly enemyInstanceId: InstanceId;
        readonly attackedPlayerId?: PlayerId;
        /** The hit is still open: its damage may yet come. */
        readonly landing?: true;
        readonly defender?: { readonly instanceId: InstanceId | null; readonly labeled?: true } | null;
        readonly resolved: {
          readonly targetInstanceId?: InstanceId;
          readonly damageTo?: InstanceId;
          readonly damageDealt?: number;
          readonly schemeInstanceId?: InstanceId;
          readonly threatPlaced?: number;
        } | null;
      }
    | null
    | undefined;
}

/** What shows an attack or a scheme stopped, where no number lands on the card. */
const STOPPED: readonly (GameEvent["type"] | undefined)[] = [
  "damagePrevented",
  "damageNotDealt",
  "threatPrevented",
  "statusRemoved",
];

/**
 * The beat an activation resolved at `resolvedAt` strikes on, so the lunge and what it does to `target` are one step:
 * the one where the number lands on it, else the one that says it was stopped, never while the hit is still open. A
 * hit closed with nothing dealt strikes on its last prevention, or, where a choice opened before it closed, on the
 * first beat told after that: an earlier one may have been passed already. Only the activation's own beats are searched
 * for the prevention. With nothing to land, the resolving beat itself; -1 while the landing has not been told.
 */
function strikeBeat(beats: readonly VillainBeatLike[], resolvedAt: number, target: InstanceId): number {
  const resolved = beats[resolvedAt]!.activation!.resolved!;
  if ((resolved.damageDealt ?? resolved.threatPlaced ?? 0) <= 0) return resolvedAt;
  const nothing = beats[resolvedAt]!.took === 0;
  let stopped = -1;
  let prevented = -1;
  for (let index = resolvedAt; index < beats.length; index++) {
    const beat = beats[index]!;
    if (beat.activation?.resolved !== resolved) break;
    const on = (beat.floats ?? []).filter((float) => float.anchor === target);
    // A number on a card whose hit took nothing is something else's.
    if (!nothing && on.some((float) => float.tone === "damage" || float.tone === "threat")) return index;
    if (nothing && on.some((float) => float.prevented)) prevented = index;
    const open = !nothing && beat.activation.landing;
    if (stopped < 0 && !open && (on.length > 0 || STOPPED.includes(beat.eventType))) stopped = index;
  }
  const at = prevented >= 0 ? prevented : stopped;
  const closedFrom = beats[resolvedAt]!.closedFrom;
  if (!nothing || closedFrom === undefined || at < 0) return at;
  if (at >= closedFrom) return at;
  return closedFrom < beats.length ? closedFrom : -1;
}

/** The attack or scheme that strikes between the reveal cursor at `from` and at `to`. */
export function resolvedBetween(
  beats: readonly VillainBeatLike[],
  from: number,
  to: number,
  game: GameState,
): VillainActivation | null {
  // By the resolution itself: the same enemy may resolve again right after (an attack an effect starts).
  const seen = new Set<object>();
  for (let index = 0; index < Math.min(to, beats.length); index++) {
    const activation = beats[index]!.activation;
    if (!activation?.resolved || seen.has(activation.resolved)) continue;
    seen.add(activation.resolved);
    const hero = game.players.find((player) => player.playerId === activation.attackedPlayerId)?.identity.instanceId;
    const scheme = activation.kind === "scheme";
    const target = scheme
      ? (activation.resolved.schemeInstanceId ?? game.mainScheme.instanceId)
      : // Damage sent elsewhere (Psychic Misdirection) is where the attack is seen to land.
        (activation.resolved.damageTo ??
        activation.resolved.targetInstanceId ??
        activation.defender?.instanceId ??
        hero);
    if (!target) continue;
    const at = strikeBeat(beats, index, target);
    const prevented = (by: Beat["prevented"]): boolean =>
      beats
        .slice(index)
        .some(
          (beat) =>
            beat.activation?.resolved === activation.resolved &&
            beat.floats?.some((float) => float.anchor === target && float.prevented === by),
        );
    if (at >= from && at < to)
      return {
        ...(beats[index]!.took === 0 && prevented("other") && !prevented("tough") ? { dodged: true as const } : {}),
        enemy: activation.enemyInstanceId,
        target,
        tone: scheme ? "threat" : "damage",
        // A "(defense)" card with nobody declared draws no "Defends!", so no aim line either.
        ...(activation.defender?.instanceId && !activation.defender.labeled ? { defended: true as const } : {}),
      };
  }
  return null;
}
