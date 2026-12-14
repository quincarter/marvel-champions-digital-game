import type { PictureResult } from "../../../protocol/admin-protocol.js";
import "../../../elements.js";
import { initialsOf } from "../McAdminPicture.js";
import type { AdminPicturePickDetail, AdminPictureRemoveDetail } from "../mc-admin-picture.types.js";

const ID = "0123456789abcdef0123456789abcdef";

async function make(picture: "logo" | "background", id = "", result: PictureResult | null = null, name = "Game night") {
  const element = document.createElement("mc-admin-picture");
  Object.assign(element, { picture, pictureId: id, name, result });
  document.body.append(element);
  await element.updateComplete;
  onTestFinished(() => element.remove());
  const buttons = () => [...element.renderRoot.querySelectorAll<HTMLElementTagNameMap["mc-button"]>("mc-button")];
  const picked: AdminPicturePickDetail[] = [];
  const removed: AdminPictureRemoveDetail[] = [];
  element.addEventListener("mc-admin-picture-pick", (event) => picked.push(event.detail));
  element.addEventListener("mc-admin-picture-remove", (event) => removed.push(event.detail));
  const press = (button: Element) =>
    button.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
  return { element, buttons, picked, removed, press };
}

describe("initialsOf", () => {
  it("takes the first letters of two words, or two letters of one", () => {
    expect(initialsOf("Game night")).toBe("GN");
    expect(initialsOf("  attic ")).toBe("AT");
    expect(initialsOf("")).toBe("");
  });
});

describe("mc-admin-picture", () => {
  it("offers Choose with the server's initials while there is no logo", async () => {
    const { element, buttons } = await make("logo");
    expect(buttons().map(({ label, accessibleLabel }) => [label, accessibleLabel])).toEqual([
      ["Choose", "Choose logo"],
    ]);
    expect(element.renderRoot.querySelector(".preview")!.textContent!.trim()).toBe("GN");
  });

  it("shows the server's picture, with Replace and Remove named for it", async () => {
    const { element, buttons } = await make("background", ID);
    expect(element.renderRoot.querySelector("img")!.getAttribute("src")).toBe(`/api/branding/background/${ID}`);
    expect(buttons().map(({ accessibleLabel }) => accessibleLabel)).toEqual([
      "Replace background",
      "Remove background",
    ]);
  });

  it("goes back to the empty preview when the picture does not load", async () => {
    const { element } = await make("logo", ID);
    element.renderRoot.querySelector("img")!.dispatchEvent(new Event("error"));
    await element.updateComplete;
    expect(element.renderRoot.querySelector("img")).toBeNull();
    expect(element.renderRoot.querySelector(".preview")!.textContent!.trim()).toBe("GN");
  });

  it("waits while either picture is on its way", async () => {
    const { element, buttons, removed, press } = await make("logo", ID);
    element.work = { picture: "background", remove: false };
    await element.updateComplete;
    expect(buttons().map(({ disabled }) => disabled)).toEqual([true, true]);
    press(buttons()[1]!);
    expect(removed).toEqual([]);
    element.work = null;
    await element.updateComplete;
    expect(buttons().map(({ disabled }) => disabled)).toEqual([false, false]);
  });

  it("reports a picked file, and a remove", async () => {
    const { element, buttons, picked, removed, press } = await make("logo", ID);
    const input = element.renderRoot.querySelector<HTMLInputElement>("input")!;
    const file = new File(["x"], "a.png", { type: "image/png" });
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    input.dispatchEvent(new Event("change"));
    expect(picked).toEqual([{ picture: "logo", file }]);
    press(buttons()[1]!);
    expect(removed).toEqual([{ picture: "logo" }]);
  });

  it("keeps the focus on Choose once Remove is gone", async () => {
    const { element, buttons, press } = await make("logo", ID);
    press(buttons()[1]!);
    const focused = vi.spyOn(buttons()[0]!, "focus");
    element.pictureId = "";
    await element.updateComplete;
    expect(focused).toHaveBeenCalled();
  });

  it("does nothing while something is on its way, and says what", async () => {
    const { element, buttons, removed, press } = await make("logo", ID);
    element.work = { picture: "logo", remove: true };
    await element.updateComplete;
    expect(buttons().every((button) => button.disabled)).toBe(true);
    press(buttons()[1]!);
    expect(removed).toEqual([]);
    expect(element.renderRoot.querySelector(".status")!.textContent).toBe("Removing the logo...");
  });

  it("says what became of its own picture only", async () => {
    const mine = { picture: "logo", done: "Logo saved.", error: "" } as const;
    const { element } = await make("logo", ID, mine);
    expect(element.renderRoot.querySelector(".status")!.textContent).toBe("Logo saved.");
    const other = await make("background", "", { ...mine, done: "", error: "No." });
    expect(other.element.renderRoot.querySelector(".status")!.textContent).toBe("");
    expect(other.element.renderRoot.querySelector(".error")!.textContent).toBe("");
    const failed = await make("logo", ID, { picture: "logo", done: "", error: "No." });
    expect(failed.element.renderRoot.querySelector(".error")!.textContent).toBe("No.");
  });
});
