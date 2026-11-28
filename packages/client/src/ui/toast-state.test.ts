import { describe, expect, it } from "vitest";
import type { LineToast } from "@mc/ui";
import { allToasts, onToastsChange, pressToast, setToasts } from "./toast-state.js";

const line = (key: string, text: string): LineToast => ({
  key,
  variant: "line",
  box: { x: 0, y: 0, width: 0, height: 0 },
  alpha: 1,
  dx: 0,
  dy: 0,
  text,
});

describe("the toast state", () => {
  it("says nothing for a frame that changes nothing, and routes a press to the source that owns the toast", () => {
    let changes = 0;
    const stop = onToastsChange(() => (changes += 1));
    const pressed: string[] = [];
    setToasts("a", [line("a1", "one")], (key, action) => pressed.push(`${key}:${action}`));
    setToasts("a", [line("a1", "one")]);
    expect(changes).toBe(1);
    setToasts("b", [line("b1", "two")]);
    expect(allToasts().map((toast) => toast.key)).toEqual(["a1", "b1"]);
    pressToast("a1", "dismiss");
    pressToast("b1", "dismiss");
    expect(pressed).toEqual(["a1:dismiss"]);
    setToasts("a", []);
    setToasts("b", []);
    expect(allToasts()).toEqual([]);
    stop();
  });
});
