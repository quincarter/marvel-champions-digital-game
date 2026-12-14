import { type FormState, NO_FORM, type SwitchView } from "../../../protocol/admin-protocol.js";
import "../../../elements.js";
import type { AdminToggleDetail } from "../mc-admin-switch.types.js";

const VIEW: SwitchView = {
  key: "liveList",
  label: "Live now list",
  on: true,
  detail: "Hosts can list.",
  note: "Never on the official list.",
  locked: "",
};

async function make(view: SwitchView = VIEW, state: FormState = NO_FORM) {
  const element = document.createElement("mc-admin-switch");
  Object.assign(element, { view, state });
  document.body.append(element);
  await element.updateComplete;
  onTestFinished(() => element.remove());
  const row = () => element.renderRoot.querySelector<HTMLElementTagNameMap["mc-switch-row"]>("mc-switch-row")!;
  const heard: AdminToggleDetail[] = [];
  element.addEventListener("mc-admin-toggle", (event) => heard.push(event.detail));
  const press = async () => {
    row().dispatchEvent(
      new CustomEvent("mc-pressed", { detail: { action: view.key, hold: false }, bubbles: true, composed: true }),
    );
    await element.updateComplete;
  };
  const text = (selector: string) => element.renderRoot.querySelector(selector)!.textContent;
  return { element, row, heard, press, text };
}

describe("mc-admin-switch", () => {
  it("shows the setting by name with what it means, ticked when on", async () => {
    const { row, text } = await make();
    expect(row()).toMatchObject({ titleText: "Live now list", on: true, state: "On", onpaper: true, readonly: false });
    expect(text(".detail")).toBe("Hosts can list.");
    expect(text(".note")).toBe("Never on the official list.");
  });

  it("shows the new state at once when pressed, and asks for the opposite", async () => {
    const { row, heard, press } = await make();
    await press();
    expect(heard).toEqual([{ key: "liveList", value: false }]);
    expect(row().on).toBe(false);
  });

  it("goes back to what the server holds once a save failed, and says what went wrong", async () => {
    const { element, row, press, text } = await make();
    await press();
    expect(row().on).toBe(false);
    element.state = { ...NO_FORM, busy: true };
    await element.updateComplete;
    expect(row().on, "still waiting").toBe(false);
    element.state = { ...NO_FORM, attempt: 1, field: "liveList", error: "Something went wrong." };
    await element.updateComplete;
    expect(row().on).toBe(true);
    expect(text(".error")).toBe("Something went wrong.");
    expect(element.renderRoot.querySelector(".error")!.getAttribute("role")).toBe("alert");
  });

  it("keeps the new state once the server says so, and says it was saved", async () => {
    const { element, row, press, text } = await make();
    await press();
    element.view = { ...VIEW, on: false };
    element.state = { ...NO_FORM, attempt: 1, field: "liveList", done: "Saved." };
    await element.updateComplete;
    expect(row().on).toBe(false);
    expect(text(".done")).toBe("Saved.");
  });

  it("says nothing of a save that was another switch's", async () => {
    const { text } = await make(VIEW, { ...NO_FORM, attempt: 1, field: "proxy", error: "No.", done: "Saved." });
    expect([text(".error"), text(".done")]).toEqual(["", ""]);
  });

  it("can't be pressed while locked, and says what locks it", async () => {
    const { row, heard, press, text } = await make({ ...VIEW, locked: "Set by TRUST_PROXY." });
    expect(row().readonly).toBe(true);
    expect(text(".locked")).toBe("Set by TRUST_PROXY.");
    await press();
    expect(heard).toEqual([]);
  });

  it("ignores a press while a save is on its way", async () => {
    const { heard, press } = await make(VIEW, { ...NO_FORM, busy: true });
    await press();
    expect(heard).toEqual([]);
  });
});
