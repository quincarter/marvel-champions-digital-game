import { describe, expect, test } from "vitest";
import {
  SCHEME_ATTACHMENT_MIN,
  schemeAttachmentReserve,
  schemeAttachmentRoom,
  schemeAttachmentStripsHeight,
} from "./scheme-attachment-layout.js";
import { schemeListLayout, SIDE_SCHEME_HEIGHT } from "./scheme-list-layout.js";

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

  test("the reserve is enough: a row grown by it has room for its strips", () => {
    // A side row's free height under its subtitle is (grown height - 78) at the full meter; the row grown by the reserve
    // leaves room for every strip it asked for.
    expect(schemeAttachmentRoom(2, schemeAttachmentReserve(2))).toEqual({ kind: "strips", height: 39 });
    expect(schemeAttachmentRoom(1, 40)).toEqual({ kind: "strips", height: 18 });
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
    const layout = schemeListLayout(panel, {
      mains: 1,
      sides: 2,
      tabbed: false,
      sideExtras: [schemeAttachmentReserve(1), 0],
    });
    const [, first, second] = layout.rows;
    expect(first!.rect.height - second!.rect.height).toBe(schemeAttachmentReserve(1));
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
