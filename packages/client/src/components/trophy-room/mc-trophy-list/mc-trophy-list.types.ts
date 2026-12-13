import type { TrophyRow } from "../../../view/trophy-room-model.js";

export interface TrophyListModel {
  /** The list's rows in order: a heading per family, and under an open family its achievements (Mods: a heading per pack). */
  readonly rows: readonly TrophyRow[];
  /** A pack heading's words by group id ("From Silly pack"), already translated. */
  readonly groupLabels: Readonly<Record<string, string>>;
  /**
   * What to say when there are no rows (a search that found nothing, or every match earned and hidden); none: say
   * nothing. The families list always has its headings, so an open family whose achievements are all earned and hidden
   * shows its heading (its count says they are earned) and nothing under it.
   */
  readonly emptyNote?: string;
  /** The rows are a search's results, not the families: the list keeps that place apart from the families' own. */
  readonly searching?: boolean;
}

export interface McTrophyListProps {
  readonly model: TrophyListModel;
  /** The scroll memory the list keeps its place in (the scene's). */
  readonly memory: ScrollMemory;
}

import type { ScrollMemory } from "../../../dom/scroll-memory.js";

/** The stop each kind of row has: an achievement's by its id (it keeps it however the list folds or sorts), a family's heading, a pack's label (none). */
export const trophyKeyOf = (row: TrophyRow): string =>
  row.kind === "section" ? `sec:${row.id}` : row.kind === "group" ? `grp:${row.id}` : `row:${row.id}`;
