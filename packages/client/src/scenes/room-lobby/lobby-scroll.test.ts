import { describe, expect, test } from "vitest";
import { PendingTabVisit, placeOf, restoreTop } from "./lobby-scroll.js";

const list = (scrollTop: number, clientHeight = 100, scrollHeight = 500) => ({ scrollTop, clientHeight, scrollHeight });

describe("lobby tab scroll policy", () => {
  test("a chat left at its end returns at the end even though a message arrived", () => {
    const place = placeOf(list(400));
    expect(place.atEnd).toBe(true);
    expect(restoreTop("chat", place)).toBeNull();
  });

  test("a chat left higher up returns to its offset, and new chat does not move it", () => {
    const place = placeOf(list(120));
    expect(place).toEqual({ top: 120, atEnd: false });
    expect(restoreTop("chat", place)).toBe(120);
  });

  test("seats and settings always return to their offset, and a tab never left has none to restore", () => {
    expect(restoreTop("seats", placeOf(list(400)))).toBe(400);
    expect(restoreTop("settings", placeOf(list(0)))).toBe(0);
    expect(restoreTop("chat", undefined)).toBeNull();
  });
});

describe("a tab switch's pending visit", () => {
  test("survives a render turn that was superseded and is taken once by the next that completes", () => {
    const visit = new PendingTabVisit();
    visit.request("chat", "chat-field");
    // The turn the switch began was replaced by a room update before it settled: it never took the visit. The next one does.
    expect(visit.take("chat")).toEqual({ tab: "chat", focusKey: "chat-field" });
    expect(visit.take("chat")).toBeNull();
  });

  test("a newer switch replaces an unmet one, and a visit for a tab no longer shown is dropped", () => {
    const visit = new PendingTabVisit();
    visit.request("chat", "chat-field");
    visit.request("settings");
    expect(visit.take("settings")).toEqual({ tab: "settings", focusKey: undefined });
    visit.request("chat");
    expect(visit.take("seats")).toBeNull();
    expect(visit.take("chat")).toBeNull();
  });
});
