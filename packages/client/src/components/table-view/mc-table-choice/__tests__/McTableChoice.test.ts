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

  it("only shows a layout on a press on its row, and answers with it from the button", async () => {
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

  it("shows the layout a controller lands on, and keeps it when it moves on to the button", async () => {
    const el = await mount();
    all(el, "[data-stop='table:one']")[0]!.focus();
    all(el, "[data-stop=next]")[0]!.focus();
    await el.updateComplete;
    expect(shown(el).getAttribute("src")).toBe("one-wide.webp");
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
