/**
 * "Spotlight boost cards" (`settings.spotlightBoostCards`, issue #1388): each boost card an enemy is dealt opens in the
 * middle of the screen, says what its icons add to the activation, and sends that number to where it lands (the
 * enemy's ATK for an attack, the scheme its activation put threat on for a scheme) before the card settles into the boost row. A card with only
 * boost icons used to slide into the row faster than it could be read.
 *
 * Plain data, no Phaser: what the spotlight says (`boostSpotlightOf`), when the reveal cursor waits on one
 * (`boostSpotlightAt`), and the pose at any moment (`spotlightFrameAt`), so a full redraw mid-animation recreates it
 * where it had got to, the way `flipFrameAt` does for a facedown card turning over.
 */
import type { InstanceId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import type { VillainBeatSpeed } from "../settings.js";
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
  /** The flip's `boostHoldKey`: a card dealt as a boost again after a reshuffle is a new flip and plays again. */
  readonly key: string;
  readonly card: InstanceId;
  /** The big number on the card: "+2", or "+0" for a card with no icons (or icons that no longer count). */
  readonly amount: string;
  /** Whether the number goes anywhere: false for no icons, icons cancelled, or nowhere known yet, so nothing flies. */
  readonly adds: boolean;
  /** One line under the number: what it is added to. */
  readonly line: string;
  /** A second line for a card that prints a Boost ability (★), which resolves after the icons are counted. */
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
  const cancelled = boost?.cancelled === "icons" || boost?.cancelled === "discarded";
  const icons = boost && !cancelled ? boost.boostIcons : 0;
  const enemyId = beat.activation.enemyInstanceId;
  const enemy = names.nameOf(enemyId);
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
  const line = cancelled
    ? t("villain.boostSpotlight.cancelled")
    : icons === 0
      ? t("villain.boostSpotlight.none")
      : target.kind === "attack"
        ? t("villain.boostSpotlight.attack", { enemy })
        : target.kind === "scheme"
          ? t("villain.boostSpotlight.scheme", { enemy, scheme: names.nameOf(target.instanceId) })
          : schemes
            ? t("villain.boostSpotlight.schemeUnnamed", { enemy })
            : t("villain.boostSpotlight.activation", { enemy });
  const ability = names.printsBoost(card) && boost?.cancelled !== "ability" && boost?.cancelled !== "discarded";
  return {
    key: boostHoldKey(card, revealed),
    card,
    amount: `+${icons}`,
    adds: icons > 0 && target.kind !== "unknown",
    line,
    abilityLine: ability ? t("villain.boostSpotlight.ability") : null,
    target,
  };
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

/**
 * How long one spotlight plays at each Villain phase speed: long enough to read the line, short enough for a phase of
 * several cards.
 */
export function spotlightDurationMs(speed: VillainBeatSpeed): number {
  switch (speed) {
    case "slow":
      return 3000;
    case "normal":
      return 2200;
    case "fast":
      return 1400;
  }
}

/**
 * The parts of a spotlight, as fractions of its length: the card comes up facedown, turns over (the moment of not
 * knowing what it adds, the way a boost card is turned at the table), stays to be read, then its number flies.
 */
export const SPOTLIGHT_OPEN = 0.14;
export const SPOTLIGHT_TURNED = 0.3;
export const SPOTLIGHT_FLY = 0.74;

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
 */
export function spotlightFrameAt(elapsedMs: number, durationMs: number, flies: boolean): SpotlightFrame {
  const p = durationMs <= 0 ? 1 : clamp01(elapsedMs / durationMs);
  const open = easeOut(clamp01(p / SPOTLIGHT_OPEN));
  // The turn: the back narrows to nothing, then the face widens.
  const turn = easeInOut(clamp01((p - SPOTLIGHT_OPEN) / (SPOTLIGHT_TURNED - SPOTLIGHT_OPEN)));
  const side = turn < 0.5 ? "back" : "face";
  // The last part: the card shrinks away while its number travels; a card with nowhere to send it just fades.
  const leave = clamp01((p - SPOTLIGHT_FLY) / (1 - SPOTLIGHT_FLY));
  const fly = flies && p >= SPOTLIGHT_FLY ? easeInOut(clamp01(leave / 0.7)) : null;
  const land = flies && leave >= 0.7 ? clamp01((leave - 0.7) / 0.3) : null;
  const shown = clamp01((p - SPOTLIGHT_TURNED) / 0.08);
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
