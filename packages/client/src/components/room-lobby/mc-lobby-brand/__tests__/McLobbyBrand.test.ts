// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it } from "vitest";
import "../mc-lobby-brand.js";
import type { McLobbyBrand } from "../McLobbyBrand.js";
import type { LobbyBrandingModel, LobbyEvent } from "../../room-lobby.types.js";

afterEach(() => document.body.replaceChildren());

const MODEL: LobbyBrandingModel = {
  name: "Rooms of the Neighbourhood",
  logo: "blob:logo-1",
  still: false,
  short: false,
  toggle: {
    stop: "branding",
    label: "Hide branding",
    kind: "onInk",
    command: { type: "setting", key: "branding" },
  },
};

async function mount(model: LobbyBrandingModel): Promise<McLobbyBrand> {
  const element = document.createElement("mc-lobby-brand") as McLobbyBrand;
  element.model = model;
  document.body.append(element);
  await element.updateComplete;
  return element;
}

const logo = (element: McLobbyBrand): HTMLImageElement => element.shadowRoot!.querySelector("img")!;

describe("mc-lobby-brand", () => {
  it("shows the name as text and the logo as a decorative picture that is not shown until it has loaded", async () => {
    const element = await mount(MODEL);
    expect(element.shadowRoot!.querySelector(".name")!.textContent).toBe(MODEL.name);
    expect(logo(element).getAttribute("alt")).toBe("");
    expect(logo(element).getAttribute("src")).toBe("blob:logo-1");
    expect(logo(element).hasAttribute("data-ready")).toBe(false);
    logo(element).dispatchEvent(new Event("load"));
    await element.updateComplete;
    expect(logo(element).hasAttribute("data-ready")).toBe(true);
  });

  it("leaves no tile for a logo that fails, and shows the next one fresh", async () => {
    const element = await mount(MODEL);
    logo(element).dispatchEvent(new Event("error"));
    await element.updateComplete;
    expect(element.shadowRoot!.querySelector(".tile")).toBeNull();
    element.model = { ...MODEL, logo: "blob:logo-2" };
    await element.updateComplete;
    expect(logo(element).hasAttribute("data-ready")).toBe(false);
  });

  it("marks a still logo for reduced motion", async () => {
    expect(logo(await mount({ ...MODEL, still: true })).hasAttribute("data-still")).toBe(true);
  });

  it("shows only the button when there is no name or logo (the branding is off)", async () => {
    const element = await mount({ ...MODEL, name: "", logo: null });
    expect(element.shadowRoot!.querySelector(".tile")).toBeNull();
    expect(element.shadowRoot!.querySelector(".name")).toBeNull();
    expect(element.shadowRoot!.querySelector("mc-lobby-button")).not.toBeNull();
  });

  it("has no button where the settings panel has it instead", async () => {
    const element = await mount({ ...MODEL, toggle: null, short: true });
    expect(element.shadowRoot!.querySelector("mc-lobby-button")).toBeNull();
    expect(element.shadowRoot!.querySelector(".name")).not.toBeNull();
  });

  it("raises the button's setting event", async () => {
    const element = await mount(MODEL);
    const seen: LobbyEvent[] = [];
    element.addEventListener("mc-room-lobby", (event) => seen.push((event as CustomEvent<LobbyEvent>).detail));
    const button = element.shadowRoot!.querySelector<HTMLElement & { updateComplete: Promise<boolean> }>(
      "mc-lobby-button",
    )!;
    await button.updateComplete;
    button.shadowRoot!.querySelector<HTMLElement>("mc-button")!.click();
    expect(seen).toEqual([{ type: "setting", key: "branding" }]);
  });
});
