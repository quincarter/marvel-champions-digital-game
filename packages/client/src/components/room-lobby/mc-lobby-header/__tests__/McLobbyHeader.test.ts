// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it } from "vitest";
import "../mc-lobby-header.js";
import type { McLobbyHeader } from "../McLobbyHeader.js";
import type { LobbyEvent, LobbyHeaderModel } from "../../room-lobby.types.js";

afterEach(() => document.body.replaceChildren());

const MODEL: LobbyHeaderModel = {
  title: "Room",
  backLabel: "Leave",
  backName: "Leave",
  backGlyph: null,
  role: "Host",
  eyebrow: "ROOM",
  code: "ABCD",
  copy: { stop: "copy", label: "Copy link", kind: "onInk", command: { type: "copy-link" } },
  listed: { stop: "listed", label: "Live now: off", kind: "onInk", command: { type: "setting", key: "listed" } },
  lanQr: null,
  connection: "Reconnecting",
  ping: "Ping 42 ms · Good",
  hidden: false,
};

async function mount(model: LobbyHeaderModel): Promise<McLobbyHeader> {
  const element = document.createElement("mc-lobby-header") as McLobbyHeader;
  element.model = model;
  document.body.append(element);
  await element.updateComplete;
  return element;
}

const heard = (element: McLobbyHeader): LobbyEvent[] => {
  const seen: LobbyEvent[] = [];
  element.addEventListener("mc-room-lobby", (event) => seen.push((event as CustomEvent<LobbyEvent>).detail));
  return seen;
};

const press = (element: McLobbyHeader, selector: string): void =>
  element
    .shadowRoot!.querySelector<HTMLElement>(selector)!
    .shadowRoot!.querySelector<HTMLElement>("mc-button")!
    .click();

describe("mc-lobby-header", () => {
  it("shows the code and the connection line", async () => {
    const element = await mount(MODEL);
    expect(element.shadowRoot!.querySelector(".code")!.textContent).toBe("ABCD");
    expect(element.shadowRoot!.querySelector(".connection")!.textContent).toBe("Reconnecting");
  });

  it("shows this device's ping in words, and nothing when there is none", async () => {
    const element = await mount(MODEL);
    expect(element.shadowRoot!.querySelector(".ping")!.textContent).toBe("Ping 42 ms · Good");
    const none = await mount({ ...MODEL, ping: null });
    expect(none.shadowRoot!.querySelector(".ping")).toBeNull();
  });

  it("raises copy-link and the Live now setting through its buttons", async () => {
    const element = await mount(MODEL);
    const seen = heard(element);
    await Promise.all(
      [".copy", ".listed"].map(
        (s) =>
          (element.shadowRoot!.querySelector(s) as HTMLElement & { updateComplete: Promise<boolean> }).updateComplete,
      ),
    );
    press(element, ".copy");
    press(element, ".listed");
    expect(seen).toEqual([{ type: "copy-link" }, { type: "setting", key: "listed" }]);
  });

  it("shows a LAN room's QR code button after Copy link, and raises its setting", async () => {
    const lanQr: LobbyHeaderModel["lanQr"] = {
      stop: "lan-qr",
      label: "QR code",
      kind: "onInk",
      command: { type: "setting", key: "lan-qr" },
    };
    const element = await mount({ ...MODEL, listed: null, lanQr });
    const seen = heard(element);
    const strip = element.shadowRoot!.querySelector(".strip")!;
    expect(strip.classList.contains("lan")).toBe(true);
    expect([...strip.querySelectorAll("mc-lobby-button")].map((b) => b.className)).toEqual(["copy", "qr"]);
    await (element.shadowRoot!.querySelector(".qr") as HTMLElement & { updateComplete: Promise<boolean> })
      .updateComplete;
    press(element, ".qr");
    expect(seen).toEqual([{ type: "setting", key: "lan-qr" }]);
    expect((await mount(MODEL)).shadowRoot!.querySelector(".qr")).toBeNull();
  });

  it("shows a server's mark in the strip when it has one, and nothing for the official server's", async () => {
    const branding: LobbyHeaderModel["branding"] = {
      name: "Own rooms",
      logo: "blob:logo",
      still: false,
      short: false,
      toggle: {
        stop: "branding",
        label: "Hide branding",
        kind: "onInk",
        command: { type: "setting", key: "branding" },
      },
    };
    const element = await mount({ ...MODEL, branding });
    expect(element.shadowRoot!.querySelector(".strip")!.classList.contains("branded")).toBe(true);
    expect(element.shadowRoot!.querySelector("mc-lobby-brand")).not.toBeNull();
    expect(element.shadowRoot!.querySelector(".strip")!.classList.contains("short")).toBe(false);
    // A short screen keeps the strip's one row: the mark is flagged for the stylesheet.
    const short = await mount({ ...MODEL, branding: { ...branding!, toggle: null, short: true } });
    expect(short.shadowRoot!.querySelector(".strip")!.classList.contains("short")).toBe(true);
    expect(short.shadowRoot!.querySelector("mc-lobby-brand")!.shadowRoot!.querySelector("mc-lobby-button")).toBeNull();
    const plain = await mount(MODEL);
    expect(plain.shadowRoot!.querySelector("mc-lobby-brand")).toBeNull();
    expect(plain.shadowRoot!.querySelector(".strip")!.classList.contains("branded")).toBe(false);
  });

  it("raises leave from the top bar and hides while the keyboard covers it", async () => {
    const element = await mount({ ...MODEL, listed: null, connection: null, hidden: true });
    const seen = heard(element);
    element
      .shadowRoot!.querySelector("mc-top-bar")!
      .dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen).toEqual([{ type: "leave" }]);
    expect(element.hasAttribute("hidden")).toBe(true);
    expect(element.shadowRoot!.querySelector(".listed")).toBeNull();
  });

  it("shows the name an admin gave the room and a lock mark when it has a password (#1454), and neither otherwise", async () => {
    const element = await mount({ ...MODEL, roomName: "Friday night", lock: "Password" });
    expect(element.shadowRoot!.querySelector('[data-key="room-name"]')!.textContent).toBe("Friday night");
    expect(element.shadowRoot!.querySelector('[data-key="room-lock"]')!.textContent).toContain("Password");
    expect(element.shadowRoot!.querySelector('[data-key="room-lock"] svg')).not.toBeNull();
    const plain = await mount(MODEL);
    expect(plain.shadowRoot!.querySelector('[data-key="room-name"]')).toBeNull();
    expect(plain.shadowRoot!.querySelector('[data-key="room-lock"]')).toBeNull();
  });
});
