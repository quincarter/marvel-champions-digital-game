/**
 * The picks Quick match remembers (#1599): scenario, difficulty and mode, as one `mc-*` `localStorage` entry, so device
 * sync (`sync/sync-local.ts`) carries it to the player's other devices. Anything unreadable is "any" for each pick.
 */
import { LIVE_SCENARIO_ID_PATTERN, TABLE_PLAN_DIFFICULTIES } from "@mc/sync-worker/room-protocol";
import { notifySaveDataChanged } from "../sync/save-data-changed.js";
import { DEFAULT_QUICK_PICKS, QUICK_KINDS, type QuickPicks } from "../scenes/online/quick-match.js";

export const QUICK_PICKS_KEY = "mc-quick-match";

type PicksStorage = Pick<Storage, "getItem" | "setItem">;

export function loadQuickPicks(storage: PicksStorage = localStorage): QuickPicks {
  try {
    const raw = storage.getItem(QUICK_PICKS_KEY);
    if (!raw) return DEFAULT_QUICK_PICKS;
    const v = JSON.parse(raw) as Record<string, unknown>;
    return {
      scenario: typeof v.scenario === "string" && LIVE_SCENARIO_ID_PATTERN.test(v.scenario) ? v.scenario : null,
      difficulty: TABLE_PLAN_DIFFICULTIES.find((d) => d === v.difficulty) ?? null,
      kind: QUICK_KINDS.find((k) => k === v.kind) ?? null,
    };
  } catch {
    return DEFAULT_QUICK_PICKS;
  }
}

export function saveQuickPicks(picks: QuickPicks, storage: PicksStorage = localStorage): void {
  try {
    const text = JSON.stringify(picks);
    if (storage.getItem(QUICK_PICKS_KEY) === text) return;
    storage.setItem(QUICK_PICKS_KEY, text);
    notifySaveDataChanged("progress");
  } catch {
    // Not remembered: the picks still hold for this visit.
  }
}
