/**
 * The one-time "Choose your table" step (#659): when it is asked, what it says, and the device's memory of it.
 * `mc-table-choice` draws it, as a step of the first-launch media flow or as a popup over Title
 * (`scenes/table-choice.ts`).
 *
 * It is asked on a **plain** open only: Boot says so (`notePlainOpen`) when the launch goes to Title with no link, no
 * game to resume and no `?screen=` jump. Anything else waits for the next plain open.
 */
import type { CardLanguage } from "../art/card-language.js";
import type { Settings } from "../settings.js";
import { t } from "../i18n/translate.js";
import { TABLE_LAYOUTS, tableLayoutShown } from "../table-layouts/index.js";
import type { TableLayoutEntry } from "../table-layouts/table-layout.js";
import { nextSettingsAfterTableLayout, tableViewOffered } from "./table-view-model.js";

/** Set once the step has been answered. Not `mc-*`: those travel in a save export, and this is about the device. */
export const TABLE_ASKED_KEY = "mctable.asked";

type Marker = Pick<Storage, "getItem" | "setItem">;

function deviceStorage(): Marker | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Kept for this page load too, so a storage that refuses writes is still asked only once. */
let answeredThisLoad = false;
let plain = false;

export const notePlainOpen = (): void => void (plain = true);
export const openedPlainly = (): boolean => plain;

/**
 * Automation (the e2e suite, the screenshot scripts) starts every run on an empty device and is after some other screen,
 * so a build with test hooks asks it only when the address says `?tableChoice=ask`. A shipped build has no hooks.
 */
function automatedRun(): boolean {
  if (!__MC_TEST_HOOKS__ || !globalThis.navigator?.webdriver) return false;
  return new URLSearchParams(globalThis.location?.search).get("tableChoice") !== "ask";
}

/** Whether this device still has the question to answer: there is a choice of layouts and nobody has answered. */
export function tableChoiceDue(
  storage: Marker | null = deviceStorage(),
  layouts: readonly TableLayoutEntry[] = TABLE_LAYOUTS,
): boolean {
  if (answeredThisLoad || !tableViewOffered(layouts) || automatedRun()) return false;
  try {
    return storage?.getItem(TABLE_ASKED_KEY) == null;
  } catch {
    return false;
  }
}

export function markTableChoiceAnswered(storage: Marker | null = deviceStorage()): void {
  answeredThisLoad = true;
  try {
    storage?.setItem(TABLE_ASKED_KEY, "1");
  } catch {
    // Storage refused: it may be asked again on the next launch.
  }
}

/** Tests only. */
export function resetTableChoiceForTests(): void {
  answeredThisLoad = false;
  plain = false;
}

/** The answer kept: answering with the table already shown changes nothing, so a device that never picked stays so. */
export const settingsAfterTableChoice = (
  settings: Settings,
  id: string,
  layouts: readonly TableLayoutEntry[] = TABLE_LAYOUTS,
): Settings =>
  id === tableLayoutShown(settings.tableLayout, layouts) ? settings : nextSettingsAfterTableLayout(settings, id);

/** The step's own words. The message names the list's first layout: the table everyone has had until now. */
export interface TableChoiceWords {
  readonly title: string;
  readonly message: string;
  readonly hint: string;
  /** The button's words for a choice. */
  readonly use: (name: string) => string;
  readonly preview: (name: string) => string;
}

export function tableChoiceWords(
  language: CardLanguage,
  layouts: readonly TableLayoutEntry[] = TABLE_LAYOUTS,
): TableChoiceWords {
  return {
    title: t("tableChoice.title", undefined, language),
    message: t("tableChoice.message", { name: layouts[0]!.name[language] }, language),
    hint: t("tableChoice.hint", undefined, language),
    use: (name) => t("tableChoice.use", { name }, language),
    preview: (name) => t("tableChoice.preview", { name }, language),
  };
}
