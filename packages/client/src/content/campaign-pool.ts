/**
 * The card pool the campaign screens read (#978): the app's pool as it is now (`currentPool`: the base game plus every
 * loaded pack), with the open run's packs swapped in (`poolWithRunPacks`: the run's own copies win, and an
 * installed version's newer cards are left out). The open run is the latest one started, loaded or written. A run whose
 * custom hero's pack was updated or removed names, draws and checks the cards its games are dealt, as its choices do
 * (`CampaignService`'s `#depsFor`).
 */
import type { AnyCard } from "@mc/content";
import { openRunPacksNow, packsClashingWithRun, poolWithRunPacks } from "../campaign/run-packs.js";
import { loadedPacks } from "../packs/pack-registry.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import { currentCardsById, currentDeps, currentPool, poolViewOfPacks, type PoolView } from "./pool.js";

interface CampaignPoolView {
  readonly base: readonly AnyCard[];
  readonly run: readonly unknown[];
  readonly packs: readonly PackRuntime[];
  readonly cards: readonly AnyCard[];
  readonly cardsById: ReadonlyMap<string, AnyCard>;
  /** `packs`, with only the run's own house rules. */
  readonly played: readonly PackRuntime[];
}

let view: CampaignPoolView | undefined;

function campaignPoolView(): CampaignPoolView {
  const base = currentPool();
  const run = openRunPacksNow();
  if (view && view.base === base && view.run === run) return view;
  // The deck editor never offers a card of an installed pack that clashes with the run's copies (#978).
  const loaded = loadedPacks();
  const clashing = packsClashingWithRun(loaded, run);
  const cards = poolWithRunPacks(base, run, clashing);
  const carried = new Set(run.map((pack) => pack.id));
  const packs =
    run.length === 0 ? loaded : [...run, ...loaded.filter((pack) => !carried.has(pack.id) && !clashing.has(pack.id))];
  const cardsById =
    cards === base ? currentCardsById() : new Map(cards.map((card) => [card.id as string, card] as const));
  const played = packs.map((pack) => {
    const { houseRule: _unsigned, ...rest } = pack;
    return run.includes(pack) ? pack : rest;
  });
  view = { base, run, packs, cards, cardsById, played };
  return view;
}

/** Every card a campaign screen may name or offer. The same array until the loaded packs or the open run change. */
export const campaignPool = (): readonly AnyCard[] => campaignPoolView().cards;

/** The packs `campaignPool()` is made of: the open run's own copies, then the loaded ones it neither carries nor clashes with. */
export const campaignPacks = (): readonly PackRuntime[] => campaignPoolView().packs;

/** `campaignPool()`'s cards and their abilities as the run's games deal them: its house rules' traits are on its heroes. */
export const campaignPlayedPool = (): Pick<PoolView, "cardsById" | "deps"> =>
  openRunPacksNow().length === 0
    ? { cardsById: currentCardsById(), deps: currentDeps() }
    : poolViewOfPacks(campaignPoolView().played);

/** `campaignPool()` by card id. */
export const campaignCardsById = (): ReadonlyMap<string, AnyCard> => campaignPoolView().cardsById;
