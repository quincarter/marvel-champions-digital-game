/**
 * Loading the installed custom packs into the running app (docs/custom-content-packs.md §7.4): every pack in the
 * `PackStore` is read, validated (in a worker) and, if it passes, added to the loaded set that `content/pool.ts`'s
 * `currentPool()` and a new game's `SessionConfig.packs` read. A pack that is damaged, fails validation, needs a newer
 * app or needs a pack that is not loaded is skipped with a reason the Mod Store can show; it never blocks the others or
 * the app. A withdrawn pack stays loaded: withdrawal only hides it from the store, it stays playable (§11.4).
 *
 * Call `refreshActivePacks()` at boot (not awaited) and after an install, update or remove.
 */
import type { PackManifest } from "@mc/content";
import { IdbPackStore, type InstalledPack, type PackStorage } from "./pack-store.js";
import { LOAD_IDLE_MS, loadInWorker, spawnLoadWorker } from "./load-client.js";
import type { PackLoadResult, PackWait, RequiredPackContent } from "./pack-load.js";
import { setLoadedPacks } from "./pack-registry.js";
import type { PackRuntime } from "./pack-runtime.js";
import { POOL_STARTER_DECKS } from "../content/pool.js";
import { setPackArt } from "../art/pack-art.js";

export interface ActivePackStatus {
  readonly id: string;
  readonly version: string;
  readonly name: string;
  readonly loaded: boolean;
  /** Why a pack was skipped; undefined when it loaded. */
  readonly reason?: string;
  /** Set when a skipped pack is fine in itself and only waits for something else; absent when it is the pack's own fault. */
  readonly waitsFor?: PackWait;
  /** Things worth telling the player about a pack that did load (a precon dropped because its id is a base game deck's). */
  readonly notes?: readonly string[];
}

/** Loads one pack's files; replaceable so a test can fail it or run it in-thread. */
export type PackLoader = (
  manifest: PackManifest,
  files: ReadonlyMap<string, Uint8Array>,
  required: RequiredPackContent,
  /** Reads the pack's files again, for a loader that handed the first set away and then needs them back. */
  reread?: () => Promise<ReadonlyMap<string, Uint8Array> | string>,
) => Promise<PackLoadResult>;

const defaultLoader: PackLoader = (manifest, files, required, reread) =>
  loadInWorker(manifest, files, required, spawnLoadWorker, LOAD_IDLE_MS, reread);

let statuses: readonly ActivePackStatus[] = [];
const listeners = new Set<(statuses: readonly ActivePackStatus[]) => void>();
let generation = 0;
let sharedStore: PackStorage | undefined;

/** The app's one pack store: the Mod Store installs and removes through it, so its cached blob URLs are revoked on the same instance the art reads from. */
export function sharedPackStore(): PackStorage {
  sharedStore ??= new IdbPackStore();
  return sharedStore;
}

/** The outcome of the last load, one entry per installed pack. */
export function activePackStatuses(): readonly ActivePackStatus[] {
  return statuses;
}

/** Calls `listener` after each load finishes; returns the unsubscribe. */
export function onActivePackStatuses(listener: (statuses: readonly ActivePackStatus[]) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

async function readFiles(store: PackStorage, pack: InstalledPack): Promise<ReadonlyMap<string, Uint8Array> | string> {
  const files = new Map<string, Uint8Array>();
  for (const entry of pack.manifest.files) {
    try {
      const blob = await store.fileBlob(pack.id, entry.path);
      if (!blob) return `${entry.path} is missing from the store`;
      files.set(entry.path, new Uint8Array(await blob.arrayBuffer()));
    } catch (error) {
      // One pack's unreadable file skips that pack only; the others still load.
      return `${entry.path} could not be read (${error instanceof Error ? error.message : String(error)})`;
    }
  }
  return files;
}

/**
 * The packs already read and checked this app run, per store and loader, by `loadKeyOf`: a load reads and checks only the
 * packs that changed since (issue #1363). Checking a pack reads every one of its files back out of the store and hashes
 * each in `validatePack`; doing that for every installed pack after each install held the Mod Store's buttons for about
 * 30 seconds on a phone with 33 packs, and twice per pack for Update all. The first load of a run (the app starting)
 * still checks every pack. A check in flight is shared, so two loads started together (an install's refresh and its load
 * check) check the new pack once. Only a pack that loaded is kept: one that failed is tried again next time.
 */
const checked = new WeakMap<PackStorage, WeakMap<PackLoader, Map<string, Promise<PackLoadResult>>>>();

function checkedFor(store: PackStorage, load: PackLoader): Map<string, Promise<PackLoadResult>> {
  let byLoader = checked.get(store);
  if (!byLoader) checked.set(store, (byLoader = new WeakMap()));
  let byKey = byLoader.get(load);
  if (!byKey) byLoader.set(load, (byKey = new Map()));
  return byKey;
}

/**
 * What a pack's check depends on: its own install (id, version, when it was stored and the zip it came from) and, since
 * its check reads their content, the same for every pack it needs, all the way down. A reinstall or update of the pack or
 * of anything it needs makes a new key; a missing needed pack is part of the key too.
 */
export function loadKeyOf(
  pack: InstalledPack,
  byId: ReadonlyMap<string, InstalledPack>,
  seen: Set<string> = new Set(),
): string {
  const own = `${pack.id}@${pack.version}@${pack.installedAt}@${pack.source?.zipSha256 ?? ""}`;
  if (seen.has(pack.id)) return own;
  seen.add(pack.id);
  const needs = (pack.manifest.requires?.packs ?? []).map((id) => {
    const need = byId.get(id);
    return need ? loadKeyOf(need, byId, new Set(seen)) : `${id}@-`;
  });
  return needs.length === 0 ? own : `${own}[${needs.join(",")}]`;
}

/**
 * Loads every installed pack from `store` and replaces the app's loaded set with the ones that pass. Packs are tried in
 * install order, and a pack that lists `requires.packs` is retried after the others, so it loads after what it needs.
 * Resolves to the status of each pack. A newer call supersedes an older one still running: only the newest call's
 * result is applied.
 */
export function loadActivePacks(
  store: PackStorage,
  load: PackLoader = defaultLoader,
): Promise<readonly ActivePackStatus[]> {
  const run = loadActivePacksNow(store, load);
  newestLoad = run;
  return run;
}

/** The newest load started, which is the one whose result is applied: a check that was overtaken waits on it. */
let newestLoad: Promise<readonly ActivePackStatus[]> | null = null;

async function loadActivePacksNow(store: PackStorage, load: PackLoader): Promise<readonly ActivePackStatus[]> {
  const mine = ++generation;
  let installed: InstalledPack[];
  try {
    installed = (await store.list()).sort((a, b) => a.installedAt.localeCompare(b.installedAt));
  } catch {
    installed = [];
  }
  const byId = new Map(installed.map((pack) => [pack.id, pack]));
  const cache = checkedFor(store, load);
  const keys = new Set<string>();
  const loaded = new Map<string, PackRuntime>();
  const skipped = new Map<string, Pick<ActivePackStatus, "reason" | "waitsFor">>();
  const notes = new Map<string, string[]>();
  const baseDeckIds = new Set(POOL_STARTER_DECKS.map((deck) => deck.id as string));
  const deckOwner = new Map<string, string>();
  // Scenario and encounter set ids are global too: the first pack loaded (install order, a dependent after what it
  // needs) owns an id and a later pack that reuses it is skipped, so the outcome follows the install order, not luck.
  const scenarioOwner = new Map<string, string>();
  const setOwner = new Map<string, string>();
  let pending = installed;
  for (let progress = true; progress && pending.length > 0;) {
    progress = false;
    const waiting: InstalledPack[] = [];
    for (const pack of pending) {
      const needs = pack.manifest.requires?.packs ?? [];
      const absent = needs.filter((id) => !loaded.has(id));
      if (absent.length > 0) {
        skipped.set(pack.id, { reason: `Needs ${absent.join(", ")} to be installed and working`, waitsFor: "pack" });
        waiting.push(pack);
        continue;
      }
      const key = loadKeyOf(pack, byId);
      keys.add(key);
      let check = cache.get(key);
      if (!check) {
        const required: RequiredPackContent = {
          cards: needs.flatMap((id) => loaded.get(id)!.cards),
          encounterSets: needs.flatMap((id) => loaded.get(id)!.encounterSets ?? []),
          scenarios: needs.flatMap((id) => loaded.get(id)!.scenarios ?? []),
        };
        check = readFiles(store, pack).then((files) =>
          typeof files === "string"
            ? { ok: false as const, reason: `Damaged: ${files}` }
            : load(pack.manifest, files, required, () => readFiles(store, pack)),
        );
        cache.set(key, check);
        const started = check;
        // A failed check is not kept: the next load tries the pack again.
        void started.then(
          (result) => {
            if (!result.ok && cache.get(key) === started) cache.delete(key);
          },
          () => {
            if (cache.get(key) === started) cache.delete(key);
          },
        );
      }
      const result: PackLoadResult = await check.catch((error: unknown) => ({
        ok: false as const,
        reason: `Could not be loaded: ${error instanceof Error ? error.message : String(error)}`,
      }));
      const clash = result.ok ? result.runtime.decks.find((deck) => deckOwner.has(deck.id as string)) : undefined;
      const scenarioClash = result.ok
        ? result.runtime.scenarios?.find((scenario) => scenarioOwner.has(scenario.id as string))
        : undefined;
      const setClash = result.ok
        ? result.runtime.encounterSets?.find((set) => setOwner.has(set.id as string))
        : undefined;
      if (result.ok && clash) {
        skipped.set(pack.id, {
          reason: `Deck ${clash.id as string} is already used by ${deckOwner.get(clash.id as string)}`,
        });
      } else if (scenarioClash) {
        skipped.set(pack.id, {
          reason: `Scenario ${scenarioClash.id as string} is already used by ${scenarioOwner.get(scenarioClash.id as string)}`,
        });
      } else if (setClash) {
        skipped.set(pack.id, {
          reason: `Encounter set ${setClash.id as string} is already used by ${setOwner.get(setClash.id as string)}`,
        });
      } else if (result.ok) {
        // A base game precon id is never taken from a pack (base wins): the pack's deck of that id is dropped.
        const shadowing = result.runtime.decks.filter((deck) => baseDeckIds.has(deck.id as string));
        const runtime =
          shadowing.length === 0
            ? result.runtime
            : { ...result.runtime, decks: result.runtime.decks.filter((deck) => !baseDeckIds.has(deck.id as string)) };
        if (shadowing.length > 0)
          notes.set(
            pack.id,
            shadowing.map((deck) => `Deck ${deck.id as string} ignored: that id belongs to a base game deck`),
          );
        for (const deck of runtime.decks) deckOwner.set(deck.id as string, pack.id);
        for (const scenario of runtime.scenarios ?? []) scenarioOwner.set(scenario.id as string, pack.id);
        for (const set of runtime.encounterSets ?? []) setOwner.set(set.id as string, pack.id);
        loaded.set(pack.id, runtime);
        skipped.delete(pack.id);
        progress = true;
      } else {
        skipped.set(pack.id, {
          reason: result.reason,
          ...(result.waitsFor ? { waitsFor: result.waitsFor } : {}),
        });
      }
    }
    // Only a pack that was waiting on another is worth another pass; one that failed fails the same way again.
    pending = waiting;
  }
  const result: ActivePackStatus[] = installed.map((pack) => {
    const base = { id: pack.id, version: pack.version, name: pack.manifest.name };
    return loaded.has(pack.id)
      ? { ...base, loaded: true, ...(notes.has(pack.id) ? { notes: notes.get(pack.id)! } : {}) }
      : { ...base, loaded: false, ...(skipped.get(pack.id) ?? { reason: "Not loaded" }) };
  });
  if (mine !== generation) return result;
  // The newest load decides what is kept: a pack no longer installed (or since replaced) is forgotten.
  for (const key of [...cache.keys()]) if (!keys.has(key)) cache.delete(key);
  statuses = result;
  setLoadedPacks(installed.flatMap((pack) => loaded.get(pack.id) ?? []));
  // The loaded packs' card pictures (`art/pack-art.ts`), read from the same store.
  setPackArt(
    installed.filter((pack) => loaded.has(pack.id)).map((pack) => pack.manifest),
    store,
    installed.filter((pack) => !loaded.has(pack.id)).map((pack) => pack.manifest),
    new Map(installed.map((pack) => [pack.id, pack.source?.zipSha256])),
    new Map(
      [...loaded].map(([id, runtime]) => [
        id,
        (runtime.campaigns ?? []).flatMap((campaign) => [
          ...(campaign.story?.comic ?? []).flatMap((group) => group.pages.map((page) => page.file)),
          ...(campaign.art?.extras ?? []).map((extra) => extra.file),
        ]),
      ]),
    ),
    new Map(
      [...loaded].map(([id, runtime]) => [
        id,
        (runtime.campaigns ?? []).flatMap((campaign) => campaign.art?.cover ?? []),
      ]),
    ),
  );
  for (const listener of [...listeners]) listener(result);
  return result;
}

/**
 * Loads from the app's own IndexedDB store. Safe to call without awaiting (boot) and never rejects: a store that cannot
 * open leaves the base game as it was.
 */
export async function refreshActivePacks(store?: PackStorage): Promise<readonly ActivePackStatus[]> {
  return (await reloadActivePacks(store)) ?? statuses;
}

/**
 * Like `refreshActivePacks`, but answers only statuses the game now runs with: null when the load failed, and a load a
 * newer one overtook (its results were never applied) answers with that newer load's, so a caller checking an install
 * can trust the answer.
 */
export async function reloadActivePacks(store?: PackStorage): Promise<readonly ActivePackStatus[] | null> {
  try {
    let run = loadActivePacks(store ?? sharedPackStore());
    for (;;) {
      const result = await run;
      if (result === statuses) return result;
      // Overtaken: the newer load (started after this one, so it reads this install too) is the one that applies.
      if (newestLoad === null || newestLoad === run) return null;
      run = newestLoad;
    }
  } catch {
    return null;
  }
}
