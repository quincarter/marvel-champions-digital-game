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

  it("draws the People group's Remove rows as stops, alone when there is no hand-over or Ready check", async () => {
    const people = {
      heading: "People",
      rows: [
        {
          stop: "remove-person:p2",
          title: "Remove Ana from the room",
          detail: "Player",
          selected: false,
          disabled: false,
          action: { type: "room-host" as const, id: "remove:p2" },
        },
      ],
    };
    const alone = await room({ ...input(false), hosting: false, people });
    expect([...alone.shadowRoot!.querySelectorAll("[data-stop]")].map((n) => n.getAttribute("data-stop"))).toEqual([
      "remove-person:p2",
    ]);
    expect(alone.shadowRoot!.querySelector(".people .label")!.textContent).toBe("People");
    const seen: PauseEventDetail[] = [];
    alone.addEventListener("mc-pause", (e) => seen.push(e.detail));
    press(alone, "remove-person:p2");
    expect(seen).toEqual([{ type: "room-host", id: "remove:p2" }]);
    document.body.replaceChildren();
    const none = await room({ ...input(false), people: { heading: "People", rows: [] } });
    expect(none.shadowRoot!.querySelector(".people")).toBeNull();
  });

  it("draws the Ready check row first, and alone when the room offers no hand-over", async () => {
    const ready = {
      heading: "Ready check",
      note: "Asks everyone seated if they're ready.",
      row: {
        stop: "room:ready",
        title: "Ready check",
        detail: "2 of 3 ready",
        selected: false,
        disabled: false,
        action: { type: "room-host" as const, id: "ready-check" },
      },
    };
    const both = await room({ ...input(false), ready });
    const stops = [...both.shadowRoot!.querySelectorAll("[data-stop]")].map((n) => n.getAttribute("data-stop"));
    expect(stops).toEqual(["room:ready", "room:cohost:s2", "room:handover:s2"]);
    document.body.replaceChildren();
    const alone = await room({ ...input(false), hosting: false, ready });
    expect([...alone.shadowRoot!.querySelectorAll("[data-stop]")].map((n) => n.getAttribute("data-stop"))).toEqual([
      "room:ready",
    ]);
    const seen: PauseEventDetail[] = [];
    alone.addEventListener("mc-pause", (e) => seen.push(e.detail));
    press(alone, "room:ready");
    expect(seen).toEqual([{ type: "room-host", id: "ready-check" }]);
  });
});
