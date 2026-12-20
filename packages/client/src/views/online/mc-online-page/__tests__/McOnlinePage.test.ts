// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-online-page.js";
import { collectStops } from "../../../../dom/element-stops.js";
import type { McOnlinePage } from "../McOnlinePage.js";
import type { OnlinePageModel } from "../mc-online-page.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<OnlinePageModel> = {}): OnlinePageModel => ({
  layout: "stacked",
  phone: false,
  backdrop: null,
  bar: { title: "Play online", backLabel: "TITLE", backGlyph: null },
  seat: null,
  name: { label: "Playing as Gareth", changeLabel: "Change name" },
  server: { label: "Room server: Official", changeLabel: "Change server" },
  host: { detail: "Set up a table.", label: "Host a room" },
  quick: {
    detail: "Find a seat.",
    toggle: { label: "Quick match", open: false, action: { type: "quick-open" } },
    form: null,
    looking: null,
    disabled: false,
  },
  join: { detail: "Type the code.", code: "", placeholder: "Room code", goLabel: "Join" },
  lanSupport: "LAN games: what works where",
  busy: false,
  message: null,
  elsewhere: null,
  live: {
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
    ],
  },
  ...over,
});

async function mount(m: OnlinePageModel): Promise<McOnlinePage> {
  const el = document.createElement("mc-online-page");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-online-page", () => {
  it("draws the seat card first in the controls only when the model has a seat, and dims it while busy", async () => {
    const none = await mount(model());
    expect(none.shadowRoot!.querySelector("mc-online-seat")).toBeNull();
    const seat = {
      heading: "You have a seat in room ABC234",
      detail: "Carry on.",
      label: "Continue here",
      target: "ABC234",
    };
    const el = await mount(model({ seat }));
    const card = el.shadowRoot!.querySelector<HTMLElement>("mc-online-seat")!;
    expect(card.parentElement!.firstElementChild).toBe(card);
    expect(card.hasAttribute("disabled")).toBe(false);
    const busy = await mount(model({ seat, busy: true }));
    expect(busy.shadowRoot!.querySelector("mc-online-seat")!.hasAttribute("disabled")).toBe(true);
  });

  it("composes the bar and the two panels, and reflects the layout", async () => {
    const el = await mount(model({ layout: "split", phone: true }));
    expect(el.getAttribute("layout")).toBe("split");
    expect(el.hasAttribute("phone")).toBe(true);
    const root = el.shadowRoot!;
    expect(root.querySelector("mc-top-bar")).not.toBeNull();
    for (const tag of ["mc-online-name-row", "mc-online-host", "mc-online-quick", "mc-online-join", "mc-online-live"])
      expect(root.querySelector(tag)).not.toBeNull();
  });

  it("gives every stop the pad and the specs walk, in order", async () => {
    const el = await mount(model());
    await Promise.all(
      [...el.shadowRoot!.querySelectorAll<HTMLElement & { updateComplete?: Promise<unknown> }>("*")].map(
        (child) => child.updateComplete,
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    const keys = collectStops(el).map((stop) => stop.key);
    expect(keys).toEqual(
      expect.arrayContaining(["back", "name", "server", "host", "code", "join", "live:ABC123:rejoin"]),
    );
    expect(keys.indexOf("name")).toBeLessThan(keys.indexOf("host"));
    expect(keys.indexOf("host")).toBeLessThan(keys.indexOf("code"));
    expect(keys.indexOf("code")).toBeLessThan(keys.indexOf("join"));
  });

  it("always draws the LAN support button, last in the Host and Join block, and it stays live while busy", async () => {
    const el = await mount(model({ busy: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const stops = collectStops(el);
    const keys = stops.map((stop) => stop.key);
    expect(keys.indexOf("lan-support")).toBeGreaterThan(keys.indexOf("join"));
    const chip = el.shadowRoot!.querySelector<HTMLElement>("mc-chip.lan-support")!;
    expect(chip.hasAttribute("disabled")).toBe(false);
    const heard: string[] = [];
    el.addEventListener("mc-online", (event) => heard.push(event.detail.type));
    const part = stops.find((stop) => stop.key === "lan-support")!.element;
    (part.shadowRoot?.querySelector<HTMLElement>("button") ?? part).click();
    expect(heard).toEqual(["lan-support"]);
  });

  it("says what the room server row and the try-another-server button ask for", async () => {
    const el = await mount(model({ message: "No open room has that code.", elsewhere: "Try another server" }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const heard: string[] = [];
    el.addEventListener("mc-online", (event) => heard.push(event.detail.type));
    const stops = collectStops(el);
    for (const key of ["name", "server", "elsewhere"]) {
      const part = stops.find((stop) => stop.key === key)!.element;
      (part.shadowRoot?.querySelector<HTMLElement>("button") ?? part).click();
    }
    expect(heard).toEqual(["name", "server", "elsewhere"]);
    el.model = model();
    await el.updateComplete;
    expect(collectStops(el).some((stop) => stop.key === "elsewhere")).toBe(false);
  });

  it("says the message under the controls, and hands the backdrop to its stylesheet", async () => {
    const el = await mount(model({ message: "Connecting…", backdrop: "/art.jpg" }));
    expect(el.shadowRoot!.querySelector(".message")!.textContent).toBe("Connecting…");
    expect(el.style.getPropertyValue("--online-backdrop")).toBe('url("/art.jpg")');
  });

  it("says back once for the bar's press", async () => {
    const el = await mount(model());
    const seen: unknown[] = [];
    el.addEventListener("mc-online", (event) => seen.push((event as CustomEvent).detail));
    el.shadowRoot!.querySelector("mc-top-bar")!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true }));
    expect(seen).toEqual([{ type: "back" }]);
  });

  it("draws LAN games above Live now and the LAN host button only when the model has them", async () => {
    const plain = await mount(model());
    expect(plain.shadowRoot!.querySelectorAll("mc-online-live")).toHaveLength(1);
    expect(plain.shadowRoot!.querySelector<HTMLElement & { lanLabel: string }>("mc-online-host")!.lanLabel).toBe("");
    const base = model();
    const el = await mount(
      model({
        host: { ...base.host, lan: { detail: "No internet needed.", label: "Host on this network" } },
        lan: { ...base.live, heading: "LAN games", rows: [] },
      }),
    );
    const lists = [...el.shadowRoot!.querySelectorAll<HTMLElement & { model: { heading: string } }>("mc-online-live")];
    expect(lists.map((list) => list.model.heading)).toEqual(["LAN games", "Live now"]);
    expect(el.shadowRoot!.querySelector<HTMLElement & { lanLabel: string }>("mc-online-host")!.lanLabel).toBe(
      "Host on this network",
    );
  });
});
