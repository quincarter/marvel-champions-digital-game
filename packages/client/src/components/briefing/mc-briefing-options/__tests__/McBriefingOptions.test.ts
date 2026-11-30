// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { briefingEvents, find, findAll, mount, press, stopsOf } from "../../test-support.js";
import "../mc-briefing-options.js";

afterEach(() => document.body.replaceChildren());

const option = (id: string, card: unknown = null) => ({ id, label: `Label ${id}`, card });
const base = { random: false, acceptValue: "accept", count: 1, optional: false, confirmGlyph: null };

describe("mc-briefing-options", () => {
  it("a single pick answers on the press of the option button", async () => {
    const el = await mount("mc-briefing-options", { model: { ...base, options: [option("a"), option("b")] } });
    expect(stopsOf(el)).toEqual(["call-option:a", "call-option:b"]);
    const seen = briefingEvents(el);
    press(find(el, '[data-stop="call-option:b"]')!);
    expect(seen).toEqual([{ type: "answer", picked: ["b"] }]);
  });

  it("a multi pick toggles, and Confirm is a stop only once exactly count are chosen", async () => {
    const el = await mount("mc-briefing-options", {
      model: { ...base, count: 2, optional: true, options: [option("a"), option("b"), option("c")] },
    });
    expect(stopsOf(el)).not.toContain("call-confirm");
    press(find(el, '[data-stop="call-option:a"]')!);
    press(find(el, '[data-stop="call-option:c"]')!);
    await (el as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    expect(stopsOf(el)).toContain("call-confirm");
    const seen = briefingEvents(el);
    press(find(el, '[data-stop="call-confirm"]')!);
    expect(seen).toEqual([{ type: "answer", picked: ["a", "c"] }]);
    press(find(el, '[data-stop="call-decline"]')!);
    expect(seen[1]).toEqual({ type: "answer", picked: [] });
  });

  it("an option that is a card has a picture stop that inspects and answers nothing", async () => {
    const el = await mount("mc-briefing-options", {
      model: {
        ...base,
        options: [
          option("a", { cardId: "01001", name: "Desperate Measures", shape: "portrait", picture: { src: null } }),
        ],
      },
    });
    expect(stopsOf(el)).toEqual(["call-inspect:a", "call-option:a"]);
    const seen = briefingEvents(el);
    press(find(el, '[data-stop="call-inspect:a"]')!);
    expect(seen).toEqual([{ type: "inspect", cardId: "01001", name: "Desperate Measures" }]);
  });

  it("a random draw is Take it and Decline", async () => {
    const el = await mount("mc-briefing-options", { model: { ...base, random: true, options: [] } });
    expect(stopsOf(el)).toEqual(["call-decline", "call-accept"]);
    const seen = briefingEvents(el);
    press(find(el, '[data-stop="call-accept"]')!);
    expect(seen).toEqual([{ type: "answer", picked: ["accept"] }]);
    expect(findAll(el, "mc-button")).toHaveLength(2);
  });

  it("drops a selection the new model no longer offers, so Confirm waits for a valid pick", async () => {
    const el = await mount("mc-briefing-options", {
      model: { ...base, count: 2, options: [option("a"), option("b"), option("c")] },
    });
    press(find(el, '[data-stop="call-option:a"]')!);
    press(find(el, '[data-stop="call-option:c"]')!);
    await (el as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    expect(stopsOf(el)).toContain("call-confirm");
    // The same question, now offering a and b only: "c" is gone.
    (el as unknown as { model: unknown }).model = { ...base, count: 2, options: [option("a"), option("b")] };
    await (el as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    expect(stopsOf(el)).not.toContain("call-confirm");
    press(find(el, '[data-stop="call-option:b"]')!);
    await (el as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    const seen = briefingEvents(el);
    press(find(el, '[data-stop="call-confirm"]')!);
    expect(seen).toEqual([{ type: "answer", picked: ["a", "b"] }]);
  });

  it("keys the stops by option id, so a reorder or a removal never moves focus to another option", async () => {
    const el = await mount("mc-briefing-options", {
      model: { ...base, options: [option("a"), option("b"), option("c")] },
    });
    const focused = find(el, '[data-stop="call-option:b"]');
    (el as unknown as { model: unknown }).model = { ...base, options: [option("c"), option("b")] };
    await (el as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    expect(stopsOf(el)).toEqual(["call-option:c", "call-option:b"]);
    // The same element still carries "b": the route's focus on it did not slide to a neighbour.
    expect(find(el, '[data-stop="call-option:b"]')).toBe(focused);
    expect(find(el, '[data-stop="call-option:a"]')).toBeNull();
  });
});
