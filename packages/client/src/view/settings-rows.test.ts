import { describe, expect, test } from "vitest";
import { t } from "../i18n/translate.js";
import {
  displayModeRowInfoOf,
  frameRateRowInfoOf,
  hardwareAccelerationRowInfoOf,
  nextSettingsAfterFrameRate,
  nextSettingsAfterRenderScale,
  nextSettingsAfterCouchMode,
  couchModeRowInfoOf,
  roomServerRowInfoOf,
  renderScaleRowInfoOf,
  renderScaleRowShown,
  nextSettingsAfterDisplayMode,
  nextSettingsAfterResolution,
  resolutionRowInfoOf,
  guideRowInfoOf,
  nextGuidePrefsAfterRow,
  nextSettingsAfterToggle,
  cardHoverRowInfoOf,
  playAreaOrderRowInfoOf,
  handOrderRowInfoOf,
  nextSettingsAfterHandOrder,
  schemeFanBackgroundRowInfoOf,
  threatMeterStyleRowInfoOf,
  nextSettingsAfterThreatMeterStyle,
  nextSettingsAfterSchemeFanBackground,
  deckListOnOpenRowInfoOf,
  extraModularSetsRowInfoOf,
  randomModularRowInfosOf,
  nextSettingsAfterDeckListOnOpen,
  showPreconDecksRowInfoOf,
  nextSettingsAfterPlayAreaOrder,
  inspectCardRowInfoOf,
  longPressCardRowInfoOf,
  nextSettingsAfterInspectCard,
  nextSettingsAfterLongPressCard,
  effectsVolumeRowInfoOf,
  gameVolumeRowInfoOf,
  musicVolumeRowInfoOf,
  nextSettingsAfterEffectsVolume,
  nextSettingsAfterMusicVolume,
  cardSizeRowInfoOf,
  nextSettingsAfterCardSize,
  nextSettingsAfterCardHover,
  nextSettingsAfterVillainRow,
  fadeColorRowInfoOf,
  nextSettingsAfterFadeColor,
  nextSettingsAfterTokenMotion,
  tokenMotionRowInfoOf,
  villainRowInfoOf,
  settingsRowInfoOf,
  sharperTextTargetResolution,
  type GuideActionRowInfo,
  type GuideLevelRowInfo,
  type GuideToggleRowInfo,
} from "./settings-rows.js";
import { vi, afterEach } from "vitest";
import {
  cardLanguageRowInfoOf,
  coreArtRowInfoOf,
  cardCornersRowInfoOf,
  nextSettingsAfterCardCorners,
  nextSettingsAfterCardLanguage,
  nextSettingsAfterCoreArt,
  nextSettingsAfterUndoPastTurn,
  undoPastTurnRowInfoOf,
  cheatUnlockWarningOf,
  withChangesOf,
  manualAdjustRowInfoOf,
} from "./settings-rows.js";
import { powerSavingRowNote } from "./power-saving-notice.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { defaultGuidePrefs, withLevel, type GuidePrefs } from "../guide/guide-prefs.js";
import { defaultSettings, tableRulesOf, type Settings } from "../settings.js";

const BASE: Settings = {
  houseRulesDefault: [],
  reducedMotion: false,
  textResolution: 1,
  largeCardText: false,
  darkMode: false,
  tableLayout: null,
  minionLayout: "auto",
  stackFront: "auto",
  formPicker: "panels",
  villainLabels: "health",
  tableDensity: "desktop",
  layoutOptions: {},
  customPlacement: "bottom",
  customUnlocked: true,
  sound: true,
  musicShuffle: false,
  musicVolume: 100,
  effectsVolume: 100,
  confirmBeforeEndTurn: true,
  deckSignatureCards: "free",
  deckCopyLimits: false,
  allowExtraModularSets: false,
  randomExtraModularSet: false,
  thematicRandomModular: false,
  nemesisModularSets: false,
  undoPastTurn: "warn",
  allowManualAdjust: false,
  deckListOnOpen: "all",
  randomHeroFrom: "any",
  showPreconDecks: true,
  notOfferedNotices: true,
  handCardNotes: true,
  dragToTarget: true,
  dragFromHand: true,
  lossCallouts: true,
  battleBanter: true,
  missionCard: true,
  sameNameHeroAllyConflict: true,
  damageCostBeforeEncounterCard: false,
  deckCountsHero: true,
  deckCountsEncounter: false,
  deckBoostAverage: false,
  villainAutoAdvance: "off",
  holdEncounterCards: true,
  boostSpotlight: "click",
  boostSpotlightTime: "3s",
  encounterSpotlight: "click",
  encounterSpotlightTime: "3s",
  flipEncounterCards: true,
  flipEncounterSpeed: "normal",
  villainBeatSpeed: "normal",
  villainDockTable: true,
  villainRecapView: "grid",
  perilHidesHands: false,
  cardHoverScale: "2.5x",
  inspectCard: "large",
  longPressCard: "inspect",
  cardSize: "standard",
  largeSchemes: false,
  schemeStack: false,
  schemeFanBackground: "0",
  threatMeterStyle: "box",
  playAreaOrder: "played",
  playAreaHint: true,
  cardLabels: true,
  handOrder: "played",
  hoverHeroCard: true,
  hoverVillainCard: true,
  ultronDroneArt: true,
  fadedCampaignArt: true,
  campaignFadeColor: "grey",
  promoArt: [],
  promoArtOn: true,
  heroArt: "game",
  coreArt: "original",
  cardCorners: "square",
  firstPlayerTokenMotion: "toss",
  displayMode: "windowed",
  resolution: "native",
  powerSavingAdjust: true,
  achievementPopupTime: "5s",
  achievementPopupPlace: "middle",
  achievementPopupSize: "medium",
  cardLanguage: "en",
  padGlyphFamily: "auto",
  nintendoLayout: true,
  inputGlyphs: true,
  glyphSource: "auto",
  discordPresence: true,
  liveWatch: false,
  onlineName: "",
  roomServer: "",
  serverBranding: true,
  liveBothServers: false,
  glyphSize: 130,
  keyboardHand: "left",
  renderScale: "native",
  couchMode: "off",
  frameRate: "screen",
  hardwareAcceleration: true,
};

describe("settingsRowInfoOf", () => {
  test("reflects each setting's on/off state", () => {
    const rows = settingsRowInfoOf({
      houseRulesDefault: [],
      reducedMotion: true,
      textResolution: 2,
      largeCardText: true,
      darkMode: true,
      tableLayout: "kept",
      tableDensity: "tablet",
      minionLayout: "grid",
      stackFront: "card",
      formPicker: "cards",
      villainLabels: "below",
      layoutOptions: {},
      customPlacement: "top",
      customUnlocked: false,
      sound: false,
      musicShuffle: true,
      musicVolume: 60,
      effectsVolume: 80,
      confirmBeforeEndTurn: false,
      deckSignatureCards: "free",
      deckCopyLimits: false,
      allowExtraModularSets: false,
      randomExtraModularSet: false,
      thematicRandomModular: false,
      nemesisModularSets: false,
      undoPastTurn: "off",
      allowManualAdjust: true,
      deckListOnOpen: "all",
      randomHeroFrom: "any",
      showPreconDecks: true,
      notOfferedNotices: false,
      handCardNotes: false,
      dragToTarget: false,
      dragFromHand: false,
      lossCallouts: false,
      battleBanter: false,
      missionCard: false,
      sameNameHeroAllyConflict: false,
      damageCostBeforeEncounterCard: false,
      deckCountsHero: false,
      deckCountsEncounter: true,
      deckBoostAverage: true,
      villainAutoAdvance: "off",
      holdEncounterCards: true,
      boostSpotlight: "off",
      boostSpotlightTime: "3s",
      encounterSpotlight: "auto",
      encounterSpotlightTime: "2s",
      flipEncounterCards: true,
      flipEncounterSpeed: "normal",
      villainBeatSpeed: "normal",
      villainDockTable: true,
      villainRecapView: "grid",
      perilHidesHands: true,
      cardHoverScale: "2.5x",
      inspectCard: "large",
      longPressCard: "peek",
      cardSize: "standard",
      largeSchemes: false,
      schemeStack: false,
      schemeFanBackground: "0",
      threatMeterStyle: "box",
      playAreaOrder: "played",
      playAreaHint: false,
      cardLabels: false,
      handOrder: "played",
      hoverHeroCard: true,
      hoverVillainCard: true,
      ultronDroneArt: true,
      fadedCampaignArt: true,
      campaignFadeColor: "grey",
      promoArt: [],
      promoArtOn: true,
      heroArt: "game",
      coreArt: "v2",
      cardCorners: "rounded",
      firstPlayerTokenMotion: "toss",
      displayMode: "windowed",
      resolution: "native",
      powerSavingAdjust: true,
      achievementPopupTime: "5s",
      achievementPopupPlace: "middle",
      achievementPopupSize: "medium",
      cardLanguage: "en",
      padGlyphFamily: "auto",
      nintendoLayout: true,
      inputGlyphs: true,
      glyphSource: "auto",
      discordPresence: true,
      liveWatch: false,
      onlineName: "",
      roomServer: "",
      serverBranding: true,
      liveBothServers: false,
      glyphSize: 130,
      keyboardHand: "left",
      renderScale: "1x",
      couchMode: "125%",
      frameRate: "30",
      hardwareAcceleration: false,
    });
    expect(rows.find((r) => r.id === "reduced-motion")?.on).toBe(true);
    expect(rows.find((r) => r.id === "sharper-text")?.on).toBe(true);
    expect(rows.find((r) => r.id === "large-card-text")?.on).toBe(true);
    expect(rows.find((r) => r.id === "dark-mode")?.on).toBe(true);
    expect(rows.find((r) => r.id === "sound")?.on).toBe(false);
    expect(rows.find((r) => r.id === "music-shuffle")?.on).toBe(true);
    expect(rows.find((r) => r.id === "confirm-end-turn")?.on).toBe(false);
    expect(rows.find((r) => r.id === "not-offered-notices")?.on).toBe(false);
    expect(rows.find((r) => r.id === "hand-card-notes")?.on).toBe(false);
    expect(rows.find((r) => r.id === "same-name-conflict")?.on).toBe(false);
  });

  test("reflects base settings state", () => {
    const rows = settingsRowInfoOf(BASE);
    expect(rows.find((r) => r.id === "reduced-motion")?.on).toBe(false);
    expect(rows.find((r) => r.id === "sharper-text")?.on).toBe(false);
    expect(rows.find((r) => r.id === "large-card-text")?.on).toBe(false);
    expect(rows.find((r) => r.id === "sound")?.on).toBe(true);
    expect(rows.find((r) => r.id === "confirm-end-turn")?.on).toBe(true);
    expect(rows.find((r) => r.id === "not-offered-notices")?.on).toBe(true);
    expect(rows.find((r) => r.id === "hand-card-notes")?.on).toBe(true);
    expect(rows.find((r) => r.id === "same-name-conflict")?.on).toBe(true);
  });

  test("Large schemes is off by default and its toggle turns it on and back off", () => {
    expect(settingsRowInfoOf(BASE).find((r) => r.id === "large-schemes")?.on).toBe(false);
    const on = nextSettingsAfterToggle(BASE, "large-schemes", 1);
    expect(on.largeSchemes).toBe(true);
    expect(settingsRowInfoOf(on).find((r) => r.id === "large-schemes")?.on).toBe(true);
    expect(nextSettingsAfterToggle(on, "large-schemes", 1).largeSchemes).toBe(false);
  });

  test("the scheme fan's background starts at none and takes only its five values", () => {
    const info = schemeFanBackgroundRowInfoOf(BASE);
    expect(info.selected).toBe("0");
    expect(info.options.map((option) => option.label)).toEqual(["None", "25%", "50%", "75%", "Solid"]);
    expect(nextSettingsAfterSchemeFanBackground(BASE, "75").schemeFanBackground).toBe("75");
    expect(nextSettingsAfterSchemeFanBackground(BASE, "33" as never)).toBe(BASE);
  });

  test("the Threat bar starts at Box and takes only its four styles", () => {
    const info = threatMeterStyleRowInfoOf(BASE);
    expect(info.selected).toBe("box");
    expect(info.options.map((option) => option.label)).toEqual(["Box", "Taller bar", "Beside", "Outlined"]);
    expect(nextSettingsAfterThreatMeterStyle(BASE, "beside").threatMeterStyle).toBe("beside");
    expect(nextSettingsAfterThreatMeterStyle(BASE, "huge" as never)).toBe(BASE);
  });

  test("the empty play area's text and the labels on cards are on by default, each its own switch", () => {
    const on = (settings: Settings) =>
      settingsRowInfoOf(settings).flatMap((row) =>
        row.id === "play-area-hint" || row.id === "card-labels" ? [[row.id, row.on]] : [],
      );
    expect(on(BASE)).toEqual([
      ["play-area-hint", true],
      ["card-labels", true],
    ]);
    expect(on(nextSettingsAfterToggle(BASE, "play-area-hint", 1))).toEqual([
      ["play-area-hint", false],
      ["card-labels", true],
    ]);
    expect(on(nextSettingsAfterToggle(BASE, "card-labels", 1))).toEqual([
      ["play-area-hint", true],
      ["card-labels", false],
    ]);
  });

  test("Stack schemes is off by default and toggles on its own", () => {
    expect(settingsRowInfoOf(BASE).find((r) => r.id === "scheme-stack")?.on).toBe(false);
    const on = nextSettingsAfterToggle(BASE, "scheme-stack", 1);
    expect(on.schemeStack).toBe(true);
    expect(on.largeSchemes).toBe(false);
  });

  test("sound is available with no unavailable reason", () => {
    const rows = settingsRowInfoOf(BASE);
    const sound = rows.find((r) => r.id === "sound");
    expect(sound?.on).toBe(true);
    expect(sound?.unavailable).toBeUndefined();
  });

  test("in power saving mode, the two rows it turns down say so and the rest read as usual", () => {
    const usual = settingsRowInfoOf(BASE);
    const saving = settingsRowInfoOf(BASE, true);
    for (const row of saving) {
      const before = usual.find((r) => r.id === row.id)!.detail;
      const followsMode = row.id === "reduced-motion" || row.id === "sharper-text";
      expect(row.detail, row.id).toBe(followsMode ? `${before} ${powerSavingRowNote()}` : before);
    }
  });

  test("every row has a non-empty title and detail", () => {
    for (const row of settingsRowInfoOf(BASE)) {
      expect(row.title.length).toBeGreaterThan(0);
      expect(row.detail.length).toBeGreaterThan(0);
    }
  });
});

describe("guideRowInfoOf", () => {
  test("the guide-level row reflects the current level", () => {
    const rows = guideRowInfoOf(defaultGuidePrefs);
    const level = rows.find((r) => r.id === "guide-level") as GuideLevelRowInfo;
    expect(level.kind).toBe("segmented");
    expect(level.selected).toBe("full");
    expect(level.options.map((o) => o.value)).toEqual(["full", "hints", "off"]);

    const hintsPrefs = withLevel(defaultGuidePrefs, "hints");
    const hintsLevel = guideRowInfoOf(hintsPrefs).find((r) => r.id === "guide-level") as GuideLevelRowInfo;
    expect(hintsLevel.selected).toBe("hints");
  });

  test("play-tutorial and aspect-lessons both open the How to play hub, neither dashed unavailable", () => {
    const rows = guideRowInfoOf(defaultGuidePrefs);
    const tutorial = rows.find((r) => r.id === "play-tutorial") as GuideActionRowInfo;
    const aspects = rows.find((r) => r.id === "aspect-lessons") as GuideActionRowInfo;
    expect(tutorial.kind).toBe("action");
    expect(tutorial.unavailable).toBeUndefined();
    expect(aspects.unavailable).toBeUndefined();
  });

  test("play-tutorial reads 'Replay the tutorial' once the tutorial is finished", () => {
    const rows = guideRowInfoOf(defaultGuidePrefs);
    expect((rows.find((r) => r.id === "play-tutorial") as GuideActionRowInfo).title).toBe("Play the tutorial");

    const finished: GuidePrefs = { ...defaultGuidePrefs, tutorial: { ...defaultGuidePrefs.tutorial, finished: true } };
    const finishedRows = guideRowInfoOf(finished);
    expect((finishedRows.find((r) => r.id === "play-tutorial") as GuideActionRowInfo).title).toBe(
      "Replay the tutorial",
    );
  });

  test("every warning toggle is on by default (nothing silenced)", () => {
    const rows = guideRowInfoOf(defaultGuidePrefs);
    const toggles = rows.filter((r) => r.kind === "toggle") as GuideToggleRowInfo[];
    expect(toggles).toHaveLength(5);
    for (const toggle of toggles) expect(toggle.on).toBe(true);
  });

  test("a silenced warning reads off", () => {
    const prefs: GuidePrefs = { ...defaultGuidePrefs, silencedWarnings: ["lethal"] };
    const rows = guideRowInfoOf(prefs);
    const lethal = rows.find((r) => r.id === "lethal") as GuideToggleRowInfo;
    expect(lethal.on).toBe(false);
  });

  test("the close-call warning toggle is present and reads off when silenced", () => {
    const rows = guideRowInfoOf(defaultGuidePrefs);
    const schemeClose = rows.find((r) => r.id === "schemeClose") as GuideToggleRowInfo;
    expect(schemeClose).toBeDefined();
    expect(schemeClose.title).toBe("Close-call warning");
    expect(schemeClose.on).toBe(true);

    const silencedPrefs: GuidePrefs = { ...defaultGuidePrefs, silencedWarnings: ["schemeClose"] };
    const silencedRow = guideRowInfoOf(silencedPrefs).find((r) => r.id === "schemeClose") as GuideToggleRowInfo;
    expect(silencedRow.on).toBe(false);
  });

  test("every row has a non-empty title", () => {
    for (const row of guideRowInfoOf(defaultGuidePrefs)) expect(row.title.length).toBeGreaterThan(0);
  });
});

describe("nextGuidePrefsAfterRow", () => {
  test("sets the guide level", () => {
    expect(nextGuidePrefsAfterRow(defaultGuidePrefs, "guide-level", "hints").level).toBe("hints");
    expect(nextGuidePrefsAfterRow(defaultGuidePrefs, "guide-level", "off").level).toBe("off");
  });

  test("the two action rows carry no prefs change of their own (navigation is the scene's job)", () => {
    expect(nextGuidePrefsAfterRow(defaultGuidePrefs, "play-tutorial")).toBe(defaultGuidePrefs);
    expect(nextGuidePrefsAfterRow(defaultGuidePrefs, "aspect-lessons")).toBe(defaultGuidePrefs);
  });

  test("toggles a warning silenced and back on", () => {
    const silenced = nextGuidePrefsAfterRow(defaultGuidePrefs, "schemeFinish");
    expect(silenced.silencedWarnings).toContain("schemeFinish");
    const unsilenced = nextGuidePrefsAfterRow(silenced, "schemeFinish");
    expect(unsilenced.silencedWarnings).not.toContain("schemeFinish");
  });
});

describe("sharperTextTargetResolution", () => {
  test("caps at the sharp ceiling", () => {
    expect(sharperTextTargetResolution(3)).toBe(2);
  });

  test("floors at 1 for a zero or missing device pixel ratio", () => {
    expect(sharperTextTargetResolution(0)).toBe(1);
  });
});

describe("nextSettingsAfterToggle", () => {
  test("flips reduced motion and large card text", () => {
    expect(nextSettingsAfterToggle(BASE, "reduced-motion", 1).reducedMotion).toBe(true);
    expect(nextSettingsAfterToggle({ ...BASE, reducedMotion: true }, "reduced-motion", 1).reducedMotion).toBe(false);
    expect(nextSettingsAfterToggle(BASE, "large-card-text", 1).largeCardText).toBe(true);
    expect(nextSettingsAfterToggle(BASE, "dark-mode", 1).darkMode).toBe(true);
  });

  test("sharper text toggles between 1 and the device's own sharp resolution", () => {
    expect(nextSettingsAfterToggle(BASE, "sharper-text", 2).textResolution).toBe(2);
    expect(nextSettingsAfterToggle({ ...BASE, textResolution: 2 }, "sharper-text", 2).textResolution).toBe(1);
  });

  test("sound toggles between on and off", () => {
    expect(nextSettingsAfterToggle(BASE, "sound", 1).sound).toBe(false);
    expect(nextSettingsAfterToggle({ ...BASE, sound: false }, "sound", 1).sound).toBe(true);
  });

  test("fade color is a five-way choice that starts on grey and ignores an unknown value", () => {
    const info = fadeColorRowInfoOf(BASE);
    expect(info.title).toBe("Fade color");
    expect(info.options.map((o) => o.value)).toEqual(["grey", "blue", "red", "purple", "green"]);
    expect(info.selected).toBe("grey");
    expect(nextSettingsAfterFadeColor(BASE, "purple").campaignFadeColor).toBe("purple");
    expect(nextSettingsAfterFadeColor(BASE, "pink" as never)).toBe(BASE);
  });

  test("faded campaign art toggles between on and off", () => {
    expect(nextSettingsAfterToggle(BASE, "faded-campaign-art", 1).fadedCampaignArt).toBe(false);
    expect(
      nextSettingsAfterToggle({ ...BASE, fadedCampaignArt: false }, "faded-campaign-art", 1).fadedCampaignArt,
    ).toBe(true);
  });

  test("confirm-end-turn toggles between on and off", () => {
    expect(nextSettingsAfterToggle(BASE, "confirm-end-turn", 1).confirmBeforeEndTurn).toBe(false);
    expect(
      nextSettingsAfterToggle({ ...BASE, confirmBeforeEndTurn: false }, "confirm-end-turn", 1).confirmBeforeEndTurn,
    ).toBe(true);
  });

  test("not-offered-notices (#431) defaults on and toggles between on and off", () => {
    expect(defaultSettings().notOfferedNotices).toBe(true);
    expect(nextSettingsAfterToggle(BASE, "not-offered-notices", 1).notOfferedNotices).toBe(false);
    expect(
      nextSettingsAfterToggle({ ...BASE, notOfferedNotices: false }, "not-offered-notices", 1).notOfferedNotices,
    ).toBe(true);
  });

  test("hand-card-notes (#659) defaults on and toggles between on and off", () => {
    expect(defaultSettings().handCardNotes).toBe(true);
    expect(nextSettingsAfterToggle(BASE, "hand-card-notes", 1).handCardNotes).toBe(false);
    expect(nextSettingsAfterToggle({ ...BASE, handCardNotes: false }, "hand-card-notes", 1).handCardNotes).toBe(true);
  });

  test("the two drags start off on a phone and on elsewhere, and each has its own switch", () => {
    expect(defaultSettings()).toMatchObject({ dragFromHand: true, dragToTarget: true });
    expect(defaultSettings({ phone: true })).toMatchObject({ dragFromHand: false, dragToTarget: false });
    expect(nextSettingsAfterToggle(BASE, "drag-from-hand", 1)).toEqual({ ...BASE, dragFromHand: false });
    expect(nextSettingsAfterToggle(BASE, "drag-to-target", 1)).toEqual({ ...BASE, dragToTarget: false });
  });

  test("loss-callouts (#1343) defaults on and toggles between on and off", () => {
    expect(defaultSettings().lossCallouts).toBe(true);
    expect(nextSettingsAfterToggle(BASE, "loss-callouts", 1).lossCallouts).toBe(false);
    expect(nextSettingsAfterToggle({ ...BASE, lossCallouts: false }, "loss-callouts", 1).lossCallouts).toBe(true);
  });

  test("the three Cards left rows each flip their own setting, and only the hero deck's starts on", () => {
    const fresh = defaultSettings();
    expect([fresh.deckCountsHero, fresh.deckCountsEncounter, fresh.deckBoostAverage]).toEqual([true, false, false]);
    const hero = nextSettingsAfterToggle(fresh, "deck-counts-hero", 1);
    expect([hero.deckCountsHero, hero.deckCountsEncounter, hero.deckBoostAverage]).toEqual([false, false, false]);
    const encounter = nextSettingsAfterToggle(fresh, "deck-counts-encounter", 1);
    expect([encounter.deckCountsHero, encounter.deckCountsEncounter, encounter.deckBoostAverage]).toEqual([
      true,
      true,
      false,
    ]);
    const boost = nextSettingsAfterToggle(fresh, "deck-boost-average", 1);
    expect([boost.deckCountsHero, boost.deckCountsEncounter, boost.deckBoostAverage]).toEqual([true, false, true]);
    const rows = settingsRowInfoOf(boost);
    expect(rows.find((r) => r.id === "deck-boost-average")?.on).toBe(true);
    expect(rows.find((r) => r.id === "deck-counts-encounter")?.on).toBe(false);
  });

  test("same-name-conflict toggles between on and off, and the table rules follow it", () => {
    const off = nextSettingsAfterToggle(BASE, "same-name-conflict", 1);
    expect(off.sameNameHeroAllyConflict).toBe(false);
    expect(nextSettingsAfterToggle(off, "same-name-conflict", 1).sameNameHeroAllyConflict).toBe(true);
    expect(tableRulesOf(BASE)).toEqual({ sameNameHeroAllyConflict: true });
    expect(tableRulesOf(off)).toBeUndefined();
    expect(defaultSettings().sameNameHeroAllyConflict).toBe(true);
  });

  test("damage-cost-first is off until chosen, and joins the other table rules when on", () => {
    expect(defaultSettings().damageCostBeforeEncounterCard).toBe(false);
    const on = nextSettingsAfterToggle(BASE, "damage-cost-first", 1);
    expect(settingsRowInfoOf(on).find((r) => r.id === "damage-cost-first")?.on).toBe(true);
    expect(tableRulesOf(on)).toEqual({ sameNameHeroAllyConflict: true, damageCostBeforeEncounterCard: true });
    expect(tableRulesOf(nextSettingsAfterToggle(on, "damage-cost-first", 1))).toEqual({
      sameNameHeroAllyConflict: true,
    });
  });

  test("leaves every other field untouched", () => {
    const next = nextSettingsAfterToggle(BASE, "reduced-motion", 1);
    expect(next.textResolution).toBe(BASE.textResolution);
    expect(next.largeCardText).toBe(BASE.largeCardText);
    expect(next.sound).toBe(BASE.sound);
  });
});

describe("villain phase rows", () => {
  test("reflect the settings and carry the mockup copy", () => {
    const info = villainRowInfoOf({ ...BASE, villainAutoAdvance: "afterPause", villainBeatSpeed: "fast" });
    expect(info.autoAdvance.selected).toBe("afterPause");
    expect(info.autoAdvance.options.map((o) => o.label)).toEqual(["Off", "After a pause", "On"]);
    expect(info.autoAdvance.options[1]!.detail).toBe("Recap closes itself after 6 seconds");
    expect(info.beatSpeed.selected).toBe("fast");
    expect(info.hold.on).toBe(true);
    expect(info.flip.on).toBe(true);
    expect(info.flipSpeed.selected).toBe("normal");
    expect(info.flipSpeed.options.map((o) => o.label)).toEqual(["Slow", "Normal", "Off"]);
    expect(info.dock.on).toBe(true);
  });

  test("toggles flip, choices set, and a bad value changes nothing", () => {
    expect(nextSettingsAfterVillainRow(BASE, "villain-hold").holdEncounterCards).toBe(false);
    expect(nextSettingsAfterVillainRow(BASE, "villain-spotlight", "auto").boostSpotlight).toBe("auto");
    expect(nextSettingsAfterVillainRow(BASE, "villain-spotlight", "fast")).toBe(BASE);
    expect(nextSettingsAfterVillainRow(BASE, "villain-spotlight-time", "4s").boostSpotlightTime).toBe("4s");
    expect(nextSettingsAfterVillainRow(BASE, "villain-spotlight-time", "fast")).toBe(BASE);
    // The time row shows only with the spotlight on Auto: Click to continue waits as long as the player likes.
    expect(villainRowInfoOf(BASE).spotlightTime).toBeNull();
    const auto = villainRowInfoOf({ ...BASE, boostSpotlight: "auto" }).spotlightTime!;
    expect(auto.options.map((o) => o.label)).toEqual(["1.5s", "2s", "2.5s", "3s", "4s", "5s"]);
    expect(auto.selected).toBe("3s");
    expect(nextSettingsAfterVillainRow(BASE, "villain-flip").flipEncounterCards).toBe(false);
  });

  test("Spotlight encounter cards (#1531): its own choice and its own Auto time, apart from the boost cards'", () => {
    const info = villainRowInfoOf(BASE).encounterSpotlight;
    expect(info.title).toBe("Spotlight encounter cards");
    expect(info.selected).toBe("click");
    expect(info.options.map((o) => o.value)).toEqual(["off", "click", "auto"]);
    // Its Off says where encounter cards go instead, not the boost row.
    expect(info.options[0]!.detail).toBe(t("settings.encounterSpotlight.offDetail"));
    expect(info.options[0]!.detail).not.toBe(villainRowInfoOf(BASE).spotlight.options[0]!.detail);
    const auto = nextSettingsAfterVillainRow(BASE, "villain-encounter-spotlight", "auto");
    expect(auto.encounterSpotlight).toBe("auto");
    expect(auto.boostSpotlight).toBe(BASE.boostSpotlight);
    expect(nextSettingsAfterVillainRow(BASE, "villain-encounter-spotlight", "fast")).toBe(BASE);
    expect(villainRowInfoOf(BASE).encounterSpotlightTime).toBeNull();
    expect(villainRowInfoOf(auto).encounterSpotlightTime!.selected).toBe("3s");
    const timed = nextSettingsAfterVillainRow(auto, "villain-encounter-spotlight-time", "5s");
    expect(timed.encounterSpotlightTime).toBe("5s");
    expect(timed.boostSpotlightTime).toBe(BASE.boostSpotlightTime);
    expect(nextSettingsAfterVillainRow(auto, "villain-encounter-spotlight-time", "fast")).toBe(auto);
    expect(nextSettingsAfterVillainRow(BASE, "villain-flip-speed", "off").flipEncounterSpeed).toBe("off");
    expect(nextSettingsAfterVillainRow(BASE, "villain-flip-speed", "fast")).toBe(BASE);
    expect(nextSettingsAfterVillainRow(BASE, "villain-dock").villainDockTable).toBe(false);
    expect(nextSettingsAfterVillainRow(BASE, "villain-peril").perilHidesHands).toBe(true);
    expect(nextSettingsAfterVillainRow(BASE, "villain-auto", "on").villainAutoAdvance).toBe("on");
    expect(nextSettingsAfterVillainRow(BASE, "villain-speed", "slow").villainBeatSpeed).toBe("slow");
    expect(nextSettingsAfterVillainRow(BASE, "villain-speed", "on")).toBe(BASE);
    expect(nextSettingsAfterVillainRow(BASE, "villain-auto")).toBe(BASE);
  });
});

describe("long press row (#1117)", () => {
  test("offers Inspect and Peek while held, Inspect by default", () => {
    const info = longPressCardRowInfoOf(BASE);
    expect(info.title).toBe("Long press on a card");
    expect(info.options.map((o) => o.label)).toEqual(["Inspect", "Peek while held"]);
    expect(info.selected).toBe("inspect");
    expect(longPressCardRowInfoOf({ ...BASE, longPressCard: "peek" }).selected).toBe("peek");
  });

  test("a choice sets it, and a bad value changes nothing", () => {
    expect(nextSettingsAfterLongPressCard(BASE, "peek").longPressCard).toBe("peek");
    expect(nextSettingsAfterLongPressCard(BASE, "zoom" as never)).toBe(BASE);
  });
});

describe("inspect card row (#358)", () => {
  test("offers Large card and Side by side with the selected one marked", () => {
    const info = inspectCardRowInfoOf(BASE);
    expect(info.title).toBe("Inspect card");
    expect(info.options.map((o) => o.label)).toEqual(["Large card", "Side by side"]);
    expect(info.selected).toBe("large");
    expect(inspectCardRowInfoOf({ ...BASE, inspectCard: "sideBySide" }).selected).toBe("sideBySide");
  });

  test("a choice sets it, and a bad value changes nothing", () => {
    expect(nextSettingsAfterInspectCard(BASE, "sideBySide").inspectCard).toBe("sideBySide");
    expect(nextSettingsAfterInspectCard(BASE, "huge" as never)).toBe(BASE);
  });
});

describe("card size on hover row", () => {
  test("offers off then 1.5x to 4x with the selected one marked", () => {
    const info = cardHoverRowInfoOf({ ...BASE, cardHoverScale: "2.5x" });
    expect(info.title).toBe("Card size on hover");
    expect(info.options.map((o) => o.label)).toEqual(["Off", "1.5×", "2×", "2.5×", "3×", "4×"]);
    expect(info.selected).toBe("2.5x");
  });

  test("a choice sets it, and a bad value changes nothing", () => {
    expect(nextSettingsAfterCardHover(BASE, "off").cardHoverScale).toBe("off");
    expect(nextSettingsAfterCardHover(BASE, "1.5x").cardHoverScale).toBe("1.5x");
    expect(nextSettingsAfterCardHover(BASE, "9x" as never)).toBe(BASE);
  });
});

describe("Card corners row", () => {
  test("offers square and rounded, in English and Spanish, with the selected one marked", () => {
    const info = cardCornersRowInfoOf({ ...BASE, cardCorners: "rounded" });
    expect(info.title).toBe("Card corners");
    expect(info.options.map((o) => o.value)).toEqual(["square", "rounded"]);
    expect(info.options.map((o) => o.label)).toEqual(["Square", "Rounded"]);
    expect(info.selected).toBe("rounded");
    useSpanish();
    try {
      expect(cardCornersRowInfoOf(BASE).title).toBe("Esquinas de las cartas");
      expect(cardCornersRowInfoOf(BASE).options.map((o) => o.label)).toEqual(["Rectas", "Redondeadas"]);
    } finally {
      useEnglish();
    }
  });

  test("a choice sets it, and a bad value changes nothing", () => {
    expect(nextSettingsAfterCardCorners(BASE, "rounded").cardCorners).toBe("rounded");
    expect(nextSettingsAfterCardCorners({ ...BASE, cardCorners: "rounded" }, "square").cardCorners).toBe("square");
    expect(nextSettingsAfterCardCorners(BASE, "oval" as never)).toBe(BASE);
  });
});

describe("Card art style row (#1539)", () => {
  test("offers the official scans and the version 2 style, in English and Spanish, with the selected one marked", () => {
    const info = coreArtRowInfoOf({ ...BASE, coreArt: "v2" });
    expect(info.title).toBe("Card art style");
    expect(info.options.map((o) => o.value)).toEqual(["original", "v2"]);
    expect(info.options.map((o) => o.label)).toEqual(["Official", "Version 2 style"]);
    expect(info.selected).toBe("v2");
    useSpanish();
    try {
      expect(coreArtRowInfoOf(BASE).title).toBe("Estilo del arte de las cartas");
      expect(coreArtRowInfoOf(BASE).options.map((o) => o.label)).toEqual(["Oficial", "Estilo versión 2"]);
    } finally {
      useEnglish();
    }
  });

  test("a choice sets it, and a bad value changes nothing", () => {
    expect(nextSettingsAfterCoreArt(BASE, "v2").coreArt).toBe("v2");
    expect(nextSettingsAfterCoreArt({ ...BASE, coreArt: "v2" }, "original").coreArt).toBe("original");
    expect(nextSettingsAfterCoreArt(BASE, "v3" as never)).toBe(BASE);
  });
});

describe("card size row", () => {
  test("offers Standard, Large and Extra large with the selected one marked", () => {
    const info = cardSizeRowInfoOf({ ...BASE, cardSize: "large" });
    expect(info.title).toBe("Card size");
    expect(info.options.map((o) => o.label)).toEqual(["Fit to screen", "Same size", "Large", "Extra large"]);
    expect(info.selected).toBe("large");
  });

  test("a choice sets it, and a bad value changes nothing", () => {
    expect(nextSettingsAfterCardSize(BASE, "xlarge").cardSize).toBe("xlarge");
    expect(nextSettingsAfterCardSize(BASE, "huge" as never)).toBe(BASE);
  });
});

describe("first player token row", () => {
  test("offers the five styles, toss by default", () => {
    const info = tokenMotionRowInfoOf(BASE);
    expect(info.title).toBe("First player token");
    expect(info.options.map((o) => o.label)).toEqual(["Toss", "Slide", "Bounce", "Spin", "Instant"]);
    expect(info.selected).toBe("toss");
    expect(defaultSettings().firstPlayerTokenMotion).toBe("toss");
  });

  test("says when Reduced motion places the token instead", () => {
    expect(tokenMotionRowInfoOf({ ...BASE, reducedMotion: true }).detail).toContain("Reduced motion is on");
    expect(tokenMotionRowInfoOf(BASE).detail).not.toContain("Reduced motion");
  });

  test("a choice sets it, and a bad value changes nothing", () => {
    expect(nextSettingsAfterTokenMotion(BASE, "bounce").firstPlayerTokenMotion).toBe("bounce");
    expect(nextSettingsAfterTokenMotion(BASE, "juggle" as never)).toBe(BASE);
  });
});

describe("Window mode and Resolution (desktop app)", () => {
  test("where Fullscreen really switches the screen (Windows), the row says so and that it comes back", () => {
    const fullscreen = nextSettingsAfterDisplayMode(defaultSettings(), "fullscreen");
    const detail = resolutionRowInfoOf(fullscreen, [], { width: 3440, height: 1440 }, true).detail;
    expect(detail).toMatch(/switches your screen/);
    expect(detail).toMatch(/comes back/);
  });

  test("Window mode offers Windowed, Borderless and Fullscreen, Windowed by default", () => {
    const info = displayModeRowInfoOf(defaultSettings());
    expect(info.options.map((o) => o.label)).toEqual(["Windowed", "Borderless", "Fullscreen"]);
    expect(info.selected).toBe("windowed");
    expect(nextSettingsAfterDisplayMode(defaultSettings(), "borderless").displayMode).toBe("borderless");
  });

  test("Resolution defaults to Native, labelled with the monitor's own size, the list largest first", () => {
    const info = resolutionRowInfoOf(defaultSettings(), ["1280x720", "1920x1080"], { width: 3440, height: 1440 });
    expect(info.options.map((o) => o.label)).toEqual(["Native · 3440 × 1440", "1920 × 1080", "1280 × 720"]);
    expect(info.selected).toBe("native");
  });

  test("Native sits at its own size among the rest: on a 1440p screen in Fullscreen, under 4K", () => {
    const fullscreen = nextSettingsAfterDisplayMode(defaultSettings(), "fullscreen");
    const info = resolutionRowInfoOf(fullscreen, ["1920x1080", "3840x2160", "3440x1440"], {
      width: 2560,
      height: 1440,
    });
    expect(info.options.map((o) => o.value)).toEqual(["3840x2160", "3440x1440", "native", "1920x1080"]);
  });

  test("before the monitor is read, Native is just Native", () => {
    expect(resolutionRowInfoOf(defaultSettings(), []).options[0]!.label).toBe("Native");
  });

  test("a saved resolution this screen doesn't offer shows as Native", () => {
    const settings = nextSettingsAfterResolution(defaultSettings(), "3840x2160");
    expect(settings.resolution).toBe("3840x2160");
    expect(resolutionRowInfoOf(settings, ["1280x720", "1600x900"]).selected).toBe("native");
  });

  test("in the fullscreen modes the row explains the black bars; it never claims to change the OS resolution", () => {
    const settings = nextSettingsAfterDisplayMode(defaultSettings(), "fullscreen");
    const detail = resolutionRowInfoOf(settings, []).detail;
    expect(detail).toMatch(/black bars/);
    expect(detail).toMatch(/display resolution is never changed/);
  });
});

describe("the volume rows (#243)", () => {
  test("offers Off to 100% in finer steps below 50%, selecting the volume set", () => {
    const row = (musicVolume: number) => musicVolumeRowInfoOf({ ...defaultSettings(), musicVolume }, false);
    expect(row(100).options.map((o) => o.label)).toEqual([
      "Off",
      "5%",
      "10%",
      "20%",
      "30%",
      "40%",
      "50%",
      "75%",
      "100%",
    ]);
    expect(row(100).selected).toBe("100");
    expect(row(40).selected).toBe("40");
    expect(row(0).selected).toBe("0");
  });

  test("a volume between steps is shown as itself, in its place, and no step is selected", () => {
    const row = musicVolumeRowInfoOf({ ...defaultSettings(), musicVolume: 35 }, false);
    expect(row.selected).toBe("35");
    expect(row.options.map((o) => o.label)).toEqual([
      "Off",
      "5%",
      "10%",
      "20%",
      "30%",
      "35%",
      "40%",
      "50%",
      "75%",
      "100%",
    ]);
    expect(row.options.filter((o) => o.value === row.selected)).toHaveLength(1);
  });

  test("a step sets the volume; anything else changes nothing", () => {
    expect(nextSettingsAfterMusicVolume(defaultSettings(), "20").musicVolume).toBe(20);
    const settings = defaultSettings();
    expect(nextSettingsAfterMusicVolume(settings, "33" as never)).toBe(settings);
    expect(nextSettingsAfterEffectsVolume(defaultSettings(), "75").effectsVolume).toBe(75);
    expect(nextSettingsAfterEffectsVolume(settings, "33" as never)).toBe(settings);
  });

  test("effects and the game's mixer volume read their own values", () => {
    expect(effectsVolumeRowInfoOf({ ...defaultSettings(), effectsVolume: 36 }).selected).toBe("36");
    expect(gameVolumeRowInfoOf(64).selected).toBe("64");
    expect(gameVolumeRowInfoOf(64).title).toBe("Game volume");
  });
});

describe("the Android app's Screen rows", () => {
  const phone = { width: 360, height: 788, devicePixelRatio: 3 };

  test("Resolution offers Native and each lighter size the screen is denser than, named by its short side", () => {
    const row = renderScaleRowInfoOf(BASE, phone);
    expect(row.options.map((o) => o.label)).toEqual(["Native", "720p", "540p", "360p"]);
    expect(row.selected).toBe("native");
    expect(row.detail).toContain("1080 × 2364");
  });

  test("a 1x screen has no Resolution row to draw or find; a denser one does", () => {
    expect(renderScaleRowShown(renderScaleRowInfoOf(BASE, { ...phone, devicePixelRatio: 1 }))).toBe(false);
    expect(renderScaleRowShown(renderScaleRowInfoOf(BASE, phone))).toBe(true);
  });

  test("a 2x phone has no separate 720p: that is its native, and a saved 2x shows as Native", () => {
    const row = renderScaleRowInfoOf({ ...BASE, renderScale: "2x" }, { ...phone, devicePixelRatio: 2 });
    expect(row.options.map((o) => o.value)).toEqual(["native", "1.5x", "1x"]);
    expect(row.selected).toBe("native");
  });

  test("a lighter choice says the size it draws at", () => {
    const row = renderScaleRowInfoOf({ ...BASE, renderScale: "1.5x" }, phone);
    expect(row.detail).toContain("540 × 1182");
    expect(nextSettingsAfterRenderScale(BASE, "1x").renderScale).toBe("1x");
  });

  test("Frame rate names the screen's rate once known, and a 60 Hz screen gets no separate 60 fps", () => {
    expect(frameRateRowInfoOf(BASE, 120).detail).toContain("120 Hz");
    expect(frameRateRowInfoOf(BASE, 120).options.map((o) => o.value)).toEqual(["screen", "60", "30"]);
    expect(frameRateRowInfoOf(BASE, null).options.map((o) => o.value)).toEqual(["screen", "60", "30"]);
    const sixty = frameRateRowInfoOf({ ...BASE, frameRate: "60" }, 60);
    expect(sixty.options.map((o) => o.value)).toEqual(["screen", "30"]);
    expect(sixty.selected).toBe("screen");
  });

  test("in power saving mode the row says it follows the mode", () => {
    expect(frameRateRowInfoOf({ ...BASE, frameRate: "30" }, 120, true).detail).toContain(powerSavingRowNote());
    expect(nextSettingsAfterFrameRate(BASE, "30").frameRate).toBe("30");
  });
});

describe("the Screen rows' recommendation", () => {
  const phone = { width: 360, height: 788, devicePixelRatio: 3 };
  const advice = { renderScale: "2x", frameRate: "60", tier: "mid-range", summary: "6 GB, Mali-G68 MC4" } as const;

  test("Resolution names the recommended size and what it went on", () => {
    expect(renderScaleRowInfoOf(BASE, phone, advice).detail).toContain(
      "Recommended for this device (mid-range: 6 GB, Mali-G68 MC4): 720p.",
    );
  });

  test("a recommended size this screen has no separate choice for reads as Native", () => {
    expect(renderScaleRowInfoOf(BASE, { ...phone, devicePixelRatio: 2 }, advice).detail).toContain(": Native.");
  });

  test("Frame rate names the recommended rate", () => {
    expect(frameRateRowInfoOf(BASE, 120, false, advice).detail).toContain("Recommended for this device: 60 fps.");
    expect(frameRateRowInfoOf(BASE, 60, false, advice).detail).toContain("Recommended for this device: Screen.");
  });
});

describe("card art language row (#337)", () => {
  afterEach(() => vi.unstubAllGlobals());

  test("on the web it lists every carried language by its own name", () => {
    vi.stubGlobal("__CARD_LANGS__", "en,es");
    const info = cardLanguageRowInfoOf({ ...BASE, cardLanguage: "es" });
    expect(info.options).toEqual([
      { value: "en", label: "English" },
      { value: "es", label: "Español" },
    ]);
    expect(info.selected).toBe("es");
    expect(nextSettingsAfterCardLanguage(BASE, "es").cardLanguage).toBe("es");
    expect(nextSettingsAfterCardLanguage(BASE, "fr" as never)).toBe(BASE);
  });

  test("a bundle with one language offers only it and refuses another", () => {
    vi.stubGlobal("__CARD_LANGS__", "en");
    const info = cardLanguageRowInfoOf({ ...BASE, cardLanguage: "es" });
    expect(info.options.map((o) => o.value)).toEqual(["en"]);
    expect(info.selected).toBe("en");
    expect(nextSettingsAfterCardLanguage(BASE, "es")).toBe(BASE);
  });
});

describe("couch mode row", () => {
  test("it offers Off to 300% with the saved one selected, and ignores a value that is not offered", () => {
    const info = couchModeRowInfoOf({ ...defaultSettings(), couchMode: "175%" });
    expect(info.options.map((o) => o.label)).toEqual(["Off", "125%", "150%", "175%", "200%", "250%", "300%"]);
    expect(info.selected).toBe("175%");
    const base = defaultSettings();
    expect(nextSettingsAfterCouchMode(base, "200%").couchMode).toBe("200%");
    expect(nextSettingsAfterCouchMode(base, "400%" as never)).toBe(base);
    // A 1280 wide window keeps the game at 768 or more: only 125% and 150% fit (and 175% when it is the saved one).
    const narrow = couchModeRowInfoOf(base, { width: 1920, height: 1080 });
    expect(narrow.options.map((o) => o.label)).toEqual(["Off", "125%", "150%", "175%", "200%"]);
    // A 4K screen reaches 300%, a 1280 x 720 desktop layout.
    expect(
      couchModeRowInfoOf(base, { width: 3840, height: 2160 })
        .options.map((o) => o.label)
        .at(-1),
    ).toBe("300%");
    // 1280 x 720 is 500 tall at 1.44x: only 125% fits whole; the saved one stays offered. A fixed 1280 x 720
    // resolution on a 4K window is judged the same way, by the fixed size (`couchBaseSize`).
    const small = { width: 1280, height: 720 };
    expect(couchModeRowInfoOf(base, small).options.map((o) => o.label)).toEqual(["Off", "125%"]);
    expect(couchModeRowInfoOf({ ...base, couchMode: "200%" }, small).options.map((o) => o.label)).toContain("200%");
  });
});

describe("sharper text at the density the game draws at", () => {
  test("at a pixel ratio of 1 it turns on when couch mode draws at 2x, and off again", () => {
    const base = defaultSettings();
    expect(sharperTextTargetResolution(1)).toBe(1);
    expect(sharperTextTargetResolution(2)).toBe(2);
    expect(sharperTextTargetResolution(3)).toBe(2);
    const on = nextSettingsAfterToggle({ ...base, textResolution: 1 }, "sharper-text", 2);
    expect(on.textResolution).toBe(2);
    expect(nextSettingsAfterToggle(on, "sharper-text", 2).textResolution).toBe(1);
  });
});

describe("Play area order row (#768)", () => {
  test("offers as played, by type, by cost, by aspect (#1584) and by name, as played selected by default", () => {
    const info = playAreaOrderRowInfoOf(BASE);
    expect(info.title).toBe("Play area order");
    expect(info.options.map((o) => o.label)).toEqual(["As played", "By type", "By cost", "By aspect", "By name"]);
    expect(info.selected).toBe("played");
  });

  test("choosing an order sets it; a value that is not an order changes nothing", () => {
    expect(nextSettingsAfterPlayAreaOrder(BASE, "cost").playAreaOrder).toBe("cost");
    expect(nextSettingsAfterPlayAreaOrder(BASE, "bogus" as never)).toBe(BASE);
  });
});

describe("Hand order row (#1584)", () => {
  test("offers the same orders, as drawn first and selected by default", () => {
    const info = handOrderRowInfoOf(BASE);
    expect(info.title).toBe("Hand order");
    expect(info.options.map((o) => o.label)).toEqual(["As drawn", "By type", "By cost", "By aspect", "By name"]);
    expect(info.selected).toBe("played");
  });

  test("choosing an order sets it; a value that is not an order changes nothing", () => {
    expect(nextSettingsAfterHandOrder(BASE, "aspect").handOrder).toBe("aspect");
    expect(nextSettingsAfterHandOrder(BASE, "bogus" as never)).toBe(BASE);
  });
});

describe("Allow extra modular sets (#761)", () => {
  test("is a house rule, off by default, that flips", () => {
    const info = extraModularSetsRowInfoOf(BASE);
    expect(info.title).toBe("Allow extra modular sets");
    expect(info.detail).toContain("House rule");
    expect(info.on).toBe(false);
    const on = nextSettingsAfterToggle(BASE, "extra-modular-sets", 1);
    expect(on.allowExtraModularSets).toBe(true);
    expect(extraModularSetsRowInfoOf(on).on).toBe(true);
    expect(nextSettingsAfterToggle(on, "extra-modular-sets", 1).allowExtraModularSets).toBe(false);
  });
});

describe("the modular Random draw's options (#1559)", () => {
  test("three rows, all off by default, each flipping its own setting only; the nemesis one says it is a house option", () => {
    const rows = randomModularRowInfosOf(BASE);
    expect(rows.map((row) => row.id)).toEqual([
      "random-extra-modular",
      "random-thematic-modular",
      "nemesis-modular-sets",
    ]);
    expect(rows.every((row) => !row.on)).toBe(true);
    expect(rows[2]!.detail).toContain("House option");
    const fields = ["randomExtraModularSet", "thematicRandomModular", "nemesisModularSets"] as const;
    rows.forEach((row, index) => {
      const next = nextSettingsAfterToggle(BASE, row.id, 1);
      fields.forEach((field, other) => expect(next[field], `${row.id} ${field}`).toBe(other === index));
      expect(randomModularRowInfosOf(next)[index]!.on).toBe(true);
    });
  });
});

describe("Deck list settings (#755)", () => {
  test("Deck list on open offers all five lists, All selected by default", () => {
    const info = deckListOnOpenRowInfoOf(BASE);
    expect(info.title).toBe("Deck list on open");
    expect(info.options.map((o) => o.value)).toEqual(["all", "precon", "build", "community", "last"]);
    expect(info.selected).toBe("all");
  });

  test("the choices name the lists the chips do (Your decks, Community) in short forms", () => {
    const label = (value: string) => deckListOnOpenRowInfoOf(BASE).options.find((o) => o.value === value)?.label;
    expect(label("build")).toBe("Yours");
    expect(label("community")).toBe("Comm.");
    expect(deckListOnOpenRowInfoOf(BASE).detail).toContain("Community chip");
  });

  test("choosing a list sets it; a value that is not a list changes nothing", () => {
    expect(nextSettingsAfterDeckListOnOpen(BASE, "community").deckListOnOpen).toBe("community");
    expect(nextSettingsAfterDeckListOnOpen(BASE, "last").deckListOnOpen).toBe("last");
    expect(nextSettingsAfterDeckListOnOpen(BASE, "bogus" as never)).toBe(BASE);
  });

  test("with the precons hidden the Preconstructed choice goes, and a saved one reads as All", () => {
    const hidden = { ...BASE, showPreconDecks: false, deckListOnOpen: "precon" as const };
    const info = deckListOnOpenRowInfoOf(hidden);
    expect(info.options.map((o) => o.value)).not.toContain("precon");
    expect(info.selected).toBe("all");
  });

  test("the Show preconstructed decks toggle is on by default and flips", () => {
    expect(showPreconDecksRowInfoOf(BASE).on).toBe(true);
    const off = nextSettingsAfterToggle(BASE, "show-precon-decks", 1);
    expect(off.showPreconDecks).toBe(false);
    expect(showPreconDecksRowInfoOf(off).on).toBe(false);
    expect(nextSettingsAfterToggle(off, "show-precon-decks", 1).showPreconDecks).toBe(true);
  });
});

describe("Undo past your turn (issue #791)", () => {
  test("defaults to Off (2026-11-19), offers Allow / Warn / Off, and refuses anything else", () => {
    const settings = defaultSettings();
    expect(settings.undoPastTurn).toBe("off");
    const row = undoPastTurnRowInfoOf(settings);
    expect(row.options.map((option) => option.value)).toEqual(["allow", "warn", "off"]);
    expect(row.detail).toMatch(/blocks progression/i);
    expect(nextSettingsAfterUndoPastTurn(settings, "warn").undoPastTurn).toBe("warn");
    expect(nextSettingsAfterUndoPastTurn(settings, "nope" as never)).toBe(settings);
  });
});

describe("Allow manual adjust (2026-11-19)", () => {
  test("defaults off and toggles", () => {
    const settings = defaultSettings();
    expect(settings.allowManualAdjust).toBe(false);
    expect(manualAdjustRowInfoOf(settings).on).toBe(false);
    expect(nextSettingsAfterToggle(settings, "manual-adjust", 1).allowManualAdjust).toBe(true);
  });
});

describe("cheatUnlockWarningOf: turning on a way for a game to stop counting asks first", () => {
  const base = defaultSettings();
  test("Undo past your turn from Off to Warn or Allow warns; between Warn and Allow, or back to Off, does not", () => {
    expect(cheatUnlockWarningOf(base, { ...base, undoPastTurn: "warn" })?.title).toMatch(/blocks progression/i);
    expect(cheatUnlockWarningOf(base, { ...base, undoPastTurn: "allow" })).not.toBeNull();
    const warn = { ...base, undoPastTurn: "warn" as const };
    expect(cheatUnlockWarningOf(warn, { ...warn, undoPastTurn: "allow" })).toBeNull();
    expect(cheatUnlockWarningOf(warn, { ...warn, undoPastTurn: "off" })).toBeNull();
  });
  test("Manual adjust turning on warns that the game will not count; turning it off does not", () => {
    const on = nextSettingsAfterToggle(base, "manual-adjust", 1);
    expect(cheatUnlockWarningOf(base, on)?.title).toBe("THIS GAME WILL NOT COUNT");
    expect(cheatUnlockWarningOf(on, base)).toBeNull();
  });
  test("any other change asks nothing", () => {
    expect(cheatUnlockWarningOf(base, { ...base, sound: !base.sound })).toBeNull();
  });
});

describe("the rows in Spanish (#390)", () => {
  afterEach(useEnglish);

  test("titles, details and option labels read in the language picked, at call time", () => {
    useSpanish();
    const rows = settingsRowInfoOf(BASE);
    expect(rows.find((row) => row.id === "reduced-motion")?.title).toBe("Movimiento reducido");
    expect(rows.find((row) => row.id === "dark-mode")?.title).toBe("Modo oscuro");
    const villain = villainRowInfoOf(BASE);
    expect(villain.autoAdvance.title).toBe("Avance automático");
    expect(villain.autoAdvance.options.map((o) => o.label)).toEqual(["No", "Tras una pausa", "Sí"]);
    expect(cardSizeRowInfoOf(BASE).options.map((o) => o.label)).toEqual([
      "Ajustar",
      "Mismo tamaño",
      "Grande",
      "Extra grande",
    ]);
    expect(guideRowInfoOf(defaultGuidePrefs)[0]).toMatchObject({ title: "Nivel de guía" });
    expect(cheatUnlockWarningOf(BASE, { ...BASE, allowManualAdjust: true })?.title).toBe("ESTA PARTIDA NO CONTARÁ");
    useEnglish();
    expect(settingsRowInfoOf(BASE).find((row) => row.id === "reduced-motion")?.title).toBe("Reduced motion");
  });

  test("the power saving note and the filled-in sentences follow the language too", () => {
    useSpanish();
    expect(frameRateRowInfoOf({ ...BASE, frameRate: "30" }, 120, true).detail).toBe(
      "Limita el juego a 30 fps, lo que ahorra batería y calor. " + powerSavingRowNote(),
    );
    expect(powerSavingRowNote()).toMatch(/^El modo de ahorro de energía está activado/);
  });
});

describe("roomServerRowInfoOf", () => {
  test("shows Official until a custom server is saved, then its host", () => {
    expect(roomServerRowInfoOf(defaultSettings()).options[0]!.label).toBe("Official");
    const custom = { ...defaultSettings(), roomServer: "https://rooms.example.com" };
    expect(roomServerRowInfoOf(custom).options[0]!.label).toBe("rooms.example.com");
    const port = { ...defaultSettings(), roomServer: "http://192.168.1.5:8787/rooms" };
    expect(roomServerRowInfoOf(port).options[0]!.label).toBe("192.168.1.5:8787");
  });
});

describe("withChangesOf: a press answered later lays only its own changes over the settings now", () => {
  test("a field synced in while waiting stays, and the pressed one lands", () => {
    const before = BASE;
    const next = { ...before, allowManualAdjust: true };
    const current = { ...before, darkMode: !before.darkMode, houseRulesDefault: ["synced-rule"] };
    expect(withChangesOf(current, before, next)).toEqual({ ...current, allowManualAdjust: true });
  });

  test("a press that changes nothing leaves the settings now as they are", () => {
    const current = { ...BASE, darkMode: !BASE.darkMode };
    expect(withChangesOf(current, BASE, BASE)).toEqual(current);
  });
});

describe("hardwareAccelerationRowInfoOf", () => {
  const shell = { on: true, active: true, failed: false, fromEnv: null, ask: false };

  test("follows the setting where the page decides, and the shell's answer in the Linux app", () => {
    expect(hardwareAccelerationRowInfoOf({ ...BASE, hardwareAcceleration: false }, null).on).toBe(false);
    expect(hardwareAccelerationRowInfoOf({ ...BASE, hardwareAcceleration: false }, shell).on).toBe(true);
  });

  test("can't be pressed in the Linux app before the shell has answered", () => {
    const row = hardwareAccelerationRowInfoOf({ ...BASE, hardwareAcceleration: true }, null, true);
    expect(row.on).toBe(false);
    expect(row.unavailable).toBeTruthy();
  });

  test("says when a launch never drew with it, and when the player's own launch options decide", () => {
    const fine = hardwareAccelerationRowInfoOf(BASE, { ...shell, on: false });
    const failed = hardwareAccelerationRowInfoOf(BASE, { ...shell, on: false, active: false, failed: true });
    expect(failed.on).toBe(false);
    expect(failed.detail).not.toBe(fine.detail);
    expect(fine.unavailable).toBeUndefined();
    // Turned on a moment ago, or not answered yet: the row says what comes next.
    const before = hardwareAccelerationRowInfoOf(BASE, { ...shell, active: false }).detail;
    expect(before).not.toBe(hardwareAccelerationRowInfoOf(BASE, shell).detail);
    expect(hardwareAccelerationRowInfoOf(BASE, { ...shell, ask: true }).detail).toBe(before);
    const fromEnv = "WEBKIT_DISABLE_DMABUF_RENDERER";
    expect(hardwareAccelerationRowInfoOf(BASE, { ...shell, on: false, fromEnv }).unavailable).toBeTruthy();
    // Set to get out of a blank window: the switch must still turn off, or the window is blank again without it.
    expect(hardwareAccelerationRowInfoOf(BASE, { ...shell, fromEnv }).unavailable).toBeUndefined();
  });
});
