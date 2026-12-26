/**
 * The Mission guide (issue #1678): what the box's insert says about the current scenario, over whatever launched it (the
 * campaign Briefing, Pause, the setup screen), in the Extras reader's page (`views/reader/mc-reader-page`). Its contents
 * are the guide's sections (`view/mission-guide.ts`), then the box's whole rulebook. It explains and never decides.
 *
 * Launched with `MissionGuideData`; Back closes it (on a phone, from a section first to the contents) and the opener is as
 * it was. The guide's sections show at once; the rulebook's words join them when its text is in.
 */
import { packScenarioRecords } from "@mc/mod-sdk/game";
import Phaser from "phaser";
import "@mc/ui";
import "../views/reader/mc-reader-page/mc-reader-page.js";
import { artLanguageNow } from "../art/art-source.js";
import { REPO_FILE_URL, bookById, loadBook, loadBookPages, type BookSpec } from "../content/books.js";
import { gameCards, gameScenarios } from "../content/game-deps.js";
import { MISSION_PAGES } from "../content/mission-pages.js";
import { CARDS_BY_ID, poolViewOfPacks } from "../content/pool.js";
import { loadedPacks } from "../packs/pack-registry.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import { openExternal } from "../platform/platform.js";
import { inputDevice } from "../platform/input-device.js";
import { hintGlyphOf } from "../dom/hint-glyph.js";
import { t } from "../i18n/translate.js";
import { onLanguageChange } from "../language-change.js";
import { campaignFrame } from "../ui/campaign-chrome.js";
import type { BookPage, BookSection } from "../view/book-model.js";
import { missionGuideOf } from "../view/mission-guide.js";
import type { ReaderEventDetail } from "../components/reader/shared/reader-events.types.js";
import { readerStopOrderOf } from "./extras-reader/page-model.js";
import {
  missionBookIdOf,
  missionBookOf,
  missionCampaignOf,
  missionDifferencesIn,
  missionPageModelOf,
  missionSchemesOf,
  missionSectionsOf,
  missionStoryOf,
  missionTitleOf,
  openSectionAfter,
  type MissionGuideData,
} from "./mission-guide/page-model.js";
import { toldBattleNow } from "./mission-guide/running-game.js";
import { toldNotesOf, type ToldBattle } from "../view/mission-told-model.js";
import { OverlayScene } from "./overlay/overlay-scene.js";
import { SCENES } from "./keys.js";

/** Contents beside the text from this width up (as the Extras reader). */
const SIDE_BY_SIDE_MIN = 820;
const BACK_HEIGHT = 44;
const PAGE_STEP = 320;

/** The run's packs' scenarios, else the table's, else an installed pack's (a Briefing has no game on the table). */
const scenarioOf = (scenarioId: string, packs: readonly PackRuntime[] = []) =>
  [...packScenarioRecords(packs), ...gameScenarios(), ...packScenarioRecords(loadedPacks())].find(
    (candidate) => (candidate.id as string) === scenarioId,
  ) ?? null;

export class MissionGuideOverlay extends OverlayScene<"mc-reader-page"> {
  #data: MissionGuideData = { scenarioId: "", campaignId: null };
  #box: BookSpec | null = null;
  #pages: readonly BookPage[] | null = null;
  #rulebook: readonly BookSection[] | null = null;
  #loading = false;
  /** What the battle under the guide had told when it opened (#1681). */
  #told: ToldBattle | null = null;
  #failed = false;
  #sections: readonly BookSection[] | null = null;
  #current = 0;
  /** The player has opened a section, so it stays open when the rulebook's own pages join the list. */
  #chosen = false;
  #query = "";
  /** A phone's single pane: the contents, or the open section. */
  #pane: "toc" | "text" = "toc";
  #searchFocused = false;
  #tocFromTop = true;
  #shownSection = -1;
  /** Which opening of this scene a late rulebook belongs to. */
  #visit = 0;

  constructor() {
    super(SCENES.missionGuide);
  }

  create(data: MissionGuideData): void {
    this.#data = data;
    this.#told = data.overBattle ? toldBattleNow() : null;
    const bookId = missionBookIdOf(data.scenarioId, scenarioOf(data.scenarioId, data.packs));
    this.#box = (bookId && bookById(bookId)) || null;
    this.#pages = null;
    this.#rulebook = null;
    this.#loading = this.#box !== null;
    this.#failed = false;
    this.#sections = null;
    // "Told in this battle" stands right after the mission's points, where there are any.
    const told = data.section === "told" && this.#told !== null;
    this.#current = told && missionDifferencesIn(data).length > 0 ? 1 : 0;
    // Kept open by its title when the rulebook's pages join the list.
    this.#chosen = told;
    this.#query = "";
    this.#pane = data.section ? "text" : "toc";
    this.#searchFocused = false;
    this.#tocFromTop = true;
    this.#shownSection = -1;
    const visit = ++this.#visit;
    const offLanguage = onLanguageChange(() => this.#draw());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#visit += 1;
      offLanguage();
    });
    const mounted = this.openOverlay({
      tag: "mc-reader-page",
      glyphs: true,
      redraw: () => this.#draw(),
      // A page with its own Back and no scrim to tap.
      onDismiss: null,
      field: () => ({
        isFocused: this.#searchFocused,
        blurInput: () => this.overlay?.element.searchField?.blurInput(),
      }),
      route: {
        blocked: () => this.#searchFocused,
        onCancel: () => this.#back(),
        // LB / RB read the previous or next section.
        onTab: (direction) => {
          const next = this.#current + direction;
          const total = this.#sections?.length ?? 0;
          if ((this.#sideBySide() || this.#pane === "text") && next >= 0 && next < total) this.#open(next);
        },
        onPage: (direction) => this.overlay?.element.textScroller?.scrollBy({ top: direction * PAGE_STEP }),
        onScroll: (_dx, dy) => this.overlay?.element.textScroller?.scrollBy({ top: dy }),
      },
    })!;
    mounted.element.addEventListener("mc-reader", (event) => this.#heard(event.detail));
    this.#draw();
    const box = this.#box;
    if (!box) return;
    Promise.all([loadBookPages(box), loadBook(box)]).then(
      ([loadedPages, rulebook]) => {
        if (visit !== this.#visit) return;
        this.#pages = loadedPages;
        this.#rulebook = rulebook;
        this.#loading = false;
        this.#tocFromTop = true;
        // Only now does the list shift: the open guide section (their titles differ) is found again.
        this.#draw(this.#chosen ? (this.#sections?.[this.#current]?.title ?? null) : null);
      },
      () => {
        if (visit !== this.#visit) return;
        this.#loading = false;
        this.#failed = true;
        this.#draw();
      },
    );
  }

  #heard(detail: ReaderEventDetail): void {
    if (detail.type === "search-focus") {
      this.#searchFocused = detail.focused;
      return;
    }
    if (detail.type === "search") {
      if (detail.value === this.#query) return;
      this.#query = detail.value;
      this.#tocFromTop = true;
      return this.#draw();
    }
    if (!this.takePress()) return;
    switch (detail.type) {
      case "back":
      case "contents":
        return this.#back();
      case "toc":
        return this.#open(detail.index);
      case "prev":
        return this.#open(this.#current - 1);
      case "next":
        return this.#open(this.#current + 1);
      case "pdf": {
        const pdf = this.#box?.pdfs[detail.index];
        if (pdf) openExternal(REPO_FILE_URL(pdf.path));
        return;
      }
    }
  }

  #back(): void {
    if (this.#pane === "text" && !this.#sideBySide()) {
      this.#pane = "toc";
      this.#draw();
      return;
    }
    this.close();
  }

  #sideBySide(): boolean {
    return this.scale.gameSize.width >= SIDE_BY_SIDE_MIN;
  }

  #open(index: number): void {
    const total = this.#sections?.length ?? 0;
    if (total === 0) return;
    this.#current = Math.max(0, Math.min(total - 1, index));
    this.#chosen = true;
    this.#pane = "text";
    this.#draw();
  }

  #draw(keepTitle: string | null = null): void {
    const lang = artLanguageNow();
    const { scenarioId, nodeId, modes, toggles, packs, mainSchemeStageIds } = this.#data;
    const scenario = scenarioOf(scenarioId, packs);
    const differences = missionDifferencesIn(this.#data);
    const told = this.#told ? toldNotesOf(this.#told) : [];
    const guide = missionGuideOf({
      differences,
      told,
      scenarioId,
      pages: MISSION_PAGES.get(scenarioId) ?? null,
      book: this.#pages,
      campaign: missionCampaignOf(this.#data),
      ...(nodeId ? { nodeId } : {}),
      balanced: modes?.campaign?.balanced === true,
      ...(toggles ? { toggles } : {}),
      story: missionStoryOf(this.#data, lang),
      lang,
      schemes: missionSchemesOf(
        scenario,
        (id) =>
          CARDS_BY_ID.get(id) ??
          poolViewOfPacks(packs ?? []).cardsById.get(id) ??
          gameCards().find((card) => (card.id as string) === id) ??
          poolViewOfPacks(loadedPacks()).cardsById.get(id),
        lang,
        mainSchemeStageIds,
      ),
    });
    this.#sections = missionSectionsOf({
      guide,
      translated: (differences.length > 0 ? 1 : 0) + (told.length > 0 ? 1 : 0),
      book: this.#rulebook,
      loading: this.#loading,
      failed: this.#failed,
      lang,
    });
    const current = openSectionAfter(this.#sections, this.#current, keepTitle);
    if (current !== this.#current && this.#shownSection === this.#current) this.#shownSection = current;
    this.#current = current;
    const { phone, width, height } = campaignFrame(this);
    const wide = width >= SIDE_BY_SIDE_MIN;
    const input = inputDevice();
    const glyphs = this.glyphs;
    glyphs?.reset();
    const backGlyph = glyphs ? hintGlyphOf(glyphs.glyph("back", ["cancel"], "ink", BACK_HEIGHT)) : null;
    glyphs?.settled();
    const model = missionPageModelOf({
      book: missionBookOf(missionTitleOf(scenario, lang), this.#box),
      sections: this.#sections,
      failed: this.#failed,
      current: this.#current,
      query: this.#query,
      pane: this.#pane,
      wide,
      phone,
      height,
      padKeyboard: input.mode === "pad" && input.pad?.steam === true,
      backGlyph,
      backLabel: t("missionGuide.back"),
    });
    this.present((element) => (element.model = model), {
      before: () => this.#scrollAsNeeded(),
      order: (stops) => readerStopOrderOf([...stops.keys()], wide, this.#pane),
    });
  }

  /** A new query's list and a new section read from their top; a redraw of the same one keeps the place. */
  #scrollAsNeeded(): void {
    const element = this.overlay?.element;
    if (!element) return;
    const toc = element.contentsScroller;
    if (this.#tocFromTop && toc) {
      toc.scrollTop = 0;
      this.#tocFromTop = false;
    }
    const shown = (this.#sideBySide() || this.#pane === "text") && this.#sections ? this.#current : -1;
    if (shown === this.#shownSection) return;
    const text = element.textScroller;
    if (text) text.scrollTop = 0;
    this.#shownSection = shown;
  }
}
