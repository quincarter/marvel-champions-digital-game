// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-online-live.js";
import type { McOnlineLive } from "../McOnlineLive.js";
import type { OnlineLiveModel } from "../mc-online-live.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<OnlineLiveModel> = {}): OnlineLiveModel => ({
  heading: "Live now",
  emptyTitle: "No rooms yet.",
  emptyBody: "Rooms you host appear here.",
  ping: null,
  both: null,
  rows: [
    {
      key: "live:ABC123:rejoin",
      badge: "H",
      title: "ABC123",
      detail: "Hosted by you",
      actionLabel: "Rejoin",
      target: "ABC123",
      disabled: false,
    },
    {
      key: "live:XYZ789:join",
      badge: "G",
      title: "Gareth's room",
      detail: "1/2 seats",
      actionLabel: "Join",
      target: "XYZ789",
      disabled: false,
    },
  ],
  ...over,
});

async function mount(m: OnlineLiveModel): Promise<McOnlineLive> {
  const el = document.createElement("mc-online-live");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const chips = (el: HTMLElement) => [...el.shadowRoot!.querySelectorAll<HTMLElement>("mc-chip")];

describe("mc-online-live", () => {
  it("shows the ping line in words, and nothing when there is none", async () => {
    const el = await mount(model({ ping: "Ping to the server 35 ms · Good" }));
    expect(el.shadowRoot!.querySelector(".ping")!.textContent).toBe("Ping to the server 35 ms · Good");
    expect((await mount(model())).shadowRoot!.querySelector(".ping")).toBeNull();
  });

  it("draws a row and a stop per room, keyed by code and action", async () => {
    const el = await mount(model());
    expect(el.shadowRoot!.querySelectorAll("mc-list-row")).toHaveLength(2);
    expect(chips(el).map((c) => (c as unknown as { stop: string }).stop)).toEqual([
      "live:ABC123:rejoin",
      "live:XYZ789:join",
    ]);
  });

  it("says the room to open when a row's button is pressed", async () => {
    const el = await mount(model());
    const heard = vi.fn();
    el.addEventListener("mc-online", (event) => heard((event as CustomEvent).detail));
    chips(el)[1]!.click();
    expect(heard).toHaveBeenCalledExactlyOnceWith({ type: "live", target: "XYZ789" });
  });

  it("says which server the room is on when both are listed", async () => {
    const m = model();
    const el = await mount({
      ...m,
      rows: [{ ...m.rows[1]!, key: "live:XYZ789:join:official", server: { id: "official", label: "Official" } }],
    });
    const row = el.shadowRoot!.querySelector("mc-list-row")!;
    expect(row.model!.stamp).toEqual({ label: "Official", tone: "ink" });
    const heard = vi.fn();
    el.addEventListener("mc-online", (event) => heard((event as CustomEvent).detail));
    chips(el)[0]!.click();
    expect(heard).toHaveBeenCalledExactlyOnceWith({ type: "live", target: "XYZ789", server: "official" });
  });

  it("switches the official server's rooms on and off, with no switch when there is nothing to mix", async () => {
    expect(chips(await mount(model())).map((c) => (c as unknown as { stop: string }).stop)).not.toContain("live-both");
    const heard = vi.fn();
    for (const on of [false, true]) {
      const el = await mount(model({ rows: [], both: { label: "Official rooms too", on, disabled: false } }));
      el.addEventListener("mc-online", (event) => heard((event as CustomEvent).detail));
      chips(el)[0]!.click();
      expect(heard).toHaveBeenLastCalledWith({ type: "both", on: !on });
    }
  });

  it("says there are no rooms in place of the rows", async () => {
    const el = await mount(model({ rows: [] }));
    expect(el.shadowRoot!.querySelector("mc-list-row")).toBeNull();
    expect(el.shadowRoot!.querySelector<HTMLElement & { message: string }>("mc-empty-state")!.message).toBe(
      "No rooms yet.",
    );
  });

  it("presses nothing on a disabled row", async () => {
    const m = model();
    const el = await mount({ ...m, rows: [{ ...m.rows[0]!, disabled: true }] });
    const heard = vi.fn();
    el.addEventListener("mc-online", heard);
    chips(el)[0]!.click();
    expect(heard).not.toHaveBeenCalled();
  });

  it("says a LAN row's room and server, keyed by code, action and server", async () => {
    const m = model();
    const key = "lan:XYZ789:join:http://192.168.1.5:8787";
    const el = await mount({ ...m, rows: [{ ...m.rows[1]!, key, url: "http://192.168.1.5:8787" }] });
    expect((chips(el)[0] as unknown as { stop: string }).stop).toBe(key);
    const heard = vi.fn();
    el.addEventListener("mc-online", (event) => heard((event as CustomEvent).detail));
    chips(el)[0]!.click();
    expect(heard).toHaveBeenCalledExactlyOnceWith({
      type: "lan",
      target: "XYZ789",
      url: "http://192.168.1.5:8787",
    });
  });

  it("offers to look in place of the rows, as the lan-look stop", async () => {
    const el = await mount(
      model({ look: { body: "Your phone will ask.", label: "Look for LAN games", disabled: false } }),
    );
    expect(el.shadowRoot!.querySelector("mc-list-row")).toBeNull();
    expect(el.shadowRoot!.querySelector<HTMLElement & { message: string }>("mc-empty-state")!.message).toBe(
      "Your phone will ask.",
    );
    const heard = vi.fn();
    el.addEventListener("mc-online", (event) => heard((event as CustomEvent).detail));
    expect((chips(el)[0] as unknown as { stop: string }).stop).toBe("lan-look");
    chips(el)[0]!.click();
    expect(heard).toHaveBeenCalledExactlyOnceWith({ type: "lan-look" });
  });

  it("marks a room with a password with its lock label where the server badge would be (#1454)", async () => {
    const m = model();
    const el = await mount({ ...m, rows: [{ ...m.rows[1]!, lock: "Password" }, m.rows[0]!] });
    const rows = [
      ...el.shadowRoot!.querySelectorAll<HTMLElement & { model: { stamp?: { label: string } } }>("mc-list-row"),
    ];
    expect(rows[0]!.model.stamp?.label).toBe("Password");
    expect(rows[1]!.model.stamp).toBeUndefined();
  });
});
