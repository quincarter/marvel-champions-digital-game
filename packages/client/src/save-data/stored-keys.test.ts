/**
 * Everything the client stores has a verdict on whether it follows the player to their other devices (issue #1159). A
 * new `mc-*` entry or database named by a `*KEY*`, `*PREFIX*` or `*DB*` constant, or by a literal in the call that stores
 * it, fails here until it is listed. Name a new one that way.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { SAVED_DATABASES } from "./databases.js";
import { isSyncExcludedKey } from "./device-keys.js";

/** `localStorage` entries by name; one ending in ":" or "-" starts many. "fields": see `synced-settings.ts`. */
const ENTRIES: Readonly<Record<string, "synced" | "device" | "fields">> = {
  "mc-settings": "fields",
  "mc-setting:": "synced",
  // Progress, and what the player has been shown of it.
  "mc-unlocks": "synced",
  "mc-unlocked-everything": "synced",
  "mc-deck-feats": "synced",
  "mc-mod-installs": "synced",
  "mc-installed-mod:": "synced",
  "mc-retained-progress:": "synced",
  "mc-achievements-seen": "synced",
  "mc-rank-seen": "synced",
  "mc-unlock-splash-seen": "synced",
  // Which deck's record games with no deck count in (#1827).
  "mc-deck-assignments": "synced",
  "mc-dossier-seen": "synced",
  "mc-story-pages-seen": "synced",
  "mc-watch-history": "synced",
  "mc-seated-games": "synced",
  // Choices about play.
  "mc-guide": "synced",
  "mc-pack-settings": "synced",
  "mc-my-packs-only": "synced",
  "mc-deck-freeze-optin:": "synced",
  "mc-quick-match": "synced",
  "mc-modular-combos": "synced",
  "mc-recent-rooms": "synced",
  "mc-room-host-settings": "synced",
  "mc-live-hidden-host:": "synced",
  "mc-live-hidden-room:": "synced",
  "mc-villain-phase-open:": "synced",
  // Where the player's online seat is, so another device can take it (#886).
  "mc-online-seat": "synced",
  // Which hero the player had in each online campaign (#1481).
  "mc-campaign-seats": "synced",
  // How lists were left, and notices closed.
  "mc-deck-builder-view": "synced",
  "mc-deck-list-last": "synced",
  "mc-room-deck-view": "synced",
  "mc-saga-view": "synced",
  "mc-trophy-room-view": "synced",
  "mc-shelf-folds-": "synced",
  "mc-replay-bar-top": "synced",
  "mc-mod-notice-seen": "synced",
  "mc-old-save-notice-dismissed": "synced",
  "mc-release-language": "synced",
  // This machine or install.
  "mc-break-time-start": "device",
  "mc-canvas-fallback-seen": "device",
  "mc-banter-memory": "device",
  "mc-device-room-secret": "device",
  "mc-media-setup": "device",
  "mc-installed-mods-noted": "device",
  "mc-pack-catalog": "device",
  "mc-pack-previews": "device",
  "mc-seats-recommended-collapsed": "device",
  "mc-update-dismissed": "device",
  "mc-worker-crash:": "device",
};

/** Databases. "device": never synced, and in no save file. */
const DATABASES: Readonly<Record<string, "synced" | "device">> = {
  "mc-saves": "synced",
  "mc-decks": "synced",
  "mc-campaigns": "synced",
  "mc-packs": "device",
  "mc-room-seats": "device",
  "mc-live-rooms": "device",
  "mc-room-access": "device",
  "mc-epic-pod": "device",
  "mc-own-picture": "device",
};

/** `mc-*` names given to constants like stored ones, that no other device could ever see. */
const NOT_STORED: ReadonlySet<string> = new Set([
  // `sessionStorage`: gone with the tab.
  "mc-app-code-taken",
  "mc-app-launch-links",
  "mc-room-address-server",
  "mc-chat-popout",
  "mc-account-return",
  // Phaser data keys on a card's hover zone.
  "mc-hover-cards",
  "mc-hover-hits",
  "mc-hover-card-ids",
  // Names inside key derivations, a test folder, and the prefix itself.
  "mc-account/v1/record-key-hmac",
  "mc-sync/v1/record-key-hmac",
  "mc-save-transfer/v1/aes-gcm",
  "mc-e2e-run-",
  "mc-",
]);

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : sources(path);
    return entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") ? [path] : [];
  });
}

const CONSTANT = /\bconst \w*(?:KEY|PREFIX|DB|DB_NAME)\w*(?:: string)? =\s*["'`](mc-[^"'`$]*)["'`]/g;
const DIRECT = /\b(?:getItem|setItem|removeItem|indexedDB\.open)\(\s*["'`](mc-[^"'`$]*)/g;

describe("what the client stores", () => {
  const found = new Map<string, string>();
  for (const path of sources(join(import.meta.dirname, ".."))) {
    const text = readFileSync(path, "utf8");
    for (const pattern of [CONSTANT, DIRECT]) for (const [, name] of text.matchAll(pattern)) found.set(name!, path);
  }

  test("every entry and database has a verdict", () => {
    const without = [...found].filter(
      ([name]) => !Object.hasOwn(ENTRIES, name) && !Object.hasOwn(DATABASES, name) && !NOT_STORED.has(name),
    );
    expect(without).toEqual([]);
  });

  test("nothing listed is gone from the source", () => {
    const listed = [...Object.keys(ENTRIES), ...Object.keys(DATABASES), ...NOT_STORED];
    expect(listed.filter((name) => !found.has(name))).toEqual([]);
  });

  test.each(Object.entries(ENTRIES))("sync treats %s as %s", (name, verdict) => {
    expect(isSyncExcludedKey(/[:-]$/.test(name) ? `${name}x` : name)).toBe(verdict !== "synced");
  });

  test("the synced databases are the ones a save carries", () => {
    const synced = Object.keys(DATABASES).filter((name) => DATABASES[name] === "synced");
    expect(SAVED_DATABASES.map((spec) => spec.name).sort()).toEqual(synced.sort());
  });
});
