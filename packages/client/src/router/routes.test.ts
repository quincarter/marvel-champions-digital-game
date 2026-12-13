import { describe, expect, it } from "vitest";
import { SCENES } from "../scenes/keys.js";
import { SCENE_ORDER } from "../scenes/scene-order.js";
import {
  addressFor,
  coldStartRoute,
  normalizePath,
  ROUTES,
  routeForPath,
  routeForScene,
  TABLE_ROUTE,
  TITLE_ROUTE,
} from "./routes.js";

describe("the route table", () => {
  it("gives every route its own path and its own scene", () => {
    expect(new Set(ROUTES.map((route) => route.path)).size).toBe(ROUTES.length);
    expect(new Set(ROUTES.map((route) => route.scene)).size).toBe(ROUTES.length);
    expect(new Set(ROUTES.map((route) => route.id)).size).toBe(ROUTES.length);
  });

  it("writes paths in the one canonical form", () => {
    for (const route of ROUTES) expect(normalizePath(route.path)).toBe(route.path);
  });

  it("routes only scenes the app has, never an overlay or the chrome", () => {
    const known = new Set(SCENE_ORDER);
    const overlays = [SCENES.pause, SCENES.settings, SCENES.inspect, SCENES.music, SCENES.gameOver, SCENES.boot];
    for (const route of ROUTES) expect(known.has(route.scene), route.id).toBe(true);
    for (const key of overlays) expect(routeForScene(key), key).toBeUndefined();
  });

  it("puts the table at /table and Title at /", () => {
    expect(TABLE_ROUTE.scene).toBe(SCENES.board);
    expect(TABLE_ROUTE.kind).toBe("table");
    expect(TITLE_ROUTE.path).toBe("/");
    expect(routeForPath("/table")).toBe(TABLE_ROUTE);
  });

  it("keeps the board and the setup deal on table routes, so the loop never sleeps on them", () => {
    for (const key of [SCENES.board, SCENES.setupDeal, SCENES.scenarioIntro])
      expect(routeForScene(key)?.kind, key).toBe("table");
  });
});

describe("normalizePath", () => {
  it("ignores case and repeated or trailing slashes", () => {
    expect(normalizePath("/Decks/")).toBe("/decks");
    expect(normalizePath("//decks//builder")).toBe("/decks/builder");
    expect(normalizePath("")).toBe("/");
    expect(normalizePath("decks")).toBe("/decks");
  });

  it("finds a route through any of those spellings", () => {
    expect(routeForPath("/DECKS/Builder/")?.id).toBe("deck-builder");
    expect(routeForPath("/nowhere")).toBeUndefined();
  });
});

describe("the address a route change writes", () => {
  it("keeps the whole query string and the hash", () => {
    const from = { search: "?game=abc123&lang=es&unlock=all&powersave=1&screen=decks", hash: "#join=XYZ" };
    expect(addressFor(TABLE_ROUTE, from)).toBe(
      "/table?game=abc123&lang=es&unlock=all&powersave=1&screen=decks#join=XYZ",
    );
  });

  it("keeps each place parameter as it was set", () => {
    for (const query of ["?room=ABCD", "?game=save_1-x", "?watching=room42"])
      expect(addressFor(TITLE_ROUTE, { search: query, hash: "" })).toBe(`/${query}`);
  });

  it("writes a bare path when there is no query", () => {
    expect(addressFor(routeForPath("/decks")!, { search: "", hash: "" })).toBe("/decks");
  });
});

describe("a cold load of a path", () => {
  it("opens a screen that needs no hand-off data", () => {
    expect(coldStartRoute("/decks")?.scene).toBe(SCENES.decks);
    expect(coldStartRoute("/decks/builder/")?.scene).toBe(SCENES.deckBuilder);
  });

  it("opens Account for a sign-in provider's return, on whatever path it lands, and for nothing else", () => {
    for (const search of [
      "?mc-account=return",
      "?mc-account=return&__clerk_status=verified",
      "?__clerk_status=verified",
    ])
      for (const path of ["/", "/account", "/nowhere"])
        expect(coldStartRoute(path, search)?.scene, path + search).toBe(SCENES.account);
    for (const search of ["", "?game=zz", "?mc-account=other", "?lang=es"])
      expect(coldStartRoute("/", search), search).toBeNull();
    expect(coldStartRoute("/decks", "?lang=es")?.scene).toBe(SCENES.decks);
    // /account is a deep link on its own, marker or not (a reload, a bookmark, a return that lost its marker).
    expect(coldStartRoute("/account")?.scene).toBe(SCENES.account);
    expect(coldStartRoute("/account/", "?lang=es")?.scene).toBe(SCENES.account);
  });

  it("opens Account for an installed app's way back from the website, and for no other link (#1482)", () => {
    for (const path of ["/", "/account", "/decks"])
      expect(coldStartRoute(path, "", "#account=ABCD2345")?.scene, path).toBe(SCENES.account);
    for (const hash of ["#account=", "#account=short", "#join=ABCD2345"])
      expect(coldStartRoute("/", "", hash), hash).toBeNull();
  });

  it("opens Title for /, an unknown path, and a screen that is entered from another", () => {
    for (const path of ["/", "/nowhere", "/seats", "/table", "/campaign/run", "/scenario"])
      expect(coldStartRoute(path), path).toBeNull();
  });
});
