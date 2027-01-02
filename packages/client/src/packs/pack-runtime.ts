/**
 * What an installed pack becomes at run time (docs/custom-content-packs.md §7.4): one plain-data `PackRuntime` (cards,
 * abilities and precon decks, all JSON), and the pure functions that merge a list of them into the card pool, the
 * engine's deps and a game's seats. No store, no worker and no DOM here, so the engine worker, the loader and the tests
 * all use the same code. Validation (`pack-load.ts`) stays out of this file so the engine worker does not bundle it.
 */
import { cardPoolWithPacks, gameDepsWithPack } from "@mc/mod-sdk/game";
import type { PackCampaign } from "@mc/mod-sdk";
import {
  additionsOutsidePrintings,
  applyTraitAdditions,
  checklistOptionOn,
  type AnyCard,
  type EncounterSet,
  type PackAchievement,
  type PackChecklistScope,
  type PackHouseRule,
  type PackIdentityPrinting,
  type PackSetting,
  type Scenario,
  type StarterDeck,
} from "@mc/content";
import type { CorePlayer } from "@mc/cards";
import { deckLiftsForDeck, type AbilityRegistry, type EngineDeps } from "@mc/engine";

/** A loaded pack as the game uses it. Structured-cloneable and JSON-safe, so it rides to the engine worker with a game. */
export interface PackRuntime {
  readonly id: string;
  readonly version: string;
  readonly name: string;
  /** Who made it (`pack.json`'s `authors`); absent when it names none, and in a pack saved before this was kept. */
  readonly authors?: readonly string[];
  /** Ids of the packs this one needs loaded (`requires.packs`): a game that uses it carries them too. */
  readonly requires: readonly string[];
  readonly cards: readonly AnyCard[];
  readonly abilities: AbilityRegistry;
  readonly decks: readonly StarterDeck[];
  /** The pack's own scenarios (a scenario pack's villains); absent in a pack stored before scenarios were playable. */
  readonly scenarios?: readonly Scenario[];
  /** The pack's encounter sets: a scenario's own and the modular sets a table may pick (`packModularSetChoices`). */
  readonly encounterSets?: readonly EncounterSet[];
  /** The pack's campaigns (docs/custom-content-packs.md §11.10); absent in a pack with none. */
  readonly campaigns?: readonly PackCampaign[];
  /** The pack's own achievements (§11.12); absent when it defines none. Worth no points. */
  readonly achievements?: readonly PackAchievement[];
  /**
   * A `house-rule` pack's rule (§11.11), with the manifest's name and description for the setup toggle. Absent on every
   * other pack. A game carries a house-rule pack only while its rule is on (`withLoadedPacks`).
   */
  readonly houseRule?: PackHouseRule & { readonly description: string };
  /** The release wave (`Cycle.id`) the pack's heroes and scenarios sit beside when mixed in (issue #734); absent: none. */
  readonly wave?: string;
  /** How its heroes and scenarios unlock when new custom content does not start unlocked (issue #734); absent: open. */
  readonly unlock?: "open" | "points" | "wins";
  /** The user settings the pack declares (§5, issue #1135), shown under Extras; absent when it declares none. */
  readonly settings?: readonly PackSetting[];
  /** Its alternate printings of identities it does not own (issue #1186), merged onto them in `poolWithPacks`. */
  readonly printings?: readonly PackIdentityPrinting[];
}

/** Whether a pack is a house rule (changes official cards, adds none). */
export const isHouseRulePack = (pack: { readonly houseRule?: unknown }): boolean => pack.houseRule !== undefined;

/** The loaded house rules a game's setup can switch on per game: the ones that add traits (not those enabling a mode). */
export function setupHouseRules(packs: readonly PackRuntime[]): readonly PackRuntime[] {
  return packs.filter((pack) => (pack.houseRule?.traitAdditions?.length ?? 0) > 0 && !pack.houseRule?.enablesMode);
}

/** The loaded pack whose house rule enables `mode` (`balanced`: the GMW Fixes pack), if one is installed and loaded. */
export function packEnablingMode(packs: readonly PackRuntime[], mode: string): PackRuntime | undefined {
  return packs.find((pack) => pack.houseRule?.enablesMode === mode);
}

/**
 * `base` with every pack's cards added, then every house rule's trait additions applied (§11.11: the engine reads an
 * added trait as a printed one). Throws if a pack card is already in the pool. `houseRules: false` leaves the house
 * rules out: the app's browsing pool (`currentPool`) shows the cards as printed, and only a game that switched a rule
 * on carries it.
 */
export function poolWithPacks(
  base: readonly AnyCard[],
  packs: readonly PackRuntime[],
  houseRules = true,
): readonly AnyCard[] {
  // Every pack's cards, then every pack's printings of other identities (issue #1186), a required pack's included.
  const pool = cardPoolWithPacks(base, packs);
  return houseRules ? withHouseRuleTraits(pool, packs) : pool;
}

/** `pool`, which already holds the packs' cards, with every house rule's trait additions applied (§11.11). */
export function withHouseRuleTraits(pool: readonly AnyCard[], packs: readonly PackRuntime[]): readonly AnyCard[] {
  // An addition a derived printing covers (id `x.<pack>.<code>`) belongs to that printing, not to the whole pool; a pack
  // embedded before printings existed has none, so it keeps applying every addition (saves replay unchanged).
  return packs.reduce(
    (all, pack) =>
      applyTraitAdditions(
        all,
        additionsOutsidePrintings(pack.id, pack.houseRule?.traitAdditions ?? [], pack.printings ?? []),
      ),
    pool,
  );
}

/** The printings of a house-rule pack that its own trait additions derived (`x.<pack id>.<identity code>`). */
export const houseRulePrintingsOf = (pack: PackRuntime): readonly PackIdentityPrinting[] =>
  (pack.printings ?? []).filter((printing) => (printing.id as string).startsWith(`x.${pack.id}.`));

/** The identity a trait addition's code belongs to: an alter-ego `b` face counts under its identity's `a` code. */
const identityCodeOf = (code: string): string => (code.endsWith("b") ? `${code.slice(0, -1)}a` : code);

/** Whether the pack declares a `houseRuleScope` checklist (so its values are worth reading). */
export const hasHouseRuleScope = (pack: Pick<PackRuntime, "settings">): boolean =>
  (pack.settings ?? []).some((setting) => setting.kind === "checklist" && setting.effect?.kind === "houseRuleScope");

/** The options of a pack's `houseRuleScope` checklists with whether each is on, from `values` (setting id to value). */
function* scopeOptions(
  pack: Pick<PackRuntime, "settings">,
  values?: Readonly<Record<string, unknown>>,
): Generator<{ readonly scope: PackChecklistScope; readonly on: boolean }> {
  for (const setting of pack.settings ?? []) {
    if (setting.kind !== "checklist" || setting.effect?.kind !== "houseRuleScope") continue;
    const stored = values?.[setting.id];
    const record = typeof stored === "object" && stored !== null ? (stored as Record<string, unknown>) : undefined;
    for (const option of setting.options)
      if (option.scope) yield { scope: option.scope, on: checklistOptionOn(option, record) };
  }
}

/**
 * The identity codes a house-rule pack's `houseRuleScope` checklist switches off, from the player's `values` (setting id
 * to value; undefined: every option at its declared default). Empty when the pack has no such checklist.
 */
export function houseRuleIdentitiesOff(
  pack: Pick<PackRuntime, "settings">,
  values?: Readonly<Record<string, unknown>>,
): ReadonlySet<string> {
  const off = new Set<string>();
  for (const { scope, on } of scopeOptions(pack, values))
    if (!on) for (const code of scope.identities ?? []) off.add(code);
  return off;
}

/**
 * The pack's own cards its `houseRuleScope` checklist switches off (issue #1443, `scope.cards`): not offered in the deck
 * builder, and taken out of every seat's deck when a game is dealt. Only the pack's own card ids count.
 */
export function houseRuleCardsOff(
  pack: Pick<PackRuntime, "settings" | "cards">,
  values?: Readonly<Record<string, unknown>>,
): ReadonlySet<string> {
  const off = new Set<string>();
  const own = new Set(pack.cards.map((card) => card.id as string));
  for (const { scope, on } of scopeOptions(pack, values))
    if (!on) for (const id of scope.cards ?? []) if (own.has(id)) off.add(id);
  return off;
}

/** The cards every loaded pack's checklist switches off now (`valuesOf`: a pack's setting values); empty for most. */
export function offRuleCards(
  packs: readonly PackRuntime[],
  valuesOf: (pack: PackRuntime) => Readonly<Record<string, unknown>> | undefined,
): ReadonlySet<string> {
  const off = new Set<string>();
  for (const pack of packs)
    if (hasHouseRuleScope(pack)) for (const id of houseRuleCardsOff(pack, valuesOf(pack))) off.add(id);
  return off;
}

/**
 * The optional changes of the pack that enables `mode` which its checklist has switched on (`scope.changes`, an option
 * that is on): the defaults of the run start's own choice, which the player can still change there. Empty with no such pack.
 */
export function enabledModeChanges(
  packs: readonly PackRuntime[],
  mode: string,
  valuesOf: (pack: PackRuntime) => Readonly<Record<string, unknown>> | undefined,
): readonly string[] {
  const pack = packEnablingMode(packs, mode);
  if (!pack) return [];
  const on: string[] = [];
  for (const { scope, on: isOn } of scopeOptions(pack, valuesOf(pack))) if (isOn) on.push(...(scope.changes ?? []));
  return on;
}

/**
 * `players` without the cards in `off` (a switched-off option's cards): taken out of a built seat's deck, and a precon
 * seat of a pack deck that holds one becomes the same deck as a built seat without it (`deckOf` reads a pack deck).
 * Same array when no seat holds one, so a game without such a checklist is exactly what it was. The seat keeps the list
 * it had in `ownList`.
 */
export function withoutOffCards(
  players: readonly CorePlayer[],
  off: ReadonlySet<string>,
  deckOf: (deckId: string) => StarterDeck | undefined,
  baseDeckIds: ReadonlySet<string> = new Set(),
): readonly CorePlayer[] {
  if (off.size === 0) return players;
  let changed = false;
  const next = players.map((seat): CorePlayer => {
    if ("starterDeckId" in seat) {
      // A base game starter deck always wins, as in `seatsWithPackDecks`: it never holds a pack's card anyway.
      const starter = baseDeckIds.has(seat.starterDeckId) ? undefined : deckOf(seat.starterDeckId);
      if (!starter || !starter.cards.some((line) => off.has(line.cardId as string))) return seat;
      changed = true;
      const ownList = starter.cards.flatMap((line) =>
        Array.from({ length: line.quantity }, () => line.cardId as string),
      );
      const deck = ownList.filter((id) => !off.has(id));
      return {
        identityCardId: starter.identityCardId as string,
        deck,
        ownList,
        ...(starter.aspects ? { aspects: starter.aspects as never } : {}),
        // The precon stays the seat's attribution key, as `seatsWithPackDecks` keeps it.
        deckId: seat.starterDeckId,
        deckName: starter.name as string,
        ...(seat.identityPrinting !== undefined ? { identityPrinting: seat.identityPrinting } : {}),
        ...(seat.deckLifts !== undefined ? { deckLifts: deckLiftsForDeck(seat.deckLifts, deck) ?? {} } : {}),
      };
    }
    if (!seat.deck.some((id) => off.has(id))) return seat;
    changed = true;
    const deck = seat.deck.filter((id) => !off.has(id));
    // Lifts a seat already records (a rematch, a guest's) are cut to the cards left, as `withSeatDeckLifts` cuts new ones.
    return {
      ...seat,
      deck,
      ownList: seat.ownList ?? seat.deck,
      ...(seat.deckLifts !== undefined ? { deckLifts: deckLiftsForDeck(seat.deckLifts, deck) ?? {} } : {}),
    };
  });
  return changed ? next : players;
}

/**
 * The pack with its house rule cut to what the player's `houseRuleScope` checklist leaves on (issue #1443): the
 * switched-off identities' derived printings (`x.<pack id>.<identity code>`) are dropped, with the trait additions those
 * printings cover (an identity's own `a` face and its `b` alter-ego face). An addition on any other card (an ally's
 * trait) always stays, since a replay rebuilds the pool from the installed full pack and a pool-wide change here would
 * diverge from it. The pack's own authored printings are never cut. Pure, and the pack itself when nothing is cut, so a
 * game is scoped once, when it is set up: the engine only sees the copy, and a save or replay carrying an older full
 * copy applies everything as it always did.
 */
export function scopedHouseRulePack(pack: PackRuntime, values?: Readonly<Record<string, unknown>>): PackRuntime {
  const off = houseRuleIdentitiesOff(pack, values);
  const additions = pack.houseRule?.traitAdditions;
  if (off.size === 0 || !pack.houseRule || !additions) return pack;
  const derivedOff = (printing: { readonly id: unknown; readonly identityCardId: unknown }): boolean =>
    (printing.id as string) === `x.${pack.id}.${printing.identityCardId as string}` &&
    off.has(printing.identityCardId as string);
  // Only an identity that has a derived printing is cut: an addition outside printings stays.
  const covered = new Set(
    (pack.printings ?? []).filter(derivedOff).map((printing) => printing.identityCardId as string),
  );
  if (covered.size === 0) return pack;
  return {
    ...pack,
    houseRule: {
      ...pack.houseRule,
      traitAdditions: additions.filter((addition) => !covered.has(identityCodeOf(addition.code))),
    },
    printings: (pack.printings ?? []).filter((printing) => !derivedOff(printing)),
  };
}

/** The ids of the derived printings `scopedHouseRulePack` cut from `scoped` (a seat's stored printing of one is stripped). */
export function cutHouseRulePrintings(original: PackRuntime, scoped: PackRuntime): ReadonlySet<string> {
  const kept = new Set((scoped.printings ?? []).map((printing) => printing.id as string));
  return new Set((original.printings ?? []).map((printing) => printing.id as string).filter((id) => !kept.has(id)));
}

/**
 * The derived printings of the installed house rules that a game or run must not use: those the player's checklist
 * switches off now (`valuesOf`) and, for a rule the run already carries (`carried`, by id), those its carried copy lacks,
 * whatever the settings say now (a hero switched back on later has no printing in a copy cut at signing).
 */
export function offRulePrintings(
  installed: readonly PackRuntime[],
  valuesOf: (pack: PackRuntime) => Readonly<Record<string, unknown>> | undefined,
  carried?: readonly PackRuntime[],
): ReadonlySet<string> {
  const off = new Set<string>();
  for (const pack of setupHouseRules(installed)) {
    const mine = carried?.find((one) => one.id === pack.id);
    const copy = mine ?? scopedHouseRulePack(pack, hasHouseRuleScope(pack) ? valuesOf(pack) : undefined);
    for (const id of cutHouseRulePrintings(pack, copy)) off.add(id);
  }
  return off;
}

/**
 * `seats` without an identity printing in `cut`: the deck plays its printed identity, and keeps the one it chose in
 * `ownPrinting`. Same array when none is cut.
 */
export function withoutCutPrintings(players: readonly CorePlayer[], cut: ReadonlySet<string>): readonly CorePlayer[] {
  if (cut.size === 0 || !players.some((seat) => seat.identityPrinting !== undefined && cut.has(seat.identityPrinting)))
    return players;
  return players.map((seat) => {
    if (seat.identityPrinting === undefined || !cut.has(seat.identityPrinting)) return seat;
    const { identityPrinting, ...rest } = seat;
    return "deck" in rest
      ? { ...rest, ownPrinting: rest.ownPrinting === undefined ? identityPrinting : rest.ownPrinting }
      : rest;
  });
}

/**
 * Seats with the switched-on house rules' printings stamped on every precon seat whose identity has one and that
 * has no printing yet (docs: issue #1443): a `{ starterDeckId }` seat, and a built seat whose `deckId` is a starter
 * deck's id (a room seat). A custom deck keeps the printing it stores. `starterIdentityOf` maps a deck id to its
 * precon's identity card id (undefined: not a precon). The first rule with a printing for the identity wins.
 */
export function withPreconHouseRulePrintings(
  players: readonly CorePlayer[],
  rules: readonly PackRuntime[],
  starterIdentityOf: (deckId: string) => string | undefined,
): readonly CorePlayer[] {
  if (rules.length === 0) return players;
  return players.map((seat) => {
    if (seat.identityPrinting !== undefined) return seat;
    const deckId = "starterDeckId" in seat ? seat.starterDeckId : seat.deckId;
    const identity = deckId === undefined ? undefined : starterIdentityOf(deckId);
    if (identity === undefined) return seat;
    for (const rule of rules) {
      const printing = houseRulePrintingsOf(rule).find((one) => (one.identityCardId as string) === identity);
      if (printing) return { ...seat, identityPrinting: printing.id as string };
    }
    return seat;
  });
}

/** `base` with every pack's abilities added; throws if a pack ability shadows one the game already has. */
export function depsWithPacks(base: EngineDeps, packs: readonly PackRuntime[]): EngineDeps {
  return packs.reduce((deps, pack) => gameDepsWithPack(deps, pack), base);
}

/** Every pack precon, by deck id. The first pack to name an id wins; `loadActivePacks` refuses a second one. */
export function packDecks(packs: readonly PackRuntime[]): ReadonlyMap<string, StarterDeck> {
  const decks = new Map<string, StarterDeck>();
  for (const pack of packs)
    for (const deck of pack.decks) if (!decks.has(deck.id as string)) decks.set(deck.id as string, deck);
  return decks;
}

/**
 * Seats with a pack precon's id turned into the deck it names (`@mc/cards`' scenario builders only know the base game's
 * starter decks); every other seat is untouched. `deckId` keeps the precon as the seat's attribution key. A base game
 * starter deck always wins: an id in `baseDeckIds` is never taken from a pack, so a pack cannot swap what a base precon deals.
 */
export function seatsWithPackDecks(
  players: readonly CorePlayer[],
  packs: readonly PackRuntime[],
  baseDeckIds: ReadonlySet<string> = new Set(),
): readonly CorePlayer[] {
  const decks = packDecks(packs);
  return players.map((seat) => {
    if (!("starterDeckId" in seat) || baseDeckIds.has(seat.starterDeckId)) return seat;
    const deck = decks.get(seat.starterDeckId);
    if (!deck) return seat;
    return {
      identityCardId: deck.identityCardId as string,
      aspects: deck.aspects,
      deck: deck.cards.flatMap(({ cardId, quantity }) => Array.from({ length: quantity }, () => cardId as string)),
      deckId: seat.starterDeckId,
      ...(seat.deckLifts !== undefined ? { deckLifts: seat.deckLifts } : {}),
    };
  });
}

/** The loaded packs that own a scenario id or any of the encounter set ids: how a game that picks one carries its pack. */
export function packsOwningContent(
  scenarioId: string,
  setIds: readonly string[],
  packs: readonly PackRuntime[],
): readonly PackRuntime[] {
  const wanted = new Set(setIds);
  return packs.filter(
    (pack) =>
      (pack.scenarios ?? []).some((scenario) => (scenario.id as string) === scenarioId) ||
      (pack.encounterSets ?? []).some((set) => wanted.has(set.id as string)),
  );
}

/** The packs a set of seats draws on: a pack's precon, its hero identity, or any of its cards in a built deck. */
export function packsUsedBySeats(
  players: readonly CorePlayer[],
  packs: readonly PackRuntime[],
): readonly PackRuntime[] {
  return packs.filter((pack) => {
    const codes = new Set(pack.cards.map((card) => card.id as string));
    const decks = new Set(pack.decks.map((deck) => deck.id as string));
    return players.some((seat) =>
      "starterDeckId" in seat
        ? decks.has(seat.starterDeckId)
        : codes.has(seat.identityCardId) ||
          seat.deck.some((code) => codes.has(code)) ||
          // The pack that prints the seat's chosen identity printing (issue #1186).
          (seat.identityPrinting !== undefined &&
            (pack.printings ?? []).some((printing) => (printing.id as string) === seat.identityPrinting)),
    );
  });
}

/** `used` plus every pack they need, transitively, in `loaded`'s order (a pack's requirements load before it). */
export function withRequiredPacks(
  used: readonly PackRuntime[],
  loaded: readonly PackRuntime[],
): readonly PackRuntime[] {
  const wanted = new Set(used.map((pack) => pack.id));
  const byId = new Map(loaded.map((pack) => [pack.id, pack] as const));
  for (const queue = [...wanted]; queue.length > 0;) {
    for (const id of byId.get(queue.pop()!)?.requires ?? []) {
      if (!wanted.has(id) && byId.has(id)) {
        wanted.add(id);
        queue.push(id);
      }
    }
  }
  return loaded.filter((pack) => wanted.has(pack.id));
}

/** The ids in `off` that a seat's deck holds (a precon seat of a pack deck read through `deckOf`), each once. */
export function offCardsHeldBy(
  seat: CorePlayer,
  off: ReadonlySet<string>,
  deckOf: (deckId: string) => StarterDeck | undefined,
): readonly string[] {
  if (off.size === 0) return [];
  const ids =
    "starterDeckId" in seat
      ? (deckOf(seat.starterDeckId)?.cards.map((line) => line.cardId as string) ?? [])
      : seat.deck.map((id) => id as string);
  return [...new Set(ids.filter((id) => off.has(id)))];
}
