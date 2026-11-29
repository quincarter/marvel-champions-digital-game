import { beforeEach, describe, expect, it, vi } from "vitest";

type Change = (change: { volume: number | null; muted: boolean | null }) => void;

const state = vi.hoisted(() => ({
  settings: { musicVolume: 40 } as { musicVolume: number },
  synced: [] as number[],
  mixer: false,
  mixerKnown: null as number | null,
  mixerWrites: [] as number[],
  mixerListeners: new Set<(change: { volume: number | null; muted: boolean | null }) => void>(),
}));

vi.mock("../session.js", () => ({
  appSession: () => ({
    get settings() {
      return state.settings;
    },
    set settings(next: { musicVolume: number }) {
      state.settings = next;
    },
    music: { syncSettings: (next: { musicVolume: number }) => state.synced.push(next.musicVolume) },
  }),
}));

vi.mock("../platform/app-volume.js", () => ({
  followsWindowsMixer: () => state.mixer,
  knownMixerVolume: () => state.mixerKnown,
  readMixerVolume: () => Promise.resolve(state.mixerKnown),
  writeMixerVolume: (volume: number) => state.mixerWrites.push(volume),
  onMixerChange: (listener: Change) => {
    state.mixerListeners.add(listener);
    return () => state.mixerListeners.delete(listener);
  },
}));

import { MusicVolumeStore } from "./music-volume.js";

beforeEach(() => {
  state.settings = { musicVolume: 40 };
  state.synced = [];
  state.mixer = false;
  state.mixerKnown = null;
  state.mixerWrites = [];
  state.mixerListeners.clear();
});

describe("MusicVolumeStore", () => {
  it("shows the saved volume to every surface and tells them all when one moves it", () => {
    const store = new MusicVolumeStore();
    const music = vi.fn();
    const extras = vi.fn();
    const offMusic = store.subscribe(music);
    const offExtras = store.subscribe(extras);
    expect(store.value).toBe(40);
    store.change(70);
    expect(store.value).toBe(70);
    expect(music).toHaveBeenCalledTimes(1);
    expect(extras).toHaveBeenCalledTimes(1);
    offMusic();
    offExtras();
  });

  it("hears a drag now but saves it only on commit", () => {
    const store = new MusicVolumeStore();
    const off = store.subscribe(() => undefined);
    store.begin();
    store.change(55);
    store.change(60);
    expect(state.synced).toEqual([55, 60]);
    expect(state.settings.musicVolume).toBe(40);
    expect(store.dragging).toBe(true);
    store.commit();
    expect(state.settings.musicVolume).toBe(60);
    expect(store.dragging).toBe(false);
    off();
  });

  it("cancel drops the drag: what was heard goes back to what was saved", () => {
    const store = new MusicVolumeStore();
    const listener = vi.fn();
    const off = store.subscribe(listener);
    store.change(90);
    store.cancel();
    expect(store.value).toBe(40);
    expect(state.synced.at(-1)).toBe(40);
    expect(state.settings.musicVolume).toBe(40);
    off();
  });

  it("cancels a drag in progress when the last surface goes away (teardown mid-drag)", () => {
    const store = new MusicVolumeStore();
    const a = store.subscribe(() => undefined);
    const b = store.subscribe(() => undefined);
    store.change(85);
    a();
    expect(store.dragging).toBe(true);
    b();
    expect(store.dragging).toBe(false);
    expect(state.synced.at(-1)).toBe(40);
    expect(state.settings.musicVolume).toBe(40);
  });

  it("an unsubscribe is idempotent and stops notifying", () => {
    const store = new MusicVolumeStore();
    const listener = vi.fn();
    const off = store.subscribe(listener);
    off();
    off();
    store.commit(10);
    expect(listener).not.toHaveBeenCalled();
  });

  it("steps by the slider's marks and slides along a track share", () => {
    const store = new MusicVolumeStore();
    const off = store.subscribe(() => undefined);
    store.slide(0.5, false);
    expect(store.value).toBe(50);
    store.slide(0.25, true);
    expect(state.settings.musicVolume).toBe(25);
    store.step(1);
    expect(store.value).toBeGreaterThan(25);
    off();
  });

  it("in the Windows app follows the mixer while subscribed, but not mid-drag or just after its own change", async () => {
    state.mixer = true;
    state.mixerKnown = 30;
    const store = new MusicVolumeStore();
    const listener = vi.fn();
    const off = store.subscribe(listener);
    expect(store.value).toBe(30);
    expect(state.mixerListeners.size).toBe(1);
    [...state.mixerListeners][0]!({ volume: 20, muted: false });
    expect(store.value).toBe(20);
    store.change(65);
    expect(state.mixerWrites).toEqual([65]);
    [...state.mixerListeners][0]!({ volume: 10, muted: false });
    expect(store.value).toBe(65);
    off();
    expect(state.mixerListeners.size).toBe(0);
  });
});
