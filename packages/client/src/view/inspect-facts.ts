/**
 * What Inspect's "Right now" says of a card on the table besides the engine's one sentence: the verdict in the design's
 * words ("You can play this now. Pay 3 from your hand and your Web-Shooter."), who it can hit, why it cannot hit
 * someone, what a Tough status would swallow, its traits, the rules words worth opening and the cards that matter.
 *
 * Every fact is the engine's: legality from `legalActions`, targets and what bars an enemy from `playTargets`, the
 * payment sources from `playPayment`, and what a Tough status would swallow from `preview` of the play at that target.
 * The last two are asked where the engine runs (`previews.ts`), so their words arrive after the rest.
 * A fact that is not certain yet, or at all, is left out. Nothing here reads a card the viewer cannot see: the lines
 * are only worked out for a card whose face is shown, from cards in play.
 */
import type { GlossaryId } from "@mc/content";
import { glossaryEntry } from "@mc/content";
import {
  cardOf,
  cardsInPlay,
  categoriesOf,
  getInstance,
  getPlayer,
  guardMinionsEngagedWith,
  playTargets,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type LegalAction,
  type LegalActions,
  type PlayerId,
  type PlayPayment,
  type PlayTargets,
  statusesHeld,
} from "@mc/engine";
import { languageNow, listAnd, t } from "../i18n/translate.js";
import { refusalWords } from "./card-refusal.js";
import { traitLabelOf } from "./deck-builder-model.js";
import { formLockedSentence, neededForm } from "./form-locked-ability.js";
import { handTagWord, noTargetTag, unpayableTag, type HandTag } from "./hand-reason.js";
import { legalEntriesOf } from "./highlights.js";
import type { InspectModel } from "./inspect-model.js";
import { cardName } from "./names-shown.js";
import { askPlayPayment, askPreview, type PaymentReadAsk, type PreviewAsk } from "./previews.js";
import { glossaryWordsOf, previewEntries } from "./rules-reference.js";
import { localizedTraitOf } from "./trait-names.js";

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
  /** How a play's outcome is asked for (`previews.ts`): null until it is known. */
  readonly ask?: PreviewAsk;
  /** The same for what the play may be paid with. */
  readonly askPayment?: PaymentReadAsk;
}

/** The most "Cards that matter here" shows. */
const MOST_CARDS = 6;
/** The most payment sources "Pay 3 from …" names before it says there are others. */
const MOST_SOURCES = 3;
/** The most Tough targets given a line. */
const MOST_TOUGH = 3;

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

/** Traits as words ("Aerial, Attack") in the app's language; "S.H.I.E.L.D." keeps its capitals. */
export const traitWords = (traits: readonly string[]): string =>
  traits
    .map(
      (trait) =>
        localizedTraitOf(trait, languageNow()) ??
        traitLabelOf(trait)
          .toLowerCase()
          .replace(/(^|[\s.\-(])\p{L}/gu, (start) => start.toUpperCase()),
    )
    .join(", ");

/** What may pay for the play, by seat: the viewer's own first. */
interface Payer {
  readonly playerId: PlayerId;
  hand: boolean;
  readonly inPlay: InstanceId[];
}

function payersOf(viewerId: PlayerId, payment: PlayPayment): readonly Payer[] {
  const payers = new Map<PlayerId, Payer>();
  for (const source of payment.sources) {
    const payer = payers.get(source.playerId) ?? { playerId: source.playerId, hand: false, inPlay: [] };
    payers.set(source.playerId, payer);
    if (source.fromHand) payer.hand = true;
    else if (!payer.inPlay.includes(source.instanceId)) payer.inPlay.push(source.instanceId);
  }
  return [...payers.values()].sort((a, b) => Number(b.playerId === viewerId) - Number(a.playerId === viewerId));
}

/** "your hand", "your Web-Shooter", "Iron Man's hand": each source, another player's under their hero's name. */
function sourceWords(input: FactsInput, payers: readonly Payer[]): readonly string[] {
  const { state, viewerId } = input;
  return payers.flatMap((payer) => {
    const identity = getPlayer(state, payer.playerId)?.identity.instanceId;
    const mine = payer.playerId === viewerId;
    const hero = mine || !identity ? "" : cardName(state, identity);
    const hand = payer.hand ? [mine ? t("inspect.now.yourHand") : t("inspect.now.theirHand", { hero })] : [];
    const cards = payer.inPlay.map((id) => {
      // An identity is not "your Peter Parker": it is named as the ability it is.
      if (id === identity) return mine ? t("inspect.now.yourIdentity") : t("inspect.now.theirIdentity", { hero });
      const name = cardName(state, id);
      return mine ? t("inspect.now.yourCard", { name }) : t("inspect.now.theirCard", { hero, name });
    });
    return [...hand, ...new Set(cards)];
  });
}

/** "Pay 3 from your hand and your Web-Shooter." */
function payWords(input: FactsInput, entry: LegalAction, payers: readonly Payer[]): string {
  const cost = input.model.currentCost;
  if (cost === null) return "";
  // Only the resource cost is known to be nothing: the ability may still ask for a cost of its own.
  if (cost === 0) return t("inspect.now.free");
  const named = sourceWords(input, payers);
  if (named.length === 0) return t("inspect.now.pay", { cost });
  const shown = named.length > MOST_SOURCES ? [...named.slice(0, MOST_SOURCES), t("inspect.now.otherSources")] : named;
  return t("inspect.now.payFrom", { cost, sources: listAnd(shown) });
}

/** The tag word for a refusal the basic wording has no sentence for. */
function tagOf(reason: string, message: string): HandTag {
  if (reason === "insufficient_resources") return unpayableTag(message);
  if (reason === "no_valid_target") return noTargetTag(message);
  if (reason === "already_exhausted") return "exhausted";
  if (reason === "limit_reached") return "limit";
  if (reason === "card_type_not_playable") return "not an action";
  return "can't play";
}

/** Why the hand card cannot be played, in the app's language. */
function refusedWords(input: FactsInput): string {
  const { model, legal, instanceId, state, viewerId } = input;
  const message = model.status.message;
  if (!legal || (legal.kind !== "turn" && legal.kind !== "notYourTurn")) return message;
  const refused = legal.illegal.find(
    (each) => each.action.kind === "playCard" && each.action.instanceId === instanceId,
  );
  if (!refused) return message;
  // A card the player's form rules out is worded here: the engine's sentence is an English log line.
  const needs = refused.reason === "wrong_form" ? neededForm(state, viewerId) : null;
  if (needs) return formLockedSentence(needs);
  // A sentence the model already worded (a card that bars the attack) stands.
  if (!message.startsWith(refused.message)) return message;
  return refusalWords(message, handTagWord(tagOf(refused.reason, refused.message)), null);
}

function nowOf(
  input: FactsInput,
  inHand: boolean,
  entry: LegalAction | null,
  payers: readonly Payer[],
  replacedBy: readonly ("stunned" | "confused")[],
): InspectFacts["now"] {
  const { model } = input;
  const { playable, message, paying } = model.status;
  const notes = [model.priceNote, model.resourceNote].filter((part): part is string => Boolean(part)).map(sentence);
  const tone: NowTone = playable === true ? "yes" : playable === false ? "no" : "plain";
  let words = message ? sentence(message) : "";
  // The open payment's own count stands as it is ("Cost 3 — you have 2 resources committed").
  if (playable === true && !paying) {
    if (entry && inHand) words = `${t("inspect.now.canPlay")} ${payWords(input, entry, payers)}`.trim();
    else if (model.abilities.length > 0 && !inHand && !model.abilities.some((ability) => ability.sourceInstanceId))
      words = t("inspect.now.canUse");
  } else if (playable === false && inHand) {
    const why = refusedWords(input);
    words = why ? `${t("inspect.now.cannotPlay")} ${sentence(why)}` : t("inspect.now.cannotPlay");
  }
  const replaced = entry && inHand ? replacedBy.map((status) => t(`inspect.now.only.${status}`)) : ([] as string[]);
  const text = [words, ...replaced, ...notes].filter(Boolean).join(" ");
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
  // One chip for each thing it says and each glossary entry it opens: a second would share its focus stop.
  const add = (id: string | null, label: string): void => {
    if (!words.some((word) => word.label === label || (id !== null && word.id === id))) words.push({ id, label });
  };
  const glossed = (id: GlossaryId, label?: string): void => {
    const known = glossaryEntry(id);
    if (known) add(id, label ?? glossaryWordsOf(known).name);
    // A preview status (#1827) has its entry in the client, not in `@mc/content`.
    else for (const entry of previewEntries(new Set([id]))) add(id, label ?? entry.displayName);
  };
  // Every label opens the same entry, so they are one chip: "(attack) (thwart)".
  const printed = (["attack", "thwart", "defense"] as const).filter((label) => labels.has(label));
  if (printed.length > 0) glossed("labeledAbility", printed.map((label) => t(`inspect.word.${label}`)).join(" "));
  for (const chip of model.keywordChips) add(chip.glossaryId, chip.text);
  for (const id of mentioned) if (!words.some((word) => word.id === id)) glossed(id);
  return words;
}

const isEnemy = (state: GameState, id: InstanceId): boolean => categoriesOf(state, id).includes("enemy");

/** "Sandman, Drone (3)": cards that go by one name are counted, never listed as if there were one. */
function counted(names: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].map(([name, count]) => (count > 1 ? `${name} (${count})` : name)).join(", ");
}

/**
 * What a Tough status on `target` would swallow of this play, or null when nothing certain says it would: the play at
 * that target, previewed. All of it is claimed only when the preview ran to the end with no damage getting through.
 */
function toughLine(input: FactsInput, entry: LegalAction, target: InstanceId, amountKnown: boolean): string | null {
  const answer = (input.ask ?? askPreview)(input.state, entry.example, input.deps, [[target]]);
  if (!answer || typeof answer === "string") return null;
  const hits = answer.events.flatMap((event) =>
    (event.type === "damagePrevented" || event.type === "damageDealt") && event.targetInstanceId === target
      ? [event]
      : [],
  );
  const [first] = hits;
  if (first?.type !== "damagePrevented" || first.reason !== "tough") return null;
  if (answer.stop.kind !== "complete" || hits.some((hit) => hit.type === "damageDealt"))
    return t("inspect.facts.toughFirst");
  if (!amountKnown) return t("inspect.facts.tough");
  return t("inspect.facts.toughAmount", { amount: hits.reduce((sum, hit) => sum + hit.amount, 0) });
}

export function inspectFactsOf(input: FactsInput): InspectFacts {
  const { state, deps, model, instanceId, viewerId, legal } = input;
  // A facedown card is exactly as informative as the table makes it: nothing is worked out about it.
  if (model.hidden) return { now: null, lines: [], words: [], cards: [] };
  const viewer = getPlayer(state, viewerId);
  const inHand = viewer?.hand.includes(instanceId) ?? false;
  const entry = playEntryOf(legal, instanceId);
  const card = cardOf(state, instanceId);
  const played: PlayTargets | null = inHand ? playTargets(state, deps, viewerId, instanceId) : null;
  const replacedBy = played?.replacedBy ?? [];
  const labels = played ? new Set(played.labels) : labelsOf(state, deps, instanceId);

  const lines: FactLine[] = [];
  const cards: InstanceId[] = [];
  /** The glossary terms the lines name, offered after the card's own. */
  const mentioned = new Set<GlossaryId>();

  // Who it can go at: an event's own target choices, else what the play itself may be put on.
  const offered = played ? played.targets : (entry?.targets ?? []);
  // A facedown enemy in play (a Drone) is a target like any other, named by its public role and never pictured.
  const inPlay = new Set(cardsInPlay(state));
  const targets = inHand && entry && replacedBy.length === 0 ? offered.filter((id) => inPlay.has(id)) : [];
  const faceup = (id: InstanceId): boolean => getInstance(state, id)?.faceup === true;
  if (targets.length > 0) {
    const lead =
      card?.type === "upgrade" || card?.type === "attachment"
        ? "inspect.facts.canAttach"
        : labels.has("attack") && targets.every((id) => isEnemy(state, id))
          ? "inspect.facts.canHit"
          : labels.has("thwart") && targets.every((id) => categoriesOf(state, id).includes("scheme"))
            ? "inspect.facts.canThwart"
            : "inspect.facts.canTarget";
    lines.push({ lead: t(lead), text: counted(targets.map((id) => cardName(state, id))) });
    cards.push(...targets.filter(faceup));
  } else if (!inHand && model.status.targets.length > 0) {
    lines.push({ lead: t("inspect.facts.canTarget"), text: counted(model.status.targets) });
  }

  // Why an attack in hand cannot reach an enemy it would otherwise offer. Said once the engine has ruled on the card:
  // it can be played, or there is no one it can reach.
  const refusedForTarget =
    (legal?.kind === "turn" || legal?.kind === "notYourTurn") &&
    legal.illegal.some(
      (each) =>
        each.action.kind === "playCard" && each.action.instanceId === instanceId && each.reason === "no_valid_target",
    );
  if (played && replacedBy.length === 0 && (entry || refusedForTarget)) {
    // Two enemies that go by one name and are kept out for the same words share a line.
    const say = (name: string, text: string): void => {
      const lead = t("inspect.facts.not", { name });
      if (!lines.some((line) => line.lead === lead && line.text === text)) lines.push({ lead, text });
    };
    for (const { instanceId: id, bar } of played.excluded) {
      const name = cardName(state, id);
      if (bar.kind === "guard") {
        const guards = guardMinionsEngagedWith(state, viewerId, deps).filter((minion) => minion !== id);
        const names = [...new Set(guards.map((minion) => cardName(state, minion)))];
        if (names.length === 0) continue;
        const guard = t(names.length > 1 ? "refusal.guards" : "refusal.guard", { names: listAnd(names) });
        say(name, t("inspect.facts.guarded", { guard, name }));
        mentioned.add("guard");
        cards.push(...guards);
      } else if (bar.kind === "rule" && bar.byInstanceId) {
        say(name, t("inspect.facts.barred", { bar: cardName(state, bar.byInstanceId), name }));
        cards.push(bar.byInstanceId);
      }
    }
  }

  const tough = targets.filter((id) => (getInstance(state, id)?.statuses.tough ?? 0) > 0).slice(0, MOST_TOUGH);
  // Asked where the engine runs, and only when something here needs it: "Pay 3" stands until the sources are in.
  const example = entry?.example;
  const needed = entry !== null && ((entry.needsPayment && model.currentCost !== 0) || tough.length > 0);
  const asked =
    inHand && needed && example?.type === "playCard"
      ? (input.askPayment ?? askPlayPayment)(
          state,
          {
            playerId: viewerId,
            cardInstanceId: instanceId,
            ...(example.attachToInstanceId ? { attachTo: example.attachToInstanceId } : {}),
          },
          deps,
        )
      : null;
  const payment = asked && typeof asked !== "string" ? asked : null;
  const payers = payment && entry?.needsPayment && model.currentCost !== 0 ? payersOf(viewerId, payment) : [];

  if (inHand && entry && tough.length > 0) {
    const amountKnown = payment !== null && !payment.amountDependsOnPayment;
    for (const id of tough) {
      const text = toughLine(input, entry, id, amountKnown);
      if (!text) continue;
      lines.push({ lead: t("inspect.facts.against", { name: cardName(state, id) }), text });
      mentioned.add("tough");
    }
  }
  for (const payer of payers) cards.push(...payer.inPlay);

  if (model.traits.length > 0) lines.push({ lead: t("inspect.facts.traits"), text: traitWords(model.traits) });

  const statuses = getInstance(state, instanceId)?.statuses;
  for (const status of ["tough", "stunned", "confused", "weakened", "empowered"] as const)
    if (statusesHeld(statuses, status) > 0) mentioned.add(status as GlossaryId);
  for (const status of replacedBy) mentioned.add(status);

  return {
    now: nowOf(input, inHand, entry, payers, replacedBy),
    lines,
    words: wordsOf(model, labels, mentioned),
    cards: [...new Set(cards)].filter((id) => id !== instanceId).slice(0, MOST_CARDS),
  };
}
