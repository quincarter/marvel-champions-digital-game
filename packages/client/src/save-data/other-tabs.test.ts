import { describe, expect, test } from "vitest";
import { OtherTabs, type ChannelLike } from "./other-tabs.js";

/** A browser's BroadcastChannel of one name: each channel hears the others' posts, never its own. */
function browser() {
  const channels: ChannelLike[] = [];
  return (): ChannelLike => {
    const channel: ChannelLike = {
      onmessage: null,
      postMessage: (data) => {
        for (const other of channels) if (other !== channel) other.onmessage?.({ data } as MessageEvent);
      },
    };
    channels.push(channel);
    return channel;
  };
}

function tab(open: () => ChannelLike | null, reload: () => void = () => undefined) {
  const did: string[] = [];
  const tabs = new OtherTabs({
    open,
    seal: () => {
      did.push("seal");
      return { storage: null, release: () => void did.push("release") };
    },
    reload: () => {
      did.push("reload");
      reload();
    },
  });
  return { tabs, did };
}

describe("an import and the app's other tabs (PR #1447 review)", () => {
  test("every other tab seals its writes and reloads, once; the importing tab does not react", () => {
    const open = browser();
    const [a, b, c] = [tab(open), tab(open), tab(open)];
    for (const one of [a, b, c]) one.tabs.listen();
    expect(a.tabs.begin()).toBe(true);
    a.tabs.announce();
    a.tabs.announce();
    expect(a.did).toEqual([]);
    expect(b.did).toEqual(["seal", "reload"]);
    expect(c.did).toEqual(["seal", "reload"]);
  });

  test("a tab already reloading starts no import; one that is importing is not cut off, until its import fails", () => {
    const open = browser();
    const [a, b, c] = [tab(open), tab(open), tab(open)];
    for (const one of [a, b, c]) one.tabs.listen();
    expect(c.tabs.begin()).toBe(true);
    a.tabs.announce();
    expect(b.tabs.begin()).toBe(false);
    expect(c.did).toEqual([]);
    c.tabs.failed();
    a.tabs.announce();
    expect(c.did).toEqual(["seal", "reload"]);
  });

  test("a reload the browser refuses gives the writes back", () => {
    const open = browser();
    const a = tab(open);
    const b = tab(open, () => {
      throw new Error("blocked");
    });
    b.tabs.listen();
    a.tabs.announce();
    expect(b.did).toEqual(["seal", "reload", "release"]);
    expect(b.tabs.begin()).toBe(true);
  });

  test("without BroadcastChannel nothing is sent or heard, and an import goes ahead", () => {
    const a = tab(() => null);
    a.tabs.listen();
    expect(a.tabs.begin()).toBe(true);
    expect(() => a.tabs.announce()).not.toThrow();
    expect(a.did).toEqual([]);
  });
});
