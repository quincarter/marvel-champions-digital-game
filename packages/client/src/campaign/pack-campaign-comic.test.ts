/**
 * A pack campaign's comic pages (`story.comic`, #1227) as the client's `CampaignStory`: pages at the listed points
 * (before an issue's scenario, after its win, the end of the campaign), each with its credit, and nothing added for a
 * story or campaign that lists none.
 */
import { describe, expect, it } from "vitest";
import type { PackCampaign } from "@mc/mod-sdk";
import { resolveComicBeats, comicReaderViewOf } from "../view/comic-reader-model.js";
import { packComicOf, scenarioOpenerOf, storyOfPackCampaign } from "./pack-campaigns.js";

const NODES = ["one", "two", "three"];

const campaignWith = (story: unknown): PackCampaign =>
  ({
    id: "demo-box",
    name: "Demo Box",
    description: "A demo.",
    version: "1",
    record: { scenarioIds: NODES, campaignSetIds: [] },
    definition: {
      campaignId: "demo-box",
      version: "1",
      graph: {
        kind: "linear",
        nodes: NODES.map((id) => ({ id, label: id, scenario: { kind: "fixed", scenarioId: `scen-${id}` } })),
      },
    },
    ...(story === undefined ? {} : { story }),
  }) as unknown as PackCampaign;

const page = (file: string, extra: object = {}) => ({ file, width: 1000, height: 1500, ...extra });

describe("a pack campaign's story comic", () => {
  const campaign = campaignWith({
    blurb: "x",
    comic: [
      {
        at: { before: 1 },
        pages: [page("art/p1.webp", { credit: "FF #1 (Marvel, 1961) · Lee, Kirby" }), page("art/p2.webp")],
      },
      { at: { after: 2 }, pages: [page("art/p3.webp")] },
      { at: { before: 1 }, pages: [page("art/p4.webp")] },
      { at: { end: true }, pages: [page("art/p5.webp", { credit: "FF #100" }), page("art/p6.webp")] },
    ],
  });

  it("puts each group at its point, in the order listed", () => {
    const story = storyOfPackCampaign(campaign);
    const refs = (ids: readonly string[]) => ids.map((file) => ({ page: file, beatIndex: 0 }));
    expect(story.issues.find((issue) => issue.nodeId === "one")?.comicBeats).toEqual(
      refs(["art/p1.webp", "art/p2.webp", "art/p4.webp"]),
    );
    expect(story.issues.find((issue) => issue.nodeId === "two")?.aftermathBeats).toEqual(refs(["art/p3.webp"]));
    expect(story.issues.find((issue) => issue.nodeId === "two")?.comicBeats).toBeUndefined();
    expect(story.issues.find((issue) => issue.nodeId === "three")?.comicBeats).toBeUndefined();
    expect(story.finale.page).toBe("art/p5.webp");
    expect(story.finale.comicBeats).toEqual(refs(["art/p5.webp", "art/p6.webp"]));
    expect(story.pages?.map((p) => p.file)).toEqual([
      "art/p1.webp",
      "art/p2.webp",
      "art/p3.webp",
      "art/p4.webp",
      "art/p5.webp",
      "art/p6.webp",
    ]);
  });

  it("reads through the comic reader with each page's credit", () => {
    const story = storyOfPackCampaign(campaign);
    const steps = resolveComicBeats(story.pages!, story.issues[0]!.comicBeats!);
    expect(comicReaderViewOf(steps, 0, []).step.credit).toBe("FF #1 (Marvel, 1961) · Lee, Kirby");
    expect(comicReaderViewOf(steps, 1, []).step.credit).toBeNull();
    const view = comicReaderViewOf(steps, 2, []);
    expect(view.isLast).toBe(true);
    expect(view.step.page).toMatchObject({ file: "art/p4.webp", width: 1000, height: 1500, lettered: true });
    expect(view.step.panel).toEqual({ x: 0, y: 0, w: 1000, h: 1500 });
    // Shown whole, not panned across.
    expect(view.step.show).toEqual({ x: 0, y: 0, w: 1000, h: 1500 });
  });

  it("a pack without a comic changes nothing", () => {
    for (const bare of [campaignWith(undefined), campaignWith({ blurb: "x" })]) {
      const story = storyOfPackCampaign(bare);
      expect(packComicOf(bare)).toBeUndefined();
      expect(story.pages).toBeUndefined();
      expect("page" in story.finale).toBe(false);
      expect("comicBeats" in story.finale).toBe(false);
      for (const issue of story.issues) {
        expect("comicBeats" in issue).toBe(false);
        expect("aftermathBeats" in issue).toBe(false);
      }
    }
  });
});

describe("a pack scenario played one-off (#1276)", () => {
  const campaign = campaignWith({ blurb: "x", comic: [{ at: { before: 2 }, pages: [page("art/p1.webp")] }] });

  it("opens on the issue that plays it, when that issue has pages before it", () => {
    expect(scenarioOpenerOf([campaign], "scen-two")).toEqual({ campaignId: "demo-box", nodeId: "two" });
  });

  it("has no opener for a scenario whose issue shows no pages first, or that no campaign plays", () => {
    expect(scenarioOpenerOf([campaign], "scen-one")).toBeUndefined();
    expect(scenarioOpenerOf([campaign], "rhino")).toBeUndefined();
    expect(scenarioOpenerOf([campaignWith(undefined)], "scen-two")).toBeUndefined();
  });
});
