import { describe, expect, it } from "vitest";
import { campaignBetweenFixture } from "../../view/campaign-between-fixture.js";
import { campaignHeroFilter } from "./picker-data.js";

describe("campaignHeroFilter", () => {
  const room = campaignBetweenFixture();

  it("lists everything for the table deck", () => {
    expect(campaignHeroFilter(undefined, room, "s1")).toBeNull();
  });

  it("limits a plain deck edit to the seat's own hero", () => {
    expect(campaignHeroFilter({ edit: "deck" }, room, "s1")).toBe("01001a");
    expect(campaignHeroFilter({ edit: "deck" }, room, "nope")).toBeNull();
  });

  it("limits a switch to the offered identity", () => {
    expect(campaignHeroFilter({ edit: "switch", hero: "01010a" }, room, "s1")).toBe("01010a");
  });
});
