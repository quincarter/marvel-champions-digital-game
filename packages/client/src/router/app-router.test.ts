import { describe, expect, it } from "vitest";
import { SCENES } from "../scenes/keys.js";
import { AppRouter, type AddressEnv, type RouteChange } from "./app-router.js";
import { routeForPath, routeForScene } from "./routes.js";

function envAt(url: string): AddressEnv & { readonly writes: string[]; url(): string } {
  const parsed = new URL(url, "https://game.test");
  const location = { pathname: parsed.pathname, search: parsed.search, hash: parsed.hash };
  const writes: string[] = [];
  return {
    location,
    history: {
      state: null,
      replaceState(_data, _unused, next) {
        const to = new URL(next ?? "", "https://game.test");
        location.pathname = to.pathname;
        location.search = to.search;
        location.hash = to.hash;
        writes.push(next ?? "");
      },
    },
    writes,
    url: () => `${location.pathname}${location.search}${location.hash}`,
  };
}

const route = (path: string) => routeForPath(path)!;
const sceneRoute = (key: string) => routeForScene(key)!;

describe("AppRouter commits", () => {
  it("follows a started screen with the address, keeping the query and hash", () => {
    const env = envAt("/?lang=es&game=abc#join=Q");
    const router = new AppRouter(env);
    router.commit(sceneRoute(SCENES.decks));
    expect(env.url()).toBe("/decks?lang=es&game=abc#join=Q");
    router.commit(sceneRoute(SCENES.board));
    expect(env.url()).toBe("/table?lang=es&game=abc#join=Q");
  });

  it("only ever replaces the address, so Back stays the app's own", () => {
    const env = envAt("/");
    const router = new AppRouter(env);
    router.commit(route("/decks"));
    router.commit(route("/extras"));
    expect(env.writes).toEqual(["/decks", "/extras"]);
  });

  it("tells listeners of each committed change once, and not of a wake of the screen already up", () => {
    const router = new AppRouter(envAt("/"));
    const seen: RouteChange[] = [];
    const off = router.onChange((change) => seen.push(change));
    router.commit(route("/credits"));
    router.commit(route("/credits"), "wake");
    off();
    router.commit(route("/decks"));
    expect(seen.map((change) => [change.previous.id, change.route.id])).toEqual([["title", "credits"]]);
    expect(seen[0]?.visit).toBe(1);
  });

  it("makes a restart of the current screen a new visit that listeners hear, and a wake of it none", () => {
    const router = new AppRouter(envAt("/"));
    const seen: RouteChange[] = [];
    router.onChange((change) => seen.push(change));
    router.commit(route("/decks"));
    router.commit(route("/decks"));
    router.commit(route("/decks"), "wake");
    router.commit(route("/extras"), "wake");
    expect(seen.map((change) => [change.previous.id, change.route.id, change.visit])).toEqual([
      ["title", "decks", 1],
      ["decks", "decks", 2],
      ["decks", "extras", 3],
    ]);
    expect(router.visit).toBe(3);
  });

  it("reads the query to keep from the live record, not from location", () => {
    const env = envAt("/?lang=en");
    const router = new AppRouter(env);
    router.follow(() => ({ pathname: "/", search: "?lang=en&room=ABCD", hash: "" }));
    router.commit(route("/online"));
    expect(env.writes).toEqual(["/online?lang=en&room=ABCD"]);
  });

  it("gives the Back trap the address of the current route", () => {
    const env = envAt("/");
    const router = new AppRouter(env);
    router.commit(route("/trophies"));
    (env.location as { search: string }).search = "?room=ABCD";
    expect(router.address).toBe("/trophies?room=ABCD");
  });

  it("survives an address that cannot be rewritten", () => {
    const env = envAt("/");
    const router = new AppRouter({
      location: env.location,
      history: {
        state: null,
        replaceState() {
          throw new Error("SecurityError");
        },
      },
    });
    expect(() => router.commit(route("/decks"))).not.toThrow();
    expect(router.current.id).toBe("decks");
  });

  it("works with no address at all (a test, a worker)", () => {
    const router = new AppRouter(undefined);
    router.commit(route("/decks"));
    expect(router.address).toBe("/decks");
  });
});

describe("AppRouter requests", () => {
  it("changes nothing until the screen starts: the request is pending, the address and current route stay", () => {
    const env = envAt("/");
    const router = new AppRouter(env);
    const asked: string[] = [];
    router.drive((r) => (asked.push(r.id), true));
    expect(router.navigate(route("/decks"), { focusDeckId: "d1" })).toBe(true);
    expect(asked).toEqual(["decks"]);
    expect(router.current.id).toBe("title");
    expect(router.pending).toMatchObject({ data: { focusDeckId: "d1" } });
    expect(router.pending?.route.id).toBe("decks");
    expect(env.writes).toEqual([]);
    router.commit(route("/decks"));
    expect(router.pending).toBeNull();
    expect(env.url()).toBe("/decks");
  });

  it("leaves everything as it was when the driver refuses", () => {
    const env = envAt("/");
    const router = new AppRouter(env);
    router.drive(() => false);
    expect(router.navigate(route("/decks"))).toBe(false);
    expect(router.pending).toBeNull();
    expect(router.current.id).toBe("title");
    expect(env.writes).toEqual([]);
  });

  it("refuses when nothing drives it", () => {
    expect(new AppRouter(envAt("/")).navigate(route("/decks"))).toBe(false);
  });

  it("holds the address on the last screen that really started through A to B to C", () => {
    // B is accepted and fading out; C arrives while that fade runs and is refused, as `goToScreen` does.
    const env = envAt("/");
    const router = new AppRouter(env);
    let leaving = false;
    router.drive(() => {
      if (leaving) return false;
      leaving = true;
      return true;
    });
    expect(router.navigate(route("/decks"))).toBe(true);
    expect(router.navigate(route("/extras"))).toBe(false);
    expect(router.pending?.route.id, "the refused request did not replace the accepted one").toBe("decks");
    expect(env.url()).toBe("/");
    router.commit(route("/decks"));
    leaving = false;
    expect(env.url()).toBe("/decks");
    expect(router.current.id).toBe("decks");
    expect(router.pending).toBeNull();
  });

  it("lets a later accepted request replace an earlier pending one, and a screen's own start preempt both", () => {
    const router = new AppRouter(envAt("/"));
    router.drive(() => true);
    router.navigate(route("/decks"));
    router.navigate(route("/extras"));
    expect(router.pending?.route.id).toBe("extras");
    router.commit(route("/credits"));
    expect(router.pending).toBeNull();
    expect(router.current.id).toBe("credits");
  });

  it("keeps the earlier pending request when the driver throws, and rethrows", () => {
    const router = new AppRouter(envAt("/"));
    let fail = false;
    router.drive(() => {
      if (fail) throw new Error("driver failed");
      return true;
    });
    router.navigate(route("/decks"));
    fail = true;
    expect(() => router.navigate(route("/extras"))).toThrow("driver failed");
    expect(router.pending?.route.id, "the throwing request was never accepted").toBe("decks");
    expect(router.current.id).toBe("title");
  });

  it("ends an accepted request whose start failed, and the next navigation is its own", () => {
    const env = envAt("/");
    const router = new AppRouter(env);
    router.drive(() => true);
    router.navigate(route("/decks"));
    // Another scene failing leaves the request alone; its own scene failing ends it.
    router.startFailed(SCENES.extras);
    expect(router.pending?.route.id).toBe("decks");
    router.startFailed(SCENES.decks);
    expect(router.pending).toBeNull();
    expect(router.current.id).toBe("title");
    expect(env.writes).toEqual([]);
    expect(router.navigate(route("/extras"))).toBe(true);
    expect(router.pending?.route.id).toBe("extras");
    router.commit(route("/extras"));
    expect(router.pending).toBeNull();
    expect(env.url()).toBe("/extras");
  });

  it("stops driving once the driver is removed", () => {
    const router = new AppRouter(envAt("/"));
    const off = router.drive(() => true);
    off();
    expect(router.navigate(route("/decks"))).toBe(false);
  });
});

describe("AppRouter page routes", () => {
  it("commits a page route at once, with its data, and tells listeners even for the route already up", () => {
    const router = new AppRouter(envAt("/decks"));
    const title = route("/");
    router.registerPage(title);
    const seen: string[] = [];
    router.onChange((change) => seen.push(change.route.id));
    router.openPage(title, { initialSeatDeckId: "d1" });
    expect(router.current.id).toBe("title");
    expect(router.pageData).toEqual({ initialSeatDeckId: "d1" });
    router.openPage(title, { n: 2 });
    expect(seen).toEqual(["title", "title"]);
    expect(router.pageData).toEqual({ n: 2 });
  });

  it("drops a page's data at a scene start, and keeps it over a wake", () => {
    const router = new AppRouter(envAt("/"));
    const title = route("/");
    router.registerPage(title);
    router.openPage(title, { replayProblem: "x" });
    router.commit(title, "wake");
    expect(router.pageData).toEqual({ replayProblem: "x" });
    const heard: (object | undefined)[] = [];
    router.onChange(() => heard.push(router.pageData));
    router.commit(route("/decks"));
    expect(router.pageData).toBeUndefined();
    expect(heard).toEqual([undefined]);
  });

  it("knows which routes are pages, and forgets one when unregistered", () => {
    const router = new AppRouter(envAt("/"));
    const off = router.registerPage(route("/"));
    expect(router.isPage(route("/"))).toBe(true);
    expect(router.isPage(route("/decks"))).toBe(false);
    expect(router.isPage(undefined)).toBe(false);
    off();
    expect(router.isPage(route("/"))).toBe(false);
  });
});

describe("AppRouter cold start", () => {
  it("hands Boot the screen a cold load names, once", () => {
    const router = new AppRouter(envAt("/decks/builder?lang=es"));
    expect(router.takeColdStart()?.scene).toBe(SCENES.deckBuilder);
    expect(router.takeColdStart()).toBeNull();
  });

  it("opens Account for a provider's return, once, and keeps the address until the page strips its marker", () => {
    const env = envAt("/account?mc-account=return&__clerk_status=verified");
    const router = new AppRouter(env);
    expect(router.takeColdStart()?.scene).toBe(SCENES.account);
    expect(router.takeColdStart()).toBeNull();
    router.commit(sceneRoute(SCENES.account));
    expect(env.url()).toBe("/account?mc-account=return&__clerk_status=verified");
  });

  it("a normal cold start never reads as a provider's return", () => {
    expect(new AppRouter(envAt("/?game=zz")).takeColdStart()).toBeNull();
  });

  it("opens Account for a direct load of /account, marker or not", () => {
    expect(new AppRouter(envAt("/account")).takeColdStart()?.scene).toBe(SCENES.account);
  });

  it("opens Title for an unknown path, or one that needs hand-off data, and rewrites the address when it lands", () => {
    for (const path of ["/nowhere", "/seats", "/table"]) {
      const env = envAt(`${path}?game=zz`);
      const router = new AppRouter(env);
      expect(router.takeColdStart(), path).toBeNull();
      router.commit(sceneRoute(SCENES.title));
      expect(env.url(), path).toBe("/?game=zz");
    }
  });
});
