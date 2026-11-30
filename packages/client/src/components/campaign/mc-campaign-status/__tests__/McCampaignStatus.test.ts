// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-campaign-status.js";
import type { McCampaignStatus } from "../McCampaignStatus.js";

afterEach(() => document.body.replaceChildren());

async function mount(props: Partial<McCampaignStatus>): Promise<McCampaignStatus> {
  const el = document.createElement("mc-campaign-status");
  Object.assign(el, props);
  document.body.append(el);
  await el.updateComplete;
  await new Promise((resolve) => setTimeout(resolve, 0));
  return el;
}
const press = (el: HTMLElement): void => {
  el.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
};

describe("mc-campaign-status", () => {
  it("loading is a polite status line with no buttons", async () => {
    const el = await mount({ kind: "loading", message: "Loading…" });
    const line = el.shadowRoot!.querySelector("p")!;
    expect(line.getAttribute("role")).toBe("status");
    expect(line.textContent?.trim()).toBe("Loading…");
    expect(el.shadowRoot!.querySelector("mc-button")).toBeNull();
  });

  it("an error is an alert with Try again and Back, each a focus stop that raises its own event", async () => {
    const el = await mount({ kind: "error", message: "Could not open", retryLabel: "Try again", backLabel: "Back" });
    expect(el.shadowRoot!.querySelector("p")!.getAttribute("role")).toBe("alert");
    const events: string[] = [];
    el.addEventListener("mc-campaign-retry", () => events.push("retry"));
    el.addEventListener("mc-campaign-back", () => events.push("back"));
    press(el.shadowRoot!.querySelector<HTMLElement>('[data-stop="retry"]')!);
    press(el.shadowRoot!.querySelector<HTMLElement>('[data-stop="status-back"]')!);
    expect(events).toEqual(["retry", "back"]);
  });

  it("draws only the buttons it is given words for", async () => {
    const el = await mount({ kind: "error", message: "x", retryLabel: "Try again" });
    expect(el.shadowRoot!.querySelector('[data-stop="retry"]')).not.toBeNull();
    expect(el.shadowRoot!.querySelector('[data-stop="status-back"]')).toBeNull();
  });
});
