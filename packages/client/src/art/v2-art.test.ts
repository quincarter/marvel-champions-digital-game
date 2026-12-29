/**
 * The Card art style setting (issue #1539): which scan a face draws with each style, what still wins over it,
 * and what the build carries. Against real pool content, so a change to how the ingest stores refs shows up here.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { CARDS_BY_ID } from "../content/pool.js";
import { onArtChange } from "../language-change.js";
import {
  allArtFor,
  facesArtFor,
  artFor,
  artPathOf,
  promoArtOf,
  setArtLanguage,
  setCardArtStyle,
  setNativeCardArt,
  setShownPromos,
} from "./art-source.js";
import { setInstalledCardLanguages } from "./card-language.js";
import { v2PathOf } from "./v2-scans.js";

const POOL_CARDS = [...CARDS_BY_ID.values()];
const card = (id: string) => {
  const found = CARDS_BY_ID.get(id);
  if (!found) throw new Error(`no pool card ${id}`);
  return found;
};

afterEach(() => {
  setCardArtStyle("original");
  setNativeCardArt(null);
  setArtLanguage("en");
  vi.unstubAllGlobals();
  setInstalledCardLanguages([]);
  setShownPromos(new Map());
});

describe("v2PathOf", () => {
  it("names the V2 scan of a Core Set or wave 1 to 5 scan, lettered faces included", () => {
    expect(v2PathOf("/bundles/cards/01001a.png")).toBe("bundles/cards-v2/01001a.png");
    expect(v2PathOf("bundles/cards/01097b.png")).toBe("bundles/cards-v2/01097b.png");
    expect(v2PathOf("/bundles/cards/15001a.png")).toBe("bundles/cards-v2/15001a.png");
    expect(v2PathOf("/bundles/cards/16070.png")).toBe("bundles/cards-v2/16070.png");
    expect(v2PathOf("/bundles/cards/31001a.png")).toBe("bundles/cards-v2/31001a.png");
    expect(v2PathOf("/bundles/cards/90001.jpg")).toBe("bundles/cards-v2/90001.png");
  });

  it("tells the two sides of a Kang stage apart, which share a stem and differ by file type", () => {
    expect(v2PathOf("/bundles/cards/11007a.png")).toBe("bundles/cards-v2/11007a.png");
    expect(v2PathOf("/bundles/cards/11007a.jpg")).toBe("bundles/cards-v2/11007.png");
    // Later stages keep one stem a side.
    expect(v2PathOf("/bundles/cards/11010a.jpg")).toBe("bundles/cards-v2/11010a.png");
  });

  it("has nothing for a later pack's scan, a card back or an edited scan", () => {
    expect(v2PathOf("/bundles/cards/32001a.png")).toBeNull();
    expect(v2PathOf("/bundles/cards/40001a.png")).toBeNull();
    expect(v2PathOf("bundles/cards/marvel-player-back.webp")).toBeNull();
    expect(v2PathOf("bundles/cards-v2/01001a.png")).toBeNull();
    expect(v2PathOf("bundles/cards/01001a-v2.png")).toBeNull();
  });
});

describe("Card art style", () => {
  it("draws the original scans until the V2 style is picked, then the V2 ones, and back", () => {
    const spiderMan = card("01001a");
    expect(artFor(spiderMan, { kind: "hero" })?.url).toBe("/card-art/bundles/cards/01001a.png");
    setCardArtStyle("v2");
    expect(artFor(spiderMan, { kind: "hero" })?.url).toBe("/card-art/bundles/cards-v2/01001a.png");
    expect(artFor(spiderMan, { kind: "alterEgo" })?.url).toBe("/card-art/bundles/cards-v2/01001b.png");
    setCardArtStyle("original");
    expect(artFor(spiderMan, { kind: "hero" })?.url).toBe("/card-art/bundles/cards/01001a.png");
  });

  it("gives the V2 picture its own texture key, so a switch never draws the other style's texture", () => {
    const original = artFor(card("01001a"), { kind: "hero" });
    setCardArtStyle("v2");
    expect(artFor(card("01001a"), { kind: "hero" })?.key).not.toBe(original?.key);
  });

  it("shows the V2 style on a basic card another pack reprints from the Core Set", () => {
    // Ant-Man's First Aid names the Core Set's own scan.
    setCardArtStyle("v2");
    expect(artFor(card("12019"), { kind: "front" })?.url).toBe("/card-art/bundles/cards-v2/01086.png");
  });

  it("draws Ant-Man, a wave 1 hero, in it too, and leaves a later pack's scans alone", () => {
    const laterHero = POOL_CARDS.find((c) => c.type === "hero_identity" && /^3[2-9]\d{3}a$/.test(c.id))!;
    const before = artFor(laterHero, { kind: "hero" })?.url;
    setCardArtStyle("v2");
    expect(artFor(card("12001a"), { kind: "hero" })?.url).toBe("/card-art/bundles/cards-v2/12001a.png");
    expect(before).toBeDefined();
    expect(artFor(laterHero, { kind: "hero" })?.url).toBe(before);
  });

  it("draws the installed app's official scan until the V2 one is downloaded in the card language", () => {
    const hero = () => artFor(card("01001a"), { kind: "hero" })?.url;
    const files = (...names: string[]) => new Map([["en" as const, new Set(names)]]);
    setCardArtStyle("v2");
    setNativeCardArt({ base: "http://media/", files: files("bundles/cards/01001a.png") });
    expect(hero()).toBe("http://media/assets/card-art/bundles/cards/01001a.png");
    setNativeCardArt({
      base: "http://media/",
      files: files("bundles/cards/01001a.png", "bundles/cards-v2/01001a.png"),
    });
    expect(hero()).toBe("http://media/assets/card-art/bundles/cards-v2/01001a.png");
  });

  it("goes by the V2 pictures of the language faces are drawn in, not another one's", () => {
    const official = "bundles/cards/01001a.png";
    const v2 = "bundles/cards-v2/01001a.png";
    const hero = () => artFor(card("01001a"), { kind: "hero" })?.url;
    setCardArtStyle("v2");
    setInstalledCardLanguages(["es"]);
    setArtLanguage("es");
    setNativeCardArt({
      base: "http://media/",
      files: new Map([
        ["en", new Set([official, v2])],
        ["es", new Set([official])],
      ]),
    });
    expect(hero()).toBe(`http://media/assets/card-art-locales/es/${official}`);
    // The build carries its own cards, both styles, and another language is a download.
    vi.stubGlobal("__MEDIA_BUNDLED__", true);
    setArtLanguage("en");
    setNativeCardArt({ base: "http://media/", files: new Map([["es", new Set([official])]]) });
    expect(hero()).toContain(v2);
    setArtLanguage("es");
    expect(hero()).toBe(`http://media/assets/card-art-locales/es/${official}`);
  });

  it("draws official scans only in an installed app with no pictures downloaded yet", () => {
    setNativeCardArt({ base: "http://media/", files: new Map() });
    setCardArtStyle("v2");
    expect(artFor(card("01001a"), { kind: "hero" })?.url).toContain("bundles/cards/01001a.png");
    expect(facesArtFor(card("01001a")).filter((art) => art.url.includes("cards-v2"))).toEqual([]);
  });

  it("draws each side of Kang's three alternate stages from its own V2 scan", () => {
    setCardArtStyle("v2");
    const sides = POOL_CARDS.filter((c) => c.type === "main_scheme").flatMap((scheme) =>
      scheme.stages.flatMap((_, stageIndex) =>
        (["A", "B"] as const).map(
          (side) => [side, artFor(scheme, { kind: "mainSchemeStage", stageIndex, side })?.url ?? ""] as const,
        ),
      ),
    );
    for (const stem of ["11007", "11008", "11009"]) {
      const drawn = sides.filter(([, url]) => url.includes(`/cards-v2/${stem}`)).map(([side, url]) => `${side} ${url}`);
      expect(new Set(drawn)).toEqual(
        new Set([`A /card-art/bundles/cards-v2/${stem}a.png`, `B /card-art/bundles/cards-v2/${stem}.png`]),
      );
    }
  });

  it("draws each side of a main scheme of waves 3 to 5 from its own V2 scan", () => {
    setCardArtStyle("v2");
    const sides = POOL_CARDS.filter((c) => c.type === "main_scheme").flatMap((scheme) =>
      scheme.stages.map((_, stageIndex) =>
        (["A", "B"] as const).map(
          (side) =>
            /cards-v2\/(\w+)\.png/.exec(artFor(scheme, { kind: "mainSchemeStage", stageIndex, side })?.url ?? "")?.[1],
        ),
      ),
    );
    // Mysterio's 1A and 1B, and The Hood's, whose A side's official scan is a JPG.
    expect(sides).toContainEqual(["27087a", "27087b"]);
    expect(sides).toContainEqual(["24004a", "24004b"]);
  });

  it("keeps a promo the player picked over either style", () => {
    const promo = promoArtOf("01001a", 1);
    setShownPromos(new Map([["01001a", promo]]));
    setCardArtStyle("v2");
    expect(artFor(card("01001a"), { kind: "hero" })).toEqual(promo);
  });

  it("has the screens showing art draw again when the style changes, and only then", () => {
    let redraws = 0;
    const stop = onArtChange(() => (redraws += 1));
    setCardArtStyle("v2");
    setCardArtStyle("v2");
    setCardArtStyle("original");
    stop();
    expect(redraws).toBe(2);
  });

  it("has the table load the pictures of the style in use only", () => {
    const styles = () => new Set(facesArtFor(card("01001a")).map((art) => art.url.includes("/cards-v2/")));
    expect(styles()).toEqual(new Set([false]));
    setCardArtStyle("v2");
    expect(styles()).toEqual(new Set([true]));
  });

  it("has the build carry both styles of every face that has a V2 scan, and no V2 scan for a later pack", () => {
    const paths = allArtFor(card("01001a")).map(artPathOf);
    expect(paths).toEqual(
      expect.arrayContaining([
        "bundles/cards/01001a.png",
        "bundles/cards-v2/01001a.png",
        "bundles/cards/01001b.png",
        "bundles/cards-v2/01001b.png",
      ]),
    );
    expect(
      POOL_CARDS.filter((c) => /^(?:3[2-9]|[4-8]\d)\d{3}/.test(c.id))
        .filter((c) => allArtFor(c).every((art) => !/\/(?:0[1-9]|[12]\d|3[01]|90)\d{3}/.test(artPathOf(art))))
        .flatMap((c) => allArtFor(c).map(artPathOf))
        .some((path) => path.includes("cards-v2")),
    ).toBe(false);
  });
});
