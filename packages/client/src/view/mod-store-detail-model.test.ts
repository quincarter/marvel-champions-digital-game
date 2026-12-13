import { describe, expect, it } from "vitest";
import { creatorsIn } from "./mod-store-browse.js";
import type { ModStoreTile } from "./mod-store-model.js";
import {
  galleryHeadingOf,
  packBodyOf,
  packLinksOf,
  packStatusOf,
  packTitleOf,
  packWebLinksOf,
} from "./mod-store-detail-model.js";

const tile: ModStoreTile = {
  creators: creatorsIn("Bo"),
  id: "x",
  name: "X",
  creator: "Bo",
  kind: "hero",
  kindLabel: "Hero pack",
  summary: "",
  state: "update",
  stateLabel: "Update",
  version: "1.1.0",
  size: "1 MB",
  installed: true,
  thumbnail: undefined,
  latest: "1.1.0",
  cover: undefined,
  previewUrl: undefined,
  baseUrl: undefined,
  reason: undefined,
  inCatalog: true,
  tags: [],
  approved: undefined,
};

describe("packStatusOf", () => {
  const none = { running: null, removeError: null, requirement: undefined };

  it("is empty with nothing to say", () => {
    expect(packStatusOf(none)).toEqual({ kind: "none" });
  });

  it("says the requirement a pack waits on", () => {
    expect(packStatusOf({ ...none, requirement: "Needs 0.9." })).toEqual({ kind: "requirement", text: "Needs 0.9." });
  });

  it("says an install's failure before a removal's, and either before the requirement", () => {
    expect(packStatusOf({ ...none, running: { error: "Failed.", progress: null }, removeError: "Other" })).toEqual({
      kind: "failure",
      text: "Failed.",
    });
    expect(packStatusOf({ ...none, removeError: "Other", requirement: "Needs 0.9." })).toEqual({
      kind: "failure",
      text: "Other",
    });
  });

  it("says it is starting before the first report, then how far the install is", () => {
    expect(packStatusOf({ ...none, running: { error: null, progress: null } })).toEqual({
      kind: "progress",
      text: "Starting",
      fraction: 0,
    });
    const going = packStatusOf({
      ...none,
      running: { error: null, progress: { phase: "download", done: 1, total: 4 } as never },
    });
    expect(going.kind).toBe("progress");
  });
});

describe("packTitleOf", () => {
  it("carries the page's words and the state chip, which says Retry update for a failed update", () => {
    const page = { title: "X", byline: "by Bo", meta: "Hero pack · v1.1.0 · 1 MB", body: "", requirement: undefined };
    expect(packTitleOf(tile, page, false)).toEqual({
      name: "X",
      byline: "by Bo",
      meta: "Hero pack · v1.1.0 · 1 MB",
      chip: "↑ Update",
      solid: true,
    });
    expect(packTitleOf(tile, page, true).chip).toBe("! Retry update");
  });
});

describe("packBodyOf", () => {
  it("leads with the load status when the pack is installed", () => {
    expect(packBodyOf(null, "About X.")).toBe("About X.");
    expect(packBodyOf({ state: "loaded", label: "Loaded", detail: "It works." }, "About X.")).toBe(
      "Loaded. It works.\n\nAbout X.",
    );
  });
});

describe("galleryHeadingOf", () => {
  it("counts the cards, and says when they are a preview of a pack that is not installed", () => {
    expect(galleryHeadingOf(true, 9)).toBe("CARDS  ·  9 cards");
    expect(galleryHeadingOf(false, 1)).toBe("CARDS  ·  PREVIEW, NOT INSTALLED  ·  1 card");
  });
});

describe("packLinksOf", () => {
  const thumbOf = () => ({ src: "blob:t", retry: "k", fit: "contain" as const });
  const tileOf = (id: string) =>
    id === "gone" || id === "withdrawn" ? undefined : { ...tile, id, name: `Pack ${id}` };
  const nameOf = (id: string) => (id === "gone" ? undefined : `Pack ${id}`);

  it("lists the required then the included packs, a listed one openable with its cover and a missing one as its id", () => {
    const links = packLinksOf({ requires: ["a", "gone"], includes: ["b"], tileOf, nameOf, thumbOf });
    expect(links?.groups.map((group) => group.links.map((link) => link.id))).toEqual([["a", "gone"], ["b"]]);
    expect(links?.groups.map((group) => group.links.map((link) => link.group))).toEqual([
      ["requires", "requires"],
      ["includes"],
    ]);
    expect(links?.groups[0]!.links[0]).toMatchObject({ name: "Pack a", src: "blob:t", retry: "k", openable: true });
    expect(links?.groups[0]!.links[1]).toMatchObject({ name: "gone", src: null, openable: false });
  });

  it("names a pack the catalog still lists but the store offers no more (withdrawn), as words and not openable", () => {
    const links = packLinksOf({ requires: ["withdrawn"], includes: [], tileOf, nameOf, thumbOf });
    expect(links?.groups[0]!.links).toEqual([
      expect.objectContaining({ id: "withdrawn", name: "Pack withdrawn", letter: "P", src: null, openable: false }),
    ]);
  });

  it("lists a pack named twice in one group once (nothing refuses a repeat in requires.packs)", () => {
    const links = packLinksOf({ requires: ["a", "b", "a"], includes: ["a"], tileOf, nameOf, thumbOf });
    expect(links?.groups.map((group) => [group.id, group.links.map((link) => link.id)])).toEqual([
      ["requires", ["a", "b"]],
      ["includes", ["a"]],
    ]);
  });

  it("leaves out a group with no pack, and is null for a pack that links to none", () => {
    expect(packLinksOf({ requires: [], includes: ["b"], tileOf, nameOf, thumbOf })?.groups).toHaveLength(1);
    expect(packLinksOf({ requires: [], includes: [], tileOf, nameOf, thumbOf })).toBeNull();
  });
});

describe("packWebLinksOf", () => {
  it("is null without links, else a heading and a keyed button per link with the language marked", () => {
    expect(packWebLinksOf([])).toBeNull();
    expect(
      packWebLinksOf([
        { label: "Discord thread", url: "https://discord.com/channels/1/2/3" },
        { label: "Carpeta", url: "https://drive.google.com/x", lang: "es" },
      ]),
    ).toEqual({
      heading: "Links",
      links: [
        {
          key: "weblink:https://discord.com/channels/1/2/3",
          label: "Discord thread",
          host: "discord.com",
          url: "https://discord.com/channels/1/2/3",
        },
        {
          key: "weblink:https://drive.google.com/x",
          label: "Carpeta (ES)",
          host: "drive.google.com",
          url: "https://drive.google.com/x",
        },
      ],
    });
    expect(
      packWebLinksOf(
        [
          { label: "A", url: "https://a.test/" },
          { label: "Bad", url: "https:evil.com" },
        ],
        "https://a.test/",
      ),
    ).toMatchObject({
      links: [{ key: "weblink:https://a.test/" }],
      refused: expect.stringContaining("https://a.test/"),
    });
  });
});
