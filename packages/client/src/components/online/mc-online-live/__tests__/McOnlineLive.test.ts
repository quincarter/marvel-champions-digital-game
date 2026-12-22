// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-online-live.js";
import type { McOnlineLive } from "../McOnlineLive.js";
import type { OnlineLiveFiltersModel, OnlineLiveModel } from "../mc-online-live.types.js";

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

  it("says a row's own action where it has one: a room server found on the network", async () => {
    const m = model();
    const action = { type: "lan-server" as const, url: "http://192.168.1.6:8787" };
    const el = await mount({ ...m, rows: [{ ...m.rows[1]!, key: `lan-server:${action.url}`, action }] });
    const heard = vi.fn();
    el.addEventListener("mc-online", (event) => heard((event as CustomEvent).detail));
    chips(el)[0]!.click();
    expect(heard).toHaveBeenCalledExactlyOnceWith(action);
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

  describe("search, filters and row menu (#1598)", () => {
    const filters = (open: boolean, over: Partial<OnlineLiveFiltersModel> = {}): OnlineLiveFiltersModel => ({
      query: "ga",
      placeholder: "Search rooms",
      toggle: { label: "Filters", open, action: { type: "live-filters-open" } },
      groups: [
        {
          id: "difficulty",
          label: "Difficulty",
          chips: [
            {
              key: "live-filter:difficulty:any",
              label: "Any",
              selected: true,
              action: { type: "live-filter", patch: {} },
            },
            {
              key: "live-filter:difficulty:expert",
              label: "Expert",
              selected: false,
              action: { type: "live-filter", patch: { difficulty: "expert" } },
            },
          ],
        },
      ],
      clear: { label: "Clear filters", action: { type: "live-clear" } },
      note: "2 rooms hidden by filters",
      ...over,
    });
    const stops = (el: HTMLElement) => chips(el).map((c) => (c as unknown as { stop: string }).stop);
    const heardOf = (el: HTMLElement) => {
      const heard = vi.fn();
      el.addEventListener("mc-online", (event) => heard((event as CustomEvent).detail));
      return heard;
    };

    it("says the typed text as live-query from the search field", async () => {
      const el = await mount(model({ filters: filters(false) }));
      const bar = el.shadowRoot!.querySelector("mc-search-bar")!;
      expect(bar.getAttribute("search-stop")).toBe("live-search");
      const heard = heardOf(el);
      bar.dispatchEvent(new CustomEvent("mc-search", { detail: { value: "gareth" }, bubbles: true, composed: true }));
      expect(heard).toHaveBeenCalledExactlyOnceWith({ type: "live-query", text: "gareth" });
    });

    it("draws the groups only while Filters is open, and a chip says its action", async () => {
      const closed = await mount(model({ filters: filters(false) }));
      expect(closed.shadowRoot!.querySelector(".groups")).toBeNull();
      expect(stops(closed)).toContain("live-filters");
      expect(stops(closed)).toContain("live-clear");
      expect(closed.shadowRoot!.querySelector(".note")!.textContent).toBe("2 rooms hidden by filters");
      const el = await mount(model({ filters: filters(true) }));
      expect(el.shadowRoot!.querySelector(".group-label")!.textContent).toBe("Difficulty");
      expect(stops(el)).toContain("live-filter:difficulty:expert");
      const heard = heardOf(el);
      chips(el)[stops(el).indexOf("live-filter:difficulty:expert")]!.click();
      expect(heard).toHaveBeenCalledExactlyOnceWith({ type: "live-filter", patch: { difficulty: "expert" } });
      chips(el)[stops(el).indexOf("live-clear")]!.click();
      expect(heard).toHaveBeenLastCalledWith({ type: "live-clear" });
      chips(el)[stops(el).indexOf("live-filters")]!.click();
      expect(heard).toHaveBeenLastCalledWith({ type: "live-filters-open" });
    });

    it("leaves out Clear filters when nothing narrows the list", async () => {
      const el = await mount(model({ filters: filters(false, { clear: null, note: null }) }));
      expect(stops(el)).not.toContain("live-clear");
      expect(el.shadowRoot!.querySelector(".note")).toBeNull();
    });

    const menuRows = (): OnlineLiveModel["rows"] => {
      const m = model();
      const item = (key: string, id: "hide-room" | "report") => ({
        id,
        key: key + ":menu:" + id,
        label: id === "report" ? "Report" : "Hide this room",
        action: { type: "live-menu", action: id, target: "XYZ789", place: "official:XYZ789" } as const,
      });
      return [
        { ...m.rows[1]!, menu: [item(m.rows[1]!.key, "hide-room"), item(m.rows[1]!.key, "report")] },
        { ...m.rows[0]!, menu: [item(m.rows[0]!.key, "report")], hidden: true },
      ];
    };

    it("says the toggle for its \u22ef chip, draws a menu only for an open row and says an item's action", async () => {
      const rows = menuRows();
      const el = await mount(model({ rows }));
      expect(el.shadowRoot!.querySelector(".menu")).toBeNull();
      const more = () => chips(el).find((c) => (c as unknown as { stop: string }).stop === "live:XYZ789:join:menu")!;
      expect(more().getAttribute("aria-label")).toBe("More");
      expect(more().getAttribute("aria-expanded")).toBe("false");
      const heard = heardOf(el);
      more().click();
      await el.updateComplete;
      expect(heard).toHaveBeenCalledExactlyOnceWith({ type: "live-menu-toggle", row: "live:XYZ789:join" });
      // The element keeps no menu state: nothing opens until the model says so.
      expect(el.shadowRoot!.querySelector(".menu")).toBeNull();
      el.model = model({ rows: [{ ...rows[0]!, open: true }, rows[1]!] });
      await el.updateComplete;
      expect(el.shadowRoot!.querySelectorAll(".menu")).toHaveLength(1);
      expect(more().getAttribute("aria-expanded")).toBe("true");
      expect(stops(el)).toContain("live:XYZ789:join:menu:report");
      heard.mockClear();
      chips(el)[stops(el).indexOf("live:XYZ789:join:menu:report")]!.click();
      expect(heard).toHaveBeenCalledExactlyOnceWith({
        type: "live-menu",
        action: "report",
        target: "XYZ789",
        place: "official:XYZ789",
      });
    });

    it("draws the chip that shows hidden rooms under an empty note", async () => {
      const action = { type: "live-filter", patch: { showHidden: true } } as const;
      const el = await mount(model({ rows: [], emptyAction: { label: "Show hidden (2)", action } }));
      const heard = heardOf(el);
      expect(stops(el)).toContain("live-empty-show");
      chips(el)[stops(el).indexOf("live-empty-show")]!.click();
      expect(heard).toHaveBeenCalledExactlyOnceWith(action);
    });

    it("marks a hidden room", async () => {
      const el = await mount(model({ rows: menuRows() }));
      const entries = el.shadowRoot!.querySelectorAll(".entry");
      expect(entries[0]!.hasAttribute("data-hidden")).toBe(false);
      expect(entries[1]!.hasAttribute("data-hidden")).toBe(true);
    });
  });
});
