// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it, vi } from "vitest";
import { tableChoiceWords } from "../../../../view/table-choice.js";
import type { LayoutChoice } from "../../../../view/table-view-model.js";
import "../mc-table-choice.js";
import type { McTableChoice } from "../McTableChoice.js";

afterEach(() => document.body.replaceChildren());

const choice = (id: string, selected: boolean, pictures = true): LayoutChoice => ({
  id,
  name: `Name ${id}`,
  about: `About ${id}`,
  picture: [{ d: "M0 0H120V76H0Z", fill: "ink" }],
  ...(pictures ? { pictures: { wide: `${id}-wide.webp`, tall: `${id}-tall.webp` } } : {}),
  selected,
});

async function mount(): Promise<McTableChoice> {
  const el = document.createElement("mc-table-choice");
  el.words = tableChoiceWords("en");
  el.choices = [choice("one", false), choice("two", true), choice("bare", false, false)];
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const all = (el: McTableChoice, selector: string) => [...el.shadowRoot!.querySelectorAll<HTMLElement>(selector)];
const pickedOf = (el: McTableChoice) => all(el, "[role=radio][aria-checked=true]")[0]!.dataset.stop;
const shown = (el: McTableChoice) => all(el, ".shot[data-on] img, .shot[data-on] svg")[0]!;

describe("mc-table-choice", () => {
  it("shows every layout with its sentence, and first the one the player has", async () => {
    const el = await mount();
    expect(all(el, "[role=radio] .about").map((about) => about.textContent)).toEqual([
      "About one",
      "About two",
      "About bare",
    ]);
    expect(all(el, "[role=radio]").map((row) => row.getAttribute("aria-checked"))).toEqual(["false", "true", "false"]);
    expect(shown(el).getAttribute("src")).toBe("two-wide.webp");
    expect(all(el, ".shot[data-on] source")[0]!.getAttribute("srcset")).toBe("two-tall.webp");
  });

  it("picks a layout on a press on its row, and answers with it from the button", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-table-choice", (event) => heard(event.detail));
    all(el, "[data-stop='table:one']")[0]!.click();
    await el.updateComplete;
    expect(heard).not.toHaveBeenCalled();
    expect(shown(el).getAttribute("src")).toBe("one-wide.webp");
    const use = all(el, "[data-stop=next]")[0] as HTMLElement & { label: string };
    expect(use.label).toBe("Use Name one");
    use.dispatchEvent(new CustomEvent("mc-press"));
    expect(heard).toHaveBeenCalledExactlyOnceWith({ type: "use", id: "one" });
  });

  it("walks every stop without changing the pick: each row is only shown, and the button keeps the pick", async () => {
    const el = await mount();
    // Keys or a controller, with no glyph drawn (glyphs can be turned off): no finger is in use.
    el.touching = () => false;
    const heard = vi.fn();
    el.addEventListener("mc-table-choice", (event) => heard(event.detail));
    const use = all(el, "[data-stop=next]")[0] as HTMLElement & { label: string };
    const walk = async (key: string) => {
      const stop = all(el, `[data-stop='${key}']`)[0]!;
      // The button is an element of its own: its inner button takes the focus.
      (stop.shadowRoot?.querySelector("button") ?? stop).focus();
      await el.updateComplete;
      return [shown(el).getAttribute("src") ?? "miniature", pickedOf(el), use.label];
    };
    // "two" is the middle row, the one the player has.
    expect(await walk("table:one")).toEqual(["one-wide.webp", "table:two", "Use Name two"]);
    expect(await walk("table:two")).toEqual(["two-wide.webp", "table:two", "Use Name two"]);
    expect(await walk("table:bare")).toEqual(["miniature", "table:two", "Use Name two"]);
    expect(await walk("next")).toEqual(["two-wide.webp", "table:two", "Use Name two"]);

    // Picking the middle one over another pick, then walking past the last to the button, keeps it.
    all(el, "[data-stop='table:one']")[0]!.click();
    await walk("table:two");
    all(el, "[data-stop='table:two']")[0]!.click();
    await walk("table:bare");
    expect(await walk("next")).toEqual(["two-wide.webp", "table:two", "Use Name two"]);
    use.dispatchEvent(new CustomEvent("mc-press"));
    expect(heard).toHaveBeenCalledExactlyOnceWith({ type: "use", id: "two" });
  });

  it("shows nothing for the focus a pointer's press gives, so no row moves under it", async () => {
    const el = await mount();
    const row = all(el, "[data-stop='table:one']")[0]!;
    row.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    row.focus();
    await el.updateComplete;
    expect(shown(el).getAttribute("src")).toBe("two-wide.webp");
  });

  it("picks a row on a finger's tap, and not on the click a lift on the step before sends (#1831)", async () => {
    const el = await mount();
    const row = all(el, "[data-stop='table:one']")[0]!;
    row.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, detail: 1 }));
    await el.updateComplete;
    expect(pickedOf(el), "the click a lift elsewhere sends").toBe("table:two");
    const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0 };
    row.dispatchEvent(new PointerEvent("pointerdown", at));
    row.dispatchEvent(new PointerEvent("pointerup", at));
    await el.updateComplete;
    expect(pickedOf(el)).toBe("table:one");
  });

  it("shows nothing for the focus a finger's tap on the step before gives the row drawn under it (#1831)", async () => {
    const el = await mount();
    el.touching = () => true;
    all(el, "[data-stop='table:one']")[0]!.focus();
    await el.updateComplete;
    expect(shown(el).getAttribute("src")).toBe("two-wide.webp");
    // A controller's press after the tap: its next focus is a look again, glyph or none.
    el.touching = () => false;
    all(el, "[data-stop='table:bare']")[0]!.focus();
    await el.updateComplete;
    expect(shown(el).localName).toBe("svg");
  });

  it("marks the picked row as the one focus starts on", async () => {
    const el = await mount();
    const first = () => all(el, "[data-first-stop]").map((row) => row.dataset.stop);
    expect(first()).toEqual(["table:two"]);
    all(el, "[data-stop='table:one']")[0]!.click();
    await el.updateComplete;
    expect(first()).toEqual(["table:one"]);
  });

  it("shows the miniature of a layout with no pictures", async () => {
    const el = await mount();
    all(el, "[data-stop='table:bare']")[0]!.click();
    await el.updateComplete;
    expect(shown(el).localName).toBe("svg");
  });

  it("has a Back button only where the flow has a way back", async () => {
    const el = await mount();
    expect(all(el, "[data-stop=back]")).toHaveLength(0);
    el.backLabel = "Back";
    await el.updateComplete;
    expect(all(el, "[data-stop=back]")).toHaveLength(1);
  });
});
