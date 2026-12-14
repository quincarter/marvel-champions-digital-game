import type { AddressTestView } from "../../../protocol/admin-protocol.js";
import "../../../elements.js";

const IDLE: AddressTestView = {
  running: false,
  canTest: true,
  button: "Test the address",
  reason: "",
  status: "",
  error: "",
  checks: [],
  tested: "",
  note: "",
};

async function make(test: AddressTestView = IDLE) {
  const element = document.createElement("mc-admin-address-test");
  element.test = test;
  document.body.append(element);
  await element.updateComplete;
  onTestFinished(() => element.remove());
  const button = () => element.renderRoot.querySelector<HTMLElementTagNameMap["mc-button"]>("mc-button")!;
  const heard: number[] = [];
  element.addEventListener("mc-admin-test", () => heard.push(1));
  const press = () => button().dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
  return { element, button, heard, press };
}

describe("mc-admin-address-test", () => {
  it("asks for a test with its button", async () => {
    const { button, heard, press } = await make();
    expect(button()).toMatchObject({ label: "Test the address", disabled: false });
    press();
    expect(heard).toHaveLength(1);
  });

  it("is off, with the reason in words, when there is no address", async () => {
    const { element, button, heard, press } = await make({ ...IDLE, canTest: false, reason: "Save an address first." });
    expect(button().disabled).toBe(true);
    expect(element.renderRoot.textContent).toContain("Save an address first.");
    press();
    expect(heard).toEqual([]);
  });

  it("tells a screen reader a test is running, and can't be pressed meanwhile", async () => {
    const { element, button, heard, press } = await make({
      ...IDLE,
      running: true,
      button: "Testing...",
      status: "Testing the address.",
    });
    expect(button()).toMatchObject({ disabled: true, label: "Testing..." });
    expect(button().getAttribute("aria-busy")).toBe("true");
    expect(element.renderRoot.querySelector("[role=status]")!.textContent).toBe("Testing the address.");
    press();
    expect(heard).toEqual([]);
  });

  it("lists each result with its mark and word, a title and what to do", async () => {
    const { element } = await make({
      ...IDLE,
      button: "Test again",
      checks: [
        { key: "name", result: "ok", mark: "OK", title: "The name points to 1.2.3.4", detail: "" },
        {
          key: "live",
          result: "failed",
          mark: "Failed",
          title: "Live connections don't get through",
          detail: "Allow WebSockets.",
        },
        { key: "proxy", result: "skipped", mark: "Not tried", title: "Not checked", detail: "" },
      ],
      note: "Try it from a phone.",
      tested: "Tested Monday",
    });
    const rows = [...element.renderRoot.querySelectorAll("li")];
    expect(rows.map((row) => row.className)).toEqual(["ok", "failed", "skipped"]);
    expect(rows.map((row) => row.querySelector(".mark")!.textContent!.replace(/\s+/g, " ").trim())).toEqual([
      "✓OK",
      "✕Failed",
      "–Not tried",
    ]);
    expect(rows[1]!.querySelector(".title")!.textContent).toBe("Live connections don't get through");
    expect(rows[1]!.querySelector(".detail")!.textContent).toBe("Allow WebSockets.");
    expect(rows[0]!.querySelector(".detail")).toBeNull();
    expect(element.renderRoot.querySelector(".note")!.textContent).toBe("Try it from a phone.");
  });

  it("says what went wrong with a test that could not run, as an alert", async () => {
    const { element } = await make({ ...IDLE, error: "A test is already running." });
    expect(element.renderRoot.querySelector("[role=alert]")!.textContent).toBe("A test is already running.");
  });
});
