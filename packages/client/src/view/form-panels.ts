/**
 * What the yellow box shows of each form a hero may change to ("Which form?"): its name, its numbers, and the face its
 * picture comes from. The forms are faces of the identity card (Ant-Man, Angel), whether the player presses the change
 * or a card makes it, or cards of their own (Spectrum's energy forms). Read from the cards, so a community pack's hero
 * has them too.
 */
import type { StatStar } from "@mc/content";
import {
  cardOf,
  getInstance,
  heroFacesOf,
  printedFormTypes,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PendingChoice,
  type PlayerId,
} from "@mc/engine";
import { artFor, printedFaceCodeOf, type CardFace } from "../art/art-source.js";
import { BASE_CARD_LANGUAGE, type CardLanguage } from "../art/card-language.js";
import { traitWord } from "./ability-refusal.js";
import { localizedFaceOf } from "./card-text.js";
import type { FormSource } from "./change-form-choice.js";
import { ownTraitOf } from "./hero-names.js";

/** How big the form is drawn beside the others: a printed TINY one smaller, a GIANT one larger. */
export type FormSize = "tiny" | "plain" | "giant";

export interface FormStat {
  readonly stat: "thw" | "atk" | "def" | "rec";
  readonly value: number;
  /** The printed star beside it. */
  readonly star: boolean;
  /** The form adds it to the hero's own ("+2 ATK"), rather than being all of it. */
  readonly added?: true;
}

export interface FormPanel {
  /** The form among those offered: `alterEgo`, a hero face's index, or the option a card of its own is. */
  readonly id: string;
  readonly cardId: string;
  readonly face: CardFace;
  readonly name: string;
  readonly size: FormSize;
  readonly stats: readonly FormStat[];
  /** Null for a form that says nothing of the hand. */
  readonly handSize: number | null;
  /** No other face of the card has its picture. A pack may have one for all of a hero's hero forms. */
  readonly ownPicture: boolean;
}

/** A form of the player's own identity to change to, as the engine's `changeForm` names it. */
export type FormGoal = "alterEgo" | { readonly heroForm: number };

const sizeOf = (traits: readonly string[]): FormSize =>
  traits.includes("GIANT") ? "giant" : traits.includes("TINY") ? "tiny" : "plain";

/** Small to large, so the largest stands last; the way back to alter-ego comes before a hero form of its own size. */
const orderOf = ({ size, face }: FormPanel): number =>
  size === "tiny" ? 0 : size === "giant" ? 3 : face.kind === "alterEgo" ? 1 : 2;

const ALTER_EGO = "alterEgo";
const idOf = (goal: FormGoal): string => (goal === ALTER_EGO ? ALTER_EGO : String(goal.heroForm));

/** Those forms of the player's identity, smallest first, or null when one is not a face of its card. */
function identityForms(
  state: GameState,
  playerId: PlayerId,
  goals: readonly FormGoal[],
  lang: CardLanguage,
): readonly FormPanel[] | null {
  const player = state.players.find((seat) => seat.playerId === playerId);
  const card = player ? cardOf(state, player.identity.instanceId) : undefined;
  if (card?.type !== "hero_identity") return null;
  // The identity printing the seat plays, as `faceOf` has it (#1186): its two first faces have their own pictures.
  const printing = player?.identityPrinting ? { printing: player.identityPrinting as string } : {};
  const faces = heroFacesOf(card);
  const alterEgo: CardFace = { kind: "alterEgo", ...printing };
  const faceAt = (index: number): CardFace =>
    index === 0 ? { kind: "hero", ...printing } : { kind: "heroForm", index };
  const everyFace: readonly CardFace[] = [alterEgo, ...faces.map((_, index) => faceAt(index))];
  const ownPicture = (face: CardFace): boolean => {
    const picture = artFor(card, face)?.key;
    return !picture || everyFace.filter((each) => artFor(card, each)?.key === picture).length === 1;
  };
  const stars = (printed: { readonly statStars?: readonly StatStar[] }, stat: FormStat["stat"]): boolean =>
    printed.statStars?.includes(stat) ?? false;
  const nameOf = (face: CardFace, name: string): string => {
    const code = printedFaceCodeOf(card, face);
    return (code && localizedFaceOf(code, lang)?.n) || name;
  };
  const panels: FormPanel[] = [];
  for (const goal of goals) {
    if (goal === ALTER_EGO) {
      const printed = card.alterEgo;
      panels.push({
        id: ALTER_EGO,
        cardId: card.id,
        face: alterEgo,
        name: nameOf(alterEgo, printed.faceName),
        size: sizeOf(printed.traits),
        stats: [{ stat: "rec", value: printed.rec, star: stars(printed, "rec") }],
        handSize: printed.handSize,
        ownPicture: ownPicture(alterEgo),
      });
      continue;
    }
    const printed = faces[goal.heroForm];
    if (!printed) return null;
    const face = faceAt(goal.heroForm);
    // Ant-Man's Tiny and Giant faces print one name: the trait only one of them has tells them apart.
    const sharing = faces.filter((other) => other !== printed && other.faceName === printed.faceName);
    const own = sharing.length > 0 ? ownTraitOf(printed, sharing) : undefined;
    panels.push({
      id: idOf(goal),
      cardId: card.id,
      face,
      name: own ? traitWord(own, lang) : nameOf(face, printed.faceName),
      size: sizeOf(printed.traits),
      stats: (["thw", "atk", "def"] as const).map((stat) => ({
        stat,
        value: printed[stat],
        star: stars(printed, stat),
      })),
      handSize: printed.handSize,
      ownPicture: ownPicture(face),
    });
  }
  return panels.sort((a, b) => orderOf(a) - orderOf(b));
}

/** A form the player may press the change to. */
export type SourcedForm = FormPanel & { readonly source: FormSource };

/** The changes of form the player may press, smallest first, or null when one is not a face of their identity card. */
export function formPanels(
  state: GameState,
  sources: readonly FormSource[],
  lang: CardLanguage = BASE_CARD_LANGUAGE,
): readonly SourcedForm[] | null {
  const first = sources[0];
  if (!first) return null;
  const goals = sources.flatMap(({ entry: { action } }) =>
    action.kind === "changeForm" && action.to !== undefined ? [action.to] : [],
  );
  if (goals.length < sources.length) return null;
  const panels = identityForms(state, first.entry.example.playerId, goals, lang);
  return (
    panels && panels.map((panel) => ({ ...panel, source: sources[goals.findIndex((to) => idOf(to) === panel.id)]! }))
  );
}

/** The cards a question offers, where each is a form of the asked player's that lies facedown until they change to it. */
function formCardsAsked(state: GameState, { prompt, options, playerId }: PendingChoice): readonly InstanceId[] | null {
  if (prompt.kind !== "chooseTarget") return null;
  const types = new Set<string>();
  const ids = options.flatMap(({ ref }) => {
    const instance = ref.kind === "card" ? getInstance(state, ref.instanceId) : undefined;
    if (!instance?.facedownAs || instance.controllerId !== playerId) return [];
    const printed = printedFormTypes(state, instance.instanceId);
    printed.forEach((type) => types.add(type));
    return printed.length > 0 ? [instance.instanceId] : [];
  });
  return ids.length === options.length && types.size === 1 ? ids : null;
}

/** Whether a decision of the engine's is which form to change to, of two or more. */
export function asksWhichForm(state: GameState, choice: PendingChoice): boolean {
  const { prompt, options, minSelections, maxSelections } = choice;
  if (options.length < 2 || minSelections !== 1 || maxSelections !== 1) return false;
  return (prompt.kind === "chooseOption" && prompt.identityForm === true) || formCardsAsked(state, choice) !== null;
}

/** The numbers a form card adds to its hero while it is up. */
function addedStats(state: GameState, id: InstanceId, deps: EngineDeps): readonly FormStat[] {
  const card = cardOf(state, id);
  const abilities = card && "abilities" in card ? card.abilities : [];
  return abilities.flatMap((ability): FormStat[] => {
    const trigger = deps.abilities[ability.id]?.trigger;
    if (trigger?.kind !== "constant") return [];
    return (trigger.modifiers ?? []).flatMap(({ stat, amount, setBase }): FormStat[] =>
      (stat === "thw" || stat === "atk" || stat === "def" || stat === "rec") && typeof amount === "number" && !setBase
        ? [{ stat, value: amount, star: false, added: true }]
        : [],
    );
  });
}

/** The forms a decision offers (`asksWhichForm`), each with its option's id; null when they cannot be shown. */
export function askedForms(
  state: GameState,
  choice: PendingChoice,
  deps: EngineDeps,
  lang: CardLanguage = BASE_CARD_LANGUAGE,
): readonly FormPanel[] | null {
  if (!asksWhichForm(state, choice)) return null;
  const cards = formCardsAsked(state, choice);
  if (!cards) {
    const goals = choice.options.map(({ optionId }): FormGoal =>
      optionId === ALTER_EGO ? ALTER_EGO : { heroForm: Number(optionId) },
    );
    return identityForms(state, choice.playerId, goals, lang);
  }
  const face: CardFace = { kind: "front" };
  return cards.map((id, index): FormPanel => {
    const card = cardOf(state, id)!;
    const code = printedFaceCodeOf(card, face);
    return {
      id: choice.options[index]!.optionId,
      cardId: card.id,
      face,
      name: (code && localizedFaceOf(code, lang)?.n) || card.name,
      size: "plain",
      stats: addedStats(state, id, deps),
      handSize: null,
      ownPicture: true,
    };
  });
}
