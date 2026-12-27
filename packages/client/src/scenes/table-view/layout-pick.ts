/**
 * Picking a layout, from Table view or from Settings: its code is fetched first and only then is the pick saved, so a
 * layout that cannot be had (offline, on a device that never used it) leaves the table and the choice as they were, says
 * so, and can be picked again.
 */
import { t } from "../../i18n/translate.js";
import { appSession } from "../../session.js";
import { loadTableLayout, tableLayoutEntry } from "../../table-layouts/index.js";
import { layoutProblemOf, nextSettingsAfterTableLayout } from "../../view/table-view-model.js";

/** Counted over every way in: a slow pick from Table view must not land on top of a later one made in Settings. */
let latest = 0;
let landed = 0;
/** A download this long says so; a layout already here never does. */
const SLOW_MS = 300;

/**
 * How many picks have gone through. The Board plays a switch when this moves, not only when the saved id does: a saved
 * layout that could not be fetched when the game opened has Classic on the table, and picking it again changes no setting.
 */
export const layoutPicksLanded = (): number => landed;

export class LayoutPick {
  readonly #changed: () => void;
  #problem: string | null = null;
  /** The pick whose download is taking a while. */
  #loading: number | null = null;

  /** `changed` redraws whatever shows the choice and the note. */
  constructor(changed: () => void) {
    this.#changed = changed;
  }

  /**
   * What to tell the player: their pick is still loading, or it, or the saved layout itself, could not be had. Null when
   * all is well.
   */
  get note(): string | null {
    if (this.#loading !== null) return t("tableView.loading");
    return this.#problem ?? layoutProblemOf(appSession().settings);
  }

  /** Of two picks made close together, only the later one counts. */
  async pick(id: string): Promise<void> {
    const pick = ++latest;
    const slow = setTimeout(() => {
      if (pick !== latest) return;
      this.#loading = pick;
      this.#changed();
    }, SLOW_MS);
    const loaded = await loadTableLayout(tableLayoutEntry(id));
    clearTimeout(slow);
    if (this.#loading === pick) this.#loading = null;
    if (pick !== latest) return;
    this.#problem = loaded ? null : t("tableView.failed");
    if (loaded) {
      appSession().settings = nextSettingsAfterTableLayout(appSession().settings, id);
      landed++;
    }
    this.#changed();
  }
}
