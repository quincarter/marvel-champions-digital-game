/**
 * Which `mc-settings` fields follow the player to their other devices (issue #1159), and how sync carries them.
 *
 * Every field has a verdict in `SETTING_SYNC`, and a new one does not compile without its own: "synced" for what the
 * player prefers, "device" for what suits one screen, GPU, controller, pair of speakers or network.
 *
 * Sync carries each synced field as an entry of its own, `mc-setting:<field>` (its value as JSON), so two devices that
 * changed different settings keep both changes. The entries exist only in the storage `settingsAsEntries` wraps:
 * reading one reads the field in `mc-settings`, writing one writes it there. Only fields the player set have an entry,
 * so a fresh device never sends its defaults.
 *
 * A build from before this keeps the entries it receives as plain `localStorage` rows and leaves them alone. They are
 * taken into `mc-settings` when that device updates.
 */
import type { Settings } from "../settings.js";
import type { KeyValueStorage } from "./save-data.js";

export type SettingSync = "synced" | "device";

export const SETTING_SYNC: Readonly<Record<keyof Settings, SettingSync>> = {
  // How the game reads and looks.
  reducedMotion: "synced",
  largeCardText: "synced",
  darkMode: "synced",
  cardLanguage: "synced",
  cardCorners: "synced",
  coreArt: "synced",
  heroArt: "synced",
  promoArt: "synced",
  promoArtOn: "synced",
  ultronDroneArt: "synced",
  fadedCampaignArt: "synced",
  campaignFadeColor: "synced",
  threatMeterStyle: "synced",
  schemeFanBackground: "synced",
  firstPlayerTokenMotion: "synced",
  // How the table behaves.
  confirmBeforeEndTurn: "synced",
  undoPastTurn: "synced",
  allowManualAdjust: "synced",
  notOfferedNotices: "synced",
  lossCallouts: "synced",
  deckCountsHero: "synced",
  deckCountsEncounter: "synced",
  deckBoostAverage: "synced",
  sameNameHeroAllyConflict: "synced",
  villainAutoAdvance: "synced",
  villainBeatSpeed: "synced",
  villainDockTable: "synced",
  holdEncounterCards: "synced",
  flipEncounterCards: "synced",
  flipEncounterSpeed: "synced",
  boostSpotlight: "synced",
  boostSpotlightTime: "synced",
  encounterSpotlight: "synced",
  encounterSpotlightTime: "synced",
  perilHidesHands: "synced",
  playAreaOrder: "synced",
  handOrder: "synced",
  inspectCard: "synced",
  longPressCard: "synced",
  hoverHeroCard: "synced",
  hoverVillainCard: "synced",
  achievementPopupTime: "synced",
  achievementPopupPlace: "synced",
  achievementPopupSize: "synced",
  // Decks, setup and house rules.
  deckSignatureCards: "synced",
  deckCopyLimits: "synced",
  deckListOnOpen: "synced",
  randomHeroFrom: "synced",
  showPreconDecks: "synced",
  allowExtraModularSets: "synced",
  randomExtraModularSet: "synced",
  thematicRandomModular: "synced",
  nemesisModularSets: "synced",
  houseRulesDefault: "synced",
  customPlacement: "synced",
  customUnlocked: "synced",
  // Playing online.
  onlineName: "synced",
  liveWatch: "synced",
  serverBranding: "synced",
  // A room server can be an address on one home network.
  roomServer: "device",
  liveBothServers: "device",
  // This device's sound.
  sound: "device",
  musicShuffle: "device",
  musicVolume: "device",
  effectsVolume: "device",
  // This screen: a size picked for a phone is wrong on a TV.
  cardSize: "device",
  cardHoverScale: "device",
  largeSchemes: "device",
  schemeStack: "device",
  textResolution: "device",
  renderScale: "device",
  couchMode: "device",
  frameRate: "device",
  displayMode: "device",
  resolution: "device",
  powerSavingAdjust: "device",
  // This device's controller, keyboard and desktop.
  padGlyphFamily: "device",
  nintendoLayout: "device",
  keyboardHand: "device",
  inputGlyphs: "device",
  glyphSource: "device",
  glyphSize: "device",
  discordPresence: "device",
};

/** Whether the player's choice of `field` goes to their other devices. */
export const isSyncedSetting = (field: string): boolean =>
  Object.hasOwn(SETTING_SYNC, field) && SETTING_SYNC[field as keyof Settings] === "synced";

const SETTINGS_KEY = "mc-settings";
export const SETTING_ENTRY_PREFIX = "mc-setting:";

/** The field an entry is for, or null for any other key. */
const fieldOf = (key: string): string | null =>
  key.startsWith(SETTING_ENTRY_PREFIX) ? key.slice(SETTING_ENTRY_PREFIX.length) : null;

/** Whether `key` is a setting this build keeps on the device (a build with another verdict may have sent it). */
export function isDeviceSettingEntry(key: string): boolean {
  const field = fieldOf(key);
  return field !== null && Object.hasOwn(SETTING_SYNC, field) && !isSyncedSetting(field);
}

type SettingsRecord = Record<string, unknown>;

function parseRecord(raw: string | null): SettingsRecord {
  if (raw === null) return {};
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as SettingsRecord) : {};
  } catch {
    return {};
  }
}

/**
 * `storage` with each synced setting shown as an entry of its own. A setting this build doesn't know (a newer build
 * sent it) stays a plain row under its entry's name until an update knows it.
 */
export function settingsAsEntries(storage: KeyValueStorage): KeyValueStorage {
  const read = (): SettingsRecord => parseRecord(storage.getItem(SETTINGS_KEY));
  const write = (record: SettingsRecord): void => storage.setItem(SETTINGS_KEY, JSON.stringify(record));
  /** Rows an older build kept as they came: the cloud's values, so they stand over this device's. */
  const adopt = (): void => {
    const rows: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      const field = key === null ? null : fieldOf(key);
      if (key !== null && field !== null && isSyncedSetting(field)) rows.push(key);
    }
    if (rows.length === 0) return;
    const record = read();
    for (const key of rows) {
      try {
        record[fieldOf(key)!] = JSON.parse(storage.getItem(key)!);
      } catch {
        // Damaged: dropped below, and this device's own value stands.
      }
    }
    write(record);
    for (const key of rows) storage.removeItem(key);
  };
  const keys = (): string[] => {
    adopt();
    const out: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key !== null) out.push(key);
    }
    for (const field of Object.keys(read())) if (isSyncedSetting(field)) out.push(SETTING_ENTRY_PREFIX + field);
    return out;
  };
  const syncedField = (key: string): string | null => {
    const field = fieldOf(key);
    return field !== null && isSyncedSetting(field) ? field : null;
  };
  // Listed once per `length`: a caller reads it, then each key by index.
  let listed: string[] = [];
  return {
    get length() {
      listed = keys();
      return listed.length;
    },
    key: (index) => listed[index] ?? null,
    getItem(key) {
      const field = syncedField(key);
      if (field === null) return storage.getItem(key);
      const record = read();
      return Object.hasOwn(record, field) ? JSON.stringify(record[field]) : null;
    },
    setItem(key, value) {
      const field = syncedField(key);
      if (field === null) return storage.setItem(key, value);
      const record = read();
      try {
        record[field] = JSON.parse(value);
      } catch {
        return; // Not a value any build writes.
      }
      write({ version: 1, ...record });
    },
    removeItem(key) {
      const field = syncedField(key);
      if (field === null) return storage.removeItem(key);
      const { [field]: _gone, ...rest } = read();
      if (_gone !== undefined) write(rest);
    },
  };
}
