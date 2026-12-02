import type { PageHoverPopover } from "../../services/hover/hover-service.js";
import type { Rect } from "../../view/layout.js";
import type { ScenarioTiles } from "./tiles.js";

export interface DebugSources {
  readonly tiles: ScenarioTiles;
  readonly selectedId: () => string | null;
  readonly folded: () => ReadonlySet<string>;
  readonly drilledPack: () => string | null;
  readonly listRect: () => Rect;
  readonly recordText: () => string;
  readonly hoverKey: () => string | null;
  /** The page's card hover popover (`HoverService.debugPopover`), or null while none shows. */
  readonly hoverPopover: () => PageHoverPopover | null;
  /** Every stop's box in viewport pixels, by key. */
  readonly boxes: () => ReadonlyMap<string, Rect>;
}

/** Dev e2e hook (never referenced by product code): the tiles drawn, the pick, the folds, the open box, the stops and their rects. */
export function installDebugHook(sources: DebugSources): void {
  if (!__MC_TEST_HOOKS__) return;
  sources.tiles.debug.clear();
  (window as unknown as { __mcScenarioSelectDebug?: unknown }).__mcScenarioSelectDebug = {
    tiles: () => [...sources.tiles.debug.values()],
    selectedId: sources.selectedId,
    folded: () => [...sources.folded()],
    drilledPack: sources.drilledPack,
    listRect: sources.listRect,
    recordText: sources.recordText,
    hoverKey: sources.hoverKey,
    hoverPopover: sources.hoverPopover,
    stops: () => [...sources.boxes()].map(([key, box]) => ({ key, ...box })),
  };
}
