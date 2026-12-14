import { NO_FORM } from "../../../protocol/admin-protocol.js";
import "../../../elements.js";

async function access(over: Partial<HTMLElementTagNameMap["mc-admin-room-access"]> = {}) {
  const element = document.createElement("mc-admin-room-access");
  Object.assign(element, { name: "", locked: false, state: NO_FORM, ...over });
  document.body.append(element);
  await element.updateComplete;
  onTestFinished(() => element.remove());
  const heard: unknown[] = [];
  element.addEventListener("mc-admin-room-change", (event) => heard.push(event.detail));
  const forms = () => [...element.renderRoot.querySelectorAll("mc-admin-form")];
  const type = (form: Element, key: string, value: string) =>
    form
      .shadowRoot!.querySelector(`[data-key="${key}"]`)!
      .dispatchEvent(new CustomEvent("mc-input", { detail: { value }, bubbles: true, composed: true }));
  const press = (button: Element) => button.dispatchEvent(new CustomEvent("mc-press", { bubbles: true }));
  const submit = (form: Element) => press(form.shadowRoot!.querySelector("mc-button")!);
  return { element, heard, forms, type, press, submit };
}

describe("mc-admin-room-access", () => {
  it("saves a name, and takes it off only when there is one", async () => {
    const none = await access();
    expect(none.forms()[0]!.querySelector("mc-button")).toBeNull();
    none.type(none.forms()[0]!, "roomName", "Friday");
    none.submit(none.forms()[0]!);
    expect(none.heard).toEqual([{ name: "Friday" }]);

    const named = await access({ name: "Friday" });
    named.press(named.forms()[0]!.querySelector("mc-button")!);
    expect(named.heard).toEqual([{ name: null }]);
  });

  it("says whether joining asks for a password, and what the buttons do", async () => {
    const open = await access();
    expect(open.element.renderRoot.querySelector(".state")!.textContent).toBe("Anyone with the code can join");
    expect(open.forms()[1]!.button).toBe("Set password");
    expect(open.forms()[1]!.querySelector("mc-button")).toBeNull();
    open.type(open.forms()[1]!, "roomPassword", "open sesame");
    open.submit(open.forms()[1]!);
    expect(open.heard).toEqual([{ password: "open sesame" }]);

    const locked = await access({ locked: true });
    expect(locked.element.renderRoot.querySelector(".state")!.textContent).toBe("Joining asks for a password");
    expect(locked.forms()[1]!.button).toBe("Change password");
    locked.press(locked.forms()[1]!.querySelector("mc-button")!);
    expect(locked.heard).toEqual([{ password: null }]);
  });

  it("offers the host's room as the empty name, and prefills a name that is set", async () => {
    const none = await access({ fallback: "Mara's room" });
    expect(none.forms()[0]!.fields[0]).toMatchObject({ value: "", placeholder: "Mara's room" });
    const named = await access({ name: "Friday", fallback: "Mara's room" });
    expect(named.forms()[0]!.fields[0]).toMatchObject({ value: "Friday" });
  });

  it("keeps the password note to two sentences", async () => {
    const { element } = await access();
    expect(element.renderRoot.querySelectorAll(".note")[1]!.textContent).toBe(
      "The host can change it in the lobby too. People already in the room stay in.",
    );
  });

  it("shows what came of a change in the form that sent it alone", async () => {
    const { element, forms, type, submit } = await access();
    type(forms()[0]!, "roomName", "A");
    submit(forms()[0]!);
    element.state = { ...NO_FORM, field: "roomName", error: "Use at most 40 characters.", attempt: 1 };
    await element.updateComplete;
    expect(forms()[0]!.state.error).toBe("Use at most 40 characters.");
    expect(forms()[1]!.state.error).toBe("");
  });
});
