import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BuilderHost } from "./builder-host.js";

// Locked packs is the shared "My packs" switch (issue #1302): the press writes it.
const h = vi.hoisted(() => ({ pref: [] as boolean[] }));
vi.mock("../../progression/my-packs.js", () => ({ setMyPacksPref: (on: boolean) => void h.pref.push(on) }));
vi.mock("./pool-data.js", () => ({ packInfos: () => [], withLockedPacks: (filter: object) => filter }));

const { handleFilterEvent } = await import("./builder-filter-actions.js");

const hostOf = (hideLocked: boolean): BuilderHost =>
  ({
    state: { filter: { hideLocked } },
    rememberView: () => undefined,
    resetPool: () => undefined,
    compose: () => undefined,
  }) as unknown as BuilderHost;

describe("the deck builder's Locked packs toggle (issue #1302)", () => {
  beforeEach(() => void (h.pref.length = 0));

  it("writes the flipped value to the My packs switch", () => {
    const host = hostOf(false);
    expect(handleFilterEvent(host, { type: "show", key: "hideLocked" })).toBe(true);
    expect(h.pref).toEqual([true]);
    expect(host.state.filter.hideLocked).toBe(true);
    handleFilterEvent(host, { type: "show", key: "hideLocked" });
    expect(h.pref).toEqual([true, false]);
  });

  it("leaves the switch alone for the other show toggles", () => {
    handleFilterEvent(hostOf(false), { type: "show", key: "hideBasic" });
    expect(h.pref).toEqual([]);
  });
});
