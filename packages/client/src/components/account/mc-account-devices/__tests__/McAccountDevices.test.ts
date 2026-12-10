// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { AccountEventDetail } from "../../shared/account-events.types.js";
import type { AccountDeviceRowModel, AccountDevicesModel } from "../../shared/account-models.types.js";
import "../mc-account-devices.js";

afterEach(() => document.body.replaceChildren());

const row = (over: Partial<AccountDeviceRowModel> = {}): AccountDeviceRowModel => ({
  id: "d1",
  name: "Desk",
  meta: "Windows · Last seen today",
  current: false,
  thisDevice: "This device",
  renaming: null,
  rename: "Rename",
  signOut: "Sign out",
  ...over,
});

const model = (over: Partial<AccountDevicesModel> = {}): AccountDevicesModel => ({
  heading: "Devices",
  busy: false,
  rows: [row({ id: "me", name: "Laptop", current: true, signOut: "" }), row()],
  signOutOthers: { label: "Sign out all other devices", disabled: false },
  signOutThis: "Sign out of this device",
  deleteAccount: "Delete my account",
  ...over,
});

async function mount(m: AccountDevicesModel) {
  const el = document.createElement("mc-account-devices");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  const seen: AccountEventDetail[] = [];
  el.addEventListener("mc-account", (event) => seen.push(event.detail));
  return { el, seen };
}

const stops = (el: HTMLElement) =>
  [...el.shadowRoot!.querySelectorAll("[data-stop]")].map((node) => node.getAttribute("data-stop"));
const stop = (el: HTMLElement, name: string) => el.shadowRoot!.querySelector(`[data-stop="${name}"]`) as HTMLElement;
const press = (el: HTMLElement, name: string) =>
  stop(el, name).dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));

describe("mc-account-devices", () => {
  it("draws nothing without a model", async () => {
    const el = document.createElement("mc-account-devices");
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("h2")).toBeNull();
  });

  it("draws each device, the badge on this one and no sign out on it", async () => {
    const { el } = await mount(model());
    expect(el.shadowRoot!.querySelector("h2")!.textContent).toBe("Devices");
    expect(el.shadowRoot!.querySelectorAll("li")).toHaveLength(2);
    expect(el.shadowRoot!.querySelectorAll(".badge")).toHaveLength(1);
    expect(stops(el)).toEqual([
      "device:me:rename",
      "device:d1:rename",
      "device:d1:sign-out",
      "sign-out-others",
      "sign-out-this",
      "delete-account",
    ]);
  });

  it("says Delete my account in the destructive style, and asks it only once idle", async () => {
    const { el, seen } = await mount(model());
    expect(stop(el, "delete-account").classList.contains("danger")).toBe(true);
    press(el, "delete-account");
    expect(seen).toEqual([{ type: "delete-account" }]);
  });

  it("says what was pressed, with the device id", async () => {
    const { el, seen } = await mount(model());
    press(el, "device:d1:rename");
    press(el, "device:d1:sign-out");
    press(el, "sign-out-others");
    press(el, "sign-out-this");
    expect(seen).toEqual([
      { type: "rename-start", id: "d1" },
      { type: "device-sign-out", id: "d1" },
      { type: "sign-out-others" },
      { type: "sign-out-this" },
    ]);
  });

  it("disables Sign out all other devices when there is no other device", async () => {
    // The button itself drops a press while disabled (mc-button is not defined here), so the attribute is the check.
    const { el } = await mount(model({ signOutOthers: { label: "Others", disabled: true } }));
    expect(stop(el, "sign-out-others").hasAttribute("disabled")).toBe(true);
  });

  it("shows the rename field with a 60 character limit, save and cancel", async () => {
    const renaming = { value: "Desk 2", placeholder: "Name", save: "Save", cancel: "Cancel" };
    const { el, seen } = await mount(model({ rows: [row({ renaming })] }));
    expect(stops(el).slice(0, 3)).toEqual(["device:d1:name", "device:d1:save", "device:d1:cancel"]);
    const field = stop(el, "device:d1:name");
    expect(field.getAttribute("maxlength")).toBe("60");
    expect((field as unknown as { value: string }).value).toBe("Desk 2");
    field.dispatchEvent(new CustomEvent("mc-input", { detail: { value: "Desk 3" }, bubbles: true, composed: true }));
    field.dispatchEvent(new CustomEvent("mc-submit", { detail: { value: "Desk 3" }, bubbles: true, composed: true }));
    press(el, "device:d1:save");
    press(el, "device:d1:cancel");
    expect(seen).toEqual([
      { type: "rename-input", value: "Desk 3" },
      { type: "rename-save" },
      { type: "rename-save" },
      { type: "rename-cancel" },
    ]);
  });

  it("keeps the typed name in the field when the model is redrawn after a failed save", async () => {
    const renaming = { value: "My typed name", placeholder: "Name", save: "Save", cancel: "Cancel" };
    const { el } = await mount(model({ rows: [row({ renaming })] }));
    el.model = model({ busy: true, rows: [row({ renaming })] });
    await el.updateComplete;
    el.model = model({ busy: false, rows: [row({ renaming })] });
    await el.updateComplete;
    expect((stop(el, "device:d1:name") as unknown as { value: string }).value).toBe("My typed name");
    expect(stop(el, "device:d1:save").hasAttribute("disabled")).toBe(false);
  });

  it("ignores presses and typing while busy", async () => {
    const renaming = { value: "x", placeholder: "Name", save: "Save", cancel: "Cancel" };
    const { el, seen } = await mount(model({ busy: true, rows: [row({ renaming })] }));
    expect(stop(el, "device:d1:save").hasAttribute("disabled")).toBe(true);
    press(el, "device:d1:save");
    stop(el, "device:d1:name").dispatchEvent(
      new CustomEvent("mc-input", { detail: { value: "y" }, bubbles: true, composed: true }),
    );
    expect(seen).toEqual([]);
  });
});
