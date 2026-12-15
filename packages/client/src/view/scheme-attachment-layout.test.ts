import { describe, expect, test } from "vitest";
import {
  SCHEME_ATTACHMENT_MIN,
  SCHEME_METER_GAP,
  SCHEME_METER_OFFSET,
  SCHEME_TEXT_TOP,
  schemeAttachmentFree,
  schemeRowGrowth,
  schemeRowNeeded,
  schemeAttachmentReserve,
  schemeAttachmentRoom,
  schemeAttachmentStripsHeight,
} from "./scheme-attachment-layout.js";
import { MAIN_COMPACT_HEIGHT, MAIN_SCHEME_HEIGHT, schemeListLayout, SIDE_SCHEME_HEIGHT } from "./scheme-list-layout.js";

describe("scheme attachment room", () => {
  test("no attachments reserve nothing", () => {
    expect(schemeAttachmentReserve(0)).toBe(0);
    expect(schemeAttachmentRoom(0, 100)).toEqual({ kind: "none" });
  });

  test("one strip is 18px with no gap above it; two are 39px; more than two still draw two", () => {
    expect(schemeAttachmentStripsHeight(1)).toBe(18);
    expect(schemeAttachmentStripsHeight(2)).toBe(39);
    expect(schemeAttachmentStripsHeight(5)).toBe(39);
    expect(schemeAttachmentReserve(1)).toBe(21);
    expect(schemeAttachmentReserve(3)).toBe(42);
  });

  test("a row grown from its real base height has the room its strips need", () => {
    for (const attachments of [1, 2, 3]) {
      for (const [base, name] of [
        [SIDE_SCHEME_HEIGHT, "side"],
        [MAIN_SCHEME_HEIGHT, "main"],
        [MAIN_COMPACT_HEIGHT, "compact main"],
      ] as const) {
        for (const extras of [{}, { notes: 1 }, { ability: true }, { notes: 2, ability: true }]) {
          const needs = { attachments, ...extras };
          const row = base + schemeRowGrowth(base, needs);
          expect(
            schemeAttachmentFree(row, needs),
            `${name} ${attachments} ${JSON.stringify(extras)}`,
          ).toBeGreaterThanOrEqual(schemeAttachmentStripsHeight(attachments));
          expect(row).toBeGreaterThanOrEqual(60); // never the compact meter row, whose meter sits lower
        }
      }
    }
  });

  test("a normal side row grows to 84px for one strip and 105px for two; no attachments, no growth", () => {
    expect(SIDE_SCHEME_HEIGHT + schemeRowGrowth(SIDE_SCHEME_HEIGHT, { attachments: 1 })).toBe(84);
    expect(SIDE_SCHEME_HEIGHT + schemeRowGrowth(SIDE_SCHEME_HEIGHT, { attachments: 2 })).toBe(105);
    expect(schemeRowGrowth(SIDE_SCHEME_HEIGHT, { attachments: 0 })).toBe(0);
    expect(schemeRowNeeded({ attachments: 0, notes: 2 })).toBe(0);
    // A main row that is already tall enough does not grow.
    expect(schemeRowGrowth(150, { attachments: 1 })).toBe(0);
  });

  test("a short room still draws one shorter strip, and under the minimum the names go to the subtitle", () => {
    expect(schemeAttachmentRoom(2, 20)).toEqual({ kind: "strips", height: 20 });
    expect(schemeAttachmentRoom(2, SCHEME_ATTACHMENT_MIN)).toEqual({ kind: "strips", height: SCHEME_ATTACHMENT_MIN });
    expect(schemeAttachmentRoom(2, SCHEME_ATTACHMENT_MIN - 1)).toEqual({ kind: "subtitle" });
    expect(schemeAttachmentRoom(1, -4)).toEqual({ kind: "subtitle" });
  });
});

describe("scheme list with attachment reserves", () => {
  const panel = { x: 0, y: 0, width: 400, height: 600 };

  test("a side scheme with attachments is a taller row than its neighbours", () => {
    const grow = schemeRowGrowth(SIDE_SCHEME_HEIGHT, { attachments: 1 });
    const layout = schemeListLayout(panel, { mains: 1, sides: 2, tabbed: false, sideExtras: [grow, 0] });
    const [, first, second] = layout.rows;
    expect(first!.rect.height - second!.rect.height).toBe(grow);
    expect(second!.rect.height).toBeGreaterThanOrEqual(SIDE_SCHEME_HEIGHT);
    expect(second!.rect.y).toBe(first!.rect.y + first!.rect.height + 6);
  });

  test("scrolling rows keep their own heights", () => {
    const layout = schemeListLayout(
      { x: 0, y: 0, width: 400, height: 220 },
      { mains: 1, sides: 4, tabbed: false, sideExtras: [0, 21, 0, 42] },
    );
    expect(layout.scrolls).toBe(true);
    const sides = layout.rows.filter((row) => !row.pinned);
    expect(sides.map((row) => row.rect.height - SIDE_SCHEME_HEIGHT)).toEqual([0, 21, 0, 42]);
  });
});

describe("a compact main row", () => {
  test("is never shorter than its strips need, so Focused Defense does not fall back at 1280x720", () => {
    // One main and three sides in a panel where the 92px main does not fit but a compact one does.
    const panel = { x: 0, y: 0, width: 400, height: 280 };
    const input = { mains: 1, sides: 3, tabbed: false } as const;
    const plain = schemeListLayout(panel, input);
    expect(plain.scrolls).toBe(false);
    expect(plain.rows[0]!.rect.height).toBe(72);
    const mainMin = 80;
    const layout = schemeListLayout(panel, { ...input, mainMin });
    expect(layout.scrolls).toBe(false);
    expect(layout.rows[0]!.rect.height).toBe(mainMin);
  });

  test("the geometry shared with drawScheme adds up", () => {
    expect(SCHEME_TEXT_TOP).toBe(36);
    expect(SCHEME_METER_OFFSET + SCHEME_METER_GAP).toBe(30);
  });
});
