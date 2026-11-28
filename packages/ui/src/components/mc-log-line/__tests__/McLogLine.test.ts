// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../mc-log-line";

afterEach(() => document.body.replaceChildren());

async function line(props: Partial<HTMLElementTagNameMap["mc-log-line"]>) {
  const el = document.createElement("mc-log-line");
  Object.assign(el, props);
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-log-line", () => {
  it("log look with an Undo target: a stop with the tag, the words and the undo mark, raising its action", async () => {
    const el = await line({
      tag: "R3.2",
      text: "Spider-Man attacks Rhino",
      stop: "moment:l7",
      action: { type: "moment", id: "l7" },
    });
    expect(el.getAttribute("data-stop")).toBe("moment:l7");
    expect(el.getAttribute("role")).toBe("button");
    const root = el.shadowRoot!;
    expect(root.querySelector(".tag")!.textContent).toBe("R3.2");
    expect(root.querySelector(".words")!.textContent).toBe("Spider-Man attacks Rhino");
    expect(root.querySelector(".undo")!.textContent).toBe("↶");
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (e) => seen.push((e as CustomEvent).detail));
    el.click();
    expect(seen).toEqual([{ action: { type: "moment", id: "l7" }, hold: false }]);
  });

  it("log look with no Undo target: a flat line that is not a stop, has no mark and raises nothing", async () => {
    const el = await line({ tag: "R1.1", text: "Round begins", stop: "moment:x" });
    expect(el.hasAttribute("data-stop")).toBe(false);
    expect(el.hasAttribute("role")).toBe(false);
    expect(el.shadowRoot!.querySelector(".undo")).toBeNull();
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (e) => seen.push((e as CustomEvent).detail));
    el.click();
    expect(seen).toEqual([]);
  });

  it("history look: a listitem with the round tag in a column, and no Undo even given an action", async () => {
    const el = await line({ look: "history", tag: "2.04", text: "Played for 2.", action: { type: "x" } });
    expect(el.getAttribute("look")).toBe("history");
    expect(el.getAttribute("role")).toBe("listitem");
    expect(el.shadowRoot!.querySelector(".tag")!.textContent).toBe("2.04");
    expect(el.shadowRoot!.querySelector(".words")!.textContent).toBe("Played for 2.");
    expect(el.shadowRoot!.querySelector(".undo")).toBeNull();
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (e) => seen.push((e as CustomEvent).detail));
    el.click();
    expect(seen).toEqual([]);
  });
});
