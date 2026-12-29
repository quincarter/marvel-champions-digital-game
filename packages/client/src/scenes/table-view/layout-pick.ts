/**
 * Picking a layout, from Table view or from Settings: its code is fetched first and only then is the pick saved, so a
 * layout that cannot be had (offline, on a device that never used it) leaves the table and the choice as they were,
 * says so, and can be picked again.
 */
import { appSession } from "../../session.js";
import { loadTableLayout, tableLayoutEntry } from "../../table-layouts/index.js";
import { layoutNoteOf, nextSettingsAfterTableLayout } from "../../view/table-view-model.js";

/** Counted over every way in: a slow pick from Table view must not land on top of a later one made in Settings. */
let latest = 0;
let landed = 0;

/**
 * How many picks have gone through. The Board plays a switch when this moves, not only when the saved id does: a saved
 * layout that could not be fetched when the game opened has Classic on the table, and picking it again changes no
 * setting.
 */
export const layoutPicksLanded = (): number => landed;

export class LayoutPick {
  readonly #changed: () => void;
  /** The last pick here, and the choice it was made over: once that has changed, the pick is history. */
  #asked: { readonly id: string; readonly over: string | null } | null = null;

  /** `changed` redraws whatever shows the choice; the note's own changes come through `watchTableLayout`. */
  constructor(changed: () => void) {
    this.#changed = changed;
  }

  /** What to tell the player about their last pick, or about the saved layout; null when all is well. */
  get note(): string | null {
    const saved = appSession().settings.tableLayout;
    return layoutNoteOf(this.#asked?.over === saved ? this.#asked.id : tableLayoutEntry(saved).id);
  }

  /** Of two picks made close together, only the later one counts. */
  async pick(id: string): Promise<void> {
    const pick = ++latest;
    this.#asked = { id, over: appSession().settings.tableLayout };
    const loaded = await loadTableLayout(tableLayoutEntry(id));
    if (pick !== latest) return;
    if (loaded) {
      appSession().settings = nextSettingsAfterTableLayout(appSession().settings, id);
      landed++;
    }
    this.#changed();
  }
}
