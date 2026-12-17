/**
 * The Core Set art setting (issue #1539): which scan a Core Set face draws with each style, what still wins over it,
 * and what the build carries. Against real pool content, so a change to how the ingest stores refs shows up here.
 */
import { afterEach, describe, expect, it } from "vitest";
import { CARDS_BY_ID } from "../content/pool.js";
import { onArtChange } from "../language-change.js";
import { allArtFor, artFor, artPathOf, promoArtOf, setCoreArtStyle, setShownPromos } from "./art-source.js";
import { coreV2PathOf } from "./core-v2-scans.js";

const card = (id: string) => {
  const found = CARDS_BY_ID.get(id);
  if (!found) throw new Error(`no pool card ${id}`);
  return found;
};

afterEach(() => {
  setCoreArtStyle("original");
  setShownPromos(new Map());
});

describe("coreV2PathOf", () => {
  it("names the V2 scan beside a Core Set scan, lettered faces included", () => {
    expect(coreV2PathOf("/bundles/cards/01001a.png")).toBe("bundles/cards/01001a-v2.png");
    expect(coreV2PathOf("bundles/cards/01097b.png")).toBe("bundles/cards/01097b-v2.png");
  });

  it("has nothing for another pack's scan, a card back or an edited scan", () => {
    expect(coreV2PathOf("/bundles/cards/16070.png")).toBeNull();
    expect(coreV2PathOf("bundles/cards/marvel-player-back.webp")).toBeNull();
    expect(coreV2PathOf("bundles/cards/01001a-v2.png")).toBeNull();
  });
});

describe("Core Set art style", () => {
  it("draws the original scans until the V2 style is picked, then the V2 ones, and back", () => {
    const spiderMan = card("01001a");
    expect(artFor(spiderMan, { kind: "hero" })?.url).toBe("/card-art/bundles/cards/01001a.png");
    setCoreArtStyle("v2");
    expect(artFor(spiderMan, { kind: "hero" })?.url).toBe("/card-art/bundles/cards/01001a-v2.png");
    expect(artFor(spiderMan, { kind: "alterEgo" })?.url).toBe("/card-art/bundles/cards/01001b-v2.png");
    setCoreArtStyle("original");
    expect(artFor(spiderMan, { kind: "hero" })?.url).toBe("/card-art/bundles/cards/01001a.png");
  });

  it("gives the V2 picture its own texture key, so a switch never draws the other style's texture", () => {
    const original = artFor(card("01001a"), { kind: "hero" });
    setCoreArtStyle("v2");
    expect(artFor(card("01001a"), { kind: "hero" })?.key).not.toBe(original?.key);
  });

  it("shows the V2 style on a basic card another pack reprints from the Core Set", () => {
    // Ant-Man's First Aid names the Core Set's own scan.
    setCoreArtStyle("v2");
    expect(artFor(card("12019"), { kind: "front" })?.url).toBe("/card-art/bundles/cards/01086-v2.png");
  });

  it("leaves every other pack's scans alone", () => {
    const antMan = card("12001a");
    const before = artFor(antMan, { kind: "hero" })?.url;
    setCoreArtStyle("v2");
    expect(artFor(antMan, { kind: "hero" })?.url).toBe(before);
    expect(before).not.toContain("-v2");
  });

  it("keeps a promo the player picked over either style", () => {
    const promo = promoArtOf("01001a", 1);
    setShownPromos(new Map([["01001a", promo]]));
    setCoreArtStyle("v2");
    expect(artFor(card("01001a"), { kind: "hero" })).toEqual(promo);
  });

  it("has the screens showing art draw again when the style changes, and only then", () => {
    let redraws = 0;
    const stop = onArtChange(() => (redraws += 1));
    setCoreArtStyle("v2");
    setCoreArtStyle("v2");
    setCoreArtStyle("original");
    stop();
    expect(redraws).toBe(2);
  });

  it("has the build carry both styles of every Core Set face, and no V2 scan for any other pack", () => {
    const paths = allArtFor(card("01001a")).map(artPathOf);
    expect(paths).toEqual(
      expect.arrayContaining([
        "bundles/cards/01001a.png",
        "bundles/cards/01001a-v2.png",
        "bundles/cards/01001b.png",
        "bundles/cards/01001b-v2.png",
      ]),
    );
    expect(
      allArtFor(card("12001a"))
        .map(artPathOf)
        .some((path) => path.includes("-v2")),
    ).toBe(false);
  });
});
