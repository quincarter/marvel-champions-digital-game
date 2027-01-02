/**
 * Which `mc-settings` fields follow the player to their other devices (issue #1159), and how sync carries them.
 *
 * `layoutOptions` is one field, so one entry for every table layout: of two devices that changed different layouts'
 * options, the later write wins.
 *
 * Every field has a verdict in `SETTING_SYNC`, and a new one does not compile without its own: "synced" for what the
 * player prefers, "device" for what suits one screen, GPU, controller, pair of speakers or network.
 *
 * Each synced field the player set also has an entry of its own, `mc-setting:<field>` (its value as JSON), which syncs as
 * any `mc-*` entry does, so two devices that changed different settings keep both changes. `SettingsStore` writes both
 * and, where they differ, goes by the entry: `mc-settings` stays whole for this device, its save file and older builds.
 *
 * The entries are real `localStorage` rows because older builds sync those too: one sharing this profile (a tab opened
 * before the update, a downgraded app) would take an entry with no row for the player's delete, and drop the setting
 * everywhere. Where only such a build changed a setting that already has an entry, the entry stands. No build deletes one on purpose; an entry that goes missing is written again from `mc-settings`.
 */
import type { Settings } from "../settings.js";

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
  tableLayout: "synced",
  minionLayout: "synced",
  stackFront: "synced",
  formPicker: "synced",
  villainLabels: "synced",
  layoutOptions: "synced",
  schemeFanBackground: "synced",
  firstPlayerTokenMotion: "synced",
  // How the table behaves.
  confirmBeforeEndTurn: "synced",
  undoPastTurn: "synced",
  allowManualAdjust: "synced",
  notOfferedNotices: "synced",
  handCardNotes: "synced",
  lossCallouts: "synced",
  battleBanter: "synced",
  missionCard: "synced",
  deckCountsHero: "synced",
  deckCountsEncounter: "synced",
  deckBoostAverage: "synced",
  sameNameHeroAllyConflict: "synced",
  damageCostBeforeEncounterCard: "synced",
  villainAutoAdvance: "synced",
  villainBeatSpeed: "synced",
  villainDockTable: "synced",
  villainRecapView: "synced",
  holdEncounterCards: "synced",
  flipEncounterCards: "synced",
  flipEncounterSpeed: "synced",
  boostSpotlight: "synced",
  boostSpotlightTime: "synced",
  encounterSpotlight: "synced",
  encounterSpotlightTime: "synced",
  perilHidesHands: "synced",
  playAreaOrder: "synced",
  playAreaHint: "synced",
  cardLabels: "synced",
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
  // On from the start on some devices and off on others.
  dragToTarget: "device",
  dragFromHand: "device",
  tableDensity: "device",
  cardHoverScale: "device",
  largeSchemes: "device",
  schemeStack: "device",
  textResolution: "device",
  renderScale: "device",
  couchMode: "device",
  frameRate: "device",
  hardwareAcceleration: "device",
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

const SYNCED_FIELDS = Object.keys(SETTING_SYNC).filter(isSyncedSetting);

type EntryStorage = Pick<Storage, "getItem" | "setItem">;

/** `record` (what `mc-settings` holds) with the synced settings' own entries laid over it. A damaged entry is passed over. */
export function withSettingEntries(
  record: Readonly<Record<string, unknown>>,
  storage: Pick<Storage, "getItem">,
): Record<string, unknown> {
  const out = { ...record };
  for (const field of SYNCED_FIELDS) {
    const raw = storage.getItem(SETTING_ENTRY_PREFIX + field);
    if (raw === null) continue;
    try {
      out[field] = JSON.parse(raw);
    } catch {
      // What `mc-settings` says stands.
    }
  }
  return out;
}

/**
 * Takes the settings of `keys` out of `mc-settings` too, for entries a sync brought in and that are being undone:
 * `SettingsStore` would write them again from there.
 */
export function dropSettingsOf(keys: readonly string[], storage: EntryStorage): void {
  const fields = new Set(keys.map(fieldOf).filter((field) => field !== null));
  if (fields.size === 0) return;
  const raw = storage.getItem(SETTINGS_KEY);
  if (raw === null) return;
  let record: unknown;
  try {
    record = JSON.parse(raw);
  } catch {
    return; // Damaged: nothing can be written from it.
  }
  if (typeof record !== "object" || record === null) return;
  const kept = Object.entries(record).filter(([field]) => !fields.has(field));
  storage.setItem(SETTINGS_KEY, JSON.stringify(Object.fromEntries(kept)));
}

/** Writes the entries of the synced settings `record` holds, those that differ only. */
export function writeSettingEntries(record: Readonly<Record<string, unknown>>, storage: EntryStorage): void {
  for (const field of SYNCED_FIELDS) {
    if (record[field] === undefined) continue;
    const value = JSON.stringify(record[field]);
    if (storage.getItem(SETTING_ENTRY_PREFIX + field) !== value) storage.setItem(SETTING_ENTRY_PREFIX + field, value);
  }
}
