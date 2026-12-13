/**
 * Where Account's Back goes after a sign-in that left the page (#1454): Google and Discord send the player back with a cold
 * load, which knows nothing of the visit before it. Only a room being joined is kept, in this tab's storage, as that is
 * what can't be found again without its link.
 */
import type { AccountSceneData } from "../account.js";
import { SCENES } from "../keys.js";

const KEY = "mc-account-return";

const text = (value: unknown): value is string => typeof value === "string" && value !== "";

/** What the page was opened with; one opened by a provider's return gets what the visit before it was opened with. */
export function openedFrom(data: AccountSceneData, storage = globalThis.sessionStorage): AccountSceneData {
  try {
    if (data.from === undefined) {
      const kept = JSON.parse(storage.getItem(KEY) ?? "null") as { join?: unknown; joinServer?: unknown } | null;
      if (!text(kept?.join) || !text(kept.joinServer)) return data;
      return { from: SCENES.online, backData: { join: kept.join, joinServer: kept.joinServer } };
    }
    const { join, joinServer } = (data.backData ?? {}) as { join?: unknown; joinServer?: unknown };
    if (data.from === SCENES.online && text(join) && text(joinServer))
      storage.setItem(KEY, JSON.stringify({ join, joinServer }));
    else storage.removeItem(KEY);
  } catch {
    // No storage: Back goes where it did before.
  }
  return data;
}

/** Back was pressed: the room is on its way again, or given up. */
export function forgetReturn(storage = globalThis.sessionStorage): void {
  try {
    storage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}
