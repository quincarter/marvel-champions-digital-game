/**
 * Settings ▸ Save data: the pure decisions behind `scenes/save-data.ts` — which step is showing, the status line
 * after each outcome, and the wording of the replace confirm. The scene draws these and does the I/O.
 */
import type { PackIndex } from "@mc/content";
import type { SaveDataModRow, SaveDataModsInput } from "../components/save-data/save-data.types.js";
import type { ReinstallItem, ReinstallOutcome } from "../save-data/mod-reinstall.js";
import type { RestoreRefusal } from "../save-data/restore-request.js";
import { describeSaveFileSummary, saveFileSummaryOf, type SaveFile } from "../save-data/save-file.js";
import type { SavedPack } from "../save-data/saved-packs.js";
import type { TransferStep } from "./save-transfer-model.js";
import { t, type MessageKey } from "../i18n/translate.js";

/** Settings' Save data row, read when drawn so a language switch shows at once. */
export const saveDataRowTitle = (): string => t("settings.saveData.title");
export const saveDataRowDetail = (): string => t("settings.saveData.detail");
export const exportRowTitle = (): string => t("saveData.exportRowTitle");
export const exportRowDetail = (): string => t("saveData.exportRowDetail");
export const importRowTitle = (): string => t("saveData.importRowTitle");
export const importRowDetail = (): string => t("saveData.importRowDetail");

/**
 * After an import whose file lists mods this device lacks (issue #1424 §2), in the app the import reloaded: Reinstall
 * (Try again after a run with failures) or Done. `outcomes` holds how each run left each
 * pack; `progress` counts the plan packs of the run going (`mod-reinstall.ts`).
 */
export interface ModsStep {
  readonly kind: "mods";
  readonly available: readonly ReinstallItem[];
  readonly unavailable: readonly SavedPack[];
  /**
   * The Mod Store could not be reached (offline, or no answer in time): `cached` when its last saved copy stood in,
   * `unreachable` when there was none (nothing can be reinstalled), null when it answered.
   */
  readonly offline: "cached" | "unreachable" | null;
  readonly outcomes: ReadonlyMap<string, ReinstallOutcome>;
  readonly running: boolean;
  readonly progress: { readonly done: number; readonly total: number } | null;
  /** The catalog the list was sorted by, which a run plans from; null when it could not be read. */
  readonly index: PackIndex | null;
  /** The list is the one synced devices share (`save-data/synced-mods.ts`), not one an import left. */
  readonly synced?: boolean;
}

/** The catalog's mods a run would install now: never tried, or failed last time. */
export const modsToInstall = (step: ModsStep): readonly ReinstallItem[] =>
  step.available.filter((item) => step.outcomes.get(item.pack.id) !== "installed");

/** Every mod on the list is back. One only the player can add (sideloaded, or gone from the store) still is not. */
export const allModsBack = (step: ModsStep): boolean =>
  step.unavailable.length === 0 && modsToInstall(step).length === 0;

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
    stateLabel: t(
      state === "unavailable" && !pack.fromStore ? "saveData.mods.state.own" : `saveData.mods.state.${state}`,
    ),
  });
  const rows = [
    ...step.available.map(({ pack }) => {
      const outcome = step.outcomes.get(pack.id);
      if (outcome === "installed") return row(pack, "installed");
      if (step.running) return row(pack, "installing");
      return row(pack, outcome ?? "missing");
    }),
    ...step.unavailable.map((pack) => row(pack, "unavailable")),
  ];
  const progress = step.progress;
  const left = modsToInstall(step).length;
  const notes = [
    ...(step.offline === "unreachable" ? [t("saveData.mods.offline")] : []),
    ...(step.offline === "cached" ? [t("saveData.mods.cached")] : []),
    ...(step.unavailable.some((pack) => !pack.fromStore) ? [t("saveData.mods.own")] : []),
  ];
  return {
    title: t("saveData.mods.title"),
    body:
      step.running && progress && progress.total > 0
        ? t("saveData.mods.progress", { done: Math.min(progress.done + 1, progress.total), total: progress.total })
        : t(step.synced ? "saveData.mods.syncedBody" : "saveData.mods.body"),
    note: notes.length > 0 ? notes.join(" ") : null,
    rows,
    reinstallLabel:
      left === 0
        ? null
        : step.outcomes.size > 0
          ? t("saveData.mods.retry")
          : t(step.synced ? "saveData.mods.install" : "saveData.mods.reinstall"),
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

/** Beside a file that went out without its list of mods, which could not be read (`exportSaveData`); else nothing. */
export function modListStatusOf(file: Pick<SaveFile, "packs">): SaveDataStatus {
  return file.packs ? NO_STATUS : { tone: "error", text: t("saveData.noModList") };
}

/** Status after an export attempt; `undefined` error means `file` went out. */
export function exportStatusOf(error?: unknown, file?: Pick<SaveFile, "packs"> | null): SaveDataStatus {
  if (error === undefined) {
    const mods = file ? modListStatusOf(file) : NO_STATUS;
    return mods !== NO_STATUS ? mods : { tone: "ok", text: t("saveData.exported") };
  }
  if (isCancelledShare(error)) return NO_STATUS;
  return { tone: "error", text: t("saveData.exportFailed", { detail: messageOf(error) }) };
}

export function importFailedStatusOf(error: unknown): SaveDataStatus {
  return { tone: "error", text: t("saveData.importFailed", { detail: messageOf(error) }) };
}

const REFUSALS: Readonly<Record<RestoreRefusal, MessageKey>> = {
  "other-tabs": "saveData.importOtherTabs",
  "no-locks": "saveData.importNoLocks",
  offline: "saveData.importOffline",
  "not-kept": "saveData.importNotKept",
  "no-reload": "saveData.importNoReload",
  expired: "saveData.importExpired",
  interrupted: "saveData.importInterrupted",
};

/** An import that failed, here or in the page it reloaded into. */
export function restoreFailedStatusOf(reason: RestoreRefusal): SaveDataStatus {
  return importFailedStatusOf(new Error(t(REFUSALS[reason])));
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
