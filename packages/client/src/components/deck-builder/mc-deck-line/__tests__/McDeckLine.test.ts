// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { builderEvents, inner, mount, tap } from "../../shared/test-support.js";
import "../mc-deck-line.js";
import type { McDeckLine } from "../McDeckLine.js";
import type { DeckLineModel } from "../mc-deck-line.types.js";

afterEach(() => document.body.replaceChildren());

const line = (over: Partial<DeckLineModel> = {}): DeckLineModel => ({
  cardId: "01022",
  name: "Web-Swing",
  quantity: 2,
  note: null,
  minus: { aria: "Remove a copy", disabled: null },
  openOnTap: false,
  face: null,
  ...over,
});

describe("mc-deck-line", () => {
  it("reads the name, then the copies, then its own minus", async () => {
    const el = await mount<McDeckLine>("mc-deck-line", { model: line() });
    const order = [...el.shadowRoot!.querySelectorAll(".row > *")].map((e) => e.className || e.tagName.toLowerCase());
    expect(order).toEqual(["name", "qty", "mc-button"]);
    expect(inner(el, ".name")!.textContent).toBe("Web-Swing");
    expect(inner(el, ".qty")!.textContent).toBe("2");
  });

  it("says what an ally lacks on a line of its own, apart from a campaign's note", async () => {
    const el = await mount<McDeckLine>("mc-deck-line", {
      model: line({ note: "Pinned.", need: "Not in this deck: X-23" }),
    });
    expect(inner(el, ".note")!.textContent).toBe("Pinned.");
    expect(inner(el, ".need")!.textContent).toBe("Not in this deck: X-23");
    const plain = await mount<McDeckLine>("mc-deck-line", { model: line() });
    expect(inner(plain, ".need")).toBeNull();
  });

  it("removes a copy when its minus is pressed", async () => {
    const el = await mount<McDeckLine>("mc-deck-line", { model: line() });
    const seen = builderEvents(el);
    inner<HTMLElement>(el, "mc-button")!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen).toEqual([{ type: "remove", cardId: "01022" }]);
  });

  it("opens the card on a plain tap only where the line is a campaign grant", async () => {
    const plain = await mount<McDeckLine>("mc-deck-line", { model: line() });
    const seenPlain = builderEvents(plain);
    tap(inner(plain, ".name")!);
    expect(seenPlain).toEqual([]);
    const grant = await mount<McDeckLine>("mc-deck-line", { model: line({ openOnTap: true, face: "Enhanced" }) });
    const seenGrant = builderEvents(grant);
    tap(inner(grant, ".name")!);
    expect(seenGrant).toEqual([{ type: "open", cardId: "01022", face: "Enhanced" }]);
  });

  it("dims a pinned line's minus with the reason and wraps its note", async () => {
    const el = await mount<McDeckLine>("mc-deck-line", {
      model: line({ minus: { aria: "Remove", disabled: "Granted by the campaign" }, note: "One of your 50." }),
    });
    const minus = inner<HTMLElement & { reason: string }>(el, "mc-button")!;
    expect(minus.hasAttribute("disabled")).toBe(true);
    expect(minus.reason).toBe("Granted by the campaign");
    expect(inner(el, ".note")!.textContent).toBe("One of your 50.");
  });

  it("frees the name's tap when the model goes null, and binds the new one when it returns", async () => {
    const el = await mount<McDeckLine>("mc-deck-line", { model: line({ openOnTap: true }) });
    const seen = builderEvents(el);
    const first = inner(el, ".name")!;
    el.model = null;
    await el.updateComplete;
    el.model = line({ openOnTap: true });
    await el.updateComplete;
    const second = inner(el, ".name")!;
    expect(second).not.toBe(first);
    // The removed node's activation was released with it: a tap on it raises nothing.
    tap(first);
    expect(seen).toEqual([]);
    tap(second);
    expect(seen).toEqual([{ type: "open", cardId: "01022", face: null }]);
    el.remove();
    document.body.append(el);
    await el.updateComplete;
    tap(inner(el, ".name")!);
    expect(seen).toHaveLength(2);
  });

  /** The hover events a mouse resting on the line raises, in order, as `hover:<card>` and `end:<card>`. */
  const hovers = (el: McDeckLine): string[] => {
    const seen: string[] = [];
    el.addEventListener("mc-card-hover", (event) => seen.push(`hover:${(event as CustomEvent).detail.cardId}`));
    el.addEventListener("mc-card-hover-end", (event) => seen.push(`end:${(event as CustomEvent).detail.cardId}`));
    return seen;
  };
  const mouseEnter = (el: HTMLElement) =>
    el.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse", bubbles: false }));

  it("moves the hover to the new card when the line is reused for another under a resting mouse", async () => {
    const el = await mount<McDeckLine>("mc-deck-line", { model: line() });
    const seen = hovers(el);
    mouseEnter(el);
    el.model = line({ cardId: "01023", name: "Swing Kick" });
    await el.updateComplete;
    expect(seen).toEqual(["hover:01022", "end:01022", "hover:01023"]);
  });

  it("raises the hover for a card that comes back after the model was null, and again after a reattach", async () => {
    const el = await mount<McDeckLine>("mc-deck-line", { model: line() });
    const seen = hovers(el);
    el.model = null;
    await el.updateComplete;
    el.model = line();
    await el.updateComplete;
    mouseEnter(el);
    expect(seen).toEqual(["hover:01022"]);
    el.remove();
    document.body.append(el);
    await el.updateComplete;
    mouseEnter(el);
    expect(seen).toEqual(["hover:01022", "end:01022", "hover:01022"]);
  });
});
