/**
 * What the step panel of a docked villain phase says (`ui/loose-villain-panel.ts`), one fact to a line, in the app
 * language. Every number and name is the walkthrough's or the engine's own; this only words them.
 */
import { cardOf, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { boostLabelOf, defeatLineOf, type DefendChoiceView, type DefendOptionView } from "./defend-choice.js";
import type { StepAttack } from "./loose-villain-panel-model.js";
import { cardName } from "./names.js";
import { activationHeadline, breakdownOf } from "./villain-breakdown.js";
import type { SumHue, VillainSum } from "./villain-sum.js";
import type { ActivationBeat, CountedBoost } from "./villain-walkthrough.js";

type Cell = "base" | "boost" | "defense" | "damage" | "sch" | "threatMod" | "threat";

/** What each cell of `breakdownOf` is, in its order: its own labels are in the app language. */
const cellsOf = (activation: ActivationBeat, count: number): readonly Cell[] =>
  activation.kind === "attack"
    ? ["base", "boost", "defense", "damage"]
    : count > 3
      ? ["sch", "boost", "threatMod", "threat"]
      : ["sch", "boost", "threat"];

const cellWord = (cell: Cell): string => t(`villain.steps.cell.${cell}`);

/** "DAMAGE 3 = BASE 2 + BOOST 1 − DEFENSE 0", the result first. */
function breakdownWords(activation: ActivationBeat, game: GameState): string | null {
  const breakdown = breakdownOf(activation);
  if (!breakdown) return null;
  const kinds = cellsOf(activation, breakdown.cells.length);
  const total = breakdown.cells.at(-1)!;
  const terms = breakdown.cells
    .slice(0, -1)
    .map(
      (cell, i) => `${cellWord(kinds[i]!)} ${cell.value}${i < breakdown.ops.length - 1 ? ` ${breakdown.ops[i]}` : ""}`,
    )
    .join(" ");
  const scheme =
    activation.kind === "scheme" && activation.resolved
      ? ` → ${cardName(game, activation.resolved.schemeInstanceId)}`
      : "";
  return `${cellWord(kinds.at(-1)!)} ${total.value}${scheme} = ${terms}`;
}

const HUES: Readonly<Record<Cell, SumHue>> = {
  base: "atk",
  boost: "sch",
  defense: "def",
  damage: "total",
  sch: "sch",
  threatMod: "sch",
  threat: "total",
};

/**
 * Whether the numbers come to the result. They do not where a card caps the attack or sends it at a scheme instead
 * (Determined Defense), and boxes would then show a wrong sum.
 */
function addsUp(activation: ActivationBeat): boolean {
  const r = activation.resolved;
  if (!r) return false;
  return "damageDealt" in r
    ? Math.max(0, r.baseAtk + r.boostIcons - r.defenseReduction) === r.damageDealt
    : Math.max(0, r.baseSch + r.boostIcons + r.threatBonus) === r.threatPlaced;
}

/** The same sum in boxes, once the engine has worked it out. A boost's box holds its icons alone. */
function sumOf(activation: ActivationBeat, game: GameState): VillainSum | null {
  const breakdown = breakdownOf(activation);
  const words = breakdownWords(activation, game);
  if (!breakdown || !words || !activation.resolved || !addsUp(activation)) return null;
  const scheme = activation.kind === "scheme" ? activation.resolved?.schemeInstanceId : undefined;
  const usual = game.mainScheme.instanceId === scheme && !game.extraMainSchemes?.length;
  const icons = String(activation.resolved.boostIcons);
  const kinds = cellsOf(activation, breakdown.cells.length);
  return {
    boxes: breakdown.cells.map((cell, i) => {
      const kind = kinds[i]!;
      return {
        // The sign before a threat modifier is its operator.
        value: kind === "boost" ? icons : cell.value.replace(/^[+−]/, ""),
        label: cellWord(kind),
        hue: HUES[kind],
      };
    }),
    ops: breakdown.ops,
    words,
    ...(scheme && !usual ? { note: t("villain.steps.threatOn", { name: cardName(game, scheme) }) } : {}),
  };
}

function defenderWords(activation: ActivationBeat, game: GameState): string | null {
  if (activation.kind !== "attack" || !activation.defender || activation.defender.declined) return null;
  const id = activation.defender.instanceId;
  if (!id) return null;
  const name = cardName(game, id);
  if (activation.defender.labeled) return t("villain.steps.defended", { name });
  return cardOf(game, id)?.type === "ally" ? t("villain.steps.defendedAlly", { name }) : null;
}

function boostWords(activation: ActivationBeat, counted: CountedBoost | null, game: GameState): string | null {
  if (counted) {
    const what = t(counted.reason === "turnedUp" ? "villain.steps.turnedUp" : "villain.steps.counting", {
      name: counted.name,
    });
    return counted.icons === null ? what : `${what} · ${t("villain.steps.icons", { n: counted.icons })}`;
  }
  return boostNames(activation, game) ?? (activation.resolved ? null : t("villain.steps.boostFacedown"));
}

/** The boost cards turned up so far, by name in one line; null with none. */
export const boostNames = (activation: ActivationBeat, game: GameState): string | null =>
  activation.boosts.length > 0
    ? `${t("villain.steps.cell.boost")}: ${activation.boosts.map((b) => cardName(game, b.instanceId)).join(", ")}`
    : null;

/** A boost card turned up, by name with the icons it adds: none where they were cancelled or it was discarded. */
export function boostNoteOf(name: string, boost: ActivationBeat["boosts"][number] | undefined): string {
  if (!boost) return name;
  const none = boost.cancelled === "icons" || boost.cancelled === "discarded";
  return `${name} · ${t("villain.steps.icons", { n: none ? 0 : boost.boostIcons })}`;
}

/** "Rhino attacks you. Who defends?", off the defend question itself: an effect's attack has no activation yet. */
export function whoDefendsOf(
  game: GameState,
  attack: { readonly enemyInstanceId: InstanceId; readonly targetPlayerId: PlayerId },
  viewer: PlayerId | null,
  walked: ActivationBeat | null,
): string {
  const asked: ActivationBeat = {
    id: walked?.id ?? 0,
    kind: "attack",
    enemyInstanceId: attack.enemyInstanceId,
    attackedPlayerId: attack.targetPlayerId,
    boosts: [],
    defender: null,
    resolved: null,
    ...(walked?.enemyInstanceId === attack.enemyInstanceId && walked.enemyFacedownAs
      ? { enemyFacedownAs: walked.enemyFacedownAs }
      : {}),
  };
  return t("villain.steps.whoDefends", { attack: activationHeadline(asked, game, viewer, true) });
}

/** The headline and the lines of an attack or a scheme: what it came to first. */
export function activationWords(
  activation: ActivationBeat,
  game: GameState,
  viewer: PlayerId | null,
  extra: { readonly counted: CountedBoost | null; readonly said: string },
): { readonly headline: string; readonly lines: readonly string[]; readonly sum: VillainSum | null } {
  const lines = [
    breakdownWords(activation, game) ?? extra.said,
    defenderWords(activation, game),
    boostWords(activation, extra.counted, game),
  ];
  return {
    headline: activationHeadline(activation, game, viewer, true),
    lines: lines.filter((line) => !!line) as string[],
    sum: sumOf(activation, game),
  };
}

const amountWords = (option: DefendOptionView): string => {
  const amount = rangeOf(option);
  return amount ? t("villain.steps.damage", { n: amount }) : t("villain.steps.noDamage");
};

/**
 * What a mark on a defender says, and what it says instead where the card has less room, the fullest first. That it
 * falls is kept longest: the answer turns on it.
 */
export function defendMarkWords(option: DefendOptionView): readonly string[] {
  const falls = option.damageTo === null && !!option.hpAfterRange && option.hpAfterRange.high <= 0 && !!rangeOf(option);
  const all = [
    [damageWords(option), defendShort(option)].filter(Boolean).join("\n"),
    damageWords(option),
    falls ? t("board.chip.defeated") : amountWords(option),
    damageFigure(option),
  ];
  return [...new Set(all.filter((words): words is string => !!words))];
}

/** "2 damage", with what it does to whoever takes it when it kills. */
export function damageWords(option: DefendOptionView): string {
  const amount = rangeOf(option);
  const words = amountWords(option);
  // Sent elsewhere, the health read is the other card's.
  if (option.damageTo !== null || !option.hpAfterRange || !amount) return words;
  if (option.hpAfterRange.high <= 0) return t("villain.steps.defeated", { damage: words });
  return option.hpAfterRange.low <= 0 ? t("villain.steps.mayBeDefeated", { damage: words }) : words;
}

const rangeOf = ({ damageRange: range }: DefendOptionView): string | null =>
  range ? (range.low === range.high ? String(range.low) : `${range.low}–${range.high}`) : null;

/** The damage as a number or a range, for the large figure; null when the engine reports none to read. */
export function damageFigure(option: DefendOptionView): string | null {
  // Sent elsewhere, it is not this character's: `defendFacts` says whose.
  return option.damageTo === null ? rangeOf(option) : null;
}

/** An answer's facts beside its picture: the defeat first, then the health it leaves, the keywords and the cost. */
export function defendFacts(option: DefendOptionView): readonly string[] {
  const range = option.hpAfterRange;
  const falls = option.damageTo === null && range !== null && range.low <= 0 && damageFigure(option) !== null;
  const n = rangeOf(option);
  const sent =
    option.damageTo !== null && n !== null ? t("villain.steps.otherTakes", { name: option.damageTo, n }) : null;
  return [
    sent,
    falls ? damageWords(option) : null,
    option.hpLine,
    defendShort(option),
    // The picture beside it says who: a hero's other name would push the rest off a phone's line.
    option.costLine.replace(/ \([^)]*\)/, ""),
    option.tag,
  ].filter((line): line is string => !!line);
}

export function defenderLabel(option: DefendOptionView, hero: InstanceId, game: GameState): string {
  if (option.defenderInstanceId === null) return t("villain.steps.noDefense");
  return option.defenderInstanceId === hero
    ? t("defend.youDefend")
    : t("defend.defends", { name: cardName(game, option.defenderInstanceId) });
}

/** The keywords and the defeat threshold in short, for a button or a mark on the table; "" when neither applies. */
export function defendShort(option: DefendOptionView): string {
  // The threshold is left off where the damage already says the defender is defeated.
  const dies = option.hpAfterRange !== null && option.hpAfterRange.high <= 0;
  return [option.consequencesShort, dies ? null : defeatLineOf(option)].filter((part) => !!part).join(" · ");
}

/** What the picked answer comes to beyond what its tile says: the sum, the cost and whatever else applies. */
export function defendPickLines(
  option: DefendOptionView,
  game: GameState,
  /** Boost cards still facedown on the attack (`DefendSummaryView.facedownCount`). */
  boost: number,
): readonly string[] {
  const id = option.defenderInstanceId;
  return [
    t("villain.steps.sum", {
      atk: option.baseAtk,
      boost: boost > 0 ? ` ${t("villain.steps.sumBoost", { n: boost })}` : "",
      def: option.defenseReduction,
      damage: damageWords(option),
    }),
    // What it costs is the engine's: a defender may stay ready, and another card may be what exhausts.
    ...(id === null
      ? []
      : option.exhausts.length > 0
        ? option.exhausts.map((spent) => t("villain.steps.exhausts", { name: cardName(game, spent) }))
        : [
            t(game.instances[id]?.exhausted ? "villain.steps.alreadyExhausted" : "villain.steps.staysReady", {
              name: cardName(game, id),
            }),
          ]),
    // The defeat threshold is among these as a sentence.
    ...option.consequences,
    option.tag,
    ...option.reminders,
  ].filter((line) => !!line) as string[];
}

/** The attack a defend answers: its strength and the boost cards still facedown on it. */
export function attackOfDefend({ summary }: DefendChoiceView): StepAttack {
  return {
    kind: "attack",
    attacker: { instanceId: summary.attackerInstanceId, name: summary.attackerName },
    target: { instanceId: summary.targetInstanceId, name: summary.targetCardName },
    figure: String(summary.baseAtk),
    boost: summary.facedownCount > 0 ? boostLabelOf(summary, true) : null,
  };
}

/** An attack or a scheme as the walkthrough has it so far; what it comes to once it is resolved. */
export function attackOfActivation(activation: ActivationBeat, game: GameState): StepAttack {
  const name = (instanceId: InstanceId): string => cardName(game, instanceId);
  const attacker = { instanceId: activation.enemyInstanceId, name: name(activation.enemyInstanceId) };
  const boost =
    activation.boosts.length > 0 && !activation.resolved
      ? t("defend.boostShort", { count: activation.boosts.length })
      : null;
  if (activation.kind === "scheme") {
    const scheme = activation.resolved?.schemeInstanceId ?? null;
    return {
      kind: "scheme",
      attacker,
      target: scheme ? { instanceId: scheme, name: name(scheme) } : null,
      figure: activation.resolved ? String(activation.resolved.threatPlaced) : null,
      boost,
    };
  }
  const hit =
    activation.resolved?.damageTo ??
    activation.resolved?.targetInstanceId ??
    activation.defender?.instanceId ??
    game.players.find((player) => player.playerId === activation.attackedPlayerId)?.identity.instanceId ??
    null;
  return {
    kind: "attack",
    attacker,
    target: hit ? { instanceId: hit, name: name(hit) } : null,
    figure: activation.resolved ? String(activation.resolved.damageDealt) : null,
    boost,
  };
}

/**
 * A card's words from what it does on ("… draw 1 card."), for an interrupt too small for all of them: its window
 * already says when. The words unchanged where that is not plain, as in a list ("When you attack, thwart, or defend, …").
 */
export function effectFirst(text: string): string {
  const found =
    /^(?:[^:\n]{1,60}: )?(?:when|after|cuando|después de)\b[^,.:\n]*, (?!(?:or|and|o|u|y|e)\b)(.+)$/isu.exec(text);
  const rest = found?.[1];
  // Another comma before a joining word: the clause was only the start of a list.
  if (!rest || /^[^.,]{1,40}, (?:or|and|o|u|y|e)\b/iu.test(rest)) return text;
  return `… ${rest}`;
}
