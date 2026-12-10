// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { AccountEventDetail } from "../../shared/account-events.types.js";
import type { AccountProfileLinksModel } from "../mc-account-profile-links.types.js";
import "../mc-account-profile-links.js";

afterEach(() => document.body.replaceChildren());

const model: AccountProfileLinksModel = {
  heading: "Your profile",
  links: [
    { target: "cloud-sync", label: "Cloud sync" },
    { target: "save-data", label: "Save data" },
    { target: "stats", label: "Your stats" },
    { target: "trophies", label: "Trophy Room" },
    { target: "past-games", label: "Past games" },
  ],
};

async function mount() {
  const el = document.createElement("mc-account-profile-links");
  el.model = model;
  document.body.append(el);
  await el.updateComplete;
  const seen: AccountEventDetail[] = [];
  el.addEventListener("mc-account", (event) => seen.push(event.detail));
  return { el, seen };
}

describe("mc-account-profile-links", () => {
  it("draws the heading and one stop per link", async () => {
    const { el } = await mount();
    expect(el.shadowRoot!.querySelector("h2")!.textContent).toBe("Your profile");
    const stops = [...el.shadowRoot!.querySelectorAll("mc-button")].map((b) => b.getAttribute("data-stop"));
    expect(stops).toEqual([
      "profile:cloud-sync",
      "profile:save-data",
      "profile:stats",
      "profile:trophies",
      "profile:past-games",
    ]);
  });

  it("says which target was pressed, once", async () => {
    const { el, seen } = await mount();
    for (const button of el.shadowRoot!.querySelectorAll("mc-button"))
      button.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen).toEqual(model.links.map((link) => ({ type: "profile-link", target: link.target })));
  });

  it("disables the links and ignores presses while busy", async () => {
    const { el, seen } = await mount();
    el.model = { ...model, busy: true };
    await el.updateComplete;
    for (const button of el.shadowRoot!.querySelectorAll("mc-button")) {
      expect(button.hasAttribute("disabled")).toBe(true);
      button.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    }
    expect(seen).toEqual([]);
  });

  it("draws nothing without a model", async () => {
    const el = document.createElement("mc-account-profile-links");
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("h2")).toBeNull();
  });
});
