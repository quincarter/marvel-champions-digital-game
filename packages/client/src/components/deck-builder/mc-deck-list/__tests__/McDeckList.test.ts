// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { builderEvents, inner, mount, press, settle, stop, stopKeys } from "../../shared/test-support.js";
import "../mc-deck-list.js";
import type { McDeckLine } from "../../mc-deck-line/McDeckLine.js";
import type { McDeckList } from "../McDeckList.js";
import type { DeckListModel } from "../mc-deck-list.types.js";

afterEach(() => document.body.replaceChildren());

const line = (cardId: string, name: string) => ({
  cardId,
  name,
  quantity: 1,
  note: null,
  minus: { aria: "Remove", disabled: null },
  openOnTap: false,
  face: null,
});

const model = (over: Partial<DeckListModel> = {}): DeckListModel => ({
  label: "Your deck",
  sortLabel: "Sort: Aspect",
  reviewLabel: "Review",
  reviewDisabled: false,
  groups: [
    { id: "ally", label: "Allies · 1", lines: [line("a1", "Ally One")] },
    { id: "event", label: "Events · 2", lines: [line("e1", "Event One"), line("e2", "Event Two")] },
  ],
  ...over,
});

describe("mc-deck-list", () => {
  it("names Sort and Review as stops and lists every group's lines", async () => {
    const el = await mount<McDeckList>("mc-deck-list", { model: model() });
    expect(stopKeys(el)).toEqual(["deck-sort", "deck-review"]);
    expect(el.shadowRoot!.querySelectorAll("mc-deck-line")).toHaveLength(3);
    expect([...el.shadowRoot!.querySelectorAll(".head")].map((h) => h.textContent)).toEqual([
      "Allies · 1",
      "Events · 2",
    ]);
  });

  it("says sort and review", async () => {
    const el = await mount<McDeckList>("mc-deck-list", { model: model() });
    const seen = builderEvents(el);
    press(stop(el, "deck-sort"));
    press(stop(el, "deck-review"));
    expect(seen).toEqual([{ type: "deck-sort" }, { type: "review" }]);
  });

  it("leaves Review out when the pinned bar carries it", async () => {
    const el = await mount<McDeckList>("mc-deck-list", { model: model({ reviewLabel: null }) });
    expect(stopKeys(el)).toEqual(["deck-sort"]);
  });

  const minusOf = (el: McDeckList, cardId: string): HTMLElement => {
    const row = [...el.shadowRoot!.querySelectorAll<McDeckLine>("mc-deck-line")].find(
      (l) => l.model?.cardId === cardId,
    )!;
    return row.shadowRoot!.querySelector<HTMLElement>("mc-button")!;
  };
  const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0, pointerType: "touch" };

  it("keeps a press on the card it began on when a line before it is removed mid-press", async () => {
    const el = await mount<McDeckList>("mc-deck-list", { model: model() });
    const seen = builderEvents(el);
    const minus = minusOf(el, "e2");
    minus.dispatchEvent(new PointerEvent("pointerdown", at));
    // The Allies group goes, and the first Events line with it moving up: by position, e2's line would be reused.
    el.model = model({
      groups: [{ id: "event", label: "Events · 1", lines: [line("e2", "Event Two")] }],
    });
    await settle(el);
    expect(minusOf(el, "e2")).toBe(minus);
    minus.dispatchEvent(new PointerEvent("pointerup", at));
    expect(seen).toEqual([{ type: "remove", cardId: "e2" }]);
  });

  it("does not turn a press on a removed card's minus into a press on the card that took its place", async () => {
    const el = await mount<McDeckList>("mc-deck-list", { model: model() });
    const seen = builderEvents(el);
    const minus = minusOf(el, "a1");
    minus.dispatchEvent(new PointerEvent("pointerdown", at));
    el.model = model({ groups: [model().groups[1]!] });
    await settle(el);
    minus.dispatchEvent(new PointerEvent("pointerup", at));
    expect(seen).toEqual([]);
  });

  it("keys a group by its id, so a translated label change keeps its lines", async () => {
    const el = await mount<McDeckList>("mc-deck-list", { model: model() });
    const before = el.shadowRoot!.querySelector("mc-deck-line")!;
    el.model = model({
      groups: [{ id: "ally", label: "Aliados · 1", lines: [line("a1", "Ally One")] }, model().groups[1]!],
    });
    await settle(el);
    expect(el.shadowRoot!.querySelector("mc-deck-line")).toBe(before);
  });

  it("flows, with no scroller of its own, when told to", async () => {
    const el = await mount<McDeckList>("mc-deck-list", { model: model(), flow: true });
    expect(el.hasAttribute("flow")).toBe(true);
    expect(inner(el, ".groups")).not.toBeNull();
  });
});
