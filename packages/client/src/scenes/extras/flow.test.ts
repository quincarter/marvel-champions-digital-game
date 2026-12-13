import { beforeEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../keys.js";
import { ExtrasState, ExtrasStore, type ExtrasMemory } from "../../shared/stores/extras.store.js";
import type { ExtrasTileView } from "../../view/extras-model.js";
import { ExtrasFlow } from "./flow.js";

const h = vi.hoisted(() => ({
  views: [] as unknown[],
  music: {
    paused: vi.fn(() => false),
    pause: vi.fn(),
    resume: vi.fn(),
    next: vi.fn(),
    playTitle: vi.fn(),
    playTrack: vi.fn(),
    syncSettings: vi.fn(),
    jukeboxKey: vi.fn((): string | null => null),
  },
  settings: { musicShuffle: false, houseRulesDefault: [] as string[] } as {
    musicShuffle: boolean;
    houseRulesDefault?: string[];
  },
  packs: [] as unknown[],
  setPackSetting: vi.fn((..._args: unknown[]) => true),
}));

vi.mock("../../packs/game-packs.js", () => ({ installedSetupHouseRules: () => [{ id: "lost", name: "Lost" }] }));
vi.mock("../../packs/pack-registry.js", () => ({ loadedPacks: () => h.packs }));
vi.mock("../../packs/pack-settings-store.js", () => ({
  setPackSetting: (...args: unknown[]) => h.setPackSetting(...args),
}));

// The page model reads the saves and the music and draws through the UI kit; nothing here draws. It hands back the views.
vi.mock("./page-model.js", () => ({
  extrasPageModelOf: vi.fn((input: { onViews: (views: unknown[]) => void }) => {
    input.onViews(h.views);
    return {};
  }),
}));
vi.mock("../../progression/progression.js", () => ({ extras: () => ({}) }));
// The frame reads the Phaser chrome module, and the tabs the whole card pool: both stand in here.
vi.mock("../../ui/campaign-chrome.js", () => ({
  campaignFrameOf: (size: { width: number; height: number }) => ({ ...size, phone: false }),
}));
vi.mock("../../progression/extras.js", () => ({
  EXTRAS_TABS: ["stories", "side", "books", "heroes", "villains", "art", "promos", "music"].map((id) => ({ id })),
}));
vi.mock("../../platform/desktop-window.js", () => ({ hasDesktopWindow: () => false }));
vi.mock("../../art/promo-art.js", () => ({
  PROMO_SETS: [{ id: "spider-man", cardId: "01001a", faces: [{ scan: "01001a" }] }],
  promoFaceArt: (set: { id: string }) => ({ url: `promo/${set.id}.webp` }),
}));
vi.mock("../../session.js", () => ({
  appSession: () => ({
    music: h.music,
    get settings() {
      return h.settings;
    },
    set settings(next: typeof h.settings) {
      h.settings = next;
    },
  }),
}));

const tile = (id: string, content: object, open = true): ExtrasTileView =>
  ({ id, open, entry: { content } }) as unknown as ExtrasTileView;

function setup(tab?: "stories" | "heroes" | "music" | "mods", running: string[] = []) {
  const memory: ExtrasMemory = { tab: "stories", scrolls: new Map() };
  const st = new ExtrasState(tab, memory);
  const store = new ExtrasStore(st);
  const changed = vi.spyOn(store, "changed");
  const leave = vi.fn();
  const launch = vi.fn();
  const focusKey = vi.fn();
  let draw: (drawn: boolean) => void = () => undefined;
  const afterDraw = vi.fn(() => new Promise<boolean>((resolve) => (draw = resolve)));
  const volume = { slide: vi.fn(), step: vi.fn() };
  const flow = new ExtrasFlow({
    host: { leave, launch, isActive: (key: string) => running.includes(key) } as never,
    store,
    focus: { focusKey },
    afterDraw,
    volume: () => volume as never,
    volumeNow: () => 60,
  });
  const glyphs = { glyph: () => undefined } as never;
  return { flow, st, memory, changed, leave, launch, focusKey, volume, glyphs, drawn: (value = true) => draw(value) };
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 3; i++) await Promise.resolve();
};

beforeEach(() => {
  h.views = [];
  h.packs = [];
  h.settings = { musicShuffle: false };
  vi.clearAllMocks();
});

describe("ExtrasFlow", () => {
  it("Back leaves for the Title once; nothing after it is answered", () => {
    const s = setup();
    s.flow.heard({ type: "back" });
    s.flow.back();
    s.flow.heard({ type: "door", id: "credits" });
    s.flow.heard({ type: "tab", id: "heroes" });
    expect(s.leave).toHaveBeenCalledTimes(1);
    expect(s.leave).toHaveBeenCalledWith(SCENES.title, undefined);
    expect(s.st.tab).toBe("stories");
  });

  it("the doors open the Trophy Room and the credits", () => {
    const trophies = setup();
    trophies.flow.heard({ type: "door", id: "trophies" });
    expect(trophies.leave).toHaveBeenCalledWith(SCENES.trophyRoom, undefined);
    const credits = setup();
    credits.flow.heard({ type: "door", id: "credits" });
    expect(credits.leave).toHaveBeenCalledWith(SCENES.credits, undefined);
  });

  it("opens on the tab it was given, else the one open last time, and a tab press is remembered", () => {
    const s = setup("heroes");
    expect(s.st.tab).toBe("heroes");
    expect(s.memory.tab).toBe("heroes");
    s.flow.heard({ type: "tab", id: "heroes" });
    expect(s.changed).not.toHaveBeenCalled();
    s.flow.heard({ type: "tab", id: "music" });
    expect(s.st.tab).toBe("music");
    expect(s.memory.tab).toBe("music");
    expect(s.changed).toHaveBeenCalledTimes(1);
    expect(new ExtrasState(undefined, s.memory).tab).toBe("music");
  });

  it("RB steps to the next tab and puts the focus on it once that draw has settled; LB stops at the first tab", async () => {
    const s = setup("stories");
    s.flow.stepTab(-1);
    expect(s.st.tab).toBe("stories");
    s.flow.stepTab(1);
    expect(s.st.tab).not.toBe("stories");
    expect(s.focusKey).not.toHaveBeenCalled();
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenCalledWith(`tab:${s.st.tab}`);
  });

  it("RB reaches the Mod settings tab last and stops there; LB steps back off it (the tab strip's own ends)", () => {
    const s = setup("music");
    s.flow.stepTab(1);
    expect(s.st.tab).toBe("mods");
    s.flow.stepTab(1);
    expect(s.st.tab).toBe("mods");
    expect(s.changed).toHaveBeenCalledTimes(1);
    s.flow.stepTab(-1);
    expect(s.st.tab).toBe("music");
  });

  describe("mod-setting (#1135)", () => {
    const toggle = { id: "hard", kind: "toggle", default: false };
    const choice = { id: "mode", kind: "choice", default: "a", options: [{ value: "a" }, { value: "b" }] };
    const hear = (s: ReturnType<typeof setup>, pack: string, setting: string, value: boolean | string) =>
      s.flow.heard({ type: "mod-setting", pack, setting, value } as never);

    it("saves a declared setting's allowed value through the settings store and redraws", () => {
      h.packs = [{ id: "p", settings: [toggle, choice] }];
      const s = setup("mods");
      hear(s, "p", "hard", true);
      expect(h.setPackSetting).toHaveBeenCalledWith("p", toggle, true);
      expect(s.changed).toHaveBeenCalledTimes(1);
    });

    it("saves nothing and does not redraw for an unknown pack, an unknown setting or a value the store refuses", () => {
      h.packs = [{ id: "p", settings: [toggle, choice] }];
      const s = setup("mods");
      hear(s, "ghost", "hard", true);
      hear(s, "p", "ghost", true);
      expect(h.setPackSetting).not.toHaveBeenCalled();
      h.setPackSetting.mockReturnValueOnce(false);
      hear(s, "p", "mode", "zzz");
      expect(h.setPackSetting).toHaveBeenCalledTimes(1);
      expect(s.changed).not.toHaveBeenCalled();
    });
  });

  it("a declared setting literally named house-rule-default saves as a setting, not as the global default (#1424)", () => {
    const declared = { id: "house-rule-default", kind: "toggle", default: false };
    h.packs = [{ id: "lost", settings: [declared] }];
    h.settings = { musicShuffle: false, houseRulesDefault: [] };
    const s = setup("mods");
    s.flow.heard({ type: "mod-setting", pack: "lost", setting: "house-rule-default", value: true } as never);
    expect(h.setPackSetting).toHaveBeenCalledWith("lost", declared, true);
    expect(h.settings.houseRulesDefault).toEqual([]);
    s.flow.heard({ type: "mod-setting", pack: "lost", setting: ":house-rule-default", value: true } as never);
    expect(h.settings.houseRulesDefault).toEqual(["lost"]);
    expect(h.setPackSetting).toHaveBeenCalledTimes(1);
  });

  it("a house rule's on-by-default switch changes houseRulesDefault in place, for an installed rule only (#1424)", () => {
    h.packs = [{ id: "lost" }];
    h.settings = { musicShuffle: false, houseRulesDefault: ["other"] };
    const s = setup("mods");
    s.flow.heard({ type: "mod-setting", pack: "lost", setting: ":house-rule-default", value: true });
    expect(h.settings.houseRulesDefault).toEqual(["other", "lost"]);
    expect(s.changed).toHaveBeenCalledTimes(1);
    s.flow.heard({ type: "mod-setting", pack: "lost", setting: ":house-rule-default", value: false });
    expect(h.settings.houseRulesDefault).toEqual(["other"]);
    // The value is what is wanted, not a flip: the same value twice leaves it as it is.
    s.flow.heard({ type: "mod-setting", pack: "lost", setting: ":house-rule-default", value: true });
    s.flow.heard({ type: "mod-setting", pack: "lost", setting: ":house-rule-default", value: true });
    expect(h.settings.houseRulesDefault).toEqual(["other", "lost"]);
    s.flow.heard({ type: "mod-setting", pack: "lost", setting: ":house-rule-default", value: false });
    expect(h.settings.houseRulesDefault).toEqual(["other"]);
    s.flow.heard({ type: "mod-setting", pack: "ghost", setting: ":house-rule-default", value: true });
    expect(h.settings.houseRulesDefault).toEqual(["other"]);
    expect(h.setPackSetting).not.toHaveBeenCalled();
  });

  it("a tab step whose page went before the draw moves no focus", async () => {
    const s = setup("stories");
    s.flow.stepTab(1);
    s.drawn(false);
    await flush();
    expect(s.focusKey).not.toHaveBeenCalled();
  });

  it("a tile answers by the id of the last draw: a locked one opens nothing, a file opens the viewer over the page", () => {
    const s = setup("heroes");
    h.views = [tile("hero:a", { kind: "gallery" }, false), tile("hero:b", { kind: "gallery" })];
    s.flow.build({ width: 1280, height: 800 }, s.glyphs);
    s.flow.heard({ type: "tile", id: "hero:a" });
    s.flow.heard({ type: "tile", id: "nope" });
    expect(s.launch).not.toHaveBeenCalled();
    s.flow.heard({ type: "tile", id: "hero:b" });
    expect(s.launch).toHaveBeenCalledWith(SCENES.extrasViewer, { entryId: "hero:b" });
    expect(s.leave).not.toHaveBeenCalled();
  });

  it("no second viewer opens while one is up", () => {
    const s = setup("heroes", [SCENES.extrasViewer]);
    h.views = [tile("hero:b", { kind: "gallery" })];
    s.flow.build({ width: 1280, height: 800 }, s.glyphs);
    s.flow.heard({ type: "tile", id: "hero:b" });
    expect(s.launch).not.toHaveBeenCalled();
  });

  it("a story opens the campaign opener coming back to Stories; a comic and a rulebook open their readers", () => {
    const story = setup();
    h.views = [tile("issue:1", { kind: "issue", campaignId: "rs", nodeId: "n1" })];
    story.flow.build({ width: 1280, height: 800 }, story.glyphs);
    story.flow.heard({ type: "tile", id: "issue:1" });
    expect(story.leave).toHaveBeenCalledWith(SCENES.campaignOpener, {
      campaignId: "rs",
      nodeId: "n1",
      returnTo: { key: SCENES.extras, data: { tab: "stories" } },
    });
    const comic = setup();
    h.views = [tile("comic:1", { kind: "comic", storyId: "s1" })];
    comic.flow.build({ width: 1280, height: 800 }, comic.glyphs);
    comic.flow.heard({ type: "tile", id: "comic:1" });
    expect(comic.leave).toHaveBeenCalledWith(SCENES.sideStoryReader, { storyId: "s1" });
    const book = setup();
    h.views = [tile("book:1", { kind: "book", bookId: "core" })];
    book.flow.build({ width: 1280, height: 800 }, book.glyphs);
    book.flow.heard({ type: "tile", id: "book:1" });
    expect(book.leave).toHaveBeenCalledWith(SCENES.extrasReader, { bookId: "core" });
  });

  it("a song row plays it; the song playing again stops it, or with shuffle on skips to the next", () => {
    const s = setup("music");
    const track = { key: "song-a" };
    h.views = [tile("music:a", { kind: "track", track })];
    s.flow.build({ width: 1280, height: 800 }, s.glyphs);
    s.flow.heard({ type: "tile", id: "music:a" });
    expect(h.music.playTrack).toHaveBeenCalledWith(track);
    h.music.jukeboxKey.mockReturnValue("song-a");
    s.flow.heard({ type: "tile", id: "music:a" });
    expect(h.music.playTitle).toHaveBeenCalledTimes(1);
    h.settings = { musicShuffle: true };
    s.flow.heard({ type: "tile", id: "music:a" });
    expect(h.music.next).toHaveBeenCalledTimes(1);
    expect(s.changed).toHaveBeenCalledTimes(3);
  });

  it("the player's Shuffle saves the setting, Pause pauses, and the slider moves the shared volume", () => {
    const s = setup("music");
    s.flow.heard({ type: "player", action: "shuffle" });
    expect(h.settings.musicShuffle).toBe(true);
    expect(h.music.syncSettings).toHaveBeenCalledWith({ musicShuffle: true });
    s.flow.heard({ type: "player", action: "pause" });
    expect(h.music.pause).toHaveBeenCalledTimes(1);
    s.flow.heard({ type: "volume", share: 0.5, commit: true });
    s.flow.heard({ type: "volume-step", direction: -1 });
    expect(s.volume.slide).toHaveBeenCalledWith(0.5, true);
    expect(s.volume.step).toHaveBeenCalledWith(-1);
  });

  it("a hold on a promo picture opens its Inspect, and its hover shows the promo set's own picture", () => {
    const s = setup();
    s.flow.inspect("01001a", undefined);
    expect(s.launch).toHaveBeenCalledWith(SCENES.inspect, { card: { cardId: "01001a", face: undefined } });
    expect(s.flow.hoverArt()).toBeUndefined();
    s.flow.hovering("spider-man");
    expect(s.flow.hoverArt()).toEqual({ url: "promo/spider-man.webp" });
    s.flow.hovering(null);
    expect(s.flow.hoverArt()).toBeUndefined();
  });

  it("a tab opens where it was left, and a redraw of the same tab keeps the scroll it has", () => {
    const s = setup("heroes");
    s.memory.scrolls.set("heroes", 240);
    const scroller = { scrollTop: 0 } as HTMLElement;
    // A scroll before the tab's own place is put back is not that tab's.
    s.flow.scrolled(5);
    expect(s.memory.scrolls.get("heroes")).toBe(240);
    s.flow.placeScroll(scroller);
    expect(scroller.scrollTop).toBe(240);
    s.flow.scrolled(300);
    scroller.scrollTop = 300;
    s.flow.placeScroll(scroller);
    expect(scroller.scrollTop).toBe(300);
    s.flow.heard({ type: "tab", id: "music" });
    s.flow.placeScroll(scroller);
    expect(scroller.scrollTop).toBe(0);
    expect(s.memory.scrolls.get("heroes")).toBe(300);
  });
});
