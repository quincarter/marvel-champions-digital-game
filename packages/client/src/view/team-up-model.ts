/**
 * Team-Ups on the Board, as plain data (the Gambit and Rogue picture, generically).
 *
 * A Team-Up is **active** when both characters a `teamUp` keyword names are in play, the condition the engine's own
 * play check enforces (`teamUpFault` in `engine/src/actions.ts`; RRG 1.8 "Team-Up", p. 43): a friendly character in
 * play whose title or subtitle matches each name, an identity (any seat's, by the face showing) or an ally a player
 * controls. This module asks the engine's `characterTitledAs` for each match rather than reading titles itself, so
 * the Board's badge and the engine's "can I play this card?" cannot disagree.
 *
 * Which pairs exist is read from the card pool (every `teamUp` keyword's `names`), never listed here, and only the
 * pairs a game could actually use matter: a pair is **relevant** when one of its names is a seated identity or a card
 * in a seated player's deck. The scene draws a badge for each active pair that has art, and a splash the first time
 * a pair is active, both off this model alone.
 */
import {
  teamUpCharacters,
  getInstance,
  heroFacesOf,
  categoriesOf,
  cardOf,
  characterTitledAs,
  controllerOf,
  identityCardTitledAs,
  playerOrder,
  type GameState,
  type InstanceId,
  type PlayerId,
  type PlayerState,
} from "@mc/engine";
import type { AnyCard } from "@mc/content";
import { teamUpSlug } from "../art/team-up-art.js";
import { languageNow, listAnd, t } from "../i18n/translate.js";
import { shownCharacterName } from "./character-names.js";
import { localizedFaceTextOf } from "./localized-face.js";

export interface TeamUpPair {
  /** The two names exactly as the keyword prints them. */
  readonly names: readonly [string, string];
  /** `teamUpSlug(names)`: the art folder and this pair's identity everywhere else. */
  readonly key: string;
  /** "Gambit and Rogue", in the language that is on: a pair is kept for as long as its card pool. */
  readonly label: string;
}

/** "Gambit and Rogue" as a sentence says it: the printed names and the "and" of the language that is on. */
const shownNames = (names: readonly string[]): string => listAnd(names.map(shownCharacterName));

/** Every distinct pair named by a `teamUp` keyword on `cards`, in the order first met. */
export function teamUpPairsOf(cards: Iterable<AnyCard>): readonly TeamUpPair[] {
  const pairs = new Map<string, TeamUpPair>();
  for (const card of cards) {
    if (!("keywords" in card)) continue;
    for (const keyword of card.keywords) {
      if (keyword.name !== "teamUp" || !keyword.names) continue;
      const names = keyword.names;
      const key = teamUpSlug(names);
      if (pairs.has(key)) continue;
      pairs.set(key, {
        names,
        key,
        get label(): string {
          return shownNames(names);
        },
      });
    }
  }
  return [...pairs.values()];
}

/** Whether `name` is a seated hero (an identity card in the game) or a card in a seated player's deck. */
function nameInGame(game: GameState, name: string): boolean {
  for (const player of game.players) {
    const identity = cardOf(game, player.identity.instanceId);
    if (identity?.type === "hero_identity" && identityCardTitledAs(identity, name)) return true;
  }
  for (const instance of Object.values(game.instances)) {
    if (instance.ownerId === null) continue;
    const card = cardOf(game, instance.instanceId);
    if (!card) continue;
    if (card.name === name || ("subtitle" in card && card.subtitle === name)) return true;
  }
  return false;
}

/**
 * The characters in play that count for a Team-Up: for a card of `seat`'s, the engine's own list (their team, their
 * game area); without a seat, the whole table's: every seated identity and the allies players control (never a
 * captive's).
 */
function friendlyCharacters(game: GameState, seat: PlayerId | null): readonly InstanceId[] {
  if (seat !== null) return teamUpCharacters(game, seat);
  return playerOrder(game).flatMap((player) => [
    player.identity.instanceId,
    ...player.playArea.filter((id) => categoriesOf(game, id).includes("ally") && controllerOf(game, id) !== null),
  ]);
}

/** The seats whose identity is one of `characters`, in player order. */
const seatsAmong = (game: GameState, characters: readonly InstanceId[]): readonly PlayerState[] =>
  playerOrder(game).filter((player) => characters.includes(player.identity.instanceId));

/**
 * Whether the friendly character `id` is `name` in ANY form: an identity by any of its titles (hero faces, alter-ego
 * face, the card's own name; `identityCardTitledAs`, the deckbuilding match), anything else as the engine matches it.
 * This is the client's "present" test; the engine's play rule (`characterTitledAs`, the face showing) is "playable".
 */
function characterPresentAs(game: GameState, id: InstanceId, name: string): boolean {
  if (game.players.some((player) => player.identity.instanceId === id)) {
    const card = cardOf(game, id);
    return card?.type === "hero_identity" && identityCardTitledAs(card, name);
  }
  return characterTitledAs(game, id, name);
}

/**
 * The form an identity must change to for its side to show a name the keyword prints (RRG 1.8 "Identity", p. 23: a
 * title means only the side that has it). Most pairs name heroes; Gwen Stacy and Miles Morales, and Cindy Moon and
 * Peter Parker, name alter-egos. `face`: only the hero form with that title will do (Angel, not Archangel), so it is
 * named.
 */
export type TeamUpForm = "hero" | "alterEgo" | "face";

export interface TeamUpNeed {
  /** The name as the keyword prints it. */
  readonly name: string;
  readonly form: TeamUpForm;
}

/** What `player`'s identity must change to so that it shows `name`; null when it does already, or is not `name`. */
function needOf(game: GameState, player: PlayerState, name: string): TeamUpNeed | null {
  const { instanceId } = player.identity;
  const card = cardOf(game, instanceId);
  if (card?.type !== "hero_identity" || !identityCardTitledAs(card, name)) return null;
  if (characterTitledAs(game, instanceId, name)) return null;
  if (card.alterEgo.faceName === name) return { name, form: "alterEgo" };
  const faces = heroFacesOf(card).map(({ faceName }) => faceName);
  return { name, form: faces.includes(name) && faces.some((face) => face !== name) ? "face" : "hero" };
}

/** The names of `pair` in play but not showing the title the keyword names, each with the form that would. */
export function teamUpNeeds(game: GameState, pair: TeamUpPair, seat: PlayerId | null = null): readonly TeamUpNeed[] {
  const friendly = friendlyCharacters(game, seat);
  return pair.names.flatMap((name) => {
    if (friendly.some((id) => characterTitledAs(game, id, name))) return [];
    const need = seatsAmong(game, friendly)
      .map((player) => needOf(game, player, name))
      .find((needed) => needed !== null);
    return need ?? [];
  });
}

/**
 * "Gambit and Rogue in hero form", "Gwen Stacy in alter-ego form", "the Angel hero form": who must change, and to which
 * form.
 */
function needWords(needs: readonly TeamUpNeed[]): string {
  const forms = [...new Set(needs.map(({ form }) => form))];
  return listAnd(
    forms.map((form) =>
      t(`teamUp.in.${form}`, { names: shownNames(needs.filter((need) => need.form === form).map(({ name }) => name)) }),
    ),
  );
}

/**
 * A pair that is relevant to this game with both characters in play, and whether the engine lets its cards be played.
 */
export interface TeamUpState {
  readonly pair: TeamUpPair;
  /** The engine's own condition: both characters showing the title the keyword names. */
  readonly playable: boolean;
  /** The pair's names whose identity must change form first, and to which. Empty when playable. */
  readonly needs: readonly TeamUpNeed[];
}

/**
 * The pairs from `pairs` that are relevant to this game and have both named characters **present**: in play in any form
 * (an identity counts whichever side is up). `playable` is the engine's play check for the pair (RRG 1.8 "Team-Up",
 * p. 43: both showing). The Board draws a ring for every present pair, quiet while it is not playable. `seat`: only the
 * characters that count for a card of theirs (`friendlyCharacters`).
 */
export function presentTeamUps(
  game: GameState,
  pairs: readonly TeamUpPair[],
  seat: PlayerId | null = null,
): readonly TeamUpState[] {
  const friendly = friendlyCharacters(game, seat);
  return pairs.flatMap((pair) => {
    if (!pair.names.some((name) => nameInGame(game, name))) return [];
    if (!pair.names.every((name) => friendly.some((id) => characterPresentAs(game, id, name)))) return [];
    const needs = teamUpNeeds(game, pair, seat);
    return [{ pair, playable: needs.length === 0, needs }];
  });
}

/** The ring's hover label: "Team-Up active: ..." when playable, else the pair and who of it must change form. */
export function ringLabel(badge: { readonly label: string } & Pick<TeamUpState, "playable" | "needs">): string {
  if (badge.playable) return t("teamUp.ringActive", { pair: badge.label });
  return t("teamUp.ringWaiting", { pair: badge.label, form: needWords(badge.needs) });
}

/** The banner over the splash picture: "TEAM-UP: GAMBIT AND ROGUE", in the language that is on. */
export const splashTitle = (label: string): string => t("teamUp.ring", { pair: label }).toUpperCase();

/** What a character that must change form is told: the full sentence, a short one, or just the form. */
export const teamUpNeedText = ({ name, form }: TeamUpNeed, size: "needs" | "needsShort" | "form"): string =>
  t(`teamUp.${size}.${form}`, { name: shownCharacterName(name) });

/**
 * What the yellow blurb on a character that holds a present Team-Up up says: the full sentence if it `fits` on one
 * line, else the short one, for a narrow chip (the Other Heroes rows). `besideRing`: the pair's ring is right next to
 * it, so where even the short one does not fit it may say just the form ("Hero form").
 */
export function teamUpBlurbFor(fits: (text: string) => boolean, need: TeamUpNeed, besideRing = false): string {
  const full = teamUpNeedText(need, "needs");
  if (fits(full)) return full;
  const short = teamUpNeedText(need, "needsShort");
  return besideRing && !fits(short) ? teamUpNeedText(need, "form") : short;
}

/** The change a seat that holds present pairs up must make. */
export interface TeamUpWaiting extends TeamUpNeed {
  /** The keys of the pairs that wait on this change. */
  readonly pairs: readonly string[];
}

/**
 * The seats that hold a present pair up: those whose identity is a name one of `states` still needs. Each gets the
 * yellow "needs ... form" blurb on its panel; an ally provider never does (allies have no form), nor does a seat that
 * is not part of the pair, nor one whose name another character in play shows already (the Wasp ally beside the Wasp
 * hero). A seat that two pairs need in different forms is told about the first.
 */
export function teamUpWaitingSeats(
  game: GameState,
  states: readonly TeamUpState[],
): ReadonlyMap<PlayerId, TeamUpWaiting> {
  const seats = new Map<PlayerId, TeamUpWaiting>();
  for (const { pair, needs } of states) {
    for (const player of playerOrder(game)) {
      const need = needs.map(({ name }) => needOf(game, player, name)).find((needed) => needed !== null);
      if (!need) continue;
      const before = seats.get(player.playerId);
      if (before && (before.name !== need.name || before.form !== need.form)) continue;
      seats.set(player.playerId, { ...need, pairs: [...(before?.pairs ?? []), pair.key] });
    }
  }
  return seats;
}

/**
 * The pairs from `pairs` that are relevant to this game and have both named characters showing right now (playable).
 */
export function activeTeamUps(game: GameState, pairs: readonly TeamUpPair[]): readonly TeamUpPair[] {
  return presentTeamUps(game, pairs)
    .filter((state) => state.playable)
    .map((state) => state.pair);
}

/** What the scene remembers between states: the pairs (by key) that have already had their splash. */
export interface TeamUpWatch {
  readonly shown: ReadonlySet<string>;
}

export interface TeamUpObservation {
  readonly watch: TeamUpWatch;
  /** Pairs to show a splash for now, in the order given. Empty on almost every state. */
  readonly announce: readonly TeamUpPair[];
}

/**
 * Folds one state's active pairs into the watch.
 *
 * A pair gets its splash **once per game**: the first state in which it is present (in play in any form; callers pass
 * `presentTeamUps`' pairs) and has not been shown, so it does not show again when the pair later becomes playable.
 * Leaving play
 * and coming back brings the badge back but never the splash again (a Rogue ally defeated and replayed would otherwise
 * interrupt every time). Back out does the same, because `shown` is not rewound with the game.
 *
 * `previous` is null on the Board's first state of a game. A game that was **resumed** (the store's `version` is
 * ahead of its own `commandTrail`) has nowhere to record what was shown before the save, so a pair already active at
 * load counts as already seen. A fresh game's first state has no earlier state, so its pairs are announced.
 */
export function observeTeamUps(
  previous: TeamUpWatch | null,
  active: readonly TeamUpPair[],
  options: { readonly resumed: boolean },
): TeamUpObservation {
  const shown = new Set(previous?.shown ?? []);
  const announce = options.resumed && previous === null ? [] : active.filter((pair) => !shown.has(pair.key));
  for (const pair of active) shown.add(pair.key);
  return { watch: { shown }, announce };
}

/** The store's own signal that this game was loaded rather than started: commands ran before this store saw it. */
export function resumedGame(state: { readonly version: number; readonly commandTrail: readonly unknown[] }): boolean {
  return state.version > state.commandTrail.length;
}

export interface TeamUpProvider {
  /** The character as shown: the printed name in the language that is on. */
  readonly name: string;
  /**
   * "Player 1's hero, in hero form", "Player 2's hero, in alter-ego form (Kitty Pryde)", "Player 2's ally", or
   * "not in play".
   */
  readonly by: string;
  /** The character is in play, in any form. */
  readonly inPlay: boolean;
  /** The character is in play and showing the title the keyword names (the engine's test). */
  readonly showing: boolean;
  /** The form its identity must change to, where it is in play on another side. */
  readonly need: TeamUpNeed | null;
}

export interface TeamUpCardRow {
  /** A card id to open in Inspect (the first printing found). */
  readonly cardId: string;
  readonly name: string;
  readonly cost: string;
  readonly text: string;
  /** "in Gambit's deck: 1", one per seated deck holding copies, or "none in this game's decks". */
  readonly copies: readonly string[];
}

export interface TeamUpDetail {
  readonly title: string;
  readonly rule: string;
  /** Whether Team-Up cards for this pair can be played now (the engine's form condition). */
  readonly playable: boolean;
  /** One line: "Team-Up cards can be played now." or "Team-Up cards need Shadowcat in hero form." */
  readonly status: string;
  readonly providers: readonly TeamUpProvider[];
  readonly cards: readonly TeamUpCardRow[];
}

/**
 * The title of the hero form showing, in the language that is on, where the identity has hero forms with different
 * titles (Angel, Archangel).
 */
function heroFaceWorthNaming(card: AnyCard | undefined, index: number): string | null {
  if (card?.type !== "hero_identity") return null;
  const faces = heroFacesOf(card).map(({ faceName }) => faceName);
  if (new Set(faces).size < 2) return null;
  const face = index > 0 ? ({ kind: "heroForm", index } as const) : ({ kind: "front" } as const);
  return localizedFaceTextOf(card, face, languageNow())?.named.n ?? faces[index] ?? null;
}

/** "Player 1's hero, in hero form", with the side's own name where the form alone does not say it. */
function identityWords(game: GameState, player: PlayerState, seat: string): string {
  const card = cardOf(game, player.identity.instanceId);
  if (player.identity.form === "hero") {
    const face = heroFaceWorthNaming(card, player.identity.heroFormIndex ?? 0);
    return face ? t("teamUp.byHeroNamed", { seat, name: face }) : t("teamUp.byHero", { seat });
  }
  const alterEgo = card?.type === "hero_identity" ? card.alterEgo.faceName : "";
  return alterEgo ? t("teamUp.byAlterEgoNamed", { seat, name: alterEgo }) : t("teamUp.byAlterEgo", { seat });
}

/**
 * Who is providing a character of the pair right now: one showing the name (an identity, then an ally), else an
 * identity on another side (see `characterPresentAs`), with the form it needs. `seat`: among the characters that count
 * for a card of theirs (`friendlyCharacters`).
 */
function providerOf(
  game: GameState,
  name: string,
  seatName: (id: PlayerId) => string,
  seat: PlayerId | null = null,
): TeamUpProvider {
  const shown = { name: shownCharacterName(name), inPlay: true };
  const friendly = friendlyCharacters(game, seat);
  const seats = seatsAmong(game, friendly);
  const hero = seats.find((player) => characterTitledAs(game, player.identity.instanceId, name));
  if (hero) return { ...shown, by: identityWords(game, hero, seatName(hero.playerId)), showing: true, need: null };
  const ally = friendly.find((id) => characterTitledAs(game, id, name));
  const holder = ally && game.players.find((player) => player.playArea.includes(ally));
  if (holder)
    return { ...shown, by: t("teamUp.byAlly", { seat: seatName(holder.playerId) }), showing: true, need: null };
  for (const player of seats) {
    const need = needOf(game, player, name);
    if (need) return { ...shown, by: identityWords(game, player, seatName(player.playerId)), showing: false, need };
  }
  return { ...shown, by: t("teamUp.notInPlay"), inPlay: false, showing: false, need: null };
}

/** The panel's one-line status for a pair: playable now, or which characters must change form (or enter play). */
export function teamUpStatus(providers: readonly TeamUpProvider[]): { playable: boolean; text: string } {
  const waiting = providers.filter((p) => !p.showing);
  if (waiting.length === 0) return { playable: true, text: t("teamUp.status.ready") };
  const absent = waiting.filter((p) => !p.inPlay).map((p) => p.name);
  const needs = waiting.flatMap((p) => p.need ?? []);
  const names = { form: needWords(needs), play: listAnd(absent) };
  const need = absent.length === 0 ? "form" : needs.length === 0 ? "play" : "formAndPlay";
  return { playable: false, text: t(`teamUp.status.${need}`, names) };
}

/**
 * The seats that provide one of `pair`'s characters right now: whose identity (whichever side is up) or whose
 * controlled ally matches either name. One entry per seat however many of the pair it provides, in player order.
 */
export function teamUpProviders(game: GameState, pair: TeamUpPair): readonly PlayerId[] {
  return playerOrder(game)
    .filter(
      (player) =>
        pair.names.some((name) => characterPresentAs(game, player.identity.instanceId, name)) ||
        player.playArea.some(
          (id) =>
            categoriesOf(game, id).includes("ally") &&
            controllerOf(game, id) !== null &&
            pair.names.some((name) => characterTitledAs(game, id, name)),
        ),
    )
    .map((player) => player.playerId);
}

/**
 * What the Team-Up panel shows for `pair`: the rule, who provides each character, and every Team-Up card naming
 * exactly this pair (one row per card name across packs) with its printed cost and current text. Copies are counted
 * from each seated player's decklist, never by zone, so nothing about a hand or a deck's order is given away.
 */
export function teamUpDetail(
  game: GameState,
  pair: TeamUpPair,
  cards: Iterable<AnyCard>,
  seatName: (id: PlayerId) => string,
): TeamUpDetail {
  const byName = new Map<string, AnyCard>();
  for (const card of cards) {
    if (!("keywords" in card)) continue;
    const named = card.keywords.some((k) => k.name === "teamUp" && k.names && teamUpSlug(k.names) === pair.key);
    if (named && !byName.has(card.name)) byName.set(card.name, card);
  }
  const rows: TeamUpCardRow[] = [...byName.values()].map((card) => {
    const copies = playerOrder(game).flatMap((player) => {
      const count = Object.values(game.instances).filter(
        (instance) => instance.ownerId === player.playerId && cardOf(game, instance.instanceId)?.name === card.name,
      ).length;
      if (count === 0) return [];
      const identity = cardOf(game, player.identity.instanceId);
      const hero = identity ? shownCharacterName(identity.name) : seatName(player.playerId);
      return [t("teamUp.copies", { hero, count })];
    });
    // The card as Inspect shows it: its name and rules text in the language that is on, else the English.
    const local = localizedFaceTextOf(card, { kind: "front" }, languageNow());
    return {
      cardId: card.id as string,
      name: local?.named.n ?? card.name,
      cost: "cost" in card && card.cost !== null && card.cost !== undefined ? String(card.cost) : t("teamUp.noCost"),
      text: local?.text ?? ("text" in card ? card.text.current : ""),
      copies: copies.length > 0 ? copies : [t("teamUp.noCopies")],
    };
  });
  const providers = pair.names.map((name) => providerOf(game, name, seatName));
  const status = teamUpStatus(providers);
  return {
    title: t("teamUp.ring", { pair: pair.label }),
    rule: t("teamUp.rule"),
    playable: status.playable,
    status: status.text,
    providers,
    cards: rows,
  };
}

const pairsByPool = new WeakMap<object, readonly TeamUpPair[]>();

/** Every Team-Up pair the game's own card pool names, derived once per pool. */
export function poolTeamUpPairs(game: GameState): readonly TeamUpPair[] {
  let pairs = pairsByPool.get(game.cardPool);
  if (!pairs) {
    pairs = teamUpPairsOf(Object.values(game.cardPool));
    pairsByPool.set(game.cardPool, pairs);
  }
  return pairs;
}

/** "Player 2": the seat's place at the table, which is how a Team-Up line names who provides a character. */
export function seatLabel(game: GameState, id: PlayerId): string {
  return t("teamUp.seat", { n: game.players.findIndex((p) => p.playerId === id) + 1 });
}

/** The pair a Team-Up keyword names, or null for a card with none (or one with its names missing from card data). */
function pairOfCard(card: AnyCard): TeamUpPair | null {
  return "keywords" in card ? (teamUpPairsOf([card])[0] ?? null) : null;
}

/** Whether a character card is named by `name` the way the engine matches a character in play: title or subtitle. */
function cardNamed(card: AnyCard, name: string): boolean {
  return card.name === name || ("subtitle" in card && card.subtitle === name);
}

/**
 * What a card in hand has to do with Team-Up, for the tag on it and its Inspect notice:
 * - `teamUpCard`: it carries the keyword; `active` says whether both characters are in play (the engine's own test).
 * - `completesPair`: an ally named by one of a pair's two names, not in play yet, whose partner IS in play, so
 *   playing it brings the pair together (the partner may still have to change form).
 * - `needsPartner`: the same ally with the partner absent; playing it would not complete the pair.
 * Null for everything else, including an ally already in play (its ring says it).
 */
export type TeamUpRole =
  | {
      readonly kind: "teamUpCard";
      readonly pair: TeamUpPair;
      /** Both characters showing the titles named: the engine's own test. */
      readonly active: boolean;
      /** Both in play in any form; `present && !active` means a form is still wrong. */
      readonly present: boolean;
    }
  | { readonly kind: "completesPair"; readonly pair: TeamUpPair; readonly name: string; readonly partner: string }
  | { readonly kind: "needsPartner"; readonly pair: TeamUpPair; readonly name: string; readonly partner: string };

/** Whose card `id` is: the seat its Team-Up counts characters for. */
const seatOfCard = (game: GameState, id: InstanceId): PlayerId | null => getInstance(game, id)?.ownerId ?? null;

export function teamUpRoleOf(game: GameState, id: InstanceId, pairs: readonly TeamUpPair[]): TeamUpRole | null {
  const card = cardOf(game, id);
  if (!card) return null;
  const own = pairOfCard(card);
  if (own) {
    const [state] = presentTeamUps(game, [own], seatOfCard(game, id));
    return { kind: "teamUpCard", pair: own, active: state?.playable ?? false, present: state !== undefined };
  }
  if (card.type !== "ally") return null;
  if (game.players.some((player) => player.playArea.includes(id))) return null;
  const friendly = friendlyCharacters(game, seatOfCard(game, id));
  const inPlay = (name: string): boolean => friendly.some((other) => characterPresentAs(game, other, name));
  for (const pair of pairs) {
    const index = pair.names.findIndex((name) => cardNamed(card, name));
    if (index < 0) continue;
    const name = pair.names[index]!;
    const partner = pair.names[1 - index]!;
    if (inPlay(name)) continue;
    return inPlay(partner)
      ? { kind: "completesPair", pair, name, partner }
      : { kind: "needsPartner", pair, name, partner };
  }
  return null;
}

export interface TeamUpTag {
  readonly text: string;
  /** Full accent when the engine says the card can be played now; a quieter outline when it cannot. */
  readonly go: boolean;
}

/**
 * The tag a hand card carries, or null: a Team-Up card with its pair present (full when the engine says it can be
 * played, quiet when not, whether a form or something else is in the way), or an ally that completes one.
 */
export function teamUpTagFor(role: TeamUpRole | null, playable: boolean): TeamUpTag | null {
  if (!role) return null;
  if (role.kind === "teamUpCard" ? !role.present : role.kind === "needsPartner") return null;
  return { text: t(playable ? "teamUp.tagReady" : "teamUp.word"), go: playable };
}

export interface TeamUpNotice {
  /** `active` and `completes` draw in the accent color; `needs` and `waiting` are quiet. */
  readonly kind: "active" | "completes" | "needs" | "waiting";
  readonly heading: string;
  readonly text: string;
  readonly lines: readonly string[];
}

/** The names of `pair` with no friendly character in play in any form. */
const absentNames = (game: GameState, pair: TeamUpPair, seat: PlayerId | null): readonly string[] => {
  const friendly = friendlyCharacters(game, seat);
  return pair.names.filter((name) => !friendly.some((id) => characterPresentAs(game, id, name)));
};

/** The notice's second line while an identity of the pair must change form as well; none when nobody must. */
const alsoFormLines = (needs: readonly TeamUpNeed[]): readonly string[] =>
  needs.length > 0 ? [t("teamUp.notice.alsoForm", { form: needWords(needs) })] : [];

/** "Team-Up needs Shadowcat in hero form", "... and Colossus in play": what each character still lacks. */
function lackWords(needs: readonly TeamUpNeed[], absent: readonly string[]): string {
  const names = shownNames(absent);
  if (needs.length === 0) return t("teamUp.whyNotInPlay", { names });
  const form = needWords(needs);
  return absent.length === 0 ? t("teamUp.whyNot", { form }) : t("teamUp.whyNotFormAndPlay", { form, names });
}

/**
 * The engine's why-not for a Team-Up card (`teamUpFault`: "Team-Up needs Shadowcat in play") in the language that is
 * on. Which characters are missing is the engine's answer. When one it names IS in play on another side, the client
 * says "needs Shadowcat in hero form" rather than something that reads as false. Any other message comes back
 * untouched.
 */
export function teamUpWhyNot(game: GameState, id: InstanceId, message: string): string {
  const needed = /^Team-Up needs (.+) in play$/.exec(message)?.[1]?.split(" and ");
  const card = cardOf(game, id);
  const pair = card ? pairOfCard(card) : null;
  if (!needed || !pair) return message;
  const needs = teamUpNeeds(game, pair, seatOfCard(game, id)).filter(({ name }) => needed.includes(name));
  return lackWords(
    needs,
    needed.filter((name) => !needs.some((need) => need.name === name)),
  );
}

/**
 * The why-not for a Team-Up card its player's own form bars ("Hero Action"), where their identity must change for the
 * pair too; null for any other card. The engine checks the card's form first, and its "requires hero form" would let
 * Warren flip to Archangel, who is no Angel, and leaves out what the partner lacks.
 */
export function teamUpFormWhyNot(game: GameState, seat: PlayerId, id: InstanceId): string | null {
  const card = cardOf(game, id);
  const pair = card ? pairOfCard(card) : null;
  const player = game.players.find(({ playerId }) => playerId === seat);
  if (!pair || !player) return null;
  const needs = teamUpNeeds(game, pair, seat);
  return needs.some(({ name }) => needOf(game, player, name) !== null)
    ? lackWords(needs, absentNames(game, pair, seat))
    : null;
}

/**
 * The attention callout at the top of Inspect's RULES & STATE panel for a Team-Up card or a character that would
 * complete a pair. `game` null is a sheet with no game behind it (deck builder, glossary): only the neutral rule line.
 */
export function teamUpNoticeFor(
  game: GameState | null,
  card: AnyCard,
  id: InstanceId | null,
  pairs: readonly TeamUpPair[],
): TeamUpNotice | null {
  const own = pairOfCard(card);
  if (!game || !id) {
    return own
      ? { kind: "needs", heading: t("teamUp.word"), text: t("teamUp.notice.needsBoth", { pair: own.label }), lines: [] }
      : null;
  }
  const role = teamUpRoleOf(game, id, pairs);
  if (!role) return null;
  if (role.kind === "teamUpCard") {
    if (role.active) {
      const providers = role.pair.names.map((name) =>
        providerOf(game, name, (seat) => seatLabel(game, seat), seatOfCard(game, id)),
      );
      return {
        kind: "active",
        heading: t("teamUp.word"),
        text: t("teamUp.notice.active", { pair: role.pair.label }),
        lines: providers.map((p) => `${p.name}: ${p.by}.`),
      };
    }
    // Present but not playable: the engine's why-not says "needs X in play", which misleads when X IS in play on
    // another side, so the client says what is actually missing.
    if (role.present) {
      return {
        kind: "needs",
        heading: t("teamUp.word"),
        text: t("teamUp.notice.needsForm", { form: needWords(teamUpNeeds(game, role.pair, seatOfCard(game, id))) }),
        lines: [],
      };
    }
    const missing = absentNames(game, role.pair, seatOfCard(game, id));
    return {
      kind: "needs",
      heading: t("teamUp.word"),
      text: t("teamUp.notice.missing", { pair: role.pair.label, names: shownNames(missing) }),
      lines: alsoFormLines(teamUpNeeds(game, role.pair, seatOfCard(game, id))),
    };
  }
  if (role.kind === "needsPartner") {
    return {
      kind: "waiting",
      heading: t("teamUp.word"),
      text: t("teamUp.notice.waiting", { partner: shownCharacterName(role.partner) }),
      lines: [],
    };
  }
  const detail = teamUpDetail(game, role.pair, Object.values(game.cardPool), (seat) => seatLabel(game, seat));
  const cards = detail.cards.map((row) => `${row.name} (${row.copies.join("; ")})`);
  return {
    kind: "completes",
    heading: t("teamUp.word"),
    text: t(cards.length > 0 ? "teamUp.notice.completesCards" : "teamUp.notice.completes", {
      name: shownCharacterName(role.name),
      pair: role.pair.label,
      cards: cards.join(", "),
    }),
    lines: alsoFormLines(teamUpNeeds(game, role.pair, seatOfCard(game, id))),
  };
}
