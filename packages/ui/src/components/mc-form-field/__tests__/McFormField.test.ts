import { describe, expect, it } from "vitest";
import "../mc-form-field.js";

async function field(props: Partial<HTMLElementTagNameMap["mc-form-field"]>) {
  const element = document.createElement("mc-form-field");
  Object.assign(element, props);
  document.body.append(element);
  await element.updateComplete;
  const inner = element.shadowRoot!.querySelector("mc-text-field")!;
  await inner.updateComplete;
  return { element, inner, input: inner.shadowRoot!.querySelector("input")! };
}

describe("mc-form-field", () => {
  it("names its input and describes it with the help", async () => {
    const { element, input } = await field({ label: "Password", type: "password", help: "At least 12 characters." });
    expect(input.type).toBe("password");
    expect(input.getAttribute("aria-label")).toBe("Password");
    expect(input.getAttribute("aria-description")).toBe("At least 12 characters.");
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    element.remove();
  });

  it("shows the error in place of the help and marks the input", async () => {
    const { element, input } = await field({ label: "Password", help: "Help", error: "Too short." });
    expect(element.shadowRoot!.querySelector(".note")!.textContent).toBe("Too short.");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-description")).toBe("Too short.");
    element.remove();
  });

  it("shows its placeholder in the empty input", async () => {
    const { element, input } = await field({ label: "Room name", placeholder: "Priya's room" });
    expect(input.placeholder).toBe("Priya's room");
    element.remove();
  });

  it("passes on what is typed, and Enter", async () => {
    const { element, input } = await field({ label: "User name" });
    const heard: string[] = [];
    element.addEventListener("mc-input", (event) => heard.push(event.detail.value));
    element.addEventListener("mc-submit", () => heard.push("enter"));
    input.value = "admin";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(heard).toEqual(["admin", "enter"]);
    element.remove();
  });
});
