// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../../mc-media-frame/mc-media-frame.js";
import "../mc-media-language.js";

afterEach(() => document.body.replaceChildren());

async function render() {
  const el = document.createElement("mc-media-language");
  el.heading = "Choose your language";
  el.cta = "Continue";
  el.picked = "en";
  el.options = [
    { id: "en", name: "English", sub: "Menus and cards in English" },
    { id: "es", name: "Español", sub: "Menus and cards in Spanish" },
  ];
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-media-language", () => {
  it("marks the picked language and says a pick at once", async () => {
    const el = await render();
    const picks: string[] = [];
    el.addEventListener("mc-media-pick", (e) => picks.push((e as CustomEvent<string>).detail));
    const options = el.shadowRoot!.querySelectorAll<HTMLElement>(".option");
    expect(options[0]!.getAttribute("aria-checked")).toBe("true");
    expect(options[1]!.getAttribute("aria-checked")).toBe("false");
    options[1]!.click();
    expect(picks).toEqual(["es"]);
  });

  it("says Continue as mc-media-next", async () => {
    const el = await render();
    let next = 0;
    el.addEventListener("mc-media-next", () => (next += 1));
    el.shadowRoot!.querySelector<HTMLElement>("[data-stop=next]")!.click();
    expect(next).toBe(1);
  });
});
