/**
 * "My packs only" (issue #1302): one switch, kept on this device, that every screen listing heroes, scenarios or cards
 * reads (the deck builder's pool and hero picker, Decks & Collection, Scenario select, Take your seats). On, each of
 * them lists only what the player has unlocked, pack by pack (`progression/pack-locks.ts`); Free picks in Settings ▸
 * Unlocks is how a player opens exactly the packs they own. It only hides rows: nothing it hides becomes any less
 * playable, and a locked row a screen still has selected stays where it is.
 *
 * With everything unlocked there is nothing to hide: the switch reads as off and its chip is dimmed with the reason.
 */
import type { AnyCard, Scenario } from "@mc/content";
import { currentHeroShelfPacks, currentPool, currentPoolKey, currentScenarios } from "../content/pool.js";
import { t } from "../i18n/translate.js";
import type { CommunityDeckGate } from "../view/community-decks-model.js";
import type { PoolFilter } from "../view/deck-builder-model.js";
import { lockedPackCodes, type LockablePack } from "./pack-locks.js";
import { unlocks } from "./progression.js";
import type { Unlocks } from "./unlocks.js";

/** The stored switch. */
export const MY_PACKS_KEY = "mc-my-packs-only";

type PrefStorage = Pick<Storage, "getItem" | "setItem">;

const browserStorage = (): PrefStorage | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

/**
 * The switch as last set in this page, read while the device's storage can't be read or written (private mode, a full
 * quota): every screen then still agrees on it, and it holds until the page reloads.
 */
let lastSet: boolean | null = null;
/** The last write to storage failed, so storage holds an older value than `lastSet`. */
let writeFailed = false;

/** What the player chose, whether or not anything is locked right now. Off by default. */
export function myPacksPref(storage: PrefStorage | null = browserStorage()): boolean {
  if (writeFailed || !storage) return lastSet ?? false;
  try {
    return storage.getItem(MY_PACKS_KEY) === "1";
  } catch {
    return lastSet ?? false;
  }
}

export function setMyPacksPref(on: boolean, storage: PrefStorage | null = browserStorage()): void {
  lastSet = on;
  try {
    if (!storage) throw new Error("no storage");
    storage.setItem(MY_PACKS_KEY, on ? "1" : "0");
    writeFailed = false;
  } catch {
    writeFailed = true;
  }
}

/** Everything is open (Unlock everything, or `?unlock=all`): the switch has nothing to hide. */
export const everythingOpenNow = (): boolean => unlocks().everything;

/** The switch is on and something is still locked: screens hide what isn't unlocked. */
export const onlyMyPacks = (): boolean => myPacksPref() && !everythingOpenNow();

/** Whether a screen hides `identityId`'s hero (and its decks) now. A roster reads `on` once per build and passes it. */
export const heroHiddenNow = (identityId: string, on: boolean = onlyMyPacks()): boolean =>
  on && unlocks().heroLock(identityId) !== null;

/** Whether a screen hides `scenario` now. */
export const scenarioHiddenNow = (scenario: Pick<Scenario, "id" | "packCode">, on: boolean = onlyMyPacks()): boolean =>
  on && unlocks().scenarioLock(scenario) !== null;

/** The "My packs" chip a filter row shows: on while it hides, dimmed with the reason while everything is open. */
export interface MyPacksChip {
  readonly id: string;
  readonly label: string;
  readonly selected: boolean;
  readonly disabled?: string;
}

export function myPacksChipOf(id: string): MyPacksChip {
  const open = everythingOpenNow();
  return {
    id,
    label: t("filters.myPacks"),
    selected: !open && myPacksPref(),
    ...(open ? { disabled: t("deckBuilder.lockedAllOpen") } : {}),
  };
}

/** A press on a "My packs" chip: flips the switch, unless everything is open (the chip is dimmed then). */
export function toggleMyPacks(): void {
  if (everythingOpenNow()) return;
  setMyPacksPref(!myPacksPref());
}

let lockedMemo: { readonly unlocks: Unlocks; readonly pool: string; readonly codes: readonly string[] } | null = null;

/** The packs the switch hides now, by `Pack.code`, over the whole current pool; none while it is off. */
export function lockedPackCodesNow(): readonly string[] {
  return onlyMyPacks() ? lockedPackCodesOfPool() : [];
}

/** The packs still locked now, by `Pack.code`, over the whole current pool, whatever the switch says. */
export function lockedPackCodesOfPool(): readonly string[] {
  const now = unlocks();
  const pool = currentPoolKey();
  if (lockedMemo?.unlocks !== now || lockedMemo.pool !== pool) {
    const cards = currentPool();
    const heroes = cards.filter((card) => card.type === "hero_identity");
    const scenarios = currentScenarios();
    lockedMemo = {
      unlocks: now,
      pool,
      codes: lockedPackCodes(now, lockablePacksOf(cards, scenarios), heroes, scenarios),
    };
  }
  return lockedMemo.codes;
}

/**
 * What shuts a player card now: its wave, or under Free picks its pack, since no win opens anything then (issue #1833).
 * Null when it may be used.
 */
export function cardLockNow(card: AnyCard): string | null {
  const now = unlocks();
  if (!now.switchesDecide) return now.waveLock(card.cycleId as string | undefined);
  return lockedPackCodesOfPool().includes(card.setCode as string) ? t("unlock.switchedOffShort") : null;
}

/** What the community decks are judged by (`view/community-decks-model.ts`). */
export function communityDeckGateNow(): CommunityDeckGate {
  const now = unlocks();
  return {
    heroLock: (id) => now.heroLock(id),
    waveLock: (cycleId) => now.waveLock(cycleId),
    cardLock: cardLockNow,
  };
}

/**
 * Every pack the pool's cards and scenarios come from: the hero shelf's packs first, then any other pack a card or a
 * scenario names (an installed pack with a scenario and player cards but no precon deck has no shelf entry).
 */
function lockablePacksOf(cards: readonly AnyCard[], scenarios: readonly Scenario[]): readonly LockablePack[] {
  const packs = new Map<string, LockablePack>();
  for (const pack of currentHeroShelfPacks()) packs.set(pack.code, pack);
  for (const card of cards) {
    const code = card.setCode as string;
    if (code && !packs.has(code)) packs.set(code, { code, cycleId: (card.cycleId as string) ?? "" });
  }
  for (const scenario of scenarios) {
    const code = scenario.packCode as string;
    if (code && !packs.has(code)) packs.set(code, { code, cycleId: "" });
  }
  return [...packs.values()];
}

/** `filter` narrowed by the switch for a pool the worker lists: unchanged while it is off. */
export function withMyPacks(filter: PoolFilter): PoolFilter {
  const codes = lockedPackCodesNow();
  return codes.length > 0 ? { ...filter, hideLocked: true, lockedPackCodes: codes } : filter;
}
