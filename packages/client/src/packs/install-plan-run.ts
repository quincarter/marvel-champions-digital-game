/**
 * Running an install plan (`installPlanOf`, `view/mod-store-box-set.ts`): which of its packs are tried, in what order, and
 * which are not because of one that failed. The Mod Store's Install and "Reinstall missing mods" both run theirs here; what
 * an install is, what its progress shows and what is said about a failure are the caller's.
 */
import type { InstallPlanItem } from "../view/mod-store-box-set.js";
import type { ActivePackStatus } from "./active-packs.js";

/** How one pack of a plan came out: tried (`installed` or not), or not tried because of packs that failed before it. */
export type PlanTurn =
  | { readonly item: InstallPlanItem; readonly tried: true; readonly installed: boolean }
  | {
      readonly item: InstallPlanItem;
      readonly tried: false;
      readonly installed: false;
      /** The failed pack it needs. */
      readonly needs?: string;
      /** The failed box that would have brought it, when every box that does has failed. */
      readonly cameWith?: string;
    };

/**
 * Installs `items` one after another, in their order, and answers each one's turn as it ends. A pack is not tried when one
 * it needs failed, nor when only nested boxes bring it and each way it comes has a box that failed. A caller that stops
 * reading the turns ends the run there.
 */
export async function* runInstallPlan(
  items: readonly InstallPlanItem[],
  install: (item: InstallPlanItem, at: number) => Promise<boolean>,
): AsyncGenerator<PlanTurn, void, undefined> {
  const failed = new Set<string>();
  const hasFailed = (id: string): boolean => failed.has(id);
  for (const [at, item] of items.entries()) {
    const needs = item.needs.find(hasFailed);
    const cameWith = item.carriers?.every((way) => way.some(hasFailed)) ? item.carriers[0]?.find(hasFailed) : undefined;
    const turn: PlanTurn =
      needs === undefined && cameWith === undefined
        ? { item, tried: true, installed: await install(item, at) }
        : {
            item,
            tried: false,
            installed: false,
            ...(needs === undefined ? {} : { needs }),
            ...(cameWith === undefined ? {} : { cameWith }),
          };
    if (!turn.installed) failed.add(item.id);
    yield turn;
  }
}

/**
 * The installed packs that do not load for their own sake (damaged, failed validation, a clash): a plan fetches them
 * again. One that only waits (`ActivePackStatus.waitsFor`) is not: fetching the pack it needs, or updating the game, is what
 * helps, and its installed copy is kept.
 */
export function brokenPackIdsOf(statuses: readonly ActivePackStatus[]): Set<string> {
  return new Set(statuses.filter((one) => !one.loaded && one.waitsFor === undefined).map((one) => one.id));
}
