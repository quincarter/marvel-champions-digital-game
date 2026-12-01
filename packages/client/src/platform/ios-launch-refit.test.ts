import { describe, expect, it } from "vitest";
import type Phaser from "phaser";
import { focusedElement } from "./ios-input-zoom.js";
import {
  REFIT_COOLDOWN_MS,
  atOwnScale,
  installIosLaunchRefit,
  needsLaunchRefit,
  type RefitState,
} from "./ios-launch-refit.js";

const ZOOMED: RefitState = { pageScale: 1.1, pinched: false, typing: false, sinceLastRefit: Number.POSITIVE_INFINITY };

describe("needsLaunchRefit (#1112)", () => {
  it("re-fits a page zoomed in or out that nobody pinched", () => {
    expect(needsLaunchRefit(ZOOMED)).toBe(true);
    expect(needsLaunchRefit({ ...ZOOMED, pageScale: 0.9 })).toBe(true);
  });

  it("leaves a page at its own scale alone, give or take WebKit's rounding", () => {
    expect(needsLaunchRefit({ ...ZOOMED, pageScale: 1 })).toBe(false);
    expect(needsLaunchRefit({ ...ZOOMED, pageScale: 1.0049 })).toBe(false);
  });

  it("keeps a zoom the player pinched to", () => {
    expect(needsLaunchRefit({ ...ZOOMED, pinched: true })).toBe(false);
  });

  it("leaves a field's zoom to the input zoom guard while it is typed in", () => {
    expect(needsLaunchRefit({ ...ZOOMED, typing: true })).toBe(false);
  });

  it("never asks again right after a re-fit, so a WebKit that won't re-fit isn't asked in a loop", () => {
    expect(needsLaunchRefit({ ...ZOOMED, sinceLastRefit: 16 })).toBe(false);
    expect(needsLaunchRefit({ ...ZOOMED, sinceLastRefit: REFIT_COOLDOWN_MS })).toBe(true);
  });
});

describe("atOwnScale", () => {
  it("counts 1 give or take rounding, so an old pinch stops holding once the page is back", () => {
    expect(atOwnScale(1)).toBe(true);
    expect(atOwnScale(0.995)).toBe(true);
    expect(atOwnScale(1.2)).toBe(false);
  });
});

describe("installIosLaunchRefit", () => {
  it("does nothing off iOS: no listener, no first-screen check", () => {
    const touched: string[] = [];
    const doc = {
      querySelector: () => touched.push("querySelector"),
      addEventListener: () => touched.push("addEventListener"),
    } as unknown as Document;
    let firstScreen = false;
    installIosLaunchRefit(
      {} as Phaser.Game,
      () => {
        firstScreen = true;
      },
      doc,
      { userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9)", maxTouchPoints: 5 },
    );
    expect(touched).toEqual([]);
    expect(firstScreen).toBe(false);
  });
});

describe("focusedElement", () => {
  it("follows focus into a Lit field's shadow root", () => {
    const input = { shadowRoot: null };
    const host = { shadowRoot: { activeElement: input } };
    expect(focusedElement({ activeElement: host } as unknown as Document)).toBe(input);
    expect(focusedElement({ activeElement: null } as unknown as Document)).toBeNull();
  });
});
