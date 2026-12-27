/**
 * Picking a layout, from Table view or from Settings: its code is fetched first and only then is the pick saved, so a
 * layout that cannot be had (offline, on a device that never used it) leaves the table and the choice as they were, says
 * so, and can be picked again.
 */
import { t } from "../../i18n/translate.js";
import { appSession } from "../../session.js";
import { tableLayoutEntry } from "../../table-layouts/index.js";
import { nextSettingsAfterTableLayout } from "../../view/table-view-model.js";

/** Counted over every way in: a slow pick from Table view must not land on top of a later one made in Settings. */
let latest = 0;
let landed = 0;

/**
 * How many picks have gone through. The Board plays a switch when this moves, not only when the saved id does: a saved
 * layout that could not be fetched when the game opened has Classic on the table, and picking it again changes no setting.
 */
export const layoutPicksLanded = (): number => landed;

export class LayoutPick {
  readonly #changed: () => void;
  #problem: string | null = null;

  /** `changed` redraws whatever shows the choice and the problem. */
  constructor(changed: () => void) {
    this.#changed = changed;
  }

  /** What to tell the player about their last pick, or null when it went well. */
  get problem(): string | null {
    return this.#problem;
  }

  /** Of two picks made close together, only the later one counts. */
  async pick(id: string): Promise<void> {
    const pick = ++latest;
    const loaded = await tableLayoutEntry(id)
      .load()
      .catch(() => null);
    if (pick !== latest) return;
    this.#problem = loaded ? null : t("tableView.failed");
    if (loaded) {
      appSession().settings = nextSettingsAfterTableLayout(appSession().settings, id);
      landed++;
    }
    this.#changed();
  }
}
