import { formFactorFor, isSmallScreen, type BoardLayout, type LayoutOptions, type Rect } from "../view/layout.js";
import { currentTableLayout } from "./index.js";

/** `viewport` with a rail's width carved off its `side` edge, for every zone below it to lay out in. */
function insetForRail(viewport: Rect, rail: { readonly side: "left" | "right"; readonly width: number }): Rect {
  const width = Math.max(0, viewport.width - rail.width);
  const x = rail.side === "left" ? viewport.x + rail.width : viewport.x;
  return { x, y: viewport.y, width, height: viewport.height };
}

/** Where every zone sits on this screen, as the table layout in use places them. */
export function boardLayout(viewport: Rect, options: LayoutOptions): BoardLayout {
  const table = currentTableLayout();
  const formFactor = formFactorFor(viewport.width, viewport.height);
  // The rail sits *under* the chrome band, matching the design canvases (D01/D02, T02): the top bar
  // ("RD1 · PLAYER/VILLAIN · MENU") always spans the full screen, and only the content below it — schemes,
  // enemies, the identity panel and so on — narrows to make room. So `chrome` is always laid out against the
  // real, full-width `viewport`; every other zone gets the inset one.
  const railed = options.guideRail ? insetForRail(viewport, options.guideRail) : viewport;
  const area = options.villainDock ? insetForRail(railed, { side: "right", width: options.villainDock }) : railed;
  const placed = table.place({ formFactor, viewport, area, options });
  const tabbed = placed.zones.tabs !== null;
  return {
    formFactor,
    viewport,
    zones: placed.zones,
    tabbed,
    smallScreen: isSmallScreen(formFactor),
    activeTab: tabbed ? (options.activeTab ?? "me") : null,
    tableWindow: placed.tableWindow,
    contentHeight: placed.contentHeight,
    maxScroll: Math.max(0, placed.contentHeight - placed.tableWindow.height),
    scrollY: 0,
    ...(placed.compactPlayerRow ? { compactPlayerRow: true } : {}),
  };
}
