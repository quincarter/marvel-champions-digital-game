import type { CorePlayer } from "@mc/cards";
import type { SessionConfig } from "../engine/host.js";
import type { SetupHouseRule } from "../view/setup-options.js";
import { additionsOutsidePrintings } from "@mc/content";
import { POOL_STARTER_DECKS, currentStarterDecks } from "../content/pool.js";
import { deckLiftsForDeck, type DeckLiftSettings } from "@mc/engine";
import { deckLiftsOf } from "./deck-availability.js";
import { loadedPacks } from "./pack-registry.js";
import {
  cutHouseRulePrintings,
  enabledModeChanges,
  hasHouseRuleScope,
  offCardsHeldBy,
  offRuleCards,
  offRulePrintings,
  packDecks,
  packEnablingMode,
  packsOwningContent,
  packsUsedBySeats,
  scopedHouseRulePack,
  setupHouseRules,
  withoutCutPrintings,
  withoutOffCards,
  withPreconHouseRulePrintings,
  withRequiredPacks,
  type PackRuntime,
} from "./pack-runtime.js";
import { packSettingValues, type PackSettingValues } from "./pack-settings-store.js";

/**
 * `config` with the loaded packs its seats draw on, and every pack those need (`requires.packs`), attached as
 * `SessionConfig.packs`: how a pack reaches the engine worker. Whatever `packs` the config carried is dropped and
 * re-attached from what is loaded now, so Play Again and any other new game get the installed version, not the old
 * game's copy (`resume` and `rewindTo` never come through here: they keep the stored packs). The exception is a
 * campaign node: its config carries the run's own embedded packs (`CampaignService.launchConfig`), and those win, so an
 * update or removal of the pack never changes a run. A config that uses no pack carries none, so a base-game game's
 * config and saves are exactly what they were.
 *
 * The house rules the setup switched on (`SessionConfig.houseRules`, docs/custom-content-packs.md §11.11) ride the same
 * way: each one still installed and loaded is embedded, and `houseRules` keeps only those, so the save says what the
 * game was played with and a resume needs nothing installed.
 *
 * A house rule's `houseRuleScope` checklist (issue #1443) is read once, here, and cuts the embedded copy to the
 * switched-on identities (`scopedHouseRulePack`): the engine only sees the cut copy, so a save and a replay play as
 * set up. A seat whose deck stored a printing of a switched-off identity plays the printed one (the host's choice wins),
 * and a precon seat of one is not given the rule's printing. `valuesOf` reads a pack's setting values (the player's
 * saved ones by default). The cards a checklist's options name (`scope.cards`) are taken out of every seat's deck when
 * their option is off, by the same values, so the game is dealt the host's way.
 */
export function withLoadedPacks(
  config: SessionConfig,
  valuesOf: (pack: PackRuntime) => PackSettingValues = (pack) => packSettingValues(pack.id, pack),
): SessionConfig {
  // A campaign node keeps the packs its run carries.
  if (config.campaign && (config.packs?.length ?? 0) > 0) return config;
  const { packs: _old, houseRules: chosen, players: seatsAsAsked, ...restOfConfig } = config;
  const loaded = loadedPacks();
  const scoped = new Map(
    setupHouseRules(loaded).map(
      (pack) => [pack, scopedHouseRulePack(pack, hasHouseRuleScope(pack) ? valuesOf(pack) : undefined)] as const,
    ),
  );
  const cut = new Set<string>();
  for (const [pack, copy] of scoped) for (const id of cutHouseRulePrintings(pack, copy)) cut.add(id);
  // A checklist's switched-off cards (the host's values) leave every seat's deck, a precon's included (issue #1443).
  const decks = packDecks(loaded);
  const baseDecks = new Set(POOL_STARTER_DECKS.map((deck) => deck.id as string));
  const seats = withoutOffCards(
    withoutCutPrintings(seatsAsAsked, cut),
    offRuleCards(loaded, valuesOf),
    (id) => decks.get(id),
    baseDecks,
  );
  // A rule with nothing left on (every identity switched off) plays as off.
  const rules = setupHouseRules(loaded)
    .filter((pack) => chosen?.includes(pack.id))
    .map((pack) => scoped.get(pack) ?? pack)
    .filter((pack) => (pack.houseRule?.traitAdditions?.length ?? 0) > 0);
  // The seats' packs, and the packs that own the chosen scenario or any chosen modular set (a base scenario with a
  // pack's modular set carries that pack too), so a save, a rewind and a replay need nothing installed.
  // A rule that is on makes the precon seats play its printing (issue #1443); a custom deck plays what it stores.
  const starterIdentities = new Map(
    currentStarterDecks().map((deck) => [deck.id as string, deck.identityCardId as string]),
  );
  const players = withSeatDeckLifts(
    withPreconHouseRulePrintings(seats, rules, (id) => starterIdentities.get(id)),
    config.guided ? undefined : deckLiftsOf(loaded, valuesOf),
    (id) => currentStarterDecks().find((deck) => (deck.id as string) === id),
  );
  const rest = { ...restOfConfig, players };
  const owners = packsOwningContent(
    config.scenarioId,
    [
      ...(config.modularSetIds ?? []),
      ...(config.extraModularSetIds ?? []),
      ...(config.houseModularSetIds ?? []),
      ...(config.nemesisModularSetIds ?? []),
    ],
    loaded,
  );
  const wanted = new Set([...packsUsedBySeats(players, loaded), ...owners]);
  for (const rule of rules) wanted.add(loaded.find((pack) => pack.id === rule.id) ?? rule);
  const used = withRequiredPacks(
    loaded.filter((pack) => wanted.has(pack)),
    loaded,
  ).map((pack) => {
    const copy = scoped.get(pack) ?? pack;
    return rules.includes(copy) ? copy : onlyItsPrintings(copy);
  });
  const withRules = rules.length > 0 ? { ...rest, houseRules: rules.map((pack) => pack.id) } : rest;
  return used.length > 0 ? { ...withRules, packs: used } : withRules;
}

/**
 * Each seat given the player's own deck builder lifts for its deck (issue #1443 §1, `PlayerSetup.deckLifts`), so the game
 * records what the setting said when it was set up and a resume or replay never reads a live setting. A seat that already
 * carries `deckLifts` (a rematch's recorded config, an online guest's own) keeps them. A seat with nothing to lift gets
 * `{}` once any pack has such a setting, which marks it as settled, so a Play again does not read the setting twice.
 * Nothing to read (`lifts` undefined: no pack with the setting, or a guided run): the seats are returned untouched.
 */
export function withSeatDeckLifts(
  players: readonly CorePlayer[],
  lifts: DeckLiftSettings | undefined,
  starterDeck: (
    id: string,
  ) => { readonly cards: readonly { readonly cardId: unknown; readonly quantity: number }[] } | undefined,
): readonly CorePlayer[] {
  if (!lifts) return players;
  return players.map((seat) => {
    if (seat.deckLifts !== undefined) return seat;
    const cardIds =
      "deck" in seat ? seat.deck : (starterDeck(seat.starterDeckId)?.cards.map((line) => String(line.cardId)) ?? []);
    return { ...seat, deckLifts: deckLiftsForDeck(lifts, cardIds) ?? {} };
  });
}

/**
 * The loaded packs with each house rule cut to what its `houseRuleScope` checklist leaves on, as the player has it now
 * (issue #1443): what the deck builder offers a hero as a printing. Main thread only, like `loadedPacks`.
 */
export function scopedLoadedPacks(
  valuesOf: (pack: PackRuntime) => PackSettingValues = (pack) => packSettingValues(pack.id, pack),
): readonly PackRuntime[] {
  return loadedPacks().map((pack) => scopedHouseRulePack(pack, hasHouseRuleScope(pack) ? valuesOf(pack) : undefined));
}

/**
 * The ids of the derived printings the deck builder must not offer now (`offRulePrintings` over the loaded packs): the
 * player's checklists, and for a run (`carried`) what its copies lack. Only packs with a `houseRuleScope` or a carried
 * copy are looked at, so nothing reads the settings store for the rest.
 */
export function switchedOffRulePrintings(
  valuesOf: (pack: PackRuntime) => PackSettingValues = (pack) => packSettingValues(pack.id, pack),
  carried?: readonly PackRuntime[],
): ReadonlySet<string> {
  return offRulePrintings(loadedPacks(), valuesOf, carried);
}

/**
 * The pack cards the deck builder must not offer now: the ones a `houseRuleScope` checklist's switched-off options name,
 * by the player's own values (a campaign's deck edit too). Empty for nearly every pack.
 */
export function switchedOffRuleCards(
  valuesOf: (pack: PackRuntime) => PackSettingValues = (pack) => packSettingValues(pack.id, pack),
): ReadonlySet<string> {
  return offRuleCards(loadedPacks(), valuesOf);
}

/**
 * `players` as a game deals them, in `withLoadedPacks`' order: the cards the player's checklists switch off taken out of
 * every seat's deck, a pack precon's included, then each seat given the player's deck builder lifts cut to the deck left
 * (`withSeatDeckLifts`), so a screen judges a lifted deck as the game will. Same array when nothing is switched off and
 * no pack has a lift setting.
 * Never used for a guided game: it always stamps the player's lifts, which `withLoadedPacks` leaves off a guided run.
 */
export function playersAsDealt(
  players: readonly CorePlayer[],
  valuesOf: (pack: PackRuntime) => PackSettingValues = (pack) => packSettingValues(pack.id, pack),
): readonly CorePlayer[] {
  const loaded = loadedPacks();
  const decks = packDecks(loaded);
  const base = new Set(POOL_STARTER_DECKS.map((deck) => deck.id as string));
  const dealt = withoutOffCards(players, offRuleCards(loaded, valuesOf), (id) => decks.get(id), base);
  return withSeatDeckLifts(dealt, deckLiftsOf(loaded, valuesOf), (id) =>
    currentStarterDecks().find((deck) => (deck.id as string) === id),
  );
}

/** The switched-off cards one seat's deck holds, by id (a pack precon read through the loaded packs). */
export function switchedOffCardsHeldBy(
  seat: CorePlayer,
  valuesOf: (pack: PackRuntime) => PackSettingValues = (pack) => packSettingValues(pack.id, pack),
): readonly string[] {
  const loaded = loadedPacks();
  const decks = packDecks(loaded);
  return offCardsHeldBy(seat, offRuleCards(loaded, valuesOf), (id) => decks.get(id));
}

/**
 * The Balanced optional changes the player's GMW Fixes checklist has switched on: the starting choice of the run-start
 * prompt (issue #1443, `scope.changes`). Empty without the pack, or with every option off (the pack's own default).
 */
export function balancedChangeDefaults(
  valuesOf: (pack: PackRuntime) => PackSettingValues = (pack) => packSettingValues(pack.id, pack),
): readonly string[] {
  return enabledModeChanges(loadedPacks(), "balanced", valuesOf);
}

/** The installed house rules Table setup offers as toggles (`setupHouseRules`): loaded packs that add traits. */
export function installedSetupHouseRules(): readonly SetupHouseRule[] {
  return setupHouseRules(loadedPacks()).map((pack) => ({
    id: pack.id,
    name: pack.name,
    description: pack.houseRule?.description ?? "",
  }));
}

/** Whether a house-rule pack that enables the Balanced campaign option (GMW Fixes) is installed and loaded. */
export function balancedModInstalled(): boolean {
  return packEnablingMode(loadedPacks(), "balanced") !== undefined;
}

/**
 * A house-rule pack carried only for a printing a custom deck chose (its rule is off): its trait additions cut down to
 * the ones a printing covers, which the pool never applies pool-wide, so nothing outside the printing reaches the game.
 * `houseRule` stays on the copy. Any other pack is returned as is.
 */
export function onlyItsPrintings(pack: PackRuntime): PackRuntime {
  const additions = pack.houseRule?.traitAdditions;
  if (!pack.houseRule || !additions || setupHouseRules([pack]).length === 0) return pack;
  const outside = additionsOutsidePrintings(pack.id, additions, pack.printings ?? []);
  if (outside.length === 0) return pack;
  return {
    ...pack,
    houseRule: { ...pack.houseRule, traitAdditions: additions.filter((one) => !outside.includes(one)) },
  };
}
