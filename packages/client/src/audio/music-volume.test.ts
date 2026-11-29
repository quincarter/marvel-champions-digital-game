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
    const a = store.subscribe(music);
    const b = store.subscribe(extras);
    expect(store.value).toBe(40);
    a.change(70);
    expect(store.value).toBe(70);
    expect(music).toHaveBeenCalledTimes(1);
    expect(extras).toHaveBeenCalledTimes(1);
    a.close();
    b.close();
  });

  it("hears a drag now but saves it only on commit", () => {
    const store = new MusicVolumeStore();
    const surface = store.subscribe(() => undefined);
    expect(surface.begin()).toBe(true);
    surface.change(55);
    surface.change(60);
    expect(state.synced).toEqual([55, 60]);
    expect(state.settings.musicVolume).toBe(40);
    expect(store.dragging).toBe(true);
    expect(surface.dragging).toBe(true);
    surface.commit();
    expect(state.settings.musicVolume).toBe(60);
    expect(store.dragging).toBe(false);
    surface.close();
  });

  it("cancel drops the drag: what was heard goes back to what was saved", () => {
    const store = new MusicVolumeStore();
    const surface = store.subscribe(vi.fn());
    surface.change(90);
    surface.cancel();
    expect(store.value).toBe(40);
    expect(state.synced.at(-1)).toBe(40);
    expect(state.settings.musicVolume).toBe(40);
    surface.close();
  });

  it("cancels the owner's drag when the owner unmounts while another surface stays", () => {
    const store = new MusicVolumeStore();
    const a = store.subscribe(() => undefined);
    const b = store.subscribe(() => undefined);
    a.change(85);
    expect(store.dragging).toBe(true);
    a.close();
    expect(store.dragging).toBe(false);
    expect(store.value).toBe(40);
    expect(state.synced.at(-1)).toBe(40);
    expect(state.settings.musicVolume).toBe(40);
    // The surface that stayed can move the volume again (the mixer and sliders are not stuck).
    expect(b.change(20)).toBe(true);
    expect(store.value).toBe(20);
    b.close();
  });

  it("refuses a competing drag, and another surface's commit or cancel cannot finish the owner's drag", () => {
    const store = new MusicVolumeStore();
    const a = store.subscribe(() => undefined);
    const b = store.subscribe(() => undefined);
    expect(a.begin()).toBe(true);
    a.change(75);
    expect(b.begin()).toBe(false);
    expect(b.change(10)).toBe(false);
    expect(b.commit(10)).toBe(false);
    expect(b.step(1)).toBe(false);
    b.cancel();
    expect(store.dragging).toBe(true);
    expect(store.value).toBe(75);
    expect(state.settings.musicVolume).toBe(40);
    expect(a.commit()).toBe(true);
    expect(state.settings.musicVolume).toBe(75);
    expect(b.begin()).toBe(true);
    a.close();
    b.close();
  });

  it("closing is idempotent, stops notifying and a closed handle does nothing", () => {
    const store = new MusicVolumeStore();
    const listener = vi.fn();
    const surface = store.subscribe(listener);
    surface.close();
    surface.close();
    expect(surface.commit(10)).toBe(false);
    expect(surface.change(10)).toBe(false);
    expect(listener).not.toHaveBeenCalled();
  });

  it("steps by the slider's marks and slides along a track share", () => {
    const store = new MusicVolumeStore();
    const surface = store.subscribe(() => undefined);
    surface.slide(0.5, false);
    expect(store.value).toBe(50);
    surface.slide(0.25, true);
    expect(state.settings.musicVolume).toBe(25);
    surface.step(1);
    expect(store.value).toBeGreaterThan(25);
    surface.close();
  });

  it("in the Windows app follows the mixer while subscribed, but not mid-drag or just after its own change", async () => {
    state.mixer = true;
    state.mixerKnown = 30;
    const store = new MusicVolumeStore();
    const surface = store.subscribe(vi.fn());
    expect(store.value).toBe(30);
    expect(state.mixerListeners.size).toBe(1);
    [...state.mixerListeners][0]!({ volume: 20, muted: false });
    expect(store.value).toBe(20);
    surface.change(65);
    expect(state.mixerWrites).toEqual([65]);
    [...state.mixerListeners][0]!({ volume: 10, muted: false });
    expect(store.value).toBe(65);
    surface.close();
    expect(state.mixerListeners.size).toBe(0);
  });
});
