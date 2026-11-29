import { describe, expect, it } from "vitest";
import { SCENES } from "../scenes/keys.js";
import { AppRouter, type AddressEnv, type RouteChange } from "./app-router.js";
import { routeForPath } from "./routes.js";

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

describe("AppRouter", () => {
  it("follows a screen's own scene.start with the address, keeping the query and hash", () => {
    const env = envAt("/?lang=es&game=abc#join=Q");
    const router = new AppRouter(env);
    router.noteScene(SCENES.decks);
    expect(env.url()).toBe("/decks?lang=es&game=abc#join=Q");
    router.noteScene(SCENES.board);
    expect(env.url()).toBe("/table?lang=es&game=abc#join=Q");
  });

  it("changes nothing for an overlay or a dev demo scene", () => {
    const env = envAt("/decks");
    const router = new AppRouter(env);
    router.noteScene(SCENES.settings);
    router.noteScene(SCENES.termTextDemo);
    expect(env.writes).toEqual([]);
    expect(router.current.id).toBe("decks");
  });

  it("only ever replaces the address, so Back stays the app's own", () => {
    const env = envAt("/");
    const router = new AppRouter(env);
    router.noteScene(SCENES.decks);
    router.navigate(routeForPath("/extras")!);
    expect(env.writes).toEqual(["/decks", "/extras"]);
  });

  it("tells listeners of a requested route, and treats the scene start that follows as its echo", () => {
    const router = new AppRouter(envAt("/"));
    const seen: RouteChange[] = [];
    router.onChange((change) => seen.push(change));
    router.navigate(routeForPath("/decks")!, { focusDeckId: "d1" });
    router.noteScene(SCENES.decks);
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ source: "route", data: { focusDeckId: "d1" } });
    expect(seen[0]!.route.id).toBe("decks");
    expect(seen[0]!.previous.id).toBe("title");
  });

  it("tells listeners of a screen's own navigation, so the shell can follow", () => {
    const router = new AppRouter(envAt("/"));
    const seen: RouteChange[] = [];
    const off = router.onChange((change) => seen.push(change));
    router.noteScene(SCENES.credits);
    off();
    router.noteScene(SCENES.decks);
    expect(seen.map((change) => [change.source, change.route.id])).toEqual([["scene", "credits"]]);
  });

  it("hands Boot the screen a cold load names, once", () => {
    const router = new AppRouter(envAt("/decks/builder?lang=es"));
    expect(router.takeColdStart()?.scene).toBe(SCENES.deckBuilder);
    expect(router.takeColdStart()).toBeNull();
  });

  it("opens Title for an unknown path, or one that needs hand-off data, and rewrites the address when it lands", () => {
    for (const path of ["/nowhere", "/seats", "/table"]) {
      const env = envAt(`${path}?game=zz`);
      const router = new AppRouter(env);
      expect(router.takeColdStart(), path).toBeNull();
      router.noteScene(SCENES.title);
      expect(env.url(), path).toBe("/?game=zz");
    }
  });

  it("gives the Back trap the address of the current route", () => {
    const env = envAt("/");
    const router = new AppRouter(env);
    router.noteScene(SCENES.trophyRoom);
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
    expect(() => router.noteScene(SCENES.decks)).not.toThrow();
    expect(router.current.id).toBe("decks");
  });

  it("works with no address at all (a test, a worker)", () => {
    const router = new AppRouter(undefined);
    router.noteScene(SCENES.decks);
    expect(router.address).toBe("/decks");
  });
});
