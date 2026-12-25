// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { wallet } from "../../test-support.js";
import "../mc-market-wallet.js";
import type { McMarketWallet } from "../McMarketWallet.js";

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

/** Frames run by hand. */
function frames(): (now: number) => void {
  let queued: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => queued.push(fn));
  vi.stubGlobal("cancelAnimationFrame", () => (queued = []));
  return (now) => {
    const run = queued;
    queued = [];
    for (const fn of run) fn(now);
  };
}

describe("mc-market-wallet", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-market-wallet", { model: wallet });
    const words = wordsOf(el);
    expect(words).toContain("GROOT");
    expect(words).toContain("6 → 4U");
    expect(el.hasAttribute("active")).toBe(true);
  });

  it("counts to a new balance", async () => {
    const tick = frames();
    const el = (await mount("mc-market-wallet", { model: wallet })) as McMarketWallet;
    el.model = { ...wallet, after: 0 };
    await el.updateComplete;
    expect(wordsOf(el)).toContain("6 → 4U");
    tick(1000);
    tick(1200);
    await el.updateComplete;
    expect(wordsOf(el)).toContain("6 → 2U");
    const balance = el.shadowRoot!.querySelector(".balance")!;
    expect(balance.getAttribute("aria-hidden")).toBe("true");
    expect(el.shadowRoot!.querySelector(".final")!.textContent).toBe("6 → 0U");
    tick(1500);
    await el.updateComplete;
    expect(wordsOf(el)).toContain("6 → 0U");
    expect(el.shadowRoot!.querySelector(".final")).toBeNull();
    expect(el.shadowRoot!.querySelector(".balance")!.hasAttribute("aria-hidden")).toBe(false);
  });

  it("jumps straight there with less motion", async () => {
    frames();
    const el = (await mount("mc-market-wallet", { model: wallet })) as McMarketWallet;
    el.model = { ...wallet, after: 1, still: true };
    await el.updateComplete;
    expect(wordsOf(el)).toContain("6 → 1U");
  });
});
