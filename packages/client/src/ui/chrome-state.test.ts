import { describe, expect, it } from "vitest";
import {
  chromeButton,
  chromeQuiet,
  clearChromeBar,
  onChromeChange,
  setChromeButton,
  setChromeHost,
  setQuietBar,
} from "./chrome-state.js";
import { askingStripOf, setAskingStrip } from "./music-slot.js";
import { reportSlots, setReportSlot } from "./report-slot.js";

describe("the chrome state", () => {
  it("starts hidden and says when a button moves, not when it is published again unchanged", () => {
    expect(chromeButton("report").rect).toBeNull();
    let changes = 0;
    const stop = onChromeChange(() => (changes += 1));
    const box = { x: 1, y: 2, width: 3, height: 4 };
    setChromeButton("report", { rect: box, lit: false });
    setChromeButton("report", { rect: { ...box }, lit: false });
    expect(changes).toBe(1);
    setChromeButton("report", { rect: box, lit: true });
    expect(changes).toBe(2);
    setChromeButton("report", { rect: null, lit: false });
    expect(changes).toBe(3);
    stop();
  });

  it("forgets a bar whole, so a screen without one never gets the last bar's buttons or their look", () => {
    setReportSlot("SetupDeal", { x: 1, y: 2, width: 3, height: 4 });
    setQuietBar("SetupDeal", true);
    setAskingStrip("SetupDeal", { x: 1, y: 2, width: 3, height: 4 });
    clearChromeBar("SetupDeal");
    expect(askingStripOf("SetupDeal")).toBeNull();
    expect(reportSlots().has("SetupDeal")).toBe(false);
    setChromeHost("SetupDeal");
    expect(chromeQuiet()).toBe(false);
  });
});
