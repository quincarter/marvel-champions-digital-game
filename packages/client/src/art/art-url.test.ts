import { afterEach, describe, expect, it } from "vitest";
import { isArtPlaceholder, resolveArtUrl, setInstalledArt, shownPicture } from "./art-url.js";
import { parseHeroArt, heroArtFor } from "./hero-art.js";
import { artPlaceholderOf } from "./art-stub.js";

const FULL = "mcart:heroes/01001a-x/hero.jpg";
const PICTURE = { key: "scene-art:heroes/01001a-x/hero.jpg", url: FULL, focus: { y: 0.2 } };

afterEach(() => setInstalledArt({}));

describe("full-size art placeholders", () => {
  it("leaves an ordinary URL and picture alone", () => {
    expect(resolveArtUrl("/assets/hero.jpg")).toBe("/assets/hero.jpg");
    const picture = { key: "k", url: "/assets/hero.jpg" };
    expect(shownPicture(picture)).toBe(picture);
    expect(shownPicture(null)).toBeNull();
  });

  it("resolves through the installed files, keeping the key and focus", () => {
    expect(isArtPlaceholder(FULL)).toBe(true);
    expect(resolveArtUrl(FULL)).toBeNull();
    setInstalledArt({ "heroes/01001a-x/hero.jpg": "http://mcmedia.localhost/art/heroes/01001a-x/hero.jpg" });
    expect(shownPicture(PICTURE)).toEqual({
      ...PICTURE,
      url: "http://mcmedia.localhost/art/heroes/01001a-x/hero.jpg",
    });
  });

  it("gives a picture replaced this session its own key, so the damaged one's texture is not drawn", () => {
    setInstalledArt({ "heroes/01001a-x/hero.jpg": "http://m/hero.jpg?r=2" });
    expect(shownPicture(PICTURE)).toMatchObject({ key: `${PICTURE.key}?r=2`, url: "http://m/hero.jpg?r=2" });
  });

  it("stands the built-in small copy in under its own key, and gives nothing without one", () => {
    expect(shownPicture(PICTURE)).toBeNull();
    expect(shownPicture({ ...PICTURE, tileUrl: "/assets/hero.webp" })).toMatchObject({
      key: `${PICTURE.key}:tile`,
      url: "/assets/hero.webp",
      focus: { y: 0.2 },
    });
    // A copy that could not be made is the original's placeholder too: nothing to stand in.
    expect(shownPicture({ ...PICTURE, tileUrl: FULL })).toBeNull();
  });

  it("never hands on a placeholder as the small copy once the full picture is installed", () => {
    setInstalledArt({ "heroes/01001a-x/hero.jpg": "u" });
    const shown = shownPicture({ ...PICTURE, tileUrl: FULL });
    expect(shown).toEqual({ ...PICTURE, url: "u", tileUrl: "u" });
    expect(shownPicture({ ...PICTURE, tileUrl: "mcart:heroes/other.jpg" })).toEqual({ ...PICTURE, url: "u" });
    expect(shownPicture({ ...PICTURE, tileUrl: "/assets/hero.webp" })?.tileUrl).toBe("/assets/hero.webp");
  });

  it("is what a catalog lookup answers with", () => {
    const catalog = parseHeroArt({ "../art/heroes/01001a-x/hero.jpg": FULL });
    expect(heroArtFor(catalog, "01001a")).toBeNull();
    setInstalledArt({ "heroes/01001a-x/hero.jpg": "u" });
    expect(heroArtFor(catalog, "01001a")?.url).toBe("u");
  });
});

describe("artPlaceholderOf", () => {
  const root = "C:\\repo\\art";

  it("stubs a plain ?url import of a picture under art/", () => {
    expect(artPlaceholderOf("C:/repo/art/heroes/01001a-x/hero.jpg?url", root)).toBe(FULL);
    expect(artPlaceholderOf("c:/repo/art/campaigns/trors/pages/01-a.webp?url", root)).toBe(
      "mcart:campaigns/trors/pages/01-a.webp",
    );
  });

  it("leaves the title pictures, the small copies, other files and the client's own art folder", () => {
    for (const id of [
      "C:/repo/art/title/wallpaper-1.jpg?url",
      "C:/repo/art/heroes/x/hero.jpg?roster",
      "C:/repo/art/title/wallpaper-1.jpg?display",
      "C:/repo/art/heroes/x/hero.jpg",
      "C:/repo/art/heroes/x/focus.json",
      "C:/repo/packages/client/src/art/back.png?url",
    ]) {
      expect(artPlaceholderOf(id, root), id).toBeNull();
    }
  });
});
