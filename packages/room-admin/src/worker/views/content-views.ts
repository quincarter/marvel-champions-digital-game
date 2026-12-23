/** The Content page, as the page draws it, but for what the server stores (`storage-views.ts`). Pure. */
import { hasSearchWords, prepareDocuments, rankDocuments } from "@mc/ui/text-search";
import { isModId } from "@mc/sync-worker/room-content-protocol";
import type { AdminSettings, AdminStoreMod } from "../../api/admin-api.types.js";
import type { ContentView, ModRowView, ModSearchView } from "../../protocol/admin-protocol.js";
import type { Format } from "../format.js";

/** The most mods offered at once: more are a search away. */
const SHOWN = 6;

/** `needs` puts into words the mods it needs that are not on the list. */
const rowOf = (
  { id, name, creator, needs }: AdminStoreMod,
  chosen: readonly string[],
  store: ReadonlyMap<string, AdminStoreMod>,
  format: Format,
  needsWords: (names: string, count: number) => string,
): ModRowView => {
  const missing = needs.filter((need) => !chosen.includes(need)).map((need) => store.get(need)?.name ?? need);
  return {
    id,
    name,
    detail: [
      creator && format.text.content.mods.by(creator),
      id,
      missing.length > 0 && needsWords(missing.join(", "), missing.length),
    ]
      .filter(Boolean)
      .join(" · "),
  };
};

function searchView(
  chosen: readonly string[],
  mods: readonly AdminStoreMod[] | "away" | null,
  query: string,
  format: Format,
): ModSearchView {
  const t = format.text.content.mods;
  const store = mods === "away" ? [] : (mods ?? []);
  const left = store.filter(({ id }) => !chosen.includes(id));
  const words = query.trim();
  const byId = new Map(store.map((mod) => [mod.id, mod]));
  const matches =
    words === ""
      ? left
      : hasSearchWords(words)
        ? rankDocuments(
            prepareDocuments(left.map(({ id, name, creator }) => ({ id, primary: [name, id], secondary: [creator] }))),
            words,
          ).map(({ id }) => byId.get(id)!)
        : [];
  const found = matches.slice(0, SHOWN).map((mod) => rowOf(mod, chosen, byId, format, t.brings));
  const typed = words.toLowerCase();
  // A mod the store doesn't list (or a store that can't be read) is added by its exact id, after what it does list.
  if (mods !== null && isModId(typed) && !chosen.includes(typed) && !store.some(({ id }) => id === typed)) {
    found.push({ id: typed, name: typed, detail: mods === "away" ? "" : t.byId });
  }
  const more = matches.length - SHOWN;
  const note =
    mods === null
      ? t.loading
      : mods === "away"
        ? t.away
        : more > 0
          ? t.more(more)
          : found.length > 0 || chosen.includes(typed)
            ? ""
            : words === "" && store.length > 0
              ? t.all
              : t.none;
  return { query, found, note };
}

export function contentView(
  settings: AdminSettings,
  mods: readonly AdminStoreMod[] | "away" | null,
  query: string,
  format: Format,
): Omit<ContentView, "storage" | "storageError"> {
  const { content: t } = format.text;
  const store = new Map(mods === "away" ? [] : (mods ?? []).map((mod) => [mod.id, mod]));
  const chosenRow = (id: string): ModRowView => {
    const mod = store.get(id);
    if (mod) return rowOf(mod, settings.chosenMods, store, format, t.mods.lacks);
    // Only a store that was read can say a mod is not in it.
    return { id, name: id, detail: Array.isArray(mods) ? t.mods.byId : "" };
  };
  return {
    page: "content",
    title: t.title,
    subtitle: t.subtitle,
    players: {
      welcome: settings.welcome,
      rule: settings.modRule,
      mods:
        settings.modRule === "chosen"
          ? { chosen: settings.chosenMods.map(chosenRow), search: searchView(settings.chosenMods, mods, query, format) }
          : null,
    },
  };
}
