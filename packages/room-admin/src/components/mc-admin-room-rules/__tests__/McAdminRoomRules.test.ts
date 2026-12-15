import { type FormState, NO_FORM, type RoomRulesView } from "../../../protocol/admin-protocol.js";
import "../../../elements.js";
import type { AdminRulesSaveDetail } from "../mc-admin-room-rules.types.js";

const VIEW: RoomRulesView = {
  heading: "Rules for new rooms",
  note: "Rooms already open keep theirs",
  label: "Every game room needs a password",
  detail: "Hosts choose the password when they open a room.",
  on: false,
  limits: [
    {
      key: "maxRoomParticipants",
      label: "People in one room",
      detail: "Default 25, from 2 to 100. A room already open keeps its number until the server restarts.",
      value: "30",
      locked: "",
    },
    {
      key: "roomsPerIpPerDay",
      label: "Rooms one network can open per day",
      detail: "Default 50, from 1 to 10,000.",
      value: "50",
      locked: "Set by ROOMS_PER_IP_PER_DAY where the server is started. Change it there.",
    },
    {
      key: "roomLookupsPerIpPerHour",
      label: "Room code lookups per network per hour",
      detail: "Default 60, from 1 to 100,000.",
      value: "60",
      locked: "",
    },
  ],
  save: "Save rules",
};

async function make(view: RoomRulesView = VIEW, state: FormState = NO_FORM) {
  const element = document.createElement("mc-admin-room-rules");
  Object.assign(element, { view, state });
  document.body.append(element);
  await element.updateComplete;
  onTestFinished(() => element.remove());
  const row = () => element.renderRoot.querySelector<HTMLElementTagNameMap["mc-switch-row"]>("mc-switch-row")!;
  const field = (key: string) =>
    element.renderRoot.querySelector<HTMLElementTagNameMap["mc-text-field"]>(`[data-key="${key}"]`)!;
  const button = () => element.renderRoot.querySelector("mc-button")!;
  const heard: AdminRulesSaveDetail[] = [];
  element.addEventListener("mc-admin-rules-save", (event) => heard.push(event.detail));
  const press = async () => {
    row().dispatchEvent(
      new CustomEvent("mc-pressed", { detail: { action: "roomsNeedPassword", hold: false }, bubbles: true }),
    );
    await element.updateComplete;
  };
  const type = async (key: string, value: string) => {
    field(key).dispatchEvent(new CustomEvent("mc-input", { detail: { value }, bubbles: true, composed: true }));
    await element.updateComplete;
  };
  const save = async () => {
    button().dispatchEvent(new CustomEvent("mc-press", { bubbles: true }));
    await element.updateComplete;
  };
  const text = (selector: string) => element.renderRoot.querySelector(selector)!.textContent;
  return { element, row, field, button, heard, press, type, save, text };
}

describe("mc-admin-room-rules", () => {
  it("shows the rule by name with what it means, off or on as the server holds it", async () => {
    const { row, text } = await make();
    expect(row()).toMatchObject({ on: false, state: "Off" });
    expect(row().getAttribute("aria-label")).toBe("Every game room needs a password");
    expect(text(".label")).toBe("Every game room needs a password");
    expect(text(".detail")).toBe("Hosts choose the password when they open a room.");
  });

  it("shows each number with its default and range, and a locked one with what sets it, not editable", async () => {
    const { element, field } = await make();
    const labels = [...element.renderRoot.querySelectorAll(".limit .label")].map((node) => node.textContent);
    expect(labels).toEqual([
      "People in one room",
      "Rooms one network can open per day",
      "Room code lookups per network per hour",
    ]);
    expect(field("maxRoomParticipants")).toMatchObject({ value: "30", disabled: false, inputMode: "numeric" });
    expect(element.renderRoot.textContent).toContain(
      "Default 25, from 2 to 100. A room already open keeps its number until the server restarts.",
    );
    expect(field("roomsPerIpPerDay")).toMatchObject({ value: "50", disabled: true });
    expect(element.renderRoot.querySelector(".locked.detail")!.textContent).toBe(
      "Set by ROOMS_PER_IP_PER_DAY where the server is started. Change it there.",
    );
  });

  it("changes only what is shown when pressed, and sends it with Save rules", async () => {
    const { row, heard, press, save } = await make();
    await press();
    expect(row().on).toBe(true);
    expect(heard).toEqual([]);
    await save();
    expect(heard).toEqual([{ roomsNeedPassword: true, limits: {} }]);
  });

  it("keeps Save rules off until something differs, and sends the typed numbers with the switch", async () => {
    const { button, heard, press, type, save } = await make();
    expect(button()).toMatchObject({ disabled: true });
    await save();
    expect(heard).toEqual([]);
    await type("maxRoomParticipants", "40");
    expect(button()).toMatchObject({ disabled: false });
    await type("maxRoomParticipants", "30");
    expect(button()).toMatchObject({ disabled: true });
    await type("maxRoomParticipants", "40");
    await type("roomLookupsPerIpPerHour", "90");
    await press();
    await save();
    expect(heard).toEqual([
      { roomsNeedPassword: true, limits: { maxRoomParticipants: "40", roomLookupsPerIpPerHour: "90" } },
    ]);
  });

  it("goes back to the server's rule when it turns out the same, or when the save was refused", async () => {
    const { element, row, press } = await make();
    await press();
    await press();
    expect(row().on).toBe(false);
    await press();
    element.state = { ...NO_FORM, attempt: 1, field: "roomRules", error: "Something went wrong." };
    await element.updateComplete;
    expect(row().on).toBe(false);
    expect([...element.renderRoot.querySelectorAll(".error")].at(-1)!.textContent).toBe("Something went wrong.");
  });

  it("says why a number was refused under it, and keeps what was typed to fix", async () => {
    const { element, field, type, button } = await make();
    await type("maxRoomParticipants", "500");
    element.state = {
      ...NO_FORM,
      attempt: 1,
      field: "maxRoomParticipants",
      error: "Use a whole number from 2 to 100.",
    };
    await element.updateComplete;
    const alert = element.renderRoot.querySelector(".limit + .error")!;
    expect(alert.getAttribute("role")).toBe("alert");
    expect(alert.textContent).toBe("Use a whole number from 2 to 100.");
    expect(field("maxRoomParticipants")).toMatchObject({ value: "500", invalid: true });
    expect(button()).toMatchObject({ disabled: false });
  });

  it("keeps the new rule once the server holds it, and says it was saved", async () => {
    const { element, row, press, type, field, text, button } = await make();
    await press();
    await type("maxRoomParticipants", "40");
    element.view = {
      ...VIEW,
      on: true,
      limits: VIEW.limits.map((limit) => (limit.key === "maxRoomParticipants" ? { ...limit, value: "40" } : limit)),
    };
    element.state = { ...NO_FORM, attempt: 1, field: "roomRules", done: "Rules saved." };
    await element.updateComplete;
    expect(row().on).toBe(true);
    expect(field("maxRoomParticipants").value).toBe("40");
    expect(text(".done")).toBe("Rules saved.");
    expect(button()).toMatchObject({ disabled: true });
  });

  it("can't be changed or sent while a save is on its way", async () => {
    const { row, press, type, element, field } = await make(VIEW, { ...NO_FORM, busy: true });
    await press();
    await type("maxRoomParticipants", "40");
    expect(row().on).toBe(false);
    expect(field("maxRoomParticipants").value).toBe("30");
    expect(field("maxRoomParticipants").disabled).toBe(true);
    expect(element.renderRoot.querySelector("mc-button")).toMatchObject({ disabled: true });
  });
});
