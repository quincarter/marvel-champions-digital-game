import { expect, it } from "vitest";
import { badgeCoverFor, TEAM_UP_ART, teamUpArtFor } from "../../art/team-up-art.js";
import { pairModelsOf } from "./seats-table-model.js";

// This pair stands small in its picture, so its crop is far from the middle of the whole.
it("gives a pair's pill the pair's own crop, as its ring on the table has", () => {
  const names = ["Cindy Moon", "Peter Parker"] as const;
  const badge = teamUpArtFor(TEAM_UP_ART, names)!.badge!;
  const cover = badgeCoverFor(badge.key);
  expect(cover.zoom).toBeGreaterThan(1);
  const pair = { pair: { key: "pair", names }, seats: [1, 2], label: "Silk and Spider-Man" };
  const [model] = pairModelsOf({ pairs: [pair] } as unknown as Parameters<typeof pairModelsOf>[0]);
  expect(model!.picture).toEqual({ src: badge.url, cover });
});
