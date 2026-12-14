import "../../../elements.js";

async function make(props: { text: string; label?: string; help?: string }) {
  const writeText = vi.fn(async () => {});
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  const element = document.createElement("mc-admin-copy-text");
  Object.assign(element, props);
  document.body.append(element);
  await element.updateComplete;
  onTestFinished(() => {
    element.remove();
    vi.unstubAllGlobals();
  });
  const button = () => element.renderRoot.querySelector<HTMLElementTagNameMap["mc-button"]>("mc-button");
  return { element, writeText, button };
}

describe("mc-admin-copy-text", () => {
  it("shows the text as it is and copies all of it", async () => {
    const { element, writeText, button } = await make({ text: "host {\n  reverse_proxy room-server:8787\n}" });
    expect(element.renderRoot.querySelector("pre")!.textContent).toBe("host {\n  reverse_proxy room-server:8787\n}");
    button()!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    await vi.waitFor(() => expect(element.renderRoot.querySelector("[role=status]")!.textContent).toBe("Copied."));
    expect(writeText).toHaveBeenCalledWith("host {\n  reverse_proxy room-server:8787\n}");
  });

  it("names what it copies, for a screen reader", async () => {
    const { element, button } = await make({ text: "x", label: "Caddyfile", help: "Add it." });
    expect(button()!.accessibleLabel).toBe("Copy Caddyfile");
    expect(element.renderRoot.querySelector(".label")!.textContent).toBe("Caddyfile");
    expect(element.renderRoot.querySelector(".help")!.textContent).toBe("Add it.");
  });

  it("forgets it was copied when the text changes", async () => {
    const { element, button } = await make({ text: "one" });
    button()!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    await vi.waitFor(() => expect(element.renderRoot.querySelector("[role=status]")!.textContent).toBe("Copied."));
    element.text = "two";
    await element.updateComplete;
    expect(element.renderRoot.querySelector("[role=status]")!.textContent).toBe("");
  });

  it("has no button where the browser gives the page no clipboard", async () => {
    vi.stubGlobal("navigator", { ...navigator, clipboard: undefined });
    const element = document.createElement("mc-admin-copy-text");
    element.text = "x";
    document.body.append(element);
    await element.updateComplete;
    onTestFinished(() => {
      element.remove();
      vi.unstubAllGlobals();
    });
    expect(element.renderRoot.querySelector("mc-button")).toBeNull();
    expect(element.renderRoot.querySelector("pre")).not.toBeNull();
  });
});
