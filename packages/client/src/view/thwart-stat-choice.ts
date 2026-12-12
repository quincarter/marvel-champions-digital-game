/**
 * "Thwart with?" — THW or ATK, for a basic thwart against a scheme that lets the player choose (issue #365).
 *
 * The Red House (`trors` 04139): "When a character thwarts this side scheme, they may use their ATK instead of their
 * THW." The engine has always taken the choice as `basicThwart.useAtk` (`RuleSpec thwartWithAtk`), but the board sent
 * the engine's example command, which never sets it, so a player could only ever thwart it with THW. This offers both
 * once that scheme is the target. Assault needs no question (RRG 1.8 "Assault", p. 8: the thwart always uses ATK), nor
 * does a character with a printed '—' ATK. A '—' THW cannot initiate the thwart at all (ruling June 17, 2025), so
 * the engine never lists it.
 */
import type { EngineDeps, GameState, InstanceId, LegalAction } from "@mc/engine";
import {
  basicPowerStatOf,
  basicPowerTargetStats,
  characterProfile,
  hasKeyword,
  mayThwartWithAtk,
  type PendingChoice,
  statusActive,
} from "@mc/engine";
import { t } from "../i18n/translate.js";

export interface ThwartStatOption {
  /** True for the ATK option: the command carries `useAtk: true`. */
  readonly useAtk: boolean;
  /** "THW 1" / "ATK 3". */
  readonly label: string;
  /** An ally's consequential damage for this option, 0 for a hero (RRG 1.8 "Ally", p. 7: the column of the stat used). */
  readonly consequential: number;
}

/**
 * The two ways `entry`'s character may thwart `schemeId`, THW first, or an empty list when there is nothing to ask:
 * not a basic thwart, the scheme gives no choice, the scheme has assault, or the character has no ATK to use. Nor for a
 * confused character: its thwart only discards the status card, whichever stat it would use (RRG 1.8 "Confuse,
 * Confused", p. 13).
 */
export function thwartStatOptions(
  state: GameState,
  deps: EngineDeps,
  entry: LegalAction,
  schemeId: InstanceId,
): readonly ThwartStatOption[] {
  const ref = entry.action;
  if (ref.kind !== "basicThwart" || entry.example.type !== "basicThwart") return [];
  if (entry.example.divide) return [];
  if (!mayThwartWithAtk(state, deps, schemeId) || hasKeyword(state, schemeId, "assault", deps)) return [];
  if (statusActive(state, ref.instanceId, "confused", deps)) return [];
  const profile = characterProfile(state, ref.instanceId, deps);
  if (!profile || profile.missing.includes("atk") || profile.missing.includes("thw")) return [];
  return [false, true].map((useAtk) => {
    const use = { characterInstanceId: ref.instanceId, power: "thwart", targetInstanceId: schemeId, useAtk } as const;
    const { value, consequential } = basicPowerStatOf(state, deps, entry.example.playerId, use);
    return { useAtk, label: `${useAtk ? "ATK" : "THW"} ${value}`, consequential };
  });
}

/**
 * What a choice sheet writes on each scheme when a card has a character thwart (Grapnel Launcher, Cell Phone) and one of
 * the schemes may be thwarted with either stat: the engine offers that scheme twice, and the two tiles are the same
 * card. "With THW 3" and "With ATK 2" tell them apart, and every other scheme says its stat too, so the numbers can be
 * compared. A confused character's tiles say there will be no thwart. By option id; empty when no scheme is offered twice.
 */
export function thwartStatCaptionsOf(
  state: GameState,
  choice: PendingChoice,
  deps: EngineDeps,
): ReadonlyMap<string, string> {
  const captions = new Map<string, string>();
  if (choice.prompt.kind !== "chooseBasicPowerTarget" || choice.prompt.power !== "thwart") return captions;
  const schemes = choice.options.flatMap((option) => (option.ref.kind === "card" ? [option.ref.instanceId] : []));
  if (new Set(schemes).size === schemes.length) return captions;
  for (const [optionId, { stat, value, consequential, replacedBy }] of basicPowerTargetStats(state, deps)) {
    // A confused character's thwart only discards the status card, whichever stat is picked (RRG 1.8 "Confuse,
    // Confused", p. 13), so no tile promises a number.
    if (replacedBy) {
      captions.set(optionId, t("choice.thwartConfused"));
      continue;
    }
    const words = t("choice.thwartWith", { stat: t(`trait.stat.${stat}`), value });
    captions.set(optionId, consequential > 0 ? `${words} · ${t("choice.thwartTakes", { n: consequential })}` : words);
  }
  return captions;
}
