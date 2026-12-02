/**
 * Dev e2e hook for Your stats (`window.__mcStatsDebug`; never referenced by product code): which card the hover popover
 * shows and where, the card pictures on screen, the Matchups grid's cursor, pan and readout, and the backdrop's picture.
 * The routed page and the overlay the scene mounts each install it with their own popover and their own boxes (viewport
 * pixels on the page, game coordinates on the overlay: the same on a canvas that fills the window).
 */
import { collectCardPictures, mem } from "./player-stats-state.js";

type Box = { x: number; y: number; width: number; height: number };

export function installStatsDebug(deps: {
  readonly page: () => HTMLElementTagNameMap["mc-player-stats-page"] | null;
  readonly boxOf: (element: Element) => Box;
  readonly hoverShown: () => string | null;
  readonly hoverRect: () => Box | null;
  /** The backdrop picture's key once it has loaded, null before. */
  readonly backdrop: () => string | null;
}): void {
  (window as unknown as { __mcStatsDebug?: unknown }).__mcStatsDebug = {
    hoverShown: deps.hoverShown,
    hoverRect: deps.hoverRect,
    hoverCards: () => {
      const page = deps.page();
      return page ? collectCardPictures(page).map(({ cardId, element }) => ({ cardId, ...deps.boxOf(element) })) : [];
    },
    grid: () => {
      const grid = deps.page()?.grid;
      const scroller = grid?.scroller;
      return grid && scroller
        ? {
            pan: { x: scroller.scrollLeft, y: scroller.scrollTop },
            cursor: grid.cursor,
            readout: grid.readout,
            counts: mem.counts,
          }
        : null;
    },
    backdrop: deps.backdrop,
  };
}
