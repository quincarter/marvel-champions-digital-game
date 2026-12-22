import { type ContentPlayersView, type FormState, NO_FORM } from "../../../protocol/admin-protocol.js";
import "../../../elements.js";

const row = (id: string) => ({ id, name: `Pack ${id}`, detail: `By Ava \u00b7 ${id}` });
const LIST: ContentPlayersView = {
  welcome: "",
  rule: "chosen",
  mods: { chosen: [row("a")], search: { query: "", found: [row("b")], note: "2 more mods." } },
};

async function make(view: ContentPlayersView = LIST) {
  const element = document.createElement("mc-admin-room-mods");
  element.view = view;
  document.body.append(element);
  await element.updateComplete;
  onTestFinished(() => element.remove());
  const heard: [string, unknown][] = [];
  for (const name of ["mc-admin-mod-rule", "mc-admin-mod-choose", "mc-admin-mod-find"] as const) {
    element.addEventListener(name, (event) => heard.push([name, event.detail]));
  }
  const find = <T extends Element>(selector: string) => element.renderRoot.querySelector<T>(selector);
  const choice = () => find<HTMLElementTagNameMap["mc-admin-choice"]>("mc-admin-choice")!;
  const choose = async (value: string) => {
    choice().dispatchEvent(new CustomEvent("mc-admin-choose", { detail: { value }, bubbles: true, composed: true }));
    await element.updateComplete;
  };
  const press = (id: string) => find(`[data-mod="${id}"]`)!.dispatchEvent(new CustomEvent("mc-press"));
  const set = async (state: Partial<FormState>, over: Partial<ContentPlayersView> = {}) => {
    element.state = { ...NO_FORM, ...state };
    element.view = { ...element.view, ...over };
    await element.updateComplete;
  };
  return { heard, find, choice, choose, press, set };
}

describe("mc-admin-room-mods", () => {
  it("has the list and its search only while the rule is the owner's list", async () => {
    const { find } = await make({ ...LIST, rule: "any", mods: null });
    expect([find("ul"), find("mc-search-field")]).toEqual([null, null]);
    expect((await make()).find("mc-search-field")).not.toBeNull();
  });

  it("shows a pressed rule at once, sends it once, and goes back to the server's when it is refused", async () => {
    const { heard, choice, choose, set, find } = await make();
    await choose("chosen");
    await choose("none");
    await choose("none");
    expect(heard).toEqual([["mc-admin-mod-rule", { rule: "none" }]]);
    expect(choice().value).toBe("none");
    await set({ attempt: 1, field: "modRule", error: "No answer." });
    expect(choice().value).toBe("chosen");
    expect(find(".error")!.textContent).toBe("No answer.");
  });

  it("adds what was found and removes what is on the list, each button named for its mod", async () => {
    const { heard, find, press } = await make();
    press("a");
    press("b");
    expect(heard).toEqual([
      ["mc-admin-mod-choose", { id: "a", on: false }],
      ["mc-admin-mod-choose", { id: "b", on: true }],
    ]);
    const named = (id: string) => find<HTMLElementTagNameMap["mc-button"]>(`[data-mod="${id}"]`)!.accessibleLabel;
    expect([named("a"), named("b")]).toEqual(["Remove Pack a", "Add Pack b"]);
  });

  it("keeps the search as typed when the worker's answer is a letter behind", async () => {
    const { heard, find, set } = await make();
    const search = find<HTMLElementTagNameMap["mc-search-field"]>("mc-search-field")!;
    search.dispatchEvent(new CustomEvent("mc-search", { detail: { value: "was" }, bubbles: true, composed: true }));
    await set({}, { mods: { chosen: [], search: { query: "wa", found: [], note: "" } } });
    expect(heard).toEqual([["mc-admin-mod-find", { query: "was" }]]);
    expect(search.value).toBe("was");
  });
});
