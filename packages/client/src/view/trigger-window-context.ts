/**
 * What an optional interrupt or response window is about, in plain words.
 *
 * A `chooseTriggers` sheet used to open as "JENNIFER WALTERS - I OBJECT!: TRIGGER AN ABILITY?" with a card and two
 * buttons: nothing said that Defense Network was placing threat, or why a scheme was being revealed during setup.
 * This reads the prompt's own `TriggerEvent`, the stack and the step, so the sheet can say what is about to happen
 * (an interrupt) or what just happened (a response), why now, and what saying yes does. Every word is the event's
 * fields, a card's name, or the ability's own printed text; nothing is invented.
 */

import {
  boostIconsFor,
  cardOf,
  faceVisible,
  getPlayer,
  type ChoiceOption,
  type ChoicePrompt,
  type EngineDeps,
  type FrameId,
  type GameState,
  type InstanceId,
  type PendingChoice,
  type PlayerId,
  type TriggerEvent,
} from "@mc/engine";
import { artLanguageNow } from "../art/art-source.js";
import { message, t, tPlural, type MessageKey } from "../i18n/translate.js";
import { abilityFirst, sourceCardPanelFor, type ChoiceSourcePanel } from "./choice-source-panel.js";
import { costDamagePaysFor, costDamageWarningOf } from "./cost-damage-warning.js";
import { heroFaceNameAt } from "./hero-names.js";
import { triggerLabel } from "./inspect-model.js";
import { cardName, faceUpName, playerName } from "./names.js";
import { triggerEventWords } from "./trigger-event-words.js";

export interface TriggerWindowContext {
  /** "Defense Network is about to get 1 threat" / "Hydra Mercenary was revealed". */
  readonly headline: string;
  /** Where the game is when the event isn't obviously from play; null when there is nothing to add. */
  readonly whyNow: string | null;
  /** What saying yes does, one line per offered ability. */
  readonly effects: readonly string[];
  /** What saying yes costs that the card text does not say; null when there is nothing to warn about. */
  readonly warning: string | null;
  /** What declining here means when the window will offer these again ("Not now"); null for a plain decline. */
  readonly later: string | null;
}

/** "you" for the viewer's own identity card, else the card's name. */
function characterName(state: GameState, id: InstanceId, viewer: PlayerId): { name: string; you: boolean } {
  const me = getPlayer(state, viewer);
  if (me && me.identity.instanceId === id) return { name: "you", you: true };
  return { name: cardName(state, id), you: false };
}

/** A seat as a headline's subject or object: the viewer's own ("you"), else its hero. */
const seatRef = (state: GameState, id: PlayerId, viewer: PlayerId): { name: string; you: boolean } => ({
  name: playerName(state, id),
  you: id === viewer,
});

type NameUnder<Key> = Key extends `triggerHeadline.${infer Name}` ? Name : never;
type BaseOf<Name> = Name extends `${infer Base}.you` ? Base : never;
/** The catalog's headlines without their prefix, and those with a sentence of their own for "you". */
type Headline = NameUnder<MessageKey>;
type YouHeadline = Extract<Headline, BaseOf<Headline>>;

/** The headline for one event. An interrupt reads "is about to", a response the past tense. */
export function triggerHeadlineOf(
  state: GameState,
  event: TriggerEvent,
  timing: "interrupt" | "response",
  viewer: PlayerId,
  /** The headline reads on inside a sentence: one that opens with the app's own words starts small, a card's name does not. */
  midSentence = false,
): string {
  const say = (key: MessageKey, params: Record<string, string | number> = {}): string => {
    const text = t(key, params);
    return midSentence && !message(key).startsWith("{") ? text.charAt(0).toLowerCase() + text.slice(1) : text;
  };
  const before = timing === "interrupt";
  /** One sentence for the window's half, its card named. */
  const line = (during: Headline, after: Headline, params: Record<string, string | number>): string =>
    say(`triggerHeadline.${before ? during : after}`, params);
  /** The same about somebody: "You ..." has a sentence of its own, since another language conjugates the verb. */
  const about = (
    during: YouHeadline,
    after: YouHeadline,
    who: { readonly name: string; readonly you: boolean },
    params: Record<string, string | number> = {},
  ): string => {
    const key = before ? during : after;
    return who.you
      ? say(`triggerHeadline.${key}.you`, params)
      : say(`triggerHeadline.${key}`, { who: who.name, ...params });
  };
  const by = (what: string, source: InstanceId | null): string =>
    source === null ? what : say("triggerHeadline.by", { what, source: cardName(state, source) });
  switch (event.kind) {
    case "placeThreat":
      return line("threatGetting", "threatGot", { scheme: cardName(state, event.schemeInstanceId), n: event.amount });
    case "removeThreat":
      return line("threatLosing", "threatLost", { scheme: cardName(state, event.schemeInstanceId), n: event.amount });
    case "dealDamage":
      return about("damaging", "damaged", characterName(state, event.targetInstanceId, viewer), {
        n: before ? event.amount : (event.taken ?? event.amount),
      });
    case "enemyAttack":
      return about("attacking", "attacked", seatRef(state, event.attackedPlayerId, viewer), {
        enemy: cardName(state, event.enemyInstanceId),
      });
    case "enemyScheme":
      return line("scheming", "schemed", { enemy: cardName(state, event.enemyInstanceId) });
    case "cardRevealed":
      return line("revealing", "revealed", { card: cardName(state, event.instanceId) });
    case "encounterCardRevealing":
      return say("triggerHeadline.revealing", { card: cardName(state, event.instanceId) });
    // Still facedown while this window is open, so the card is not named.
    case "encounterCardBeingRevealed":
      return say("triggerHeadline.revealingFacedown");
    case "cardEntersPlay":
      return line("entering", "entered", { card: cardName(state, event.instanceId) });
    case "characterDefeated":
      return about("defeating", "defeated", characterName(state, event.instanceId, viewer));
    case "cardPlayed":
      return say("triggerHeadline.played", { card: cardName(state, event.instanceId) });
    case "cardBeingPlayed":
      return say("triggerHeadline.playing", { card: cardName(state, event.instanceId) });
    case "attack":
      return line("attackingAny", "attackedAny", { who: cardName(state, event.attackerInstanceId) });
    case "cardDiscardedFromDeck": {
      const card = cardName(state, event.instanceId);
      const what =
        event.playerId === null
          ? say("triggerHeadline.deckDiscard.encounter", { card })
          : event.playerId === viewer
            ? say("triggerHeadline.deckDiscard.you", { card })
            : say("triggerHeadline.deckDiscard.other", { card, who: playerName(state, event.playerId) });
      return by(what, event.sourceInstanceId);
    }
    case "cardDiscardedFromHand": {
      const card = cardName(state, event.instanceId);
      const what =
        event.playerId === viewer
          ? say("triggerHeadline.handDiscard.you", { card })
          : say("triggerHeadline.handDiscard.other", { card, who: playerName(state, event.playerId) });
      return by(what, event.sourceInstanceId);
    }
    // One window per boost card: the card and its icons tell two windows of the same attack apart (issue #253).
    case "boostCardTurnedFaceup":
      return line("boostTurning", "boostTurned", {
        card: cardName(state, event.boostInstanceId),
        icons: tPlural("villainPhase.boostIcons", event.boostIcons),
      });
    // Still facedown while this window is open, so the card is not named (Defiance, issue #348).
    case "boostCardTurningFaceup":
      return line("boostTurningFacedown", "boostTurnedFacedown", {});
    case "thwart":
      return line("thwarting", "thwarted", { who: cardName(state, event.thwarterInstanceId) });
    // A boost count (Molecular Decay's, an activation's boost card): name the card, and the one counted instead once
    // Chaos Control has replaced it (issue #1098). The window holds a copy of the event made as it opened, so the
    // replacement is read off the live count: an effect count's event frame, an activation's boost step.
    case "boostIconsCounting": {
      const original = event.cardInstanceId;
      if (event.enemyInstanceId !== null) {
        const from = activationCountFromOf(state, event);
        return from && from.id !== original
          ? say("trigger.boostCount.instead", { card: from.name, original: cardName(state, original) })
          : say("trigger.boostCount.headline", { card: cardName(state, original) });
      }
      const count = effectCountOf(state, event);
      const originalName = publicName(state, original, count?.seen.includes(original) ?? false);
      const live = count?.open.event.kind === "boostIconsCounting" ? count.open.event : event;
      const from = live.countFrom;
      return from && from !== original
        ? say("trigger.boostCount.instead", {
            card: publicName(state, from, live.countFromSeen === true),
            original: originalName,
          })
        : say("trigger.boostCount.headline", { card: originalName });
    }
    case "formChanging":
    case "formChanged":
      return about("changing", "changed", seatRef(state, event.playerId, viewer), {
        form: formChangeTarget(state, event),
      });
    default:
      return line("aboutTo", "justNow", { what: triggerEventWords(event.kind) });
  }
}

/** "energy" as the app language says it; a form type with no word of its own reads as the card data has it. */
const FORM_TYPES: Readonly<Record<string, MessageKey>> = {
  energy: "triggerHeadline.formType.energy",
  mass: "triggerHeadline.formType.mass",
  suit: "triggerHeadline.formType.suit",
};
export const formTypeWord = (type: string): string => (FORM_TYPES[type] ? t(FORM_TYPES[type]) : type);

/** What a form change changes to: the named hero face of an identity with several, an additional form's name. */
function formChangeTarget(
  state: GameState,
  event: Extract<TriggerEvent, { kind: "formChanging" | "formChanged" }>,
): string {
  if (event.kind === "formChanged" && event.change === "additional") {
    // "Gamma energy form", as the card says "change to Gamma energy form".
    if (!event.formName) return t("triggerHeadline.form.another");
    return event.formType
      ? t("triggerHeadline.form.named", { name: event.formName, type: formTypeWord(event.formType) })
      : event.formName;
  }
  if (event.to === "alterEgo") return t("triggerHeadline.form.alterEgo");
  const seat = getPlayer(state, event.playerId);
  const identity = seat ? cardOf(state, seat.identity.instanceId) : undefined;
  if (identity?.type !== "hero_identity" || (identity.additionalHeroForms ?? []).length === 0)
    return t("triggerHeadline.form.hero");
  const index = event.kind === "formChanging" ? event.heroFormIndex : (event.toHeroForm ?? 0);
  return heroFaceNameAt(identity, index) ?? t("triggerHeadline.form.hero");
}

/** The card whose reveal is running, innermost first: its When Revealed (or setup reveal) is what is resolving. */
function revealingCard(state: GameState): InstanceId | null {
  for (let i = state.stack.length - 1; i >= 0; i--) {
    const frame = state.stack[i]!;
    // A reveal still at step 1 (its facedown "would reveal" window, `encounterCardBeingRevealed`) is not resolving yet.
    if (frame.kind === "reveal" && frame.stage === "faceup") continue;
    if (frame.kind === "reveal" && !frame.whenRevealedCancelled && !frame.effectsCancelled) return frame.instanceId;
  }
  return null;
}

/** What a When Revealed does, by the event it made; any other event only says it is resolving. */
const DOING: Partial<Record<TriggerEvent["kind"], MessageKey>> = {
  placeThreat: "whyNow.doing.placeThreat",
  removeThreat: "whyNow.doing.removeThreat",
  dealDamage: "whyNow.doing.dealDamage",
  enemyAttack: "whyNow.doing.enemyAttack",
  enemyScheme: "whyNow.doing.enemyScheme",
  cardEntersPlay: "whyNow.doing.cardEntersPlay",
};

const VILLAIN_STEP_WORDS: Readonly<Record<string, MessageKey>> = {
  placeThreat: "whyNow.villain.placeThreat",
  enemyActivations: "whyNow.villain.enemyActivations",
};

/** Where the game is, when the event is not plain play. */
export function triggerWhyNowOf(state: GameState, event: TriggerEvent): string | null {
  const settingUp = state.step.phase === "setup";
  const revealed = revealingCard(state);
  if (revealed) {
    return t(settingUp ? "whyNow.setupRevealed" : "whyNow.revealed", {
      card: cardName(state, revealed),
      doing: t(DOING[event.kind] ?? "whyNow.doing.resolving"),
    });
  }
  if (settingUp) return t("whyNow.setup");
  if (state.step.phase === "villain") return t(VILLAIN_STEP_WORDS[state.step.kind] ?? "whyNow.villain");
  return null;
}

type BoostCounting = Extract<TriggerEvent, { kind: "boostIconsCounting" }>;
type StackFrame = GameState["stack"][number];
type EventFrame = Extract<StackFrame, { kind: "event" }>;
type EffectsFrame = Extract<StackFrame, { kind: "effects" }>;

/**
 * The card an activation's boost step counts instead of its boost card (`replaceBoostCount`, Chaos Control during a
 * villain attack or scheme), read off the activation's own frame, which the window's copy of the event never carries
 * (`resolve/enemy-activation.ts` counts `boost.countFrom`), named where its identity was public (`countFromSeen`: a
 * card Chaos Control discarded faceup stays named after a deck reset shuffles it back). Undefined when nothing
 * replaced it.
 */
export function activationCountFromOf(
  state: GameState,
  event: BoostCounting,
): { readonly id: InstanceId; readonly name: string; readonly seen: boolean; readonly adjust: number } | undefined {
  for (const frame of state.stack) {
    if (frame.kind !== "enemyAttack" && frame.kind !== "enemyScheme") continue;
    if (frame.enemyInstanceId !== event.enemyInstanceId || frame.boost?.instanceId !== event.cardInstanceId) continue;
    const from = frame.boost.countFrom;
    const seen = frame.boost.countFromSeen === true || (from !== undefined && faceVisible(state, from));
    const adjust = frame.boost.countAdjust ?? 0;
    return from ? { id: from, name: publicName(state, from, seen), seen, adjust } : undefined;
  }
  return undefined;
}

/**
 * A card's name where its identity is public: `seen` says it was, though it may be facedown on a deck now (discarded
 * faceup, then shuffled straight back by a deck reset). Otherwise `cardName`, which keeps a facedown card unnamed.
 */
function publicName(state: GameState, id: InstanceId, seen: boolean): string {
  return seen && !faceVisible(state, id) ? (cardOf(state, id)?.name ?? cardName(state, id)) : cardName(state, id);
}

interface EffectCount {
  /** The count's event frame whose interrupt window is open: the innermost effect count, at `apply`. */
  readonly open: EventFrame;
  /** The slot (`countBoostIcons`'s `bind`) of the counting effect's frame its counts report to. */
  readonly report: { readonly frameId: EffectsFrame["frameId"]; readonly prefix: string } | null;
  readonly effects: EffectsFrame | null;
  /** Every card the counting effect covers, in order (the count's `batch`), or just this one when not recorded. */
  readonly cards: readonly InstanceId[];
  /** Those of `cards` whose identity was public at the count (the count's `seen`). */
  readonly seen: readonly InstanceId[];
}

/**
 * A card effect's count of `event`'s card, as the engine has it: the innermost effect count in progress (the first
 * at `apply` from the top of the stack, the one `replaceBoostCount` / `adjustBoostCount` change), when it is this
 * card's, with the batch `countBoostIcons` stamped on that count's event. Null for an activation's count or
 * when the open count is another card's.
 */
function effectCountOf(state: GameState, event: BoostCounting): EffectCount | null {
  if (event.enemyInstanceId !== null) return null;
  const open = state.stack.find(
    (frame): frame is EventFrame =>
      frame.kind === "event" &&
      frame.stage === "apply" &&
      frame.event.kind === "boostIconsCounting" &&
      frame.event.enemyInstanceId === null,
  );
  if (open?.event.kind !== "boostIconsCounting" || open.event.cardInstanceId !== event.cardInstanceId) return null;
  const reportTo = open.reportTo;
  const prefix = reportTo?.prefix ?? null;
  const found = reportTo ? state.stack.find((frame) => frame.frameId === reportTo.frameId) : undefined;
  const effects = found?.kind === "effects" ? found : null;
  const { batch, seen } = open.event;
  const inBatch = batch?.includes(event.cardInstanceId) === true;
  const self = faceVisible(state, event.cardInstanceId) ? [event.cardInstanceId] : [];
  return {
    open,
    report: reportTo && prefix ? { frameId: reportTo.frameId, prefix } : null,
    effects,
    cards: inBatch && batch ? batch : [event.cardInstanceId],
    seen: inBatch ? (seen ?? []) : self,
  };
}

/** The count of `card` still waiting on the stack for the same counting effect and slot, or null once counted. */
function pendingCountOf(state: GameState, count: EffectCount, card: InstanceId): BoostCounting | null {
  for (const frame of state.stack) {
    if (frame.kind !== "event" || frame.stage === "done" || frame.event.kind !== "boostIconsCounting") continue;
    if (frame.event.enemyInstanceId !== null || frame.event.cardInstanceId !== card) continue;
    if (frame === count.open) return frame.event;
    const to = frame.reportTo;
    if (count.report && to?.frameId === count.report.frameId && to.prefix === count.report.prefix) return frame.event;
  }
  return null;
}

/**
 * Every card a card effect's boost count covers, with its icons, while one of those counts waits on an interrupt
 * ("Molecular Decay counts the boost icons on Advance (0 boost icons) and Caught Off Guard (1 boost icon)"): Chaos
 * Control and Scarlet Witch's Crest are offered for one card at a time, and whether to use them depends on what the
 * other cards turned up (issue #1098). The cards are the ones the engine recorded for the counting effect
 * (`countBoostIcons`'s `batch` on each count). A card still waiting shows the count it will get (its replacement after
 * Chaos Control, the Crest's change); one already counted is gone from the stack, so those are marked counted and their
 * total, the effect's own `<bind>.boostIcons`, is given once. Only cards whose identity was public are listed (a card
 * discarded faceup then shuffled straight back by a deck reset is; one still facedown on a deck, Astral Projection's,
 * is not), each with the icons of the card actually counted only when that card was public (a hidden card's public
 * replacement is listed under the hidden card's facedown name); the total is left out whenever a card is hidden. Null when nothing
 * is listed or the count is an activation's boost card (the villain walkthrough shows that one).
 */
export function boostCountCardsOf(state: GameState, event: TriggerEvent, deps: EngineDeps): string | null {
  if (event.kind !== "boostIconsCounting") return null;
  const count = effectCountOf(state, event);
  if (!count) return null;
  let anyCounted = false;
  let allShown = true;
  const shown: string[] = [];
  for (const id of count.cards) {
    const seen = count.seen.includes(id);
    if (!seen) allShown = false;
    const name = publicName(state, id, seen);
    const live = pendingCountOf(state, count, id);
    if (!live) {
      anyCounted = true;
      // Counted from a card never public (a replacement no one saw): the total would give its icons away.
      if (count.effects?.hiddenBoostCounts?.includes(id)) allShown = false;
      if (seen) shown.push(t("trigger.boostCount.counted", { name }));
      continue;
    }
    // The icons shown are those of the card actually counted: listed only when that card's identity is public.
    const from = live.countFrom ?? id;
    if (!(from === id ? seen : live.countFromSeen === true)) {
      allShown = false;
      continue;
    }
    const icons = Math.max(0, boostIconsFor(state, deps, from) + (live.countAdjust ?? 0));
    const label = from === id ? name : `${name} \u2192 ${publicName(state, from, true)}`;
    shown.push(tPlural("trigger.boostCount.card", icons, { name: label }));
  }
  if (shown.length === 0) return null;
  const list = new Intl.ListFormat(artLanguageNow(), { type: "conjunction" }).format(shown);
  const effects = count.effects;
  const source = effects?.selfInstanceId ?? null;
  const line = source ? t("trigger.boostCount.cards", { source: faceUpName(state, source), cards: list }) : list;
  const total = count.report && effects ? effects.vars[`${count.report.prefix}.boostIcons`] : undefined;
  // The total would give away the icons of a card the list leaves out, so it is only shown when none is.
  return anyCounted && allShown && total !== undefined
    ? `${line}. ${tPlural("trigger.boostCount.soFar", total)}`
    : line;
}

/**
 * "Use I Object! to prevent 1 of that threat (once per round)" from the ability's own printed paragraph: the quoted
 * name, the trigger keyword and the "When ... ," condition come off the front. A paragraph that does not take that
 * shape is shown whole after the name rather than guessed at.
 */
export function effectLineOf(name: string, paragraph: string): string {
  let text = paragraph.trim();
  // The ability's own name, quoted ("I Object!") or plain (Spider-Sense), before its trigger keyword.
  const named = text.match(
    /^["\u201c]?([^"\u201d\u2014\u2013]{1,40}?)["\u201d]?\s*[-\u2013\u2014]\s*(?=(?:Hero |Alter-Ego )?(?:Forced )?(?:Interrupt|Response)\b)/i,
  );
  let shown = name;
  if (named) {
    shown = named[1]!.trim();
    text = text.slice(named[0].length);
  }
  text = text.replace(/^(?:Hero |Alter-Ego )?(?:Forced )?(?:Interrupt|Response)\s*:\s*/i, "");
  const rest = text.replace(/^(?:When|After|If)\b[^,]*,\s*/i, "");
  const tidy = (s: string): string =>
    s
      .replace(/\.\s*\(Limit ([^)]*?)\.?\)\s*$/i, " ($1)")
      .replace(/\.$/, "")
      .trim();
  if (rest !== text && /^[a-z]/.test(rest)) return t("whyNow.useTo", { name: shown, what: tidy(rest) });
  return t("whyNow.use", { name: shown, what: tidy(text) });
}

/**
 * A response that takes a card away after a mission attempt discarded it from a deck (Digging Deep to hand): the card
 * no longer counts for the attempt (ruling April 30, 2026 - Ruling 4, answer 1), which the card text does not say. Any
 * other deck discard keeps counting a card taken away (Jackpot! shuffled back still counts for Luck Be a Lady;
 * docs/phase7-wave7.md §4.1 Q32 = A), so nothing is said there. The attempt's set is marked `takenAwayNotCounted`.
 */
export function deckDiscardWarningOf(state: GameState, event: TriggerEvent): string | null {
  if (event.kind !== "cardDiscardedFromDeck" || event.at !== "discard") return null;
  const source = event.sourceInstanceId;
  if (source === null || source === event.instanceId) return null;
  const dropped = (state.deckDiscardWindows ?? []).some((window) =>
    window.discards.some((d) => d.instanceId === event.instanceId && d.boundOn?.takenAwayNotCounted === true),
  );
  if (!dropped) return null;
  return t("whyNow.deckDiscard", { card: cardName(state, event.instanceId), source: cardName(state, source) });
}

/** The parts of a choice the window headline reads. */
export interface TriggerChoiceLike {
  readonly prompt: ChoicePrompt;
  readonly options: readonly ChoiceOption[];
  readonly frameId?: FrameId | null | undefined;
}

/**
 * The triggering conditions a `chooseTriggers` choice's options answer, each once, in the order they happened. A
 * sentence's held responses open one window for all of the sentence's conditions (RRG 1.8 "Triggering Condition",
 * p. 45; `resolve/sentence-hold.ts`), and the prompt's own `event` is only the last of them: a form change's Response
 * offered after Gamma Blast's attack answers the form change, not the attack. The window's frame says which condition
 * each offered ability answers (`TriggerCandidate.sharedEvent`); without the frame (a beat read back after the window
 * closed), the prompt's event stands.
 */
export function answeredEventsOf(state: GameState, choice: TriggerChoiceLike): readonly TriggerEvent[] {
  const { prompt } = choice;
  if (prompt.kind !== "chooseTriggers") return [];
  const frame = state.stack.find((f) => f.frameId === choice.frameId);
  if (!frame || frame.kind !== "window" || !frame.alsoEvents?.length) return [prompt.event];
  // `alsoEvents` resolved before `event`, in order.
  const answered = new Set<number>();
  const last = frame.alsoEvents.length;
  for (const option of choice.options) {
    const { ref } = option;
    if (ref.kind !== "ability") continue;
    for (const candidate of frame.pending) {
      if (candidate.instanceId !== ref.instanceId || candidate.abilityId !== ref.abilityId) continue;
      answered.add(candidate.sharedEvent ? candidate.sharedEvent.index : last);
    }
  }
  if (answered.size === 0) return [prompt.event];
  return [...answered].sort((a, b) => a - b).map((index) => frame.alsoEvents![index] ?? frame.event);
}

/**
 * The headline for a `chooseTriggers` choice: the condition its options answer, or each of them in turn when they
 * answer several ("You changed to Hulk form, then you attacked Rhino").
 */
export function triggerChoiceHeadlineOf(
  state: GameState,
  choice: TriggerChoiceLike,
  timing: "interrupt" | "response",
  viewer: PlayerId,
): string {
  const events = answeredEventsOf(state, choice);
  const lines = events.map((event) => triggerHeadlineOf(state, event, timing, viewer));
  return events
    .filter((_, index) => lines.indexOf(lines[index]!) === index)
    .map((event, index) => triggerHeadlineOf(state, event, timing, viewer, index > 0))
    .reduce((first, next) => t("triggerHeadline.then", { first, next }));
}

/**
 * True while a sentence's combined response window offers its early round (`Frame<"window">.earlyOptional`): optional
 * responses to the conditions no forced response answers, ahead of the forced ones (RRG 1.8 p. 5, p. 20, p. 45). One
 * declined there is offered again once the forced responses have resolved, so declining is "Not now", not "Decline".
 */
export function offeredAgainLater(state: GameState, choice: TriggerChoiceLike): boolean {
  if (choice.prompt.kind !== "chooseTriggers") return false;
  const frame = state.stack.find((f) => f.frameId === choice.frameId);
  return frame?.kind === "window" && frame.earlyOptional === "offering";
}

/** The decline button's label for a choice: "Not now" for the early round of a combined window, else "Decline". */
export function declineLabelOf(state: GameState | null, choice: TriggerChoiceLike): string {
  return t(state && offeredAgainLater(state, choice) ? "choice.notNow" : "choice.decline");
}

/**
 * The card a trigger window is about, when that card is not the offered ability's own and has nowhere else on screen to
 * be read: a boost card being turned faceup (Killer Instinct 63001a, Wraith 22012, Preemptive Strike). Outside the
 * villain phase that card sits on no table zone, so a sheet whose card panel showed the ability's source (Elektra) left
 * the player choosing blind (issue #1511). Null for any other window, and for a card the viewer cannot see.
 */
export function triggerSubjectPanelOf(
  state: GameState,
  choice: PendingChoice,
  viewer: PlayerId,
  deps: EngineDeps,
): ChoiceSourcePanel | null {
  if (choice.prompt.kind !== "chooseTriggers") return null;
  const event = answeredEventsOf(state, choice).find((answered) => answered.kind === "boostCardTurnedFaceup");
  if (event?.kind !== "boostCardTurnedFaceup") return null;
  const boost = event.boostInstanceId;
  if (!faceVisible(state, boost)) return null;
  const line = tPlural(
    choice.prompt.timing === "interrupt" ? "choice.boostPanel.turningUp" : "choice.boostPanel.turnedUp",
    event.boostIcons,
  );
  return { ...sourceCardPanelFor(state, boost, viewer, deps, line), caption: t("choice.boostPanel.caption") };
}

/**
 * The context for a `chooseTriggers` prompt, or null for any other prompt. `effects` has one line per distinct
 * offered ability.
 */
export function triggerWindowContextOf(
  state: GameState,
  choice: PendingChoice,
  viewer: PlayerId,
  deps: EngineDeps,
): TriggerWindowContext | null {
  const { prompt } = choice;
  if (prompt.kind !== "chooseTriggers") return null;
  const effects: string[] = [];
  for (const option of choice.options) {
    const { ref } = option;
    if (ref.kind !== "ability") continue;
    const panel = sourceCardPanelFor(state, ref.instanceId, viewer, deps, null, ref.abilityId);
    const trigger = deps.abilities[ref.abilityId]?.trigger;
    const ordered = abilityFirst(panel.rulesText, trigger ? triggerLabel(trigger) : "");
    const line = effectLineOf(faceUpName(state, ref.instanceId), ordered.split(/\n+/)[0] ?? ordered);
    if (!effects.includes(line)) effects.push(line);
  }
  const answered = answeredEventsOf(state, choice);
  return {
    headline: triggerChoiceHeadlineOf(state, choice, prompt.timing, viewer),
    // Damage taken as a cost is no doing of the card being revealed around it. Its own warning says what it is, or
    // where no option could lessen it, and in a response, this line does (#1655).
    whyNow: costDamagePaysFor(state, choice)
      ? costDamageWarningOf(state, choice, deps)
        ? null
        : t("choice.costDamage.taken")
      : (boostCountCardsOf(state, answered[0] ?? prompt.event, deps) ??
        triggerWhyNowOf(state, answered[0] ?? prompt.event)),
    effects,
    warning:
      prompt.timing === "response"
        ? (answered.map((event) => deckDiscardWarningOf(state, event)).find((line) => line !== null) ?? null)
        : null,
    later: offeredAgainLater(state, choice) ? t("whyNow.offeredAgain") : null,
  };
}
