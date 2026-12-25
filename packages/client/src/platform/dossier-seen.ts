/**
 * Which of a run's changes each Dossier tab has already shown (#1680): per run and tab, how many attempts the run held
 * when the tab was last opened. In `localStorage` under an `mc-*` key like the other "seen" notes, with the storage
 * passed in so the rule is tested without a browser.
 */
export const DOSSIER_SEEN_KEY = "mc-dossier-seen";

/** The newest runs kept: an old run's note is worth less than an endlessly growing store. */
const KEEP = 60;

type PrefStorage = Pick<Storage, "getItem" | "setItem">;
type Seen = Readonly<Record<string, Readonly<Record<string, number>>>>;

const browserStorage = (): PrefStorage | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

function read(storage: PrefStorage | null): Seen {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(DOSSIER_SEEN_KEY) ?? "{}");
    return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Seen) : {};
  } catch {
    return {};
  }
}

/** How many of the run's attempts this tab has shown; 0 for a tab never opened. */
export function dossierSeen(runId: string, tab: string, storage: PrefStorage | null = browserStorage()): number {
  const count: unknown = read(storage)[runId]?.[tab];
  return typeof count === "number" ? count : 0;
}

export function rememberDossierSeen(
  runId: string,
  tab: string,
  attempts: number,
  storage: PrefStorage | null = browserStorage(),
): void {
  try {
    const { [runId]: run, ...others } = read(storage);
    if (run?.[tab] === attempts) return;
    const kept = Object.entries(others).slice(-(KEEP - 1));
    storage?.setItem(
      DOSSIER_SEEN_KEY,
      JSON.stringify({ ...Object.fromEntries(kept), [runId]: { ...run, [tab]: attempts } }),
    );
  } catch {
    // A full or blocked store only means a change may be marked new again.
  }
}
