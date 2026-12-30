/**
 * The targeting panel (docs/phase4-screen-gaps.md §3 "W5"; design canvases D09, L06): what the board's existing
 * target-select mode (`scenes/board/controller.ts`'s `Selection.kind === "targeting"`) shows once a pulsing ring on
 * the board isn't enough on its own — each legal target's outcome, and why every other card in play isn't one.
 *
 * Every number is the engine's own `preview()` (docs/phase4-screen-gaps.md §2 "S5.1–S5.3"); every "why not" reason
 * is the engine's own — `LegalAction.blockedTargets`' already-worded `message` for a basic attack/thwart or an
 * action ability, or `choiceExclusions`' bare `ExclusionCode` (worded through `highlights.ts`'s own table) for a
 * pending `chooseTarget`/`declareDefender`. This module computes no rule of its own: it builds the exact command a
 * dispatch would use (the caller passes `buildCommand`, since the actual re-aiming logic — `retarget` — already
 * lives in `scenes/board/selection.ts`, and a `view/*` module must not import from `scenes/*`), reads what the
 * engine says would happen, and words it — mostly `view/log-lines.ts`'s own phrasing in the future tense, per
 * docs/phase4-screen-gaps.md's S5.2 note that a preview panel is "mostly `logLine` in the future tense".
 */

import { t } from "../i18n/translate.js";
import {
  cardOf,
  getInstance,
  isMinion,
  maxHitPoints,
  remainingHitPoints,
  type BlockedTarget,
  type IllegalAction,
  type BoostedPowerPreview,
  type ChoiceExclusion,
  type Command,
  type EngineDeps,
  type ExclusionCode,
  type GameEvent,
  type GameState,
  type InstanceId,
  type LegalAction,
  type OutcomePreview,
  type PreviewCounter,
  type PreviewStop,
} from "@mc/engine";
import { artFor, type ArtSource } from "../art/art-source.js";
import { basicRefusalWords } from "./basic-refusal-words.js";
import { attackAmountsOf, sharedAdditional } from "./attack-amount.js";
import { attackRefusalWording, guardedBy } from "./attack-bar.js";
import { breakPointOf } from "./break-point.js";
import { provisionalRetaliateOf, retaliateWarningOf } from "./combat-reminders.js";
import { askPreview, PREVIEW_PENDING, PREVIEW_UNAVAILABLE, type PreviewAnswer } from "./previews.js";
import { engagedNameOf, enemyTableOrder, faceOf, statusPips, type StatusPip } from "./board-model.js";
import { exclusionWording, exclusionWordingFor } from "./highlights.js";
import { thwartRefusalWording } from "./thwart-bar.js";
import { iconHoldersFirst } from "./icon-loss-targets.js";
import { hpFraction } from "./hp-format.js";
import { cardName } from "./names-shown.js";

/** Room kept past a pending outcome's placeholder: most outcomes are one or two lines. */
const PENDING_LINES = 1;
/** And past a provisional Retaliate warning, whose definite wording is longer. */
const RETALIATE_LINES = 1;

/** One legal target, aimed at and worded. */
export interface TargetOption {
  /**
   * Set while the outcome is still being worked out (`lines` holds its place): how many lines beyond that a surface
   * keeps room for, so nothing moves when the words arrive.
   */
  readonly pendingLines?: number;
  /** Its outcome could not be worked out: it is offered with none, and no room is held for one. */
  readonly unavailable?: true;
  readonly instanceId: InstanceId;
  readonly name: string;
  /** What choosing this target does, worded from the engine's own preview — never a rule restated. */
  readonly lines: readonly string[];
  /** `lines` less what the target's own card on the table shows already: whom it is engaged with, and its hit points. */
  readonly outcome?: readonly string[];
  /** The line the panel shows for this target while it is hovered or focused. */
  readonly confirmLine: string;
  /** The target's own scan, the same `ArtSource` every other card-shaped panel on the board draws — never this module's own placeholder. */
  readonly art: ArtSource | null;
  /**
   * The target's Tough, Stunned, Confused and Exposed statuses, as the board's pips give them: a card's face never
   * shows them, so the tile does (issue #1277, after the choice sheet's #1243). Absent when it has none.
   */
  readonly statuses?: readonly StatusPip[];
  /**
   * A warning the player reads before picking this target: an ally attacking an enemy with Retaliate, "Retaliate 1:
   * Hawkeye takes 1 damage" (and "and is defeated"), from the engine's preview of that attack (#1424). Absent when
   * there is nothing to warn of.
   */
  readonly warning?: string;
  /** The damage dealt to it, or else the threat removed from it, when the preview shows any: a number to put on it. */
  readonly burst?: number;
  /** `outcome` says only what `burst` does: the hit points or threat counting down, and the target still in play. */
  readonly burstSaysAll?: boolean;
}

/** A card instance's own scan, face-aware — shared by a target tile and the inspector rail so neither draws a placeholder the rest of the board wouldn't. */
export function artOf(state: GameState, instanceId: InstanceId): ArtSource | null {
  return artFor(cardOf(state, instanceId), faceOf(state, instanceId));
}

/** One reason a card in play was left off the target list, and everyone it applies to. */
export interface ExcludedGroup {
  readonly code: string;
  readonly label: string;
  readonly names: readonly string[];
}

/** The card or character behind the action, so the tablet inspector rail (L06) has something to show beside the target list. */
export interface TargetingSource {
  /** "Photon Blast — deal 5 damage to an enemy" for an ability; "Spider-Man — Attack 4" for a basic action. */
  readonly label: string;
  /** Just the card's own name, for the rail's heading — `label` already folds this in, but with the stat/ability tacked on. */
  readonly name: string;
  /** The ability's own card, or the attacker/thwarter for a basic action — never null, since every `ActionRef` this panel opens for names one. */
  readonly instanceId: InstanceId;
}

/**
 * A panel whose tiles are picked and unpicked rather than answered by one tap (the cards that pay a cost with a range,
 * `view/in-play-cost-choice.ts`): what is picked, the running count, a live preview, and whether Confirm is available.
 */
export interface MultiPick {
  readonly picked: ReadonlySet<InstanceId>;
  /** "PICKED 2 (any number)". */
  readonly summary: string;
  /** "X = 5 threat" where the effect scales with the picks; null when nothing does. */
  readonly preview: string | null;
  readonly canConfirm: boolean;
  /** Why Confirm is not available yet, in a few words. */
  readonly reason: string | null;
  readonly confirmLabel: string;
}

export interface TargetingPanel {
  readonly title: string;
  /** "N LEGAL TARGETS" unless the panel is not about targets (the seats a card may be played under). */
  readonly heading?: string;
  /** Set for a panel that picks several tiles; absent for the usual one-tap answer. */
  readonly multi?: MultiPick;
  /** The tile that reads as the default answer before anything is hovered or focused (the active seat). */
  readonly defaultId?: InstanceId;
  /** True when "why not the others?" has nothing to say here (a pick among cards that were all offered). */
  readonly hideExcluded?: true;
  /** `source` plus its own scan — computed here, not by the caller, since every card's art already comes from `state` the same way `optionOf`'s does. */
  readonly source: TargetingSource & { readonly art: ArtSource | null };
  readonly options: readonly TargetOption[];
  readonly excluded: readonly ExcludedGroup[];
  /** `excluded` card by card, for a table that says a barred card's reason where it is pointed at. */
  readonly refusals?: readonly TargetRefusal[];
}

export interface TargetRefusal {
  readonly instanceId: InstanceId;
  readonly name: string;
  readonly label: string;
  /** Guard alone bars it, which the table says on the card itself. */
  readonly guarded?: true;
}

/**
 * Builds the panel for the board's live target-select mode. `source` is built by the caller
 * (`scenes/board/controller.ts`), which already has `view/ability-label.ts` and `view/board-model.ts` for naming
 * the attacker/thwarter/ability; `buildCommand` is `scenes/board/selection.ts`'s `retarget` partially applied to
 * the selected `LegalAction.example`, so the exact command a real dispatch would send is what gets previewed —
 * never a second, hand-rolled copy of it.
 */
export function targetingPanelOf(
  state: GameState,
  action: LegalAction,
  source: TargetingSource,
  buildCommand: (target: InstanceId) => Command,
  deps: EngineDeps,
): TargetingPanel {
  const attacker = action.action.kind === "basicAttack" ? action.action.instanceId : null;
  // Additional damage that differs by target is said on each tile; a shared one is in the source line already.
  const amounts =
    attacker === null ? null : attackAmountsOf(state, deps, action.example.playerId, attacker, action.targets);
  const differs = amounts !== null && sharedAdditional(amounts) === null;
  const options = targetOrderOf(state, deps, action).map((instanceId) => {
    const result = askPreview(state, buildCommand(instanceId), deps);
    const amount = differs ? amounts.get(instanceId) : undefined;
    const extraLine = amount ? t("attackAmount.target", { total: amount.stat + amount.additional }) : null;
    const option = targetOptionOf(state, instanceId, result, deps, extraLine);
    if (attacker === null) return option;
    if (result && result !== PREVIEW_UNAVAILABLE) {
      const retaliate = retaliateWarningOf(state, deps, attacker, instanceId, result);
      return retaliate ? { ...option, warning: retaliate.text } : option;
    }
    // One tap commits on touch, so what is known without the preview is said at once.
    const warning = provisionalRetaliateOf(state, deps, attacker, instanceId);
    if (!warning) return option;
    return { ...option, warning, ...(result ? {} : { pendingLines: PENDING_LINES + RETALIATE_LINES }) };
  });
  const refusals = refusalsOf(state, deps, action);
  return {
    title: t("choice.title.chooseTarget"),
    source: { ...source, art: artOf(state, source.instanceId) },
    options,
    // One reason for each card, wherever it is read: under the tiles or by the arrow.
    excluded: groupBlockedByMessage(
      action.blockedTargets.map((entry, index) => ({ ...entry, message: refusals[index]!.label })),
      (id) => cardName(state, id),
    ),
    refusals,
  };
}

/** Why a card can't go to a card or a player: the maximum it has reached there, or the engine's own words. */
export function playRefusalWords(message: string): string {
  const [, count, per] = /^max (\d+) per (player|host)$/.exec(message) ?? [];
  if (!count) return message;
  return t(per === "player" ? "refusal.maxPerPlayer" : "refusal.maxPerHost", { count });
}

const refusalsOf = (
  state: GameState,
  deps: EngineDeps,
  { action, blockedTargets }: Pick<LegalAction, "action" | "blockedTargets">,
): readonly TargetRefusal[] =>
  blockedTargets.map(({ instanceId, message }) => {
    const guard = action.kind === "basicAttack" ? guardedBy(state, deps, action.instanceId, instanceId) : null;
    const words =
      action.kind === "basicAttack"
        ? // The attacker's bar (Encased in Ice) is named, not the engine's one message for every refused attack.
          (guard ?? attackRefusalWording(state, deps, action.instanceId, message, instanceId))
        : action.kind === "basicThwart"
          ? (thwartRefusalWording(state, deps, action.instanceId, instanceId) ?? basicRefusalWords(message))
          : playRefusalWords(message);
    return { instanceId, name: cardName(state, instanceId), label: words, ...(guard ? { guarded: true } : {}) };
  });

/** Why each target of a basic power that has none is barred, in the panel's words. */
export function basicRefusals(state: GameState, deps: EngineDeps, action: IllegalAction): readonly TargetRefusal[] {
  return refusalsOf(state, deps, action);
}

/** The targets in the order the panel's tiles are drawn, which the keyboard and a pad step through too. */
export function targetOrderOf(state: GameState, deps: EngineDeps, action: LegalAction): readonly InstanceId[] {
  const ordered = inTableOrder(state, deps, action.targets);
  return action.action.kind === "playCard" ? iconHoldersFirst(state, deps, action.action.instanceId, ordered) : ordered;
}

/**
 * The targets in the order the table draws them (`enemyTableOrder`): the engine lists them in its own order, which
 * is not the board's, so two facedown Drones read left to right in the panel the way they sit (issue #357). A target
 * the table order does not cover (a scheme, an ally) keeps its place after the enemies.
 */
function inTableOrder(state: GameState, deps: EngineDeps, targets: readonly InstanceId[]): readonly InstanceId[] {
  const order = enemyTableOrder(state, deps);
  const rank = (id: InstanceId): number => {
    const at = order.indexOf(id);
    return at < 0 ? order.length : at;
  };
  return [...targets].sort((a, b) => rank(a) - rank(b));
}

/**
 * A minion's own line: who it is engaged with (in a game of more than one seat) and its hit points, when the
 * preview's lines don't already say them. A facedown Drone's tile is otherwise a card back and "Depends on hidden
 * cards.", the same for every Drone (issue #357).
 */
function minionLine(
  state: GameState,
  instanceId: InstanceId,
  deps: EngineDeps,
  /** Null while the outcome is not known: whether it will say the HP isn't either, so this doesn't yet. */
  result: PreviewAnswer | null,
): string | null {
  if (!isMinion(state, instanceId)) return null;
  const engaged = engagedNameOf(state, getInstance(state, instanceId)?.engagedWith ?? null);
  const current = remainingHitPoints(state, instanceId, deps);
  const max = maxHitPoints(state, instanceId, deps);
  const known = result && result !== PREVIEW_UNAVAILABLE && result.stop.kind !== "rejected" ? result : null;
  const own = known?.counters.find((each) => each.instanceId === instanceId);
  const said = result === null || (own && known ? hitPointsLine(own, known.events) !== null : false);
  const hp =
    said || current === undefined || max === undefined
      ? null
      : t("outcome.hpNow", { hp: hpFraction(Math.max(0, current), max) });
  const parts = [engaged ? t("outcome.engaged", { name: engaged }) : null, hp].filter((part) => part !== null);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** One card that can be picked, its lines said by `result`; null when the engine has no single answer to run. */
export function targetOptionOf(
  state: GameState,
  instanceId: InstanceId,
  /** Null while it is being worked out, or unavailable (`view/previews.ts`). */
  result: PreviewAnswer,
  deps: EngineDeps,
  /** A line ahead of the outcome ("3 damage with this attack"), when the amount depends on the target. */
  lead: string | null = null,
): TargetOption {
  const known = result === PREVIEW_UNAVAILABLE ? null : result;
  const outcome = known
    ? outcomeLines(
        known,
        (id) => cardName(state, id),
        instanceId,
        (id) => breakPointOf(state, id, deps),
      )
    : result === PREVIEW_UNAVAILABLE
      ? []
      : [PREVIEW_PENDING];
  const minion = minionLine(state, instanceId, deps, result);
  const own = lead === null ? outcome : [lead, ...outcome];
  const lines = minion === null ? own : [minion, ...own];
  return {
    instanceId,
    name: cardName(state, instanceId),
    lines,
    outcome: own,
    confirmLine: confirmLineOf(lines),
    art: artOf(state, instanceId),
    ...statusesOf(state, instanceId),
    ...(known ? burstOf(known, instanceId, own) : {}),
    ...(result === null ? { pendingLines: PENDING_LINES } : {}),
    ...(result === PREVIEW_UNAVAILABLE ? { unavailable: true } : {}),
  };
}

/** The number a target's burst wears, and whether that number is all there is to say about it. */
export function burstOf(
  result: OutcomePreview,
  instanceId: InstanceId,
  outcome: readonly string[],
): Pick<TargetOption, "burst" | "burstSaysAll"> {
  const damage = result.events.reduce(
    (sum, event) => (event.type === "damageDealt" && event.targetInstanceId === instanceId ? sum + event.amount : sum),
    0,
  );
  const counter = result.counters.find((entry) => entry.instanceId === instanceId);
  const before = counter?.before.threat ?? null;
  const after = counter?.after.threat ?? null;
  const amount = damage > 0 ? damage : before !== null && after !== null ? before - after : 0;
  if (amount <= 0) return {};
  const gone = result.events.some(
    (event) =>
      (event.type === "characterDefeated" || event.type === "schemeDefeated") && event.instanceId === instanceId,
  );
  const counted = (counter?.after.remainingHitPoints ?? null) !== null || (counter?.after.threat ?? null) !== null;
  return outcome.length === 1 && counted && !gone && counter?.after.inPlay === true
    ? { burst: amount, burstSaysAll: true }
    : { burst: amount };
}

/** A target's statuses as a tile's `statuses` field: nothing at all when it has none, so a plain tile stays plain. */
export function statusesOf(state: GameState, instanceId: InstanceId): { readonly statuses?: readonly StatusPip[] } {
  const instance = getInstance(state, instanceId);
  const pips = instance?.statuses ? statusPips(instance) : [];
  return pips.length > 0 ? { statuses: pips } : {};
}

/**
 * Groups `LegalAction.blockedTargets` by the engine's own message, since its `reason` code is coarse (mostly
 * `no_valid_target`) but its `message` is already specific. Exposed for tests: everything it needs is either on
 * `BlockedTarget` or handed in as `nameOf`, so it needs no `GameState` of its own.
 */
export function groupBlockedByMessage(
  blocked: readonly BlockedTarget[],
  nameOf: (id: InstanceId) => string,
): readonly ExcludedGroup[] {
  const byMessage = new Map<string, { readonly code: string; readonly names: string[] }>();
  for (const entry of blocked) {
    const bucket = byMessage.get(entry.message) ?? { code: entry.reason, names: [] };
    bucket.names.push(nameOf(entry.instanceId));
    byMessage.set(entry.message, bucket);
  }
  return [...byMessage.entries()].map(([label, { code, names }]) => ({ code, label, names }));
}

/**
 * The same grouping for a pending `chooseTarget`/`declareDefender` choice's `choiceExclusions` — bare codes, worded
 * through `highlights.ts`'s table rather than a message the engine doesn't provide for these. No live caller wires
 * this into a screen yet (see the module doc comment); it is built and tested so the next screen that opens a
 * `chooseTarget` through a panel like this one has nothing left to word.
 */
export function excludedGroupsOf(
  state: GameState,
  exclusions: readonly ChoiceExclusion[],
  /** With the engine's deps, a code that stands for two reasons (`cannotEnterPlay`) is worded by the real one. */
  deps?: EngineDeps,
): readonly ExcludedGroup[] {
  if (!deps) return groupExclusionsByCode(exclusions, (id) => cardName(state, id));
  const byLabel = new Map<string, { code: ExclusionCode; names: string[] }>();
  for (const entry of exclusions) {
    const label = exclusionWordingFor(state, deps, entry.reason, entry.instanceId);
    const bucket = byLabel.get(label) ?? { code: entry.reason, names: [] };
    bucket.names.push(cardName(state, entry.instanceId));
    byLabel.set(label, bucket);
  }
  return [...byLabel.entries()].map(([label, { code, names }]) => ({ code, label, names }));
}

/** `excludedGroupsOf`, minus the `GameState` — exposed for tests the same way `groupBlockedByMessage` is. */
export function groupExclusionsByCode(
  exclusions: readonly ChoiceExclusion[],
  nameOf: (id: InstanceId) => string,
): readonly ExcludedGroup[] {
  const byCode = new Map<ExclusionCode, string[]>();
  for (const entry of exclusions) {
    const names = byCode.get(entry.reason) ?? [];
    names.push(nameOf(entry.instanceId));
    byCode.set(entry.reason, names);
  }
  return [...byCode.entries()].map(([code, names]) => ({ code, label: exclusionWording(code), names }));
}

/**
 * Exposed for tests: the wording for one target's preview, independent of any `GameState` — everything it needs is
 * either on `OutcomePreview` itself or handed in as `nameOf`, so this can be tested against hand-built
 * `OutcomePreview` fixtures without running the engine at all (the engine already proves `preview`'s own
 * correctness; this only proves the wording is right once `preview` has spoken).
 */
export function outcomeLines(
  result: OutcomePreview,
  nameOf: (id: InstanceId) => string,
  primaryId: InstanceId,
  /** The damage at which a card with no hit points breaks (Encased in Ice's 3), when it has one. */
  breakPoint?: (id: InstanceId) => number | null,
): readonly string[] {
  if (result.stop.kind === "rejected") return [result.stop.message];

  const lines: string[] = [];
  const seen = new Set<InstanceId>();
  const order = [primaryId, ...result.counters.map((counter) => counter.instanceId)];
  for (const id of order) {
    if (seen.has(id)) continue;
    seen.add(id);
    const counter = result.counters.find((candidate) => candidate.instanceId === id);
    if (!counter) continue;
    // The primary target is already named by the tile it's under; a secondary instance the effect also touched
    // (Photon Blast's own "if that enemy is a minion, deal 2 damage to another enemy") is named inline.
    const prefix = id === primaryId ? null : nameOf(id);
    const redirect = id === primaryId ? null : redirectSource(result.events, primaryId, id);
    if (redirect) lines.push(t("outcome.redirect", { by: nameOf(redirect), name: nameOf(id) }));
    for (const line of counterOutcome(counter, result.events, breakPoint?.(id) ?? null))
      lines.push(prefix ? `${prefix}: ${line}` : line);
  }
  // A villainous attacker's or thwarter's facedown boost card (issue #1414): what it adds stays hidden until the power
  // resolves, so the stat powering the use is shown with "+ ?" for it, as the defend prompt does for an enemy's. It is
  // the power's stat, not its outcome (a tough status, a Boost ability or a later effect can still change that), so
  // the plain caveat stays below it.
  const boosted = result.stop.kind === "hiddenInformation" ? result.boostedPower : undefined;
  if (boosted) lines.push(...boostedPowerLines(boosted));
  const caveat = stopCaveat(result.stop);
  if (caveat) lines.push(caveat);
  return lines;
}

/** "ATK 1 + ? for this attack." and what the "?" stands for: the facedown cards still to turn up and all they add. */
function boostedPowerLines(boosted: BoostedPowerPreview): readonly string[] {
  const { value, extraDamage: extra, facedownBoostCards: count } = boosted;
  const said = { value, stat: t(`cardIcons.stat.${boosted.stat}`) };
  const power = extra
    ? t(`outcome.boosted.${boosted.power}Extra`, { ...said, extra })
    : t(`outcome.boosted.${boosted.power}`, said);
  const cards = count === 1 ? t("outcome.boosted.card") : t("outcome.boosted.cards", { count });
  return [power, cards];
}

/**
 * The card that sent the damage somewhere else (Photographic Reflexes: the attack's damage to Taskmaster is prevented
 * and dealt to the attacker's identity instead), read off the events the preview already carries: the primary target
 * took no damage because a card prevented it, yet another card took damage from a source that is neither card. Null for an ordinary secondary
 * hit (Photon Blast's second enemy), where the primary was hurt as well.
 */
function redirectSource(events: readonly GameEvent[], primaryId: InstanceId, otherId: InstanceId): InstanceId | null {
  const primaryHurt = events.some(
    (event) => event.type === "damageDealt" && event.targetInstanceId === primaryId && event.amount > 0,
  );
  if (primaryHurt) return null;
  // A card's own prevention ("effect", "cancelled") is what a redirect rides on; toughness, a cap or a "cannot take
  // damage" rule also leave the primary unhurt but send nothing anywhere (Photon Blast at a tough minion).
  const prevented = events.some(
    (event) =>
      event.type === "damagePrevented" &&
      event.targetInstanceId === primaryId &&
      (event.reason === "effect" || event.reason === "cancelled"),
  );
  if (!prevented) return null;
  for (const event of events) {
    if (
      event.type === "damageDealt" &&
      event.targetInstanceId === otherId &&
      event.amount > 0 &&
      event.sourceInstanceId !== null &&
      event.sourceInstanceId !== primaryId &&
      event.sourceInstanceId !== otherId
    )
      return event.sourceInstanceId;
  }
  return null;
}

const defeatedBy = (events: readonly GameEvent[], id: InstanceId): boolean =>
  events.some(
    (event) => (event.type === "characterDefeated" || event.type === "schemeDefeated") && event.instanceId === id,
  );

/** What becomes of a card's hit points; null when nothing does, or it had none in play. */
function hitPointsLine({ instanceId, before, after }: PreviewCounter, events: readonly GameEvent[]): string | null {
  if (before.remainingHitPoints === null || !before.inPlay) return null;
  if (defeatedBy(events, instanceId) || !after.inPlay)
    return t("outcome.hpDefeated", { before: before.remainingHitPoints });
  return after.remainingHitPoints !== null && after.remainingHitPoints !== before.remainingHitPoints
    ? t("outcome.hp", { before: before.remainingHitPoints, after: after.remainingHitPoints })
    : null;
}

/** One instance's before/after, worded the way `view/log-lines.ts` already words the same facts once they've happened. */
function counterOutcome(
  counter: PreviewCounter,
  events: readonly GameEvent[],
  breakPoint: number | null,
): readonly string[] {
  const { instanceId: id, before, after } = counter;
  const lines: string[] = [];
  const defeated = defeatedBy(events, id);

  // A card that was not in play before (an ally paid from the hand) is not "defeated" by being spent.
  if (before.remainingHitPoints !== null && before.inPlay) {
    const hitPoints = hitPointsLine(counter, events);
    if (hitPoints !== null) lines.push(hitPoints);

    if (
      events.some(
        (event) => event.type === "damagePrevented" && event.targetInstanceId === id && event.reason === "tough",
      )
    ) {
      lines.push(t("outcome.tough"));
    }

    const overkill = events.find((event) => event.type === "overkillSpilled" && event.fromInstanceId === id);
    if (overkill?.type === "overkillSpilled") {
      lines.push(t("outcome.overkill", { amount: overkill.amount }));
    } else if (defeated) {
      const dealt = events.reduce(
        (sum, event) => (event.type === "damageDealt" && event.targetInstanceId === id ? sum + event.amount : sum),
        0,
      );
      const wasted = dealt - before.remainingHitPoints;
      if (wasted > 0) lines.push(t("outcome.noOverkill", { amount: wasted }));
    }
  }

  // A card with no hit points that holds damage (Encased in Ice): the count, against the point it breaks at.
  if (before.remainingHitPoints === null && before.inPlay && after.damage !== before.damage) {
    const range = { before: before.damage, after: after.damage };
    lines.push(
      !after.inPlay
        ? t("outcome.breaks", { before: before.damage })
        : breakPoint !== null
          ? t("outcome.damageBreaksAt", { ...range, limit: breakPoint })
          : t("outcome.damage", range),
    );
  }

  if (before.threat !== null) {
    if (defeated) lines.push(t("outcome.cleared"));
    else if (after.threat !== null && after.threat !== before.threat)
      lines.push(t("outcome.threat", { before: before.threat, after: after.threat }));
  }

  return lines;
}

/**
 * The three honest caveats a preview can carry (docs/phase4-screen-gaps.md §2 "S5.3"): a nested target choice still
 * to come, an optional response/interrupt window this preview shows the no-response outcome of, or hidden
 * information the deciding player may not see. `complete` and `rejected` need no caveat — `rejected` already
 * produced its one line above, in `outcomeLines`.
 */
function stopCaveat(stop: PreviewStop): string | null {
  switch (stop.kind) {
    case "complete":
    case "rejected":
      return null;
    case "hiddenInformation":
      return t("outcome.hidden");
    case "choice":
      // RRG 1.8 p. 5's simultaneous timing priority: a preview is what happens if nobody responds.
      if (stop.prompt.kind === "chooseTriggers") return t("outcome.noResponse");
      if (stop.prompt.kind === "chooseTarget" || stop.prompt.kind === "chooseAttachmentTarget")
        return t("outcome.thenTarget");
      return t("outcome.thenChoice");
  }
}

function confirmLineOf(lines: readonly string[]): string {
  return lines.length > 0 ? `${t("outcome.confirm")} · ${lines.join(" ")}` : `${t("outcome.confirm")}.`;
}

/** "Click to confirm" is "Tap to confirm" on a touch device. */
export function touchWorded(text: string, touch: boolean): string {
  const click = t("outcome.confirm");
  return touch && text.startsWith(click) ? t("outcome.confirmTouch") + text.slice(click.length) : text;
}
