/**
 * Dev e2e hook (never referenced by product code): the picker's rows and whether it is open, and where its panel and
 * the list scrolling inside it sit.
 * Boxes are the page's own, in viewport pixels (the pixels a spec's mouse and touch use).
 */
import { viewportBox } from "../../../services/focus/focus-hooks.js";
import type { Rect } from "../../../view/layout.js";
import type { RosterPageBuild } from "./page-model.js";

export interface RosterDebugSource {
  readonly alive: () => boolean;
  readonly page: () => HTMLElementTagNameMap["mc-roster-page"];
  readonly build: () => RosterPageBuild | null;
  readonly open: () => boolean;
}

const boxOf = (element: HTMLElement | null): Rect | null => (element ? viewportBox(element) : null);

export function publishRosterDebug(source: RosterDebugSource): void {
  const rows = () => {
    const picker = source.alive() ? source.page().picker : null;
    const entries = source.build()?.model.picker?.entries ?? [];
    return entries.flatMap((entry) =>
      entry.kind === "row"
        ? [
            {
              name: entry.name,
              picture: entry.picture !== null,
              badges: entry.stamps.map((stamp) => ({ label: stamp.label, fill: stamp.fill })),
              rect: boxOf(picker?.rowOf(entry.deckId) ?? null),
            },
          ]
        : [],
    );
  };
  (window as unknown as { __mcRosterPickerDebug?: unknown }).__mcRosterPickerDebug = {
    rows: () => rows().map(({ name, picture, badges }) => ({ name, picture, badges })),
    rowTexts: () => rows().flatMap(({ name, rect }) => (rect ? [{ name, rect }] : [])),
    open: () => source.open(),
    panel: () => boxOf(source.alive() ? (source.page().picker?.panel ?? null) : null),
    list: () => boxOf(source.alive() ? (source.page().picker?.scroller ?? null) : null),
  };
}

export function clearRosterDebug(): void {
  delete (window as unknown as { __mcRosterPickerDebug?: unknown }).__mcRosterPickerDebug;
}
