import { describe, expect, it, vi } from "vitest";
import { buildDetail } from "./detail.js";

const gear = vi.hoisted(() => ({ of: vi.fn((id: string) => ({ pack: id, label: "Mod settings" })) }));
vi.mock("./settings-sheet.js", () => ({ gearOf: gear.of }));
vi.mock("../../view/mod-store-box-set.js", () => ({
  contentsParagraphOf: vi.fn(),
  includedPacksOf: () => [],
  requiredPacksOf: () => [],
}));
vi.mock("@mc/content", () => ({ parsePackAchievements: () => [], parsePackLinks: () => [] }));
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
vi.mock("../../view/mod-store-model.js", () => ({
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
vi.mock("../../view/mod-store-detail-model.js", () => ({
  galleryHeadingOf: vi.fn(),
  packBodyOf: () => "",
  packLinksOf: () => null,
  packStatusOf: () => ({ kind: "none" }),
  packTitleOf: () => ({}),
  packWebLinksOf: () => null,
}));
vi.mock("./pictures.js", () => ({ ruleCardsOf: () => [], ruleFacesOf: () => [] }));

const ctl = (installed: boolean) =>
  ({
    index: undefined,
    installed: new Map(installed ? [["p1", { manifest: {} }]] : []),
    installStateFor: () => undefined,
    pageBusy: () => false,
    failedIds: () => new Set(),
    tilesOf: () => [],
    context: () => ({}),
    error: null,
    confirmingRemove: false,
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
