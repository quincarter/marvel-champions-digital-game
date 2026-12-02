import { describe, expect, it } from "vitest";
import { clearPlaceParam, setPlaceParam } from "../platform/address-params.js";
import { trapHistoryBack } from "../platform/back-gesture.js";
import { SCENES } from "../scenes/keys.js";
import { trackAddress } from "./address-tracker.js";
import { AppRouter } from "./app-router.js";
import { routeForScene } from "./routes.js";

/** A browser's session history: entries, one current, `back()` moving to the entry beneath and firing popstate. */
function browser(start: string) {
  const entries: { state: unknown; url: string }[] = [{ state: null, url: start }];
  let at = 0;
  const popstate = new Set<() => void>();
  const other = new Map<string, Set<() => void>>();
  const here = (): URL => new URL(entries[at]!.url, "https://game.test");
  const location = {
    get pathname() {
      return here().pathname;
    },
    get search() {
      return here().search;
    },
    get hash() {
      return here().hash;
    },
  };
  const history = {
    get state() {
      return entries[at]!.state;
    },
    pushState(data: unknown, _unused: string, url?: string | URL | null) {
      entries.splice(at + 1);
      entries.push({ state: data, url: url === undefined || url === null ? entries[at]!.url : String(url) });
      at++;
    },
    replaceState(data: unknown, _unused: string, url?: string | URL | null) {
      entries[at] = { state: data, url: url === undefined || url === null ? entries[at]!.url : String(url) };
    },
    back() {
      if (at === 0) return;
      at--;
      for (const fn of [...popstate]) fn();
    },
  };
  const win = {
    history,
    addEventListener(type: string, fn: () => void) {
      if (type === "popstate") popstate.add(fn);
      else (other.get(type) ?? other.set(type, new Set()).get(type)!).add(fn);
    },
    removeEventListener(type: string, fn: () => void) {
      if (type === "popstate") popstate.delete(fn);
      else other.get(type)?.delete(fn);
    },
  };
  return { location, history, win, url: () => `${location.pathname}${location.search}${location.hash}`, entries };
}

describe("the live address across a browser Back", () => {
  it("keeps a place parameter set while the trap entry was on top", () => {
    const b = browser("/");
    const tracker = trackAddress(b);
    const router = new AppRouter(b);
    router.follow(tracker.parts);
    let backs = 0;
    trapHistoryBack(() => (backs++, "escape"), b.win as unknown as Parameters<typeof trapHistoryBack>[1], tracker.live);
    router.commit(routeForScene(SCENES.board)!);
    setPlaceParam("game", "save_1", b.location, b.history);
    expect(b.url()).toBe("/table?game=save_1");
    b.history.back();
    expect(backs).toBe(1);
    expect(b.url(), "the trap went back on at the live address").toBe("/table?game=save_1");
  });

  it("does not bring back a place parameter that was cleared", () => {
    const b = browser("/?game=old");
    const tracker = trackAddress(b);
    const router = new AppRouter(b);
    router.follow(tracker.parts);
    trapHistoryBack(() => "escape", b.win as unknown as Parameters<typeof trapHistoryBack>[1], tracker.live);
    router.commit(routeForScene(SCENES.title)!);
    clearPlaceParam("game", b.location, b.history);
    b.history.back();
    expect(b.url()).toBe("/");
  });

  it("holds through a Board to Pause Back and a new route written afterwards", () => {
    const b = browser("/");
    const tracker = trackAddress(b);
    const router = new AppRouter(b);
    router.follow(tracker.parts);
    trapHistoryBack(() => "escape", b.win as unknown as Parameters<typeof trapHistoryBack>[1], tracker.live);
    router.commit(routeForScene(SCENES.board)!);
    setPlaceParam("game", "g1", b.location, b.history);
    b.history.back(); // opens Pause; the page's entry is now current, the trap is pushed again
    expect(b.url()).toBe("/table?game=g1");
    // The game ends, a screen change follows: written over the live address, whatever entry is under it.
    clearPlaceParam("game", b.location, b.history);
    router.commit(routeForScene(SCENES.title)!);
    expect(b.url()).toBe("/");
    b.history.back();
    expect(b.url()).toBe("/");
  });

  it("writes a route over the live query even when the Back left an older entry showing", () => {
    const b = browser("/?lang=en");
    const tracker = trackAddress(b);
    const router = new AppRouter(b);
    router.follow(tracker.parts);
    // Back lands on the page's own entry, which still says lang=en; the trap is not armed yet.
    b.history.pushState({ mcBack: true }, "", "/?lang=en");
    setPlaceParam("room", "ABCD", b.location, b.history);
    b.history.back();
    expect(b.url()).toBe("/?lang=en");
    router.commit(routeForScene(SCENES.online)!);
    expect(b.url()).toBe("/online?lang=en&room=ABCD");
  });

  it("restores the original methods on dispose", () => {
    const b = browser("/");
    const before = b.history.replaceState;
    const tracker = trackAddress(b);
    expect(b.history.replaceState).not.toBe(before);
    tracker.dispose();
    expect(b.history.replaceState).toBe(before);
  });
});
