// @vitest-environment happy-dom
/**
 * The mounted Title route, with its stores, prompts and page stubbed: a Continue or a Watch that finishes after the page
 * was replaced (a restart of the Title scene, or another route) must not navigate, report, or touch the new visit, and a
 * replay opened too late is disposed rather than left holding the replay slot.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
}

const h = vi.hoisted(() => {
  const defer = <T>(): Deferred<T> => {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((r) => (resolve = r));
    return { promise, resolve };
  };
  return {
    defer,
    waiting: [] as ((visit: unknown) => void)[],
    /** What each drawn page handed `titleActionsOf`: its resume and watch, in mount order. */
    deps: [] as { resume(save: unknown): void; watch(save: unknown): void; leave(scene: string): void }[],
    resumes: [] as Deferred<boolean>[],
    /** The signal each resume was given. */
    resumeSignals: [] as (AbortSignal | undefined)[],
    replays: [] as Deferred<{ dispose(): void }>[],
    /** The replay screen's code loading (`introReplay`'s await). */
    loads: [] as Deferred<void>[],
    store: { state: { status: "ready" as string, error: undefined as string | undefined, game: null } },
    problems: [] as string[],
    /** Overlays launched over the Title. */
    launched: [] as string[],
    notices: 0,
    pendingMods: false,
  };
});

vi.mock("../../../../components/title/mc-title-art/mc-title-art.js", () => ({}));
vi.mock("../../mc-title-page/mc-title-page.js", () => ({}));
vi.mock("../../../../art/title-art-visit.js", () => ({
  TitleArtVisits: class {
    choose(): null {
      return null;
    }
    preloadNext(): void {}
  },
}));
vi.mock("../../../../dom/control-glyphs.js", () => ({
  ControlGlyphs: class {
    dispose(): void {}
    reset(): void {}
    settled(): void {}
  },
}));
vi.mock("../../../../dom/element-settle.js", () => ({ settleElements: () => Promise.resolve(false) }));
vi.mock("../../../../guide/guide-store.js", () => ({ setGuideRunLevelOverride: () => undefined }));
vi.mock("../../../../i18n/translate.js", () => ({
  t: (key: string) => {
    h.problems.push(key);
    return key;
  },
}));
vi.mock("../../../../platform/rank-seen.js", () => ({ lastRankSeen: () => 0, rememberRankSeen: () => undefined }));
vi.mock("../../../../platform/screen-settings.js", () => ({ pictureDensity: () => 1 }));
vi.mock("../../../../platform/steam-add.js", () => ({ steamAdd: () => Promise.resolve() }));
vi.mock("../../../../progression/progression.js", () => ({
  earnedAchievementIds: () => null,
  lifetimeChampionPoints: () => 0,
  onProgressRead: () => () => undefined,
  refreshUnlocks: () => Promise.resolve(false),
}));
vi.mock("../../../../replay/replay-files.js", () => ({
  openReplay: () => {
    const next = h.defer<{ dispose(): void }>();
    h.replays.push(next);
    return next.promise;
  },
  replayErrorKey: () => "replay.problem",
}));
vi.mock("../../../../save-data/pending-mods.js", () => ({ hasImportNews: () => h.pendingMods }));
vi.mock("../../../../save-data/receive-link.js", () => ({ takeReceiveLink: () => null, takeSyncLink: () => null }));
vi.mock("../../../../scenes/global-ask-launch.js", () => ({ maybeAskGlobalStats: () => undefined }));
// What the real one does: load the replay screen, then leave for it, unless the screen went while it loaded.
vi.mock("../../../../scenes/replay-entry.js", () => ({
  introReplay: async (
    from: { alive(): boolean; leave(key: string, data?: object): void },
    replay: { dispose(): void },
    returnTo: string,
  ) => {
    const load = h.defer<void>();
    h.loads.push(load);
    await load.promise;
    if (!from.alive()) return replay.dispose();
    from.leave("ReplayVersus", { host: replay, returnTo });
  },
}));
vi.mock("../../../../scenes/renderer-notice-launch.js", () => ({
  maybeShowRendererNotice: () => {
    h.notices++;
    return true;
  },
}));
vi.mock("../../../../scenes/sync-setup-prompt-launch.js", () => ({
  maybeShowSyncSetupPrompt: () => Promise.resolve(false),
}));
vi.mock("../../../../scenes/title-actions.js", () => ({
  titleActionsOf: (deps: (typeof h.deps)[number]) => {
    h.deps.push(deps);
    return new Map();
  },
}));
vi.mock("../../../../scenes/title-banner.js", () => ({ titleBannerFor: () => null }));
vi.mock("../../../../scenes/title-facts.js", () => ({
  titleFactsOf: () => ({ facts: { mode: "wide", promo: "none", continue: null }, gameIds: [], civilWarScenario: null }),
}));
vi.mock("../../../../scenes/title-resume.js", () => ({
  resumeSave: (_host: unknown, _save: unknown, openPlain: () => Promise<void>) => openPlain(),
}));
vi.mock("../../../../scenes/title-world.js", () => ({ watchTitleWorld: () => () => undefined }));
vi.mock("../../../../scenes/title.js", () => ({
  whenTitleVisit: () => new Promise((resolve) => h.waiting.push(resolve)),
}));
vi.mock("../../../../services/focus/focus-stops.js", () => ({
  FocusStopsController: class {
    focused = null;
    refreshRing(): void {}
    set(): void {}
    focus(): void {}
  },
}));
vi.mock("../../../../session.js", () => ({
  appSession: () => ({
    store: {
      state: h.store.state,
      resume: (_gameId: string, options?: { signal?: AbortSignal }) => {
        h.resumeSignals.push(options?.signal);
        const next = h.defer<boolean>();
        h.resumes.push(next);
        return next.promise;
      },
    },
    music: null,
  }),
}));
vi.mock("../../../../shared/stores/title.store.js", () => ({
  TitleStore: class {
    reset(): void {}
    start(): void {}
    refreshSaves(): Promise<void> {
      return Promise.resolve();
    }
    listed(): unknown[] {
      return [];
    }
  },
}));
vi.mock("../../../../sync/sync-chip-watch.js", () => ({
  watchSyncChip: () => ({ stop: () => undefined, chip: () => null, syncNow: () => undefined }),
}));
vi.mock("../../../../ui/dom-chrome.js", () => ({ setChromeDrawnByDom: () => undefined }));
vi.mock("../../../../ui/page-fade.js", () => ({
  PageFade: class {
    in(): void {}
    out(): void {}
    destroy(): void {}
  },
}));
vi.mock("../../../../view/title-art-panel.js", () => ({ artPanelOf: () => ({ width: 0, height: 0 }) }));
vi.mock("../../../../view/title-page-model.js", () => ({ titlePageInputOf: () => ({}) }));
vi.mock("../../../../view/title-rank-badge.js", () => ({ rankUpAnnouncementOf: () => ({ announce: false }) }));
vi.mock("../title-route-hooks.js", () => ({
  installTitleRouteHooks: () => undefined,
  publishChromeSlots: () => undefined,
}));
vi.mock("../title-route-focus.js", () => ({ titleFocusHandlers: () => ({}), titleStopsOf: () => ({ stops: [] }) }));

const { setSceneLeaver } = await import("../../../../services/screen-host.js");
await import("../mc-title-route.js");

/** The one Title scene every visit draws over: a restart reuses it. */
const scene = {
  sys: { isActive: () => true },
  input: { enabled: true },
  cameras: { main: { on: () => undefined, off: () => undefined } },
  events: { once: () => undefined, off: () => undefined },
  game: { events: { once: () => undefined, off: () => undefined } },
  scene: {
    key: "Title",
    isActive: () => false,
    launch: (key: string) => void h.launched.push(key),
    manager: { getScene: () => null, getScenes: () => [], stop: () => undefined },
  },
} as unknown as Phaser.Scene;

const left: string[] = [];
const mounted: HTMLElement[] = [];
const flush = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

type Deps = (typeof h.deps)[number];

/** Mounts a Title page as `mc-app` does for a new visit, and hands it the scene's visit; with what it last drew. */
async function visitTitle(): Promise<{ page: HTMLElement; deps: Deps }> {
  const page = document.createElement("mc-title-route");
  Object.defineProperty(page, "clientWidth", { value: 800 });
  Object.defineProperty(page, "clientHeight", { value: 600 });
  document.body.append(page);
  mounted.push(page);
  h.waiting.shift()?.({ scene, data: {} });
  await flush();
  await (page as unknown as { updateComplete: Promise<unknown> }).updateComplete;
  return { page, deps: h.deps.at(-1)! };
}

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe(): void {}
      disconnect(): void {}
    },
  );
  setSceneLeaver((_scene, key) => void left.push(key));
});

afterEach(() => {
  for (const page of mounted.splice(0)) page.remove();
  h.waiting.length = 0;
  h.deps.length = 0;
  h.resumes.length = 0;
  h.resumeSignals.length = 0;
  h.replays.length = 0;
  h.loads.length = 0;
  h.problems.length = 0;
  h.launched.length = 0;
  h.notices = 0;
  h.pendingMods = false;
  h.store.state.status = "ready";
  left.length = 0;
  vi.unstubAllGlobals();
});

describe("mc-title-route after a save-data import (issue #1424)", () => {
  it("opens Save data on the mods the import left, in place of the one-time questions, and not on the next visit", async () => {
    h.pendingMods = true;
    const { page } = await visitTitle();
    expect(h.launched).toEqual(["SaveDataOverlay"]);
    expect(h.notices).toBe(0);
    // Save data cleared the list as it showed it.
    h.pendingMods = false;
    page.remove();
    await visitTitle();
    expect(h.launched).toEqual(["SaveDataOverlay"]);
    expect(h.notices).toBe(1);
  });
});

describe("mc-title-route across a restart", () => {
  it("forgets the Decks list kept for Back, so Decks from Title opens as its setting says (#1348)", async () => {
    const { keepDecksView, takeDecksView } = await import("../../../../view/deck-list-open.js");
    keepDecksView({ deckList: "build", filter: { text: "spider" }, filtersExpanded: true, selectedDeckId: "mine" });
    await visitTitle();
    expect(takeDecksView()).toBeNull();
  });

  it("draws once its visit's scene is handed over", async () => {
    const before = h.deps.length;
    await visitTitle();
    expect(h.deps.length).toBeGreaterThan(before);
  });

  it("a Continue whose resume lands after a restart navigates nowhere, and the new visit still can", async () => {
    const { page: first, deps } = await visitTitle();
    deps.resume({ id: "g1" });
    await flush();
    expect(h.resumes).toHaveLength(1);
    // The Title scene restarts: mc-app replaces the page with a new visit's.
    first.remove();
    const second = await visitTitle();
    h.resumes[0]!.resolve(true);
    await flush();
    expect(left).toEqual([]);
    // The new visit's own presses still leave.
    second.deps.leave("DeckBuilder");
    expect(left).toEqual(["DeckBuilder"]);
  });

  it("leaving during a pending Continue aborts the resume rather than letting it finish in the background", async () => {
    const { page, deps } = await visitTitle();
    deps.resume({ id: "g1" });
    await flush();
    const signal = h.resumeSignals[0];
    expect(signal?.aborted).toBe(false);
    page.remove();
    expect(signal?.aborted).toBe(true);
  });

  it("the same element connected again after leaving mid-Continue can Continue on its new visit", async () => {
    const { page, deps } = await visitTitle();
    deps.resume({ id: "g1" });
    await flush();
    page.remove();
    h.resumes[0]!.resolve(true);
    await flush();
    // mc-app reuses the element for the next visit.
    document.body.append(page);
    h.waiting.shift()?.({ scene, data: {} });
    await flush();
    h.deps.at(-1)!.resume({ id: "g1" });
    await flush();
    expect(h.resumes).toHaveLength(2);
  });

  it("a failed Continue that lands after the page left reports nothing", async () => {
    const { page: first, deps } = await visitTitle();
    deps.resume({ id: "g1" });
    await flush();
    h.store.state.status = "failed";
    first.remove();
    h.resumes[0]!.resolve(true);
    await flush();
    expect((first as unknown as { statusText: string | null }).statusText).toBeNull();
    expect(left).toEqual([]);
  });

  it("a Continue superseded while the page stays open leaves for no board and lets Continue go again (#1106 review)", async () => {
    const { page, deps } = await visitTitle();
    deps.resume({ id: "g1" });
    await flush();
    expect((page as unknown as { starting: boolean }).starting).toBe(true);
    // A newer open took the session first: another request's game is on it, and this resume opened nothing.
    h.store.state.status = "playing";
    h.resumes[0]!.resolve(false);
    await flush();
    expect(left).toEqual([]);
    expect((page as unknown as { starting: boolean }).starting).toBe(false);
    deps.resume({ id: "g1" });
    await flush();
    expect(h.resumes).toHaveLength(2);
    h.resumes[1]!.resolve(true);
    await flush();
    expect(left).toEqual(["Board"]);
  });
  it("a replay that opens after a restart is disposed, and nothing leaves for it", async () => {
    const { page: first, deps } = await visitTitle();
    deps.watch({ id: "g1" });
    await flush();
    first.remove();
    await visitTitle();
    const dispose = vi.fn();
    h.replays[0]!.resolve({ dispose });
    await flush();
    expect(dispose).toHaveBeenCalledOnce();
    expect(h.loads).toHaveLength(0);
    expect(left).toEqual([]);
  });

  it("a replay still loading when the route is replaced is disposed instead of opened", async () => {
    const { page: first, deps } = await visitTitle();
    deps.watch({ id: "g1" });
    await flush();
    const dispose = vi.fn();
    h.replays[0]!.resolve({ dispose });
    await flush();
    expect(h.loads).toHaveLength(1);
    // Another route replaces the Title while the replay screen's code loads.
    first.remove();
    h.loads[0]!.resolve();
    await flush();
    expect(dispose).toHaveBeenCalledOnce();
    expect(left).toEqual([]);
    expect(h.problems).toEqual([]);
  });

  it("a replay opened while the page is up leaves for the replay screen", async () => {
    const { deps } = await visitTitle();
    deps.watch({ id: "g1" });
    await flush();
    const dispose = vi.fn();
    h.replays[0]!.resolve({ dispose });
    await flush();
    h.loads[0]!.resolve();
    await flush();
    expect(left).toEqual(["ReplayVersus"]);
    expect(dispose).not.toHaveBeenCalled();
  });
});
