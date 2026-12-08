/**
 * The Decks screen's three lists (issue #755): the preconstructed decks, the player's own ("Your decks": built and
 * imported) and the community decks. Which of them it opens on is a setting; the precons can be hidden from it.
 * Pure: the scene draws, this decides. Hiding precons covers the Decks screen's browse list only, never Take your
 * seats, which must always have a deck to pick.
 */
import type { DeckListOnOpen } from "../settings.js";
import type { RosterFilter } from "./roster-filter.js";

export type DeckListId = "precon" | "build" | "community";

export const DECK_LIST_IDS: readonly DeckListId[] = ["precon", "build", "community"];

/** The list left open last, kept apart from the settings record: it changes on every tap, not by the player's choice of a setting. */
export const DECK_LIST_LAST_KEY = "mc-deck-list-last";

/**
 * The one list to open on, or null for every list together. Last used reads `last` (a list never left open is all).
 * Preconstructed while the precons are hidden opens on all, so the screen never opens on a list that is not there.
 */
export function openingDeckList(
  setting: DeckListOnOpen,
  last: DeckListId | null,
  showPrecon: boolean,
): DeckListId | null {
  const wanted: DeckListId | null = setting === "all" ? null : setting === "last" ? last : setting;
  return wanted === "precon" && !showPrecon ? null : wanted;
}

/**
 * How the deck list stood when the player left the Decks screen for one of its own screens (Deck check, the
 * deck builder, Player stats): the list chip, the search and the quick-filter chips, and the deck that was
 * selected. Coming back puts them back (issue #1348); going back to the title screen forgets them, so the next
 * visit opens as the setting says.
 */
export interface DecksListView {
  readonly deckList: DeckListId | null;
  readonly filter: RosterFilter;
  readonly filtersExpanded: boolean;
  readonly selectedDeckId: string | null;
}

/** The view kept for the next visit, for this app session only (`keepDecksView` / `takeDecksView`). */
let keptView: DecksListView | null = null;

/** Keeps the list as it stands for the next visit to the Decks screen. */
export function keepDecksView(view: DecksListView): void {
  keptView = view;
}

/** The kept view, once: the visit that takes it is the one it was kept for. */
export function takeDecksView(): DecksListView | null {
  const view = keptView;
  keptView = null;
  return view;
}

/** The title screen is a fresh start: the next visit to the Decks screen opens as the setting says. */
export function forgetDecksView(): void {
  keptView = null;
}

/**
 * The list state a visit to the Decks screen starts with. A scene instance is reused between visits, so `create()`
 * sets every field from this, the pin included: a tap on a list chip in an earlier visit un-pins the requested deck,
 * and that must not carry into the next visit's `focusDeckId` (Codex on #778). A deck asked for by id opens on every
 * list and is pinned; otherwise the setting decides the list.
 *
 * Coming back from one of the Decks screen's own screens (`kept`, #1348) puts the list, the search and the
 * chips back as they were. The list chip stays only when the deck asked for is the one that was selected (or
 * none is asked for): a deck saved as new (a copy, an edit of a precon) may be on another list, so that visit
 * opens on every list as before. The search and the chips stay either way; the selected deck is pinned into
 * view past them (`DecksBook.buildRows`).
 */
export function freshDeckVisit(
  focusDeckId: string | null | undefined,
  setting: DeckListOnOpen,
  last: DeckListId | null,
  showPrecon: boolean,
  kept: DecksListView | null = null,
): {
  readonly deckList: DeckListId | null;
  readonly focusPinned: boolean;
  readonly fallbackSelection: boolean;
  readonly filter: RosterFilter;
  readonly filtersExpanded: boolean;
} {
  if (kept) {
    const sameDeck = !focusDeckId || focusDeckId === kept.selectedDeckId;
    const list = sameDeck && !(kept.deckList === "precon" && !showPrecon) ? kept.deckList : null;
    return {
      deckList: list,
      focusPinned: true,
      fallbackSelection: false,
      filter: kept.filter,
      filtersExpanded: kept.filtersExpanded,
    };
  }
  return {
    deckList: focusDeckId ? null : openingDeckList(setting, last, showPrecon),
    focusPinned: true,
    fallbackSelection: false,
    filter: { text: "" },
    filtersExpanded: false,
  };
}

/** Is `group` drawn while `list` (null: all) is the one chosen, and the precons shown or hidden? */
export function deckListShows(group: DeckListId, list: DeckListId | null, showPrecon: boolean): boolean {
  if (group === "precon" && !showPrecon) return false;
  return list === null || list === group;
}

/** The list chips, left to right: Preconstructed leaves when hidden. */
export function deckListChips(showPrecon: boolean): readonly { readonly id: DeckListId; readonly text: string }[] {
  return [
    ...(showPrecon ? [{ id: "precon" as const, text: "Preconstructed" }] : []),
    { id: "build" as const, text: "Your decks" },
    { id: "community" as const, text: "Community" },
  ];
}

/** A chip tapped: its list opens alone, and tapping the open one goes back to all. */
export function nextDeckList(current: DeckListId | null, tapped: DeckListId): DeckListId | null {
  return current === tapped ? null : tapped;
}

type ListStorage = Pick<Storage, "getItem" | "setItem">;

function browserStorage(): ListStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** The stored last list; anything unknown, or nothing, is null (all). */
export function readLastDeckList(storage: ListStorage | null = browserStorage()): DeckListId | null {
  try {
    const raw = storage?.getItem(DECK_LIST_LAST_KEY) ?? null;
    return DECK_LIST_IDS.find((id) => id === raw) ?? null;
  } catch {
    return null;
  }
}

/** Remembers the list now open (null: all). Storage that refuses the write is no error: it holds for this visit. */
export function writeLastDeckList(list: DeckListId | null, storage: ListStorage | null = browserStorage()): void {
  try {
    storage?.setItem(DECK_LIST_LAST_KEY, list ?? "all");
  } catch {
    // Private mode or a full quota.
  }
}

/**
 * Which deck stays selected once the list shown changes or the rows rebuild (Codex on #778). The selection stays only
 * while it is on the displayed list (or is `pinnedId`, a deck asked for by id, which opens on every list); otherwise
 * the first displayed deck is selected, or nothing when the list is empty, so the details pane and the deck actions
 * never target a deck that is not drawn. `options` are all known decks in display order, with the list group each is in.
 */
export function reconcileDeckSelection(
  selectedId: string | null,
  options: readonly { readonly id: string; readonly group: DeckListId }[],
  list: DeckListId | null,
  showPrecon: boolean,
  pinnedId: string | null = null,
): string | null {
  const shown = (o: { readonly group: DeckListId }): boolean => deckListShows(o.group, list, showPrecon);
  const current = options.find((o) => o.id === selectedId);
  if (current && (shown(current) || current.id === pinnedId)) return current.id;
  return options.find(shown)?.id ?? null;
}

/** The list group a deck belongs to: one rule for the rows drawn and for the selection, so they cannot disagree. */
export function deckListGroupOf(isPrecon: boolean, isCommunity: boolean): DeckListId {
  return isPrecon ? "precon" : isCommunity ? "community" : "build";
}

/** The ids the chosen list displays, in display order (precons, own, community). */
export function displayedDeckIds(
  options: readonly { readonly id: string; readonly group: DeckListId }[],
  list: DeckListId | null,
  showPrecon: boolean,
): readonly string[] {
  return DECK_LIST_IDS.flatMap((group) =>
    options.filter((o) => o.group === group && deckListShows(group, list, showPrecon)).map((o) => o.id),
  );
}
