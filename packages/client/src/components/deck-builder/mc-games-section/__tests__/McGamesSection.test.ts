// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { builderEvents, inner, mount, settle, stop, stopKeys } from "../../shared/test-support.js";
import "../mc-games-section.js";
import type { McGamesSection } from "../McGamesSection.js";

afterEach(() => document.body.replaceChildren());

const row = (cardId: string) => ({
  cardId,
  name: `Card ${cardId}`,
  detail: "why",
  picture: { src: null },
  action: { label: "Cut", kind: "remove" as const },
});

describe("mc-games-section", () => {
  it("draws its title and a row per card", async () => {
    const el = await mount<McGamesSection>("mc-games-section", {
      model: { id: "cut", title: "Cards to cut", rows: [row("a"), row("b")] },
    });
    expect(inner(el, ".title")!.textContent).toBe("Cards to cut");
    expect(stopKeys(el)).toEqual(["games:cut:remove:a", "games:cut:remove:b"]);
  });

  it("draws nothing for a section with no card", async () => {
    const el = await mount<McGamesSection>("mc-games-section", {
      model: { id: "cut", title: "Cards to cut", rows: [] },
    });
    expect(inner(el, ".title")).toBeNull();
  });

  it("keeps a press on the card it began on when the suggestions reorder mid-press", async () => {
    const el = await mount<McGamesSection>("mc-games-section", {
      model: { id: "cut", title: "Cards to cut", rows: [row("a"), row("b"), row("c")] },
    });
    const seen = builderEvents(el);
    const button = stop(el, "games:cut:remove:b");
    const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0, pointerType: "touch" };
    button.dispatchEvent(new PointerEvent("pointerdown", at));
    el.model = { id: "cut", title: "Cards to cut", rows: [row("b"), row("a"), row("c")] };
    await settle(el);
    expect(stop(el, "games:cut:remove:b")).toBe(button);
    button.dispatchEvent(new PointerEvent("pointerup", at));
    expect(seen).toEqual([{ type: "remove", cardId: "b" }]);
  });

  it("keeps the same row element for a card when the list around it changes", async () => {
    const el = await mount<McGamesSection>("mc-games-section", {
      model: { id: "cut", title: "Cards to cut", rows: [row("a"), row("b")] },
    });
    const [a, b] = [...el.shadowRoot!.querySelectorAll("mc-games-row")];
    el.model = { id: "cut", title: "Cards to cut", rows: [row("b"), row("a")] };
    await settle(el);
    const after = [...el.shadowRoot!.querySelectorAll("mc-games-row")];
    expect(after[0]).toBe(b);
    expect(after[1]).toBe(a);
  });
});
