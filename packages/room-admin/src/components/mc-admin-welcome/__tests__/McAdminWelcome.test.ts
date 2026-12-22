import { type FormState, NO_FORM } from "../../../protocol/admin-protocol.js";
import "../../../elements.js";
import type { AdminWelcomeSaveDetail } from "../mc-admin-welcome.types.js";

async function make(value = "Be kind.") {
  const element = document.createElement("mc-admin-welcome");
  element.value = value;
  document.body.append(element);
  await element.updateComplete;
  onTestFinished(() => element.remove());
  const field = () => element.renderRoot.querySelector("mc-text-field")!;
  const button = () => element.renderRoot.querySelector("mc-button")!;
  const heard: AdminWelcomeSaveDetail[] = [];
  element.addEventListener("mc-admin-welcome-save", (event) => heard.push(event.detail));
  const type = async (typed: string) => {
    field().dispatchEvent(new CustomEvent("mc-input", { detail: { value: typed }, bubbles: true, composed: true }));
    await element.updateComplete;
  };
  const save = () => void button().dispatchEvent(new CustomEvent("mc-press", { bubbles: true }));
  const set = async (over: { value?: string; state?: Partial<FormState> }) => {
    const { state, ...rest } = over;
    Object.assign(element, rest, state ? { state: { ...NO_FORM, ...state } } : {});
    await element.updateComplete;
  };
  const text = (selector: string) => element.renderRoot.querySelector(selector)!.textContent;
  return { field, button, heard, type, save, set, text };
}

describe("mc-admin-welcome", () => {
  it("sends what was typed, an empty message too, and nothing while it is what the server holds", async () => {
    const { field, button, heard, type, save } = await make();
    expect([field().value, button().disabled]).toEqual(["Be kind.", true]);
    save();
    await type("");
    expect(button().disabled).toBe(false);
    save();
    await type("Be kind.");
    expect(button().disabled).toBe(true);
    save();
    expect(heard).toEqual([{ text: "" }]);
  });

  it("keeps what is being typed through a refresh and a refusal, and shows the server's words once saved", async () => {
    const { field, type, set, text } = await make();
    await type("  Be nice.  ");
    await set({ value: "Another owner's" });
    expect(field().value).toBe("  Be nice.  ");
    await set({ state: { attempt: 1, field: "welcome", error: "Too long." } });
    expect([field().value, field().invalid, text(".error")]).toEqual(["  Be nice.  ", true, "Too long."]);
    await set({ value: "Be nice.", state: { attempt: 2, field: "welcome", done: "Message saved." } });
    expect([field().value, field().invalid, text(".done")]).toEqual(["Be nice.", false, "Message saved."]);
  });

  it("leaves another form's answer alone", async () => {
    const { field, type, set, text } = await make();
    await type("Mine");
    await set({ state: { attempt: 1, field: "modRule", done: "Saved." } });
    expect([field().value, text(".done")]).toEqual(["Mine", ""]);
  });
});
