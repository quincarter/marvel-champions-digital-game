import { type FormState, NO_FORM, type RoomRulesView } from "../../../protocol/admin-protocol.js";
import "../../../elements.js";
import type { AdminRulesSaveDetail } from "../mc-admin-room-rules.types.js";

const VIEW: RoomRulesView = {
  heading: "Rules for new rooms",
  note: "Rooms already open keep theirs",
  label: "Every game room needs a password",
  detail: "Hosts choose the password when they open a room.",
  on: false,
  save: "Save rules",
};

async function make(view: RoomRulesView = VIEW, state: FormState = NO_FORM) {
  const element = document.createElement("mc-admin-room-rules");
  Object.assign(element, { view, state });
  document.body.append(element);
  await element.updateComplete;
  onTestFinished(() => element.remove());
  const row = () => element.renderRoot.querySelector<HTMLElementTagNameMap["mc-switch-row"]>("mc-switch-row")!;
  const heard: AdminRulesSaveDetail[] = [];
  element.addEventListener("mc-admin-rules-save", (event) => heard.push(event.detail));
  const press = async () => {
    row().dispatchEvent(
      new CustomEvent("mc-pressed", { detail: { action: "roomsNeedPassword", hold: false }, bubbles: true }),
    );
    await element.updateComplete;
  };
  const save = async () => {
    element.renderRoot.querySelector("mc-button")!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true }));
    await element.updateComplete;
  };
  const text = (selector: string) => element.renderRoot.querySelector(selector)!.textContent;
  return { element, row, heard, press, save, text };
}

describe("mc-admin-room-rules", () => {
  it("shows the rule by name with what it means, off or on as the server holds it", async () => {
    const { row, text } = await make();
    expect(row()).toMatchObject({ on: false, state: "Off" });
    expect(row().getAttribute("aria-label")).toBe("Every game room needs a password");
    expect(text(".label")).toBe("Every game room needs a password");
    expect(text(".detail")).toBe("Hosts choose the password when they open a room.");
  });

  it("changes only what is shown when pressed, and sends it with Save rules", async () => {
    const { row, heard, press, save } = await make();
    await press();
    expect(row().on).toBe(true);
    expect(heard).toEqual([]);
    await save();
    expect(heard).toEqual([{ roomsNeedPassword: true }]);
  });

  it("goes back to the server's rule when it turns out the same, or when the save was refused", async () => {
    const { element, row, press, text } = await make();
    await press();
    await press();
    expect(row().on).toBe(false);
    await press();
    element.state = { ...NO_FORM, attempt: 1, field: "roomRules", error: "Something went wrong." };
    await element.updateComplete;
    expect(row().on).toBe(false);
    expect(text(".error")).toBe("Something went wrong.");
  });

  it("keeps the new rule once the server holds it, and says it was saved", async () => {
    const { element, row, press, text } = await make();
    await press();
    element.view = { ...VIEW, on: true };
    element.state = { ...NO_FORM, attempt: 1, field: "roomRules", done: "Rules saved." };
    await element.updateComplete;
    expect(row().on).toBe(true);
    expect(text(".done")).toBe("Rules saved.");
  });

  it("can't be changed or sent while a save is on its way", async () => {
    const { row, press, element } = await make(VIEW, { ...NO_FORM, busy: true });
    await press();
    expect(row().on).toBe(false);
    expect(element.renderRoot.querySelector("mc-button")).toMatchObject({ disabled: true });
  });
});
