// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-room-server-dialog.js";
import { collectStops } from "../../../../dom/element-stops.js";
import type { McRoomServerDialog } from "../McRoomServerDialog.js";
import type { RoomServerDialogModel, RoomServerEventDetail } from "../mc-room-server-dialog.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<RoomServerDialogModel> = {}): RoomServerDialogModel => ({
  title: "Room server",
  body: "For a server you run.",
  mode: "custom",
  officialLabel: "Official",
  customLabel: "Custom",
  placeholder: "rooms.example.com",
  value: "",
  maxLength: 200,
  checkLabel: "Check",
  notes: [],
  cancelLabel: "Cancel",
  saveLabel: "Save",
  cancelGlyph: null,
  ...over,
});

async function mount(m: RoomServerDialogModel): Promise<{ el: McRoomServerDialog; seen: RoomServerEventDetail[] }> {
  const el = document.createElement("mc-room-server-dialog");
  el.model = m;
  document.body.append(el);
  const seen: RoomServerEventDetail[] = [];
  el.addEventListener("mc-room-server", (event) => seen.push(event.detail));
  await el.updateComplete;
  const settle = async (root: ParentNode): Promise<void> => {
    for (const child of root.querySelectorAll<HTMLElement & { updateComplete?: Promise<unknown> }>("*")) {
      await child.updateComplete;
      if (child.shadowRoot) await settle(child.shadowRoot);
    }
  };
  await settle(el.shadowRoot!);
  await settle(el.shadowRoot!);
  return { el, seen };
}

const stop = (el: McRoomServerDialog, key: string) => collectStops(el).find((s) => s.key === key)!.element;

describe("mc-room-server-dialog", () => {
  it("names the choices, field, check and buttons as stops for Custom", async () => {
    const { el } = await mount(model());
    expect(collectStops(el).map((s) => s.key)).toEqual(["official", "custom", "field", "check", "cancel", "save"]);
  });

  it("shows no field or Check for Official", async () => {
    const { el } = await mount(model({ mode: "official" }));
    expect(collectStops(el).map((s) => s.key)).toEqual(["official", "custom", "cancel", "save"]);
    expect(el.field).toBeNull();
  });

  it("asks for the password in a hidden field, and Enter in it saves", async () => {
    const password = { label: "Server password", value: "", maxLength: 128, invalid: true, disabled: false };
    const { el, seen } = await mount(model({ password }));
    expect(collectStops(el).map((s) => s.key)).toEqual([
      "official",
      "custom",
      "field",
      "check",
      "password",
      "cancel",
      "save",
    ]);
    const input = stop(el, "password").shadowRoot!.querySelector("input")!;
    expect(input.type).toBe("password");
    expect(input.getAttribute("aria-label")).toBe("Server password");
    input.value = "friday night";
    input.dispatchEvent(new Event("input"));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(seen).toEqual([{ type: "password", text: "friday night" }, { type: "save" }]);
  });

  it("asks for a room's own server's password alone: its address can't be typed over, and Check is there until it answers", async () => {
    const password = { label: "Server password", value: "", maxLength: 128, invalid: false, disabled: false };
    const { el } = await mount(model({ fixed: true, locked: true, value: "rooms.me.org" }));
    expect(collectStops(el).map((s) => s.key)).toEqual(["check", "cancel", "save"]);
    expect(el.shadowRoot!.querySelector(".address")!.textContent).toBe("rooms.me.org");
    el.model = model({ fixed: true, locked: true, value: "rooms.me.org", password });
    await el.updateComplete;
    expect(collectStops(el).map((s) => s.key)).toEqual(["password", "cancel", "save"]);
  });

  it("says each press and what was typed, and checks on Enter", async () => {
    const { el, seen } = await mount(model());
    stop(el, "official").click();
    stop(el, "custom").click();
    stop(el, "check").click();
    stop(el, "save").click();
    stop(el, "cancel").click();
    const input = el.field!.shadowRoot!.querySelector("input")!;
    input.value = "rooms.me.org";
    input.dispatchEvent(new Event("input"));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(seen).toEqual([
      { type: "choose", mode: "official" },
      { type: "choose", mode: "custom" },
      { type: "check" },
      { type: "save" },
      { type: "cancel" },
      { type: "input", text: "rooms.me.org" },
      { type: "check" },
    ]);
  });

  it("cancels from the scrim", async () => {
    const { el, seen } = await mount(model());
    el.shadowRoot!.querySelector("mc-dialog")!.dispatchEvent(new CustomEvent("mc-dialog-dismiss", { bubbles: true }));
    expect(seen).toEqual([{ type: "cancel" }]);
  });

  it("ignores a press on a disabled Save or Check", async () => {
    const { el, seen } = await mount(model({ saveDisabled: "Check first.", checkDisabled: "Type an address." }));
    stop(el, "save").click();
    stop(el, "check").click();
    expect(seen).toEqual([]);
  });

  it("writes the notes with their tone and limits the field", async () => {
    const { el } = await mount(
      model({
        notes: [
          { tone: "ok", text: "Found Friends." },
          { tone: "error", text: "No answer." },
        ],
      }),
    );
    const notes = [...el.shadowRoot!.querySelectorAll(".note")];
    expect(notes.map((n) => [n.getAttribute("data-tone"), n.textContent?.trim()])).toEqual([
      ["ok", "Found Friends."],
      ["error", "No answer."],
    ]);
    expect(notes[1]!.getAttribute("role")).toBe("alert");
    expect(el.field!.shadowRoot!.querySelector("input")!.getAttribute("maxlength")).toBe("200");
  });

  it("draws the need block with stacked actions as stops, and a press opens that screen", async () => {
    const need = {
      title: "Needs an account",
      text: "This server asks for one.",
      actions: [
        { key: "account" as const, label: "Sign in" },
        { key: "code" as const, label: "Use a code" },
      ],
    };
    const { el, seen } = await mount(model({ need, privacy: "We keep nothing." }));
    expect(collectStops(el).map((s) => s.key)).toEqual([
      "official",
      "custom",
      "field",
      "check",
      "account",
      "code",
      "cancel",
      "save",
    ]);
    expect(el.shadowRoot!.querySelector(".need h3")?.textContent).toBe("Needs an account");
    expect(el.shadowRoot!.querySelector(".privacy")?.textContent).toBe("We keep nothing.");
    const buttons = [
      ...el.shadowRoot!.querySelectorAll<HTMLElement & { button: { kind: string } }>(".actions mc-popup-button"),
    ];
    expect(buttons.map((b) => b.button.kind)).toEqual(["primary", "secondary"]);
    stop(el, "code").click();
    expect(seen).toEqual([{ type: "open", where: "code" }]);
  });

  it("leaves out the need block and privacy line when unset", async () => {
    const { el } = await mount(model());
    expect(el.shadowRoot!.querySelector(".need")).toBeNull();
    expect(el.shadowRoot!.querySelector(".privacy")).toBeNull();
  });
});
