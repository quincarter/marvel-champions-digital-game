// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../../../scenes/keys.js";
import {
  focusAfterHide,
  ONLINE_ORDER,
  onlineFocusHandlers,
  onlineStopsOf,
  type OnlineFocusHooks,
} from "./online-route-focus.js";

function setup(running: string[] = [], menuOpen = false) {
  const scroller = { scrollBy: vi.fn() };
  const back = vi.fn();
  const hooks = {
    host: { runningKeys: () => running, getScene: () => null },
    back,
    closeMenu: () => menuOpen,
    scroller: () => scroller,
  } as unknown as OnlineFocusHooks;
  return { handlers: onlineFocusHandlers(["back"], hooks), scroller, back };
}

afterEach(() => document.body.replaceChildren());

describe("onlineFocusHandlers", () => {
  it("B and Escape press Back, which cancels an opening room first", () => {
    const s = setup();
    s.handlers.onCancel?.();
    expect(s.back).toHaveBeenCalledTimes(1);
  });

  it("B and Escape close an open row menu first and do not go back", () => {
    const s = setup([], true);
    s.handlers.onCancel?.();
    expect(s.back).not.toHaveBeenCalled();
  });

  it("the right stick scrolls the page, but not while a field has the caret", () => {
    const s = setup();
    s.handlers.onScroll?.(0, 30, 16);
    expect(s.scroller.scrollBy).toHaveBeenCalledWith({ top: 30 });
    const input = document.createElement("input");
    document.body.append(input);
    input.focus();
    s.handlers.onScroll?.(0, 30, 16);
    expect(s.scroller.scrollBy).toHaveBeenCalledTimes(1);
  });

  it("holds the page while the name prompt or the rejoin sheet is up", () => {
    expect(setup().handlers.blocked?.()).toBe(false);
    for (const key of [SCENES.onlineName, SCENES.rejoin, SCENES.optionNotice])
      expect(setup([key]).handlers.blocked?.(), key).toBe(true);
  });
});

describe("onlineStopsOf", () => {
  it("reaches the LAN games and the room servers found on the network, before Live now (#1454)", () => {
    const root = document.createElement("div");
    for (const key of ["lan:a", "lan-server:http://192.168.1.6:8787", "live:b"]) {
      const button = document.createElement("button");
      button.dataset.stop = key;
      root.append(button);
    }
    document.body.append(root);
    const { order } = onlineStopsOf(root);
    expect(order.filter((id) => root.querySelector(`[data-stop="${id}"]`))).toEqual([
      "lan:a",
      "lan-server:http://192.168.1.6:8787",
      "live:b",
    ]);
  });

  it("walks Back, the name, Host, the code and Join, then the Live now rows in the order they are drawn", () => {
    const root = document.createElement("div");
    for (const key of ["live:b", "join", "live:a", "host", "name", "back", "code"]) {
      const stop = document.createElement("button");
      stop.dataset.stop = key;
      root.append(stop);
    }
    document.body.append(root);
    const { order, stops } = onlineStopsOf(root);
    expect(order.slice(0, ONLINE_ORDER.length)).toEqual([...ONLINE_ORDER]);
    expect(order.slice(ONLINE_ORDER.length)).toEqual(["live-both", "live:b", "live:a"]);
    expect(stops.map((stop) => stop.id).sort()).toContain("host");
  });

  it("walks Quick match (the button, its pick chips, Find a seat) between Host and the code", () => {
    const root = document.createElement("div");
    for (const key of ["join", "quick-go", "code", "quick:kind:any", "quick", "quick-search", "host-lan", "host"]) {
      const stop = document.createElement("button");
      stop.dataset.stop = key;
      root.append(stop);
    }
    document.body.append(root);
    const { order } = onlineStopsOf(root);
    expect(order.slice(order.indexOf("host"), order.indexOf("join"))).toEqual([
      "host",
      "host-lan",
      "quick-go",
      "quick:kind:any",
      "quick",
      "quick-search",
      "code",
    ]);
  });

  it("walks Host on this network after Host, then Look for LAN games, the LAN rows, the switch and the Live now rows", () => {
    const root = document.createElement("div");
    for (const key of ["live:x", "lan:AAA111:join:http://a", "live-both", "lan-look", "host-lan", "host", "join"]) {
      const stop = document.createElement("button");
      stop.dataset.stop = key;
      root.append(stop);
    }
    document.body.append(root);
    const { order } = onlineStopsOf(root);
    expect(order.indexOf("host-lan")).toBe(order.indexOf("host") + 1);
    expect(order.slice(ONLINE_ORDER.indexOf("lan-look"))).toEqual([
      "lan-look",
      "lan:AAA111:join:http://a",
      "live-both",
      "live:x",
    ]);
  });
});

describe("focus after Hide (#1598)", () => {
  const before = ["live-search", "live:AAA:join", "live:BBB:join", "live:CCC:join:official"];
  it("goes to the next row that is still listed", () => {
    expect(
      focusAfterHide("live:AAA:join:menu:hide-room", before, [
        "live-search",
        "live:BBB:join",
        "live:CCC:join:official",
      ]),
    ).toBe("live:BBB:join");
    expect(focusAfterHide("live:BBB:join:menu:hide-host", before, ["live-search", "live:CCC:join:official"])).toBe(
      "live:CCC:join:official",
    );
  });
  it("skips a following row the hide took away too (a host's rooms)", () => {
    expect(focusAfterHide("live:AAA:join:menu:hide-host", before, ["live-search", "live:CCC:join:official"])).toBe(
      "live:CCC:join:official",
    );
  });
  it("goes to the search box when no row after it is left", () => {
    expect(focusAfterHide("live:CCC:join:official:menu:hide-room", before, ["live-search", "live:AAA:join"])).toBe(
      "live-search",
    );
    expect(focusAfterHide(null, before, ["live-search"])).toBe("live-search");
  });
  it("stays on the row when it is still there (shown dimmed)", () => {
    expect(focusAfterHide("live:AAA:join:menu:hide-room", before, before)).toBe("live:AAA:join");
  });
});
