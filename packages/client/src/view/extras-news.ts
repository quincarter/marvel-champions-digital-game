/**
 * What just opened in Extras, for the "New song earned" notice (#191): every open entry and every open picture inside
 * an open gallery, by a stable id, so the notice can tell what is new since it last looked.
 *
 * No Phaser: `scenes/music-button.ts` looks every second (`ExtrasWatch`) and draws the notice.
 */
import { artLanguageNow } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { t } from "../i18n/translate.js";
import { EXTRAS_ENTRIES, type Extras, type ExtrasEntry, type ExtrasTab } from "../progression/extras.js";

export interface ExtrasNewsItem {
  readonly id: string;
  readonly tab: ExtrasTab;
  readonly title: string;
}

/** Everything open, by id: each entry, and each picture of a gallery past its first (a villain's defeat scene). */
export function openExtrasOf(
  extras: Pick<Extras, "isOpen" | "openSlides">,
  entries: readonly ExtrasEntry[] = Object.values(EXTRAS_ENTRIES).flat(),
): Map<string, ExtrasNewsItem> {
  const open = new Map<string, ExtrasNewsItem>();
  for (const entry of entries) {
    if (!extras.isOpen(entry.unlock)) continue;
    open.set(entry.id, { id: entry.id, tab: entry.tab, title: entry.title });
    extras.openSlides(entry.content).forEach((slide, index) => {
      // A promo card's faces open together: one card, one notice.
      if (index === 0 || (entry.content.kind === "gallery" && entry.content.promoSetId)) return;
      const id = `${entry.id}#${slide.caption}#${index}`;
      open.set(id, { id, tab: entry.tab, title: slide.caption });
    });
  }
  return open;
}

/** What is open now that `known` hadn't seen, in Extras' own order. */
export function newExtrasOf(known: ReadonlySet<string>, open: ReadonlyMap<string, ExtrasNewsItem>): ExtrasNewsItem[] {
  return [...open.values()].filter((item) => !known.has(item.id));
}

/** Whether an entry came with a pack (`progression/pack-extras.ts`). Such an entry has one picture, so one item. */
const ofPack = ({ unlock }: ExtrasEntry): boolean =>
  unlock.kind === "packIssueWon" || unlock.kind === "packCampaignWon";

/**
 * What each look at Extras finds newly open. Three things are learned without a word: whatever is open at the first
 * look, everything "Unlock everything" opens, and a picture already earned when its pack loads (packs load after the
 * first look).
 */
export class ExtrasWatch {
  readonly #known = new Set<string>();
  /** Every pack entry seen listed, open or locked. */
  readonly #listed = new Set<string>();
  #primed = false;
  #everything = false;

  look(
    extras: Pick<Extras, "isOpen" | "openSlides" | "everything">,
    entries: readonly ExtrasEntry[] = Object.values(EXTRAS_ENTRIES).flat(),
  ): ExtrasNewsItem[] {
    const open = openExtrasOf(extras, entries);
    for (const { id } of entries.filter(ofPack)) {
      if (!this.#listed.has(id) && open.has(id)) this.#known.add(id);
      this.#listed.add(id);
    }
    const quiet = !this.#primed || (extras.everything && !this.#everything);
    const fresh = quiet ? [] : newExtrasOf(this.#known, open);
    for (const id of open.keys()) this.#known.add(id);
    this.#primed = true;
    this.#everything = extras.everything;
    return fresh;
  }
}

/**
 * The notice's two lines: what kind of thing, then which. One item names itself ("New song earned" / "The Rhino Has
 * Fallen"); several of a kind are counted ("3 new songs earned"); a mix is "4 new extras unlocked". The second line
 * names the first and counts the rest. Songs lead, since they are what the player hears next.
 */
export function extrasNewsHeadline(
  items: readonly ExtrasNewsItem[],
  lang: CardLanguage = artLanguageNow(),
): {
  readonly label: string;
  readonly title: string;
} {
  if (items.length === 0) return { label: "", title: "" };
  const sorted = [...items].sort((a, b) => Number(b.tab === "music") - Number(a.tab === "music"));
  const first = sorted[0]!;
  if (items.length === 1) return { label: t(`extrasNews.one.${first.tab}`, undefined, lang), title: first.title };
  const sameTab = items.every((item) => item.tab === first.tab);
  return {
    label: sameTab
      ? t(`extrasNews.many.${first.tab}`, { count: items.length }, lang)
      : t("extrasNews.mixed", { count: items.length }, lang),
    title: t("extrasNews.andMore", { first: first.title, count: items.length - 1 }, lang),
  };
}
