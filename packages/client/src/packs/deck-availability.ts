/**
 * What the player's own pack settings lift for deck building (issue #1443 §1, docs/custom-content-packs.md §5.1): the
 * `deckBuilderAvailability` toggles of the loaded packs, as the engine's `DeckLiftSettings`. It is the player's OWN
 * setting: it acts in their deck builder and at their own seat, never at another player's. Pure given its inputs
 * (`deckLiftsOf`); `currentDeckLifts` reads the loaded packs and the stored values on the main thread, and gives the
 * same object while nothing changed, so a list or a cache can compare it by identity.
 */
import type { DeckCardOffer, DeckLiftSettings } from "@mc/engine";
import { packDeckLifts } from "@mc/mod-sdk/game";
import type { PackRuntime } from "./pack-runtime.js";
import { loadedPacks } from "./pack-registry.js";
import { packSettingValues } from "./pack-settings-store.js";

type LiftPack = Pick<PackRuntime, "id" | "settings" | "cards">;

const hasLiftSetting = (pack: Pick<PackRuntime, "settings">): boolean =>
  (pack.settings ?? []).some(
    (setting) => setting.kind === "toggle" && setting.effect?.kind === "deckBuilderAvailability",
  );

/** The lifts of `packs` as `valuesOf(pack)` has their settings; undefined when no pack has such a setting. */
export function deckLiftsOf<P extends LiftPack>(
  packs: readonly P[],
  valuesOf: (pack: P) => Readonly<Record<string, unknown>> | undefined,
): DeckLiftSettings | undefined {
  const lifting = packs.filter(hasLiftSetting);
  if (lifting.length === 0) return undefined;
  return packDeckLifts(lifting, Object.fromEntries(lifting.map((pack) => [pack.id, valuesOf(pack)] as const)));
}

let held:
  | { readonly packs: readonly PackRuntime[]; readonly values: string; readonly lifts: DeckLiftSettings | undefined }
  | undefined;

/** The loaded packs' lifts as the player has the settings now: the same object until a pack or a value changes. */
export function currentDeckLifts(): DeckLiftSettings | undefined {
  const packs = loadedPacks();
  const lifting = packs.filter(hasLiftSetting);
  const values = JSON.stringify(lifting.map((pack) => [pack.id, packSettingValues(pack.id, pack)]));
  if (held?.packs === packs && held.values === values) return held.lifts;
  const lifts = deckLiftsOf(packs, (pack) => packSettingValues(pack.id, pack));
  // A changed pack list with the same lifts keeps the old object, so a cache keyed on it holds.
  const same = held !== undefined && JSON.stringify(held.lifts ?? null) === JSON.stringify(lifts ?? null);
  held = { packs, values, lifts: same ? held!.lifts : lifts };
  return held.lifts;
}

/** What the engine's per-card deck questions read: the switched-on lifts, and the campaign the deck is built for. */
export function cardOfferOf(lifts: DeckLiftSettings | undefined, campaignId?: string): DeckCardOffer | undefined {
  if (!lifts?.on && campaignId === undefined) return undefined;
  return { ...(lifts?.on ? { lifts: lifts.on } : {}), ...(campaignId !== undefined ? { campaignId } : {}) };
}

/** Every lift the packs' settings could ever give, as if each `deckBuilderAvailability` toggle were on. */
export function maxDeckLifts(packs: readonly LiftPack[]): DeckLiftSettings | undefined {
  const values: Record<string, Record<string, boolean>> = {};
  for (const pack of packs)
    for (const setting of pack.settings ?? [])
      if (setting.kind === "toggle" && setting.effect?.kind === "deckBuilderAvailability")
        (values[pack.id] ??= {})[setting.id] = true;
  return deckLiftsOf(packs, (pack) => values[pack.id]);
}

/**
 * Lifts that came from another device (a guest's seat in a room) cut to what a loaded pack's own settings could grant:
 * the engine accepts a lift on any card id, so a guest could otherwise lift an official card's limit. A card or limit
 * `max` does not know is dropped; nothing left: undefined.
 */
export function clampDeckLifts(
  lifts: DeckLiftSettings | undefined,
  max: DeckLiftSettings | undefined,
): DeckLiftSettings | undefined {
  if (!lifts) return undefined;
  const allowed = max?.on ?? {};
  const cut = (half: DeckLiftSettings["on"]): DeckLiftSettings["on"] => {
    const kept = Object.entries(half ?? {}).flatMap(([cardId, kinds]) => {
      const may = Object.hasOwn(allowed, cardId) ? allowed[cardId]! : [];
      const some = kinds.filter((kind) => may.includes(kind));
      return some.length > 0 ? [[cardId, some] as const] : [];
    });
    return kept.length > 0 ? Object.fromEntries(kept) : undefined;
  };
  const on = cut(lifts.on);
  const off = cut(lifts.off);
  return on || off ? { ...(on ? { on } : {}), ...(off ? { off } : {}) } : undefined;
}
