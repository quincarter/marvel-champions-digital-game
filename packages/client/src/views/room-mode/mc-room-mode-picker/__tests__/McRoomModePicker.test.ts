// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-room-mode-picker.js";
import { collectStops } from "../../../../dom/element-stops.js";
import type { RoomModeEventDetail } from "../../../../components/room-mode/shared/room-mode-events.types.js";
import type { RoomModePickerModel } from "../mc-room-mode-picker.types.js";

afterEach(() => document.body.replaceChildren());

const tile = (mode: "standard" | "epic" | "competitive" | "campaign", picked: boolean) => ({
  mode,
  title: mode,
  tagline: "t",
  art: [null],
  picked,
  flag: "✔",
});

const model = (over: Partial<RoomModePickerModel> = {}): RoomModePickerModel => ({
  title: "Choose a game mode",
  tiles: [tile("standard", true), tile("epic", false), tile("competitive", false), tile("campaign", false)],
  info: { title: "Standard", tagline: "One table.", facts: [{ label: "Who plays", text: "One to four." }] },
  cancelLabel: "Close",
  playLabel: "Now: Standard",
  playDisabled: "already the mode",
  ...over,
});

async function mount(m: RoomModePickerModel) {
  const el = document.createElement("mc-room-mode-picker");
  el.model = m;
  document.body.append(el);
  const seen: RoomModeEventDetail[] = [];
  el.addEventListener("mc-room-mode", (event) => seen.push(event.detail));
  for (let pass = 0; pass < 4; pass++) {
    await el.updateComplete;
    const walk = async (root: ParentNode): Promise<void> => {
      for (const child of root.querySelectorAll<HTMLElement & { updateComplete?: Promise<unknown> }>("*")) {
        await child.updateComplete;
        if (child.shadowRoot) await walk(child.shadowRoot);
      }
    };
    await walk(el.shadowRoot!);
  }
  return { el, seen };
}

const stopOf = (el: HTMLElement, key: string) => collectStops(el).find((s) => s.key === key)!.element;

describe("mc-room-mode-picker", () => {
  it("offers the four boxes, then Close and Play, as the stops", async () => {
    const { el } = await mount(model());
    expect(collectStops(el).map((s) => s.key)).toEqual([
      "mode:standard",
      "mode:epic",
      "mode:competitive",
      "mode:campaign",
      "cancel",
      "play",
    ]);
  });

  it("says pick for a box, once, and play and cancel for the buttons", async () => {
    const { el, seen } = await mount(model({ playDisabled: undefined, playLabel: "Play Epic" }));
    stopOf(el, "mode:epic").click();
    stopOf(el, "play").click();
    stopOf(el, "cancel").click();
    expect(seen).toEqual([{ type: "pick", mode: "epic" }, { type: "play" }, { type: "cancel" }]);
  });

  it("does nothing on Play while the pick is the room's mode", async () => {
    const { el, seen } = await mount(model());
    stopOf(el, "play").click();
    expect(seen).toEqual([]);
  });

  it("cancels from the scrim, and shows the info panel of the mode in focus", async () => {
    const { el, seen } = await mount(model());
    el.shadowRoot!.querySelector("mc-dialog")!.dispatchEvent(new CustomEvent("mc-dialog-dismiss", { bubbles: true }));
    expect(seen).toEqual([{ type: "cancel" }]);
    expect(
      el.shadowRoot!.querySelector<HTMLElement & { model: { title: string } }>("mc-room-mode-info")!.model.title,
    ).toBe("Standard");
  });
});
