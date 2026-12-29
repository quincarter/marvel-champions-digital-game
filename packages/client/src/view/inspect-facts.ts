/**
 * What Inspect's "Right now" says of a card on the table besides the engine's one sentence: the verdict in the design's
 * words ("You can play this now. Pay 3 from your hand and your Web-Shooter."), who it can hit, why it cannot hit
 * someone, what a Tough status would swallow, its traits, the rules words worth opening and the cards that matter.
 *
 * Every fact is the engine's: legality from `legalActions`, targets, Tough and payment sources from
 * `engine/card-outcomes.ts`, guard and attack bars from the engine's own queries. A fact that is not certain yet, or at
 * all, is left out. Nothing here reads a card the viewer cannot see: the lines are only worked out for a card whose
 * face is shown, from cards in play.
 */
import type { GlossaryId } from "@mc/content";
import { glossaryEntry } from "@mc/content";
import {
  attackForbiddenBy,
  cardOf,
  cardsInPlay,
  categoriesOf,
  getInstance,
  getPlayer,
  guardMinionsEngagedWith,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type LegalAction,
  type LegalActions,
  type PlayerId,
} from "@mc/engine";
import type { CardOutcomes } from "../engine/card-outcomes.js";
import { listAnd, t } from "../i18n/translate.js";
import { guardedBy } from "./attack-bar.js";
import { formLockedSentence, neededForm } from "./form-locked-ability.js";
import { traitLabelOf } from "./deck-builder-model.js";
import { legalEntriesOf } from "./highlights.js";
import type { InspectModel } from "./inspect-model.js";
import { cardName } from "./names-shown.js";
import { glossaryWordsOf } from "./rules-reference.js";

export type NowTone = "yes" | "no" | "plain";

/** "Can hit. Hydra Mercenary, Sandman": the words that lead a line, then the line. */
export interface FactLine {
  readonly lead: string;
  readonly text: string;
}

/** A rules word worth opening. `id` is its glossary entry, null for a keyword with none. */
export interface FactWord {
  readonly id: string | null;
  readonly label: string;
}

export interface InspectFacts {
  readonly now: { readonly tone: NowTone; readonly text: string } | null;
  readonly lines: readonly FactLine[];
  readonly words: readonly FactWord[];
  /** Cards in play that matter to this card right now, most relevant first. */
  readonly cards: readonly InstanceId[];
}

export interface FactsInput {
  readonly state: GameState;
  readonly deps: EngineDeps;
  readonly model: InspectModel;
  readonly instanceId: InstanceId;
  /** The seat looking. */
  readonly viewerId: PlayerId;
  readonly legal: LegalActions | null;
  /** `cardOutcomesOf` for this card's own play, once answered; null before, and for any other card. */
  readonly outcomes: CardOutcomes | null;
}

/** The most "Cards that matter here" shows. */
const MOST_CARDS = 6;

/** The engine's `playCard` entry for this card, when the viewer may play it now. */
export function playEntryOf(legal: LegalActions | null, instanceId: InstanceId): LegalAction | null {
  if (!legal) return null;
  return (
    legalEntriesOf(legal).find((entry) => entry.action.kind === "playCard" && entry.action.instanceId === instanceId) ??
    null
  );
}

const sentence = (text: string): string => {
  const ended = /[.!?]$/.test(text) ? text : `${text}.`;
  return ended.charAt(0).toUpperCase() + ended.slice(1);
};

/** Traits as words ("Aerial, Attack"), for the design's line; "S.H.I.E.L.D." keeps its capitals. */
export const traitWords = (traits: readonly string[]): string =>
  traits
    .map((trait) =>
      traitLabelOf(trait)
        .toLowerCase()
        .replace(/(^|[\s.\-(])\p{L}/gu, (start) => start.toUpperCase()),
    )
    .join(", ");

/** "Pay 3 from your hand and your Web-Shooter." */
function payWords(input: FactsInput, entry: LegalAction): string {
  const { model, outcomes, state } = input;
  const cost = model.currentCost;
  if (cost === null) return "";
  if (cost === 0) return t("inspect.now.free");
  const pay = entry.needsPayment ? (outcomes?.pay ?? null) : null;
  const identity = getPlayer(state, input.viewerId)?.identity.instanceId;
  // "your Web-Shooter"; an identity is not "your Peter Parker", so it is named as the ability it is.
  const named = [
    ...new Set(
      (pay?.inPlay ?? []).map((id) =>
        id === identity ? t("inspect.now.yourIdentity") : t("inspect.now.yourCard", { name: cardName(state, id) }),
      ),
    ),
  ];
  if (named.length === 0) return t(pay?.hand ? "inspect.now.payHand" : "inspect.now.pay", { cost });
  const cards = listAnd(named);
  return pay?.hand ? t("inspect.now.payHandAnd", { cost, cards }) : t("inspect.now.payWith", { cost, cards });
}

/** Whether the engine refused this hand card's play for the player's form. */
function wrongForm({ legal, instanceId }: FactsInput): boolean {
  if (!legal || (legal.kind !== "turn" && legal.kind !== "notYourTurn")) return false;
  return legal.illegal.some(
    (each) => each.action.kind === "playCard" && each.action.instanceId === instanceId && each.reason === "wrong_form",
  );
}

function nowOf(input: FactsInput, inHand: boolean, entry: LegalAction | null): InspectFacts["now"] {
  const { model } = input;
  const { playable, message } = model.status;
  const notes = [model.priceNote, model.resourceNote].filter((part): part is string => Boolean(part)).map(sentence);
  const tone: NowTone = playable === true ? "yes" : playable === false ? "no" : "plain";
  let words = message ? sentence(message) : "";
  // The open payment's own count stands as it is ("Cost 3 — you have 2 resources committed").
  const paying = /committed/.test(message);
  if (playable === true && !paying) {
    if (entry && inHand) words = `${t("inspect.now.canPlay")} ${payWords(input, entry)}`.trim();
    else if (model.abilities.length > 0 && !inHand && !model.abilities.some((ability) => ability.sourceInstanceId))
      words = t("inspect.now.canUse");
  } else if (playable === false && inHand) {
    // A card the player's form rules out is worded here: the engine's sentence is an English log line.
    const needs = wrongForm(input) ? neededForm(input.state, input.viewerId) : null;
    if (needs) words = formLockedSentence(needs);
    words = words ? `${t("inspect.now.cannotPlay")} ${words}` : t("inspect.now.cannotPlay");
  }
  const text = [words, ...notes].filter(Boolean).join(" ");
  return text ? { tone, text } : null;
}

/** The labels of the card's own abilities: "attack", "thwart", "defense". */
function labelsOf(state: GameState, deps: EngineDeps, instanceId: InstanceId): ReadonlySet<string> {
  const card = cardOf(state, instanceId);
  const refs = card && "abilities" in card ? card.abilities : [];
  return new Set(refs.flatMap((ref) => deps.abilities[ref.id]?.label ?? []));
}

/** "(attack)", the card's own keywords, then the terms its lines name, each once. */
function wordsOf(model: InspectModel, labels: ReadonlySet<string>, mentioned: ReadonlySet<GlossaryId>): FactWord[] {
  const words: FactWord[] = [];
  const add = (id: string | null, label: string): void => {
    if (!words.some((word) => (id === null ? word.label === label : word.id === id && word.label === label)))
      words.push({ id, label });
  };
  const glossed = (id: GlossaryId, label?: string): void => {
    const known = glossaryEntry(id);
    if (known) add(id, label ?? glossaryWordsOf(known).name);
  };
  for (const label of ["attack", "thwart", "defense"] as const)
    if (labels.has(label)) glossed("labeledAbility", t(`inspect.word.${label}`));
  for (const chip of model.keywordChips) add(chip.glossaryId, chip.text);
  for (const id of mentioned) if (!words.some((word) => word.id === id)) glossed(id);
  return words;
}

const isEnemy = (state: GameState, id: InstanceId): boolean => categoriesOf(state, id).includes("enemy");

export function inspectFactsOf(input: FactsInput): InspectFacts {
  const { state, deps, model, instanceId, viewerId, legal, outcomes } = input;
  // A facedown card is exactly as informative as the table makes it: nothing is worked out about it.
  if (model.hidden) return { now: null, lines: [], words: [], cards: [] };
  const viewer = getPlayer(state, viewerId);
  const inHand = viewer?.hand.includes(instanceId) ?? false;
  const entry = playEntryOf(legal, instanceId);
  const card = cardOf(state, instanceId);
  const labels = labelsOf(state, deps, instanceId);

  const lines: FactLine[] = [];
  const cards: InstanceId[] = [];
  /** The glossary terms the lines name, offered after the card's own. */
  const mentioned = new Set<GlossaryId>();

  // Who it can go at: the engine's own choice for this play, else the targets its action lists.
  const targets = inHand && entry ? (outcomes?.targets.length ? outcomes.targets : entry.targets) : [];
  if (targets.length > 0) {
    const lead =
      labels.has("attack") && targets.every((id) => isEnemy(state, id))
        ? "inspect.facts.canHit"
        : labels.has("thwart") && targets.every((id) => categoriesOf(state, id).includes("scheme"))
          ? "inspect.facts.canThwart"
          : card?.type === "upgrade"
            ? "inspect.facts.canAttach"
            : "inspect.facts.canTarget";
    lines.push({ lead: t(lead), text: targets.map((id) => cardName(state, id)).join(", ") });
    cards.push(...targets);
  } else if (!inHand && model.status.targets.length > 0) {
    lines.push({ lead: t("inspect.facts.canTarget"), text: model.status.targets.join(", ") });
  }

  // Why an attack in hand cannot reach an enemy in play. Only once the engine has said who it can reach, or that there
  // is no one: a card that ignores guard lists the villain among its targets.
  const refusedForTarget = legal
    ? (legal.kind === "turn" || legal.kind === "notYourTurn") &&
      legal.illegal.some(
        (each) =>
          each.action.kind === "playCard" && each.action.instanceId === instanceId && each.reason === "no_valid_target",
      )
    : false;
  if (inHand && viewer && labels.has("attack") && ((entry && outcomes?.targets.length) || refusedForTarget)) {
    const hero = viewer.identity.instanceId;
    for (const id of cardsInPlay(state)) {
      if (targets.includes(id) || !isEnemy(state, id)) continue;
      const name = cardName(state, id);
      const guard = guardedBy(state, deps, hero, id);
      const bar = guard ? null : attackForbiddenBy(state, hero, id, deps, false)?.byInstanceId;
      if (guard) {
        lines.push({ lead: t("inspect.facts.not", { name }), text: t("inspect.facts.guarded", { guard, name }) });
        mentioned.add("guard");
        cards.push(...guardMinionsEngagedWith(state, viewerId, deps).filter((minion) => minion !== id));
      } else if (bar) {
        lines.push({
          lead: t("inspect.facts.not", { name }),
          text: t("inspect.facts.barred", { bar: cardName(state, bar), name }),
        });
        cards.push(bar);
      }
    }
  }

  if (inHand && entry) {
    for (const { instanceId: id, amount } of (outcomes?.tough ?? []).slice(0, 3)) {
      const name = cardName(state, id);
      lines.push({
        lead: t("inspect.facts.against", { name }),
        text: amount === null ? t("inspect.facts.tough") : t("inspect.facts.toughAmount", { amount }),
      });
      mentioned.add("tough");
    }
    cards.push(...(outcomes?.pay?.inPlay ?? []));
  }

  if (model.traits.length > 0) lines.push({ lead: t("inspect.facts.traits"), text: traitWords(model.traits) });

  const statuses = getInstance(state, instanceId)?.statuses;
  for (const status of ["tough", "stunned", "confused"] as const) if (statuses?.[status]) mentioned.add(status);

  return {
    now: nowOf(input, inHand, entry),
    lines,
    words: wordsOf(model, labels, mentioned),
    cards: [...new Set(cards)].filter((id) => id !== instanceId).slice(0, MOST_CARDS),
  };
}
