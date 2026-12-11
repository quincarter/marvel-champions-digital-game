// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-pause-room";
import type { PauseRoomInput } from "../../pause.types";
import type { PauseEventDetail } from "../../shared/pause-events.types";

afterEach(() => document.body.replaceChildren());

const input = (confirm: boolean): PauseRoomInput => ({
  heading: "Room",
  coHosts: {
    heading: "Co-hosts",
    note: "Who takes over first.",
    rows: [
      {
        stop: "room:cohost:s2",
        title: "Ana",
        detail: "Co-host 1",
        selected: true,
        disabled: false,
        action: { type: "room-host", id: "cohost:s2" },
      },
    ],
  },
  handOver: {
    heading: "Hand over hosting",
    note: "Pass hosting to a seated player.",
    busy: false,
    rows: [
      {
        stop: "room:handover:s2",
        title: "Ana",
        detail: "Hand hosting to this player",
        selected: confirm,
        disabled: false,
        action: { type: "room-host", id: "handover:s2" },
      },
    ],
    confirm: confirm
      ? {
          title: "Hand over hosting?",
          body: "Ana will host this game.",
          yes: { stop: "room:handover-yes", label: "Hand over", action: { type: "room-host", id: "handover-yes" } },
          cancel: {
            stop: "room:handover-cancel",
            label: "Cancel",
            action: { type: "room-host", id: "handover-cancel" },
          },
        }
      : null,
  },
});

async function room(i: PauseRoomInput | null, tone: "paper" | "ink" = "paper") {
  const el = document.createElement("mc-pause-room");
  el.input = i;
  el.tone = tone;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const press = (el: HTMLElement, stop: string): void => {
  el.shadowRoot!.querySelector<HTMLElement>(`[data-stop="${stop}"]`)!.dispatchEvent(
    new CustomEvent("mc-press", { bubbles: true, composed: true }),
  );
};

describe("mc-pause-room", () => {
  it("draws nothing without input", async () => {
    expect((await room(null)).shadowRoot!.querySelector("section")).toBeNull();
  });

  it("draws the groups with one stop per row and no confirm until a player is picked", async () => {
    const el = await room(input(false));
    const stops = [...el.shadowRoot!.querySelectorAll("[data-stop]")].map((n) => n.getAttribute("data-stop"));
    expect(stops).toEqual(["room:cohost:s2", "room:handover:s2"]);
    expect(el.shadowRoot!.querySelector(".confirm")).toBeNull();
  });

  it("says each press as a room-host event", async () => {
    const el = await room(input(true), "ink");
    const seen: PauseEventDetail[] = [];
    el.addEventListener("mc-pause", (e) => seen.push(e.detail));
    press(el, "room:cohost:s2");
    press(el, "room:handover:s2");
    press(el, "room:handover-yes");
    press(el, "room:handover-cancel");
    expect(seen).toEqual([
      { type: "room-host", id: "cohost:s2" },
      { type: "room-host", id: "handover:s2" },
      { type: "room-host", id: "handover-yes" },
      { type: "room-host", id: "handover-cancel" },
    ]);
    expect(el.getAttribute("tone")).toBe("ink");
  });
});
