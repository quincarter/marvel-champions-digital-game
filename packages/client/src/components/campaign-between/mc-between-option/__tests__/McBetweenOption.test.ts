// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, option, wordsOf } from "../../test-support.js";
import "../mc-between-option.js";
import { McBetweenOptionStyles } from "../mc-between-option.styles.js";
import type { McBetweenOption } from "../McBetweenOption.js";

afterEach(() => document.body.replaceChildren());

const pressed = (el: Element): unknown[] => {
  const seen: unknown[] = [];
  el.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent<{ action: unknown }>).detail.action));
  return seen;
};

describe("mc-between-option", () => {
  it("raises a pick on a tap and an inspect on a hold, and a card's picture opens the hover popover", async () => {
    const el = await mount<McBetweenOption>("mc-between-option", { model: option });
    expect(wordsOf(el)).toContain("SHIELD GEAR");
    expect(find(el, "mc-card-art[hover-only]")?.getAttribute("card-id")).toBe("27040");
    const seen = pressed(el);
    el.press();
    el.inspect();
    expect(seen).toEqual([
      { type: "pick", key: "reward:1", id: "27040" },
      { type: "inspect", cardId: "27040" },
    ]);
  });

  it("says a chosen option in words and cannot be pressed when it is read-only, though a card can still be inspected", async () => {
    const el = await mount<McBetweenOption>("mc-between-option", {
      model: { ...option, chosen: true, tag: "Picked", pickable: false, action: "none" },
    });
    expect(wordsOf(el)).toContain("PICKED");
    expect(el.hasAttribute("chosen")).toBe(true);
    expect(el.disabled).toBe(true);
    const seen = pressed(el);
    el.press();
    el.inspect();
    expect(seen).toEqual([{ type: "inspect", cardId: "27040" }]);
  });

  it("flips an optional reward: a press asks for the opposite of what is in the deck now", async () => {
    const el = await mount<McBetweenOption>("mc-between-option", {
      model: { ...option, action: "reward", seat: "s3", included: true, chosen: true },
    });
    const seen = pressed(el);
    el.press();
    expect(seen).toEqual([{ type: "reward", seat: "s3", cardId: "27040", included: false }]);
  });

  it("shows a plain answer with no picture, and keeps its words out of the pointer's way", async () => {
    const el = await mount<McBetweenOption>("mc-between-option", {
      model: { ...option, cardId: null, name: "Take it" },
    });
    expect(find(el, "mc-card-art")).toBeNull();
    expect(McBetweenOptionStyles.cssText).toMatch(/\.name,\s*\.tag\s*\{\s*pointer-events:\s*none/);
  });
});
