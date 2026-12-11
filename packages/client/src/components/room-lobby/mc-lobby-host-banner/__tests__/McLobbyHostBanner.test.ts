// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../mc-lobby-host-banner.js";
import type { McLobbyHostBanner } from "../McLobbyHostBanner.js";
import type { LobbyEvent, LobbyHostBannerModel } from "../../room-lobby.types.js";

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

const CLAIM = {
  stop: "host:claim",
  label: "Host this game",
  kind: "primary",
  command: { type: "setting", key: "host:claim" },
} as const;
const DECLINE = {
  stop: "host:decline",
  label: "Decline",
  kind: "secondary",
  command: { type: "setting", key: "host:decline" },
} as const;

const MODEL: LobbyHostBannerModel = {
  kind: "vacant",
  heading: "The host left.",
  detail: null,
  reasons: ["Ana: is missing a pack"],
  claimsFrom: null,
  countdown: "Anyone seated can take over in {seconds} s.",
  claim: CLAIM,
  decline: null,
};

async function mount(model: LobbyHostBannerModel | null): Promise<McLobbyHostBanner> {
  const element = document.createElement("mc-lobby-host-banner") as McLobbyHostBanner;
  element.model = model;
  document.body.append(element);
  await element.updateComplete;
  return element;
}

const text = (element: McLobbyHostBanner): string => element.shadowRoot!.textContent ?? "";
const buttons = (element: McLobbyHostBanner): string[] =>
  [...element.shadowRoot!.querySelectorAll<HTMLElement & { label: string }>("mc-lobby-button")].map((b) => b.label);

describe("mc-lobby-host-banner", () => {
  it("draws nothing and hides itself without a model", async () => {
    const element = await mount(null);
    expect(element.shadowRoot!.querySelector(".banner")).toBeNull();
    expect(element.hidden).toBe(true);
  });

  it("mirrors the kind and lists why earlier successors could not", async () => {
    const element = await mount(MODEL);
    expect(element.getAttribute("kind")).toBe("vacant");
    expect(text(element)).toContain("The host left.");
    expect(text(element)).toContain("Ana: is missing a pack");
  });

  it("counts down to claims opening, then shows Host this game", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    const element = await mount({ ...MODEL, claimsFrom: 13_000 });
    expect(text(element)).toContain("in 3 s.");
    expect(buttons(element)).toEqual([]);
    vi.advanceTimersByTime(3_100);
    await element.updateComplete;
    expect(text(element)).not.toContain("take over in");
    expect(buttons(element)).toEqual(["Host this game"]);
  });

  it("never shows Host this game to a device that may not claim", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    const element = await mount({ ...MODEL, claimsFrom: 9_000, claim: null });
    expect(buttons(element)).toEqual([]);
  });

  it("shows the offer's Decline at once and raises the model's command", async () => {
    const element = await mount({
      ...MODEL,
      kind: "offer",
      heading: "Take over hosting?",
      claim: null,
      decline: DECLINE,
    });
    expect(buttons(element)).toEqual(["Decline"]);
    const seen: LobbyEvent[] = [];
    element.addEventListener("mc-pressed", (event) =>
      seen.push((event as CustomEvent<{ action: LobbyEvent }>).detail.action),
    );
    element.shadowRoot!.querySelector<HTMLElement>("mc-lobby-button")!.dispatchEvent(
      new CustomEvent("mc-pressed", {
        detail: { action: DECLINE.command, hold: false },
        bubbles: true,
        composed: true,
      }),
    );
    expect(seen).toEqual([{ type: "setting", key: "host:decline" }]);
  });

  it("stops its timer when it leaves the page", async () => {
    vi.useFakeTimers();
    const element = await mount({ ...MODEL, claimsFrom: Date.now() + 5_000 });
    expect(vi.getTimerCount()).toBe(1);
    element.remove();
    expect(vi.getTimerCount()).toBe(0);
  });
});
