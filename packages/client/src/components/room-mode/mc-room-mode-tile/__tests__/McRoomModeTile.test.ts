// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-room-mode-tile.js";
import type { RoomModeEventDetail } from "../../shared/room-mode-events.types.js";
import type { McRoomModeTile } from "../McRoomModeTile.js";
import type { RoomModeTileModel } from "../mc-room-mode-tile.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<RoomModeTileModel> = {}): RoomModeTileModel => ({
  mode: "epic",
  title: "Epic",
  tagline: "Many tables.",
  art: ["/a.jpg"],
  picked: false,
  flag: "✔",
  ...over,
});

async function mount(m: RoomModeTileModel): Promise<{ el: McRoomModeTile; seen: RoomModeEventDetail[] }> {
  const el = document.createElement("mc-room-mode-tile");
  el.model = m;
  document.body.append(el);
  const seen: RoomModeEventDetail[] = [];
  el.addEventListener("mc-room-mode", (event) => seen.push(event.detail));
  await el.updateComplete;
  return { el, seen };
}

const card = (el: HTMLElement) => el.shadowRoot!.querySelector<HTMLElement>("mc-press-card")!;

describe("mc-room-mode-tile", () => {
  it("is the mode's stop, selected and flagged only when picked", async () => {
    const plain = await mount(model());
    expect((card(plain.el) as unknown as { stop: string }).stop).toBe("mode:epic");
    expect(plain.el.shadowRoot!.querySelector(".flag")).toBeNull();
    const picked = await mount(model({ picked: true }));
    expect(picked.el.shadowRoot!.querySelector(".flag")!.textContent).toBe("✔");
    expect((card(picked.el) as unknown as { selected: boolean }).selected).toBe(true);
  });

  it("splits two pictures with VS, and a single one has none", async () => {
    const two = await mount(model({ art: ["/a.jpg", "/b.jpg"] }));
    expect(two.el.shadowRoot!.querySelectorAll("img")).toHaveLength(2);
    expect(two.el.shadowRoot!.querySelector(".vs")!.textContent).toBe("VS");
    const one = await mount(model());
    expect(one.el.shadowRoot!.querySelector(".vs")).toBeNull();
  });

  it("says pick for a press", async () => {
    const { el, seen } = await mount(model());
    card(el).click();
    expect(seen).toEqual([{ type: "pick", mode: "epic" }]);
  });

  it("says over for a mouse resting on it and off it, and nothing for a finger", async () => {
    const { el, seen } = await mount(model());
    const pointer = (type: string, pointerType: string) => {
      const event = new Event(type) as Event & { pointerType: string };
      event.pointerType = pointerType;
      card(el).dispatchEvent(event);
    };
    pointer("pointerenter", "touch");
    pointer("pointerenter", "mouse");
    pointer("pointerleave", "mouse");
    expect(seen).toEqual([
      { type: "over", mode: "epic" },
      { type: "over", mode: null },
    ]);
  });
});
