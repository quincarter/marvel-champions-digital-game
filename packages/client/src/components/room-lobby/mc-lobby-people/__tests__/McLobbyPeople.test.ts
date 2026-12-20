// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it } from "vitest";
import "../mc-lobby-people.js";
import type { McLobbyPeople } from "../McLobbyPeople.js";
import type { LobbyPeopleModel } from "../mc-lobby-people.types.js";

afterEach(() => document.body.replaceChildren());

const PEOPLE: LobbyPeopleModel = {
  heading: "People",
  compact: false,
  rows: [
    {
      id: "p1",
      name: "Ana (you)",
      role: "HOST",
      device: "Desk PC",
      platform: "windows",
      more: "Seat 1 · Different build",
      ping: "42 ms · Good",
      pingQuality: "good",
      line: "Ana (you) · Host · Seat 1",
    },
    {
      id: "p2",
      name: "Ben",
      role: "WATCHER",
      device: null,
      platform: null,
      more: null,
      ping: null,
      pingQuality: null,
      line: "Ben · Watcher",
    },
  ],
};

async function mount(model: LobbyPeopleModel): Promise<McLobbyPeople> {
  const element = document.createElement("mc-lobby-people") as McLobbyPeople;
  element.model = model;
  document.body.append(element);
  await element.updateComplete;
  return element;
}

describe("mc-lobby-people", () => {
  it("draws a card per person with the role boxed and the device in words beside its icon", async () => {
    const root = (await mount(PEOPLE)).shadowRoot!;
    expect(root.querySelector("mc-section-heading")!.label).toBe("People");
    const [ana, ben] = [...root.querySelectorAll(".person")];
    expect(ana!.querySelector(".name")?.textContent).toBe("Ana (you)");
    expect(ana!.querySelector(".role")?.textContent).toBe("HOST");
    expect(ana!.querySelector(".device span")?.textContent).toBe("Desk PC");
    expect(ana!.querySelector(".device svg")).not.toBeNull();
    expect(ana!.querySelector(".more")?.textContent).toBe("Seat 1 · Different build");
    expect(ben!.querySelector(".device")).toBeNull();
    expect(ben!.querySelector(".more")).toBeNull();
    expect(ana!.querySelector(".ping")?.textContent).toContain("42 ms · Good");
    expect(ana!.querySelector(".ping")?.getAttribute("data-quality")).toBe("good");
    expect(ben!.querySelector(".ping")).toBeNull();
  });

  it("draws one line each when compact", async () => {
    const root = (await mount({ ...PEOPLE, compact: true })).shadowRoot!;
    expect([...root.querySelectorAll(".line")].map((l) => l.textContent)).toEqual([
      "Ana (you) · Host · Seat 1",
      "Ben · Watcher",
    ]);
    expect(root.querySelector(".person")).toBeNull();
  });

  it("shows each person's ready-check answer in words on the full card, and none for who has none", async () => {
    const rows = PEOPLE.rows.map((row, at) => (at === 0 ? { ...row, ready: "Ready" } : row));
    const root = (await mount({ ...PEOPLE, rows })).shadowRoot!;
    expect(root.querySelector('[data-person="p1"] .ready')?.textContent).toBe("Ready");
    expect(root.querySelector('[data-person="p2"] .ready')).toBeNull();
  });

  it("carries the answer in the compact one-line form through the line itself", async () => {
    const rows = PEOPLE.rows.map((row) => ({ ...row, line: `${row.line} · Waiting`, ready: "Waiting" }));
    const root = (await mount({ ...PEOPLE, compact: true, rows })).shadowRoot!;
    expect(root.querySelector('.line[data-person="p2"]')?.textContent).toBe("Ben · Watcher · Waiting");
  });
});

describe("mc-lobby-people Remove (#1598)", () => {
  const remove = {
    stop: "remove-person:p2",
    label: "Remove",
    kind: "secondary" as const,
    aria: "Remove Ben from the room",
    command: { type: "setting" as const, key: "remove-person:p2" },
  };

  it("draws the host's Remove on a card and beside a compact line, under the lobby event", async () => {
    for (const compact of [false, true]) {
      const model: LobbyPeopleModel = {
        ...PEOPLE,
        compact,
        rows: [PEOPLE.rows[0]!, { ...PEOPLE.rows[1]!, remove }],
      };
      const element = await mount(model);
      const buttons = element.shadowRoot!.querySelectorAll("mc-lobby-button");
      expect(buttons).toHaveLength(1);
      expect((buttons[0] as unknown as { stop: string }).stop).toBe("remove-person:p2");
      const events: unknown[] = [];
      element.addEventListener("mc-room-lobby", (e) => events.push((e as CustomEvent).detail));
      buttons[0]!.dispatchEvent(
        new CustomEvent("mc-pressed", {
          detail: { action: remove.command, hold: false },
          bubbles: true,
          composed: true,
        }),
      );
      expect(events).toEqual([remove.command]);
      document.body.replaceChildren();
    }
  });
});
