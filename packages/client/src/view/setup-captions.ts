/**
 * What the panel says while a table is being set (#659): one line and its explanation for each part of the opening, with
 * the time it comes up. The times are the plan's own (`setup-timeline.ts`), so a caption and what it names never part.
 */

import { villainOf, villainStageOf, type GameState, type InstanceId } from "@mc/engine";
import { t, tPlural } from "../i18n/translate.js";
import { hpNumber } from "./hp-format.js";
import { romanStage } from "./roman-stage.js";
import { endOf, SETUP_TIMING, type OpeningPlan } from "./setup-timeline.js";

export interface SetupCaption {
  readonly at: number;
  /** Which of `SETUP_STEPS` parts it belongs to, from 1. */
  readonly step: number;
  readonly title: string;
  readonly words: string;
}

/** The table, the villain and scheme, the decks, the opening hand, and the mulligan that follows. */
export const SETUP_STEPS = 5;

export interface CaptionedVillain {
  /** "Rhino, stage I", or "War, side B" for one printed with a letter instead. */
  readonly title: string;
  readonly hp: number | null;
}

export function captionedVillain(
  game: GameState,
  panel: { readonly instanceId: InstanceId; readonly name: string; readonly hp: { readonly max: number } | null },
): CaptionedVillain {
  const villain = villainOf(game, panel.instanceId);
  const letter = villain && villainStageOf(game, panel.instanceId).stageLabel;
  const { name } = panel;
  const title = letter
    ? t("setupScreen.opening.villainSide", { name, letter })
    : villain
      ? t("setupScreen.opening.villain", { name, stage: romanStage(villain.stageIndex + 1) })
      : name;
  return { title, hp: panel.hp?.max ?? null };
}

/**
 * Which villains are told as each card is held up: those who came in on their side of the table (`sided`) with the
 * first, since no card of theirs is held.
 */
export const villainsAsTold = <Villain>(
  sided: readonly Villain[],
  heldUp: readonly Villain[],
): readonly (readonly Villain[])[] =>
  [[...sided, ...heldUp.slice(0, 1)], ...heldUp.slice(1).map((villain) => [villain])].filter((some) => some.length > 0);

export function openingCaptions(input: {
  readonly plan: OpeningPlan;
  readonly campaign: boolean;
  readonly hero: string;
  /** The villain the table is set against: the active one, where there are several. */
  readonly against: string | null;
  /** The villains told as each card is held up, in order (`villainsAsTold`). */
  readonly villains: readonly (readonly CaptionedVillain[])[];
  readonly scheme: string;
  readonly obligations: readonly string[];
  /** The hand dealt at the end, or null when none is; `name` is null for a hand this device may not see. */
  readonly hand: { readonly count: number; readonly name: string | null } | null;
}): readonly SetupCaption[] {
  const { plan, villains, scheme, obligations, hand } = input;
  const captions: SetupCaption[] = [];
  captions.push({
    at: 0,
    step: 1,
    title: t("setupScreen.title"),
    words: input.against ? t("setupScreen.opening.against", { hero: input.hero, villain: input.against }) : input.hero,
  });
  if (plan.held.length > 0)
    villains.forEach((some, i) => {
      const span = plan.held[i] ?? plan.held.at(-1)!;
      const time = (plan.held[i + 1]?.start ?? endOf(span)) - span.start;
      // Two told with one card share its time: a panel beside three buttons has no room for both names.
      some.forEach(({ title, hp }, order) => {
        captions.push({
          at: span.start + (time * order) / some.length,
          step: 2,
          title,
          words:
            hp === null
              ? t("setupScreen.opening.scheme", { scheme })
              : t("setupScreen.opening.villainWords", { hp: hpNumber(hp), scheme }),
        });
      });
    });
  // A campaign's cards drop in too quickly to read about.
  if (!input.campaign && plan.lands[0])
    captions.push({
      at: plan.lands[0].start,
      step: 3,
      title: t("setupScreen.opening.decks"),
      words:
        obligations.length === 1
          ? t("setupScreen.opening.obligation", { name: obligations[0]! })
          : obligations.length > 1
            ? tPlural("setupScreen.opening.obligations", obligations.length)
            : t("setupScreen.opening.decksWords"),
    });
  if (hand && plan.deals[0])
    captions.push({
      at: plan.deals[0].start - SETUP_TIMING.lead,
      step: 4,
      title: t(hand.name === null ? "setupScreen.openingHands" : "setupScreen.opening.hand"),
      words:
        hand.name === null
          ? tPlural("setupScreen.opening.cards", hand.count)
          : tPlural("setupScreen.opening.handWords", hand.count, { name: hand.name }),
    });
  return captions;
}

/** What a mulligan drew, once the old cards have left. */
export function swapCaption(count: number, phone: boolean): SetupCaption {
  return {
    at: SETUP_TIMING.drewAt,
    step: SETUP_STEPS,
    title: tPlural("setupScreen.swap.drew", count),
    words: t(phone ? "setupScreen.swap.whereShort" : "setupScreen.swap.where"),
  };
}

/** The caption up at `t`. */
export const captionAt = (captions: readonly SetupCaption[], t: number): SetupCaption | null =>
  captions.filter((caption) => t >= caption.at).at(-1) ?? captions[0] ?? null;
