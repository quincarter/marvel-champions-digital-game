import { expect, it } from "vitest";
import { badgeCoverFor, TEAM_UP_ART, teamUpArtFor } from "../../../art/team-up-art.js";
import { pairModelOf } from "./page-model.js";

// This pair stands small in its picture, so its crop is far from the middle of the whole.
it("gives a pair's pill the pair's own crop, as its ring on the table has", () => {
  const names = ["Cindy Moon", "Peter Parker"] as const;
  const badge = teamUpArtFor(TEAM_UP_ART, names)!.badge!;
  const cover = badgeCoverFor(badge.key);
  expect(cover.zoom).toBeGreaterThan(1);
  const pair = { pair: { key: "pair", names }, seats: [1, 2], label: "Silk and Spider-Man" };
  const leases = { image: () => ({ src: "blob:badge" }) } as unknown as Parameters<typeof pairModelOf>[2];
  const model = pairModelOf(pair as unknown as Parameters<typeof pairModelOf>[0], false, leases);
  expect(model.picture).toEqual({ src: "blob:badge", cover });
});
