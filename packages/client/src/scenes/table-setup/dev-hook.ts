/**
 * Dev e2e hook (never referenced by product code): what Set up the table shows right now. Each modular chip with whether
 * it is chosen, the picks in order they were made, the header counts, the summary rows, every control's current rect, and
 * where the first player token rests and is drawn.
 */
import type { Rect } from "../../view/layout.js";
import { currentCardsById } from "../../content/pool.js";
import { progressionScope } from "../../progression/progression-scope.js";
import { effectiveModularSetIds } from "../../view/modular-sets.js";
import { randomModularSetIds } from "../../view/modular-random.js";
import type { TableModel } from "./model.js";

export interface DevHookInput {
  readonly model: TableModel;
  /** Every stop's box in viewport pixels, by key. */
  readonly boxes: () => ReadonlyMap<string, Rect>;
  /** Brings a stop into view in the page's scroller. */
  readonly reveal: (key: string) => void;
  /** The rect the modular tiles scroll inside (the grid's panel; on a phone, the page between header and footer). */
  readonly viewport: () => Rect | null;
  readonly watchable: () => boolean;
  readonly hover: () => string | null;
  readonly token: () => unknown;
}

const HOOK = "__mcTableSetupDebug";

export function installDevHook(input: DevHookInput): void {
  if (!__MC_TEST_HOOKS__) return;
  const { model: m } = input;
  (window as unknown as Record<string, unknown>)[HOOK] = {
    stops: () => [...input.boxes()].map(([key, box]) => ({ key, ...box })),
    options: () =>
      m.modularOptions.map((o) => ({
        id: o.id,
        kind: o.kind,
        name: o.name,
        selected: o.selected,
        house: o.house === true,
      })),
    dealBlocked: () => m.dealBlocked,
    /** The picks Random (or Random (thematic), #1559) would draw now with every roll at `value`. */
    randomDraw: (thematic: boolean, value: number) =>
      randomModularSetIds(
        m.draft,
        m.scenario,
        currentCardsById(),
        () => value,
        { scope: progressionScope() },
        {
          thematic,
        },
      ) ?? null,
    picks: () => [...effectiveModularSetIds(m.draft, m.scenario)],
    difficulty: () => m.draft.difficulty,
    firstPlayer: () => m.seats.find((s) => s.selected)?.index ?? null,
    modularViewport: input.viewport,
    /** Brings a stop into view in the page's scroller. */
    reveal: (key: string) => input.reveal(key),
    modularHeader: () => m.modularRight,
    encounterDeckSize: () => m.encounterDeckSize,
    watchable: input.watchable,
    hoverShown: input.hover,
    summary: () => m.summaryRows.map((r) => [r.label, r.value]),
    firstPlayerToken: input.token,
  };
}

export function clearDevHook(): void {
  if (__MC_TEST_HOOKS__) delete (window as unknown as Record<string, unknown>)[HOOK];
}
