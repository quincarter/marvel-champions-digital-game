/**
 * The card a pending choice is actually about, ready to *show* — not just name.
 *
 * Reported problem: "when a popup enters and we have to decide to choose a card for an action to resolve — i.e. a
 * hero response is to discard a card, or a villain attacks and i can pay for a card to interrupt, i can't see the
 * card that i am acting on or paying for alongside or inside of the popup." `view/choice-source.ts` already finds
 * *which* card (and, where it can be pinned down, which ability) a choice traces back to, for the choice sheet's
 * header line — but the header only ever draws a name and a 32px thumbnail. This module turns that same source into
 * everything a real card panel needs: its art, its name, its type line, its full current rules text, and — when the
 * prompt says so — the specific ability and cost in play ("Paying 2 for Backflip").
 *
 * Deliberately thin: every field here is `inspectModel`'s own (the same content/state that already renders the
 * Inspect overlay's card face), so a source panel and Inspect can never disagree about what a card says. This module
 * adds nothing but the choice-specific `abilityLine`.
 */

import type { AbilityId } from "@mc/content";
import {
  activeAbilityRefs,
  getInstance,
  type AbilityTriggerSpec,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PendingChoice,
  type PlayerId,
} from "@mc/engine";
import type { ArtSource, CardFace } from "../art/art-source.js";
import { keywordAbilityLabel } from "./ability-label.js";
import { abilityFaceOf, faceOf } from "./board-model.js";
import { choiceSourceOf, sourceNameOf, type ChoiceSource } from "./choice-source.js";
import { inspectModel, triggerLabel } from "./inspect-model.js";
import { cardName } from "./names.js";

/** Everything a source-card panel draws — a card, ready to render, not just named. */
export interface ChoiceSourcePanel {
  readonly instanceId: InstanceId;
  readonly art: ArtSource | null;
  readonly name: string;
  /** "Event · Attack · Justice" — `inspectModel`'s own, unchanged. */
  readonly typeLine: string;
  readonly rulesText: string;
  /**
   * "Paying 2 for Backflip", "Response — Discard" — the specific ability and cost this choice is about, when the
   * prompt or the traced-back ability says so. Null when there's nothing beyond the card's own printed text to add
   * (most `chooseTarget`/`chooseCards` prompts sourced from a card with no single active ability, an `enemyAttack`/
   * `enemyScheme` activation, or a played/revealed card with no triggered ability).
   */
  readonly abilityLine: string | null;
  /** The rail's caption over the name, when the card is not the choice's source ("BOOST CARD"); absent, "SOURCE CARD". */
  readonly caption?: string;
  /** The text is a side of the card that is not the one in play: a main scheme's A side, asking while its B side is up. */
  readonly otherSide?: { readonly cardId: string; readonly face: CardFace };
}

/**
 * A source-card panel for a specific, already-known instance — the shape `choiceSourcePanelOf` returns, built
 * directly rather than traced back through `choiceSourceOf`. The villain-phase inline interrupt uses this for the
 * enemy actually activating (`ActivationBeat.enemyInstanceId`, which it already tracks beat by beat), because that
 * is a more precise answer to "what is this window about" than a `window` `StackFrame`'s own candidate — which
 * names one of the player's *own* interruptible cards, not the thing being interrupted (see `choice-source.ts`'s
 * own "KNOWN GAP" for why the frame can't yet say more).
 */
export function sourceCardPanelFor(
  state: GameState,
  instanceId: InstanceId,
  perspectiveId: PlayerId,
  deps: EngineDeps,
  abilityLine: string | null = null,
  abilityId: AbilityId | null = null,
): ChoiceSourcePanel {
  // An identity's ability belongs to one printed side, and the panel about that ability shows that side.
  const model = inspectModel(state, instanceId, null, perspectiveId, deps, {
    face: abilityFaceOf(state, instanceId, abilityId),
  });
  const trigger = abilityId ? deps.abilities[abilityId]?.trigger : undefined;
  return {
    instanceId,
    art: model.art,
    name: model.name,
    typeLine: model.typeLine,
    rulesText: trigger ? abilityFirst(model.rulesText, triggerLabel(trigger)) : model.rulesText,
    abilityLine,
  };
}

/**
 * The ability headers of the Spanish card text (`content/card-text-es.ts`), by the English one (`triggerLabel`, without its
 * form). Compared with the whole header, so "Respuesta obligada" is not taken for "Respuesta".
 */
const SPANISH_HEADERS: Readonly<Record<string, string>> = {
  action: "acción",
  "forced action": "acción obligada",
  resource: "recurso",
  interrupt: "interrupción",
  "forced interrupt": "interrupción obligada",
  response: "respuesta",
  "forced response": "respuesta obligada",
  "when revealed": "cuando se muestre esta carta",
  "when defeated": "cuando se derrote esta carta",
  "when completed": "cuando se complete esta etapa",
  boost: "aumento",
  setup: "preparación",
  special: "especial",
  preparation: "planificación",
};

/** A paragraph from its ability header on, in lower case: "Response: ..." or a named one, "Steel Skin - Response: ...". */
function headerOf(paragraph: string): string {
  const head = paragraph.replace(/^[^\p{L}]+/u, "").toLowerCase();
  const named = head.match(/^[^:]{1,40}?\s[-\u2013\u2014]\s+[^\p{L}]*/u);
  return named ? head.slice(named[0].length) : head;
}

/** The form printed in a paragraph's ability header, in either language. */
function printedFormOf(paragraph: string): "hero" | "alterEgo" | null {
  const header = headerOf(paragraph).split(":")[0]!;
  if (/^hero | de héroe\b/.test(header)) return "hero";
  return /^alter-ego | de alter ego\b/.test(header) ? "alterEgo" : null;
}

/** Whether `paragraph` is headed by the ability `triggerName` names, in the English or the Spanish card text. */
function isHeadedBy(paragraph: string, triggerName: string): boolean {
  const keyword = triggerName.replace(/^(Hero|Alter-Ego) /, "").toLowerCase();
  const header = headerOf(paragraph);
  // "Hero Interrupt: ...": the form is printed on the paragraph as well as on the trigger (Field Agent, issue #571).
  const english = header.replace(/^(hero|alter-ego) /, "");
  if (english.startsWith(keyword) && /^[:\s(]|^$/.test(english.slice(keyword.length))) return true;
  // "Interrupción de Héroe (defensa): ...".
  const spanish = /^([^:(]*?)(?: de (?:héroe|alter ego))?\s*(?:\([^)]*\)\s*)*:/.exec(header)?.[1];
  return spanish !== undefined && spanish === SPANISH_HEADERS[keyword];
}

/** Which paragraph of the card's text is the ability's; null when none or more than one is headed like it (never a guess). */
function abilityParagraphIndex(paragraphs: readonly string[], triggerName: string): number | null {
  const matches = paragraphs.flatMap((paragraph, index) => (isHeadedBy(paragraph, triggerName) ? [index] : []));
  return matches.length === 1 ? matches[0]! : null;
}

/**
 * The card's rules text with the ability being offered first. A card prints several abilities (Jean Grey's Setup, then
 * her Response), and a sheet that has room for a line or two used to show the Setup and clip the Response that was the
 * whole question. The paragraph that starts with the trigger's own keyword ("Response:", "Forced Interrupt:", or the Spanish
 * text's "Respuesta:") moves to the top; if that does not pick out exactly one paragraph the text is left as printed.
 */
export function abilityFirst(rulesText: string, triggerName: string): string {
  const paragraphs = rulesText.split(/\n+/);
  const only = abilityParagraphIndex(paragraphs, triggerName);
  if (only === null || only === 0) return rulesText;
  return [paragraphs[only]!, ...paragraphs.filter((_, index) => index !== only)].join("\n");
}

/**
 * The one paragraph of the card's text that is this ability, for a line with no room for the rest; null when the text does
 * not single it out. A text of one paragraph is the ability's whatever its header.
 */
export function abilityParagraphOf(rulesText: string, trigger: AbilityTriggerSpec | undefined): string | null {
  const paragraphs = rulesText.split(/\n+/).filter((paragraph) => paragraph.trim() !== "");
  if (paragraphs.length === 1) return paragraphs[0]!;
  const only = trigger ? abilityParagraphIndex(paragraphs, triggerLabel(trigger)) : null;
  return only === null ? null : paragraphs[only]!;
}

/**
 * `abilityParagraphOf` for one of several abilities the card may print under the same header: the form on the header tells
 * them apart (Munitions Bunker's Hero Action from its Alter-Ego Action), then their place among the card's abilities with
 * that very header (Beat Cop's two Actions). `triggers` is every ability of the card, as printed.
 */
export function abilityParagraphAmong(
  rulesText: string,
  trigger: AbilityTriggerSpec,
  triggers: readonly AbilityTriggerSpec[],
): string | null {
  const only = abilityParagraphOf(rulesText, trigger);
  if (only !== null) return only;
  const form = "form" in trigger && trigger.form ? trigger.form : null;
  const name = triggerLabel(trigger);
  const headed = rulesText
    .split(/\n+/)
    .filter((paragraph) => isHeadedBy(paragraph, name) && printedFormOf(paragraph) === form);
  const alike = triggers.filter((each) => triggerLabel(each) === name);
  return headed.length === alike.length ? (headed[alike.indexOf(trigger)] ?? null) : null;
}

/**
 * The pending choice's own source card, panel-ready. Null exactly when `choiceSourceOf` is — a phase-owned choice
 * with no single source (a mulligan, discard to hand size).
 */
export function choiceSourcePanelOf(
  state: GameState,
  choice: PendingChoice,
  perspectiveId: PlayerId,
  deps: EngineDeps,
): ChoiceSourcePanel | null {
  const source = choiceSourceOf(state, choice);
  if (!source) return null;
  const panel = sourceCardPanelFor(
    state,
    source.instanceId,
    perspectiveId,
    deps,
    abilityLineFor(state, choice, source, deps),
    source.abilityId,
  );
  const live = faceOf(state, source.instanceId);
  const quoted = abilityFaceOf(state, source.instanceId, source.abilityId);
  const otherSide =
    live.kind === "mainSchemeStage" &&
    quoted?.kind === "mainSchemeStage" &&
    live.stageIndex === quoted.stageIndex &&
    live.side !== quoted.side;
  return {
    ...panel,
    name: sourceNameOf(state, source, panel.name),
    ...(otherSide
      ? { otherSide: { cardId: getInstance(state, source.instanceId)!.cardId as string, face: quoted } }
      : {}),
  };
}

/**
 * "Paying 2 for Backflip" when the prompt itself is the payment (`payForCard`/`payForAbility` already carry their
 * own `cost` — full fidelity, straight off the engine, same as `choice-source.ts`'s own header text). Otherwise,
 * when the traced-back card's one active ability is known, its structural trigger header ("Response", "Forced
 * Interrupt", …), plus the card's own printed sub-ability label when it has one ("Response — Discard"). Null
 * otherwise — never an invented description of what the ability *does*.
 */
function abilityLineFor(
  state: GameState,
  choice: PendingChoice,
  source: ChoiceSource,
  deps: EngineDeps,
): string | null {
  const { prompt } = choice;
  if ((prompt.kind === "payForCard" || prompt.kind === "payForAbility") && prompt.instanceId === source.instanceId) {
    return `Paying ${prompt.cost} for ${abilityDisplayName(state, source.instanceId, prompt.abilityId, deps)}`;
  }
  if (!source.abilityId) return null;
  const keyword = keywordAbilityLabel(source.abilityId);
  if (keyword) return keyword;
  const trigger = deps.abilities[source.abilityId]?.trigger;
  if (!trigger) return null;
  const printed = activeAbilityRefs(state, source.instanceId).find((ref) => ref.id === source.abilityId)?.label;
  return printed ? `${triggerLabel(trigger)} — ${printed}` : triggerLabel(trigger);
}

/** The name to put after "Paying N for …": the card's own printed sub-ability label, else its structural trigger header, else just the card's name. */
function abilityDisplayName(state: GameState, instanceId: InstanceId, abilityId: AbilityId, deps: EngineDeps): string {
  const printed = activeAbilityRefs(state, instanceId).find((ref) => ref.id === abilityId)?.label;
  if (printed) return printed;
  const keyword = keywordAbilityLabel(abilityId);
  if (keyword) return keyword;
  const trigger = deps.abilities[abilityId]?.trigger;
  return trigger ? triggerLabel(trigger) : cardName(state, instanceId);
}
