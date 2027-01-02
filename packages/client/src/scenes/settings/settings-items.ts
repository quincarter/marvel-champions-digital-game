/**
 * Every row Settings can show, keyed by its id in `view/settings-sections.ts`: the row the page draws (`SettingsRowInput`),
 * the title and detail the search indexes, and what each of its controls does (`press`, by key). The words and the next
 * settings are the `view/settings-rows.ts` helpers'; the scene hands in what only it can do (`SettingsHost`: redraw, ask
 * before a cheat, move the window, open another screen). Nothing here draws.
 */
import type Phaser from "phaser";
import { syncDiscordPresence } from "../../platform/discord-presence.js";
import { serverBrandingChanged } from "../../platform/room.js";
import { applyTextResolution, drawnDensity } from "../../platform/screen-settings.js";
import { applyDesktopWindow } from "../../platform/desktop-window.js";
import { applyEarnedItems } from "../../progression/progression.js";
import { nextSettingsAfterToggle } from "../../view/settings-rows.js";
import { ownGameOnTable } from "../own-game.js";
import type { SettingsDoors } from "./settings-doors.js";
import { windowRows } from "./settings-window-rows.js";
import { mediaRow, offerV2Art } from "./settings-media-rows.js";
import { guidePrefs, setGuidePrefs } from "../../guide/guide-store.js";
import { t } from "../../i18n/translate.js";
import { applyScreenSettings, knownRefreshInfo } from "../../platform/screen-settings.js";
import { HANDHELD_DISPLAY, hasDesktopWindow } from "../../platform/desktop-window.js";
import { runningInLinuxDesktopApp } from "../../platform/linux-desktop.js";
import { knownGraphicsMode, saveGraphicsMode } from "../../platform/graphics-mode.js";
import { followsWindowsMixer, knownMixerVolume, writeMixerVolume } from "../../platform/app-volume.js";
import { powerSavingOn, powerSavingState } from "../../platform/power-saving.js";
import { earnedItems, earnedPromoSets, unlocks } from "../../progression/progression.js";
import { appSession } from "../../session.js";
import type { Resolution, Settings } from "../../settings.js";
import { heroPromoShown } from "../../view/hero-art-choice.js";
import { powerSavingRowOf } from "../../view/power-saving-notice.js";
import { saveDataRowDetail, saveDataRowTitle } from "../../view/save-data-model.js";
import {
  achievementPopupPlaceRowInfoOf,
  achievementPopupSizeRowInfoOf,
  achievementPopupTimeRowInfoOf,
  cardHoverRowInfoOf,
  cardLanguageRowInfoOf,
  cardSizeRowInfoOf,
  couchModeRowInfoOf,
  customPlacementRowInfoOf,
  customUnlockedRowInfoOf,
  deckCopyLimitsRowInfoOf,
  deckListOnOpenRowInfoOf,
  randomHeroFromRowInfoOf,
  randomModularRowInfosOf,
  deckSignatureRowInfoOf,
  discordRowInfoOf,
  earnedItemRowInfoOf,
  effectsVolumeRowInfoOf,
  extraModularSetsRowInfoOf,
  fadeColorRowInfoOf,
  fadedCampaignArtRowInfoOf,
  frameRateRowInfoOf,
  hardwareAccelerationRowInfoOf,
  performanceTestRowInfoOf,
  gameVolumeRowInfoOf,
  guideRowDetailOf,
  heroArtRowInfoOf,
  coreArtRowInfoOf,
  cardCornersRowInfoOf,
  inspectCardRowInfoOf,
  longPressCardRowInfoOf,
  liveWatchRowInfoOf,
  serverBrandingRowInfoOf,
  manualAdjustRowInfoOf,
  musicVolumeRowInfoOf,
  nextGuidePrefsAfterRow,
  nextSettingsAfterAchievementPopupPlace,
  nextSettingsAfterAchievementPopupSize,
  nextSettingsAfterAchievementPopupTime,
  nextSettingsAfterCardHover,
  nextSettingsAfterCardLanguage,
  nextSettingsAfterCardSize,
  nextSettingsAfterCouchMode,
  nextSettingsAfterCustomPlacement,
  nextSettingsAfterDeckListOnOpen,
  nextSettingsAfterRandomHeroFrom,
  nextSettingsAfterDeckSignature,
  nextSettingsAfterEffectsVolume,
  nextSettingsAfterFadeColor,
  nextSettingsAfterFrameRate,
  nextSettingsAfterHeroArt,
  nextSettingsAfterCoreArt,
  nextSettingsAfterCardCorners,
  nextSettingsAfterInspectCard,
  nextSettingsAfterLongPressCard,
  nextSettingsAfterMusicVolume,
  nextSettingsAfterPlayAreaOrder,
  nextSettingsAfterHandOrder,
  nextSettingsAfterRenderScale,
  nextSettingsAfterSchemeFanBackground,
  nextSettingsAfterThreatMeterStyle,
  nextSettingsAfterTokenMotion,
  nextSettingsAfterUndoPastTurn,
  nextSettingsAfterVillainRow,
  onlineNameRowInfoOf,
  roomServerRowInfoOf,
  playAreaOrderRowInfoOf,
  handOrderRowInfoOf,
  renderScaleRowInfoOf,
  renderScaleRowShown,
  schemeFanBackgroundRowInfoOf,
  settingsRowInfoOf,
  showPreconDecksRowInfoOf,
  threatMeterStyleRowInfoOf,
  tokenMotionRowInfoOf,
  undoPastTurnRowInfoOf,
  villainRowInfoOf,
  type GuideRowInfo,
  type SettingsRowInfo,
  type VillainRowId,
} from "../../view/settings-rows.js";
import type { SettingsItemId } from "../../view/settings-sections.js";
import { roomState } from "../../platform/room.js";
import { tableDensityOffered, tableLayoutFor } from "../../view/table-view-model.js";
import {
  formPickerRowInfoOf,
  minionLayoutRowInfoOf,
  stackFrontRowInfoOf,
  nextSettingsAfterFormPicker,
  nextSettingsAfterMinionLayout,
  nextSettingsAfterStackFront,
  nextSettingsAfterTableDensity,
  nextSettingsAfterVillainLabels,
  tableDensityRowInfoOf,
  villainLabelsRowInfoOf,
} from "../../view/settings-rows.js";
import { tableLayoutRowInfoOf } from "../../view/table-view-model.js";
import { LayoutPick } from "../table-view/layout-pick.js";
import { unlocksSummaryOf } from "../../view/unlocks-model.js";
import { steamInstallRowDetail, steamInstallRowTitle } from "../../view/steam-update.js";
import type { SettingsRowInput } from "../../components/settings/settings.types.js";
import type { OnlineNameData } from "../online-name.js";
import type { RoomServerData } from "../room-server.js";
import {
  CONTROLS_ROW,
  controlsRowDetail,
  couchBaseOf,
  couchModeShown,
  RULES_ROW,
  rulesRowDetail,
  rulesRowTitle,
  SAVE_DATA_ROW,
  screenAdviceOf,
  screenSettingsShown,
  STATS_ROW,
  statsRowDetail,
  steamDeckDetail,
  UNLOCKS_ROW,
} from "../settings-env.js";
import { appRouter } from "../../router/app-router.js";
import { SCENES } from "../keys.js";
import type { AchievementToastScene } from "../achievement-toast.js";

/** What only the scene can do for a row. */
export interface SettingsHost {
  readonly game: Phaser.Game;
  readonly scene: Phaser.Scenes.ScenePlugin;
  redraw(): void;
  /** Applies `next`, or, where it turns on a way for a game to stop counting, only after the player says yes. */
  afterWarning(next: Settings, apply: (next: Settings) => void): void;
  readonly doors: SettingsDoors;
  /** The Resolution row's own state: the size picked and not yet applied, and whether its list is open. */
  readonly resolution: { pending: Resolution | null; open: boolean };
}

/** A row's place in the page, what search reads of it and what its controls do. */
export interface SettingsItem {
  readonly title: string;
  readonly detail: string;
  readonly row: SettingsRowInput;
  /** What each control key does (`<id>`, `<id>:<value>`, `resolution:field`, ...). */
  readonly press: Readonly<Record<string, () => void>>;
}

const on = (value: boolean): string => (value ? t("settings.toggleOn") : t("settings.toggleOff"));

export class SettingsItems {
  readonly #host: SettingsHost;
  readonly #layoutPick = new LayoutPick(() => this.#host.redraw());

  constructor(host: SettingsHost) {
    this.#host = host;
  }

  #set(next: Settings): void {
    appSession().settings = next;
    this.#host.redraw();
  }

  #setVillain(id: VillainRowId, value?: Parameters<typeof nextSettingsAfterVillainRow>[2]): void {
    this.#set(nextSettingsAfterVillainRow(appSession().settings, id, value));
  }

  /** Flips a switch, asking first where it turns on a way for a game to stop counting (`cheatUnlockWarningOf`). */
  #toggle(row: SettingsRowInfo): void {
    const next = nextSettingsAfterToggle(appSession().settings, row.id, drawnDensity());
    this.#host.afterWarning(next, (applied) => {
      if (row.id === "sharper-text") applyTextResolution(applied);
      if (row.id === "discord-presence") syncDiscordPresence(applied.discordPresence);
      if (row.id === "server-branding") serverBrandingChanged(applied.serverBranding);
      if (row.id === "sound" || row.id === "music-shuffle") appSession().music?.syncSettings(applied);
      appSession().settings = applied;
      applyEarnedItems();
      this.#host.redraw();
    });
  }

  /** "Lighter play in power saving": the session tells `platform/power-saving.ts`, and this redraws from its change. */
  #togglePowerSaving(): void {
    const settings = appSession().settings;
    appSession().settings = { ...settings, powerSavingAdjust: !settings.powerSavingAdjust };
    this.#host.redraw();
  }

  /** Saves a Window mode or size change and puts the window into it; redraws again once it lands (a new monitor). */
  #setWindow(next: Settings): void {
    appSession().settings = next;
    this.#host.redraw();
    void applyDesktopWindow(next.displayMode, next.resolution).then(() => this.#host.redraw());
  }

  build(settings: Settings, guideRows: readonly GuideRowInfo[]): ReadonlyMap<SettingsItemId, SettingsItem> {
    const host = this.#host;
    const items = new Map<SettingsItemId, SettingsItem>();
    const switchItem = (
      id: string,
      info: { title: string; detail: string; on: boolean; unavailable?: string | undefined },
      activate: () => void,
      state?: string,
    ): void => {
      const detail = info.unavailable ?? info.detail;
      items.set(id as SettingsItemId, {
        title: info.title,
        detail,
        row: {
          kind: "switch",
          id,
          title: info.title,
          detail,
          state: state ?? (info.unavailable ? "—" : on(info.on)),
          on: info.on && !info.unavailable,
          unavailable: info.unavailable !== undefined,
        },
        press: { [id]: activate },
      });
    };
    for (const row of [
      ...settingsRowInfoOf(settings, powerSavingOn()),
      ...(hasDesktopWindow() ? [discordRowInfoOf(settings)] : []),
      liveWatchRowInfoOf(settings),
      serverBrandingRowInfoOf(settings),
      deckCopyLimitsRowInfoOf(settings),
      showPreconDecksRowInfoOf(settings),
      extraModularSetsRowInfoOf(settings),
      ...randomModularRowInfosOf(settings),
      fadedCampaignArtRowInfoOf(settings),
      customUnlockedRowInfoOf(settings),
      manualAdjustRowInfoOf(settings),
      ...earnedItemRowInfoOf(settings, earnedItems()),
    ]) {
      switchItem(row.id, row, () => this.#toggle(row));
    }

    const choice = <V extends string>(
      id: SettingsItemId,
      info: {
        title: string;
        detail: string;
        options: readonly { value: V; label: string; detail?: string }[];
        selected: V;
      },
      pick: (value: V) => void,
      tiles = false,
    ): void => {
      items.set(id, {
        title: info.title,
        detail: info.detail,
        row: {
          kind: "choice",
          id,
          title: info.title,
          detail: info.detail,
          options: info.options,
          selected: info.selected,
          tiles,
        },
        press: Object.fromEntries(info.options.map((option) => [`${id}:${option.value}`, () => pick(option.value)])),
      });
    };
    const layouts = tableLayoutRowInfoOf(settings);
    items.set("table-layout", {
      title: layouts.title,
      detail: layouts.detail,
      row: { kind: "layouts", id: "table-layout", ...layouts, detail: this.#layoutPick.note ?? layouts.detail },
      press: Object.fromEntries(
        layouts.choices.map(({ id }) => [`table-layout:${id}`, () => void this.#layoutPick.pick(id)]),
      ),
    });
    // The store keeps the last game once its table is left.
    const played = appRouter().current.kind === "table" ? appSession().store.state.game : null;
    const drawnWith = tableLayoutFor(settings, played, roomState());
    choice("table-density", tableDensityRowInfoOf(settings, tableDensityOffered(drawnWith)), (v) =>
      this.#set(nextSettingsAfterTableDensity(appSession().settings, v)),
    );
    choice("minion-layout", minionLayoutRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterMinionLayout(appSession().settings, v)),
    );
    choice("stack-front", stackFrontRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterStackFront(appSession().settings, v)),
    );
    choice("form-picker", formPickerRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterFormPicker(appSession().settings, v)),
    );
    choice("villain-labels", villainLabelsRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterVillainLabels(appSession().settings, v)),
    );
    choice("inspect-card", inspectCardRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterInspectCard(appSession().settings, v)),
    );
    choice("long-press-card", longPressCardRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterLongPressCard(appSession().settings, v)),
    );
    choice("card-hover", cardHoverRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterCardHover(appSession().settings, v)),
    );
    // The game's mixer volume shows once read (`create` reads it); 100 until then, the mixer's own default.
    choice("game-volume", gameVolumeRowInfoOf(knownMixerVolume() ?? 100), (v) => {
      writeMixerVolume(Number(v));
      host.redraw();
    });
    const setVolume = (next: Settings): void => {
      appSession().music?.syncSettings(next);
      this.#set(next);
    };
    choice("music-volume", musicVolumeRowInfoOf(settings, followsWindowsMixer()), (v) =>
      setVolume(nextSettingsAfterMusicVolume(appSession().settings, v)),
    );
    choice("effects-volume", effectsVolumeRowInfoOf(settings), (v) => {
      setVolume(nextSettingsAfterEffectsVolume(appSession().settings, v));
      // A sample at the new level.
      appSession().music?.playEffect("basic-attack");
    });
    choice("online-name", onlineNameRowInfoOf(settings), () => {
      host.scene.launch(SCENES.onlineName, { onDone: () => host.redraw() } satisfies OnlineNameData);
    });
    choice("room-server", roomServerRowInfoOf(settings), () => {
      host.scene.launch(SCENES.roomServer, { onDone: () => host.redraw() } satisfies RoomServerData);
    });
    choice("card-language", cardLanguageRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterCardLanguage(appSession().settings, v)),
    );
    choice("card-size", cardSizeRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterCardSize(appSession().settings, v)),
    );
    choice("scheme-fan-background", schemeFanBackgroundRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterSchemeFanBackground(appSession().settings, v)),
    );
    choice("threat-meter-style", threatMeterStyleRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterThreatMeterStyle(appSession().settings, v)),
    );
    choice("play-area-order", playAreaOrderRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterPlayAreaOrder(appSession().settings, v)),
    );
    choice("hand-order", handOrderRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterHandOrder(appSession().settings, v)),
    );
    choice("fade-color", fadeColorRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterFadeColor(appSession().settings, v)),
    );
    choice("token-motion", tokenMotionRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterTokenMotion(appSession().settings, v)),
    );
    choice("deck-signature", deckSignatureRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterDeckSignature(appSession().settings, v)),
    );
    choice("undo-past-turn", undoPastTurnRowInfoOf(settings), (v) =>
      host.afterWarning(nextSettingsAfterUndoPastTurn(appSession().settings, v), (next) => this.#set(next)),
    );
    choice("deck-list-on-open", deckListOnOpenRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterDeckListOnOpen(appSession().settings, v)),
    );
    choice("random-hero-from", randomHeroFromRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterRandomHeroFrom(appSession().settings, v)),
    );
    choice("hero-art", heroArtRowInfoOf(settings, heroPromoShown(earnedPromoSets(), settings.promoArtOn)), (v) =>
      this.#set(nextSettingsAfterHeroArt(appSession().settings, v)),
    );
    choice("core-art", coreArtRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterCoreArt(appSession().settings, v)),
    );
    choice("card-corners", cardCornersRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterCardCorners(appSession().settings, v)),
    );
    choice("custom-placement", customPlacementRowInfoOf(settings), (v) =>
      this.#set(nextSettingsAfterCustomPlacement(appSession().settings, v)),
    );
    // The achievement popup: picking a time or a position shows a sample there (`scenes/achievement-toast.ts`).
    const setPopup = (next: Settings): void => {
      this.#set(next);
      (host.scene.get(SCENES.achievementToast) as AchievementToastScene | null)?.preview();
    };
    choice("achievement-popup-time", achievementPopupTimeRowInfoOf(settings), (v) =>
      setPopup(nextSettingsAfterAchievementPopupTime(appSession().settings, v)),
    );
    choice("achievement-popup-place", achievementPopupPlaceRowInfoOf(settings), (v) =>
      setPopup(nextSettingsAfterAchievementPopupPlace(appSession().settings, v)),
    );
    choice("achievement-popup-size", achievementPopupSizeRowInfoOf(settings), (v) =>
      setPopup(nextSettingsAfterAchievementPopupSize(appSession().settings, v)),
    );
    if (screenSettingsShown()) {
      // The game's own size (inside the safe area) at each choice: the pixels it actually draws.
      const { width, height } = host.game.scale.gameSize;
      const screen = { width, height, devicePixelRatio: globalThis.devicePixelRatio || 1 };
      const setScreen = (next: Settings): void => {
        appSession().settings = next;
        applyScreenSettings(host.game, next);
        host.redraw();
      };
      const advice = screenAdviceOf();
      // A 1x screen has nothing below Native to offer, so the row is left out there.
      const scaleInfo = renderScaleRowInfoOf(settings, screen, advice);
      if (renderScaleRowShown(scaleInfo)) {
        choice("render-scale", scaleInfo, (v) => setScreen(nextSettingsAfterRenderScale(appSession().settings, v)));
      }
      choice(
        "frame-rate",
        frameRateRowInfoOf(settings, knownRefreshInfo()?.maxRefreshRate ?? null, powerSavingOn(), advice),
        (v) => setScreen(nextSettingsAfterFrameRate(appSession().settings, v)),
      );
      const shell = knownGraphicsMode();
      const acceleration = hardwareAccelerationRowInfoOf(settings, shell, runningInLinuxDesktopApp());
      switchItem("hardware-acceleration", acceleration, () => {
        if (shell !== null) void saveGraphicsMode(!acceleration.on).then(() => host.redraw());
        else this.#set({ ...appSession().settings, hardwareAcceleration: !acceleration.on });
      });
    }
    if (couchModeShown(host.game, settings)) {
      choice("couch-mode", couchModeRowInfoOf(settings, couchBaseOf(host.game)), (v) => {
        const next = nextSettingsAfterCouchMode(appSession().settings, v);
        appSession().settings = next;
        applyScreenSettings(host.game, next);
        host.redraw();
      });
    }
    if (hasDesktopWindow()) windowRows(this.#host, settings, items, choice, (next) => this.#setWindow(next));
    mediaRow(host, items);
    if (settings.coreArt === "v2") offerV2Art(items);

    const villain = villainRowInfoOf(settings);
    choice("villain-auto", villain.autoAdvance, (v) => this.#setVillain("villain-auto", v), true);
    choice("villain-spotlight", villain.spotlight, (v) => this.#setVillain("villain-spotlight", v), true);
    if (villain.spotlightTime) {
      choice("villain-spotlight-time", villain.spotlightTime, (v) => this.#setVillain("villain-spotlight-time", v));
    }
    choice(
      "villain-encounter-spotlight",
      villain.encounterSpotlight,
      (v) => this.#setVillain("villain-encounter-spotlight", v),
      true,
    );
    if (villain.encounterSpotlightTime) {
      choice("villain-encounter-spotlight-time", villain.encounterSpotlightTime, (v) =>
        this.#setVillain("villain-encounter-spotlight-time", v),
      );
    }
    if (villain.recapView) {
      choice("villain-recap-view", villain.recapView, (v) => this.#setVillain("villain-recap-view", v));
    }
    choice("villain-flip-speed", villain.flipSpeed, (v) => this.#setVillain("villain-flip-speed", v));
    choice("villain-speed", villain.beatSpeed, (v) => this.#setVillain("villain-speed", v));
    for (const [id, row] of [
      ["villain-hold", villain.hold],
      ["villain-flip", villain.flip],
      ["villain-dock", villain.dock],
      ["villain-peril", villain.peril],
    ] as const) {
      switchItem(id, row, () => this.#setVillain(id));
    }
    switchItem("power-saving", powerSavingRowOf(settings, powerSavingState().detected), () =>
      this.#togglePowerSaving(),
    );

    for (const row of guideRows) {
      if (row.kind === "segmented") {
        choice(
          row.id,
          {
            title: row.title,
            detail: "",
            options: row.options,
            selected: row.selected,
          },
          (v) => {
            setGuidePrefs(nextGuidePrefsAfterRow(guidePrefs(), "guide-level", v));
            host.redraw();
          },
          true,
        );
        continue;
      }
      const detail = guideRowDetailOf(row);
      const unavailable = row.kind === "action" ? row.unavailable : undefined;
      const activate = (): void => {
        if (row.kind === "action") {
          // Both actions open the same "How to play" hub: "Play the tutorial" at THE BASICS, "Aspect lessons" at ASPECTS.
          if (row.id === "play-tutorial" || row.id === "aspect-lessons") host.doors.openHowToPlay();
          return;
        }
        setGuidePrefs(nextGuidePrefsAfterRow(guidePrefs(), row.id));
        host.redraw();
      };
      switchItem(
        row.id,
        { title: row.title, detail, on: row.kind === "toggle" && row.on, unavailable },
        activate,
        row.kind === "action" && unavailable === undefined ? t("settings.open") : undefined,
      );
    }

    const door = (id: string, title: string, detail: string, open: () => void, label = t("settings.open")): void =>
      switchItem(id, { title, detail, on: false }, open, label);
    door(UNLOCKS_ROW, t("settings.unlocks.title"), unlocksSummaryOf(unlocks()), () => host.doors.openUnlocks());
    door(STATS_ROW, t("settings.stats.title"), statsRowDetail(), () => host.doors.openStats());
    door(SAVE_DATA_ROW, saveDataRowTitle(), saveDataRowDetail(), () => host.doors.openSaveData());
    door(CONTROLS_ROW, t("settings.controls.title"), controlsRowDetail(), () => host.doors.openControls());
    door(RULES_ROW, rulesRowTitle(), rulesRowDetail(), () => host.doors.openRules());
    switchItem(
      "performance-test",
      performanceTestRowInfoOf(ownGameOnTable(host.game), host.doors.testNotLoaded),
      () => void host.doors.runPerformanceTest(),
      t("perf.run"),
    );
    door("steam-install", steamInstallRowTitle(), steamInstallRowDetail(), () => host.doors.openSteamUpdate());
    door(
      "steam-add",
      t("steamAdd.row.title"),
      t("steamAdd.row.detail"),
      () => host.doors.openSteamAdd(),
      t("steamAdd.row.open"),
    );
    door(
      "steam-deck",
      "Steam Deck",
      steamDeckDetail(),
      () => {
        host.resolution.pending = null;
        this.#setWindow({ ...appSession().settings, ...HANDHELD_DISPLAY });
      },
      t("settings.use"),
    );
    return items;
  }
}
