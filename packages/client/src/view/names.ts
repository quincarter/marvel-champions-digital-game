/**
 * Human names for the things the engine refers to by id.
 *
 * Every name comes from `@mc/content` through the state's card pool — the
 * design canvases' card text is placeholder, so nothing here invents a label
 * (PLAN.md Phase 4, "the client must render every name, stat and rules text
 * from `@mc/content`").
 */

import type { HeroIdentityCard } from "@mc/content";
import {
  activeAbilityRefs,
  cardOf,
  cardsInPlay,
  currentName,
  displayNameOf,
  getInstance,
  getPlayer,
  identityFace,
  type Form,
  type GameState,
  type InstanceId,
  type PlayerId,
  type TableContext,
  type ViewerContext,
} from "@mc/engine";
import { cardDisplayName, heroFaceDisplayName, qualifiedHeroName } from "./hero-names.js";
import { facedownRoleName } from "./facedown-history.js";
import { faceVisible } from "./visibility.js";
import { languageNow, t } from "../i18n/translate.js";
import { cardNameResolverOf, localizedOptionLabel } from "./option-label-text.js";
import { localizedAbilityName } from "./printed-ability-name.js";

/**
 * A card's name. A card whose face this table can't see is named for what it is
 * treated as ("Drone"), because that is all the players can see; one that is
 * nothing in particular reads as "a facedown card". What counts as unseeable is
 * `faceVisible`'s call, so the log and the Inspect sheet agree — a card in your
 * own hand is not a mystery to you just because the engine doesn't call it
 * faceup.
 */
export function cardName(state: GameState, id: InstanceId, view?: ViewerContext | TableContext): string {
  const instance = getInstance(state, id);
  if (!instance) return "something";
  if (!faceVisible(state, id, view)) {
    if (instance.facedownAs) return facedownRoleName(instance.facedownAs);
    return "a facedown card";
  }
  // A flipped card reads as the side now up: the Trance of Greed that was the Hypnotic Gaze (its name is public once it flips).
  // A main scheme reads as the stage it is at, not the card's stage-1 name: `currentName` covers the central scheme,
  // extra main schemes and every game area's own.
  const schemeStage = cardOf(state, id)?.type === "main_scheme" ? currentName(state, id) : undefined;
  return (
    identityNameOf(state, id) ??
    schemeStage ??
    (instance.flipped ? currentName(state, id) : undefined) ??
    sameNameQualified(state, id) ??
    cardOf(state, id)?.name ??
    "a card"
  );
}

/** The name a card in play goes by before any qualifier: an identity's face now up, else the printed title. */
function plainNameInPlay(state: GameState, id: InstanceId): string | undefined {
  const player = state.players.find((seat) => seat.identity.instanceId === id);
  if (player && cardOf(state, id)?.type === "hero_identity") return identityFace(state, player).face.faceName;
  return cardOf(state, id)?.name;
}

/**
 * A card with a subtitle, named with it while another card in play shares its title (issue #1135): Otto Octavius's
 * ally "Spider-Man" beside the Spider-Man hero reads "Spider-Man (Otto Octavius)", so a defender or target picker and
 * the log line after it say which one. Null when the card has no subtitle, is an identity (`identityNameOf` names
 * those), or nothing else in play shares its title.
 */
export function sameNameQualified(state: GameState, id: InstanceId): string | null {
  const card = cardOf(state, id);
  if (!card?.subtitle || card.type === "hero_identity") return null;
  const clash = cardsInPlay(state).some((other) => other !== id && plainNameInPlay(state, other) === card.name);
  return clash ? `${card.name} (${card.subtitle})` : null;
}

/**
 * THE helper for "which face of this identity is showing", by name: the name printed on the face of a hero
 * identity instance that is up right now, straight from the engine's own `identityFace` (so the alter-ego side,
 * the hero side and every additional hero form — Spectrum's energy/density/mass, Ant-Man's Giant — are the live
 * one, never a client guess). Null when `id` is not a seated player's identity card. The hero side is qualified
 * ("Spider-Man (Peter Parker)") the way every other hero name is. Art goes through `board-model`'s `faceOf`, which
 * reads the same `form`/`heroFormIndex`. `cardName` answers with this for an identity, so a log line, a prompt or a
 * thumbnail prints the qualified face (the engine's own option labels name the face showing, unqualified).
 */
export function identityNameOf(state: GameState, id: InstanceId): string | null {
  const player = state.players.find((seat) => seat.identity.instanceId === id);
  const card = player ? cardOf(state, id) : undefined;
  if (!player || card?.type !== "hero_identity") return null;
  const { form, face } = identityFace(state, player);
  return form === "hero" ? qualifiedHeroName(card, face.faceName) : face.faceName;
}

/** A pending choice's option, as the label readers see it. */
type OptionLike = {
  readonly label: string;
  readonly ref: { readonly kind: string; readonly instanceId?: InstanceId; readonly abilityId?: string };
};

/**
 * What to print for a pending choice's option, in the app language (issue #1560): `englishOptionLabelOf`, with an
 * engine or card-script label put in Spanish (`option-label-text.ts`) and a printed ability named as the Spanish card
 * prints it (`printed-ability-name.ts`). A card or ability option labelled with a card's name keeps it (a card is named
 * by `cardName`'s rules); one the engine words around the card ("Resolve Rhino's boost cards first", "Thwart", "Rhino:
 * Surge") is translated like any other label, its card names in Spanish where they have one (#1574 review).
 */
export function optionLabelOf(state: GameState | null | undefined, option: OptionLike): string {
  const english = englishOptionLabelOf(state, option);
  const lang = languageNow();
  if (lang === "en") return english;
  const { ref } = option;
  if (state && ref.instanceId && (ref.kind === "card" || ref.kind === "ability")) {
    if (ref.kind === "ability" && ref.abilityId) {
      const printed = activeAbilityRefs(state, ref.instanceId).find((r) => r.id === ref.abilityId)?.label;
      if (printed !== undefined && printed === english) {
        return localizedAbilityName(cardOf(state, ref.instanceId), ref.abilityId, printed, lang) ?? english;
      }
    }
    // A name: the identity's or a qualified one the client worded, or the card's own (its face up now included).
    if (english !== option.label || option.label === cardOf(state, ref.instanceId)?.name) return english;
    if (option.label === displayNameOf(state, ref.instanceId)) return english;
  }
  return localizedOptionLabel(english, lang, cardNameResolverOf(state, lang));
}

/**
 * What to print for a pending choice's option, in the engine's English. The engine labels every card option with
 * `displayNameOf` (`resolve/window.ts`'s `candidateOption`, the target and card pickers): the face or stage up now
 * ("Assault on NORAD", "Improved Thwart Upgrade", "Jennifer Walters"; issue #1135), but without the qualifiers the
 * client adds. A card or ability
 * option names the card the way `cardName` does (an identity's qualified face, a shared title's subtitle); a seat is
 * named by `playerOptionLabel`'s own callers; everything else keeps the engine's own label ("Remove 1 threat counter",
 * a branch). For a caller that reads the English itself (`aosOptionLabelOf`).
 */
export function englishOptionLabelOf(state: GameState | null | undefined, option: OptionLike): string {
  if (!state || (option.ref.kind !== "card" && option.ref.kind !== "ability") || !option.ref.instanceId) {
    return option.label;
  }
  const id = option.ref.instanceId;
  return (
    identityNameOf(state, id) ??
    (option.label === cardOf(state, id)?.name ? sameNameQualified(state, id) : null) ??
    option.label
  );
}

/**
 * A hero's short name for a headline or a tag: "Spider-Man", not "Spider-Man (Peter Parker)". The qualifier only exists
 * to tell two heroes who share a printed name apart, so it stays when another seat in this game is that hero too.
 */
function shortHeroName(state: GameState, playerId: PlayerId): string | null {
  const player = getPlayer(state, playerId);
  const card = player ? cardOf(state, player.identity.instanceId) : undefined;
  if (!player || card?.type !== "hero_identity") return null;
  const short = card.hero.faceName;
  const clash = state.players.some((other) => {
    if (other.playerId === playerId) return false;
    const otherCard = cardOf(state, other.identity.instanceId);
    return otherCard?.type === "hero_identity" && otherCard.hero.faceName === short;
  });
  return clash ? qualifiedHeroName(card, short) : short;
}

/** `identityNameOf`, with the hero side in its short form ("Spider-Man") unless another seat shares the name. */
export function shortIdentityNameOf(state: GameState, id: InstanceId): string | null {
  const full = identityNameOf(state, id);
  const player = state.players.find((seat) => seat.identity.instanceId === id);
  if (!full || !player) return full;
  return identityFace(state, player).form === "hero" ? (shortHeroName(state, player.playerId) ?? full) : full;
}

/** `faceUpName` with an identity's hero side in its short form. */
export function shortFaceUpName(state: GameState, id: InstanceId): string {
  return shortIdentityNameOf(state, id) ?? faceUpName(state, id);
}

/** What the viewer's own seat is called: "You". */
export const youWord = (): string => t("names.you");

/** `playerName` in its short form ("Spider-Man"), whichever side of the identity is up. */
export function shortPlayerName(state: GameState, id: PlayerId): string {
  return shortHeroName(state, id) ?? playerName(state, id);
}

/** `seatName` with the hero's short name ("You" for the viewer): for a headline or a tag, where the width is tight. */
export function shortSeatName(state: GameState, id: PlayerId, perspectiveId: PlayerId | null): string {
  return id === perspectiveId ? youWord() : shortPlayerName(state, id);
}

/** The name printed on one face of a hero identity: the (qualified) hero name, or the alter-ego's. */
export function identityFaceName(card: HeroIdentityCard, form: Form): string {
  return form === "hero" ? heroFaceDisplayName(card) : card.alterEgo.faceName;
}

/**
 * The name printed on the face that is currently up.
 *
 * For every card but a hero identity this is just the card's name. For an identity it is the live side — "Steve
 * Rogers", not "Captain America" — which matters wherever the client attributes something to that card's text:
 * Living Legend is printed on the alter-ego side, so a player told "Captain America made this cheaper" would go
 * looking at the wrong face for the wrong reason. The engine's `currentName` answers with the card's name and
 * has no way to say this.
 */
export function faceUpName(state: GameState, id: InstanceId): string {
  const identityName = identityNameOf(state, id);
  if (identityName) return identityName;
  // `currentName` covers the other double-sided cards — a villain's active side, a flipped encounter card.
  return (faceVisible(state, id) ? currentName(state, id) : undefined) ?? cardName(state, id);
}

/** A seat's name: the identity's card name ("Captain Marvel", "Spider-Man (Miles Morales)"), not "player 2". */
export function playerName(state: GameState, id: PlayerId): string {
  const player = getPlayer(state, id);
  if (!player) return id;
  const card = cardOf(state, player.identity.instanceId);
  return card ? cardDisplayName(card) : id;
}

/**
 * A seat named for the form its identity is in ("Greer Nelson" in alter-ego form, "Tigra" in hero form): the name
 * the board's character panel and a choice sheet's seat header print, so a sheet that names the seat twice (its
 * header and its privacy cover) says one name.
 */
export function seatFormName(state: GameState, id: PlayerId): string {
  const player = getPlayer(state, id);
  return player ? (identityNameOf(state, player.identity.instanceId) ?? playerName(state, id)) : id;
}

/**
 * A seat named by both faces of its identity — "Spider-Man / Peter Parker" —
 * for a decision that picks a seat. The identity card's own name alone reads
 * the same whichever face is up, and "p2" means nothing at the table.
 */
export function seatIdentityName(state: GameState, id: PlayerId): string {
  const player = getPlayer(state, id);
  if (!player) return id;
  const card = cardOf(state, player.identity.instanceId);
  if (!card || card.type !== "hero_identity") return playerName(state, id);
  return `${card.hero.faceName} / ${card.alterEgo.faceName}`;
}

/**
 * A seat's name from the reader's side of the table: their own seat is "you",
 * everyone else is named. The design canvas's log reads "You played Stun",
 * so the perspective seat has to be addressed in the second person.
 */
export function seatName(state: GameState, id: PlayerId, perspectiveId: PlayerId | null): string {
  return id === perspectiveId ? youWord() : playerName(state, id);
}

const NUMBER_WORDS = ["no", "one", "two", "three", "four", "five", "six"];
/** A small count in words ("two"), the number itself past six. */
/** A form as the words a log line or prompt uses. */
export const formWords = (form: string): string => (form === "hero" ? "hero form" : "alter-ego form");

export const numberWord = (n: number): string => NUMBER_WORDS[n] ?? String(n);
