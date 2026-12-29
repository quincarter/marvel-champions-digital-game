import { describe, expect, test } from "vitest";
import { hit } from "../tokens.js";
import { askedBoxRect, askedFoot, askedFrame, endShownWith, pickCorner } from "./asked-box-layout.js";

const desktop = { width: 1210, height: 756 };
const corner = { x: 920, y: 620, width: 290, height: 136 };

describe("where the box beside the asking card stands", () => {
  test("it keeps the prompt box's bottom and right edges and is wide enough to read", () => {
    const frame = askedFrame({ corner, foot: false, top: 40 }, desktop);
    expect(frame.x + frame.width).toBe(1210);
    expect(frame.width).toBeGreaterThanOrEqual(400);
    expect(frame.bottom).toBe(756);
    expect(frame.column).toBe(true);
  });

  test("a prompt box as wide as the screen stays so", () => {
    const across = { x: 0, y: 900, width: 768, height: 124 };
    const frame = askedFrame({ corner: across, foot: false, top: 40 }, { width: 768, height: 1024 });
    expect(frame).toMatchObject({ x: 0, width: 768 });
  });

  test("long content is capped under the title bar and scrolls inside", () => {
    const frame = askedFrame({ corner, foot: false, top: 40 }, desktop);
    const { rect, scroll } = askedBoxRect(frame, 2000, hit.target);
    expect(rect.y).toBeGreaterThanOrEqual(40);
    expect(rect.y + rect.height).toBe(756);
    expect(scroll.height).toBeLessThan(2000);
    expect(scroll.y + scroll.height).toBeLessThanOrEqual(rect.y + rect.height - hit.target);
  });

  test("a phone's box runs the foot's width and leaves the top of the table in view", () => {
    const phone = { width: 375, height: 667 };
    const frame = askedFrame({ corner: { x: 0, y: 600, width: 375, height: 67 }, foot: true, top: 40 }, phone);
    expect(frame.width).toBe(375);
    expect(frame.maxHeight).toBeLessThan(phone.height * 0.65);
  });

  test("the buttons at the foot keep a press area's height and take two rows when they must", () => {
    const one = askedFoot(0, 400, 3);
    expect(one.height).toBe(hit.target);
    const two = askedFoot(0, 240, 3);
    expect(two.height).toBeGreaterThan(hit.target);
    for (const rect of two.rects) {
      expect(rect.height).toBeGreaterThanOrEqual(hit.target);
      expect(rect.x + rect.width).toBeLessThanOrEqual(240);
    }
  });

  test("it stands left of what the layout keeps to be read", () => {
    const keepClear = { x: 960, y: 420, width: 240, height: 190 };
    const frame = askedFrame({ corner, foot: false, top: 40, keepClear }, desktop);
    expect(frame.x + frame.width).toBeLessThanOrEqual(keepClear.x);
    expect(frame.width).toBeGreaterThanOrEqual(400);
  });

  test("a pick on the table keeps the prompt box's reach and leaves more of the table in view", () => {
    const reaching = { ...corner, reach: 300 };
    const { corner: at, cap } = pickCorner({ corner: reaching, foot: false, top: 40 }, desktop);
    expect(at.reach).toBe(300);
    expect(at.y + at.height).toBe(756);
    expect(at.width).toBeGreaterThanOrEqual(400);
    expect(cap).toBeLessThan(askedFrame({ corner, foot: false, top: 40 }, desktop).maxHeight);
  });

  test("the first stop shows a scrolled box's top and the last its end, wherever the asking card comes", () => {
    const route = ["option:a", "option:b", "decline", "asker"];
    expect(route.map((key) => endShownWith(route, key, "asker"))).toEqual(["top", null, "end", "top"]);
    expect(endShownWith(["asker", "confirm"], "confirm", "asker")).toBe("end");
  });

  test("a screen with little height gives the box all but the title bar", () => {
    const sideways = { width: 860, height: 360 };
    const frame = askedFrame({ corner: { x: 0, y: 300, width: 860, height: 60 }, foot: true, top: 45 }, sideways);
    expect(frame.short).toBe(true);
    expect(frame.maxHeight).toBeGreaterThanOrEqual(300);
    expect(frame.bottom - frame.maxHeight).toBeGreaterThanOrEqual(45);
  });
});
