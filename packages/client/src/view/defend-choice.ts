/**
 * The `declareDefender` pending choice, worded — W6 (docs/phase4-screen-gaps.md).
 *
 * Every number here is read off `@mc/engine`'s own `defendPreview`/`stackEntries`/`legalActions`, never restated: this
 * module only turns structured engine output into the sentences the design canvases (D10, P15) call for. The one
 * exception is a handful of static captions ("range if nobody responds") that describe what the numbers *mean* rather
 * than compute one.
 *
 * `defendChoiceViewOf` returns `null` for anything but an open `declareDefender` choice, so a caller can build the
 * dedicated defend sheet exactly where the generic `ChoiceOverlay` used to fall through to its bare option list.
 */

import { t, tPlural } from "../i18n/translate.js";
import {
  cardOf,
  cardsInPlay,
  legalActions,
  maxHitPoints,
  remainingHitPoints,
  stackEntries,
  defendPreview,
  getInstance,
  type DefendBand,
  type DefendOptionPreview,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PendingChoice,
  type PlayerId,
  type StackEntry,
  type Vars,
} from "@mc/engine";
import { attackSaverTagOf, defenseReminderLine, defenseRemindersOf } from "./combat-reminders.js";
import { defenseLockoutOf } from "./defense-lockout.js";
import { hpFraction, hpNumber } from "./hp-format.js";
import { cardName, faceUpName, shortFaceUpName, shortSeatName, youWord } from "./names.js";
import { triggerEventWords } from "./trigger-event-words.js";
import { decisionLabel } from "./villain-walkthrough.js";

/** One row of "your options" — a real `DefendOptionPreview`, worded. */
export interface DefendOptionView {
  readonly optionId: string;
  readonly selected: boolean;
  /** "decline" draws the quiet "No defense" row; "defender" draws a card-backed row. */
  readonly kind: "decline" | "defender";
  readonly defenderInstanceId: InstanceId | null;
  /** The card this option's thumbnail shows: the defender, or for "No defense" the character left to take the hit. */
  readonly pictureInstanceId: InstanceId;
  readonly title: string;
  readonly baseAtk: number;
  readonly defenseReduction: number;
  /**
   * What choosing this option costs, under its title: "Exhausts Spider-Woman · DEF 3." for a defender; for "No
   * defense", "Stays ready." while the attacked character is ready, and "Already exhausted." once it is not (#1253: a
   * Quickstrike attack after the hero exhausted to defend read "Stays ready" on an exhausted hero).
   */
  readonly costLine: string;
  /** The same numbers, for wording in another language; null with no bands. */
  readonly damageRange: { readonly low: number; readonly high: number } | null;
  /** What declaring this defender exhausts; empty for one that defends without exhausting, and for no defense. */
  readonly exhausts: readonly InstanceId[];
  /** "0 damage" / "3 damage" / "1–5 damage" — a single number exactly when the boost bound is a single number. */
  readonly damageHeadline: string;
  /**
   * "Now 3 of 4 HP → 0–1 left": the target's health before this attack and what the attack leaves it, on one line
   * (#298: an ally's damage is not on its card picture), or null when its HP isn't modeled.
   */
  readonly hpLine: string | null;
  /** `hpLine` for a narrow card: "3/4 HP → 0–1 left". */
  readonly hpLineShort: string | null;
  /**
   * The enemy an interrupt sent this attack's damage to ("Hydra Mercenary"), whose health `hpLine` is; null when the
   * attacked character takes it. A card too narrow for `hpLine` still says whose health it shows (`namedOutcomeLine`).
   */
  readonly damageTo: string | null;
  /** The target's hit points now, as numbers, for the hover popover's health plate (#298); null when not modeled. */
  readonly hpNow: { readonly current: number; readonly max: number } | null;
  /** The same range as numbers, `low` to `high` hit points left, for the compact identity panel (TB1's "10 → 8–10"). */
  readonly hpAfterRange: { readonly low: number; readonly high: number } | null;
  /** The lowest damage at which this option's target is defeated ("DEFEATED AT 2+"), or null when no band defeats it. */
  readonly defeatAt: number | null;
  /** Defeat threshold, Tough, Overkill, Retaliate — only the ones that actually apply to this option. */
  readonly consequences: readonly string[];
  readonly defeatSentence?: string;
  /**
   * The same facts as one short line, "Tough · Overkill 2 · Retaliate 1", for a card that has no room for the sentences.
   * Empty when none applies. The defeat threshold is not in it: a card that shows this line shows `defeatLineOf` too.
   * Both change what the player picks, so a card never drops them (#1449 review N2).
   */
  readonly consequencesShort: string;
  /**
   * On "No defense" for the viewer's own character: the events in their hand that stop the attack's damage instead of
   * defending ("Backflip in hand", #1424), drawn like a "prevents" note. Null otherwise.
   */
  readonly tag: string | null;
  /**
   * On "You defend": the viewer's own interrupts and responses to their hero defending, one line each, "Card: what it
   * does" (#1424), so a window is not forgotten. Empty on every other option.
   */
  readonly reminders: readonly string[];
  /** The cards behind `reminders`, one name per card (a card with two windows counts once), for the short form. */
  readonly reminderNames: readonly string[];
}

/**
 * Why this attack is happening — the question "X attacks you" alone never answered. Read off the stack and the
 * current step, never inferred from card text: an attack with a card's own frame underneath it was made *by that
 * card's effect* ("Klaw attacks you" off a treachery, a Quickstrike minion's reveal); one with nothing underneath
 * during step two of the villain phase is the ordinary activation (RRG 1.8 "Villain Phase", step 2).
 */
export interface DefendCauseView {
  /**
   * `friendlyAttack`: a friendly character made to attack its own player (Old Rivals: "Gamora attacks you"), not an
   * enemy's attack: no boost card, no villain phase step.
   */
  readonly kind: "villainActivation" | "minionActivation" | "cardEffect" | "attack" | "friendlyAttack";
  /** "Villain phase · step 2 — the villain activates" / "Card effect — Gang-Up". */
  readonly eyebrow: string;
  /** The card whose effect made the attack happen, for its scan. Null for an ordinary activation. */
  readonly sourceInstanceId: InstanceId | null;
}

export interface DefendAttackSummaryView {
  readonly attackerName: string;
  readonly targetName: string;
  /** The attacked player is the one reading, so the attack is worded "attacks you". */
  readonly targetIsViewer: boolean;
  /** The enemy making the attack and the character it is aimed at — what the matchup strip draws scans of. */
  readonly attackerInstanceId: InstanceId;
  readonly targetInstanceId: InstanceId;
  /** The target's own face-up name ("She-Hulk"), even when `targetName` reads "you". */
  readonly targetCardName: string;
  /** "Attacking you — She-Hulk" / "Attacking Doctor Strange's hero". */
  readonly targetCaption: string;
  readonly cause: DefendCauseView;
  readonly baseAtk: number;
  readonly facedownCount: number;
  /** What a forced interrupt already did to this activation, from the event frame's own `vars`. */
  readonly forcedNotes: readonly string[];
  readonly boostAbilityNote: string | null;
}

/**
 * The "+ N boost facedown" line under the attack arrow (`narrow`: the short "+N boost"), or null for a friendly
 * character's attack (Old Rivals), which gets no boost card.
 */
export function boostLabelOf(summary: DefendAttackSummaryView, narrow: boolean): string | null {
  if (summary.cause.kind === "friendlyAttack") return null;
  return narrow
    ? t("defend.boostShort", { count: summary.facedownCount })
    : t("defend.boost", { count: summary.facedownCount });
}

export interface DefendStackRowView {
  readonly frameId: string;
  readonly label: string;
  readonly openWindow: boolean;
}

export interface DefendChoiceView {
  readonly choiceId: string;
  readonly summary: DefendAttackSummaryView;
  readonly options: readonly DefendOptionView[];
  readonly stack: readonly DefendStackRowView[];
  readonly waitingOn: string;
  /** "Play a defense event" — always sourced from `legalActions`, never computed here (see its own doc comment). */
  readonly defenseEventsNote: string;
  /** What every range in `options` is honestly conditioned on — the design's own caveat, not a rules fact. */
  readonly rangeCaveat: string | null;
}

/** "0 damage" / "3 damage" / "1–5 damage", off the bands' own `damageTaken` — never the client's arithmetic. */
export function damageHeadline(bands: readonly DefendBand[]): string {
  const first = bands[0];
  const last = bands[bands.length - 1];
  if (!first || !last) return t("defend.noDamage");
  return first.damageTaken === last.damageTaken
    ? t("defend.damage", { n: first.damageTaken })
    : t("defend.damage", { n: `${first.damageTaken}–${last.damageTaken}` });
}

/** "2–5 damage" as the cards set it: "2–5 DMG". */
export const defendDamageOf = (headline: string): string => {
  const amount = headline.match(/^[\d–]+(?= )/)?.[0];
  return amount ? t("defend.damageShort", { n: amount }) : t("defend.noDamageShort");
};

/** The hit points `bands` leave a target that has `current` now, `low` to `high`; null with no bands. */
export function hpRangeFrom(
  current: number,
  bands: readonly DefendBand[],
): { readonly low: number; readonly high: number } | null {
  const first = bands[0];
  const last = bands[bands.length - 1];
  if (!first || !last) return null;
  return { low: Math.max(0, current - last.damageTaken), high: Math.max(0, current - first.damageTaken) };
}

/**
 * "Now 3 of 4 HP → 0–1 left" — the target's health now, then the range `hpRangeFrom` leaves it. `short` is the form
 * for a narrow card, as the table writes HP: "3/4 HP → 0–1 left".
 */
export function hpLineFrom(current: number, max: number, bands: readonly DefendBand[], short = false): string {
  const now = short
    ? t("defend.hpShort", { hp: hpFraction(current, max) })
    : t("defend.hpNow", { now: hpNumber(current), max: hpNumber(max) });
  const range = hpRangeFrom(current, bands);
  if (!range) return now;
  const left = range.low === range.high ? hpNumber(range.low) : `${hpNumber(range.low)}–${hpNumber(range.high)}`;
  // A spread ("0–1") counts as several.
  return `${now} → ${tPlural("defend.left", range.low === range.high ? range.high : 2, { n: left })}`;
}

/** Whether an interrupt sent this attack's damage to another enemy (Psychic Misdirection; `damagedInstanceId`). */
const redirected = (preview: DefendOptionPreview): boolean => preview.damagedInstanceId !== preview.targetInstanceId;

function hpNowOf(
  state: GameState,
  preview: DefendOptionPreview,
  deps: EngineDeps,
): { readonly current: number; readonly max: number } | null {
  const max = maxHitPoints(state, preview.targetInstanceId, deps);
  const current = remainingHitPoints(state, preview.targetInstanceId, deps);
  return max === undefined || current === undefined ? null : { current, max };
}

/**
 * The health line of the character that takes the damage. When the damage goes to another enemy it is that enemy's,
 * named first (#665: "To Hydra Mercenary: Now 4 of 4 HP → 1 left"), so a defend row cannot read as the hero's own.
 */
function hpLineOf(state: GameState, preview: DefendOptionPreview, deps: EngineDeps, short = false): string | null {
  const damaged = preview.damagedInstanceId;
  // A chosen enemy that has left play takes nothing (the damage is dealt to nobody), so it has no health to show.
  if (redirected(preview) && !cardsInPlay(state).includes(damaged)) return null;
  const max = maxHitPoints(state, damaged, deps);
  const current = remainingHitPoints(state, damaged, deps);
  if (max === undefined || current === undefined) return null;
  const line = hpLineFrom(current, max, preview.bands, short);
  return redirected(preview) ? t("defend.to", { name: shortFaceUpName(state, damaged), line }) : line;
}

/**
 * "Hydra Mercenary: 3 left": the outcome on a card too narrow for the whole health line, when the damage goes to another
 * enemy than the one attacked (#665). The outcome alone would read as the hero's own, so the name gives up letters first
 * ("Hydra Merc…: 3 left"). Null when not even three of them fit.
 */
export function namedOutcomeLine(name: string, outcome: string, fits: (line: string) => boolean): string | null {
  if (fits(`${name}: ${outcome}`)) return `${name}: ${outcome}`;
  for (let letters = name.length - 1; letters >= 3; letters--) {
    const line = `${name.slice(0, letters).trimEnd()}…: ${outcome}`;
    if (fits(line)) return line;
  }
  return null;
}

function hpAfterRange(
  state: GameState,
  preview: DefendOptionPreview,
  deps: EngineDeps,
): { readonly low: number; readonly high: number } | null {
  const current = remainingHitPoints(state, preview.targetInstanceId, deps);
  if (current === undefined) return null;
  // The attacked character takes none of a redirected attack's damage: its health stays where it is.
  return redirected(preview) ? { low: current, high: current } : hpRangeFrom(current, preview.bands);
}

/**
 * The RRG-specific facts a band range carries, extracted as plain data — pure over `bands`, so every case
 * `defend-preview.ts` computes (Tough, Overkill, Retaliate, a defeat threshold) can be checked without a `GameState`.
 */
export interface BandFacts {
  /** The lowest `damageTaken` at which some band reports the target defeated. */
  readonly defeatAt: number | null;
  /** The worst-case (highest) pre-tough damage a Tough status is protecting against, across the whole range. */
  readonly toughAbsorbsUpTo: number | null;
  readonly overkill: { readonly amount: number; readonly recipientInstanceId: InstanceId } | null;
  /** Fixed across the range by rule (RRG 1.8 "Retaliate X", p. 38) except where the defender is defeated. */
  readonly retaliate: number | null;
}

export function bandFactsOf(bands: readonly DefendBand[]): BandFacts {
  const defeated = bands.find((band) => band.defeated);
  const toughSpent = bands.some((band) => band.toughSpent);
  const overkillBand = [...bands]
    .reverse()
    .find((band) => band.overkillAmount > 0 && band.overkillToInstanceId !== null);
  const retaliating = bands.find((band) => !band.defeated);
  return {
    defeatAt: defeated ? defeated.damageTaken : null,
    toughAbsorbsUpTo: toughSpent ? (bands[bands.length - 1]?.damageDealt ?? 0) : null,
    overkill: overkillBand?.overkillToInstanceId
      ? { amount: overkillBand.overkillAmount, recipientInstanceId: overkillBand.overkillToInstanceId }
      : null,
    retaliate: retaliating && retaliating.retaliateToAttacker > 0 ? retaliating.retaliateToAttacker : null,
  };
}

/**
 * `BandFacts`, worded — the design's own phrasing ("5–7 damage, and at 6 or more the ally is defeated" —
 * `defend-preview.ts`'s doc comment). Pure over strings, so a case doesn't need a `GameState` to name it.
 */
export function consequenceLinesFrom(
  facts: BandFacts,
  targetName: string,
  overkillRecipientName: string | null,
  attackerName: string,
): readonly string[] {
  const lines: string[] = [];
  if (facts.defeatAt !== null) lines.push(t("combat.defeatedFrom", { n: facts.defeatAt, name: targetName }));
  if (facts.toughAbsorbsUpTo !== null) lines.push(t("defend.tough", { n: facts.toughAbsorbsUpTo }));
  if (facts.overkill && overkillRecipientName)
    lines.push(t("defend.overkill", { n: facts.overkill.amount, name: overkillRecipientName }));
  if (facts.retaliate !== null) lines.push(t("defend.retaliate", { n: facts.retaliate, name: attackerName }));
  return lines;
}

/** "DEFEATED AT 3+", the threshold on a line of its own; null when nothing this attack can deal defeats the target. */
export const defeatLineOf = (option: Pick<DefendOptionView, "defeatAt">): string | null =>
  option.defeatAt === null ? null : t("combat.defeatedAt", { n: option.defeatAt });

/** `BandFacts` as the short line "Tough · Overkill 2 · Retaliate 1": the keywords alone, in that order. */
export function consequencesShortFrom(facts: BandFacts, overkillHasRecipient = true): string {
  const parts: string[] = [];
  if (facts.toughAbsorbsUpTo !== null) parts.push(t("combat.toughShort"));
  if (facts.overkill && overkillHasRecipient) parts.push(t("combat.overkillShort", { n: facts.overkill.amount }));
  if (facts.retaliate !== null) parts.push(t("combat.retaliate", { n: facts.retaliate }));
  return parts.join(" · ");
}

/** The sentence among `consequences` that gives the defeat threshold, for a card that already says it above. */
function defeatSentenceOf(state: GameState, preview: DefendOptionPreview): { readonly defeatSentence?: string } {
  const { defeatAt } = bandFactsOf(preview.bands);
  if (defeatAt === null) return {};
  return {
    defeatSentence: t("combat.defeatedFrom", { n: defeatAt, name: faceUpName(state, preview.damagedInstanceId) }),
  };
}

function consequenceLines(
  state: GameState,
  attackerInstanceId: InstanceId,
  preview: DefendOptionPreview,
): readonly string[] {
  const facts = bandFactsOf(preview.bands);
  const lines = consequenceLinesFrom(
    facts,
    faceUpName(state, preview.damagedInstanceId),
    facts.overkill ? faceUpName(state, facts.overkill.recipientInstanceId) : null,
    faceUpName(state, attackerInstanceId),
  );
  // #665: a basic defense on top of Psychic Misdirection takes DEF off the damage before it is redirected (RRG 1.8
  // "Attack (Enemy Activation)" step 4, p. 8), so it only shrinks what the chosen enemy takes.
  if (redirected(preview) && preview.basicDefense && preview.defenseReduction > 0)
    return [redirectedDefenseLine(preview.defenseReduction, faceUpName(state, preview.damagedInstanceId)), ...lines];
  return lines;
}

/** "DEF 6 comes off the damage Hydra Mercenary takes." — what defending does to a redirected attack (#665). */
export const redirectedDefenseLine = (defenseReduction: number, damagedName: string): string =>
  t("defend.redirectedDef", { n: defenseReduction, name: damagedName });

/**
 * "This attack's damage goes to Hydra Mercenary instead of you." — the summary's note for a redirected attack, or, when
 * that enemy has left play since it was chosen, that nobody takes it.
 */
export const redirectNoteOf = (damagedName: string, targetName: string, inPlay = true): string =>
  inPlay ? t("defend.redirect", { to: damagedName, from: targetName }) : t("defend.redirectGone", { to: damagedName });

/** "You defend" only for the viewer's own identity; every other defender is named — RRG "Defend" lets any player's ready character answer. */
function optionTitle(
  state: GameState,
  preview: DefendOptionPreview,
  viewerId: PlayerId | null,
): { readonly kind: "decline" | "defender"; readonly title: string } {
  if (preview.defenderInstanceId === null) return { kind: "decline", title: t("defend.none") };
  const isOwnIdentity =
    cardOf(state, preview.defenderInstanceId)?.type === "hero_identity" && preview.targetPlayerId === viewerId;
  return {
    kind: "defender",
    title: isOwnIdentity
      ? t("defend.youDefend")
      : t("defend.defends", { name: faceUpName(state, preview.defenderInstanceId) }),
  };
}

/** The line under an option's title: what it exhausts, or whether the attacked character is still ready. */
export function defendCostLineOf(state: GameState, preview: DefendOptionPreview): string {
  if (preview.defenderInstanceId === null)
    return `${t(getInstance(state, preview.targetInstanceId)?.exhausted ? "defend.alreadyExhausted" : "defend.staysReady")}.`;
  const def = preview.defenseReduction > 0 ? ` · DEF ${preview.defenseReduction}` : "";
  // A defender that defends without exhausting (wave 9 §3.47, `defendsWithoutExhausting`) exhausts nobody, and may
  // already be exhausted when it defends.
  if (preview.exhausts.length === 0)
    return `${t(getInstance(state, preview.defenderInstanceId)?.exhausted ? "defend.alreadyExhausted" : "defend.staysReady")}${def}.`;
  return `${t("defend.exhausts", { names: preview.exhausts.map((id) => cardName(state, id)).join(", ") })}${def}.`;
}

function optionViewOf(
  state: GameState,
  deps: EngineDeps,
  attackerInstanceId: InstanceId,
  preview: DefendOptionPreview,
  viewerId: PlayerId | null,
  selected: readonly string[],
): DefendOptionView {
  const { kind, title } = optionTitle(state, preview, viewerId);
  return {
    optionId: preview.optionId,
    selected: selected.includes(preview.optionId),
    kind,
    defenderInstanceId: preview.defenderInstanceId,
    pictureInstanceId: preview.defenderInstanceId ?? preview.targetInstanceId,
    title,
    baseAtk: preview.baseAtk,
    defenseReduction: preview.defenseReduction,
    costLine: defendCostLineOf(state, preview),
    damageHeadline: damageHeadline(preview.bands),
    damageRange: preview.bands.length
      ? { low: preview.bands[0]!.damageTaken, high: preview.bands.at(-1)!.damageTaken }
      : null,
    exhausts: preview.exhausts,
    hpLine: hpLineOf(state, preview, deps),
    hpLineShort: hpLineOf(state, preview, deps, true),
    damageTo:
      redirected(preview) && cardsInPlay(state).includes(preview.damagedInstanceId)
        ? shortFaceUpName(state, preview.damagedInstanceId)
        : null,
    hpNow: hpNowOf(state, preview, deps),
    hpAfterRange: hpAfterRange(state, preview, deps),
    defeatAt: bandFactsOf(preview.bands).defeatAt,
    consequences: consequenceLines(state, attackerInstanceId, preview),
    ...defeatSentenceOf(state, preview),
    consequencesShort: consequencesShortFrom(bandFactsOf(preview.bands)),
    ...combatNotesOf(state, deps, preview, viewerId, attackerInstanceId),
  };
}

/**
 * The `tag` and `reminders` of an option: only for the viewer's own character, whose hand and cards are theirs to read.
 * The tag is about the character that takes the damage (`damagedInstanceId`): an ally's, or an enemy's once an interrupt
 * has sent the damage there, is not the hero's, so a card that protects only "you" is not promised.
 */
export function combatNotesOf(
  state: GameState,
  deps: EngineDeps,
  preview: DefendOptionPreview,
  viewerId: PlayerId | null,
  attackerInstanceId: InstanceId,
): Pick<DefendOptionView, "tag" | "reminders" | "reminderNames"> {
  if (viewerId === null) return { tag: null, reminders: [], reminderNames: [] };
  // For a teammate's attack too: the windows are the defender's, whom a "(defense)" ability may already have made them.
  const found = defenseRemindersOf(state, deps, viewerId, attackerInstanceId, preview);
  return {
    tag:
      preview.defenderInstanceId === null && preview.targetPlayerId === viewerId
        ? attackSaverTagOf(state, deps, viewerId, attackerInstanceId, preview)
        : null,
    reminders: found.map(defenseReminderLine),
    reminderNames: found
      .filter((reminder, index) => found.findIndex((other) => other.instanceId === reminder.instanceId) === index)
      .map((reminder) => reminder.name),
  };
}

/** What a forced interrupt already changed about this activation — the event frame's own `vars` (S5.7), never re-derived. */
export function forcedNotesOf(vars: Vars): readonly string[] {
  const notes: string[] = [];
  const atkBonus = vars.atkBonus ?? 0;
  if (atkBonus !== 0) notes.push(t("defend.forcedAtk", { n: `${atkBonus > 0 ? "+" : ""}${atkBonus}` }));
  const extraBoost = vars.extraBoost ?? 0;
  if (extraBoost > 0) notes.push(tPlural("defend.forcedBoost", extraBoost));
  if ((vars.overkill ?? 0) > 0) notes.push(t("defend.forcedOverkill"));
  return notes;
}

/** The steps of an activation the stack names; any other keeps the engine's own word. */
const STAGES = ["giveBoost", "declareDefender", "flipBoosts", "dealDamage", "placeThreat", "done"] as const;
const stageWordsOf = (stage: string): string => {
  const known = STAGES.find((name) => name === stage);
  return known ? t(`defend.stage.${known}`) : stage;
};

/**
 * A keyword's activation initiated during an ability and waiting beneath it for the ability to finish
 * (`Frame<"event">.awaitingAbility`, PR #498; rulings 137 and 194): the engine's defense lookups skip it, and so does
 * this sheet.
 */
const awaitsAbility = (state: GameState, frameId: string): boolean => waitingEnemyOf(state, frameId) !== null;

/**
 * The enemy whose attack the frame `frameId` is, when that attack is waiting for its ability; else null. Only a
 * quickstrike's attack waits this way: a teamwork activation waits as an effects frame, which has no defense to read.
 */
function waitingEnemyOf(state: GameState, frameId: string): InstanceId | null {
  const frame = state.stack.find((candidate) => candidate.frameId === frameId);
  if (frame?.kind !== "event" || frame.awaitingAbility !== true) return null;
  const event = frame.event;
  return event.kind === "enemyAttack" ? event.enemyInstanceId : null;
}

/** One stack row, worded from exactly the fields `stackEntries` reports — no new engine state. */
export function stackRowLabel(state: GameState, entry: StackEntry): string {
  // Waiting, not resolving: its steps begin only once the ability above it is done.
  const waiting = entry.kind === "event" ? waitingEnemyOf(state, entry.frameId) : null;
  if (waiting) return t("defend.waits", { name: faceUpName(state, waiting) });
  switch (entry.kind) {
    case "enemyAttack":
    case "enemyScheme": {
      const name = entry.subjectInstanceId ? faceUpName(state, entry.subjectInstanceId) : t("defend.theEnemy");
      const stage = entry.stage ? stageWordsOf(entry.stage) : null;
      return stage ? t("defend.activatesStage", { name, stage }) : t("defend.activates", { name });
    }
    case "event": {
      const label = entry.eventKind ? triggerEventWords(entry.eventKind) : t("defend.anEvent");
      if (entry.stage === "interrupts") return t("defend.windowInterrupt", { what: label });
      if (entry.stage === "responses") return t("defend.windowResponse", { what: label });
      if (entry.stage === "apply") return t("defend.resolvingEvent", { what: label });
      return label;
    }
    case "window": {
      const half = t(entry.timing === "interrupt" ? "decision.window.interrupt" : "decision.window.response");
      const doing =
        entry.awaiting === "order"
          ? "decision.window.ordering"
          : entry.awaiting === "pay"
            ? "decision.window.paying"
            : entry.awaiting === "select"
              ? "decision.window.choosing"
              : null;
      return doing ? t("decision.window.doing", { half, doing: t(doing) }) : half;
    }
    default: {
      const name = entry.subjectInstanceId ? faceUpName(state, entry.subjectInstanceId) : null;
      return name ? t("defend.resolvingName", { name }) : t("defend.resolving");
    }
  }
}

function stackRowsOf(state: GameState): readonly DefendStackRowView[] {
  // One row per frame: the engine no longer logs a second `framePushed` for an attack taken over by its ability
  // (`attackResumed`), so `stackEntries` names each frame once.
  return stackEntries(state).map((entry) => ({
    frameId: entry.frameId,
    label: stackRowLabel(state, entry),
    openWindow: entry.openWindow,
  }));
}

/**
 * "Play a defense event", always asked of `legalActions` — never computed here. While this exact `declareDefender`
 * choice is open, `state.pendingChoice` is set, and `legalActions` (`legal.ts`) reports `{kind:"choice"}` for *any*
 * player whenever a choice is open at all, regardless of whose turn it names — the engine has already made every
 * other command illegal until this one is answered (`engine.ts`'s own guard, S5.9's Concede note documents the one
 * exemption, and it isn't this). So this note is honestly always "nothing playable" against today's engine: a card
 * whose printed timing would let it answer this exact moment must be modeled as an option of the choice itself, not
 * as a separately dispatched command — S5 doesn't add that, and this module doesn't invent it. Kept as a real query
 * (rather than a hardcoded string) so the day an engine change makes `legalActions` report something other than
 * `{kind:"choice"}` here, this starts reporting it with no client change.
 */
function defenseEventsNoteOf(state: GameState, choice: PendingChoice, deps: EngineDeps): string {
  // A defense card held while another player's defense has closed this attack is locked out, not absent: say which.
  const locked = defenseLockoutOf(state, choice.playerId, deps);
  if (locked) {
    const names = locked.cards.map((id) => cardName(state, id)).join(", ");
    return t("defend.locked", { names, reason: t(`defend.bar.${locked.bar}`) });
  }
  const actions = legalActions(state, choice.playerId, deps);
  if (actions.kind !== "turn") return t("combat.nothingPlayable");
  const events = actions.legal.filter(
    (entry) => entry.action.kind === "playCard" && cardOf(state, entry.action.instanceId)?.type === "event",
  );
  if (events.length === 0) return t("combat.nothingPlayable");
  return events
    .map((entry) => (entry.action.kind === "playCard" ? cardName(state, entry.action.instanceId) : null))
    .filter((name): name is string => name !== null)
    .join(", ");
}

const EFFECT_FRAMES: ReadonlySet<string> = new Set(["ability", "effects", "reveal", "playCard"]);

/**
 * Pure over the stack rows, the step and the attacker's card type, so every branch is checkable without a game.
 * `entries` is `stackEntries` order: depth 0 resolving now, deeper frames queued behind it — so "underneath the
 * attack" is every entry after the `enemyAttack` procedure frame.
 */
export function defendCauseFrom(
  entries: readonly Pick<StackEntry, "kind" | "subjectInstanceId">[],
  attackerInstanceId: InstanceId,
  attackerType: string | undefined,
  inActivationStep: boolean,
  nameOf: (id: InstanceId) => string,
): DefendCauseView {
  const attackAt = entries.findIndex((entry) => entry.kind === "enemyAttack");
  const beneath = attackAt < 0 ? [] : entries.slice(attackAt + 1);
  const source = beneath.find((entry) => EFFECT_FRAMES.has(entry.kind) && entry.subjectInstanceId !== null);
  if (source?.subjectInstanceId) {
    const own = source.subjectInstanceId === attackerInstanceId;
    return {
      kind: "cardEffect",
      eyebrow: own
        ? t("defend.causeOwn", { name: nameOf(attackerInstanceId) })
        : t("defend.causeCard", { name: nameOf(source.subjectInstanceId) }),
      sourceInstanceId: own ? null : source.subjectInstanceId,
    };
  }
  if (inActivationStep) {
    return attackerType === "minion"
      ? { kind: "minionActivation", eyebrow: t("defend.causeMinion"), sourceInstanceId: null }
      : {
          kind: "villainActivation",
          eyebrow: t("defend.causeVillain"),
          sourceInstanceId: null,
        };
  }
  return { kind: "attack", eyebrow: t("defend.causeAttack"), sourceInstanceId: null };
}

/** "Rhino attacks Spider-Man", or "Rhino attacks you" with a null `who`: the viewer. */
export const attackLineOf = (attacker: string, who: string | null): string =>
  who === null ? t("defend.attacksYou", { attacker }) : t("defend.attacks", { attacker, who });

/**
 * The cause of a friendly character's attack on its own player (Old Rivals: "Gamora attacks you — Old Rivals"), or null
 * for an enemy's attack. The engine asks its defender from the attack's own event frame (`resolve/friendly-attack.ts`),
 * which names the attacked player (`attackedPlayerId`) and the card that made the attack.
 */
export function friendlyAttackCauseOf(
  state: GameState,
  choice: PendingChoice,
  /** The attacked player, or null for the viewer ("Gamora attacks you"). */
  targetName: string | null,
  nameOf: (id: InstanceId) => string,
): DefendCauseView | null {
  const frame = state.stack.find((f) => f.frameId === choice.frameId);
  if (frame?.kind !== "event" || frame.event.kind !== "attack" || frame.event.attackedPlayerId === undefined)
    return null;
  const source = frame.event.sourceInstanceId ?? null;
  const attacks = attackLineOf(nameOf(frame.event.attackerInstanceId), targetName);
  return {
    kind: "friendlyAttack",
    eyebrow: source ? `${attacks} — ${nameOf(source)}` : attacks,
    sourceInstanceId: source,
  };
}

/**
 * The tag under the target's scan: "Attacking you — Spider-Man", "Attacking Spider-Man" (the seat and the character are
 * one name, so it is said once), "Attacking Ana — Peter Parker". Short names throughout: the tag has a card's width.
 */
export function targetCaptionOf(targetSeat: string, targetCardName: string): string {
  if (targetSeat === youWord()) return t("defend.captionYou", { name: targetCardName });
  return t("defend.caption", {
    name: targetSeat === targetCardName ? targetSeat : `${targetSeat} — ${targetCardName}`,
  });
}

/** "Declare your defender · other players may still respond after the attack resolves." / "· Peril — nobody else may act." */
function waitingOnLine(choice: PendingChoice, state: GameState, viewerId: PlayerId | null): string {
  const reason = decisionLabel(choice, state, viewerId);
  return choice.soleDecider ? t("defend.peril", { reason }) : t("defend.mayRespond", { reason });
}

/**
 * The whole defend sheet, or null when the open choice isn't `declareDefender` (or nothing is open at all) —
 * `defendPreview` already returns null for exactly that case, so this module just forwards it.
 */
export function defendChoiceViewOf(
  state: GameState,
  choice: PendingChoice,
  deps: EngineDeps,
  viewerId: PlayerId | null,
  selected: readonly string[],
): DefendChoiceView | null {
  if (choice.prompt.kind !== "declareDefender") return null;
  const previews = defendPreview(state, deps);
  if (!previews) return null;
  const [first] = previews;
  if (!first) return null;

  const attackerInstanceId = choice.prompt.attack.enemyInstanceId;
  const targetCharacterInstanceId = choice.prompt.attack.targetCharacterInstanceId;
  // The attack being defended, never a keyword's attack waiting for its ability (`awaitsAbility`).
  const forcedEntry = stackEntries(state).find(
    (entry) => entry.kind === "event" && entry.eventKind === "enemyAttack" && !awaitsAbility(state, entry.frameId),
  );

  const targetSeat = shortSeatName(state, choice.prompt.attack.targetPlayerId, viewerId);
  const targetCardName = shortFaceUpName(state, targetCharacterInstanceId);
  const targetIsViewer = choice.prompt.attack.targetPlayerId === viewerId;
  const targetName = targetIsViewer ? t("defend.you") : targetCardName;
  const friendly = friendlyAttackCauseOf(state, choice, targetIsViewer ? null : targetSeat, (id) =>
    faceUpName(state, id),
  );
  const summary: DefendAttackSummaryView = {
    attackerName: faceUpName(state, attackerInstanceId),
    targetName,
    targetIsViewer,
    attackerInstanceId,
    targetInstanceId: targetCharacterInstanceId,
    targetCardName,
    targetCaption: targetCaptionOf(targetSeat, targetCardName),
    cause:
      friendly ??
      defendCauseFrom(
        stackEntries(state),
        attackerInstanceId,
        cardOf(state, attackerInstanceId)?.type,
        state.step.phase === "villain" && state.step.kind === "enemyActivations",
        (id) => faceUpName(state, id),
      ),
    baseAtk: first.baseAtk,
    facedownCount: first.boost.facedownCount,
    forcedNotes: [
      ...(redirected(first)
        ? [
            redirectNoteOf(
              faceUpName(state, first.damagedInstanceId),
              targetName,
              cardsInPlay(state).includes(first.damagedInstanceId),
            ),
          ]
        : []),
      ...forcedNotesOf(forcedEntry?.vars ?? {}),
    ],
    boostAbilityNote: first.boost.mayTriggerBoostAbility ? t("defend.boostAbility") : null,
  };

  const options = previews.map((preview) => optionViewOf(state, deps, attackerInstanceId, preview, viewerId, selected));
  // "Nothing playable" would contradict the "Backflip in hand" tag on No defense (#1424): the card is not a command now,
  // it is an interrupt offered as the damage is dealt, and the note says so.
  const saver = options.find((option) => option.tag !== null)?.tag ?? null;
  const eventsNote = defenseEventsNoteOf(state, choice, deps);
  return {
    choiceId: choice.choiceId,
    summary,
    options,
    stack: stackRowsOf(state),
    waitingOn: waitingOnLine(choice, state, viewerId),
    defenseEventsNote:
      saver && eventsNote === t("combat.nothingPlayable") ? t("combat.saverNote", { tag: saver }) : eventsNote,
    // A friendly character's attack gets no boost card: there is nothing facedown to range over.
    rangeCaveat: friendly ? null : t("defend.caveat"),
  };
}
