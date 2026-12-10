// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../mc-account-provider-button.js";

afterEach(() => document.body.replaceChildren());

async function mount(provider: string, label: string, disabled = false) {
  const el = document.createElement("mc-account-provider-button");
  el.setAttribute("provider", provider);
  el.label = label;
  el.disabled = disabled;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const fills = (el: HTMLElement) =>
  [...el.shadowRoot!.querySelectorAll("svg path")].map((path) => path.getAttribute("fill"));

describe("mc-account-provider-button", () => {
  it("draws Google's four-colour G, unchanged, and its words", async () => {
    const el = await mount("google", "Sign in with Google");
    expect(fills(el)).toEqual(["#EA4335", "#4285F4", "#FBBC05", "#34A853"]);
    expect(el.shadowRoot!.querySelector(".label")!.textContent).toBe("Sign in with Google");
  });

  it("draws Discord's mark in white", async () => {
    const el = await mount("discord", "Continue with Discord");
    expect(fills(el)).toEqual(["#FFFFFF"]);
  });

  it("draws an envelope in the current ink for email", async () => {
    const el = await mount("email", "Email me a code");
    expect(el.shadowRoot!.querySelector("svg")!.getAttribute("stroke")).toBe("currentColor");
  });

  it("raises mc-press on a click and not while disabled", async () => {
    const el = await mount("email", "Email me a code");
    let presses = 0;
    el.addEventListener("mc-press", () => presses++);
    el.click();
    expect(presses).toBe(1);
    el.disabled = true;
    await el.updateComplete;
    el.click();
    expect(presses).toBe(1);
    expect(el.shadowRoot!.querySelector("button")!.getAttribute("aria-disabled")).toBe("true");
  });
});
