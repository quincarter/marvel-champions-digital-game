import { describe, expect, it } from "vitest";
import { chromeButton, onChromeChange, setChromeButton } from "./chrome-state.js";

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
});
