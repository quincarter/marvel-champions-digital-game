/**
 * Installing a pack together with the packs it brings along: every pack it needs (`requires.packs`, followed through
 * the packs those need) and, for a box set, the packs it includes (`includes.packs`: a campaign box's heroes). Pure;
 * the store controller installs the plan's packs one after another and this says what the page shows about them.
 *
 * What a pack needs is read from the catalog's latest version of it, the one an install fetches. A needed pack is
 * installed before the pack that needs it, so each one loads with what it uses already there.
 */
import type { PackIndex, PackIndexEntry } from "@mc/content";

/** Why a pack is in the plan: the one pressed, one a pack in the plan needs, or one the box set includes. */
export type InstallPlanRole = "self" | "required" | "included";

export interface InstallPlanItem {
  readonly id: string;
  readonly name: string;
  readonly role: InstallPlanRole;
}

export interface InstallPlan {
  /** What to install, in order: needed packs before the packs that need them, the pressed pack last. */
  readonly items: readonly InstallPlanItem[];
  /**
   * Packs the plan names that are not installed and that the store cannot supply: not listed or withdrawn (`missing`),
   * or listed but too new for this game (`incompatible`, the reason a pack page's Install is off).
   */
  readonly unavailable: readonly UnavailablePack[];
}

export interface UnavailablePack {
  readonly id: string;
  readonly role: Exclude<InstallPlanRole, "self">;
  readonly reason: "missing" | "incompatible";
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

/**
 * The installs one press on `root`'s Install (or Update) makes: each missing pack it needs or includes, then `root`
 * itself. An installed pack is left as it is (Update all keeps it current), but what it needs is still checked, from
 * its installed copy (`installed` maps each installed pack to its own `requires.packs`): a pack it needs that was
 * removed since is planned again. `canInstall` says whether this game can take a catalog pack (its app range and DSL
 * features); one it cannot is unavailable. A loop of `requires.packs` is followed once.
 */
export function installPlanOf(
  index: PackIndex,
  rootId: string,
  installed: ReadonlyMap<string, readonly string[]>,
  canInstall: (entry: PackIndexEntry) => boolean = () => true,
): InstallPlan {
  const byId = new Map(index.packs.map((entry) => [entry.id, entry]));
  const items: InstallPlanItem[] = [];
  const unavailable: UnavailablePack[] = [];
  const seen = new Set<string>([rootId]);

  const visit = (id: string, role: Exclude<InstallPlanRole, "self">): void => {
    if (seen.has(id)) return;
    seen.add(id);
    const kept = installed.get(id);
    if (kept) {
      for (const need of kept) visit(need, "required");
      return;
    }
    const entry = byId.get(id);
    if (!entry || entry.withdrawn) {
      unavailable.push({ id, role, reason: "missing" });
      return;
    }
    if (!canInstall(entry)) {
      unavailable.push({ id, role, reason: "incompatible" });
      return;
    }
    // A pack an included pack needs is needed by the box too: it loads nothing without it.
    for (const need of requiredPacksOf(entry)) visit(need, "required");
    items.push({ id, name: entry.name, role });
  };

  const root = byId.get(rootId);
  if (root) {
    for (const need of requiredPacksOf(root)) visit(need, "required");
    for (const include of includedPacksOf(root)) visit(include, "included");
    items.push({ id: rootId, name: root.name, role: "self" });
  }
  return { items, unavailable };
}

/** The extra packs a plan installs before the pressed one. */
export const extraCountOf = (plan: InstallPlan): number => plan.items.filter((item) => item.role !== "self").length;

const nameIn = (index: PackIndex, id: string): string => index.packs.find((entry) => entry.id === id)?.name ?? id;

/** A list of unavailable packs by name, each with why: "Thing (needs a newer game), Brainstorm (not in the store)". */
const unavailableNames = (packs: readonly UnavailablePack[], index: PackIndex): string =>
  packs
    .map((one) => `${nameIn(index, one.id)} (${one.reason === "missing" ? "not in the store" : "needs a newer game"})`)
    .join(", ");

/** Why a plan cannot start: a pack the pressed pack needs cannot be installed. Null when it can. */
export function blockedTextOf(plan: InstallPlan, index: PackIndex): string | null {
  const missing = plan.unavailable.filter((one) => one.role === "required");
  if (missing.length === 0) return null;
  return `This pack needs ${unavailableNames(missing, index)}, so it cannot be installed now. Nothing was installed.`;
}

/** The box's included packs this game could not even try: named on its page once the rest is in. */
export function skippedTextOf(plan: InstallPlan, index: PackIndex): string | null {
  const skipped = plan.unavailable.filter((one) => one.role === "included");
  return skipped.length === 0 ? null : `Not installed with the set: ${unavailableNames(skipped, index)}.`;
}

/**
 * The page's "What's inside" paragraph for a box set, or the "Also installs" line for a pack that needs others: each
 * pack by name, marked when it is already installed. Undefined for a pack that needs and includes nothing.
 */
export function contentsParagraphOf(
  entry: PackIndexEntry,
  index: PackIndex,
  installed: ReadonlySet<string>,
): string | undefined {
  const nameOf = (id: string): string => index.packs.find((one) => one.id === id)?.name ?? id;
  const line = (id: string): string => `- ${nameOf(id)}${installed.has(id) ? " (installed)" : ""}`;
  const needs = requiredPacksOf(entry);
  const includes = includedPacksOf(entry);
  if (includes.length > 0) {
    const all = [...needs, ...includes];
    const what = all.length === 1 ? "this pack" : `these ${all.length} packs`;
    return [`Box set: one install also brings ${what}:`, ...all.map(line)].join("\n");
  }
  if (needs.length > 0) return [`Needs these packs, installed with it:`, ...needs.map(line)].join("\n");
  return undefined;
}

/** A step of a running plan, for the progress line ("Human Torch (3 of 12)"). */
export interface InstallStep {
  readonly name: string;
  readonly at: number;
  readonly of: number;
}

export const stepPrefixOf = (step: InstallStep | undefined): string =>
  step ? `${step.name} (${step.at} of ${step.of}): ` : "";

/** What the pressed pack's page says once a plan has run and some included packs failed. */
export function partialTextOf(failed: readonly InstallPlanItem[]): string | null {
  if (failed.length === 0) return null;
  const noun = failed.length === 1 ? "pack" : "packs";
  return `Installed, but ${failed.length} ${noun} of the set did not install: ${failed
    .map((item) => item.name)
    .join(
      ", ",
    )}. Install ${failed.length === 1 ? "it" : "them"} from ${failed.length === 1 ? "its" : "their"} own page.`;
}
