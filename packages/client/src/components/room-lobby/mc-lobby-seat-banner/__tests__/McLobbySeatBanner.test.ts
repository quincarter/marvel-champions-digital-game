// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it } from "vitest";
import "../mc-lobby-seat-banner.js";
import type { McLobbySeatBanner } from "../McLobbySeatBanner.js";
import type { LobbyEvent, LobbySeatBannerModel } from "../../room-lobby.types.js";

afterEach(() => document.body.replaceChildren());

const CLAIM = {
  stop: "seatmove:claim",
  label: "Continue here",
  kind: "primary",
  command: { type: "setting", key: "seatmove:claim" },
} as const;
const CLOSE = {
  stop: "seatmove:close",
  label: "Close",
  kind: "secondary",
  command: { type: "setting", key: "seatmove:close" },
} as const;

const MODEL: LobbySeatBannerModel = {
  kind: "elsewhere",
  heading: "You're playing on another device.",
  detail: "Continue here to play from this one.",
  claim: CLAIM,
  close: null,
};

async function mount(model: LobbySeatBannerModel | null): Promise<McLobbySeatBanner> {
  const element = document.createElement("mc-lobby-seat-banner") as McLobbySeatBanner;
  element.model = model;
  document.body.append(element);
  await element.updateComplete;
  return element;
}

const buttons = (element: McLobbySeatBanner): string[] =>
  [...element.shadowRoot!.querySelectorAll<HTMLElement & { label: string }>("mc-lobby-button")].map((b) => b.label);

describe("mc-lobby-seat-banner", () => {
  it("draws nothing and hides itself without a model", async () => {
    const element = await mount(null);
    expect(element.shadowRoot!.querySelector(".banner")).toBeNull();
    expect(element.hidden).toBe(true);
  });

  it("mirrors the kind and shows the heading, detail and claim", async () => {
    const element = await mount(MODEL);
    expect(element.getAttribute("kind")).toBe("elsewhere");
    expect(element.shadowRoot!.textContent).toContain("You're playing on another device.");
    expect(element.shadowRoot!.textContent).toContain("Continue here to play");
    expect(buttons(element)).toEqual(["Continue here"]);
  });

  it("shows the claim and Close of a problem, and raises the model's command", async () => {
    const element = await mount({ ...MODEL, kind: "problem", close: CLOSE });
    expect(buttons(element)).toEqual(["Continue here", "Close"]);
    const seen: LobbyEvent[] = [];
    element.addEventListener("mc-pressed", (event) =>
      seen.push((event as CustomEvent<{ action: LobbyEvent }>).detail.action),
    );
    element.shadowRoot!.querySelectorAll<HTMLElement>("mc-lobby-button")[1]!.dispatchEvent(
      new CustomEvent("mc-pressed", {
        detail: { action: CLOSE.command, hold: false },
        bubbles: true,
        composed: true,
      }),
    );
    expect(seen).toEqual([{ type: "setting", key: "seatmove:close" }]);
  });

  it("draws no buttons while a claim is under way", async () => {
    const element = await mount({ ...MODEL, kind: "moving", claim: null });
    expect(buttons(element)).toEqual([]);
  });
});
