/**
 * The Extras screen (`scenes/extras.ts`), as plain data: its tabs with their open counts, each tab's tiles, and the
 * grid the tiles sit in. What is open, and why, is `progression/extras.ts`'s; this module only words and places it.
 */
import { shownPicture } from "../art/art-url.js";
import type { Picture } from "../art/pictures.js";
import { t } from "../i18n/translate.js";
import {
  EXTRAS_ENTRIES,
  EXTRAS_TABS,
  unlockHint,
  type Extras,
  type ExtrasEntry,
  type ExtrasTab,
} from "../progression/extras.js";
import type { Rect } from "./layout.js";

/** The Mod settings tab (#1135): no shelf of tiles, so it is not one of `progression/extras.ts`'s tabs. */
export const MODS_TAB = "mods";

/** Every tab of the rail: the eight shelves and Mod settings. */
export type ExtrasPageTab = ExtrasTab | typeof MODS_TAB;

/** The rail's tab ids in order, Mod settings last. */
export const EXTRAS_PAGE_TAB_IDS: readonly ExtrasPageTab[] = [...EXTRAS_TABS.map((tab) => tab.id), MODS_TAB];

export interface ExtrasTabView {
  readonly id: ExtrasPageTab;
  /** "Stories 3/10". */
  readonly label: string;
  /** "Stories": a phone's rail has no room for the count. */
  readonly name: string;
}

export interface ExtrasTileView {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly open: boolean;
  /** How to open a locked tile ("Beat Rhino"); null once open. */
  readonly hint: string | null;
  readonly thumb: Picture | null;
  /** The tile's call to action once open: READ, VIEW or PLAY, or IN USE for a promo card being used. */
  readonly action: string;
  readonly entry: ExtrasEntry;
}

export function extrasTabsOf(extras: Extras): readonly ExtrasTabView[] {
  const shelves: ExtrasTabView[] = EXTRAS_TABS.map((tab) => {
    const { open, total } = extras.countOf(EXTRAS_ENTRIES[tab.id]);
    return { id: tab.id, label: `${t(`extras.tab.${tab.id}`)} ${open}/${total}`, name: t(`extras.tabShort.${tab.id}`) };
  });
  // Mod settings has nothing to unlock, so no count.
  return [...shelves, { id: MODS_TAB, label: t("extras.tab.mods"), name: t("extras.tabShort.mods") }];
}

const actionOf = (entry: ExtrasEntry): string =>
  entry.content.kind === "issue" || entry.content.kind === "book" || entry.content.kind === "comic"
    ? t("extras.action.read")
    : entry.content.kind === "track"
      ? t("extras.action.play")
      : t("extras.action.view");

export function extrasTilesOf(
  extras: Extras,
  tab: ExtrasTab,
  promosInUse: readonly string[] = [],
): readonly ExtrasTileView[] {
  return EXTRAS_ENTRIES[tab].map((entry) => {
    const open = extras.isOpen(entry.unlock);
    const promoSetId = entry.content.kind === "gallery" ? entry.content.promoSetId : undefined;
    return {
      id: entry.id,
      title: entry.title,
      subtitle: entry.subtitle,
      open,
      hint: open ? null : unlockHint(entry.unlock, extras.winsToward(entry.unlock)),
      // Extras files every picture whether or not its art is downloaded; here it becomes what can be drawn.
      thumb: shownPicture(entry.thumb),
      action: promoSetId && promosInUse.includes(promoSetId) ? t("extras.action.inUse") : actionOf(entry),
      entry,
    };
  });
}

/** "12 of 64 open", across every tab, for the top bar. */
export function extrasSummaryOf(extras: Extras): string {
  let open = 0;
  let total = 0;
  for (const tab of EXTRAS_TABS) {
    const count = extras.countOf(EXTRAS_ENTRIES[tab.id]);
    open += count.open;
    total += count.total;
  }
  return t("extras.summary", { open, total });
}

export interface ExtrasGrid {
  readonly columns: number;
  readonly gap: number;
  readonly tileWidth: number;
  readonly tileHeight: number;
  /** One list row: a row of tiles plus the gap under it. */
  readonly rowHeight: number;
}

/** The narrowest a picture tile gets before the grid drops a column. */
const MIN_TILE_WIDTH = 168;
/** The caption strip under a tile's picture: title, subtitle or hint. */
const TILE_CAPTION = 52;
/** Music is a list, not a grid: one song per row. */
export const EXTRAS_TRACK_ROW = 60;

/** Picture tiles fill the width in as many columns as fit (two at least, so a phone still reads as a shelf). */
export function extrasGridOf(width: number, tab: ExtrasTab, phone: boolean): ExtrasGrid {
  const gap = phone ? 10 : 16;
  if (tab === "music") {
    return { columns: 1, gap: 0, tileWidth: width, tileHeight: EXTRAS_TRACK_ROW, rowHeight: EXTRAS_TRACK_ROW };
  }
  const columns = Math.max(2, Math.floor((width + gap) / (MIN_TILE_WIDTH + gap)));
  const tileWidth = Math.max(1, (width - gap * (columns - 1)) / columns);
  // Heroes and villains are portraits, promo cards are whole cards; stories, rulebooks and artwork are landscape panels.
  const pictureHeight =
    tab === "promos" ? tileWidth * 1.4 : tab === "heroes" || tab === "villains" ? tileWidth * 1.1 : tileWidth * 0.62;
  const tileHeight = Math.round(pictureHeight + TILE_CAPTION);
  return { columns, gap, tileWidth, tileHeight, rowHeight: tileHeight + gap };
}

/** How many list rows `count` tiles take. */
export const extrasRowCount = (count: number, grid: ExtrasGrid): number => Math.ceil(count / grid.columns);

/** Tile `index`'s rect inside its list row, whose top-left is `row`. */
export function extrasTileRect(index: number, grid: ExtrasGrid, row: { readonly x: number; readonly y: number }): Rect {
  const column = index % grid.columns;
  return { x: row.x + column * (grid.tileWidth + grid.gap), y: row.y, width: grid.tileWidth, height: grid.tileHeight };
}

/** The tile under a tap at `x` in list row `rowIndex`, or null for a tap in a gap or past the last tile. */
export function extrasTileAt(
  x: number,
  rowIndex: number,
  grid: ExtrasGrid,
  listX: number,
  count: number,
): number | null {
  const offset = x - listX;
  const column = Math.floor(offset / (grid.tileWidth + grid.gap));
  if (column < 0 || column >= grid.columns) return null;
  if (offset - column * (grid.tileWidth + grid.gap) > grid.tileWidth) return null;
  const index = rowIndex * grid.columns + column;
  return index < count ? index : null;
}
