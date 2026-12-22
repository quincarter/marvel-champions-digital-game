/**
 * The Mod Store's decisions, off the routed page (`mc-mod-store-route`): every `mc-mod-store` press, the search box, the
 * heads-up about mods (opening it, answering it, what carries on after), Inspect, and the focus moves the pad makes. It
 * reads and writes `ModStoreStore` and the shared `ModStoreController`, and leaves and launches only through the visit's
 * `ScreenHost`, so a press after the player left goes nowhere. A focus asked for after a change waits for the draw that shows
 * it (`afterDraw`) and moves nothing when the page went first.
 *
 * The controller's hooks are this visit's for as long as it lasts (`start`): an install that is still running when the player
 * leaves carries on in the controller, and draws, asks and leaves for nothing.
 */
import { isPackLinkUrl, packLinkHref } from "@mc/content";
import { defaultFaceFor } from "../../art/art-source.js";
import { currentCardsById } from "../../content/pool.js";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import type { ModStoreEventDetail } from "../../components/mod-store/shared/mod-store-events.types.js";
import type { BulkActionId } from "../../view/mod-store-update-all.js";
import { openExternal, openExternalChecked } from "../../platform/platform.js";
import { FAN_CONTENT_DISCORD_URL, FAN_PACKS_DRIVE_URL } from "../../site/site-urls.js";
import { modNoticeSeen, rememberModNoticeSeen } from "../../platform/mod-notice-seen.js";
import type { ScreenHost } from "../../services/screen-host.js";
import type { ModStoreStore } from "../../shared/stores/mod-store.store.js";
import { motion } from "../../tokens.js";
import { faceModelOf, statLineOf } from "../../ui/generated-card-face.js";
import { settleWithin } from "../../ui/picture-wait.js";
import type { AfterDraw } from "../../view/draw-waiters.js";
import { MOD_NOTICE_LINES, modNoticeOutcomeOf, showNoticeOnOpen, type ModNoticeAnswer } from "../../view/mod-notice.js";
import { MOD_STORE_TABS, actionsOf, type ModStoreTab } from "../../view/mod-store-model.js";
import type { GalleryCard } from "../../view/pack-gallery-model.js";
import { SCENES } from "../keys.js";
import type { InspectData } from "../inspect.js";
import type { SaveDataSceneData } from "../save-data.js";
import type { ModStoreSceneData } from "../mod-store.js";
import { openReportIssue } from "../report-button.js";
import { applyModSetting } from "../extras/mod-setting.js";
import { hoverKeyOf } from "./detail.js";
import { gearOf, settingsSheetOf } from "./settings-sheet.js";
import { buildModStorePage, type ModStorePageBuild } from "./page-model.js";
import { preloadPortraits } from "./notice-portraits.js";
import type { StorePictures } from "./pictures.js";

/** The page's focus, as the flow moves it. */
export interface ModStoreFocus {
  readonly focused: () => string | null;
  /** Whether the stop took the focus (false when the page has no such stop); a void answer counts as taken. */
  readonly focusKey: (key: string) => boolean | void;
}

/** What the flow asks of the page element itself. */
export interface ModStorePageView {
  /** Puts the caret in the search box (the finders have just drawn). */
  focusSearch(): void;
  /** Scrolls the list on screen by this many pixels (positive down). */
  scrollList(pixels: number): void;
}

export interface ModStoreFlowDeps {
  readonly host: ScreenHost;
  readonly store: ModStoreStore;
  readonly data: ModStoreSceneData;
  readonly pictures: StorePictures;
  readonly focus: ModStoreFocus;
  readonly view: ModStorePageView;
  readonly afterDraw: AfterDraw;
  /** A timer owned by the visit: skipped once it has ended. */
  readonly later: (ms: number, run: () => void) => void;
}

/** The heads-up opens by itself the first time the store does (and is asked again once its portraits are in). */
const noticeDue = (): boolean => showNoticeOnOpen(modNoticeSeen());

export class ModStoreFlow {
  readonly #deps: ModStoreFlowDeps;
  #soonQueued = false;
  /** The Save data overlay is up to install the other devices' mods. */
  #installingSynced = false;

  constructor(deps: ModStoreFlowDeps) {
    this.#deps = deps;
  }

  get #st() {
    return this.#deps.store.st;
  }

  /** Whether the heads-up about mods is up. */
  get noticeOpen(): boolean {
    return this.#st.notice !== null;
  }

  /** Where Back goes from the list: the screen that sent the player here, else the Title. */
  get #returnTo(): string {
    return this.#deps.data.returnTo ?? SCENES.title;
  }

  /**
   * Begins this visit: the controller opens on the visit's start (its catalog address, the pack asked for) and hands its
   * redraws, the heads-up and the focus to this flow. Returns what gives the hooks back (the visit's teardown).
   */
  start(): () => void {
    const ctl = this.#st.ctl;
    ctl.begin({ catalogUrl: this.#deps.data.catalogUrl, packId: this.#deps.data.packId });
    return ctl.attach({
      draw: () => this.#deps.store.changed(),
      drawSoon: () => this.redrawSoon(),
      showNotice: (onClose) => this.showNotice(onClose),
      focusKey: (key) => this.#focusAfterDraw(key),
      hasFocus: () => this.#deps.focus.focused() !== null,
      leave: () => this.leave(),
    });
  }

  /** The catalog (usually the saved copy, at once): the screen is held on the void until it is in. */
  load(): Promise<void> {
    return this.#st.ctl.load();
  }

  /**
   * The heads-up's two portraits, loading while the screen is held so the first-visit notice opens with the faces in rather
   * than with letters that turn into faces a moment later (issue #716). Null when the notice is not due. A portrait that
   * never loads holds it no longer than the hold.
   */
  noticePortraits(): Promise<void> | null {
    if (!noticeDue()) return null;
    return settleWithin(
      preloadPortraits(MOD_NOTICE_LINES.map((line) => line.identityId)),
      motion.screenHoldMaxMs,
      (run, ms) => this.#deps.later(ms, run),
    );
  }

  /** The portraits are in: asked again, as the player may have opened the notice (About mods) and answered it meanwhile. */
  openFirstNotice(): void {
    if (noticeDue()) this.showNotice();
  }

  /** The page's model from the store's state; the pack page drawn is kept for the hover and Inspect. */
  build(size: { readonly width: number; readonly height: number }, glyphs: ControlGlyphs): ModStorePageBuild {
    const st = this.#st;
    // The sheet cannot outlive its pack: another page, a removed pack or one with no settings closes it.
    if (st.settings && (st.ctl.packId !== st.settings || !settingsSheetOf(st.settings))) st.settings = null;
    const build = buildModStorePage({
      size,
      ctl: st.ctl,
      noticeOpen: st.notice !== null,
      settingsPack: st.settings,
      glyphs,
      pictures: this.#deps.pictures,
    });
    st.detail = build.detail;
    return build;
  }

  // ---- What the page says --------------------------------------------------------------------------------------

  heard(detail: ModStoreEventDetail): void {
    const st = this.#st;
    if (st.leaving) return;
    const ctl = st.ctl;
    switch (detail.type) {
      case "back":
        // Back or Escape under the settings sheet closes the sheet, not the page behind it.
        return st.settings ? this.closeSettings() : ctl.back();
      case "about":
        return this.showNotice();
      case "tab": {
        const tab = MOD_STORE_TABS.find((one) => one.id === detail.tab);
        if (tab) ctl.select(tab.id as ModStoreTab);
        return;
      }
      case "toggle-finders": {
        const open = ctl.toggleFinders();
        // The caret goes in once the finders have drawn.
        if (open)
          void this.#deps.afterDraw().then((drawn) => {
            if (drawn) this.#deps.view.focusSearch();
          });
        return;
      }
      case "sort":
        return ctl.toggleSort();
      case "chip":
        return ctl.pressChip(detail.id);
      case "clear":
        return ctl.clearFilter();
      case "update-all":
        if (detail.action === "stop") ctl.stopRun();
        else if (detail.action === "show-failed") ctl.showFailed();
        else void ctl.updateAll();
        return;
      case "bulk":
        return this.#bulk(detail.action);
      case "toggle-select":
        return ctl.toggleSelect(detail.id);
      case "synced-mods":
        if (this.#deps.host.isActive(SCENES.saveData)) return;
        this.#installingSynced = true;
        this.#deps.host.launch(SCENES.saveData, { syncedMods: true } satisfies SaveDataSceneData);
        return;
      case "retry":
        return ctl.retry();
      case "open-pack":
        return ctl.openPack(detail.id, detail.from);
      case "link": {
        // A link is only on the page while it has an address; a press with none opens nothing.
        const url = detail.id === "discord" ? FAN_CONTENT_DISCORD_URL : FAN_PACKS_DRIVE_URL;
        if (url) openExternal(url);
        return;
      }
      case "open-url":
        // A pack's own link is untrusted text: only an https address leaves the game.
        // The normalised address is what opens. A refusal (the desktop opener's allow-list) shows the address on the page.
        if (isPackLinkUrl(detail.url)) {
          const href = packLinkHref(detail.url) ?? detail.url;
          const visit = ctl.pressLink();
          void openExternalChecked(href).then((opened) => {
            if (!opened) ctl.refuseLink(href, visit);
          });
        }
        return;
      case "creator":
        return ctl.showCreator({ name: detail.name });
      case "pack-action": {
        const tile = ctl.openTile();
        const action = tile
          ? actionsOf({ tile, busy: ctl.pageBusy(tile.id), confirmingRemove: ctl.confirmingRemove }).find(
              (one) => one.id === detail.action,
            )
          : undefined;
        if (tile && action) ctl.act(tile, action);
        return;
      }
      case "card": {
        const card = st.detail?.byKey.get(detail.key);
        if (card) this.inspectCard(card);
        return;
      }
      case "mod-settings":
        return this.openSettings(detail.pack);
      case "mod-settings-close":
        return this.closeSettings();
      case "mod-setting":
        // Only while the sheet is open, for the pack it is open on; saved as the Extras tab saves it.
        if (st.settings === detail.pack && applyModSetting(detail.pack, detail.setting, detail.value)) {
          this.#deps.store.changed();
        }
        return;
      case "notice":
        return this.answer(detail.answer);
    }
  }

  /** A button of the bar's install side. A pad or keyboard player is put on the button that takes the pressed one's place. */
  #bulk(action: BulkActionId): void {
    const ctl = this.#st.ctl;
    const padded = this.#deps.focus.focused() !== null;
    // A run replaces these buttons with Stop (`update-all`): a pad or keyboard player is put on it, as Update all does.
    if (action === "install-all" || action === "install-selected") {
      if (action === "install-all") void ctl.installAll();
      else void ctl.installSelected();
      if (padded) this.#focusAfterDraw("update-all");
    } else if (action === "select") {
      // Install selected starts disabled (nothing is picked), which is no focus stop: land on Select all.
      ctl.startSelecting();
      if (padded) this.#focusAfterDraw("bulk-select-toggle");
    } else if (action === "select-cancel") {
      ctl.cancelSelecting();
      if (padded) this.#focusAfterDraw("bulk-select");
    } else if (action === "select-all") ctl.selectAllShown();
    else if (action === "select-none") ctl.selectNone();
    else if (action === "show-failed-installs") ctl.showFailedInstalls();
  }

  /** An overlay over the page closed: after the mods' one, what is installed is read again. */
  pageLive(): void {
    if (!this.#installingSynced) return;
    this.#installingSynced = false;
    void this.#st.ctl.rereadInstalled();
  }

  /** The search box's text changed: the grid narrows to it. */
  search(value: string): void {
    if (this.#st.leaving) return;
    const ctl = this.#st.ctl;
    if (value !== ctl.filter.text) ctl.setFilter({ ...ctl.filter, text: value });
  }

  /** B or Escape: the heads-up answers as Back, else the settings sheet closes, else Back from a pack's page, else leaves. */
  cancel(): void {
    if (this.#st.notice) this.answer("close");
    else if (this.#st.settings) this.closeSettings();
    else this.#st.ctl.back();
  }

  /** LB / RB step the tabs (none under the heads-up or the settings sheet, nor on a pack's page). */
  stepTab(direction: 1 | -1): void {
    if (this.#st.notice || this.#st.settings) return;
    this.#st.ctl.stepTab(direction);
  }

  leave(): void {
    const st = this.#st;
    if (st.leaving) return;
    st.leaving = true;
    this.#deps.host.leave(this.#returnTo);
  }

  // ---- A mod's settings (the gear on its page) ---------------------------------------------------------------------

  /** Whether a mod's settings sheet is up. */
  get settingsOpen(): boolean {
    return this.#st.settings !== null;
  }

  /** The gear: the open pack's settings show over its page, and the focus goes in once they have drawn. */
  openSettings(packId: string): void {
    const st = this.#st;
    if (st.settings || st.notice || st.ctl.packId !== packId || !gearOf(packId)) return;
    st.settings = packId;
    this.#deps.store.changed();
    this.#focusAfterDraw("settings-close");
  }

  /** Close, Back or B: the sheet goes and the focus returns to the gear that opened it. */
  closeSettings(): void {
    const st = this.#st;
    if (!st.settings) return;
    st.settings = null;
    this.#deps.store.changed();
    this.#focusAfterDraw("gear");
  }

  // ---- The heads-up about mods ----------------------------------------------------------------------------------

  /** Deadpool and Spider-Man's heads-up, over the store; `onClose` carries on with what it held back. */
  showNotice(onClose?: () => void): void {
    const st = this.#st;
    // One overlay at a time: the heads-up waits for the settings sheet to close.
    if (st.notice || st.settings) return;
    st.notice = { onClose };
    this.#deps.store.changed();
    // Got it takes the focus once the heads-up has drawn.
    void this.#deps.afterDraw().then((drawn) => {
      if (drawn && st.notice) this.#deps.focus.focusKey("close");
    });
  }

  /** Answering it (either button, or Back) remembers it was seen; "Report a problem" then opens the report tool. */
  answer(answer: ModNoticeAnswer): void {
    const st = this.#st;
    const outcome = modNoticeOutcomeOf(answer);
    if (outcome.remember) rememberModNoticeSeen();
    const onClose = st.notice?.onClose;
    st.notice = null;
    this.#deps.store.changed();
    onClose?.();
    if (outcome.openReport) openReportIssue(this.#deps.host);
  }

  // ---- Inspect -------------------------------------------------------------------------------------------------

  /**
   * Reads one card in Inspect. A card the game's pool has (installed packs, the base game) opens the full sheet; a card of
   * a pack that is not installed yet has no place in the pool, so it opens as a reference sheet from its preview record:
   * name, type line and rules text over its picture.
   */
  inspectCard(card: GalleryCard): void {
    const detail = this.#st.detail;
    const record = detail?.records.get(card.cardId);
    if (!record) return;
    // A house rule's rebuilt face is keyed by the face code it rebuilds; the record is the official card it belongs to.
    if (currentCardsById().has(record.id as string) && !card.rebuilt) {
      this.#deps.host.launch(SCENES.inspect, {
        card: { cardId: record.id, face: card.face ?? defaultFaceFor(record) },
      } satisfies InspectData);
      return;
    }
    const model = faceModelOf(record, card.face ?? defaultFaceFor(record));
    const stats = statLineOf(model.stats);
    this.#deps.host.launch(SCENES.inspect, {
      reference: {
        title: model.name,
        text: [model.typeLine, stats, model.rulesText].filter((part) => part !== "").join("\n\n"),
        art: detail?.artOf(record, card) ?? null,
      },
    } satisfies InspectData);
  }

  /** A hold or right-click on a card picture: its gallery card, else (a featured face) the card itself. */
  inspectHeld(cardId: string, face: unknown): void {
    if (this.#deps.host.isActive(SCENES.inspect)) return;
    const card = this.#st.detail?.cards.get(hoverKeyOf(cardId, face));
    if (card) return this.inspectCard(card);
    if (!currentCardsById().has(cardId)) return;
    this.#deps.host.launch(SCENES.inspect, { card: { cardId, face: face ?? { kind: "front" } } });
  }

  // ---- Drawing and focus ------------------------------------------------------------------------------------------

  /** A picture, a pack finishing its load or a progress report arriving redraws once per frame, however many arrive. */
  redrawSoon(): void {
    if (this.#soonQueued) return;
    this.#soonQueued = true;
    this.#deps.later(0, () => {
      this.#soonQueued = false;
      this.#deps.store.changed();
    });
  }

  /** The focus moves to `key` once the draw that shows it has settled, and not at all if the page went first. */
  #focusAfterDraw(keys: string | readonly string[]): void {
    void this.#deps.afterDraw().then((drawn) => {
      if (!drawn) return;
      // The first key that is a stop on the page takes it.
      for (const key of typeof keys === "string" ? [keys] : keys) if (this.#deps.focus.focusKey(key) !== false) return;
    });
  }
}
