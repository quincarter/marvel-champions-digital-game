/**
 * The persisted form of `Settings`: one `mc-settings` record in `localStorage`, so the save-data export/import
 * (`save-data/`, which carries every `mc-*` entry) moves it with no per-feature code.
 *
 * The record holds only what the player explicitly changed. `reducedMotion` and `textResolution` default from the
 * device (`defaultSettings`), so a field the player never touched is left out and keeps following whatever device
 * reads the record; storing the first device's default would freeze it. Parsing is tolerant in the same way as
 * `guide/guide-prefs.ts`: unknown fields are ignored, a missing or wrong-typed field falls back to its default, a
 * corrupt record is no record, and a newer `version` is read best-effort.
 */
import { FORM_PICKERS } from "./view/form-picker.js";
import { VILLAIN_LABELS } from "./view/villain-labels.js";
import { MINION_LAYOUTS } from "./view/minion-layout.js";
import { STACK_FRONTS } from "./view/stack-front.js";
import { TABLE_DENSITIES } from "./view/table-density.js";
import { CUSTOM_PLACEMENT_VALUES } from "./packs/custom-content-prefs.js";
import { isCardLanguage } from "./art/card-language.js";
import { CARD_ART_STYLES } from "./art/v2-scans.js";
import { CARD_CORNERS } from "./art/card-corners.js";
import { normalizeRoomServer } from "@mc/sync-worker/room-server-address";
import {
  ACHIEVEMENT_POPUP_PLACE_VALUES,
  HERO_ART_VALUES,
  ACHIEVEMENT_POPUP_SIZE_VALUES,
  ACHIEVEMENT_POPUP_TIME_VALUES,
  CARD_HOVER_SCALE_VALUES,
  PLAY_AREA_ORDER_VALUES,
  SCHEME_FAN_BACKGROUND_VALUES,
  THREAT_METER_STYLE_VALUES,
  INSPECT_CARD_VALUES,
  LONG_PRESS_CARD_VALUES,
  CARD_SIZE_VALUES,
  DISPLAY_MODE_VALUES,
  FIRST_PLAYER_TOKEN_MOTION_VALUES,
  FRAME_RATE_VALUES,
  COUCH_MODE_VALUES,
  RENDER_SCALE_VALUES,
  SHARP_TEXT_RESOLUTION_CEILING,
  VILLAIN_AUTO_ADVANCE_VALUES,
  VILLAIN_BEAT_SPEED_VALUES,
  VILLAIN_RECAP_VIEW_VALUES,
  CAMPAIGN_FADE_COLOR_VALUES,
  BOOST_SPOTLIGHT_MODE_VALUES,
  BOOST_SPOTLIGHT_TIME_VALUES,
  FLIP_ENCOUNTER_SPEED_VALUES,
  cleanOnlineName,
  clampGlyphSize,
  clampMusicVolume,
  defaultSettings,
  DECK_SIGNATURE_CARDS_VALUES,
  UNDO_PAST_TURN_VALUES,
  DECK_LIST_ON_OPEN_VALUES,
  RANDOM_HERO_FROM_VALUES,
  resolutionPixelsOf,
  type Settings,
  type Resolution,
} from "./settings.js";
import { GLYPH_SOURCE_VALUES } from "./view/input-mode.js";
import { KEYBOARD_HAND_VALUES } from "./view/input-shortcuts.js";
import { PAD_FAMILY_SETTING_VALUES } from "./view/pad-family.js";
import { withSettingEntries, writeSettingEntries } from "./save-data/synced-settings.js";

export const SETTINGS_KEY = "mc-settings";
export const SETTINGS_VERSION = 1;

/** The fields the player has set; every other field follows `defaultSettings()`. */
export type SettingsOverrides = Partial<Settings>;

const BOOLEAN_FIELDS = [
  "reducedMotion",
  "largeCardText",
  "hardwareAcceleration",
  "darkMode",
  "customUnlocked",
  "sound",
  "musicShuffle",
  "confirmBeforeEndTurn",
  "deckCopyLimits",
  "showPreconDecks",
  "allowExtraModularSets",
  "randomExtraModularSet",
  "thematicRandomModular",
  "nemesisModularSets",
  "allowManualAdjust",
  "notOfferedNotices",
  "handCardNotes",
  "dragToTarget",
  "dragFromHand",
  "lossCallouts",
  "battleBanter",
  "missionCard",
  "deckCountsHero",
  "deckCountsEncounter",
  "deckBoostAverage",
  "sameNameHeroAllyConflict",
  "damageCostBeforeEncounterCard",
  "holdEncounterCards",
  "flipEncounterCards",
  "villainDockTable",
  "perilHidesHands",
  "hoverHeroCard",
  "hoverVillainCard",
  "largeSchemes",
  "schemeStack",
  "playAreaHint",
  "cardLabels",
  "ultronDroneArt",
  "fadedCampaignArt",
  "promoArtOn",
  "powerSavingAdjust",
  "nintendoLayout",
  "inputGlyphs",
  "discordPresence",
  "liveWatch",
  "liveBothServers",
  "serverBranding",
] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function parseSettingsOverrides(raw: string | null): SettingsOverrides {
  if (raw === null) return {};
  return overridesOf(parseRecord(raw));
}

function parseRecord(raw: string | null): Record<string, unknown> {
  try {
    const record: unknown = raw === null ? null : JSON.parse(raw);
    return typeof record === "object" && record !== null && !Array.isArray(record)
      ? (record as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

/** The stored settings: `mc-settings`, and over it what sync brought in. Throws where storage can't be read. */
const storedRecord = (storage: Pick<Storage, "getItem">): Record<string, unknown> =>
  withSettingEntries(parseRecord(storage.getItem(SETTINGS_KEY)), storage);

function overridesOf(source: Readonly<Record<string, unknown>>): SettingsOverrides {
  const out: { -readonly [K in keyof Settings]?: Settings[K] } = {};
  for (const field of BOOLEAN_FIELDS) {
    const value = source[field];
    if (typeof value === "boolean") out[field] = value;
  }
  if (typeof source["tableLayout"] === "string") out.tableLayout = source["tableLayout"];
  const minions = MINION_LAYOUTS.find((value) => value === source["minionLayout"]);
  if (minions !== undefined) out.minionLayout = minions;
  const stackFront = STACK_FRONTS.find((value) => value === source["stackFront"]);
  if (stackFront !== undefined) out.stackFront = stackFront;
  const forms = FORM_PICKERS.find((value) => value === source["formPicker"]);
  if (forms !== undefined) out.formPicker = forms;
  const labels = VILLAIN_LABELS.find((value) => value === source["villainLabels"]);
  if (labels !== undefined) out.villainLabels = labels;
  const density = TABLE_DENSITIES.find((value) => value === source["tableDensity"]);
  if (density !== undefined) out.tableDensity = density;
  const layoutOptions = source["layoutOptions"];
  if (isRecord(layoutOptions)) {
    out.layoutOptions = Object.fromEntries(
      Object.entries(layoutOptions).filter((entry): entry is [string, Record<string, unknown>] => isRecord(entry[1])),
    );
  }
  const placement = CUSTOM_PLACEMENT_VALUES.find((value) => value === source["customPlacement"]);
  if (placement !== undefined) out.customPlacement = placement;
  const heroArtValue = HERO_ART_VALUES.find((value) => value === source["heroArt"]);
  if (heroArtValue !== undefined) out.heroArt = heroArtValue;
  const coreArtValue = CARD_ART_STYLES.find((value) => value === source["coreArt"]);
  if (coreArtValue !== undefined) out.coreArt = coreArtValue;
  const cardCornersValue = CARD_CORNERS.find((value) => value === source["cardCorners"]);
  if (cardCornersValue !== undefined) out.cardCorners = cardCornersValue;
  const promoArt = source["promoArt"];
  if (Array.isArray(promoArt)) out.promoArt = promoArt.filter((id): id is string => typeof id === "string");
  const houseRulesDefault = source["houseRulesDefault"];
  if (Array.isArray(houseRulesDefault)) {
    out.houseRulesDefault = houseRulesDefault.filter((id): id is string => typeof id === "string");
  }
  const autoAdvance = source["villainAutoAdvance"];
  const autoAdvanceValue = VILLAIN_AUTO_ADVANCE_VALUES.find((value) => value === autoAdvance);
  if (autoAdvanceValue !== undefined) out.villainAutoAdvance = autoAdvanceValue;
  const recapView = VILLAIN_RECAP_VIEW_VALUES.find((value) => value === source["villainRecapView"]);
  if (recapView !== undefined) out.villainRecapView = recapView;
  const beatSpeed = source["villainBeatSpeed"];
  const beatSpeedValue = VILLAIN_BEAT_SPEED_VALUES.find((value) => value === beatSpeed);
  if (beatSpeedValue !== undefined) out.villainBeatSpeed = beatSpeedValue;
  const spotlightMode = BOOST_SPOTLIGHT_MODE_VALUES.find((value) => value === source["boostSpotlight"]);
  if (spotlightMode !== undefined) out.boostSpotlight = spotlightMode;
  const spotlightTime = BOOST_SPOTLIGHT_TIME_VALUES.find((value) => value === source["boostSpotlightTime"]);
  if (spotlightTime !== undefined) out.boostSpotlightTime = spotlightTime;
  const encounterMode = BOOST_SPOTLIGHT_MODE_VALUES.find((value) => value === source["encounterSpotlight"]);
  if (encounterMode !== undefined) out.encounterSpotlight = encounterMode;
  const encounterTime = BOOST_SPOTLIGHT_TIME_VALUES.find((value) => value === source["encounterSpotlightTime"]);
  if (encounterTime !== undefined) out.encounterSpotlightTime = encounterTime;
  const flipSpeedValue = FLIP_ENCOUNTER_SPEED_VALUES.find((value) => value === source["flipEncounterSpeed"]);
  if (flipSpeedValue !== undefined) out.flipEncounterSpeed = flipSpeedValue;
  const hoverScaleValue = CARD_HOVER_SCALE_VALUES.find((value) => value === source["cardHoverScale"]);
  if (hoverScaleValue !== undefined) out.cardHoverScale = hoverScaleValue;
  const fanBackground = SCHEME_FAN_BACKGROUND_VALUES.find((value) => value === source["schemeFanBackground"]);
  if (fanBackground !== undefined) out.schemeFanBackground = fanBackground;
  const meterStyle = THREAT_METER_STYLE_VALUES.find((value) => value === source["threatMeterStyle"]);
  if (meterStyle !== undefined) out.threatMeterStyle = meterStyle;
  const playAreaOrderValue = PLAY_AREA_ORDER_VALUES.find((value) => value === source["playAreaOrder"]);
  if (playAreaOrderValue !== undefined) out.playAreaOrder = playAreaOrderValue;
  const handOrderValue = PLAY_AREA_ORDER_VALUES.find((value) => value === source["handOrder"]);
  if (handOrderValue !== undefined) out.handOrder = handOrderValue;
  const cardSizeValue = CARD_SIZE_VALUES.find((value) => value === source["cardSize"]);
  if (cardSizeValue !== undefined) out.cardSize = cardSizeValue;
  const inspectCardValue = INSPECT_CARD_VALUES.find((value) => value === source["inspectCard"]);
  if (inspectCardValue !== undefined) out.inspectCard = inspectCardValue;
  const longPressValue = LONG_PRESS_CARD_VALUES.find((value) => value === source["longPressCard"]);
  if (longPressValue !== undefined) out.longPressCard = longPressValue;
  const fadeColorValue = CAMPAIGN_FADE_COLOR_VALUES.find((value) => value === source["campaignFadeColor"]);
  if (fadeColorValue !== undefined) out.campaignFadeColor = fadeColorValue;
  const tokenMotionValue = FIRST_PLAYER_TOKEN_MOTION_VALUES.find((value) => value === source["firstPlayerTokenMotion"]);
  if (tokenMotionValue !== undefined) out.firstPlayerTokenMotion = tokenMotionValue;
  const popupTimeValue = ACHIEVEMENT_POPUP_TIME_VALUES.find((value) => value === source["achievementPopupTime"]);
  if (popupTimeValue !== undefined) out.achievementPopupTime = popupTimeValue;
  const popupPlaceValue = ACHIEVEMENT_POPUP_PLACE_VALUES.find((value) => value === source["achievementPopupPlace"]);
  if (popupPlaceValue !== undefined) out.achievementPopupPlace = popupPlaceValue;
  const popupSizeValue = ACHIEVEMENT_POPUP_SIZE_VALUES.find((value) => value === source["achievementPopupSize"]);
  if (popupSizeValue !== undefined) out.achievementPopupSize = popupSizeValue;
  const renderScaleValue = RENDER_SCALE_VALUES.find((value) => value === source["renderScale"]);
  if (renderScaleValue !== undefined) out.renderScale = renderScaleValue;
  const couchModeValue = COUCH_MODE_VALUES.find((value) => value === source["couchMode"]);
  if (couchModeValue !== undefined) out.couchMode = couchModeValue;
  const frameRateValue = FRAME_RATE_VALUES.find((value) => value === source["frameRate"]);
  if (frameRateValue !== undefined) out.frameRate = frameRateValue;
  const displayModeValue = DISPLAY_MODE_VALUES.find((value) => value === source["displayMode"]);
  if (displayModeValue !== undefined) out.displayMode = displayModeValue;
  const padFamilyValue = PAD_FAMILY_SETTING_VALUES.find((value) => value === source["padGlyphFamily"]);
  if (padFamilyValue !== undefined) out.padGlyphFamily = padFamilyValue;
  const glyphSourceValue = GLYPH_SOURCE_VALUES.find((value) => value === source["glyphSource"]);
  if (glyphSourceValue !== undefined) out.glyphSource = glyphSourceValue;
  const keyboardHandValue = KEYBOARD_HAND_VALUES.find((value) => value === source["keyboardHand"]);
  if (keyboardHandValue !== undefined) out.keyboardHand = keyboardHandValue;
  const drawResolution = source["resolution"];
  if (
    drawResolution === "native" ||
    (typeof drawResolution === "string" && resolutionPixelsOf(drawResolution) !== null)
  ) {
    out.resolution = drawResolution as Resolution;
  }
  const musicVolume = source["musicVolume"];
  if (typeof musicVolume === "number" && Number.isFinite(musicVolume)) out.musicVolume = clampMusicVolume(musicVolume);
  const glyphSize = source["glyphSize"];
  if (typeof glyphSize === "number" && Number.isFinite(glyphSize)) out.glyphSize = clampGlyphSize(glyphSize);
  const effectsVolume = source["effectsVolume"];
  if (typeof effectsVolume === "number" && Number.isFinite(effectsVolume)) {
    out.effectsVolume = clampMusicVolume(effectsVolume);
  }
  const signatureValue = DECK_SIGNATURE_CARDS_VALUES.find((value) => value === source["deckSignatureCards"]);
  if (signatureValue !== undefined) out.deckSignatureCards = signatureValue;
  const undoValue = UNDO_PAST_TURN_VALUES.find((value) => value === source["undoPastTurn"]);
  if (undoValue !== undefined) out.undoPastTurn = undoValue;
  const deckListValue = DECK_LIST_ON_OPEN_VALUES.find((value) => value === source["deckListOnOpen"]);
  if (deckListValue !== undefined) out.deckListOnOpen = deckListValue;
  const randomFromValue = RANDOM_HERO_FROM_VALUES.find((value) => value === source["randomHeroFrom"]);
  if (randomFromValue !== undefined) out.randomHeroFrom = randomFromValue;
  const cardLanguage = source["cardLanguage"];
  if (typeof cardLanguage === "string" && isCardLanguage(cardLanguage)) out.cardLanguage = cardLanguage;
  const onlineName = source["onlineName"];
  if (typeof onlineName === "string") out.onlineName = cleanOnlineName(onlineName);
  const roomServer = source["roomServer"];
  if (typeof roomServer === "string") out.roomServer = roomServer === "" ? "" : (normalizeRoomServer(roomServer) ?? "");
  const resolution = source["textResolution"];
  if (typeof resolution === "number" && Number.isFinite(resolution)) {
    out.textResolution = Math.min(SHARP_TEXT_RESOLUTION_CEILING, Math.max(1, resolution));
  }
  return out;
}

export function serializeSettingsOverrides(overrides: SettingsOverrides): string {
  return JSON.stringify({ version: SETTINGS_VERSION, ...overrides });
}

/** The device's defaults with the player's explicit choices laid over them. */
export function resolveSettings(overrides: SettingsOverrides, defaults: Settings = defaultSettings()): Settings {
  return { ...defaults, ...overrides };
}

type SettingsStorage = Pick<Storage, "getItem" | "setItem">;

function browserStorage(): SettingsStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * The one write path: `set` is how every settings change reaches the session, and it saves. A field counts as
 * explicitly set once a `set` changes it.
 */
export class SettingsStore {
  #overrides: SettingsOverrides = {};
  #current: Settings;

  constructor(
    private readonly storage: SettingsStorage | null = browserStorage(),
    /** The device's defaults, given what the player has set (couch mode moves the default text resolution). */
    private readonly defaults: (overrides: SettingsOverrides) => Settings = () => defaultSettings(),
  ) {
    this.#overrides = this.#takeStored();
    this.#current = resolveSettings(this.#overrides, this.defaults(this.#overrides));
  }

  get current(): Settings {
    return this.#current;
  }

  /**
   * Re-reads the device's defaults (power saving mode changed, `platform/power-saving.ts`): every field the player
   * never set follows them, and every field they did set stays as they set it. Saves nothing.
   */
  refreshDefaults(): Settings {
    this.#current = resolveSettings(this.#overrides, this.defaults(this.#overrides));
    return this.#current;
  }

  /** Takes up the stored settings again: sync wrote another device's choices there (`save-data/synced-settings.ts`). */
  reload(): Settings {
    this.#overrides = this.#takeStored();
    return this.refreshDefaults();
  }

  /** The stored settings, with `mc-settings` and the synced settings' own entries brought level. */
  #takeStored(): SettingsOverrides {
    const { record, overrides } = this.#stored();
    if (Object.keys(record).length > 0) this.#save(record);
    return overrides;
  }

  /** What is stored, as it is and as this build reads it; what this session holds where storage can't be read. */
  #stored(): { readonly record: Readonly<Record<string, unknown>>; readonly overrides: SettingsOverrides } {
    try {
      if (this.storage) {
        const record = storedRecord(this.storage);
        return { record, overrides: overridesOf(record) };
      }
    } catch {
      // Private mode: this session's own choices stand.
    }
    return { record: {}, overrides: this.#overrides };
  }

  #save(record: Readonly<Record<string, unknown>>): void {
    try {
      const text = JSON.stringify({ version: SETTINGS_VERSION, ...record });
      if (!this.storage) return;
      // The entries first: they are what counts, should the storage fill up in between.
      writeSettingEntries(record, this.storage);
      if (this.storage.getItem(SETTINGS_KEY) !== text) this.storage.setItem(SETTINGS_KEY, text);
    } catch {
      // Private mode or a full quota: the choice still holds for this session.
    }
  }

  /**
   * Keeps `next`: each field that differs from now becomes the player's own choice. `pin` names fields to keep as their
   * choice even when they equal now (a pick that happens to match the default must not follow it later).
   */
  set(next: Settings, pin: readonly (keyof Settings)[] = []): void {
    // Laid over what is stored now, not what this session read at its start: sync or another tab may have changed other
    // fields since. A value this build can't read (a newer build's) is kept as it is.
    const stored = this.#stored();
    const overrides: { -readonly [K in keyof Settings]?: Settings[K] } = { ...stored.overrides };
    for (const key of Object.keys(next) as (keyof Settings)[]) {
      if (next[key] !== this.#current[key] || pin.includes(key))
        (overrides as Record<string, unknown>)[key] = next[key];
    }
    this.#overrides = overrides;
    // Fields the player never set follow the defaults for what they have set now (a new couch mode moves text).
    this.#current = resolveSettings(overrides, this.defaults(overrides));
    this.#save({ ...stored.record, ...overrides });
  }
}

/** What the player has explicitly set, read straight from storage (the desktop app's launch checks, `main.ts`). */
export function storedSettingsOverrides(storage: SettingsStorage | null = browserStorage()): SettingsOverrides {
  try {
    return storage ? overridesOf(storedRecord(storage)) : {};
  } catch {
    return {};
  }
}
