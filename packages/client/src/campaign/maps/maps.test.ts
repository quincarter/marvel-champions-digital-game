/** Every campaign's map (#1688) against the campaign it maps: what it names exists, and what the map assumes of it holds. */
import { describe, expect, it } from "vitest";
import { campaignDefinitionIn } from "../pack-campaigns.js";
import { storyFor } from "../story.js";
import { CAMPAIGN_MAPS } from "./index.js";

/** The log fields a place can put into words (`view/campaign-map-model.ts`). */
const SAYABLE = ["number", "cardList", "cardRef", "cardState", "strikeList"];

describe.each(Object.entries(CAMPAIGN_MAPS))("the %s map", (campaignId, map) => {
  const definition = campaignDefinitionIn(campaignId)!;

  it("has a place for every issue, in the order they are played", () => {
    const issues = map.places.flatMap((place) => (place.kind === "issue" ? [place.nodeId] : []));
    const nodes = definition.graph.nodes.map((node) => node.id as string);
    // Where the players choose the order, the map only has to hold them all.
    if (definition.graph.kind === "choice") expect([...issues].sort()).toEqual([...nodes].sort());
    else expect(issues).toEqual(nodes);
  });

  it("remembers only log fields it can put into words", () => {
    const typeOf = (id: string) => definition.logFields.find((candidate) => candidate.id === id)?.type;
    for (const { field, is, option, turnedSince } of map.memories) {
      const type = typeOf(field);
      if (turnedSince !== undefined)
        expect([type?.kind, typeOf(turnedSince)?.kind], field).toEqual(["cardState", "cardState"]);
      if (option !== undefined) {
        expect(type?.kind === "choice" ? type.options : [], field).toContain(option);
        continue;
      }
      const kind = type?.kind;
      expect(is === undefined ? SAYABLE : ["flag"], field).toContain(kind);
    }
  });

  it("looks through every porthole at a part of one of its story's pages", () => {
    const pages = storyFor(campaignId)?.pages ?? [];
    for (const place of map.places) {
      if (place.kind !== "issue") continue;
      const { file, x, y, size } = place.window;
      const page = pages.find((candidate) => candidate.file === file);
      expect(page, file).toBeDefined();
      expect(Math.min(x, y), file).toBeGreaterThanOrEqual(0);
      expect(x + size, file).toBeLessThanOrEqual(page!.width);
      expect(y + size, file).toBeLessThanOrEqual(page!.height);
    }
  });

  it("stops at the Market only before an issue whose setup asks it first, so any other question means it is over", () => {
    for (const place of map.places) {
      if (place.kind !== "market") continue;
      const node = definition.graph.nodes.find((candidate) => candidate.id === place.before);
      expect(node?.setup[0]?.id, place.before).toMatch(/\.setup\.market$/);
    }
  });
});
