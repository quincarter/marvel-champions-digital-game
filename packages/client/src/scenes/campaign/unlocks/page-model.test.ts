/**
 * The unlock splash page model: the box's name and volume, every hero (open ones carry their card for the hover, locked ones their
 * hint), every scenario, the two rewards only when they are news, and the Continue label naming the first box.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("../briefing/pictures.js", () => ({
  heroFace: (_leases: unknown, id: string) => ({ src: `hero:${id}` }),
  sourcePicture: (_leases: unknown, source: unknown) => (source ? { src: "art" } : null),
}));
vi.mock("../../../ui/campaign-chrome.js", () => ({
  campaignCoverPicture: () => null,
  villainPicture: () => ({ key: "v" }),
}));
vi.mock("../../../campaign/campaign-service.js", () => ({ CAMPAIGN_RECORDS: { aoa: { scenarioIds: ["a", "b"] } } }));

const { unlocksPageModelOf } = await import("./page-model.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");

const splash = {
  finishedCampaignId: "next_evol",
  boxes: [{ campaignId: "aoa", name: "Age of Apocalypse", volume: 8 }],
  heroes: [
    { identityCardId: "bishop", name: "Bishop", open: true, hint: null },
    { identityCardId: "iceman", name: "Iceman", open: false, hint: "Beat Unus" },
  ],
  scenarios: [{ scenarioId: "unus", name: "Unus" }],
  expertOpened: true,
  points: 1500,
};

const input = (over: Partial<typeof splash> = {}, stage = 6) => ({
  frame: campaignFrameOf({ width: 1440, height: 900 }),
  leases: {} as never,
  splash: { ...splash, ...over },
  stage,
  reduced: false,
  glyphs: { primary: null },
});

describe("unlocksPageModelOf", () => {
  it("names the box with its volume and the Continue button after it", () => {
    const model = unlocksPageModelOf(input());
    expect(model.boxes).toMatchObject([{ key: "aoa", name: "Age of Apocalypse", volume: "Vol. 8" }]);
    expect(model.actions.continueLabel).toBe("Continue to Age of Apocalypse ▸");
    expect(model.actions.back).toBe("Back to the saga");
  });

  it("gives an open hero its card for the hover and a locked one its hint and no card", () => {
    const [open, locked] = unlocksPageModelOf(input()).heroes;
    expect(open).toMatchObject({ cardId: "bishop", open: true, hint: "" });
    expect(locked).toMatchObject({ cardId: "", open: false, hint: "Beat Unus" });
  });

  it("lists every scenario with its picture", () => {
    expect(unlocksPageModelOf(input()).scenarios).toEqual([{ key: "unus", name: "Unus", picture: { src: "art" } }]);
  });

  it("says Expert and the points only when they are news, the points with their grouping", () => {
    expect(unlocksPageModelOf(input()).rewards).toEqual({
      expert: "Expert campaign unlocked",
      points: "+1,500 champion points",
    });
    expect(unlocksPageModelOf(input({ expertOpened: false, points: 0 })).rewards).toEqual({
      expert: null,
      points: null,
    });
  });

  it("has no Continue button when the win opens no box, and carries the stage through", () => {
    const model = unlocksPageModelOf(input({ boxes: [] }, 3));
    expect(model.actions.continueLabel).toBeNull();
    expect(model.stage).toBe(3);
  });
});
