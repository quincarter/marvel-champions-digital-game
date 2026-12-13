import { describe, expect, it, vi } from "vitest";
import { buildDetail } from "./detail.js";

const links = vi.hoisted(() => ({
  of: vi.fn((_given: { requires: string[]; includes: string[]; nameOf: (id: string) => string | undefined }) => null),
}));
const gear = vi.hoisted(() => ({ of: vi.fn((id: string) => ({ pack: id, label: "Mod settings" })) }));
vi.mock("./settings-sheet.js", () => ({ gearOf: gear.of }));
vi.mock("../../view/mod-store-box-set.js", () => ({
  contentsParagraphOf: vi.fn(),
  includedPacksOf: () => ["catalog-includes"],
  requiredPacksOf: () => ["catalog-requires"],
}));
vi.mock("../../art/art-source.js", () => ({
  artFor: vi.fn(),
  artLanguageNow: () => "en",
  defaultFaceFor: vi.fn(),
}));
vi.mock("../../art/pack-art.js", () => ({ houseRuleFaceFor: vi.fn(), packFileArt: vi.fn() }));
vi.mock("../../art/preview-art.js", () => ({ previewPictureFor: vi.fn() }));
vi.mock("../../content/pool.js", () => ({ currentCardsById: () => new Map() }));
vi.mock("../../packs/active-packs.js", () => ({ activePackStatuses: () => [] }));
vi.mock("../../packs/pack-preview.js", () => ({ previewPictureUrl: vi.fn() }));
vi.mock("../../packs/pack-registry.js", () => ({ loadedPacks: () => [] }));
vi.mock("../../view/mod-store-model.js", async (original) => ({
  installedIncludesOf: (await original<typeof import("../../view/mod-store-model.js")>()).installedIncludesOf,
  installedRequiresOf: (await original<typeof import("../../view/mod-store-model.js")>()).installedRequiresOf,
  actionsOf: () => [],
  canInstallIn: () => true,
  coverOf: () => null,
  featuredFacesOf: () => [],
  packPageOf: () => ({ body: "", requirement: undefined }),
}));
vi.mock("../../view/pack-gallery-model.js", () => ({
  galleryCardCount: () => 0,
  galleryFocusKey: vi.fn(),
  gallerySectionsOf: () => ({ sections: [], records: new Map() }),
  loadStatusOf: vi.fn(),
}));
vi.mock("../../view/mod-store-detail-model.js", async (original) => ({
  galleryHeadingOf: vi.fn(),
  packBodyOf: () => "",
  packLinksOf: links.of,
  packStatusOf: (await original<typeof import("../../view/mod-store-detail-model.js")>()).packStatusOf,
  packTitleOf: () => ({}),
  packWebLinksOf: (await original<typeof import("../../view/mod-store-detail-model.js")>()).packWebLinksOf,
}));
vi.mock("./pictures.js", () => ({ ruleCardsOf: () => [], ruleFacesOf: () => [] }));

const own = { id: "p1", manifest: { requires: { packs: ["own-requires"] }, includes: { packs: ["own-includes"] } } };
const ctl = (installed: boolean, index?: { packs: { id: string; name?: string }[] }, over: object = {}) =>
  ({
    index,
    pagePlace: "page:p1:7",
    installed: new Map(installed ? [["p1", own]] : []),
    installStateFor: () => null,
    pageBusy: () => false,
    failedIds: () => new Set(),
    tilesOf: () => [],
    context: () => ({}),
    removeErrorFor: () => null,
    refusedLink: null,
    confirmingRemove: false,
    ...over,
  }) as never;
const pictures = { previewOf: () => undefined, thumbOf: () => ({}), src: () => ({}), coverSource: vi.fn() } as never;
const tile = { id: "p1", name: "Pack", kind: "pack", state: "install" } as never;

describe("buildDetail: the gear", () => {
  it("is offered to an installed pack only", () => {
    expect(buildDetail(ctl(true), tile, pictures).model.gear).toEqual({ pack: "p1", label: "Mod settings" });
    gear.of.mockClear();
    expect(buildDetail(ctl(false), tile, pictures).model.gear).toBeNull();
    expect(gear.of).not.toHaveBeenCalled();
  });
});

describe("buildDetail: the page's scroll place", () => {
  it("is the opening's own, as the controller has it", () => {
    expect(buildDetail(ctl(false), tile, pictures).model.placeId).toBe("page:p1:7");
  });
});

describe("buildDetail: the packs a pack goes with", () => {
  const linkedIn = (...given: Parameters<typeof ctl>) => {
    links.of.mockClear();
    buildDetail(ctl(...given), tile, pictures);
    const { requires, includes } = links.of.mock.calls[0]![0];
    return [...requires, ...includes];
  };

  it("are the catalog's, or an installed pack's own where the catalog is away or lists it no more (PR #1446 review)", () => {
    expect(linkedIn(true, { packs: [{ id: "p1" }] })).toEqual(["catalog-requires", "catalog-includes"]);
    expect(linkedIn(true)).toEqual(["own-requires", "own-includes"]);
    expect(linkedIn(true, { packs: [] })).toEqual(["own-requires", "own-includes"]);
    expect(linkedIn(false)).toEqual([]);
  });

  it("are named by the catalog even when the store has no tile for them (a withdrawn pack)", () => {
    linkedIn(false, { packs: [{ id: "p1" }, { id: "old", name: "Old Pack" }] });
    const { nameOf } = links.of.mock.calls[0]![0];
    expect(nameOf("old")).toBe("Old Pack");
    expect(nameOf("never-listed")).toBeUndefined();
  });
});

describe("buildDetail: the status line", () => {
  it("says why this pack could not be removed, and nothing of another pack's removal (PR #1446 review)", () => {
    const failed = (pack: string) => ({ removeErrorFor: (id: string) => (id === pack ? "The disk said no." : null) });
    const statusWith = (pack: string) => buildDetail(ctl(true, undefined, failed(pack)), tile, pictures).model.status;
    expect(statusWith("p1")).toEqual({ kind: "failure", text: "The disk said no." });
    expect(statusWith("p2")).toEqual({ kind: "none" });
  });
});

describe("buildDetail: the creator's web links", () => {
  const link = (name: string) => ({ label: name, url: `https://${name}.example/` });
  const installedWith = (links: unknown) => ({ installed: new Map([["p1", { id: "p1", manifest: { links } }]]) });
  const withPreview = { ...(pictures as object), previewOf: () => ({ links: [link("preview")] }) } as never;
  const shown = (controller: never, shots: never) =>
    buildDetail(controller, tile, shots).model.webLinks?.links.map((one) => one.url);

  it("are the installed copy's own, read through the https-only parser, with no preview to ask", () => {
    const own = installedWith([link("own"), { label: "Bad", url: "http://plain.example/" }]);
    expect(shown(ctl(true, undefined, own), pictures)).toEqual(["https://own.example/"]);
    expect(shown(ctl(true, undefined, own), withPreview)).toEqual(["https://own.example/"]);
  });

  it("are the preview's before an install, or where the installed copy names none", () => {
    expect(shown(ctl(false), withPreview)).toEqual(["https://preview.example/"]);
    expect(shown(ctl(true, undefined, installedWith(undefined)), withPreview)).toEqual(["https://preview.example/"]);
    expect(buildDetail(ctl(false), tile, pictures).model.webLinks).toBeNull();
  });

  it("carry the address the desktop app would not open, to copy", () => {
    const refusing = ctl(false, undefined, { refusedLink: "https://preview.example/" });
    expect(buildDetail(refusing, tile, withPreview).model.webLinks?.refused).toContain("https://preview.example/");
    expect(buildDetail(ctl(false), tile, withPreview).model.webLinks?.refused).toBeUndefined();
  });
});
