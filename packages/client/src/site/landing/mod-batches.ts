/**
 * The Mod Store's packs grouped by the batch they shipped in, newest batch first, for the landing page's Mod Store
 * section. A batch has the owner's poster and the store ids of its packs. A store pack in no batch's list is newer than
 * all of them, so it joins the newest batch. A batch may also list packs announced before the store lists them; each
 * shows with its own cover until a store pack of the same kind and name, outside the older batches, takes its place,
 * and never again once such a pack has been withdrawn from the store.
 */

/** What the page shows of a pack: a store pack, or an announced one. */
export interface BatchMod {
  readonly id: string;
  readonly kind: string;
  readonly name: string;
  readonly creator: string;
  readonly summary?: string;
  readonly thumbnail?: string;
  /** Announced, not in the store yet. */
  readonly soon?: boolean;
}

/** One of a batch's headline numbers, as its poster shows them: a value and the landing text key of its label. */
export interface BatchStat {
  readonly value: string;
  readonly label: string;
}

/** A campaign that ships in a batch: its box art leads its scenario packs, in play order. */
export interface BatchCampaign {
  /** Landing text key of the campaign's name. */
  readonly name: string;
  readonly creator: string;
  /** The campaign box's art, a bundled asset URL. */
  readonly box: string;
  /** Store ids of the campaign's scenario packs, in play order. */
  readonly ids: readonly string[];
}

export interface ModBatch {
  readonly number: number;
  /** Landing text key of the batch's name, if it has one. */
  readonly title?: string;
  /** The batch's poster, a bundled asset URL. */
  readonly poster: string;
  /** The poster's headline numbers. */
  readonly stats: readonly BatchStat[];
  /** Landing text key of who brought the batch to the store, if the page credits someone. */
  readonly curator?: string;
  /** Store ids of the batch's packs. */
  readonly ids: readonly string[];
  /** Packs announced for the batch before the store lists them. */
  readonly announced: readonly BatchMod[];
  readonly campaign?: BatchCampaign;
}

export interface BatchGroup {
  readonly batch: ModBatch;
  readonly mods: readonly BatchMod[];
}

const sameKey = (mod: Pick<BatchMod, "kind" | "name">) => `${mod.kind}|${mod.name.trim().toLowerCase()}`;

/** By kind, then in the order the batch lists its packs (its poster's), then by name for the packs it doesn't list. */
const inBatchOrder = (ids: readonly string[]) => {
  const place = (mod: BatchMod) => (ids.includes(mod.id) ? ids.indexOf(mod.id) : ids.length);
  return (a: BatchMod, b: BatchMod) =>
    a.kind.localeCompare(b.kind) || place(a) - place(b) || a.name.localeCompare(b.name);
};

/**
 * Groups `mods` into `batches` (any order in, newest batch first out). `withdrawn` are the store's withdrawn packs: one
 * that would have taken an announced pack's place keeps that announcement hidden.
 */
export function groupByBatch(
  mods: readonly BatchMod[],
  batches: readonly ModBatch[],
  withdrawn: readonly Pick<BatchMod, "id" | "kind" | "name">[] = [],
): BatchGroup[] {
  const ordered = [...batches].sort((a, b) => b.number - a.number);
  const newest = ordered[0];
  if (!newest) return [];
  const listed = new Map<number, BatchMod[]>(ordered.map((batch) => [batch.number, []]));
  for (const mod of mods) {
    const home = ordered.find((batch) => batch.ids.includes(mod.id)) ?? newest;
    listed.get(home.number)!.push(mod);
  }
  const gone = new Map<number, string[]>(ordered.map((batch) => [batch.number, []]));
  for (const pack of withdrawn) {
    const home = ordered.find((batch) => batch.ids.includes(pack.id)) ?? newest;
    gone.get(home.number)!.push(sameKey(pack));
  }
  return ordered.map((batch) => {
    const own = listed.get(batch.number)!;
    // An announced pack shows until a store pack outside the older batches' lists has its kind and name, listed or
    // withdrawn.
    const inStore = new Set([...own.map(sameKey), ...gone.get(batch.number)!]);
    const waiting = batch.announced.filter((mod) => !inStore.has(sameKey(mod)));
    return { batch, mods: [...own, ...waiting].sort(inBatchOrder(batch.ids)) };
  });
}

/** A run of a batch's packs under one heading: a kind of pack, or the batch's campaign. */
export interface Shelf {
  /** A pack kind, or `campaign`. */
  readonly key: string;
  readonly mods: readonly BatchMod[];
}

/** The order shelves show in; kinds not listed follow, by name. */
const SHELF_ORDER = ["hero", "campaign", "scenario", "modular", "house-rule", "player-cards", "art"];

const shelfRank = (key: string) => {
  const i = SHELF_ORDER.indexOf(key);
  return i === -1 ? SHELF_ORDER.length : i;
};

/**
 * Splits one batch's packs into shelves by kind, with the campaign's scenario packs on a shelf of their own in play
 * order. Empty shelves are left out, so a campaign whose packs the store doesn't list yet has none.
 */
export function shelvesOf(mods: readonly BatchMod[], campaign?: Pick<BatchCampaign, "ids">): Shelf[] {
  const shelves = new Map<string, BatchMod[]>();
  for (const mod of mods) {
    const key = campaign?.ids.includes(mod.id) ? "campaign" : mod.kind;
    if (!shelves.has(key)) shelves.set(key, []);
    shelves.get(key)!.push(mod);
  }
  const inPlay = shelves.get("campaign");
  if (inPlay && campaign) inPlay.sort((a, b) => campaign.ids.indexOf(a.id) - campaign.ids.indexOf(b.id));
  return [...shelves]
    .map(([key, list]) => ({ key, mods: list }))
    .sort((a, b) => shelfRank(a.key) - shelfRank(b.key) || a.key.localeCompare(b.key));
}

/**
 * A campaign scenario pack's name as its shelf shows it: "FF Campaign 3: Annihilus (+ Baxter Building modular)" reads
 * "3 · Annihilus", with "+ Baxter Building modular" as a note. A name without the campaign prefix shows as it is.
 */
export function campaignPartName(name: string): { readonly name: string; readonly note?: string } {
  const numbered = /^.*?\bcampaign\s+(\d+)\s*:\s*(.+)$/i.exec(name.trim());
  const rest = numbered ? numbered[2]! : name.trim();
  const extra = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(rest);
  const title = extra ? extra[1]! : rest;
  const shown = numbered ? `${numbered[1]} · ${title}` : title;
  return extra ? { name: shown, note: extra[2]! } : { name: shown };
}
