/**
 * What is in the game's mod store, for an owner choosing which mods rooms may use (issue #1454). The panel may only talk
 * to its own server, so the server reads the store's public catalog. Asked only while that list is open in the panel, and
 * nothing depends on it: a mod can always be added by its id.
 */
import type { AdminStoreMod } from "@mc/room-admin/api";
import { isModId } from "@mc/sync-worker/room-content-protocol";

/** The catalog the game's own Mod Store reads (`packages/client/src/packs/catalog.ts`). */
const CATALOG_URL = "https://packs.champions-digital-game.com/index.json";
const FRESH_MS = 10 * 60_000;
/** How long a store that didn't answer is left alone. */
const RETRY_MS = 30_000;
const TIMEOUT_MS = 8_000;
/** It is a little over 1 MB with 33 mods in it. */
const MAX_BYTES = 32 * 1024 * 1024;
const MAX_TEXT = 120;

export interface ModStore {
  /** By name; null when the store can't be read and never was. */
  list(): Promise<readonly AdminStoreMod[] | null>;
}

const shown = (value: unknown): string =>
  typeof value === "string"
    ? value
        .replace(/[\p{Cc}\p{Cf}]/gu, "")
        .trim()
        .slice(0, MAX_TEXT)
    : "";

type Entry = { readonly [key: string]: unknown };

/** The ids the newest version of a mod asks for. */
function requiredBy({ versions, latest }: Entry): string[] {
  const newest = (versions as { readonly [version: string]: Entry | undefined } | undefined)?.[String(latest)];
  const packs = (newest?.requires as Entry | undefined)?.packs;
  return Array.isArray(packs) ? packs.filter(isModId) : [];
}

/** The mods a catalog offers now; null when it isn't one. A malformed entry is left out. */
export function modsOf(catalog: unknown): AdminStoreMod[] | null {
  const packs = (catalog as { readonly packs?: unknown } | null)?.packs;
  if (!Array.isArray(packs)) return null;
  const offered = new Map<string, Entry>();
  for (const pack of packs as (Entry | null)[])
    if (pack && isModId(pack.id) && pack.withdrawn !== true) offered.set(pack.id, pack);
  const mods = [...offered].map(([id, pack]) => {
    const needs = new Set<string>();
    const follow = (entry: Entry): void => {
      for (const need of requiredBy(entry)) {
        const other = offered.get(need);
        if (!other || need === id || needs.has(need)) continue;
        needs.add(need);
        follow(other);
      }
    };
    follow(pack);
    return { id, name: shown(pack.name) || id, creator: shown(pack.creator), needs: [...needs] };
  });
  return mods.sort((a, b) => a.name.localeCompare(b.name, "en"));
}

async function readCapped(answer: Response): Promise<string> {
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of answer.body as unknown as AsyncIterable<Uint8Array>) {
    size += part.length;
    if (size > MAX_BYTES) throw new Error("the catalog is too large");
    parts.push(part);
  }
  return Buffer.concat(parts).toString("utf8");
}

export function createModStore(
  deps: { readonly fetch?: typeof globalThis.fetch; readonly now?: () => number } = {},
): ModStore {
  const ask = deps.fetch ?? globalThis.fetch;
  const now = deps.now ?? Date.now;
  let mods: readonly AdminStoreMod[] | null = null;
  let nextAt = 0;
  let asking: Promise<void> | null = null;

  const read = async (): Promise<void> => {
    try {
      const answer = await ask(CATALOG_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      const read = answer.ok && answer.body ? modsOf(JSON.parse(await readCapped(answer))) : null;
      if (!read) throw new Error("not a catalog");
      mods = read;
      nextAt = now() + FRESH_MS;
    } catch {
      // What it said last is still worth choosing from.
      nextAt = now() + RETRY_MS;
    }
  };

  return {
    async list() {
      if (now() >= nextAt) {
        asking ??= read().finally(() => (asking = null));
        await asking;
      }
      return mods;
    },
  };
}
