/**
 * The words a choice sheet adds to a card option, where the scan alone can't tell two options apart.
 *
 * Counters (issue #571): two Field Agents in play have the same face, and spending a Uses card's last counter sends it
 * to the discard pile, so which copy is picked matters. Each option on a card in play says what that copy holds, from
 * the same note the board's own chips use.
 *
 * Payment captions (issue #569): a card to exhaust says what exhausting it adds, and a hand card spent with its own
 * ability says what that way takes. Every number is the engine's (`paymentOptionsPool`).
 *
 * Engaged seats (issue #1001): two facedown Drones are both a card back, so in a game of more than one seat each
 * minion option says who it is engaged with, "vs Iron Man", the way its tile on the board does.
 *
 * Statuses (issue #1243): a minion's Tough, Stunned or Confused status is on its board tile, never on the card's face,
 * so a pick of an enemy (Giant Nuisance's 1 damage) says which ones it carries.
 */
import {
  cardsInPlay,
  choiceExclusions,
  isMinion,
  paymentOptionsPool,
  type ChoiceExclusion,
  type ChoiceRef,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PendingChoice,
} from "@mc/engine";
import { t } from "../i18n/translate.js";
import { counterNote, countersOf, engagedNameOf, statusPips, type StatusPip } from "./board-model.js";
import { engagedChipWords } from "./engaged-chips.js";
import { cardName } from "./ability-refusal.js";
import { playedCardOf, usedCardOf } from "./payment-sheet.js";
import { exhaustTileOptionsOf, isSpendChoice, spendOptionNote } from "./spend-choice.js";
import { pendingAmountNotesOf } from "./pending-amount-note.js";
import type { TargetRefusal } from "./targeting-panel.js";

/**
 * Prompts whose tiles already speak for themselves: one point of a division (its band names the card, and who a
 * minion is engaged with: `view/divide-sheet.ts`), one keyword's turn.
 */
const WORDED_PROMPTS: ReadonlySet<string> = new Set(["divide", "assignIndirectDamage", "orderKeywords"]);

const refInstanceId = (ref: ChoiceRef): InstanceId | null =>
  ref.kind === "card" || ref.kind === "ability" ? ref.instanceId : null;

/** True when `node`, anywhere in an ability's effect tree, gives a tough status to the answer bound to `slot`. */
function givesToughTo(node: unknown, slot: string): boolean {
  if (Array.isArray(node)) return node.some((child) => givesToughTo(child, slot));
  if (typeof node !== "object" || node === null) return false;
  const record = node as Record<string, unknown>;
  const target = record.target as { kind?: unknown; slot?: unknown } | undefined;
  if (record.kind === "giveStatus" && record.status === "tough" && target?.kind === "slot" && target.slot === slot)
    return true;
  return Object.values(record).some((child) => givesToughTo(child, slot));
}

/**
 * True when a `chooseTarget` is the pick whose answer then gets a tough status card (Seven Rings of Raggadorr, Luke
 * Cage, Groot ...): read off the asking ability's own effects, so no card is named here (#1135 item 6).
 */
function picksToughTarget(state: GameState, choice: PendingChoice, deps: EngineDeps): boolean {
  const prompt = choice.prompt;
  if (prompt.kind !== "chooseTarget") return false;
  // The engine sends a card's target pick with `abilityId: null`: the asking ability is on its effects frame.
  const frame = state.stack?.find((candidate) => candidate.frameId === choice.frameId);
  const abilityId = (frame?.kind === "effects" ? frame.abilityId : undefined) ?? prompt.abilityId;
  return abilityId ? givesToughTo(deps.abilities[abilityId], prompt.slot) : false;
}

/**
 * What each option's card in play holds, by option id; an option with no such card, or no counters, has no entry. A
 * character that already has a tough status, offered by a pick that gives one, says so (a neutral note: tough status
 * cards stack, RRG 1.8 "Tough", so it is the player's call). A target that would take another amount than the others
 * says its own first ("Deal 5 damage", `pendingAmountNotesOf`).
 */
export function optionCounterNotesOf(
  state: GameState,
  choice: PendingChoice,
  deps: EngineDeps,
): ReadonlyMap<string, string> {
  const notes = new Map<string, string>();
  if (WORDED_PROMPTS.has(choice.prompt.kind)) return notes;
  const inPlay = new Set(cardsInPlay(state));
  const givesTough = picksToughTarget(state, choice, deps);
  const amounts = pendingAmountNotesOf(state, choice, deps);
  for (const option of choice.options) {
    const id = refInstanceId(option.ref);
    const counters = id && inPlay.has(id) ? counterNote(countersOf(state, id)) : null;
    const tough = givesTough && id && (state.instances[id]?.statuses?.tough ?? 0) > 0 ? t("choice.alreadyTough") : null;
    const note = [id ? amounts.get(id) : null, counters, tough].filter(Boolean).join(" · ");
    if (note) notes.set(option.optionId, note);
  }
  return notes;
}

/**
 * What one card in play holds, "2 reflection counters", or null for a card with none or one not in play: the villain
 * phase's inline interrupt window words its cards with this, as the choice sheet's tiles do (issue #1262: three Energy
 * Barriers on offer, and which one is on its last counter matters).
 */
export function inPlayCounterNote(state: GameState, instanceId: InstanceId): string | null {
  return cardsInPlay(state).includes(instanceId) ? counterNote(countersOf(state, instanceId)) : null;
}

/**
 * The statuses on each option's character, by option id, as the board's pips show them: a card option in play, or a
 * player option's identity. An option with none has no entry, and so does every keyword-order tile (words, no card).
 * Divide and indirect-damage tiles keep theirs on purpose: a tough character there takes no damage.
 */
export function optionStatusesOf(state: GameState, choice: PendingChoice): ReadonlyMap<string, readonly StatusPip[]> {
  const statuses = new Map<string, readonly StatusPip[]>();
  if (choice.prompt.kind === "orderKeywords") return statuses;
  const inPlay = new Set(cardsInPlay(state));
  for (const option of choice.options) {
    const id =
      option.ref.kind === "player"
        ? (state.players.find((player) => player.playerId === (option.ref as { playerId: string }).playerId)?.identity
            .instanceId ?? null)
        : refInstanceId(option.ref);
    const instance = id && inPlay.has(id) ? state.instances[id] : undefined;
    if (!instance?.statuses) continue;
    const pips = statusPips(instance);
    if (pips.length > 0) statuses.set(option.optionId, pips);
  }
  return statuses;
}

/** "Tough", "Stunned ×2": one status in the player's language, for a tile's tag or a row's note. */
export function statusWord(pip: StatusPip): string {
  const word = t(`choice.status.${pip.status}`);
  return pip.count > 1 ? `${word} ×${pip.count}` : word;
}

/** "Stunned · Tough": a choice row's line for an option's statuses. */
export const statusLine = (pips: readonly StatusPip[]): string => pips.map(statusWord).join(" · ");

/**
 * Who each minion option is engaged with, by option id: the seat's name as the board's chip gives it ("Iron Man", or
 * "Iron Man 2" when two seats play him). Empty in a one-seat game, where every minion is engaged with the one hero,
 * and for a minion engaged with nobody (held, captive). `engagedNoteForms` words it for a tile or a row.
 */
export function optionEngagedNamesOf(state: GameState, choice: PendingChoice): ReadonlyMap<string, string> {
  const notes = new Map<string, string>();
  if (WORDED_PROMPTS.has(choice.prompt.kind) || state.players.length < 2) return notes;
  const inPlay = new Set(cardsInPlay(state));
  for (const option of choice.options) {
    const id = refInstanceId(option.ref);
    if (!id || !inPlay.has(id)) continue;
    const name = minionEngagedName(state, id);
    if (name) notes.set(option.optionId, name);
  }
  return notes;
}

/**
 * "vs Spider-Man (Peter Parker)", "vs Spider-Man" and the board chip's "vs S.-Man", then the name in brackets on its
 * own, "vs Peter Parker" and "vs P. Parker": the part that tells two Spider-Men apart when their hero name can't.
 */
function noteForms(name: string): readonly string[] {
  // The alter ego's name goes first, before any seat number ("Spider-Man (Peter Parker) 2" is "Spider-Man 2").
  const base = name.replace(/\s*\([^)]*\)/, "").trim() || name;
  const forms = [`vs ${name}`, `vs ${base}`, engagedChipWords(base, 0)];
  const bracket = /\(([^)]+)\)(.*)$/.exec(name);
  if (bracket) {
    const aside = `${bracket[1]!.trim()}${bracket[2]!.trimEnd()}`;
    forms.push(`vs ${aside}`, engagedChipWords(aside, 0));
  }
  // Two seats playing the same hero differ only by the seat number at the end, the first thing a narrow tile cuts.
  // The last form puts it first ("#2 vs S.-Man"), so even a cut label keeps it (Codex, PR #1014).
  const seat = /^(.*\S)\s+(\d+)$/.exec(name);
  if (seat) {
    const hero = seat[1]!.replace(/\s*\([^)]*\)/, "").trim() || seat[1]!;
    forms.push(`#${seat[2]} ${engagedChipWords(hero, 0)}`);
  }
  return [...new Set(forms)];
}

/**
 * The seat a minion is engaged with, as the board's chip names it, or null: for a card that is not a minion, a minion
 * engaged with nobody (held, captive), and every minion in a one-seat game, where there is no one else to tell apart
 * (`engagedNameOf`). The one gate the choice sheet's tiles and rows and the divide sheet share (issue #1001).
 */
export function minionEngagedName(state: GameState, instanceId: InstanceId): string | null {
  if (!isMinion(state, instanceId)) return null;
  return engagedNameOf(state, state.instances[instanceId]?.engagedWith ?? null);
}

/**
 * The ways to word an engaged note, longest first: "vs Spider-Man (Peter Parker)", "vs Spider-Man", then the board
 * chip's short form "vs S.-Man". A tile takes the first that fits its width as drawn; a row has room for the first.
 * A shorter form another seat in `names` (every engaged name on the sheet) would also shorten to is left out: Peter
 * Parker's and Miles Morales's Drones never both read "vs Spider-Man" (Codex, PR #1014).
 */
export function engagedNoteForms(name: string | undefined, names: readonly string[] = []): readonly string[] {
  if (!name) return [];
  const others = new Set(names.filter((other) => other !== name).flatMap(noteForms));
  const [whole, ...shorter] = noteForms(name);
  return [whole!, ...shorter.filter((form) => !others.has(form))];
}

/**
 * A note as a card tile fits it, a phone tile being 60 px wide: "2 backup counters" reads "2 backup", and a Tic-Tac-Toe
 * space in Spanish "1 superior derecha".
 */
export const tileCounterNote = (note: string): string =>
  note.replace(/ counters?\b/g, "").replace(/ contador(es)? de( casilla)?\b/g, "");

/** "+1 mental", "+2 energy, +1 wild". */
function gainWords(gain: Readonly<Record<string, number>>): string {
  return Object.entries(gain)
    .filter(([, count]) => count > 0)
    .map(([type, count]) => `+${count} ${type}`)
    .join(", ");
}

/** The card a payment is being made for: the prompt's own, a shortfall's, or the card an effect is playing. */
export function payingForOf(state: GameState, { prompt, ...choice }: PendingChoice): InstanceId | null {
  if (prompt.kind === "payForCard") return prompt.instanceId;
  if (prompt.kind === "payForAbility") return prompt.chosenResources?.payingFor ?? prompt.instanceId;
  if (prompt.kind === "spendResources" && prompt.shortfall) return prompt.shortfall.payingFor;
  return playedCardOf(state, { prompt, ...choice }) ?? usedCardOf(state, { prompt, ...choice });
}

/** What one of a payment's tiles adds (`shownSpendChoice` of `choice`), or null for one the engine will not price alone. */
export function spendGainOf(
  state: GameState,
  choice: PendingChoice,
  optionId: string,
  deps: EngineDeps,
): ReturnType<typeof paymentOptionsPool> {
  const pool = (id: string) => paymentOptionsPool(state, deps, choice.playerId, [id], payingForOf(state, choice));
  const tile = exhaustTileOptionsOf(choice, optionId);
  const alone = pool(tile?.alone ?? optionId);
  const plain = tile?.plain ? pool(tile.plain) : null;
  if (!alone || !plain) return alone;
  return {
    energy: alone.energy - plain.energy,
    mental: alone.mental - plain.mental,
    physical: alone.physical - plain.physical,
    wild: alone.wild - plain.wild,
  };
}

/**
 * The caption on a payment's tiles, by the shown option's id (`shown` is `shownSpendChoice` of `choice`). Empty for any
 * other choice.
 */
export function spendCaptionsOf(
  state: GameState,
  choice: PendingChoice,
  shown: PendingChoice,
  deps: EngineDeps,
): ReadonlyMap<string, string> {
  const captions = new Map<string, string>();
  if (!isSpendChoice(choice)) return captions;
  for (const option of shown.options) {
    if (exhaustTileOptionsOf(choice, option.optionId)) {
      const gain = spendGainOf(state, choice, option.optionId, deps) ?? {};
      captions.set(option.optionId, ["Exhaust", gainWords(gain)].filter(Boolean).join(" "));
      continue;
    }
    const note = option.ref.kind === "ability" ? spendOptionNote(option.label) : null;
    if (note) captions.set(option.optionId, note);
  }
  return captions;
}

/**
 * The warning or caption a card-choice prompt carries with its options (`chooseCards` `note`), or null when it has
 * none. The player reads it before picking, e.g. that a tucked card is out of play (#525 item 11).
 */
export function choiceNoteOf(choice: PendingChoice): string | null {
  if (choice.prompt.kind !== "chooseCards") return null;
  const note = choice.prompt.note?.trim();
  return note ? note : null;
}

/** What `choice` leaves out, for a choice of targets that is the game's own open one. */
const leftOutOf = (state: GameState, choice: PendingChoice, deps: EngineDeps): readonly ChoiceExclusion[] =>
  choice.prompt.kind === "chooseTarget" && state.pendingChoice?.choiceId === choice.choiceId
    ? choiceExclusions(state, deps)
    : [];

/**
 * The enemies an "(attack)" target choice leaves out, each with the sentence that says why. Whether an enemy may be
 * attacked, and what stops it for the attacker the choice names, is the engine's answer (`choiceExclusions`, its
 * `attack.bar`); this only words it.
 */
function attackRefusalsOf(state: GameState, leftOut: readonly ChoiceExclusion[]): readonly TargetRefusal[] {
  return leftOut.flatMap(({ instanceId, reason, attack }) => {
    // Only an enemy the query's own `attackableBy` left out: `cannotBeAttacked` also names a character that cannot take
    // an attack in progress (a redirect), which is not "can't be attacked", and the engine gives that one no `attack`.
    if (reason !== "cannotBeAttacked" || attack === undefined) return [];
    // The engine names the attacker the choice is for and what bars it (`ChoiceExclusion.attack`): an ally's attack is
    // not the identity's, so nothing here is worked out from the choosing player.
    const target = cardName(state, instanceId);
    const { bar } = attack;
    const refusal = { instanceId, name: target };
    if (bar?.kind === "guard") {
      const label = t("choice.attackGuardedBy", { target, card: cardName(state, bar.byInstanceId) });
      return [{ ...refusal, label, guarded: true }];
    }
    const label =
      bar?.kind === "rule" && bar.byInstanceId
        ? t("choice.attackForbiddenBy", { target, card: cardName(state, bar.byInstanceId) })
        : t("choice.cannotBeAttacked", { target });
    return [{ ...refusal, label }];
  });
}

/**
 * Every card a target choice bars, for a table that darkens it where it lies: the enemies that cannot be attacked, and
 * the schemes no threat can be taken from, as a basic attack or thwart darkens its own. A card the choice only does not
 * ask for (the wrong kind, a missing trait) is not barred.
 */
export function choiceRefusalsOf(state: GameState, choice: PendingChoice, deps: EngineDeps): readonly TargetRefusal[] {
  const leftOut = leftOutOf(state, choice, deps);
  const schemes = leftOut.flatMap(({ instanceId, reason }) => {
    if (reason !== "cannotRemoveThreat") return [];
    const name = cardName(state, instanceId);
    const label = t("threatBlock.clause", { schemes: name });
    return [{ instanceId, name, label: `${label.charAt(0).toUpperCase()}${label.slice(1)}` }];
  });
  return [...attackRefusalsOf(state, leftOut), ...schemes];
}

/**
 * Why an enemy in play is missing from an "(attack)" target choice (issue #1236): "You cannot attack the villain this
 * phase" (Face the Past) or a guard minion leaves only the minions to pick, and a sheet with one tile picked for you
 * reads as the game choosing. The note names the card that stops the attack, one line per enemy left out.
 */
export function attackTargetNoteOf(state: GameState, choice: PendingChoice, deps: EngineDeps): string | null {
  const lines = attackRefusalsOf(state, leftOutOf(state, choice, deps)).map(({ label }) => label);
  return lines.length > 0 ? [...new Set(lines)].join("\n") : null;
}
