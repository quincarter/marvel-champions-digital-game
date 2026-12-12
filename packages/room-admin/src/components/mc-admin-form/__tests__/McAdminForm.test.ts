import { NO_FORM } from "../../../protocol/admin-protocol.js";
import "../../../elements.js";
import type { AdminFormField } from "../mc-admin-form.types.js";

const FIELDS: readonly AdminFormField[] = [
  { key: "name", label: "User name", type: "text", autocomplete: "username" },
  { key: "password", label: "Password", type: "password", autocomplete: "current-password" },
];

async function form() {
  const element = document.createElement("mc-admin-form");
  Object.assign(element, { fields: FIELDS, label: "Sign in", button: "Sign in" });
  document.body.append(element);
  await element.updateComplete;
  onTestFinished(() => element.remove());
  const field = (key: string) =>
    element.renderRoot.querySelector<HTMLElementTagNameMap["mc-form-field"]>(`[data-key="${key}"]`)!;
  const type = (key: string, value: string) =>
    field(key).dispatchEvent(new CustomEvent("mc-input", { detail: { value }, bubbles: true, composed: true }));
  const heard: unknown[] = [];
  element.addEventListener("mc-admin-submit", (event) => heard.push(event.detail.values));
  return { element, field, type, heard };
}

describe("mc-admin-form", () => {
  it("sends what is in every field, from the button or Enter", async () => {
    const { element, field, type, heard } = await form();
    type("name", "admin");
    field("name").dispatchEvent(new CustomEvent("mc-submit", { bubbles: true, composed: true }));
    type("password", "words");
    element.renderRoot.querySelector("mc-button")!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true }));
    expect(heard).toEqual([
      { name: "admin", password: "" },
      { name: "admin", password: "words" },
    ]);
  });

  it("sends nothing while the last one is on its way", async () => {
    const { element, field, heard } = await form();
    element.state = { ...NO_FORM, busy: true };
    await element.updateComplete;
    field("password").dispatchEvent(new CustomEvent("mc-submit", { bubbles: true, composed: true }));
    expect(heard).toEqual([]);
  });

  it("puts an error on its field or under the form, and the caret in the refused field every time", async () => {
    const { element, field } = await form();
    const focus = vi.spyOn(field("password"), "focus");
    for (const attempt of [1, 2]) {
      element.state = { busy: false, field: "password", error: "No match.", attempt };
      await element.updateComplete;
      await vi.waitFor(() => expect(focus).toHaveBeenCalledTimes(attempt));
    }
    const under = () => element.renderRoot.querySelector("[role=alert]")!.textContent;
    expect([field("password").error, under()]).toEqual(["No match.", ""]);
    element.state = { busy: false, field: null, error: "Wait 14 min.", attempt: 3 };
    await element.updateComplete;
    expect([field("password").error, under()]).toEqual(["", "Wait 14 min."]);
  });
});
