import { describe, expect, it } from "vitest";
import { SAVE_SCHEMA, type SaveMeta } from "../../engine/game-storage.js";
import type { PastGameRow } from "../../view/past-games-model.js";
import { dayBefore, dayOf, newRemoval, removableRowsOf, removalModelOf, removalSavesOf } from "./past-games-removal.js";

const at = (y: number, m: number, d: number): number => new Date(y, m - 1, d, 12).getTime();

const rowOf = (
  id: string,
  createdAt: number,
  platform: string | null,
  status: SaveMeta["status"] = "won",
): PastGameRow =>
  ({
    id,
    save: {
      id,
      schema: SAVE_SCHEMA,
      createdAt,
      updatedAt: createdAt,
      status,
      outcome: null,
      ...(platform ? { lastPlayedOn: { platform } } : {}),
    },
  }) as unknown as PastGameRow;

const rows = [
  rowOf("a", at(2026, 11, 1), "windows"),
  rowOf("b", at(2026, 11, 20), "android", "lost"),
  rowOf("c", at(2026, 12, 5), "windows"),
];

describe("past games removal", () => {
  it("one game's sheet is the question for that game, and asks nothing else", () => {
    const model = removalModelOf(newRemoval("one", "b"), rows);
    expect(model).toMatchObject({ mode: "one", groups: [], dates: null, preview: "", confirmDisabled: false });
    expect(removalSavesOf(newRemoval("one", "b"), rows).map((save) => save.id)).toEqual(["b"]);
    // A game that has gone (synced away) leaves nothing to confirm.
    expect(removalModelOf(newRemoval("one", "zzz"), rows).confirmDisabled).toBe(true);
  });

  it("several asks for a filter first: no preview count and Remove dimmed", () => {
    const model = removalModelOf(newRemoval("many"), rows);
    expect(model.preview).toBe("Choose a platform, a device or a date to see which games it would remove.");
    expect(model.confirmDisabled).toBe(true);
    expect(model.groups.map((group) => [group.id, group.chips.map((chip) => [chip.value, chip.count])])).toEqual([
      [
        "platform",
        [
          ["windows", 2],
          ["android", 1],
        ],
      ],
    ]);
  });

  it("the preview counts the games and the wins the filters pick, live", () => {
    const removal = newRemoval("many");
    removal.platforms.add("windows");
    let model = removalModelOf(removal, rows);
    expect(model.preview).toBe("2 games, 2 wins");
    expect(model.confirmLabel).toBe("Remove 2 games");
    expect(model.confirmDisabled).toBe(false);
    expect(model.groups[0]!.chips.find((chip) => chip.value === "windows")!.selected).toBe(true);
    removal.to = "2026-11-10";
    model = removalModelOf(removal, rows);
    expect(model.preview).toBe("1 game, 1 win");
    expect(model.confirmLabel).toBe("Remove 1 game");
    removal.from = "2027-01-01";
    model = removalModelOf(removal, rows);
    expect(model.preview).toBe("No games match.");
    expect(model.confirmDisabled).toBe(true);
  });

  it("a busy removal cannot be confirmed again", () => {
    const removal = newRemoval("many");
    removal.devices.add("x");
    removal.platforms.add("windows");
    removal.busy = true;
    expect(removalModelOf(removal, rows)).toMatchObject({ busy: true, confirmDisabled: true });
  });

  it("the days are local calendar days, and a preset counts back from now", () => {
    expect(dayOf(new Date(2026, 11, 9, 23, 59).getTime())).toBe("2026-12-09");
    expect(dayBefore(new Date(2026, 11, 9, 12).getTime(), 30)).toBe("2026-11-09");
    expect(dayBefore(new Date(2026, 0, 5, 12).getTime(), 365)).toBe("2025-01-05");
  });

  it("a campaign game outside every campaign log is not removable; a folded one, or one of no campaign, is", () => {
    const game = (id: string, campaignId: string | null): PastGameRow =>
      ({ id, save: { ...rowOf(id, 1, null).save, campaignId, outcome: { result: "win" } } }) as unknown as PastGameRow;
    const listed = [game("plain", null), game("open", "c1"), game("done", "c1")];
    expect(removableRowsOf(listed, new Set(["done"])).map((row) => row.id)).toEqual(["plain", "done"]);
    // Logs not read yet: no campaign game is offered.
    expect(removableRowsOf(listed, null).map((row) => row.id)).toEqual(["plain"]);
  });

  it("the one-game sheet has its own keep button, the several-games sheet the plural", () => {
    expect(removalModelOf(newRemoval("one", "a"), rows).cancelLabel).toBe("Keep it");
    expect(removalModelOf(newRemoval("many"), rows).cancelLabel).toBe("Keep them");
  });
});
