/**
 * Installing a pack together with the packs it brings along: every pack it needs (`requires.packs`, followed through
 * the packs those need) and, for a box set, the packs it includes (`includes.packs`: a campaign box's heroes). Pure;
 * the store controller installs the plan's packs one after another and this says what the page shows about them.
 *
 * What a pack needs is read from the catalog's latest version of it, the one an install fetches. A needed pack is
 * installed before the pack that needs it, so each one loads with what it uses already there.
 */
import type { PackIndex, PackIndexEntry } from "@mc/content";
import { t, tPlural } from "../i18n/translate.js";

/**
 * Why a pack is in the plan: the one pressed, one the pressed pack needs (directly or through a pack it needs), or one
 * the box set includes along with what that one needs. Only the pressed pack's own needs can stop the install: an
 * included pack's branch that cannot be installed is skipped and the rest goes on.
 */
export type InstallPlanRole = "self" | "required" | "included";

export interface InstallPlanItem {
  readonly id: string;
  readonly name: string;
  readonly role: InstallPlanRole;
  /** The catalog entry and version the plan was made from: the install fetches exactly this, whatever the store lists by then. */
  readonly entry: PackIndexEntry;
  readonly version: string;
  /**
   * The plan's packs it needs, directly or through packs it needs that are already installed: it is not installed when
   * one of them failed.
   */
  readonly needs: readonly string[];
  /**
   * For a pack only nested box sets bring: each way it is brought, as the planned boxes along it (nearest first). It is
   * not installed when every way has a box that failed. Absent when the pressed pack brings it unconditionally.
   */
  readonly carriers?: readonly (readonly string[])[];
}

export interface InstallPlan {
  /** What to install, in order: needed packs before the packs that need them, the pressed pack last. */
  readonly items: readonly InstallPlanItem[];
  /**
   * Packs the plan cannot use, each with why: not listed or withdrawn (`missing`), too new for this game
   * (`incompatible`, the reason a pack page's Install is off), or part of a loop of packs that need each other
   * (`cycle`: none of them could ever load). A `required` one stops the install; an `included` one names the included
   * pack whose branch is skipped (`branch`).
   */
  readonly unavailable: readonly UnavailablePack[];
  /**
   * Every pack the set ends up as, installed ones included: the pressed pack, what it needs, and each included branch
   * that can be installed with what that needs. Once a run ends, each must have loaded.
   */
  readonly members: readonly PlanMember[];
}

export interface PlanMember {
  readonly id: string;
  readonly name: string;
  readonly role: InstallPlanRole;
}

export interface UnavailablePack {
  readonly id: string;
  readonly role: Exclude<InstallPlanRole, "self">;
  readonly reason: "missing" | "incompatible" | "cycle";
  /** For an `included` problem: the included pack that is skipped because of it. */
  readonly branch?: string;
}

const latestOf = (entry: PackIndexEntry) => entry.versions[entry.latest];

/** The packs a catalog pack's latest version needs to load. */
export function requiredPacksOf(entry: PackIndexEntry): readonly string[] {
  return latestOf(entry)?.requires.packs ?? [];
}

/** The packs a box set includes (its latest version's `includes.packs`); empty for any other pack. */
export function includedPacksOf(entry: PackIndexEntry): readonly string[] {
  return latestOf(entry)?.includes?.packs ?? [];
}

export const isBoxSet = (entry: PackIndexEntry | undefined): boolean =>
  entry !== undefined && includedPacksOf(entry).length > 0;

type Problem = Omit<UnavailablePack, "role" | "branch">;

/**
 * The installs one press on `root`'s Install (or Update) makes: each missing pack it needs or includes, then `root`
 * itself, each pinned to the catalog version the plan read.
 *
 * The packs `root` needs, followed through what those need, must all be installable or nothing is (`blockedTextOf`).
 * Each included pack is its own branch: it and what it needs are planned only when all of them can be, so one hero
 * missing a prerequisite never stops the box or the other heroes. An installed pack is not fetched again, but what it
 * needs is still followed (`installed` maps each installed pack to its own `requires.packs`), so a prerequisite removed
 * since is planned again. `canInstall` says whether this game can take a catalog pack. A loop of packs that need each
 * other is refused: the game's loader would never load any of them. An installed pack the loader reported as not loading
 * (`broken`) is fetched again, so a set whose check failed can be repaired from its page.
 */
export function installPlanOf(
  index: PackIndex,
  rootId: string,
  installed: ReadonlyMap<string, readonly string[]>,
  canInstall: (entry: PackIndexEntry) => boolean = () => true,
  broken: ReadonlySet<string> = new Set(),
  installedIncludes: ReadonlyMap<string, readonly string[]> = new Map(),
): InstallPlan {
  const byId = new Map(index.packs.map((entry) => [entry.id, entry]));
  const root = byId.get(rootId);
  if (!root) return { items: [], unavailable: [], members: [] };
  const needsOf = (id: string): readonly string[] => {
    if (id === rootId) return requiredPacksOf(root);
    // A pack that stays as it is needs what its installed copy needs; one fetched again needs what the catalog's does.
    const kept = broken.has(id) ? undefined : installed.get(id);
    if (kept) return kept;
    const entry = byId.get(id);
    return entry ? requiredPacksOf(entry) : [];
  };

  /** The packs to fetch for `start` and what it needs, needed ones first, or the problems that stop it. */
  const resolve = (
    start: string,
  ): {
    readonly order: readonly string[];
    readonly reached: readonly string[];
    readonly problems: readonly Problem[];
  } => {
    const order: string[] = [];
    const reached: string[] = [];
    const problems: Problem[] = [];
    const done = new Set<string>();
    const path: string[] = [];
    const visit = (id: string): void => {
      if (path.includes(id)) {
        for (const member of path.slice(path.indexOf(id))) problems.push({ id: member, reason: "cycle" });
        return;
      }
      if (done.has(id)) return;
      const fetch = id !== rootId && (!installed.has(id) || broken.has(id));
      if (fetch) {
        const entry = byId.get(id);
        if (!entry || entry.withdrawn) {
          problems.push({ id, reason: "missing" });
          done.add(id);
          return;
        }
        if (!canInstall(entry)) {
          problems.push({ id, reason: "incompatible" });
          done.add(id);
          return;
        }
      }
      path.push(id);
      for (const need of needsOf(id)) visit(need);
      path.pop();
      done.add(id);
      reached.push(id);
      if (fetch) order.push(id);
    };
    visit(start);
    const seen = new Set<string>();
    return { order, reached, problems: problems.filter((one) => !seen.has(one.id) && Boolean(seen.add(one.id))) };
  };

  const itemOf = (id: string, role: InstallPlanRole): InstallPlanItem => {
    const entry = byId.get(id)!;
    return { id, name: entry.name, role, entry, version: entry.latest, needs: needsOf(id) };
  };
  /** Every pack `id` needs, followed through the packs it needs (installed ones included). */
  const closureOf = (id: string): ReadonlySet<string> => {
    const seen = new Set<string>();
    const walk = (from: string): void => {
      for (const need of needsOf(from)) {
        if (seen.has(need) || need === id) continue;
        seen.add(need);
        walk(need);
      }
    };
    walk(id);
    return seen;
  };

  const own = resolve(rootId);
  const unavailable: UnavailablePack[] = own.problems.map((one) => ({ ...one, role: "required" }));
  const planned = new Set<string>(own.order);
  const items: InstallPlanItem[] = own.order.map((id) => itemOf(id, "required"));
  const members = new Map<string, PlanMember>();
  const nameOf = (id: string): string => byId.get(id)?.name ?? id;
  const join = (ids: readonly string[], role: InstallPlanRole) => {
    for (const id of ids) {
      if (!members.has(id)) members.set(id, { id, name: nameOf(id), role: id === rootId ? "self" : role });
    }
  };
  join(own.reached, "required");
  // Each included pack, and the packs an included box set includes in turn (once each, so a loop of boxes ends).
  const queue = [...includedPacksOf(root)];
  const queued = new Set<string>([rootId, ...queue]);
  // Which nested boxes brought a pack, so a pack waits on the boxes above it: a nested box that fails to install takes
  // what only it would have brought, as a nested box that cannot be planned does. A pack two boxes bring is skipped
  // only when both failed.
  const parentsOf = new Map<string, Set<string>>();
  // The pressed box's own contents: a way with no box in between, whatever a nested box that also brings them does.
  const direct = new Set(includedPacksOf(root));
  const pathsOf = (id: string, seen: ReadonlySet<string> = new Set()): string[][] => {
    const parents = [...(parentsOf.get(id) ?? [])].filter((one) => !seen.has(one));
    const next = new Set([...seen, id]);
    const viaBoxes = parents.flatMap((parent) => pathsOf(parent, next).map((path) => [parent, ...path]));
    return direct.has(id) || viaBoxes.length === 0 ? [[], ...viaBoxes] : viaBoxes;
  };
  /** The included pack (or nested box) whose branch planned each pack, every one of them. */
  const branchesOf = new Map<string, Set<string>>();
  const required = new Set(own.order);
  for (let include = queue.shift(); include !== undefined; include = queue.shift()) {
    // A nested box kept as installed is expanded from its installed copy's contents (its version may not be the
    // catalog's latest); one being fetched, from the catalog version's.
    const kept = installed.has(include) && !broken.has(include);
    const catalogEntry = byId.get(include);
    const nestedIncludes = kept
      ? (installedIncludes.get(include) ?? [])
      : catalogEntry
        ? includedPacksOf(catalogEntry)
        : [];
    // Resolved even when another branch already planned it, so every box that brings it is recorded as a way it comes.
    {
      const branch = resolve(include);
      if (branch.problems.length > 0) {
        // The branch is skipped, and with it what a nested box would have brought.
        unavailable.push(...branch.problems.map((one) => ({ ...one, role: "included" as const, branch: include })));
        continue;
      }
      join(branch.reached, "included");
      for (const id of branch.order) {
        if (!required.has(id)) branchesOf.set(id, (branchesOf.get(id) ?? new Set()).add(include));
        if (planned.has(id)) continue;
        planned.add(id);
        items.push(itemOf(id, "included"));
      }
    }
    for (const more of nestedIncludes) {
      if (more !== rootId) parentsOf.set(more, (parentsOf.get(more) ?? new Set()).add(include));
      if (!queued.has(more)) {
        queued.add(more);
        queue.push(more);
      }
    }
  }
  items.push(itemOf(rootId, "self"));
  // A pack waits on every planned pack under it, also through an installed pack in between (A needs installed B, which
  // needs C being fetched: C failing stops A).
  const fetched = new Set(items.map((item) => item.id));
  const linked = items.map((item): InstallPlanItem => {
    const needs = [...closureOf(item.id)].filter((id) => fetched.has(id));
    const paths = [...(branchesOf.get(item.id) ?? [])]
      .flatMap((branch) => pathsOf(branch))
      .map((path) => path.filter((id) => fetched.has(id)));
    // A way with no box still to install brings it whatever else fails.
    const carried = paths.length > 0 && paths.every((path) => path.length > 0);
    return { ...item, needs, ...(carried ? { carriers: paths } : {}) };
  });
  // The pressed pack last, as it installs.
  const ordered = [...members.values()].filter((one) => one.id !== rootId);
  return {
    items: [
      ...settledOrderOf(linked.filter((item) => item.id !== rootId)),
      ...linked.filter((item) => item.id === rootId),
    ],
    unavailable,
    members: [...ordered, { id: rootId, name: root.name, role: "self" }],
  };
}

/**
 * Several plans as one run: each pack once, in the plans' order, after what it needs and every box that brings it. A pack
 * any plan brings unconditionally (its own pressed pack, a need, what the pressed box itself includes) is no longer only its
 * nested boxes' to bring; one that every plan leaves to nested boxes comes by any of their ways.
 */
export function mergedPlanItemsOf(plans: readonly (readonly InstallPlanItem[])[]): InstallPlanItem[] {
  const merged = new Map<string, InstallPlanItem>();
  for (const item of plans.flat()) {
    const seen = merged.get(item.id);
    const { carriers, ...known } = seen ?? item;
    const ways = seen ? carriers && item.carriers && [...carriers, ...item.carriers] : carriers;
    merged.set(item.id, { ...known, ...(ways ? { carriers: ways } : {}) });
  }
  return settledOrderOf([...merged.values()]);
}

/**
 * `items` in an order where each comes after the packs it needs and after every box that brings it (so a pack only failed
 * boxes bring is known to be lost before its turn), keeping the given order otherwise.
 */
function settledOrderOf(items: readonly InstallPlanItem[]): InstallPlanItem[] {
  const rest = [...items];
  const waitsOn = (item: InstallPlanItem): string[] =>
    [...item.needs, ...(item.carriers ?? []).flat()].filter((id) => id !== item.id);
  const inPlan = new Set(rest.map((item) => item.id));
  const done = new Set<string>();
  const out: InstallPlanItem[] = [];
  while (rest.length > 0) {
    const at = rest.findIndex((item) => waitsOn(item).every((id) => done.has(id) || !inPlan.has(id)));
    // A loop (which a well-formed catalog does not have) falls back to the planned order.
    const [next] = rest.splice(at === -1 ? 0 : at, 1);
    done.add(next!.id);
    out.push(next!);
  }
  return out;
}

/** The extra packs a plan installs before the pressed one. */
export const extraCountOf = (plan: InstallPlan): number => plan.items.filter((item) => item.role !== "self").length;

const nameIn = (index: PackIndex, id: string): string => index.packs.find((entry) => entry.id === id)?.name ?? id;

/** Unavailable packs by name, each with why: "Thing (needs a newer game), Brainstorm (not in the store)". */
const unavailableNames = (packs: readonly UnavailablePack[], index: PackIndex): string =>
  packs.map((one) => `${nameIn(index, one.id)} (${t(`modStore.set.unavailable.${one.reason}`)})`).join(", ");

/** Why a plan cannot start: a pack the pressed pack needs cannot be installed. Null when it can. */
export function blockedTextOf(plan: InstallPlan, index: PackIndex): string | null {
  const missing = plan.unavailable.filter((one) => one.role === "required");
  if (missing.length === 0) return null;
  return t("modStore.set.blocked", { names: unavailableNames(missing, index) });
}

/** The box's included packs the plan skipped before any download, by name, with what stopped each. */
export function skippedTextOf(plan: InstallPlan, index: PackIndex): string | null {
  const skipped = plan.unavailable.filter((one) => one.role === "included");
  if (skipped.length === 0) return null;
  const branches = [...new Set(skipped.map((one) => one.branch ?? one.id))];
  const lines = branches.map((branch) => {
    const own = skipped.filter((one) => (one.branch ?? one.id) === branch);
    const self = own.length === 1 && own[0]!.id === branch;
    return self
      ? unavailableNames(own, index)
      : t("modStore.set.branchNeeds", { name: nameIn(index, branch), names: unavailableNames(own, index) });
  });
  return t("modStore.set.skipped", { list: lines.join(", ") });
}

/**
 * The page's "What's inside" paragraph for a box set, or the "Also installs" line for a pack that needs others: each
 * pack by name, marked when it is already installed. Undefined for a pack that needs and includes nothing.
 */
export function contentsParagraphOf(
  entry: PackIndexEntry,
  index: PackIndex,
  installed: ReadonlySet<string>,
  canInstall: (entry: PackIndexEntry) => boolean = () => true,
): string | undefined {
  const nameOf = (id: string): string => index.packs.find((one) => one.id === id)?.name ?? id;
  // A missing pack that no install can bring says why, so a box short of it is never shown as simply complete.
  const stateOf = (id: string): string => {
    if (installed.has(id)) return ` ${t("modStore.set.installed")}`;
    const listed = index.packs.find((one) => one.id === id);
    if (!listed || listed.withdrawn) return ` ${t("modStore.set.notInStore")}`;
    return canInstall(listed) ? "" : ` ${t("modStore.set.needsNewer")}`;
  };
  const line = (id: string): string => `- ${nameOf(id)}${stateOf(id)}`;
  const needs = requiredPacksOf(entry);
  const includes = includedPacksOf(entry);
  if (includes.length > 0) {
    const all = [...needs, ...includes];
    return [tPlural("modStore.set.boxBrings", all.length), ...all.map(line)].join("\n");
  }
  if (needs.length > 0) return [t("modStore.set.needsList"), ...needs.map(line)].join("\n");
  return undefined;
}

/** A step of a running plan, for the progress line ("Human Torch (3 of 12)"). */
export interface InstallStep {
  readonly name: string;
  readonly at: number;
  readonly of: number;
}

export const stepPrefixOf = (step: InstallStep | undefined): string =>
  step ? `${t("modStore.set.step", { name: step.name, at: step.at, of: step.of })}: ` : "";

/** A pack of the set that did not end up usable, and why, in a few words. */
export interface SetFailure {
  readonly name: string;
  readonly why: string;
}

/** What the pressed pack's page says once a plan has run and some of the set did not install or does not load. */
export function partialTextOf(failed: readonly SetFailure[]): string | null {
  if (failed.length === 0) return null;
  const list = failed.map((one) => `${one.name} (${one.why})`).join(", ");
  return tPlural("modStore.set.partial", failed.length, { list });
}
