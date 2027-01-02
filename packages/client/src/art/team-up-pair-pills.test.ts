import { describe, expect, it } from "vitest";
import { pairModelOf } from "../scenes/campaign/roster/page-model.js";
import { pairModelsOf } from "../scenes/seats/seats-table-model.js";
import { badgeCoverFor, TEAM_UP_ART, teamUpArtFor } from "./team-up-art.js";

describe("the pair pills on the seats page and the campaign roster", () => {
  // This pair stands small in its picture, so its crop is far from the middle of the whole.
  const names = ["Cindy Moon", "Peter Parker"] as const;
  const badge = teamUpArtFor(TEAM_UP_ART, names)!.badge!;
  const pair = { pair: { key: "pair", names }, seats: [1, 2], label: "Silk and Spider-Man" };
  const cover = badgeCoverFor(badge.key);

  it("show the pair's own crop, as its ring on the table does", () => {
    expect(cover.zoom).toBeGreaterThan(1);
    const [seats] = pairModelsOf({ pairs: [pair] } as unknown as Parameters<typeof pairModelsOf>[0]);
    expect(seats!.picture).toEqual({ src: badge.url, cover });
    const leases = { image: () => ({ src: "blob:badge" }) } as unknown as Parameters<typeof pairModelOf>[2];
    const roster = pairModelOf(pair as unknown as Parameters<typeof pairModelOf>[0], false, leases);
    expect(roster.picture).toEqual({ src: "blob:badge", cover });
  });
});
