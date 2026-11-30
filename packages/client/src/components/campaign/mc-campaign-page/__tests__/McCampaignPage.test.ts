// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-campaign-page.js";
import type { McCampaignPage } from "../McCampaignPage.js";

afterEach(() => document.body.replaceChildren());

async function mount(props: Partial<McCampaignPage> = {}): Promise<McCampaignPage> {
  const el = document.createElement("mc-campaign-page");
  Object.assign(el, { heading: "Briefing", backLabel: "Back", ...props });
  el.innerHTML = '<p class="content">Hello</p><button slot="actions">Open</button><div slot="overlay">Chooser</div>';
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-campaign-page", () => {
  it("frames the content, the action slot and an overlay slot under the top bar", async () => {
    const el = await mount();
    const root = el.shadowRoot!;
    expect(root.querySelector("mc-top-bar")).not.toBeNull();
    expect(root.querySelector(".content slot")).not.toBeNull();
    expect(root.querySelector('.actions slot[name="actions"]')).not.toBeNull();
    expect(root.querySelector('slot[name="overlay"]')).not.toBeNull();
    expect(root.querySelector(".art")).toBeNull();
  });

  it("draws the page art only when given", async () => {
    const el = await mount({ art: { src: null } });
    expect(el.shadowRoot!.querySelector(".art")).not.toBeNull();
  });

  it("the top bar's Back raises mc-campaign-back and nothing above hears the press", async () => {
    const el = await mount();
    const seen: string[] = [];
    el.addEventListener("mc-campaign-back", () => seen.push("back"));
    let pressed = 0;
    document.body.addEventListener("mc-press", () => (pressed += 1));
    el.shadowRoot!.querySelector("mc-top-bar")!.dispatchEvent(
      new CustomEvent("mc-press", { bubbles: true, composed: true }),
    );
    expect(seen).toEqual(["back"]);
    expect(pressed).toBe(0);
  });

  it("lists the parts behind a modal, and not the overlay", async () => {
    const el = await mount();
    const names = el.background.map(
      (part) => part.tagName.toLowerCase() + (part.className ? "." + part.className : ""),
    );
    expect(names).toEqual(["mc-top-bar", "div.content", "div.actions"]);
  });
});
