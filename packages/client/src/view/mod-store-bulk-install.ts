/**
 * The Mod Store's bulk install (issue #1274): "Install all" for the packs the grid shows that are not installed yet, and a
 * Select mode to pick some of them. Pure: the controller (`scenes/mod-store/store-controller.ts`) runs the installs one
 * after another, and this decides which packs they are, what a pick does and what the bar over the grid says and offers.
 *
 * The run is Update all's (`view/mod-store-update-all.ts`: the same queue, step, result and progress look); only the words
 * and the rule for who joins differ. A pack joins when its page would offer Install (`tile.state === "install"`). The bar
 * is one bar: a run of either kind shows its own progress and only Stop; otherwise the update words and buttons lead, then
 * the install words and buttons.
 */
import type { CardLanguage } from "../art/card-language.js";
import { t, tPlural } from "../i18n/translate.js";
import { formatBytes } from "../packs/pack-state.js";
import type { InstallProgress } from "../packs/install-pack.js";
import { progressOf, type ModStoreTile } from "./mod-store-model.js";
import {
  failedIdsOf,
  type BulkAction,
  type UpdateAllBar,
  type UpdateAllItem,
  type UpdateAllResult,
  type UpdateAllRun,
} from "./mod-store-update-all.js";

/** A pack a bulk install may install, with the download it costs. */
export interface BulkItem extends UpdateAllItem {
  readonly bytes: number;
}

/** The packs Install all would install: those of `tiles` (the grid's, in its order) that offer Install. */
export function installableOf(tiles: readonly ModStoreTile[]): readonly BulkItem[] {
  return tiles
    .filter((tile) => tile.state === "install")
    .map((tile) => ({ id: tile.id, name: tile.name, bytes: tile.sizeBytes ?? 0 }));
}

/** The picks that can still be installed: one that got installed (or left the store) since is dropped. */
export function pruneSelection(
  selection: ReadonlySet<string>,
  installable: readonly UpdateAllItem[],
): ReadonlySet<string> {
  const can = new Set(installable.map((item) => item.id));
  const kept = [...selection].filter((id) => can.has(id));
  return kept.length === selection.size ? selection : new Set(kept);
}

export function toggleSelected(selection: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const next = new Set(selection);
  if (!next.delete(id)) next.add(id);
  return next;
}

/** Every pack shown joins the picks (the ones hidden by another tab or search keep theirs). */
export function selectShown(selection: ReadonlySet<string>, shown: readonly UpdateAllItem[]): ReadonlySet<string> {
  return new Set([...selection, ...shown.map((item) => item.id)]);
}

/** Select none: the packs shown leave the picks; picks hidden by the tab or search stay. */
export function selectNoneShown(selection: ReadonlySet<string>, shown: readonly UpdateAllItem[]): ReadonlySet<string> {
  const drop = new Set(shown.map((item) => item.id));
  return new Set([...selection].filter((id) => !drop.has(id)));
}

/** Whether every pack shown is picked (the button then offers Select none). */
export const allShownPicked = (selection: ReadonlySet<string>, shown: readonly UpdateAllItem[]): boolean =>
  shown.length > 0 && shown.every((item) => selection.has(item.id));

/** The picked packs to install, in the order of `installable` (the store's own order). */
export function selectedQueueOf(selection: ReadonlySet<string>, installable: readonly BulkItem[]): readonly BulkItem[] {
  return installable.filter((item) => selection.has(item.id));
}

/** The run without the pack it is on (it got installed meanwhile, say by a box set earlier in the run): not done, not failed. */
export function skipCurrent(run: UpdateAllRun): UpdateAllRun {
  return { ...run, queue: run.queue.filter((_, at) => at !== run.done) };
}

const ownBytes = (items: readonly BulkItem[]): number => items.reduce((sum, item) => sum + item.bytes, 0);

export interface BulkBarInput {
  /** The Update all bar's own model (null without one); the install side adds to it. */
  readonly update: UpdateAllBar | null;
  /** The packs the grid shows now that can be installed (`installableOf`). */
  readonly shown: readonly BulkItem[];
  /** Every pack that can be installed, shown or not: what the picks are checked against. */
  readonly installable: readonly BulkItem[];
  /** The ids the grid shows now, installable or not: a failure outside them earns "Show them". */
  readonly shownIds: ReadonlySet<string>;
  readonly selecting: boolean;
  readonly selection: ReadonlySet<string>;
  readonly run: UpdateAllRun | null;
  readonly progress: InstallProgress | null;
  readonly result: UpdateAllResult | null;
  /** Another install or a removal is running: the buttons wait for it. */
  readonly busy: boolean;
  /** What installing these packs downloads, in bytes (the plans of each, shared packs once); defaults to their own sizes. */
  readonly bytesOf?: (items: readonly BulkItem[]) => number;
  /**
   * What a failure of the last run can still be about: a pack that can still be installed, or an installed box set that
   * still misses or cannot load part of its set. Defaults to `installable`.
   */
  readonly stillFailing?: readonly { readonly id: string }[];
  /** Packs of the last run's failures the store no longer offers: named on their own line, with no tile to show or retry. */
  readonly unavailable?: readonly UpdateAllItem[];
  readonly lang?: CardLanguage;
}

/** What the bar says and offers with the install side joined in, or null when there is nothing to say or offer. */
export function bulkBarOf(input: BulkBarInput): UpdateAllBar | null {
  const { update, shown, installable, run, result, busy, lang } = input;
  const totalOf = input.bytesOf ?? ownBytes;
  if (run) {
    const at = Math.min(run.done, run.queue.length - 1);
    const name = run.queue[at]?.name ?? "";
    const step = input.progress ? progressOf(input.progress) : { fraction: 0, text: "" };
    return {
      text: t("modStore.bulk.running", { at: at + 1, total: run.queue.length, name }, lang),
      fraction: Math.min(1, (run.done + step.fraction) / Math.max(1, run.queue.length)),
      action: run.stopping
        ? { id: "stop", label: t("modStore.updateAll.stopping", undefined, lang), enabled: false }
        : { id: "stop", label: t("modStore.updateAll.stop", undefined, lang), enabled: true },
      show: null,
    };
  }
  // An Update all going shows only its own run.
  if (update && update.fraction !== null) return update;
  if (input.selecting) {
    const picks = pruneSelection(input.selection, installable);
    const picked = selectedQueueOf(picks, installable);
    const all = allShownPicked(picks, shown);
    const bulk: BulkAction[] = [
      {
        id: "install-selected",
        label: t("modStore.bulk.installSelected", { count: picked.length }, lang),
        enabled: !busy && picked.length > 0,
      },
      {
        id: all ? "select-none" : "select-all",
        label: t(all ? "modStore.bulk.selectNone" : "modStore.bulk.selectAll", undefined, lang),
        enabled: all ? true : shown.length > 0,
      },
      { id: "select-cancel", label: t("modStore.bulk.cancel", undefined, lang), enabled: true },
    ];
    return {
      text:
        picked.length > 0
          ? tPlural("modStore.bulk.selected", picked.length, { size: formatBytes(totalOf(picked)) }, lang)
          : t("modStore.bulk.pick", undefined, lang),
      fraction: null,
      action: null,
      show: null,
      bulk,
    };
  }
  const lines: string[] = update ? [update.text] : [];
  const failedIds = failedIdsOf(result, input.stillFailing ?? installable);
  if (result) {
    if (result.updated > 0) lines.push(tPlural("modStore.bulk.installed", result.updated, undefined, lang));
    if (failedIds.size > 0) lines.push(tPlural("modStore.bulk.failed", failedIds.size, undefined, lang));
    else if (result.stopped && installable.length > 0) lines.push(t("modStore.bulk.stopped", undefined, lang));
  }
  const gone = result ? (input.unavailable ?? []) : [];
  if (gone.length > 0) {
    const names = gone.map((one) => one.name || one.id).join(", ");
    lines.push(t("modStore.bulk.unavailable", { names }, lang));
  }
  const reported = result !== null && (failedIds.size > 0 || gone.length > 0 || result.stopped);
  if (shown.length > 0 && !reported) {
    lines.push(tPlural("modStore.bulk.ready", shown.length, { size: formatBytes(totalOf(shown)) }, lang));
  }
  if (lines.length === 0) return null;
  const bulk: BulkAction[] = [];
  if ([...failedIds].some((id) => !input.shownIds.has(id))) {
    bulk.push({ id: "show-failed-installs", label: t("modStore.bulk.showFailed", undefined, lang), enabled: true });
  }
  if (shown.length > 0) {
    bulk.push(
      {
        id: "install-all",
        label: t("modStore.bulk.installAll", { count: shown.length }, lang),
        enabled: !busy,
      },
      { id: "select", label: t("modStore.bulk.select", undefined, lang), enabled: !busy },
    );
  }
  return {
    text: lines.join(" "),
    fraction: null,
    action: update?.action ?? null,
    show: update?.show ?? null,
    ...(bulk.length > 0 ? { bulk } : {}),
  };
}
