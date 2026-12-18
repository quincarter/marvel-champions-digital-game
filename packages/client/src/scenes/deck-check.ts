/**
 * Deck check (W1, docs/phase4-screen-gaps.md §3, P04/D04): a deck's resource curve, composition, legality and full card
 * list at a glance, with "Edit deck" back into the builder and "Start game ▸" into the setup flow — reached from the
 * Decks screen's "Check" button on every row and from Seats' "Deck check ▸" for the active seat.
 *
 * The whole screen is one page element, `mc-deck-check-page` (`views/deck-check/`), made of section elements
 * (`components/deck-check/`): the wide layout's rail, cards and ink panel, or a narrow layout's tab strip, one tab's body
 * and footer. This scene only mounts it, sets its properties from the view model (`view/deck-check-page-model.ts`: every
 * number is `view/deck-stats.ts`'s and the engine's own legality verdict, `view/deck-list-model.ts`'s), and handles its
 * events: back, edit, start, sort, tab, filter, an aspect tip, a tap on a card. It keeps the focus route (the page's
 * `data-stop` parts, read by `dom/element-stops.ts`) and the card hover popover (`dom/card-events.ts`).
 *
 * The rail's type filter chips are a display filter only, like the builder's.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../views/deck-check/mc-deck-check-page/mc-deck-check-page.js";
import type { PictureSource } from "@mc/ui";
import type { CoreAspect, Deck } from "@mc/content";
import { POOL_VERSION, currentCardsById, currentDeps, currentPool } from "../content/pool.js";
import { artLanguageNow, type ArtSource } from "../art/art-source.js";
import { startShowcase, type ShowcasePicture } from "../art/deck-showcase-client.js";
import { cardCorners } from "../art/card-corners.js";
import { deckShowcaseSpec, showcaseFileName, showcaseMarks, type ShowcaseUsage } from "../view/deck-showcase-model.js";
import { deckOptionOf } from "../view/deck-list-model.js";
import { identityLabelOf } from "../view/deck-names.js";
import { deckInsightsNow } from "../progression/card-play.js";
import { deckKeyToString } from "../view/results-history.js";
import { keyOf } from "./decks/decks-list-model.js";
import { copyPicture, savePicture, sharePicture, sharesLikeAPhone, type SaveResult } from "../save-data/picture-out.js";
import type { ShowcasePreviewAction } from "../components/deck-check/shared/deck-check-events.types.js";
import { PackLeases, isPackArtKey, leasePackUrl, refreshPackArt, type PackUrlLease } from "../art/pack-art.js";
import { nextDeckListSort, type DeckListSort, type PlayerCardType } from "../view/deck-stats.js";
import { addCommunityDeck, testedEntryOf } from "../view/community-decks-model.js";
import { onArtChange, onLanguageChange } from "../language-change.js";
import { testedCatalog } from "../view/seatable-decks.js";
import type { CampaignDeckVerdict } from "../view/campaign-deck-edit-model.js";
import { deckCheckFocusOrder } from "../view/screen-focus.js";
import { deckCheckLayout, type DeckCheckTab } from "../view/deck-check-layout.js";
import {
  TYPE_FILTERS,
  deckCheckPageModel,
  type DeckCheckModelResult,
  type ShowcaseState,
} from "../view/deck-check-page-model.js";
import { appSession } from "../session.js";
import { cardSizeFactor } from "../settings.js";
import { type HoverPreview, resetHoverCards } from "../ui/card-hover-preview.js";
import { deckBuilderView, rememberDeckListSort } from "../platform/deck-builder-view.js";
import { surface } from "../tokens.js";
import { cssOf } from "../ui/theme.js";
import { FocusRoute, type FocusStop } from "./focus-route.js";
import type { DeckBuilderSceneData } from "./deck-builder.js";
import type { AspectLessonSceneData } from "./aspect-lesson.js";
import { SCENES, type SceneKey } from "./keys.js";
import { fadeScreenIn, goToScreen } from "../ui/transitions.js";
import { t, type MessageKey } from "../i18n/translate.js";
import { mountElement, type MountedElement } from "../dom/element-region.js";
import { bindStopFocus, focusStopsOf } from "../dom/element-stops.js";
import { bindRegionCards, type RegionCards } from "../ui/region-card-interaction.js";
import { ControlGlyphs } from "../dom/control-glyphs.js";
import { domFocusRing } from "../dom/dom-ring.js";
import { renderNow } from "../dom/dom-region.js";
import { isDesktopType } from "../ui/desktop-type.js";
import type { DeckCheckEventDetail } from "../components/deck-check/shared/deck-check-events.types.js";
import { DECK_CHECK_RENDERED } from "../components/deck-check/shared/deck-check-events.types.js";

export interface DeckCheckSceneData {
  readonly deck: Deck;
  /** Where Back returns — defaults to the Decks screen, so a caller that only has a deck can still open this. */
  readonly returnTo?: { readonly scene: SceneKey; readonly data?: object };
  /**
   * "Start game ▸"'s handler; W2's Seats supplies one that continues to Table setup. It receives *this* scene so
   * the handler can `from.scene.start(...)` and thereby stop Deck check — a closure over the caller's own (already
   * stopped) scene would start the next screen underneath this one. Absent: Start game draws unavailable with its
   * reason rather than being omitted.
   */
  readonly onStartGame?: (from: Phaser.Scene) => void;
  /** The count and status to show instead of the loose-deck rules': a campaign deck is judged by its campaign. */
  readonly verdict?: CampaignDeckVerdict;
  /** The narrow layout's tab to open on (dev jumps and tests); defaults to Curve. */
  readonly tab?: DeckCheckTab;
}

type Page = MountedElement<HTMLElementTagNameMap["mc-deck-check-page"]>;

const PAGE = 0.85;
/** The heights the glyphs hung on Back and over the tab strip are drawn for. */
const BACK_HEIGHT = 44;
const TAB_HINT_HEIGHT = 14;
/** Below this width a narrow layout is a phone's: its title sits under the dark mode tab. */
const PHONE_WIDTH = 600;

/**
 * What "Edit deck" opens. A tested community deck is an offer, never stored, so the builder gets the player's own
 * editable copy of it (a new id, credited to its MarvelCDB decklist) rather than a deck it would save under the
 * offer's id. Any other deck is edited as it is.
 */
function editableCopyOf(deck: Deck): Deck {
  const entry = testedEntryOf(deck, testedCatalog());
  return entry
    ? addCommunityDeck(entry, {
        poolVersion: POOL_VERSION,
        now: () => new Date().toISOString(),
        newId: () => crypto.randomUUID(),
      })
    : deck;
}

export class DeckCheckScene extends Phaser.Scene {
  #deck!: Deck;
  #returnTo!: { readonly scene: SceneKey; readonly data?: object };
  #deckSort: DeckListSort = "aspect";
  #onStartGame: ((from: Phaser.Scene) => void) | undefined;
  #verdict: DeckCheckSceneData["verdict"];
  /** The Showcase preview (#1443, #1556): open or shut, its picture, and what came of the last press in it. */
  #showcase: ShowcaseProgress = CLOSED_SHOWCASE;
  /** Bumped by each press and each visit, so a picture finished after it was left says nothing. */
  #showcaseGeneration = 0;
  /** The picture being made, cancelled when another is asked for or the preview shuts. */
  #making: MadeShowcaseJob | null = null;
  /** The picture on show, whose job a computer keeps for Copy until it is replaced or the preview shuts. */
  #shown: MadeShowcaseJob | null = null;
  #activeTab: DeckCheckTab = "curve";
  /** Wide only: the rail's own type filter, applied to the cards (a display filter, never a deckbuilding rule). */
  #typeFilter: PlayerCardType | null = null;
  /** Which aspect's tip is open, if any — wide only. */
  #openTip: string | null = null;
  #alive = false;
  #leaving = false;
  #page: Page | null = null;
  readonly #leases = new PackLeases();
  #route: FocusRoute | null = null;
  #cardUi: RegionCards | null = null;
  #hover: HoverPreview | null = null;
  #unbind: (() => void) | null = null;
  /** The last view model: the faces for Inspect, and the cards and faces the route's order names. */
  #result: DeckCheckModelResult | null = null;
  /** The cards list reads from its top on the next draw (a new filter, sort or tab). */
  #fromTop = false;
  #syncQueued = false;
  #glyphs!: ControlGlyphs;
  /** The page's focus stops as last read: Escape's Back is the stop named `back`. */
  #stops = new Map<string, FocusStop>();

  constructor() {
    super(SCENES.deckCheck);
  }

  create(data: DeckCheckSceneData): void {
    this.#alive = true;
    this.#leaving = false;
    this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    this.#deck = data.deck;
    this.#returnTo = data.returnTo ?? { scene: SCENES.decks };
    this.#deckSort = deckBuilderView().deckSort;
    this.#onStartGame = data.onStartGame;
    this.#verdict = data.verdict;
    this.#showcase = CLOSED_SHOWCASE;
    this.#showcaseGeneration++;
    this.#activeTab = data.tab ?? "curve";
    this.#typeFilter = null;
    this.#openTip = null;
    this.#page = null;
    this.#result = null;
    this.#glyphs = new ControlGlyphs(this, () => this.#compose());
    this.scale.on("resize", this.#compose, this);
    // A pack picture that resolves later, or a card language switch (#390), reads the screen again.
    const artOff = onArtChange(() => {
      if (this.sys.isActive()) this.#compose();
    });
    const languageOff = onLanguageChange(() => {
      if (this.sys.isActive()) this.#compose();
    });
    resetHoverCards(this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#alive = false;
      this.#endShowcaseJobs();
      if (this.#showcase.src) URL.revokeObjectURL(this.#showcase.src);
      this.#showcase = CLOSED_SHOWCASE;
      this.scale.off("resize", this.#compose, this);
      artOff();
      languageOff();
      this.#cardUi?.destroy();
      this.#cardUi = null;
      this.#hover = null;
      this.#unbind?.();
      this.#unbind = null;
      this.#leases.dispose();
      this.#glyphs.dispose();
      this.#page = null;
    });
    this.#mount();
    this.#route = new FocusRoute(this, {
      ring: domFocusRing,
      blocked: () => this.scene.isActive(SCENES.inspect),
      onCancel: () => {
        // The Showcase preview closes first, then an open aspect tip; the next B leaves.
        if (this.#showcase.open) this.#closeShowcase();
        else if (this.#openTip !== null) this.#closeTip();
        else this.#stops.get("back")?.activate();
      },
      // LB / RB step Curve, Cards and Aspect on a narrow screen; the wide layout has no strip, so they page the cards.
      // None of the screen's own keys reach it under the Showcase preview, which shows its picture whole.
      onTab: (direction) => {
        if (this.#showcase.open) return;
        if (this.#wide()) {
          this.#pageBy(direction);
          return;
        }
        const order: readonly DeckCheckTab[] = ["curve", "cards", "aspect"];
        const next = order[order.indexOf(this.#activeTab) + direction];
        if (next) this.#setTab(next);
      },
      onScroll: (_dx, dy) => {
        if (!this.#showcase.open) this.#page?.element.cardScroller?.scrollBy({ top: dy });
      },
      onPage: (direction) => this.#pageBy(direction),
      onHomeEnd: (edge) => {
        if (this.#showcase.open) return;
        this.#page?.element.cardScroller?.scrollTo({ top: edge === "home" ? 0 : Number.MAX_SAFE_INTEGER });
      },
    });
    this.#compose();
    fadeScreenIn(this);
  }

  /** Mounts the page and wires what it says and what hovers over it. */
  #mount(): void {
    const { width, height } = this.scale.gameSize;
    const mounted = mountElement(this, "mc-deck-check-page", { x: 0, y: 0, width, height });
    this.#page = mounted;
    const { element, region } = mounted;
    element.addEventListener("mc-deck-check", (event) => this.#heard(event.detail));
    element.addEventListener(DECK_CHECK_RENDERED, () => this.#queueStops());
    element.addEventListener("mc-image-error", (event) => {
      const { key, src } = event.detail;
      if (key) refreshPackArt(key, src ?? undefined);
    });
    this.#unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key));
    this.#cardUi = bindRegionCards(this, region, { fallbackFace: { kind: "front" } });
    this.#hover = this.#cardUi.hover;
  }

  #wide(): boolean {
    const { width, height } = this.scale.gameSize;
    return deckCheckLayout({ width, height }).wide;
  }

  #pageBy(direction: 1 | -1): void {
    if (this.#showcase.open) return;
    const scroller = this.#page?.element.cardScroller;
    scroller?.scrollBy({ top: direction * scroller.clientHeight * PAGE });
  }

  #setTab(tab: DeckCheckTab): void {
    if (tab === this.#activeTab) return;
    this.#activeTab = tab;
    this.#fromTop = true;
    this.#compose();
  }

  #closeTip(): void {
    this.#openTip = null;
    if (this.#page) this.#page.element.openTip = null;
  }

  /** The page said something (a tap, or the focus route's click on a stop). */
  #heard(detail: DeckCheckEventDetail): void {
    if (this.#leaving) return;
    switch (detail.type) {
      case "back":
        return this.#goBack();
      case "edit":
        return this.#edit();
      case "start":
        return this.#start();
      case "showcase":
        return this.#onShowcase();
      case "showcase-preview":
        return this.#onPreview(detail.action);
      case "sort":
        this.#deckSort = nextDeckListSort(this.#deckSort);
        rememberDeckListSort(this.#deckSort);
        this.#fromTop = true;
        return this.#compose();
      case "tab":
        return this.#setTab(detail.tab);
      case "filter":
        this.#typeFilter = TYPE_FILTERS.find((f) => f.id === detail.filter)?.type ?? null;
        this.#fromTop = true;
        return this.#compose();
      case "tip":
        this.#openTip = this.#openTip === detail.aspect ? null : detail.aspect;
        if (this.#page) this.#page.element.openTip = this.#openTip;
        this.#queueStops();
        return;
      case "tip-link":
        this.scene.launch(SCENES.aspectLesson, {
          aspect: detail.aspect as CoreAspect,
          backTo: "previous",
        } satisfies AspectLessonSceneData);
        return;
      case "tip-close":
        return this.#closeTip();
      case "card":
        return this.#inspect(detail.key);
    }
  }

  #goBack(): void {
    this.#leaving = true;
    goToScreen(this, this.#returnTo.scene, this.#returnTo.data);
  }

  /** Back in the builder when it opened this screen, on the deck it handed over; else a builder opened on this deck. */
  #edit(): void {
    this.#leaving = true;
    if (this.#returnTo.scene === SCENES.deckBuilder) goToScreen(this, SCENES.deckBuilder, this.#returnTo.data);
    else goToScreen(this, SCENES.deckBuilder, { deck: editableCopyOf(this.#deck) } satisfies DeckBuilderSceneData);
  }

  #start(): void {
    if (!this.#onStartGame) return;
    this.#leaving = true;
    this.#onStartGame(this);
  }

  /** The Showcase press (#1443, #1556): the preview opens and the picture is made in it, without usage at first. */
  #onShowcase(): void {
    if (this.#showcase.open) return;
    this.#showcase = { ...CLOSED_SHOWCASE, open: true, phone: sharesLikeAPhone() };
    this.#makeShowcase(false);
  }

  /**
   * Makes the picture with Show usage `usageOn`. The last picture stays on show, dimmed, until the new one is made; the
   * switch says its new state only then, so a picture that fails leaves the switch as it was, over the picture it
   * describes. A picture still being made for an earlier press is cancelled (its worker ended).
   */
  #makeShowcase(usageOn: boolean): void {
    this.#making?.cancel();
    this.#making = null;
    const generation = ++this.#showcaseGeneration;
    const current = (): boolean => this.#alive && generation === this.#showcaseGeneration && this.#showcase.open;
    this.#setShowcase({ ...this.#showcase, busy: true, message: undefined, tone: undefined });
    void (async () => {
      const usage = usageOn ? await this.#deckUsage() : null;
      if (!current()) return;
      const job = this.#startShowcase(usage);
      this.#making = job;
      const made = await job.picture;
      if (this.#making === job) this.#making = null;
      if (!current() || !made) {
        job.cancel();
        if (current()) this.#setShowcase({ ...this.#showcase, busy: false, message: "failed", tone: "error" });
        return;
      }
      // The picture on show until now is let go: its worker (kept for Copy) ends.
      this.#shown?.cancel();
      this.#shown = job;
      if (this.#showcase.src) URL.revokeObjectURL(this.#showcase.src);
      this.#setShowcase({
        ...this.#showcase,
        busy: false,
        usage: usageOn,
        marks: made.marks,
        picture: made.picture,
        src: URL.createObjectURL(made.picture.jpeg),
        // The switch is on, but the deck has no finished games to show.
        ...(usageOn && !usage ? { message: "usageNone" as const, tone: "error" as const } : {}),
      });
    })();
  }

  /** This deck's games, as the stats worker folds them (`view/deck-insights.ts`); null with none finished. */
  async #deckUsage(): Promise<ShowcaseUsage | null> {
    try {
      const insights = await deckInsightsNow(() => appSession().store.listSaves());
      const play = insights.decks[deckKeyToString(keyOf(this.#deck))];
      return play && play.games > 0 ? play : null;
    } catch {
      return null;
    }
  }

  /** A press in the preview. Save, Copy and Share hand out the picture already made, in the press that asks. */
  #onPreview(action: ShowcasePreviewAction): void {
    const showcase = this.#showcase;
    if (!showcase.open) return;
    if (action === "close") return this.#closeShowcase();
    if (showcase.busy) return;
    if (action === "usage") return this.#makeShowcase(!showcase.usage);
    const picture = showcase.picture;
    if (!picture) return;
    const generation = this.#showcaseGeneration;
    const current = (): boolean => this.#alive && generation === this.#showcaseGeneration && this.#showcase.open;
    const said = (message: ShowcaseMessage | undefined, tone?: "success" | "error"): void => {
      if (current()) this.#setShowcase({ ...this.#showcase, message, tone });
    };
    const name = showcaseFileName(this.#deck.name);
    if (action === "copy") {
      // The PNG is encoded now, for the clipboard only: its promise goes to the clipboard in this press.
      void copyPicture(picture.png()).then((copied) =>
        copied ? said("copied", "success") : said("copyFailed", "error"),
      );
      return;
    }
    if (action === "save") {
      void savePicture(name, picture.jpeg, SHOWCASE_DIALOG()).then((saved) => said(...savedMessage(saved)));
      return;
    }
    const file = new File([picture.jpeg], name, { type: "image/jpeg" });
    void sharePicture(file).then(
      async (result) => {
        if (result === "shared") return said("shared", "success");
        // Closing the sheet keeps the picture for another try.
        if (result === "closed") return;
        // No sheet, or it refused (no user activation left): save by any other route, never the sheet again.
        said(...savedMessage(await savePicture(name, picture.jpeg, SHOWCASE_DIALOG(), false)));
      },
      () => said("failed", "error"),
    );
  }

  /** Shuts the preview: every picture job it started ends, and the picture's URL is let go. */
  #closeShowcase(): void {
    this.#showcaseGeneration++;
    this.#endShowcaseJobs();
    if (this.#showcase.src) URL.revokeObjectURL(this.#showcase.src);
    this.#setShowcase(CLOSED_SHOWCASE);
  }

  #endShowcaseJobs(): void {
    this.#making?.cancel();
    this.#shown?.cancel();
    this.#making = null;
    this.#shown = null;
  }

  /**
   * The deck's picture, made in a worker; the pack pictures it shows are held until it is made. A computer's job keeps
   * its painted picture for Copy; a phone's shares the JPEG and stops at once.
   */
  #startShowcase(usage: ShowcaseUsage | null): MadeShowcaseJob {
    const deck = this.#deck;
    const language = artLanguageNow();
    const held: PackUrlLease[] = [];
    const spec = deckShowcaseSpec({
      deck,
      pool: currentPool(),
      cardsById: currentCardsById(),
      heroName: identityLabelOf(deckOptionOf(deck, currentPool(), POOL_VERSION, currentDeps()), language) ?? deck.name,
      language,
      corners: cardCorners(),
      usage,
      urlOf: (source) => {
        if (!source) return null;
        if (!isPackArtKey(source.key)) return source.url;
        // Held as a decode, so a texture eviction doesn't revoke the URL while the worker is still fetching it.
        const lease = leasePackUrl(source.key, { decode: true });
        if (lease) held.push(lease);
        return lease?.url ?? source.url;
      },
    });
    const job = startShowcase(spec, { keepForPng: !this.#showcase.phone });
    const marks = showcaseMarks(spec);
    const picture = job.picture.then((made) => (made ? { picture: made, marks } : null));
    void picture.finally(() => {
      for (const lease of held) lease.release();
    });
    return { picture, cancel: job.cancel };
  }

  #setShowcase(state: ShowcaseProgress): void {
    this.#showcase = state;
    if (this.#alive) this.#compose();
  }

  /** A tap on a card cell (`card:<id>`) or a face tile (`face:<id>`) opens Inspect on it. */
  #inspect(key: string): void {
    const face = this.#result?.faces.get(key);
    if (face) this.scene.launch(SCENES.inspect, { card: { cardId: face.cardId, face: face.face } });
    else if (key.startsWith("card:"))
      this.scene.launch(SCENES.inspect, { card: { cardId: key.slice("card:".length), face: { kind: "front" } } });
  }

  /** A scan's picture: its URL (held while shown) cropped toward the top, where a card's art and title sit. */
  #pictureOf(source: ArtSource | null): PictureSource {
    const held = this.#leases.image(source);
    return {
      src: held.src,
      cover: { x: 0.5, y: 0.2 },
      missing: t("deckCheck.noScan"),
      ...(held.retry !== undefined ? { retry: held.retry } : {}),
    };
  }

  /** Sets the page from the deck and the filters. */
  #compose(): void {
    if (!this.#alive || !this.#page) return;
    this.#leases.begin();
    this.#glyphs.reset();
    resetHoverCards(this);
    const { width, height } = this.scale.gameSize;
    const layout = deckCheckLayout({ width, height });
    const size = layout.wide ? "wide" : width < PHONE_WIDTH ? "phone" : "narrow";
    this.#result = deckCheckPageModel({
      deck: this.#deck,
      verdict: this.#verdict,
      showcase: showcaseStateOf(this.#showcase),
      wide: layout.wide,
      inFlow: this.#returnTo.scene === SCENES.seats,
      canStart: this.#onStartGame !== undefined,
      typeFilter: this.#typeFilter,
      deckSort: this.#deckSort,
      pictureOf: (source) => this.#pictureOf(source),
      backLabel: this.#returnTo.scene === SCENES.seats ? t("deckCheck.backToSeats") : t("scenario.back"),
      cardScale: cardSizeFactor(appSession().settings.cardSize),
      desktop: isDesktopType(),
      // Back's B glyph, and LB / RB over the narrow tab strip, while a keyboard or pad is in use.
      backGlyph: this.#glyphs.glyph("back", ["cancel"], "ink", BACK_HEIGHT),
      tabsGlyph: layout.wide
        ? undefined
        : this.#glyphs.glyph("tabs", ["zonePrevious", "zoneNext"], "paper", TAB_HINT_HEIGHT),
    });
    this.#glyphs.settled();
    const { region, element } = this.#page;
    region.setRect({ x: 0, y: 0, width, height });
    element.size = size;
    element.tab = this.#activeTab;
    element.typeFilter = TYPE_FILTERS.find((f) => f.type === this.#typeFilter)?.id ?? "all";
    element.openTip = layout.wide ? this.#openTip : null;
    element.model = this.#result.model;
    renderNow(element);
    this.#leases.end();
    this.#hover?.onDraw();
    this.#queueStops();
  }

  /** Reads the page's stops a frame after it drew, once its parts (the card list waits for its width) have too. */
  #queueStops(): void {
    if (this.#syncQueued) return;
    this.#syncQueued = true;
    requestAnimationFrame(() => {
      this.#syncQueued = false;
      if (this.#alive) this.#syncStops();
    });
  }

  #syncStops(): void {
    if (!this.#page || !this.#route || !this.#result) return;
    const { element, region } = this.#page;
    if (this.#fromTop) {
      const scroller = element.cardScroller;
      if (scroller) {
        scroller.scrollTop = 0;
        this.#fromTop = false;
      }
    }
    const stops = new Map<string, FocusStop>(focusStopsOf(element, (target) => region.rectOf(target)));
    // A card's or a face's one action is Inspect, so `I` does what Enter does.
    for (const [key, stop] of stops) {
      if (key.startsWith("card:") || key.startsWith("face:")) stops.set(key, { ...stop, inspect: stop.activate });
    }
    this.#stops = stops;
    // The Showcase preview covers the screen: its controls are the only stops while it is open.
    if (this.#showcase.open) {
      this.#route.set(
        SHOWCASE_STOPS.filter((key) => stops.has(key)),
        stops,
      );
      return;
    }
    const wide = this.#wide();
    // An open tip's "Aspects ▸" link is the first stop, as Seats has it.
    const tipLink = wide && this.#openTip !== null && stops.has("aspect-tip-link") ? ["aspect-tip-link"] : [];
    this.#route.set(
      [
        ...tipLink,
        ...deckCheckFocusOrder({
          wide,
          activeTab: this.#activeTab,
          cardIds: this.#result.cardIds,
          faceIds: this.#result.faceIds,
          filterChipIds: wide ? TYPE_FILTERS.map((f) => f.id) : [],
          showSort: wide || this.#activeTab === "cards",
        }),
      ],
      stops,
    );
  }
}

/** The Showcase preview's focus stops, in order (`mc-showcase-preview`). */
const SHOWCASE_STOPS: readonly string[] = [
  "showcase-usage",
  "showcase-save",
  "showcase-copy",
  "showcase-share",
  "showcase-close",
];

type ShowcaseMessage = "saved" | "saveFailed" | "copied" | "copyFailed" | "shared" | "failed" | "usageNone";

/** The Showcase preview (#1556): open or shut, the picture it shows, and what came of the last press. */
interface ShowcaseProgress {
  readonly open: boolean;
  readonly busy: boolean;
  readonly usage: boolean;
  readonly phone: boolean;
  readonly picture: ShowcasePicture | null;
  /** The JPEG's object URL, revoked when it is replaced or the preview shuts. */
  readonly src: string;
  /** How many cards the picture on show marks as most used. */
  readonly marks: number;
  readonly message?: ShowcaseMessage | undefined;
  readonly tone?: "success" | "error" | undefined;
}

const CLOSED_SHOWCASE: ShowcaseProgress = {
  open: false,
  busy: false,
  usage: false,
  phone: false,
  picture: null,
  src: "",
  marks: 0,
};

/** A picture job whose picture also says how many cards it marks. */
interface MadeShowcaseJob {
  readonly picture: Promise<{ readonly picture: ShowcasePicture; readonly marks: number } | null>;
  cancel(): void;
}

const SHOWCASE_MESSAGES: Readonly<Record<ShowcaseMessage, MessageKey>> = {
  saved: "deckCheck.showcaseSaved",
  saveFailed: "deckCheck.showcaseSaveFailed",
  copied: "deckCheck.showcaseCopied",
  copyFailed: "showcase.copyFailed",
  shared: "deckCheck.showcaseShared",
  failed: "deckCheck.showcaseFailed",
  usageNone: "showcase.usageNone",
};

/** The save dialog's words, read now so a language switch rewords them. */
const SHOWCASE_DIALOG = () => ({
  title: t("showcase.dialogTitle"),
  filterName: t("showcase.filterName"),
  extension: "jpg",
});

/** What the page shows for the Showcase: worded now, so a language switch rewords it. */
function showcaseStateOf(progress: ShowcaseProgress): ShowcaseState {
  return {
    open: progress.open,
    busy: progress.busy,
    src: progress.src,
    usage: progress.usage,
    phone: progress.phone,
    marks: progress.marks,
    status: progress.message ? t(SHOWCASE_MESSAGES[progress.message]) : "",
    tone: progress.tone ?? "",
  };
}

function savedMessage(saved: SaveResult): [ShowcaseMessage | undefined, ("success" | "error")?] {
  if (saved === "saved") return ["saved", "success"];
  return saved === "closed" ? [undefined] : ["saveFailed", "error"];
}
