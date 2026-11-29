// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { html, LitElement } from "lit";
import { FeatureRelay } from "./feature-relay.js";
import { defineFeature, isFeatureDetail } from "./feature-schema.js";

type Thing = { type: "go"; id: string } | { type: "back" };
type Outer = { type: "outer-go" } | { type: "outer-stop" };
type Inner = { type: "inner-go" };
// Two features that share a discriminator (`open`) with different fields.
type Shelf = { type: "open"; id: string };
type Reader = { type: "open"; slug: string; page: number };

declare global {
  interface FeatureEvents {
    "mc-thing": Thing;
    "mc-outer": Outer;
    "mc-inner": Inner;
    "mc-test-shelf": Shelf;
    "mc-test-reader": Reader;
  }
}

const THING = defineFeature<Thing>("mc-thing", { go: { id: ["string"] }, back: {} });
const OUTER = defineFeature<Outer>("mc-outer", { "outer-go": {}, "outer-stop": {} });
const INNER = defineFeature<Inner>("mc-inner", { "inner-go": {} });
const SHELF = defineFeature<Shelf>("mc-test-shelf", { open: { id: ["string"] } });
const READER = defineFeature<Reader>("mc-test-reader", { open: { slug: ["string"], page: ["number"] } });

class RelayHost extends LitElement {
  readonly relay = new FeatureRelay<Thing>(this, THING);
}
if (!customElements.get("relay-host-test")) customElements.define("relay-host-test", RelayHost);

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

const press = (action: unknown): CustomEvent =>
  new CustomEvent("mc-pressed", { detail: { action, hold: false }, bubbles: true, composed: true });

describe("FeatureRelay", () => {
  it("raises the screen's event for a typed action and stops the press", async () => {
    const host = document.createElement("relay-host-test");
    document.body.append(host);
    const outer = vi.fn();
    const heard = vi.fn();
    document.body.addEventListener("mc-pressed", outer);
    host.addEventListener("mc-thing", (event) => heard(event.detail));
    host.dispatchEvent(press({ type: "go", id: "a" }));
    expect(heard).toHaveBeenCalledWith({ type: "go", id: "a" });
    expect(outer).not.toHaveBeenCalled();
  });

  it("says nothing for an action that is not typed", () => {
    const host = document.createElement("relay-host-test");
    document.body.append(host);
    const heard = vi.fn();
    host.addEventListener("mc-thing", heard);
    host.dispatchEvent(press("plain"));
    host.dispatchEvent(press(null));
    expect(heard).not.toHaveBeenCalled();
  });

  it("raises the screen's event for a part that is not a press control", () => {
    const host = document.createElement("relay-host-test") as RelayHost;
    document.body.append(host);
    const heard = vi.fn();
    host.addEventListener("mc-thing", (event) => heard(event.detail));
    host.relay.say({ type: "back" });
    expect(heard).toHaveBeenCalledWith({ type: "back" });
  });

  it("checks the event name against the registry: a name registered for another detail does not compile", () => {
    // @ts-expect-error "mc-inner" carries Inner, not Thing
    const wrong = defineFeature<Thing>("mc-inner", { go: { id: ["string"] }, back: {} });
    expect(wrong).toBeDefined();
  });

  it("requires the schema to name every type of the detail and every field of each", () => {
    // @ts-expect-error `back` has no schema entry
    const missingType = defineFeature<Thing>("mc-thing", { go: { id: ["string"] } });
    // @ts-expect-error `go` has an `id` field the schema does not name
    const missingField = defineFeature<Thing>("mc-thing", { go: {}, back: {} });
    expect([missingType, missingField]).toBeDefined();
  });
});

describe("FeatureRelay payload ownership", () => {
  class ShelfHost extends LitElement {
    readonly relay = new FeatureRelay<Shelf>(this, SHELF);
  }
  customElements.define("relay-shelf-test", ShelfHost);

  function mount() {
    const host = document.createElement("relay-shelf-test");
    document.body.append(host);
    const heard: unknown[] = [];
    const bubbled = vi.fn();
    host.addEventListener("mc-test-shelf", (event) => heard.push(event.detail));
    document.body.addEventListener("mc-pressed", bubbled);
    return { host, heard, bubbled };
  }

  it("takes an `open` whose fields are the feature's own", () => {
    const { host, heard } = mount();
    host.dispatchEvent(press({ type: "open", id: "x" }));
    expect(heard).toEqual([{ type: "open", id: "x" }]);
  });

  it("leaves another feature's `open` alone, though the discriminator is the same", () => {
    const { host, heard, bubbled } = mount();
    const reader: Reader = { type: "open", slug: "rules", page: 3 };
    expect(isFeatureDetail(READER, reader)).toBe(true);
    expect(isFeatureDetail(SHELF, reader)).toBe(false);
    host.dispatchEvent(press(reader));
    expect(heard).toEqual([]);
    expect(bubbled).toHaveBeenCalledTimes(1);
  });

  it("leaves a malformed payload of its own `type` alone, and says so", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { host, heard, bubbled } = mount();
    host.dispatchEvent(press({ type: "open" }));
    host.dispatchEvent(press({ type: "open", id: 7 }));
    expect(heard).toEqual([]);
    expect(bubbled).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("does not take a payload from a mapper that builds a malformed one", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    class Mapped extends LitElement {
      readonly relay = new FeatureRelay<Shelf>(this, SHELF, {
        detailOf: () => ({ type: "open" }) as unknown as Shelf,
      });
    }
    customElements.define("relay-mapped-test", Mapped);
    const host = document.createElement("relay-mapped-test");
    document.body.append(host);
    const heard = vi.fn();
    host.addEventListener("mc-test-shelf", heard);
    host.dispatchEvent(press("anything"));
    expect(heard).not.toHaveBeenCalled();
  });
});

class InnerHost extends LitElement {
  constructor() {
    super();
    new FeatureRelay<Inner>(this, INNER);
  }
}
class OuterHost extends LitElement {
  constructor() {
    super();
    new FeatureRelay<Outer>(this, OUTER);
  }
}
customElements.define("relay-inner-test", InnerHost);
customElements.define("relay-outer-test", OuterHost);

describe("FeatureRelay composition", () => {
  function compose() {
    const outer = document.createElement("relay-outer-test");
    const inner = document.createElement("relay-inner-test");
    outer.append(inner);
    document.body.append(outer);
    const heardOuter: unknown[] = [];
    const heardInner: unknown[] = [];
    outer.addEventListener("mc-outer", (event) => heardOuter.push(event.detail));
    outer.addEventListener("mc-inner", (event) => heardInner.push(event.detail));
    return { outer, inner, heardOuter, heardInner };
  }

  it("a reused section's own action is handled once, by the section's owner, and never as the page's event", () => {
    const { inner, heardOuter, heardInner } = compose();
    inner.dispatchEvent(press({ type: "inner-go" }));
    expect(heardInner).toEqual([{ type: "inner-go" }]);
    expect(heardOuter).toEqual([]);
  });

  it("a foreign nested control's action is not re-emitted as the page's event, and bubbles on unread", () => {
    const { outer, heardOuter } = compose();
    const seen = vi.fn();
    document.body.addEventListener("mc-pressed", seen);
    const foreign = document.createElement("div");
    outer.append(foreign);
    foreign.dispatchEvent(press({ type: "somebody-elses" }));
    // An action that is not typed at all is the relay's own to stop (the default).
    foreign.dispatchEvent(press("plain"));
    expect(heardOuter).toEqual([]);
    expect(seen).toHaveBeenCalledTimes(1);
    foreign.dispatchEvent(press({ type: "outer-go" }));
    expect(heardOuter).toEqual([{ type: "outer-go" }]);
  });
});

// Two nested features that both have a `{ type: "back" }`, to prove ownership follows who authored the control.
type ParentBack = { type: "back" };
type ChildBack = { type: "back" };
declare global {
  interface FeatureEvents {
    "mc-test-parent-back": ParentBack;
    "mc-test-child-back": ChildBack;
  }
}
const PARENT_BACK = defineFeature<ParentBack>("mc-test-parent-back", { back: {} });
const CHILD_BACK = defineFeature<ChildBack>("mc-test-child-back", { back: {} });

class ChildBackHost extends LitElement {
  readonly relay = new FeatureRelay<ChildBack>(this, CHILD_BACK);
  override render() {
    return html`<slot></slot>
      <div id="own"></div>`;
  }
}
class ParentBackHost extends LitElement {
  readonly relay = new FeatureRelay<ParentBack>(this, PARENT_BACK);
  override render() {
    return html`<test-child-back-host><div id="slotted"></div></test-child-back-host>`;
  }
}
if (!customElements.get("test-child-back-host")) customElements.define("test-child-back-host", ChildBackHost);
if (!customElements.get("test-parent-back-host")) customElements.define("test-parent-back-host", ParentBackHost);

describe("FeatureRelay ownership of nested features with an identical variant", () => {
  async function nested() {
    const parent = document.createElement("test-parent-back-host") as ParentBackHost;
    document.body.append(parent);
    await parent.updateComplete;
    const child = parent.shadowRoot!.querySelector("test-child-back-host") as ChildBackHost;
    await child.updateComplete;
    const heard: string[] = [];
    document.body.addEventListener("mc-test-parent-back", () => heard.push("parent"));
    document.body.addEventListener("mc-test-child-back", () => heard.push("child"));
    const leaked = vi.fn();
    document.body.addEventListener("mc-pressed", leaked);
    return { parent, child, heard, leaked };
  }

  it("gives a control the child authored to the child, though the parent would accept the same payload", async () => {
    const { child, heard, leaked } = await nested();
    child.shadowRoot!.querySelector("#own")!.dispatchEvent(press({ type: "back" }));
    expect(heard).toEqual(["child"]);
    expect(leaked).not.toHaveBeenCalled();
  });

  it("gives a control the parent authored and slotted into the child to the parent, not the nearest relay", async () => {
    const { parent, heard, leaked } = await nested();
    parent.shadowRoot!.querySelector("#slotted")!.dispatchEvent(press({ type: "back" }));
    expect(heard).toEqual(["parent"]);
    expect(leaked).not.toHaveBeenCalled();
  });
});
