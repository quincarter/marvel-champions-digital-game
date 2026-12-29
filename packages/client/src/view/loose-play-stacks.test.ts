import { describe, expect, it } from "vitest";
import type { InstanceId } from "@mc/engine";
import type { CharacterPanel } from "./board-model.js";
import { copyStackKey, focusOnTop, frontCopy } from "./loose-play-stacks.js";

const panel = (over: Partial<CharacterPanel>): CharacterPanel =>
  ({
    instanceId: "a",
    name: "Powered Gauntlets",
    exhausted: false,
    attachments: [],
    tuckedCount: 0,
    counters: [],
    disabledActions: [],
    ...over,
  }) as unknown as CharacterPanel;

describe("copyStackKey", () => {
  it("stacks a used copy on a ready one", () => {
    expect(copyStackKey(panel({ instanceId: "b" as never, exhausted: true }))).toBe(copyStackKey(panel({})));
  });

  it("keeps copies with different counters, or anything on them, apart", () => {
    expect(copyStackKey(panel({ counters: [{ name: "web", count: 2 }] }))).not.toBe(copyStackKey(panel({})));
    expect(copyStackKey(panel({ attachments: [{}] as never }))).toBeNull();
    expect(copyStackKey(panel({ tuckedCount: 1 }))).toBeNull();
  });
});

describe("frontCopy", () => {
  it("puts a ready copy on top of a used one, and a usable one over both", () => {
    const used = { ready: false, usable: false };
    const ready = { ready: true, usable: false };
    expect(frontCopy([used, ready])).toBe(1);
    expect(frontCopy([used, ready, { ready: true, usable: true }])).toBe(2);
    expect(frontCopy([used, used])).toBe(0);
  });
});

describe("focusOnTop", () => {
  const id = (value: string): InstanceId => value as InstanceId;
  const under = new Map([[id("used"), id("top")]]);

  it("moves focus from a card now under a copy to the one on top", () => {
    expect(focusOnTop({ kind: "card", instanceId: id("used") }, under)).toEqual({ kind: "card", instanceId: "top" });
  });

  it("leaves focus that is on a top card, or on no card, where it is", () => {
    const top = { kind: "card", instanceId: id("top") } as const;
    expect(focusOnTop(top, under)).toBe(top);
    expect(focusOnTop({ kind: "playAreaSort" }, under)).toEqual({ kind: "playAreaSort" });
    expect(focusOnTop(null, under)).toBeNull();
  });
});
