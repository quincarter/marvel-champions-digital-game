/**
 * The one adapter for a tab rail's `mc-activate`: the lobby, the Mod Store and the Controls page read their tabs through
 * `ownedTabId`, so "is this tab press ours" has one answer.
 *
 * `mc-tab-rail` raises `mc-activate` `{ key, id }` on itself and it bubbles, so a listener on the rail also hears anything a
 * nested control raises (or a stale event for a tab the model has since dropped). A rail owns an activation only when the rail
 * itself raised it (the event's origin is the listener's element), the `id` is a string naming a tab in the model drawn now,
 * that tab is available, and the key is the rail's prefix plus that id. An owned one is stopped here so nothing above hears it
 * twice; anything else is left alone, unstopped and unread.
 */
import type { TabRailTab } from "@mc/ui";

export interface OwnedTabOptions {
  /** The tabs the rail draws now (the model), not a remembered list. */
  readonly tabs: readonly TabRailTab[];
  /** The rail's `prefix` (default `tab:`), the start of every key it reports. */
  readonly prefix?: string;
}

/** The id of a tab this rail raised and the model still holds (stopping the event); null (untouched) otherwise. */
export function ownedTabId(event: Event, options: OwnedTabOptions): string | null {
  const rail = event.currentTarget;
  if (!rail || event.composedPath()[0] !== rail) return null;
  const detail = (event as CustomEvent<{ key?: unknown; id?: unknown } | undefined>).detail;
  const id = detail?.id;
  if (typeof id !== "string") return null;
  const tab = options.tabs.find((candidate) => candidate.id === id);
  if (!tab || (tab.disabled !== undefined && tab.disabled !== false)) return null;
  if (detail?.key !== (options.prefix ?? "tab:") + id) return null;
  event.stopPropagation();
  return id;
}
