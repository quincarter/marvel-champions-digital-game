import { describe, expect, test, vi } from "vitest";

vi.mock("../../../art/campaign-art.js", () => ({
  CAMPAIGN_ART: {},
  campaignStoryArtFor: (_: unknown, campaignId: string, name: string) => ({ name: `story:${campaignId}/${name}` }),
}));
vi.mock("../../../ui/campaign-chrome.js", () => ({
  campaignPagePicture: (campaignId: string, name: string) => ({ name: `page:${campaignId}/${name}` }),
}));

vi.mock("../../../campaign/box-art.js", () => ({
  campaignBoxArt: (campaignId: string, scenarioId?: string) => ({ name: `box:${campaignId}/${scenarioId}` }),
}));

const { storyPagesOf } = await import("../../../campaign/story-pages/index.js");
const { issueStoryFor, storyFor } = await import("../../../campaign/story.js");
const { heroModelOf } = await import("./hero-model.js");

const leases = { image: (source: { name: string } | null) => ({ src: source?.name ?? null }) } as never;

describe("the picture that heads the Briefing", () => {
  test("never comes from a story page told at another moment than before its issue", () => {
    let seen = 0;
    for (const campaignId of ["trors", "gmw", "mts", "sm", "mut_gen", "next_evol", "aoa", "aos", "mojo"]) {
      const pages = storyPagesOf(campaignId);
      for (const page of pages) {
        if (page.moment.kind !== "before") continue;
        const nodeId = page.moment.scenarioId;
        const { picture } = heroModelOf(campaignId, issueStoryFor(campaignId, nodeId), 1, leases);
        if (!picture?.src?.startsWith("story:")) continue;
        seen++;
        const told = pages
          .filter((other) => other.moment.kind === "before" && other.moment.scenarioId === nodeId)
          .flatMap((other) => other.pictures.map((each) => `story:${campaignId}/${each.name}`));
        expect(told, `${campaignId} ${nodeId}`).toContain(picture.src);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  test("an issue headed by a comic page gets the page its own telling opens on", () => {
    let seen = 0;
    for (const campaignId of ["trors", "gmw", "mts", "sm", "mut_gen", "next_evol", "aoa", "aos", "mojo"]) {
      for (const issue of storyFor(campaignId)?.issues ?? []) {
        const { picture } = heroModelOf(campaignId, issue, 1, leases);
        const beat = issue.comicBeats?.[0];
        if (!beat || !picture?.src?.startsWith("page:")) continue;
        seen++;
        expect(picture.src, `${campaignId} ${issue.nodeId}`).toBe(`page:${campaignId}/${beat.page}`);
      }
    }
    expect(seen).toBeGreaterThan(20);
  });

  test("an issue with no picture of its own gets the box's, with its own villain and not the last one to fall back on", () => {
    const issue = { nodeId: "demo-first", title: "Demo", opener: [] } as never;
    expect(heroModelOf("demo-campaign", issue, 1, leases).picture?.src).toBe("box:demo-campaign/demo-first");
  });
});
