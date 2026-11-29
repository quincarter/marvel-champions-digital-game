/**
 * The room deck picker's two views and its details panel (#880; Quin, 2026-11-21): a grid of hero tiles (the default) or
 * the list it has always been, and, on selecting a deck, a panel that slides out from the right on a desktop or a wide
 * tablet and is a full sheet on a phone or a portrait tablet. Only the remembered view, which arrangement the details take and
 * a tile's title: the page lays itself out in CSS.
 */
import type { FormFactor } from "./layout.js";

export type PickerViewMode = "grid" | "list";

export const PICKER_VIEW_MODES: readonly PickerViewMode[] = ["grid", "list"];
export const DEFAULT_PICKER_VIEW: PickerViewMode = "grid";
/** The view left open last, kept beside the deck list's own (`view/deck-list-open.ts`): it changes by a tap, not by a setting. */
export const PICKER_VIEW_KEY = "mc-room-deck-view";

type ViewStorage = Pick<Storage, "getItem" | "setItem">;

function browserStorage(): ViewStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** The stored view; anything unknown, or nothing, is the grid. */
export function readPickerView(storage: ViewStorage | null = browserStorage()): PickerViewMode {
  try {
    const raw = storage?.getItem(PICKER_VIEW_KEY) ?? null;
    return PICKER_VIEW_MODES.find((mode) => mode === raw) ?? DEFAULT_PICKER_VIEW;
  } catch {
    return DEFAULT_PICKER_VIEW;
  }
}

/** Remembers the view. Storage that refuses the write is no error: the choice holds for this visit. */
export function writePickerView(mode: PickerViewMode, storage: ViewStorage | null = browserStorage()): void {
  try {
    storage?.setItem(PICKER_VIEW_KEY, mode);
  } catch {
    // Private mode or a full quota.
  }
}

export type DetailsPresentation = "slide" | "sheet";

/** A desktop and a wide tablet in landscape have the room to keep the grid beside the panel; every other size gets a sheet. */
export const detailsPresentationOf = (formFactor: FormFactor): DetailsPresentation =>
  formFactor === "desktop" || formFactor === "tabletLandscape" ? "slide" : "sheet";

/**
 * A deck's name for a tile: the aspect it already wears as a stripe and in the line under it ("Spider-Man (Justice) —
 * Core Set starter deck" reads "Spider-Man — Core Set starter deck"), so a narrow tile spends its width on what tells decks apart.
 * Only a parenthetical that is wholly aspect names is dropped; a name that is nothing but one keeps it.
 */
export function tileTitleOf(name: string): string {
  const aspect = "(?:Aggression|Justice|Leadership|Protection|Basic|'Pool|Pool)";
  const stripped = name
    .replace(new RegExp(String.raw`\s*\(${aspect}(?:\s*(?:&|\+|/|,)\s*${aspect})*\)`), "")
    .replace(/\s+/g, " ")
    .trim();
  return stripped === "" ? name : stripped;
}
