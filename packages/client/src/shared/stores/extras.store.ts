/**
 * Extras' screen state as a store: the open tab, the tab the page last drew (to tell a new tab from a redraw of the same
 * one), the tiles of the last draw (a tap is answered by id), the promo set under the mouse (its picture goes to the hover
 * popover) and whether the screen is on its way out, with one revision signal so the routed page draws again when any of it
 * changed (`RevisionStore`). The tab and each tab's scroll outlive a visit (`extrasMemory`), as the scene's fields did.
 */
import type { ExtrasPageTab } from "../../view/extras-model.js";
import type { ExtrasTileView } from "../../view/extras-model.js";
import { RevisionStore } from "./revision-store.js";

/** What Extras keeps between visits: the tab open last time and where each tab's shelf was left. */
export interface ExtrasMemory {
  tab: ExtrasPageTab;
  readonly scrolls: Map<ExtrasPageTab, number>;
}

/** The one memory every visit reads and writes (Phaser reused the scene instance, so its fields carried over). */
export const extrasMemory: ExtrasMemory = { tab: "stories", scrolls: new Map() };

export class ExtrasState {
  /** The tab shown. */
  tab: ExtrasPageTab;
  /** The tab the page drew last, or null before the first draw: a new tab opens at its own scroll. */
  shownTab: ExtrasPageTab | null = null;
  /** The tiles drawn now, by id, for a tap. */
  views = new Map<string, ExtrasTileView>();
  /** The promo set whose tile the mouse is over: the hover popover shows that set's own picture. */
  promoUnder: string | null = null;
  /** Back, a door or a tile has taken the screen: nothing more is answered or drawn. */
  leaving = false;

  /** Opens on `tab` (a story read comes back to Stories), else on the tab open last time. */
  constructor(
    tab?: ExtrasPageTab,
    readonly memory: ExtrasMemory = extrasMemory,
  ) {
    this.tab = tab ?? memory.tab;
    memory.tab = this.tab;
  }
}

export class ExtrasStore extends RevisionStore<ExtrasState> {
  constructor(st: ExtrasState = new ExtrasState()) {
    super(st);
  }
}
