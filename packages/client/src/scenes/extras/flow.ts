/**
 * Extras' decisions, off the routed page (`mc-extras-route`): every `mc-extras` press (Back, the two doors, a tab, a tile, the
 * Music tab's player and volume), the tab steps LB / RB make, a hold on a promo picture (Inspect), and each tab's own scroll.
 * It reads and writes `ExtrasStore` and leaves or launches only through the visit's `ScreenHost`, so a press after the
 * player left goes nowhere. A focus asked for after a change waits for the draw that shows it (`afterDraw`).
 */
import type { ArtSource } from "../../art/art-source.js";
import { PROMO_SETS, promoFaceArt } from "../../art/promo-art.js";
import type { VolumeSurface } from "../../audio/music-volume.js";
import type { ExtrasEventDetail, ExtrasPlayerAction } from "../../components/extras/shared/extras-events.types.js";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import { hintGlyphOf } from "../../dom/hint-glyph.js";
import { hasDesktopWindow } from "../../platform/desktop-window.js";
import { installedSetupHouseRules } from "../../packs/game-packs.js";
import { loadedPacks } from "../../packs/pack-registry.js";
import { setPackSetting } from "../../packs/pack-settings-store.js";
import { extras } from "../../progression/progression.js";
import type { ScreenHost } from "../../services/screen-host.js";
import { appSession } from "../../session.js";
import type { ExtrasStore } from "../../shared/stores/extras.store.js";
import { campaignFrameOf } from "../../ui/campaign-chrome.js";
import { HOUSE_RULE_DEFAULT_SETTING } from "../../view/mod-settings-model.js";
import { nextSettingsAfterHouseRuleDefault } from "../../view/settings-rows.js";
import type { AfterDraw } from "../../view/draw-waiters.js";
import { EXTRAS_PAGE_TAB_IDS, type ExtrasPageTab, type ExtrasTileView } from "../../view/extras-model.js";
import { formFactorFor } from "../../view/layout.js";
import type { ExtrasPageModel } from "../../views/extras/mc-extras-page/mc-extras-page.types.js";
import type { CampaignOpenerData } from "../campaign/routes.js";
import type { ExtrasSceneData } from "../extras.js";
import type { ExtrasReaderData } from "../extras-reader.js";
import type { ExtrasViewerData } from "../extras-viewer.js";
import { SCENES } from "../keys.js";
import type { SideStoryReaderData } from "../side-story-reader.js";
import { extrasPageModelOf } from "./page-model.js";

/** The heights the glyphs hung on Back and under the rail are drawn for. */
const BACK_HEIGHT = 44;
const TAB_HINT_HEIGHT = 16;

/** The page's focus, as the flow moves it. */
export interface ExtrasFocus {
  readonly focusKey: (key: string) => void;
}

export interface ExtrasFlowDeps {
  readonly host: ScreenHost;
  readonly store: ExtrasStore;
  readonly focus: ExtrasFocus;
  readonly afterDraw: AfterDraw;
  /** This visit's handle on the shared music volume (the Music tab's slider), or null. */
  readonly volume: () => VolumeSurface | null;
  /** The shared music volume, 0 to 100. */
  readonly volumeNow: () => number;
}

export class ExtrasFlow {
  readonly #deps: ExtrasFlowDeps;

  constructor(deps: ExtrasFlowDeps) {
    this.#deps = deps;
  }

  get #st() {
    return this.#deps.store.st;
  }

  /** Whether the screen is on its way out: it neither answers nor draws again. */
  get leaving(): boolean {
    return this.#st.leaving;
  }

  /** The page's model from what is open, the music and the settings; the tiles drawn are kept for a tap by id. */
  build(size: { readonly width: number; readonly height: number }, glyphs: ControlGlyphs): ExtrasPageModel {
    const st = this.#st;
    const { width, height, phone } = campaignFrameOf(size);
    const backGlyph = hintGlyphOf(glyphs.glyph("back", ["cancel"], "ink", BACK_HEIGHT));
    // LB / RB, pad only, under the strip's right end.
    const tabsHint = glyphs.glyph("tab-step", ["zonePrevious", "zoneNext"], "paper", TAB_HINT_HEIGHT);
    return extrasPageModelOf({
      extras: extras(),
      tab: st.tab,
      width,
      phone,
      withSlider: hasDesktopWindow() || formFactorFor(width, height) === "desktop",
      volume: this.#deps.volumeNow(),
      backGlyph,
      tabsHint,
      onViews: (views) => (st.views = new Map(views.map((view) => [view.id, view]))),
    });
  }

  /** The page said something (a tap, or the focus's press on a stop). */
  heard(detail: ExtrasEventDetail): void {
    if (this.#st.leaving) return;
    switch (detail.type) {
      case "back":
        return this.back();
      case "door":
        return this.#go(detail.id === "trophies" ? SCENES.trophyRoom : SCENES.credits);
      case "tab":
        return this.select(detail.id as ExtrasPageTab);
      case "tile": {
        const view = this.#st.views.get(detail.id);
        if (view) this.#activate(view);
        return;
      }
      case "player":
        return this.#player(detail.action);
      case "volume":
        return void this.#deps.volume()?.slide(detail.share, detail.commit);
      case "volume-step":
        return void this.#deps.volume()?.step(detail.direction);
      case "mod-setting":
        return this.#modSetting(detail.pack, detail.setting, detail.value);
    }
  }

  /** B or Escape: back to the Title. */
  back(): void {
    if (!this.#st.leaving) this.#go(SCENES.title);
  }

  /** A tab of the rail; the tab left keeps its scroll for next time. */
  select(tab: ExtrasPageTab): void {
    const st = this.#st;
    if (tab === st.tab || st.leaving) return;
    st.tab = tab;
    st.memory.tab = tab;
    this.#deps.store.changed();
  }

  /** LB / RB: the previous or next tab, stopping at the ends like the tab strip itself; the focus goes to that tab. */
  stepTab(direction: 1 | -1): void {
    const at = EXTRAS_PAGE_TAB_IDS.indexOf(this.#st.tab);
    const next = EXTRAS_PAGE_TAB_IDS[at + direction];
    if (!next || this.#st.leaving) return;
    this.select(next);
    void this.#deps.afterDraw().then((drawn) => {
      if (drawn) this.#deps.focus.focusKey(`tab:${next}`);
    });
  }

  /** A hold or right-click on a card picture (a promo tile): the card's Inspect, over this screen. */
  inspect(cardId: string, face: unknown): void {
    if (this.#st.leaving) return;
    this.#deps.host.launch(SCENES.inspect, { card: { cardId, face } });
  }

  /** The mouse came onto a picture (its promo set, or none) or left it. */
  hovering(promoSetId: string | null): void {
    this.#st.promoUnder = promoSetId;
  }

  /** The picture the hover popover shows for the card under the mouse: a promo tile's own set picture, else the pool's. */
  hoverArt(): ArtSource | undefined {
    const id = this.#st.promoUnder;
    const set = id ? PROMO_SETS.find((one) => one.id === id) : undefined;
    return set ? promoFaceArt(set, set.faces[0]!) : undefined;
  }

  /** The shelf scrolled: remembered for its tab, once that tab's own scroll has been put back. */
  scrolled(top: number): void {
    const st = this.#st;
    if (st.shownTab === st.tab) st.memory.scrolls.set(st.tab, top);
  }

  /**
   * After a draw: a tab drawn for the first time (a new visit, or a tab switch) opens where it was left; a redraw of the
   * same tab keeps the scroll the page already has.
   */
  placeScroll(scroller: HTMLElement | null): void {
    const st = this.#st;
    if (st.shownTab === st.tab) return;
    if (scroller) scroller.scrollTop = st.memory.scrolls.get(st.tab) ?? 0;
    st.shownTab = st.tab;
  }

  /** Leaves for another screen, once. */
  #go(key: string, data?: object): void {
    this.#st.leaving = true;
    this.#deps.host.leave(key, data);
  }

  /** Shuffle, Next and Pause on the Music tab's player. */
  #player(action: ExtrasPlayerAction): void {
    const session = appSession();
    const music = session.music;
    if (action === "pause") {
      if (!music) return;
      if (music.paused()) music.resume();
      else music.pause();
    } else if (action === "next") {
      music?.next();
    } else {
      const next = { ...session.settings, musicShuffle: !session.settings.musicShuffle };
      music?.syncSettings(next);
      session.settings = next;
    }
    this.#deps.store.changed();
  }

  /** A switch or cell on the Mod settings tab: saved only for a setting a loaded pack declares, with a value it allows. */
  #modSetting(packId: string, settingId: string, value: boolean | string): void {
    // A house rule's "on by default" switch (#1424): the same setting Settings held, `houseRulesDefault`.
    const rules = installedSetupHouseRules();
    if (settingId === HOUSE_RULE_DEFAULT_SETTING && rules.some((rule) => rule.id === packId)) {
      const session = appSession();
      const next = nextSettingsAfterHouseRuleDefault(session.settings, packId, rules);
      if (next !== session.settings) {
        session.settings = next;
        this.#deps.store.changed();
      }
      return;
    }
    const setting = loadedPacks()
      .find((pack) => pack.id === packId)
      ?.settings?.find((one) => one.id === settingId);
    if (setting && setPackSetting(packId, setting, value)) this.#deps.store.changed();
  }

  #activate(tile: ExtrasTileView): void {
    const { host } = this.#deps;
    if (!tile.open || host.isActive(SCENES.extrasViewer)) return;
    const content = tile.entry.content;
    if (content.kind === "issue") {
      this.#go(SCENES.campaignOpener, {
        campaignId: content.campaignId,
        nodeId: content.nodeId,
        returnTo: { key: SCENES.extras, data: { tab: "stories" } satisfies ExtrasSceneData },
      } satisfies CampaignOpenerData);
      return;
    }
    if (content.kind === "comic") {
      this.#go(SCENES.sideStoryReader, { storyId: content.storyId } satisfies SideStoryReaderData);
      return;
    }
    if (content.kind === "book") {
      this.#go(SCENES.extrasReader, { bookId: content.bookId } satisfies ExtrasReaderData);
      return;
    }
    if (content.kind === "track") {
      const music = appSession().music;
      // The song playing again: stop it (back to Title's music), or with shuffle on, skip to the next song.
      if (music?.jukeboxKey() === content.track.key) {
        if (appSession().settings.musicShuffle) music.next();
        else music.playTitle();
      } else music?.playTrack(content.track);
      this.#deps.store.changed();
      return;
    }
    host.launch(SCENES.extrasViewer, { entryId: tile.id } satisfies ExtrasViewerData);
  }
}
