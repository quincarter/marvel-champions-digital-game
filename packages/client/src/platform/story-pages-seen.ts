/**
 * Which story pages (#1682) each campaign run has already shown, so a reload or a return never repeats one. In
 * `localStorage` under an `mc-*` key like the other "seen" notes (`dossier-seen.ts`), never in the run's own record.
 */
export const STORY_PAGES_SEEN_KEY = "mc-story-pages-seen";

/** The newest runs kept. */
const KEEP = 60;

type PrefStorage = Pick<Storage, "getItem" | "setItem">;
type Seen = Readonly<Record<string, readonly string[]>>;

const browserStorage = (): PrefStorage | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

function read(storage: PrefStorage | null): Seen {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(STORY_PAGES_SEEN_KEY) ?? "{}");
    return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Seen) : {};
  } catch {
    return {};
  }
}

const listOf = (value: unknown): readonly string[] => (Array.isArray(value) ? (value as string[]) : []);

/** This app session's reads, so a full or blocked store never sends the player back to a page for good. */
const session = new Map<string, Set<string>>();

/** Not shown again until the app is next opened: a page whose picture never came up, so it is not stored as read. */
export function holdStoryPages(runId: string, pageIds: readonly string[]): void {
  session.set(runId, new Set([...(session.get(runId) ?? []), ...pageIds]));
}

export function storyPagesSeen(runId: string, storage: PrefStorage | null = browserStorage()): ReadonlySet<string> {
  return new Set([...listOf(read(storage)[runId]), ...(session.get(runId) ?? [])]);
}

export function rememberStoryPagesSeen(
  runId: string,
  pageIds: readonly string[],
  storage: PrefStorage | null = browserStorage(),
): void {
  if (pageIds.length === 0) return;
  holdStoryPages(runId, pageIds);
  try {
    const { [runId]: run, ...others } = read(storage);
    const next = [...new Set([...listOf(run), ...pageIds])];
    const kept = Object.entries(others).slice(-(KEEP - 1));
    storage?.setItem(STORY_PAGES_SEEN_KEY, JSON.stringify({ ...Object.fromEntries(kept), [runId]: next }));
  } catch {
    // A full or blocked store: the session's note above still holds it until the app is closed.
  }
}
