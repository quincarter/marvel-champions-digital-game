// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, wordsOf } from "../../../../components/campaign/test-support.js";
import type { RewindEvent, RewindPageModel } from "../../../../components/rewind/rewind.types.js";
import "../mc-rewind-page.js";

afterEach(() => document.body.replaceChildren());

const model: RewindPageModel = {
  phone: false,
  art: null,
  status: null,
  photo: { picture: null, panel: null, taunt: "Ha.", speaker: "", name: "The villain" },
  sheet: {
    tag: "No.",
    headline: "Rewind\nIssue #3",
    body: "Same villain.",
    rows: [],
    primary: { stop: "rewind", label: "Rewind ▸", glyph: null },
    same: null,
    edit: { label: "Edit decks", glyph: null },
    shelve: { label: "Shelve", glyph: null },
  },
};

const stops = (el: Element): string[] =>
  findAll(el, "[data-stop]")
    .map((node) => node.getAttribute("data-stop") ?? "")
    .sort();

describe("mc-rewind-page", () => {
  it("composes the photo and the sheet, each button a stop", async () => {
    const el = await mount("mc-rewind-page", { model });
    expect(wordsOf(el)).toContain("Ha.");
    expect(stops(el)).toEqual(["edit-decks", "rewind", "shelve"]);
  });

  it("shows a failure with Try again and Back to the saga in place of both", async () => {
    const el = await mount("mc-rewind-page", {
      model: {
        ...model,
        photo: null,
        sheet: null,
        status: { message: "Could not be found.", busy: false, retryLabel: "Try again", backLabel: "Back to the saga" },
      },
    });
    expect(stops(el)).toEqual(["retry", "status-back"]);
    const seen: RewindEvent[] = [];
    el.addEventListener("mc-rewind", (e) => seen.push((e as CustomEvent<RewindEvent>).detail));
    findAll(el, "[data-stop='status-back']")[0]!.click();
    expect(seen).toEqual([{ type: "back" }]);
  });

  it("reflects the phone arrangement", async () => {
    const el = await mount("mc-rewind-page", { model: { ...model, phone: true } });
    expect(el.hasAttribute("phone")).toBe(true);
  });

  it("tears once right after a loss and arrives plainly on any other visit; Reduced motion shows it at once", async () => {
    const tear = { villain: { src: "villain.webp" }, page: { src: "page.webp" } };
    const lost = await mount<HTMLElementTagNameMap["mc-rewind-page"]>("mc-rewind-page", { model: { ...model, tear } });
    expect(lost.getAttribute("entering")).toBe("tear");
    expect(findAll(lost, "mc-rewind-tear")).toHaveLength(1);
    expect(lost.covered).toBe(true);
    window.dispatchEvent(new Event("pointerdown"));
    window.dispatchEvent(new Event("click"));
    expect(lost.hasAttribute("entering")).toBe(false);
    expect(lost.covered).toBe(false);
    lost.model = { ...model, tear };
    await lost.updateComplete;
    expect(lost.hasAttribute("entering")).toBe(false);
    const again = await mount("mc-rewind-page", { model });
    expect(again.getAttribute("entering")).toBe("back");
    expect(findAll(again, "mc-rewind-tear")).toHaveLength(0);
    const still = await mount("mc-rewind-page", { model: { ...model, tear, reducedMotion: true } });
    expect(still.hasAttribute("entering")).toBe(false);
  });
});
