import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test, vi } from "vitest";
import { buildPack } from "../packs/test-zip.js";
import { IdbPackStore } from "../packs/pack-store.js";
import { resolvePackSettingValues, savedPackSettings } from "../packs/pack-settings-store.js";
import type { PlayPlatform } from "../platform/play-platform.js";
import { WorkerCrashGuard } from "../platform/worker-crash-guard.js";
import { SettingsStore } from "../settings-store.js";
import { exportSaveData, importSaveData, type KeyValueStorage } from "./save-data.js";
import { parseSaveFile, SAVE_FILE_VERSION, type SaveFile } from "./save-file.js";

/**
 * Issue #1424 §2: a save exported on one platform restores on another. The app settings, each mod's settings and the
 * house rules on by default travel; what only one platform reads keeps the importing device's own value; the installed
 * mods are listed, and the ones the importing device lacks are reported, never installed or removed.
 */

class MapStorage implements KeyValueStorage {
  readonly map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

interface Device {
  readonly indexedDB: IDBFactory;
  readonly localStorage: MapStorage;
  readonly platform: PlayPlatform | null;
}

const device = (platform: PlayPlatform | null): Device => ({
  indexedDB: new IDBFactory(),
  localStorage: new MapStorage(),
  platform,
});

async function install(on: Device, id: string, name: string, fromStore = true): Promise<void> {
  const { manifest, contents } = buildPack({ id, manifestOverride: { name, kind: "house-rule" } });
  const store = new IdbPackStore({ factory: on.indexedDB });
  await store.install(
    manifest,
    new Map(Object.entries(contents)),
    fromStore ? { zipSha256: "ab".repeat(32) } : undefined,
  );
  await store.close();
}

/** A Windows player's device: settings with window rows, a mod's settings, a house rule on by default, two mods. */
async function windowsPlayer(): Promise<Device> {
  const pc = device("windows");
  pc.localStorage.setItem(
    "mc-settings",
    JSON.stringify({
      version: 1,
      cardSize: "large",
      musicVolume: 40,
      houseRulesDefault: ["fan-rule"],
      displayMode: "fullscreen",
      resolution: "1920x1080",
      discordPresence: false,
    }),
  );
  pc.localStorage.setItem("mc-pack-settings", JSON.stringify({ "fan-rule": { harder: true, mode: "brutal" } }));
  pc.localStorage.setItem("mc-unlocks", '{"version":2}');
  pc.localStorage.setItem("mc-canvas-fallback-seen", "1");
  pc.localStorage.setItem("mc-update-dismissed", "v2");
  await install(pc, "fan-rule", "Fan Rule");
  await install(pc, "fan-sideload", "Sideloaded", false);
  return pc;
}

/** Through JSON and the parser, as a file or a transfer arrives. */
function carried(file: SaveFile): SaveFile {
  const parsed = parseSaveFile(JSON.stringify(file));
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.file;
}

const settingsOf = (on: Device): Record<string, unknown> =>
  JSON.parse(on.localStorage.getItem("mc-settings") ?? "{}") as Record<string, unknown>;

describe("a save moved between platforms", () => {
  test("the export names its platform and lists the installed mods, never their bytes", async () => {
    const file = await exportSaveData(await windowsPlayer());
    expect(file.version).toBe(SAVE_FILE_VERSION);
    expect(file.platform).toBe("windows");
    expect(file.packs).toEqual([
      { id: "fan-rule", version: "1.0.0", name: "Fan Rule", kind: "house-rule", fromStore: true },
      { id: "fan-sideload", version: "1.0.0", name: "Sideloaded", kind: "house-rule", fromStore: false },
    ]);
    expect(JSON.stringify(file)).not.toContain("pictures/hero.webp");
    expect(carried(file).packs).toEqual(file.packs);
  });

  test("Windows to Android: settings, mod settings and house rules travel; the desktop rows and device keys do not", async () => {
    const file = carried(await exportSaveData(await windowsPlayer()));
    const phone = device("android");
    phone.localStorage.setItem("mc-settings", JSON.stringify({ version: 1, powerSavingAdjust: false }));
    phone.localStorage.setItem("mc-canvas-fallback-seen", "phone's own");

    await importSaveData(file, phone);

    expect(settingsOf(phone)).toEqual({
      version: 1,
      cardSize: "large",
      musicVolume: 40,
      houseRulesDefault: ["fan-rule"],
      // Android's own choice, which the Windows file has no say in.
      powerSavingAdjust: false,
    });
    const settings = new SettingsStore(phone.localStorage).current;
    expect(settings.houseRulesDefault).toEqual(["fan-rule"]);
    expect(settings.cardSize).toBe("large");
    expect(phone.localStorage.getItem("mc-pack-settings")).toBe(
      JSON.stringify({ "fan-rule": { harder: true, mode: "brutal" } }),
    );
    expect(
      resolvePackSettingValues(
        [
          { id: "harder", kind: "toggle", label: "Harder", default: false },
          {
            id: "mode",
            kind: "choice",
            label: "Mode",
            default: "normal",
            options: [
              { value: "normal", label: "Normal" },
              { value: "brutal", label: "Brutal" },
            ],
          },
        ] as never,
        savedPackSettings("fan-rule", phone.localStorage),
      ),
    ).toEqual({ harder: true, mode: "brutal" });
    expect(phone.localStorage.getItem("mc-unlocks")).toBe('{"version":2}');
    expect(phone.localStorage.getItem("mc-canvas-fallback-seen")).toBe("phone's own");
    // The update banner closed on the PC is still to be shown on a phone with the older release.
    expect(phone.localStorage.getItem("mc-update-dismissed")).toBeNull();
    // Nothing was installed or removed.
    expect(await new IdbPackStore({ factory: phone.indexedDB }).list()).toEqual([]);
  });

  test("Android to Windows: the PC keeps its window rows and its mods", async () => {
    const phone = device("android");
    phone.localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, cardSize: "small", powerSavingAdjust: false }),
    );
    await install(phone, "fan-rule", "Fan Rule");
    const file = carried(await exportSaveData(phone));

    const pc = await windowsPlayer();
    await importSaveData(file, pc);
    expect(settingsOf(pc)).toEqual({
      version: 1,
      cardSize: "small",
      displayMode: "fullscreen",
      resolution: "1920x1080",
      discordPresence: false,
    });
    // The PC's own mods are untouched.
    expect((await new IdbPackStore({ factory: pc.indexedDB }).list()).map((pack) => pack.id)).toEqual([
      "fan-rule",
      "fan-sideload",
    ]);
  });

  test("on the same platform everything is restored as exported", async () => {
    const pc = await windowsPlayer();
    const file = carried(await exportSaveData(pc));
    const other = device("windows");
    other.localStorage.setItem("mc-settings", JSON.stringify({ version: 1, displayMode: "windowed" }));
    other.localStorage.setItem("mc-canvas-fallback-seen", "0");
    await importSaveData(file, other);
    expect(Object.fromEntries(other.localStorage.map)).toEqual(Object.fromEntries(pc.localStorage.map));
  });

  test("what crashed on a PC stays that PC's: in no file, and never taken from one, the same platform's included", async () => {
    const guardOn = (on: Device) =>
      new WorkerCrashGuard("text-paint", {
        storage: on.localStorage,
        where: "this version",
        setTimer: () => 0,
        onLeave: () => undefined,
      });
    const working = device("windows");
    const clean = await exportSaveData(working);
    guardOn(working).starting();
    const marks = Object.fromEntries(working.localStorage.map);
    expect(Object.keys(marks)).toHaveLength(1);
    expect((await exportSaveData(working)).localStorage).toEqual({});

    // A file from before they were left out, written while the worker was busy.
    const other = device("windows");
    await importSaveData(carried({ ...clean, localStorage: marks }), other);
    expect(guardOn(other).skip()).toBe(false);

    // A PC the worker does crash on goes on without it, whatever the file has or lacks.
    const crashing = device("windows");
    guardOn(crashing).starting();
    expect(guardOn(crashing).skip()).toBe(true);
    for (const localStorage of [{}, marks]) {
      await importSaveData(carried({ ...clean, localStorage }), crashing);
      expect(guardOn(crashing).skip()).toBe(true);
    }
  });

  test("a file from before the platform and mod list imports as it did", async () => {
    const pc = await windowsPlayer();
    const { platform: _platform, packs: _packs, ...old } = await exportSaveData(pc);
    const file = carried(old as SaveFile);
    expect(file.platform).toBeUndefined();
    expect(file.packs).toBeUndefined();
    const web = device("web");
    await importSaveData(file, web);
    // Unknown origin: what the file holds is taken where the web can use it, so the desktop rows stay out.
    expect(settingsOf(web)).toEqual({
      version: 1,
      cardSize: "large",
      musicVolume: 40,
      houseRulesDefault: ["fan-rule"],
    });
    // A file that does not say where it was written never sets a device-local entry.
    expect(web.localStorage.getItem("mc-canvas-fallback-seen")).toBeNull();
  });

  test("a file with no settings record keeps this device's platform and hardware rows", async () => {
    const phone = device("android");
    phone.localStorage.setItem("mc-unlocks", '{"version":3}');
    const file = carried(await exportSaveData(phone));
    expect(file.localStorage["mc-settings"]).toBeUndefined();

    const pc = await windowsPlayer();
    pc.localStorage.setItem(
      "mc-settings",
      JSON.stringify({
        version: 1,
        cardSize: "large",
        displayMode: "fullscreen",
        renderScale: "2x",
        couchMode: "150%",
      }),
    );
    await importSaveData(file, pc);
    // The player's own choices go with the file (it had none); the PC's window and hardware rows stay.
    expect(settingsOf(pc)).toEqual({ version: 1, displayMode: "fullscreen", renderScale: "2x", couchMode: "150%" });
    expect(new SettingsStore(pc.localStorage).current.displayMode).toBe("fullscreen");
  });

  test("render resolution, frame rate and couch mode stay per device across platforms, and travel on one", async () => {
    const pc = await windowsPlayer();
    pc.localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, cardSize: "large", renderScale: "native", frameRate: "screen", couchMode: "200%" }),
    );
    const file = carried(await exportSaveData(pc));

    const phone = device("android");
    phone.localStorage.setItem("mc-settings", JSON.stringify({ version: 1, renderScale: "1x", frameRate: "30" }));
    await importSaveData(file, phone);
    expect(settingsOf(phone)).toEqual({ version: 1, cardSize: "large", renderScale: "1x", frameRate: "30" });

    const otherPc = device("windows");
    otherPc.localStorage.setItem("mc-settings", JSON.stringify({ version: 1, renderScale: "1x" }));
    await importSaveData(file, otherPc);
    expect(settingsOf(otherPc)).toEqual({
      version: 1,
      cardSize: "large",
      renderScale: "native",
      frameRate: "screen",
      couchMode: "200%",
    });
  });
});

test("an export whose mod list cannot be read leaves it out, rather than say there are none (PR #1447 review)", async () => {
  const pc = device("windows");
  expect(await exportSaveData(pc)).toMatchObject({ packs: [] });
  const unreadable = new Proxy(pc.indexedDB, {
    get: (factory, key) =>
      key === "open"
        ? (name: string, version?: number) => {
            if (name === "mc-packs") throw new Error("unreadable");
            return factory.open(name, version);
          }
        : (Reflect.get(factory, key) as () => unknown).bind(factory),
  });
  expect(await exportSaveData({ ...pc, indexedDB: unreadable })).not.toHaveProperty("packs");
});

test("a restore cut off by a full storage keeps this device's settings for the next try (PR #1447 review)", async () => {
  const file = await exportSaveData(await windowsPlayer());
  const phone = device("android");
  const own = JSON.stringify({ version: 1, cardSize: "small", displayMode: "windowed", resolution: "1280x720" });
  phone.localStorage.setItem("mc-settings", own);
  const set = vi.spyOn(phone.localStorage, "setItem").mockImplementation(() => {
    throw new Error("QuotaExceededError");
  });
  await expect(importSaveData(file, phone)).rejects.toThrow("QuotaExceededError");
  expect(phone.localStorage.getItem("mc-settings")).toBe(own);
  set.mockRestore();
  await importSaveData(file, phone);
  expect(JSON.parse(phone.localStorage.getItem("mc-settings")!)).toMatchObject({
    cardSize: "large",
    displayMode: "windowed",
    resolution: "1280x720",
  });
});
