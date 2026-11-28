// @vitest-environment happy-dom
import { html } from "lit";
import { afterEach, describe, expect, it } from "vitest";
import { FeatureElement } from "./feature-element.js";

type Detail = { readonly type: "act"; readonly action: string } | { readonly type: "pick" };

class TestScreenElement extends FeatureElement<Detail> {
  static override featureEvent = "mc-test-screen";
  static override pressRelay = {};
  override render() {
    return html`<span data-action="go">go</span>`;
  }
  protected override act(action: string): void {
    this.emit({ type: "act", action });
  }
  say(): void {
    this.emit({ type: "pick" });
    this.emitRendered();
  }
}
if (!customElements.get("test-screen-element")) customElements.define("test-screen-element", TestScreenElement);

afterEach(() => document.body.replaceChildren());

describe("FeatureElement", () => {
  it("raises its screen's event and the rendered event under the same name", () => {
    const el = document.createElement("test-screen-element") as TestScreenElement;
    document.body.append(el);
    const heard: string[] = [];
    document.body.addEventListener("mc-test-screen", () => heard.push("event"));
    document.body.addEventListener("mc-test-screen-rendered", () => heard.push("rendered"));
    el.say();
    expect(heard).toEqual(["event", "rendered"]);
  });

  it("runs act for a data-action part pressed by the route's click()", async () => {
    const el = document.createElement("test-screen-element") as TestScreenElement;
    document.body.append(el);
    await el.updateComplete;
    const heard: unknown[] = [];
    el.addEventListener("mc-test-screen", (e) => heard.push((e as CustomEvent).detail));
    el.shadowRoot!.querySelector<HTMLElement>("[data-action]")!.click();
    expect(heard).toEqual([{ type: "act", action: "go" }]);
  });

  it("relays a typed mc-pressed when the screen asks for the relay", () => {
    const el = document.createElement("test-screen-element");
    document.body.append(el);
    const heard: unknown[] = [];
    el.addEventListener("mc-test-screen", (e) => heard.push((e as CustomEvent).detail));
    el.dispatchEvent(
      new CustomEvent("mc-pressed", {
        detail: { action: { type: "pick" }, hold: false },
        bubbles: true,
        composed: true,
      }),
    );
    expect(heard).toEqual([{ type: "pick" }]);
  });
});
