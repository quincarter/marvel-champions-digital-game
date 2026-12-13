import { describe, expect, it } from "vitest";
import { LAN_SUPPORT_ROWS, lanGuideUrl } from "./lan-support-table.js";

describe("LAN support table", () => {
  it("matches docs/lan-games.md row by row", () => {
    expect(LAN_SUPPORT_ROWS.map((row) => [row.platform, row.host, row.finds, row.joins])).toEqual([
      ["desktop", "yes", "yes", "yes"],
      ["android", "no", "yes", "yes"],
      ["ios", "no", "no", "untested"],
      ["chromium", "no", "no", "yes"],
      ["browser", "no", "no", "no"],
    ]);
  });

  it("only the desktop app hosts", () => {
    expect(LAN_SUPPORT_ROWS.filter((row) => row.host === "yes").map((row) => row.platform)).toEqual(["desktop"]);
  });

  it("links the guide in the player's language", () => {
    expect(lanGuideUrl("en")).toBe("https://docs.champions-digital-game.com/online/lan-games/");
    expect(lanGuideUrl("es")).toBe("https://docs.champions-digital-game.com/es/online/lan-games/");
    expect(lanGuideUrl("fr")).toBe("https://docs.champions-digital-game.com/online/lan-games/");
  });
});
