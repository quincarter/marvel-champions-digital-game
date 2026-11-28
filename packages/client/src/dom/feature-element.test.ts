// @vitest-environment happy-dom
import { html } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FeatureElement } from "./feature-element.js";
import { defineFeature } from "./feature-schema.js";

/** The elements that hold an `onTap` registration right now: the shared registry a leak would grow. */
const liveTaps = vi.hoisted(() => new Set<unknown>());
vi.mock("@mc/ui/tap", async (original) => {
  const tap = await original<typeof import("@mc/ui/tap")>();
  return {
    ...tap,
    onTap: (element: Element, handler: (event: PointerEvent) => void, ...rest: unknown[]) => {
      const stop = (tap.onTap as (...args: unknown[]) => () => void)(element, handler, ...rest);
      liveTaps.add(element);
      return () => {
        liveTaps.delete(element);
        stop();
      };
    },
  };
});

type Detail = { readonly type: "act"; readonly action: string } | { readonly type: "pick" };

declare global {
  interface FeatureEvents {
    "mc-test-screen": Detail;
  }
}

const TEST_FEATURE = defineFeature<Detail>("mc-test-screen", { act: { action: ["string"] }, pick: {} });

class TestScreenElement extends FeatureElement<Detail> {
  protected override readonly feature = TEST_FEATURE;
  protected override readonly pressRelay = {};
  static override properties = { parts: { type: Number } };
  declare parts: number;
  constructor() {
    super();
    this.parts = 1;
  }
  override render() {
    return html`${Array.from({ length: this.parts }, (_, i) => html`<span data-action=${i === 0 ? "go" : `go-${i}`}>go</span>`)}`;
  }
  /** Binds a part by hand, as the deck builder's rows do. */
  bindWith(part: Element, press: () => void): void {
    this.tapPart(part, press);
  }
  bind(part: Element): void {
    this.tapPart(part, () => undefined);
  }
  emitLoose(value: unknown): boolean {
    return this.emitChecked(value);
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

  it("releases the tap of a part that leaves the tree, so a filtered list leaves nothing in the registry", async () => {
    const el = document.createElement("test-screen-element") as TestScreenElement;
    el.parts = 5;
    document.body.append(el);
    await el.updateComplete;
    expect(liveTaps.size).toBe(5);
    el.parts = 2;
    await el.updateComplete;
    expect(liveTaps.size).toBe(2);
    el.parts = 5;
    await el.updateComplete;
    expect(liveTaps.size).toBe(5);
  });

  it("releases every tap when the element is disconnected and binds them again when it is attached", async () => {
    const el = document.createElement("test-screen-element") as TestScreenElement;
    el.parts = 3;
    document.body.append(el);
    await el.updateComplete;
    expect(liveTaps.size).toBe(3);
    el.remove();
    expect(liveTaps.size).toBe(0);
    document.body.append(el);
    await el.updateComplete;
    expect(liveTaps.size).toBe(3);
    const heard: unknown[] = [];
    el.addEventListener("mc-test-screen", (e) => heard.push((e as CustomEvent).detail));
    el.shadowRoot!.querySelector<HTMLElement>("[data-action=go]")!.click();
    expect(heard).toEqual([{ type: "act", action: "go" }]);
  });

  it("releases a part bound by hand along with the rest, and binds each part once", async () => {
    const el = document.createElement("test-screen-element") as TestScreenElement;
    document.body.append(el);
    await el.updateComplete;
    const extra = document.createElement("i");
    el.shadowRoot!.append(extra);
    el.bind(extra);
    el.bind(extra);
    expect(liveTaps.size).toBe(2);
    extra.remove();
    el.requestUpdate();
    await el.updateComplete;
    expect(liveTaps.size).toBe(1);
  });

  it("raises only payloads of its own feature through emitChecked", () => {
    const el = document.createElement("test-screen-element") as TestScreenElement;
    document.body.append(el);
    const heard: unknown[] = [];
    el.addEventListener("mc-test-screen", (e) => heard.push((e as CustomEvent).detail));
    expect(el.emitLoose({ type: "act", action: "x" })).toBe(true);
    expect(el.emitLoose({ type: "act" })).toBe(false);
    expect(el.emitLoose({ type: "elsewhere" })).toBe(false);
    expect(el.emitLoose("act")).toBe(false);
    expect(heard).toEqual([{ type: "act", action: "x" }]);
  });

  it("does not compile a feature built over another screen's name or detail", () => {
    // @ts-expect-error "mc-pause" is registered for the Pause detail, not Detail
    const wrong = defineFeature<Detail>("mc-pause", { act: { action: ["string"] }, pick: {} });
    expect(wrong).toBeDefined();
  });

  it("unbinds a part that lost its data-action, moved to another host or was reparented away, though it stays connected", async () => {
    const el = document.createElement("test-screen-element") as TestScreenElement;
    el.parts = 3;
    document.body.append(el);
    await el.updateComplete;
    expect(liveTaps.size).toBe(3);
    const [first, second] = [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-action]")];
    first!.removeAttribute("data-action");
    second!.remove();
    document.body.append(second!);
    el.requestUpdate();
    await el.updateComplete;
    expect(liveTaps.size).toBe(1);
    expect(liveTaps.has(first)).toBe(false);
    expect(liveTaps.has(second)).toBe(false);
  });

  it("gives a retained node the new handler when its action changes while mounted", async () => {
    const el = document.createElement("test-screen-element") as TestScreenElement;
    el.parts = 1;
    document.body.append(el);
    await el.updateComplete;
    const part = el.shadowRoot!.querySelector<HTMLElement>("[data-action]")!;
    const heard: unknown[] = [];
    el.addEventListener("mc-test-screen", (e) => heard.push((e as CustomEvent).detail));
    part.click();
    part.dataset.action = "renamed";
    el.requestUpdate();
    await el.updateComplete;
    part.click();
    expect(heard).toEqual([
      { type: "act", action: "go" },
      { type: "act", action: "renamed" },
    ]);
    expect(liveTaps.size).toBe(1);
  });

  it("gives a hand-bound part the latest handler too", async () => {
    const el = document.createElement("test-screen-element") as TestScreenElement;
    document.body.append(el);
    await el.updateComplete;
    const extra = document.createElement("i");
    el.shadowRoot!.append(extra);
    let ran = "";
    el.bindWith(extra, () => (ran = "first"));
    el.bindWith(extra, () => (ran = "second"));
    extra.click();
    expect(ran).toBe("second");
    expect(liveTaps.size).toBe(2);
  });
});
