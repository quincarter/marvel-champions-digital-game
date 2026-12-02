/**
 * Choose a scenario's pad and keyboard walk between its two areas (the filters and the list) that Y and B jump between, the
 * chips' fold, and LT / RT paging a shelf row. The stops themselves are the page's (`scenario-route-focus.ts`); this keeps
 * the areas of the last settled draw's order and moves the page's focus. A move asked for after a redraw waits for the draw
 * that shows it (`afterDraw`), so it lands on the stops that draw has.
 */
import type { McShelfRoster } from "@mc/ui";
import type { AfterDraw } from "../../view/draw-waiters.js";
import { AreaJump, type FocusAreas, type FocusTarget } from "../../view/focus-areas.js";
import type { PadFilters } from "../pad-filters.js";

/** The stops that are the filters (search and the product chips), and the ones that are the list. */
const FILTER_STOP = /^(scenario-search-toggle|scenario-search|filters-toggle|scenario-active-chip|scenario-chip:.*)$/;
const LIST_STOP = /^(drill-back|random-.*|scenario-clear|scenario:.*|scenario-shelf:.*)$/;

export interface FocusDeps {
  readonly target: FocusTarget;
  readonly padFilters: () => PadFilters;
  /** Whether the last draw folded the chips, so Y knows whether it opens or folds them. */
  readonly chipsFolded: () => boolean;
  /** Something changed: the page draws again. */
  readonly changed: () => void;
  /** Resolves true once the next draw has settled and its stops are the page's, false once the page has gone before it. */
  readonly afterDraw: AfterDraw;
  readonly roster: () => McShelfRoster | null;
  /** Each tile's shelf, by focus key. */
  readonly rowOfKey: () => ReadonlyMap<string, { readonly shelfId: string }>;
  /** Whether `key` is a stop of the last settled draw. */
  readonly hasStop: (key: string) => boolean;
}

export class ScenarioFocus {
  /** The topmost scenario tile's key as of the last settled draw, where focus starts on arrival. */
  firstTileKey: string | null = null;
  readonly #deps: FocusDeps;
  readonly #jump = new AreaJump();
  #areas: FocusAreas = { filters: [], entry: null, list: [] };

  constructor(deps: FocusDeps) {
    this.#deps = deps;
  }

  /** The area the focus is in (the filters or the list), for B. */
  get areas(): FocusAreas {
    return this.#areas;
  }

  /** The order of the stops a settled draw has, in reading order. */
  setOrder(order: readonly string[]): void {
    this.firstTileKey = order.find((key) => key.startsWith("scenario:")) ?? null;
    this.#areas = {
      filters: order.filter((key) => FILTER_STOP.test(key)),
      entry:
        order.find((key) => key.startsWith("scenario-chip:")) ??
        order.find((key) => key === "filters-toggle") ??
        order.find((key) => key === "scenario-search") ??
        null,
      list: order.filter((key) => LIST_STOP.test(key)),
    };
  }

  /** Y (or the Filters button) while a controller is in use: shows the chips, or folds them away again. */
  toggleFilters(): void {
    const { target } = this.#deps;
    const focus = target.focused;
    const opening = this.#deps.chipsFolded();
    const onChip = focus?.startsWith("scenario-chip:") ?? false;
    const pad = this.#deps.padFilters();
    pad.toggle();
    this.#deps.changed();
    // The ring follows a pad or keyboard user; a mouse press leaves focus alone (no ring appears for it).
    if (focus === null && !pad.padMode) return;
    void this.#deps.afterDraw().then((drawn) => {
      if (!drawn) return;
      const next = opening ? this.#jump.toFilters(focus, this.#areas) : onChip ? this.#jump.toList(this.#areas) : null;
      if (next !== null) target.focusKey(next);
    });
  }

  /** LT / RT: pages the shelf row focus is in, as its chevrons would, and moves focus to the first card in view. */
  pageRow(direction: 1 | -1): void {
    const { target } = this.#deps;
    const row = this.#deps.rowOfKey().get(target.focused ?? "");
    const first = row ? this.#deps.roster()?.pageShelf(row.shelfId, direction) : null;
    if (!row || first == null) return;
    const key = `scenario:${first}`;
    if (this.#deps.hasStop(key)) target.focusKey(key);
  }

  /** Y toggles focus between the filters and the list (back to the row it left); B (`fromBack`) also scrolls the list to its start. */
  jump(fromBack: boolean): void {
    const go = (): void => {
      const { target } = this.#deps;
      const focus = target.focused;
      const next = fromBack ? this.#jump.toFilters(focus, this.#areas) : this.#jump.toggle(focus, this.#areas);
      if (next === null) return;
      if (fromBack) this.#deps.roster()?.scroller?.scrollTo({ top: 0 });
      target.focusKey(next);
    };
    // B from the list with the chips folded opens them first, so there is a row to land on (once that draw has settled).
    if (!this.#deps.chipsFolded()) return go();
    this.#deps.padFilters().open();
    this.#deps.changed();
    void this.#deps.afterDraw().then((drawn) => drawn && go());
  }
}
