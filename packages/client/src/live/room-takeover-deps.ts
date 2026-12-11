/**
 * What the live-room worker needs to take a room over (#884, docs/host-migration.md 2.8): the installed packs, which only
 * the main thread knows, and a way to write the claimed game as a local save. The packs reach the worker over one
 * `room-packs` message, sent only while the room advertises `succession`, and only the ones the room's mods name (a
 * game's packs are those, `room-continue.ts`). A room without `succession` never sends it, so nothing is loaded for it.
 */
import type { Command } from "@mc/engine";
import type { StateWithoutPool } from "../engine/host.js";
import type { GameStorage, SaveMeta } from "../engine/game-storage.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import type { RoomGameSaveDeps } from "./room-continue.js";
import type { RoomState } from "./room-state.js";

/** The installed packs a takeover of this room may need, with the packs they require; none without `succession`. */
export function packsForTakeover(
  state: Pick<RoomState, "succession" | "settings">,
  loaded: readonly PackRuntime[],
): readonly PackRuntime[] {
  const mods = state.settings?.mods ?? [];
  if (!state.succession || mods.length === 0) return [];
  const wanted = new Set<string>();
  const take = (pack: PackRuntime): void => {
    if (wanted.has(pack.id)) return;
    wanted.add(pack.id);
    for (const id of pack.requires) {
      const required = loaded.find((each) => each.id === id);
      if (required) take(required);
    }
  };
  for (const mod of mods) {
    const pack = loaded.find((each) => each.id === mod.id && each.version === mod.version);
    if (pack) take(pack);
  }
  return loaded.filter((pack) => wanted.has(pack.id));
}

/** A key that changes when the set of packs to send does, so main posts them once per change. */
export const takeoverPacksKey = (packs: readonly PackRuntime[]): string =>
  packs.map((pack) => `${pack.id}@${pack.version}`).join("|");

/** The worker's copy of the packs main sent, and the save deps built from it. */
export class TakeoverPacks {
  #packs: readonly PackRuntime[] = [];
  readonly #now: () => number;
  readonly #newId: () => string;

  constructor(now: () => number = Date.now, newId: () => string = () => crypto.randomUUID()) {
    this.#now = now;
    this.#newId = newId;
  }

  set(packs: readonly PackRuntime[]): void {
    this.#packs = packs;
  }

  save(): RoomGameSaveDeps {
    return { packs: this.#packs, now: this.#now, newId: this.#newId };
  }
}

/** Writes the claimed game as a local save; its id, or null when it could not be kept. */
export async function importTakeoverGame(
  storage: Pick<GameStorage, "importGame">,
  save: { readonly meta: SaveMeta; readonly initialState: StateWithoutPool; readonly commands: readonly Command[] },
): Promise<string | null> {
  try {
    await storage.importGame(save.meta, save.initialState, save.commands);
    return save.meta.id;
  } catch {
    return null;
  }
}
