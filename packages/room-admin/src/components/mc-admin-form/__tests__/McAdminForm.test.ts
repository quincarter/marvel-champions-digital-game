import { NO_FORM } from "../../../protocol/admin-protocol.js";
import "../../../elements.js";
import type { AdminFormField } from "../mc-admin-form.types.js";

const FIELDS: readonly AdminFormField[] = [
  { key: "name", label: "User name", type: "text", autocomplete: "username" },
  { key: "password", label: "Password", type: "password", autocomplete: "current-password" },
];

async function form(fields = FIELDS, caret = false) {
  const element = document.createElement("mc-admin-form");
  Object.assign(element, { fields, label: "Sign in", button: "Sign in", caret });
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

  it("sends what was there before, or what took its place, but nothing that is locked", async () => {
    const name = { key: "name", label: "Name", type: "text", autocomplete: "off" } as const;
    const locked = { key: "password", label: "Password", type: "text", autocomplete: "off", locked: true } as const;
    const reach = { key: "reach", label: "Who?", type: "choice", options: [], value: "home" } as const;
    const { element, type, heard } = await form([{ ...name, value: "Game night" }, locked, reach]);
    const send = () =>
      element.renderRoot.querySelector("mc-button")!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true }));
    send();
    type("name", "Half a na");
    const detail = { value: "internet" };
    element.renderRoot
      .querySelector("mc-admin-choice")!
      .dispatchEvent(new CustomEvent("mc-admin-choose", { detail, bubbles: true, composed: true }));
    send();
    // Someone else renamed it meanwhile.
    element.fields = [{ ...name, value: "Basement" }, locked, reach];
    await element.updateComplete;
    send();
    expect(heard).toEqual([
      { name: "Game night", reach: "home" },
      { name: "Half a na", reach: "internet" },
      { name: "Basement", reach: "internet" },
    ]);
  });

  it("takes the caret on a page that is only the form, and elsewhere just for a refused field", async () => {
    const focus = vi.spyOn(customElements.get("mc-form-field")!.prototype, "focus");
    onTestFinished(() => focus.mockRestore());
    const focused = () => focus.mock.contexts.map((field) => (field as HTMLElement).dataset.key);
    const { element } = await form(FIELDS, false);
    await new Promise((resolve) => setTimeout(resolve));
    expect(focused()).toEqual([]);
    element.state = { ...NO_FORM, field: "password", error: "Too short.", attempt: 1 };
    await vi.waitFor(() => expect(focused()).toEqual(["password"]));
    await form(FIELDS, true);
    await vi.waitFor(() => expect(focused()).toEqual(["password", "name"]));
  });

  it("says it was taken until something is typed again", async () => {
    const { element, type } = await form();
    const said = () => element.renderRoot.querySelector("[role=status]")!.textContent;
    element.state = { ...NO_FORM, done: "Saved.", attempt: 1 };
    await element.updateComplete;
    expect(said()).toBe("Saved.");
    type("name", "x");
    await element.updateComplete;
    expect(said()).toBe("");
    element.state = { ...NO_FORM, done: "Saved.", attempt: 2 };
    await element.updateComplete;
    expect(said()).toBe("Saved.");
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
      element.state = { ...NO_FORM, field: "password", error: "No match.", attempt };
      await element.updateComplete;
      await vi.waitFor(() => expect(focus).toHaveBeenCalledTimes(attempt));
    }
    const under = () => element.renderRoot.querySelector("[role=alert]")!.textContent;
    expect([field("password").error, under()]).toEqual(["No match.", ""]);
    element.state = { ...NO_FORM, error: "Wait 14 min.", attempt: 3 };
    await element.updateComplete;
    expect([field("password").error, under()]).toEqual(["", "Wait 14 min."]);
  });
});
