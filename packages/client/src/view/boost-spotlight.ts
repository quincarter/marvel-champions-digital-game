/**
 * "Spotlight boost cards" (`settings.boostSpotlight` and `boostSpotlightTime`, issue #1388): each boost card an enemy is dealt opens in the
 * middle of the screen, says what its icons add to the activation, and sends that number to where it lands (the
 * enemy's ATK for an attack, the scheme its activation put threat on for a scheme) before the card settles into the boost row. A card with only
 * boost icons used to slide into the row faster than it could be read.
 *
 * Plain data, no Phaser: what the spotlight says (`boostSpotlightOf`), when the reveal cursor waits on one
 * (`boostSpotlightAt`), and the pose at any moment (`spotlightFrameAt`), so a full redraw mid-animation recreates it
 * where it had got to, the way `flipFrameAt` does for a facedown card turning over.
 */
import type { GameEvent, GameState, InstanceId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import type { Rect } from "./layout.js";
import { boostHoldKey } from "./villain-phase-reveal.js";
import type { ActivationBeat, WalkthroughBeat } from "./villain-walkthrough.js";

/**
 * Where the boost card's icons land: the enemy's ATK, the scheme its activation puts threat on, or not known yet (the
 * enemy's, for the record). A scheme activation whose resolution the beats have not reached yet is "unknown" too: its
 * destination can be a side scheme or another player's main scheme, so nothing is named and nothing flies.
 */
export type SpotlightTarget =
  | { readonly kind: "attack"; readonly instanceId: InstanceId }
  | { readonly kind: "scheme"; readonly instanceId: InstanceId }
  | { readonly kind: "unknown"; readonly instanceId: InstanceId };

export interface BoostSpotlight {
  readonly kind: "boost";
  /** The flip's `boostHoldKey`: a card dealt as a boost again after a reshuffle is a new flip and plays again. */
  readonly key: string;
  readonly card: InstanceId;
  /** The big number on the card: its boost icons as the flip shows them ("2"), "0" for none or icons that no longer count. The count is not final: a later effect can change it, and the breakdown shows what was added. */
  readonly amount: string;
  /** Whether the number goes anywhere: false for no icons, icons cancelled, or nowhere known yet, so nothing flies. */
  readonly adds: boolean;
  /** One line under the number: what it is added to. */
  readonly line: string;
  /** A second line for a card that prints a Boost ability (★), which resolves before its icons are counted. */
  readonly abilityLine: string | null;
  readonly target: SpotlightTarget;
}

export interface SpotlightNames {
  /** A card's name as the screen prints it (`view/names.ts` `cardName`). */
  readonly nameOf: (id: InstanceId) => string;
  /** Whether a card prints a Boost ability (`@mc/engine`'s `printsBoostAbility`). */
  readonly printsBoost: (id: InstanceId) => boolean;
}

/**
 * The activation the boost card on `beat` is for, as far as the beats tell: an attack is known at the flip; a scheme
 * is known once its `schemeResolved` names the scheme that took the threat (a side scheme, another player's main
 * scheme). One an effect started ("Rhino attacks you" on Stampede) has no `enemyActivated`, so the walkthrough files it
 * as a provisional scheme until its resolution says which it was. The beats after the flip, which the walkthrough
 * already holds when the phase came in one burst, can say; only this activation's own beats are read (the card stays
 * in its boosts, and it is not dealt again after a reshuffle). Null while they don't.
 */
function settledActivation(
  beat: WalkthroughBeat,
  card: InstanceId,
  later: readonly WalkthroughBeat[],
): ActivationBeat | null {
  const activation = beat.activation;
  if (!activation) return null;
  if (activation.kind === "attack") return activation;
  if (activation.resolved) return activation;
  for (const next of later) {
    if (next.boostInstanceId === card) break;
    const settled = next.activation;
    if (!settled) continue;
    if (!settled.boosts.some((entry) => entry.instanceId === card)) break;
    if (settled.kind === "attack") return activation.provisional ? settled : null;
    if (settled.resolved) return settled;
  }
  return null;
}

/**
 * What the spotlight says for the boost card `beat` turned faceup, or null when the beat turned none up. `later` is
 * every beat after it, for an activation an effect started (`settledActivation`).
 */
export function boostSpotlightOf(
  beat: WalkthroughBeat,
  revealed: number,
  names: SpotlightNames,
  later: readonly WalkthroughBeat[] = [],
): BoostSpotlight | null {
  const card = beat.boostInstanceId;
  if (!card || !beat.activation) return null;
  const activation = settledActivation(beat, card, later);
  // Its icons as the flip left them: a cancel later in the burst is that later beat's to show, not a spoiler here.
  const boost = beat.activation.boosts.find((entry) => entry.instanceId === card);
  const enemyId = beat.activation.enemyInstanceId;
  const target: SpotlightTarget =
    activation === null
      ? { kind: "unknown", instanceId: enemyId }
      : activation.kind === "attack"
        ? { kind: "attack", instanceId: activation.enemyInstanceId }
        : activation.resolved
          ? { kind: "scheme", instanceId: activation.resolved.schemeInstanceId }
          : { kind: "unknown", instanceId: enemyId };
  // A scheme whose destination is not known yet still says it is a scheme, without naming one.
  const schemes = activation?.kind === "scheme" || (beat.activation.kind === "scheme" && !beat.activation.provisional);
  return spotlightFor(
    {
      key: boostHoldKey(card, revealed),
      card,
      enemyId,
      icons: boost?.boostIcons ?? 0,
      cancelled: boost?.cancelled ?? null,
      target,
      schemes,
    },
    names,
  );
}

/** What one flip's spotlight says and does, from what is known of it: shared by the villain phase and a player's turn. */
function spotlightFor(
  flip: {
    readonly key: string;
    readonly card: InstanceId;
    readonly enemyId: InstanceId;
    readonly icons: number;
    /** What of it was cancelled at the flip, if anything. */
    readonly cancelled: "icons" | "ability" | "discarded" | null;
    readonly target: SpotlightTarget;
    /** The activation is a scheme whose destination is not known yet. */
    readonly schemes: boolean;
  },
  names: SpotlightNames,
): BoostSpotlight {
  const { key, card, target } = flip;
  const cancelled = flip.cancelled === "icons" || flip.cancelled === "discarded";
  const icons = cancelled ? 0 : flip.icons;
  const enemy = names.nameOf(flip.enemyId);
  const line = cancelled
    ? t("villain.boostSpotlight.cancelled")
    : icons === 0
      ? t("villain.boostSpotlight.none")
      : target.kind === "attack"
        ? t("villain.boostSpotlight.attack", { enemy })
        : target.kind === "scheme"
          ? t("villain.boostSpotlight.scheme", { enemy, scheme: names.nameOf(target.instanceId) })
          : flip.schemes
            ? t("villain.boostSpotlight.schemeUnnamed", { enemy })
            : t("villain.boostSpotlight.activation", { enemy });
  const ability = names.printsBoost(card) && flip.cancelled !== "ability" && flip.cancelled !== "discarded";
  return {
    kind: "boost",
    key,
    card,
    amount: `${icons}`,
    // A Boost ability resolves before the icons count (RRG v1.8, Attack step 3b then 3c): the ability can change or end
    // the activation, so the number of a card with one does not fly ahead of it.
    adds: icons > 0 && target.kind !== "unknown" && !ability,
    line,
    abilityLine: ability ? t("villain.boostSpotlight.ability") : null,
    target,
  };
}

/** An enemy activation under way: an attack or a scheme, by this enemy. */
export interface OpenActivation {
  readonly kind: "attack" | "scheme";
  readonly enemyInstanceId: InstanceId;
}

/**
 * The enemy activations a game is in the middle of, outermost first: an attack waits on the stack for a defender, a
 * Boost ability's choice or an interrupt, and the command that answers it turns its boost cards faceup.
 */
export function openActivationsOf(game: GameState): readonly OpenActivation[] {
  const open: OpenActivation[] = [];
  // Index 0 of the stack is resolving now: the innermost. An activation is its event frame, the thing its
  // `triggerEvent` lines bracket: from "initiated" (said as the frame leaves stage "interrupts" for "apply", before its
  // interrupt window opens) until it is done. Its procedure
  // frame sits above it once it applies, so reading those too would count it twice; and an activation paused in its own
  // interrupt window has only the event frame, which the answer's command then plays out (and flips for).
  for (const frame of [...game.stack].reverse()) {
    if (frame.kind !== "event" || frame.stage === "interrupts" || frame.stage === "done" || frame.cancelled) continue;
    // An enemy attacking an enemy (Headpool's boost) is not told as an attack on a hero: its event is
    // `enemyAttacksEnemy`, and its flips are its enemy's activation, the same as in the command it began in.
    if (frame.event.kind === "enemyAttack") open.push({ kind: "attack", enemyInstanceId: frame.event.enemyInstanceId });
    if (frame.event.kind === "enemyScheme") open.push({ kind: "scheme", enemyInstanceId: frame.event.enemyInstanceId });
  }
  return open;
}

/**
 * The spotlights for the boost cards one command turned faceup outside the villain phase (#1404): an event that makes
 * the villain attack on a player's turn ("Fight Me, Coward!", Taunt), a treachery or nemesis revealed then, a
 * villainous minion's Quickstrike. The villain phase's own flips are its walkthrough's (`boostSpotlightOf`).
 *
 * A flip belongs to the innermost activation by its enemy that is open as it happens: `open` holds those the command
 * began inside (`openActivationsOf` the game before it), and the command's own `triggerEvent` lines open and close
 * others, nested ones included (a Boost ability that makes another enemy attack). A scheme names its scheme once its
 * `schemeResolved` in the same command says which; a flip with no activation open is told as its enemy's activation.
 * `keyOf` makes each flip's key unique across commands.
 */
export function turnBoostSpotlightsOf(
  events: readonly GameEvent[],
  names: SpotlightNames,
  keyOf: (index: number) => string,
  open: readonly OpenActivation[] = [],
): readonly BoostSpotlight[] {
  interface Entry extends OpenActivation {
    scheme: InstanceId | null;
    /** Open before the command began (`open`), not by an "initiated" line in it. */
    readonly seeded: boolean;
  }
  interface Flip {
    readonly index: number;
    readonly card: InstanceId;
    readonly enemyId: InstanceId;
    readonly icons: number;
    readonly entry: Entry | null;
    cancelled: "icons" | "ability" | "discarded" | null;
  }
  const stack: Entry[] = open.map((entry) => ({ ...entry, scheme: null, seeded: true }));
  const innermost = (test: (entry: Entry) => boolean): number => {
    for (let at = stack.length - 1; at >= 0; at--) if (test(stack[at]!)) return at;
    return -1;
  };
  const flips: Flip[] = [];
  events.forEach((event, index) => {
    if (event.type === "triggerEvent") {
      const trigger = event.event;
      if (trigger.kind !== "enemyAttack" && trigger.kind !== "enemyScheme") return;
      const kind = trigger.kind === "enemyAttack" ? "attack" : "scheme";
      if (event.phase === "initiated") {
        stack.push({ kind, enemyInstanceId: trigger.enemyInstanceId, scheme: null, seeded: false });
        return;
      }
      // A "cancelled" line with no "initiated" (a stunned enemy's activation, cancelled before it began) closes one
      // opened in this command if any, never an activation already open around it.
      const at = innermost(
        (entry) =>
          entry.kind === kind &&
          entry.enemyInstanceId === trigger.enemyInstanceId &&
          (event.phase === "resolved" || !entry.seeded),
      );
      if (at >= 0) stack.splice(at, 1);
      return;
    }
    if (event.type === "schemeResolved") {
      const at = innermost((entry) => entry.kind === "scheme" && entry.enemyInstanceId === event.enemyInstanceId);
      if (at >= 0) stack[at]!.scheme = event.schemeInstanceId;
      return;
    }
    if (event.type === "boostCardFlipped") {
      const at = innermost((entry) => entry.enemyInstanceId === event.enemyInstanceId);
      flips.push({
        index,
        card: event.instanceId,
        enemyId: event.enemyInstanceId,
        icons: event.boostIcons,
        entry: at >= 0 ? stack[at]! : null,
        cancelled: null,
      });
      return;
    }
    if (event.type === "boostCancelled" || event.type === "boostIgnored") {
      // An ignored card (RRG v1.8 "Ignore"; `boostIgnored`, said right after its flip) resolves no Boost ability, and
      // adds nothing unless only its ability is ignored: told as a cancel of the same reach, never as an ability to come.
      const scope =
        event.type === "boostCancelled"
          ? event.scope
          : event.abilityOnly
            ? ("ability" as const)
            : ("discarded" as const);
      for (let at = flips.length - 1; at >= 0; at--) {
        if (flips[at]!.card !== event.instanceId) continue;
        flips[at]!.cancelled = scope;
        break;
      }
    }
  });
  return flips.map((flip) => {
    const entry = flip.entry;
    // An attack's icons go to its enemy's ATK from the start; a scheme's to its scheme once that is known.
    const target: SpotlightTarget =
      entry?.kind === "attack"
        ? { kind: "attack", instanceId: flip.enemyId }
        : entry?.kind === "scheme" && entry.scheme !== null
          ? { kind: "scheme", instanceId: entry.scheme }
          : { kind: "unknown", instanceId: flip.enemyId };
    return spotlightFor(
      {
        key: keyOf(flip.index),
        card: flip.card,
        enemyId: flip.enemyId,
        icons: flip.icons,
        cancelled: flip.cancelled,
        target,
        schemes: entry?.kind === "scheme",
      },
      names,
    );
  });
}

/**
 * The spotlight due at `revealed` beats shown, or null: the beat on screen turned no boost card faceup, or this flip
 * has already played (`played` holds its `key`). Unlike the hold, it plays on the last beat known too: an attack whose
 * boost card is the last thing before a defend decision still shows what that card added.
 */
export function boostSpotlightAt(
  beats: readonly WalkthroughBeat[],
  revealed: number,
  played: ReadonlySet<string>,
  names: SpotlightNames,
): BoostSpotlight | null {
  const beat = beats[revealed - 1];
  if (!beat?.boostInstanceId) return null;
  if (played.has(boostHoldKey(beat.boostInstanceId, revealed))) return null;
  return boostSpotlightOf(beat, revealed, names, beats.slice(revealed));
}

/** The card coming up facedown and turning over: the moment of not knowing what it adds, as at the table. */
export const SPOTLIGHT_OPEN_MS = 250;
export const SPOTLIGHT_INTRO_MS = 700;
/** The number flying to where it lands and the card going: what a click, or the timer running out, starts. */
export const SPOTLIGHT_OUTRO_MS = 650;

/**
 * How one spotlight is timed. `holdMs` is how long the turned card stays to be read before it goes on its own ("Auto",
 * the chosen time less the intro and the outro), or null when it waits for a click ("Click to continue"). `releaseMs`
 * is when a click (or a key, or the pad) sent it on, measured from its start, or null while nobody has.
 */
export interface SpotlightTiming {
  readonly holdMs: number | null;
  readonly releaseMs: number | null;
}

/** The spotlight's whole time for the "Auto" setting's seconds: never less than its intro and outro. */
export function autoSpotlightHoldMs(seconds: number): number {
  return Math.max(0, seconds * 1000 - SPOTLIGHT_INTRO_MS - SPOTLIGHT_OUTRO_MS);
}

/** When the outro starts, from the spotlight's start: a click, the Auto timer, or never yet. */
export function spotlightLeaveAt(timing: SpotlightTiming): number {
  if (timing.releaseMs !== null) return Math.max(timing.releaseMs, SPOTLIGHT_INTRO_MS);
  return timing.holdMs === null ? Number.POSITIVE_INFINITY : SPOTLIGHT_INTRO_MS + timing.holdMs;
}

/** When the spotlight is over, from its start; infinite while it waits for a click. */
export function spotlightEndAt(timing: SpotlightTiming): number {
  return spotlightLeaveAt(timing) + SPOTLIGHT_OUTRO_MS;
}

export interface SpotlightFrame {
  /** The dark wash behind the card, 0 to 1. */
  readonly backdrop: number;
  /** The card's scale against its full spotlight size, and its opacity. */
  readonly cardScale: number;
  readonly cardAlpha: number;
  /** Which side of the card shows as it turns over, and its width then (1 full, 0 edge-on), as `flipFrameAt`. */
  readonly side: "back" | "face";
  readonly turnScaleX: number;
  /** The words under the card and the number on it, 0 to 1: they come once the face is up. */
  readonly textAlpha: number;
  /** How far the flying number has got from the card to its target, 0 to 1; null before it leaves. */
  readonly fly: number | null;
  /** The ring on the target as the number lands, 0 to 1; null until it lands. */
  readonly land: number | null;
}

const easeOut = (x: number): number => 1 - (1 - x) ** 3;
const easeInOut = (x: number): number => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/**
 * The spotlight `elapsedMs` in. `flies` is false for a card that adds nothing, or with nowhere on screen to send it.
 * The intro and the outro take the same time whatever the setting; only the read in between changes.
 */
export function spotlightFrameAt(elapsedMs: number, timing: SpotlightTiming, flies: boolean): SpotlightFrame {
  const open = easeOut(clamp01(elapsedMs / SPOTLIGHT_OPEN_MS));
  // The turn: the back narrows to nothing, then the face widens.
  const turn = easeInOut(clamp01((elapsedMs - SPOTLIGHT_OPEN_MS) / (SPOTLIGHT_INTRO_MS - SPOTLIGHT_OPEN_MS)));
  const side = turn < 0.5 ? "back" : "face";
  // The outro: the card shrinks away while its number travels; a card with nowhere to send it just fades.
  const leave = clamp01((elapsedMs - spotlightLeaveAt(timing)) / SPOTLIGHT_OUTRO_MS);
  const leaving = elapsedMs >= spotlightLeaveAt(timing);
  const fly = flies && leaving ? easeInOut(clamp01(leave / 0.7)) : null;
  const land = flies && leave >= 0.7 ? clamp01((leave - 0.7) / 0.3) : null;
  const shown = clamp01((elapsedMs - SPOTLIGHT_INTRO_MS) / 120);
  return {
    backdrop: open * (1 - easeOut(leave)) * 0.78,
    cardScale: (0.55 + 0.45 * open) * (1 - 0.35 * easeOut(leave)),
    cardAlpha: open * (1 - easeOut(leave)),
    side,
    turnScaleX: side === "back" ? 1 - turn * 2 : turn * 2 - 1,
    textAlpha: shown * (1 - easeOut(clamp01(leave * 1.6))),
    fly,
    land,
  };
}

/** A point along the number's flight, on a shallow arc that bows upward so it never cuts straight through the card. */
export function flightPointAt(from: Rect, to: Rect, progress: number): { readonly x: number; readonly y: number } {
  const ax = from.x + from.width / 2;
  const ay = from.y + from.height / 2;
  const bx = to.x + to.width / 2;
  const by = to.y + to.height / 2;
  const lift = Math.min(160, Math.hypot(bx - ax, by - ay) * 0.25);
  const x = ax + (bx - ax) * progress;
  const y = ay + (by - ay) * progress - Math.sin(Math.PI * progress) * lift;
  return { x, y };
}

/**
 * The spotlit card's rect: centred in `view`, as tall as half the view allows (and never wider than 60% of it), at the
 * card's 63:88 shape, with room for two lines of words below it.
 */
export function spotlightCardRect(view: Rect, textHeight: number): Rect {
  const aspect = 63 / 88;
  const height = Math.max(80, Math.min(view.height * 0.5, (view.width * 0.6) / aspect, 420));
  const width = height * aspect;
  const top = view.y + Math.max(8, (view.height - height - textHeight) / 2);
  return { x: view.x + (view.width - width) / 2, y: top, width, height };
}
