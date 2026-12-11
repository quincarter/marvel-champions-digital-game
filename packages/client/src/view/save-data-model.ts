/**
 * Settings ▸ Save data: the pure decisions behind `scenes/save-data.ts` — which step is showing, the status line
 * after each outcome, and the wording of the replace confirm. The scene draws these and does the I/O.
 */
import type { SaveDataModRow, SaveDataModsInput } from "../components/save-data/save-data.types.js";
import type { ReinstallItem, ReinstallOutcome } from "../save-data/mod-reinstall.js";
import { describeSaveFileSummary, saveFileSummaryOf, type SaveFile } from "../save-data/save-file.js";
import type { SavedPack } from "../save-data/saved-packs.js";
import type { TransferStep } from "./save-transfer-model.js";
import { t } from "../i18n/translate.js";

/** Settings' Save data row, read when drawn so a language switch shows at once. */
export const saveDataRowTitle = (): string => t("settings.saveData.title");
export const saveDataRowDetail = (): string => t("settings.saveData.detail");
export const exportRowTitle = (): string => t("saveData.exportRowTitle");
export const exportRowDetail = (): string => t("saveData.exportRowDetail");
export const importRowTitle = (): string => t("saveData.importRowTitle");
export const importRowDetail = (): string => t("saveData.importRowDetail");

/**
 * After an import whose file lists mods this device lacks (issue #1424 §2): the data is already in, and the page waits
 * on Reinstall or Done before it reloads. `outcomes` fills in as a reinstall runs; `ran` once it has.
 */
export interface ModsStep {
  readonly kind: "mods";
  readonly available: readonly ReinstallItem[];
  readonly unavailable: readonly SavedPack[];
  /** The catalog could not be read (offline, nothing cached): every mod is unavailable. */
  readonly offline: boolean;
  readonly outcomes: ReadonlyMap<string, ReinstallOutcome>;
  readonly running: boolean;
  readonly ran: boolean;
}

/** A step is the file waiting for the player's yes/no, the send or receive screen, or nothing (the action rows). */
export type SaveDataStep =
  | { readonly kind: "menu" }
  | { readonly kind: "confirm"; readonly file: SaveFile }
  | { readonly kind: "busy" }
  | ModsStep
  | TransferStep;

/** What the missing-mods step shows: the catalog's mods first, in the file's order, then the ones it lacks. */
export function modsInputOf(step: ModsStep): SaveDataModsInput {
  const row = (pack: SavedPack, state: SaveDataModRow["state"]): SaveDataModRow => ({
    id: pack.id,
    name: pack.name,
    version: `v${pack.version}`,
    state,
    stateLabel: t(`saveData.mods.state.${state}`),
  });
  const rows = [
    ...step.available.map(({ pack }, i) => {
      const outcome = step.outcomes.get(pack.id);
      // The one after the last that finished is the one installing.
      const installing = step.running && outcome === undefined && i === step.outcomes.size;
      return row(pack, outcome ?? (installing ? "installing" : "missing"));
    }),
    ...step.unavailable.map((pack) => row(pack, "unavailable")),
  ];
  return {
    title: t("saveData.mods.title"),
    body: step.running
      ? t("saveData.mods.progress", { done: step.outcomes.size + 1, total: step.available.length })
      : t("saveData.mods.body"),
    note: step.offline ? t("saveData.mods.offline") : null,
    rows,
    reinstallLabel: step.available.length > 0 && !step.ran ? t("saveData.mods.reinstall") : null,
    doneLabel: t("saveData.mods.done"),
    busy: step.running,
  };
}

/** One line under the buttons: what just happened. `error` is drawn with a "Problem:" word as well as color. */
export interface SaveDataStatus {
  readonly tone: "none" | "ok" | "error";
  readonly text: string;
  /** Adds an Export button beside the line: the offline way to move a save when online transfer can't. */
  readonly offerExport?: boolean;
}

export const NO_STATUS: SaveDataStatus = { tone: "none", text: "" };

/** A rejected share named "AbortError" is the player closing the share sheet, not a failure. */
export function isCancelledShare(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { name?: unknown }).name === "AbortError";
}

const messageOf = (error: unknown): string => (error instanceof Error && error.message ? error.message : String(error));

/** Status after an export attempt; `undefined` error means it went out. */
export function exportStatusOf(error?: unknown): SaveDataStatus {
  if (error === undefined) return { tone: "ok", text: t("saveData.exported") };
  if (isCancelledShare(error)) return NO_STATUS;
  return { tone: "error", text: t("saveData.exportFailed", { detail: messageOf(error) }) };
}

export function importFailedStatusOf(error: unknown): SaveDataStatus {
  return { tone: "error", text: t("saveData.importFailed", { detail: messageOf(error) }) };
}

/** A picked file that didn't parse: its own error text, as written by the parser. */
export function badFileStatusOf(error: string): SaveDataStatus {
  return { tone: "error", text: error };
}

export interface ReplaceConfirm {
  readonly title: string;
  readonly body: string;
  readonly confirmLabel: string;
  readonly cancelLabel: string;
}

/** `syncOn`: this device is linked for device sync, whose other devices are not touched by a replace. */
export function replaceConfirmOf(file: SaveFile, syncOn = false): ReplaceConfirm {
  return {
    title: t("saveData.replace.title"),
    body:
      t("saveData.replace.fileHas", { what: describeSaveFileSummary(saveFileSummaryOf(file)) }) +
      " " +
      t("saveData.replace.overwritten") +
      (syncOn ? " " + t("saveData.replace.syncOn") : ""),
    confirmLabel: t("saveData.replace.confirm"),
    cancelLabel: t("saveData.cancel"),
  };
}
