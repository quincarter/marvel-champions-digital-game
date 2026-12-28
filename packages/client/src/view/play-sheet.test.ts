import { describe, expect, it } from "vitest";
import { campaignForSide, playGroupFor } from "./play-sheet-cards.js";
import type { CharacterPanel } from "./board-model.js";
import type { PendingChoice, PlayerId } from "@mc/engine";
import {
  boardQuestion,
  choiceNeedsPlaySheet,
  isInPlayPick,
  playSheetActions,
  playSheetMayOpen,
  outOfSight,
  playSheetColumns,
  playSheetGrid,
  playSheetHeader,
  playSheetScrollFor,
  playSheetSections,
  type PlaySheetCard,
  setPlaySheetState,
} from "./play-sheet.js";
import { villainPresentationFor } from "./villain-dock.js";
import { choiceBackOutOf, LOCAL_BACK_OUT } from "./choice-back-out.js";
import type { Rect } from "./layout.js";

/** The design's very full table: 4 allies, 14 upgrades, 7 supports, every third one used. */
const cards: readonly PlaySheetCard[] = [
  ...Array.from({ length: 4 }, (_, i) => ({ id: `a${i}`, group: "ally" as const, ready: true })),
  ...Array.from({ length: 7 }, (_, i) => ({ id: `s${i}`, group: "support" as const, ready: i % 3 !== 2 })),
  ...Array.from({ length: 14 }, (_, i) => ({ id: `u${i}`, group: "upgrade" as const, ready: i % 3 !== 2 })),
];

describe("the sheet of cards in play", () => {
  it("lists every card under its group, and Ready only keeps the group's counts", () => {
    const all = playSheetSections(cards);
    expect(all.map((s) => [s.group, s.total, s.ids.length])).toEqual([
      ["ally", 4, 4],
      ["upgrade", 14, 14],
      ["support", 7, 7],
    ]);
    const ready = playSheetSections(cards, { readyOnly: true });
    expect(ready.map((s) => [s.total, s.ready, s.ids.length])).toEqual([
      [4, 4, 4],
      [14, 10, 10],
      [7, 5, 5],
    ]);
  });

  it("shows only the offered cards on a pick", () => {
    const only = new Set(["s1", "u3"]);
    expect(playSheetSections(cards, { only }).flatMap((s) => s.ids)).toEqual(["u3", "s1"]);
  });

  const windows: readonly [string, Rect, "phone" | "tabletPortrait" | "tabletLandscape" | "desktop"][] = [
    ["desktop", { x: 24, y: 450, width: 1392, height: 450 }, "desktop"],
    ["tablet", { x: 12, y: 420, width: 1156, height: 330 }, "tabletLandscape"],
    ["upright tablet", { x: 8, y: 620, width: 804, height: 560 }, "tabletPortrait"],
    ["phone", { x: 0, y: 300, width: 375, height: 367 }, "phone"],
    ["short and narrow", { x: 300, y: 200, width: 420, height: 200 }, "desktop"],
  ];

  it.each(windows)("lays 25 cards inside the %s window with none overlapping", (_name, view, formFactor) => {
    const grid = playSheetGrid(view, playSheetColumns(formFactor, view.width), playSheetSections(cards));
    expect(grid.cells).toHaveLength(25);
    for (const { rect } of grid.cells) {
      expect(rect.x).toBeGreaterThanOrEqual(view.x);
      expect(rect.x + rect.width).toBeLessThanOrEqual(view.x + view.width);
      // A whole card fits the window, however short it is.
      expect(rect.height).toBeLessThanOrEqual(view.height);
      expect(rect.y + rect.height).toBeLessThanOrEqual(grid.height);
    }
    for (const [at, one] of grid.cells.entries()) {
      for (const other of grid.cells.slice(at + 1)) {
        const apart =
          one.rect.x + one.rect.width <= other.rect.x ||
          other.rect.x + other.rect.width <= one.rect.x ||
          one.rect.y + one.rect.height <= other.rect.y ||
          other.rect.y + other.rect.height <= one.rect.y;
        expect(apart).toBe(true);
      }
    }
  });

  it("has 6 across on a tablet and 3 on a phone", () => {
    expect(playSheetColumns("tabletPortrait", 804)).toBe(6);
    // A sheet over one side of a sideways tablet: 3 would leave one row on screen.
    expect(playSheetColumns("tabletLandscape", 558)).toBe(5);
    expect(playSheetColumns("tabletLandscape", 300)).toBe(3);
    expect(playSheetColumns("phone", 375)).toBe(3);
  });

  it("opens on the group pressed", () => {
    const view = { x: 0, y: 0, width: 804, height: 560 };
    const grid = playSheetGrid(view, 6, playSheetSections(cards));
    expect(playSheetScrollFor(grid, "ally")).toBe(0);
    const at = grid.headings.find((h) => h.section.group === "support")!;
    expect(playSheetScrollFor(grid, "support")).toBe(at.rect.y);
  });

  it.each([375, 420, 804, 1392])("keeps the header's buttons inside a sheet %i wide", (width) => {
    const rect = { x: 0, y: 100, width, height: 500 };
    const header = playSheetHeader(rect, [128, 128, 108]);
    for (const button of header.buttons) {
      expect(button.x).toBeGreaterThanOrEqual(0);
      expect(button.x + button.width).toBeLessThanOrEqual(width);
      const clearOfTitle =
        button.y >= header.title.y + header.title.height || button.x >= header.title.x + header.title.width;
      expect(clearOfTitle).toBe(true);
      expect(button.y + button.height).toBeLessThanOrEqual(rect.y + header.height);
    }
  });
});

describe("whether a choice needs the sheet", () => {
  const spot = (x: number, width = 100): Rect => ({ x, y: 0, width, height: 140 });
  const card = (id: string, ownPlace = true) => ({ id, ownPlace });

  it("counts a card with no spot, and one scrolled mostly away", () => {
    expect(outOfSight(card("a"), new Map())).toBe(true);
    expect(outOfSight(card("a"), new Map([["a", spot(0, 40)]]))).toBe(true);
  });

  it("does not count a copy under a stack, or an attachment's narrow edge", () => {
    expect(outOfSight(card("a"), new Map([["a", spot(0)]]))).toBe(false);
    expect(outOfSight(card("a", false), new Map([["a", spot(0, 43)]]))).toBe(false);
  });

  it("is only for picks whose every answer is a card in play", () => {
    const option = (instanceId: string) => ({ optionId: instanceId, label: "", ref: { kind: "card", instanceId } });
    const ask = (kind: string, ids: string[]) =>
      ({ prompt: { kind }, options: ids.map(option) }) as unknown as Parameters<typeof choiceNeedsPlaySheet>[0];
    const seen = [card("a")];
    expect(choiceNeedsPlaySheet(ask("chooseTarget", ["a"]), seen, new Map())).toBe(true);
    // A hand card among them: the decision sheet shows it whole.
    expect(choiceNeedsPlaySheet(ask("chooseTarget", ["a", "hand"]), seen, new Map())).toBe(false);
    expect(choiceNeedsPlaySheet(ask("orderCards", ["a"]), seen, new Map())).toBe(false);
  });
});

describe("a villain phase while the sheet asks", () => {
  // Beside the table it would leave the villain and schemes no room above the sheet.
  it("does not stand beside the table, and does again once the question is gone", () => {
    const beside = () =>
      villainPresentationFor({ size: { width: 1440, height: 900 }, dockTable: true, recap: false, peeking: false });
    expect(beside()).toBe("rail");
    setPlaySheetState({ open: true, peeking: false, answering: true });
    expect(beside()).toBe("full");
    setPlaySheetState({ open: false, peeking: false, answering: false });
    expect(beside()).toBe("rail");
  });
});

const me = "p1" as PlayerId;
const ask = (kind: string, ids: readonly string[] = ["a0"]): PendingChoice =>
  ({
    choiceId: "c1",
    playerId: me,
    prompt: { kind },
    options: ids.map((id) => ({ optionId: id, label: id, ref: { kind: "card", instanceId: id } })),
    minSelections: 1,
    maxSelections: 1,
  }) as unknown as PendingChoice;

const table = { replay: false, leaving: false, heldElsewhere: false, villainPhaseOpen: false };

describe("when a decision is a question for the sheet", () => {
  const pending = ask("chooseTarget");
  const asked = { pending, local: null };
  const opens = (hold: typeof table, openedFor: string | null = null): boolean =>
    playSheetMayOpen({ question: boardQuestion(hold, asked), guided: false, answering: false, openedFor });

  it("is one in the villain phase, though that holds the table read-only", () => {
    expect(boardQuestion({ ...table, villainPhaseOpen: true }, asked)).toBe(pending);
    expect(opens({ ...table, villainPhaseOpen: true })).toBe(true);
  });

  it("is not one in a replay, while leaving a seat, or while another seat decides", () => {
    for (const reason of ["replay", "leaving", "heldElsewhere"] as const) {
      expect(boardQuestion({ ...table, [reason]: true }, asked)).toBeNull();
      expect(opens({ ...table, [reason]: true })).toBe(false);
    }
  });

  it("keeps the Board's own question, which is always this device's", () => {
    const local = ask("chooseCostCards");
    expect(boardQuestion({ ...table, heldElsewhere: true }, { pending: null, local })).toBe(local);
  });

  it("opens once for a decision, and not over a lesson", () => {
    const key = "c1|p1|chooseTarget|a0";
    expect(opens(table, key)).toBe(false);
    expect(playSheetMayOpen({ question: pending, guided: true, answering: false, openedFor: null })).toBe(false);
  });

  it("covers the forced discards, not the prompts that offer something else", () => {
    const inPlay = new Set(["a0"]);
    for (const kind of ["discardOverAllyLimit", "discardRestricted", "chooseCostCards", "chooseAttachmentTarget"])
      expect(isInPlayPick(ask(kind), inPlay)).toBe(true);
    for (const kind of ["declareDefender", "orderSpecials", "assignIndirectDamage", "payForCard"])
      expect(isInPlayPick(ask(kind), inPlay)).toBe(false);
  });
});

describe("what the sheet offers", () => {
  const trail = [{ playerId: me, command: { type: "playCard", playerId: me } as never, events: [] }];
  const wayOut = (noRewind: boolean, local = false) =>
    choiceBackOutOf({ local, trail, choice: ask("chooseTarget"), perspectiveId: me, noRewind });

  it("offers Back out on an engine choice the player's own card opened", () => {
    expect(wayOut(false)).toEqual({ target: 0, nevermind: false });
    expect(playSheetActions({ backOut: wayOut(false) })).toEqual(["confirm", "peek", "backOut"]);
  });

  it("offers none where nothing can be taken back, and always on the Board's own question", () => {
    expect(playSheetActions({ backOut: wayOut(true) })).toEqual(["confirm", "peek"]);
    expect(wayOut(true, true)).toEqual({ target: LOCAL_BACK_OUT, nevermind: false });
  });

  it("offers Ready only and Close when nothing is asked", () => {
    expect(playSheetActions(null)).toEqual(["readyOnly", "close"]);
  });
});

describe("playGroupFor", () => {
  it("keeps the campaign's cards apart from the ones you played, but its allies with the allies", () => {
    expect(playGroupFor({ cardType: "upgrade", hp: null })).toBe("upgrade");
    expect(playGroupFor({ cardType: "upgrade", hp: null, campaign: true })).toBe("campaign");
    expect(playGroupFor({ cardType: "ally", hp: { remaining: 2, max: 2 } as never, campaign: true })).toBe("ally");
  });
});

describe("the campaign cards for the hero's side", () => {
  it("are the campaign's alone, and none where the play area draws picture tiles, which keeps them all", () => {
    const won = { cardType: "upgrade", hp: null, campaign: true } as CharacterPanel;
    const played = { cardType: "upgrade", hp: null } as CharacterPanel;
    const table = { myPlayArea: [played, won] };
    expect(campaignForSide(table, {})).toEqual([won]);
    expect(campaignForSide(table, { pictureTiles: true })).toEqual([]);
  });
});
