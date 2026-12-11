// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../mc-room-host-notice.js";
import type { McRoomHostNotice } from "../McRoomHostNotice.js";
import type { RoomHostNoticeDetail, RoomHostNoticeModel } from "../mc-room-host-notice.types.js";
import { secondsUntil } from "../mc-room-host-notice.types.js";

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

const MODEL: RoomHostNoticeModel = {
  kind: "vacant",
  heading: "The host left.",
  detail: null,
  claimsFrom: null,
  countdown: "Anyone seated can take over in {seconds} s.",
  claim: "Host this game",
  decline: null,
};

async function mount(model: RoomHostNoticeModel | null): Promise<McRoomHostNotice> {
  const element = document.createElement("mc-room-host-notice") as McRoomHostNotice;
  element.model = model;
  document.body.append(element);
  await element.updateComplete;
  return element;
}

const text = (el: McRoomHostNotice): string => el.shadowRoot!.textContent ?? "";
const labels = (el: McRoomHostNotice): string[] =>
  [...el.shadowRoot!.querySelectorAll<HTMLElement & { label: string }>("mc-button")].map((b) => b.label);

describe("mc-room-host-notice", () => {
  it("draws nothing and hides itself without a model", async () => {
    const el = await mount(null);
    expect(el.hidden).toBe(true);
    expect(el.shadowRoot!.querySelector(".notice")).toBeNull();
  });

  it("mirrors the kind and shows the words", async () => {
    const el = await mount({ ...MODEL, kind: "handing-over", heading: "Handing over hosting…", detail: "Hold on." });
    expect(el.getAttribute("kind")).toBe("handing-over");
    expect(text(el)).toContain("Handing over hosting…");
    expect(text(el)).toContain("Hold on.");
    expect(labels(el)).toEqual([]);
  });

  it("counts down to the claim time and then shows Host this game, with no tick left running", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    const el = await mount({ ...MODEL, claimsFrom: 12_000 });
    expect(text(el)).toContain("take over in 2 s");
    expect(labels(el)).toEqual([]);
    vi.setSystemTime(12_500);
    vi.advanceTimersByTime(600);
    await el.updateComplete;
    expect(text(el)).not.toContain("take over in");
    expect(labels(el)).toEqual(["Host this game"]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("raises claim and decline from its buttons", async () => {
    const el = await mount({ ...MODEL, kind: "offer", claim: null, decline: "Decline" });
    const seen: RoomHostNoticeDetail[] = [];
    el.addEventListener("mc-room-host-notice", (event) =>
      seen.push((event as CustomEvent<RoomHostNoticeDetail>).detail),
    );
    el.shadowRoot!.querySelector("mc-button")!.dispatchEvent(
      new CustomEvent("mc-press", { bubbles: true, composed: true }),
    );
    expect(seen).toEqual([{ action: "decline" }]);
    const claim = await mount({ ...MODEL, claimsFrom: 0 });
    claim.addEventListener("mc-room-host-notice", (event) =>
      seen.push((event as CustomEvent<RoomHostNoticeDetail>).detail),
    );
    claim
      .shadowRoot!.querySelector("mc-button")!
      .dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen.at(-1)).toEqual({ action: "claim" });
  });

  it("counts whole seconds, never below zero", () => {
    expect(secondsUntil(null, 0)).toBeNull();
    expect(secondsUntil(1500, 0)).toBe(2);
    expect(secondsUntil(0, 5000)).toBe(0);
  });
});
