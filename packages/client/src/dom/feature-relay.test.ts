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
    new FeatureRelay<Outer>(this, OUTER, { lightDom: true });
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

// An unknown control is nobody's: a payload that merely validates is not proof of who authored it.
describe("FeatureRelay does not take a press nobody authored", () => {
  class PlainHost extends LitElement {
    readonly relay = new FeatureRelay<Thing>(this, THING);
  }
  class LightHost extends LitElement {
    readonly relay = new FeatureRelay<Thing>(this, THING, { lightDom: true });
  }
  class NestedHost extends LitElement {
    readonly relay = new FeatureRelay<Thing>(this, THING);
    override render() {
      return html`<test-owner-plain id="inner"><div id="slotted"></div></test-owner-plain>`;
    }
  }
  for (const [name, ctor] of [
    ["test-owner-plain", PlainHost],
    ["test-owner-light", LightHost],
    ["test-owner-nested", NestedHost],
  ] as const) {
    if (!customElements.get(name)) customElements.define(name, ctor);
  }

  function watch() {
    const heard: unknown[] = [];
    const leaked: unknown[] = [];
    document.body.addEventListener("mc-thing", (event) => heard.push((event as CustomEvent).detail));
    document.body.addEventListener("mc-pressed", (event) => leaked.push((event as CustomEvent).detail.action));
    return { heard, leaked };
  }

  it("leaves a light-DOM control to bubble when the host did not opt in, though its payload validates", () => {
    const host = document.createElement("test-owner-plain");
    const control = document.createElement("div");
    host.append(control);
    document.body.append(host);
    const { heard, leaked } = watch();
    control.dispatchEvent(press({ type: "back" }));
    expect(heard).toEqual([]);
    expect(leaked).toEqual([{ type: "back" }]);
  });

  it("takes a light-DOM control from a host that authored its own light DOM, and still not a foreign element's", () => {
    const host = document.createElement("test-owner-light");
    const control = document.createElement("div");
    host.append(control);
    document.body.append(host);
    const stray = document.createElement("div");
    document.body.append(stray);
    const { heard, leaked } = watch();
    control.dispatchEvent(press({ type: "back" }));
    stray.dispatchEvent(press({ type: "back" }));
    expect(heard).toEqual([{ type: "back" }]);
    expect(leaked).toEqual([{ type: "back" }]);
  });

  it("takes a press its host raises itself", () => {
    const host = document.createElement("test-owner-plain");
    document.body.append(host);
    const { heard } = watch();
    host.dispatchEvent(press({ type: "back" }));
    expect(heard).toEqual([{ type: "back" }]);
  });

  it("separates nested hosts of the same feature by instance: the outer never takes what the inner authored or was given", async () => {
    const outer = document.createElement("test-owner-nested") as LitElement;
    document.body.append(outer);
    await outer.updateComplete;
    const inner = outer.shadowRoot!.querySelector("#inner") as LitElement;
    await inner.updateComplete;
    const slotted = outer.shadowRoot!.querySelector("#slotted")!;
    const { heard, leaked } = watch();
    // The outer's own template put this control into the inner's light DOM: the outer authored it, once.
    slotted.dispatchEvent(press({ type: "back" }));
    expect(heard).toEqual([{ type: "back" }]);
    expect(leaked).toEqual([]);
    // A control in the inner's shadow tree is the inner's; a malformed one is left, not taken by the outer.
    heard.length = 0;
    const own = document.createElement("div");
    inner.shadowRoot!.append(own);
    own.dispatchEvent(press({ type: "go", id: 7 }));
    expect(heard).toEqual([]);
    expect(leaked).toEqual([{ type: "go", id: 7 }]);
  });
});

describe("FeatureRelay ownership when the inner host opted into its light DOM", () => {
  class LightInner extends LitElement {
    readonly relay = new FeatureRelay<ChildBack>(this, CHILD_BACK, { lightDom: true });
  }
  class OuterOfLight extends LitElement {
    readonly relay = new FeatureRelay<ParentBack>(this, PARENT_BACK);
    override render() {
      return html`<test-light-inner><div id="slotted"></div></test-light-inner>`;
    }
  }
  if (!customElements.get("test-light-inner")) customElements.define("test-light-inner", LightInner);
  if (!customElements.get("test-outer-of-light")) customElements.define("test-outer-of-light", OuterOfLight);

  it("gives a control the outer's template slotted into an opted-in inner host to the outer", async () => {
    const outer = document.createElement("test-outer-of-light") as OuterOfLight;
    document.body.append(outer);
    await outer.updateComplete;
    const heard: string[] = [];
    document.body.addEventListener("mc-test-parent-back", () => heard.push("parent"));
    document.body.addEventListener("mc-test-child-back", () => heard.push("child"));
    outer.shadowRoot!.querySelector("#slotted")!.dispatchEvent(press({ type: "back" }));
    expect(heard).toEqual(["parent"]);
  });
});

// A generic event a section cannot translate is never consumed by it: validate first, then stop, for every source.
describe("FeatureRelay also-events are validated before they are consumed", () => {
  class AlsoInner extends LitElement {
    readonly relay = new FeatureRelay<Inner>(this, INNER, {
      also: {
        "mc-test-generic": (event) =>
          (event as CustomEvent<{ n: number }>).detail.n > 0 ? { type: "inner-go" } : null,
      },
    });
    override render() {
      return html`<slot></slot>
        <div id="own"></div>`;
    }
  }
  class AlsoOuter extends LitElement {
    readonly relay = new FeatureRelay<Outer>(this, OUTER, {
      also: {
        "mc-test-generic": (event) =>
          (event as CustomEvent<{ n: number }>).detail.n < 0 ? { type: "outer-go" } : null,
      },
    });
    override render() {
      return html`<test-also-inner><div id="slotted"></div></test-also-inner>`;
    }
  }
  if (!customElements.get("test-also-inner")) customElements.define("test-also-inner", AlsoInner);
  if (!customElements.get("test-also-outer")) customElements.define("test-also-outer", AlsoOuter);

  const generic = (n: number) => new CustomEvent("mc-test-generic", { detail: { n }, bubbles: true, composed: true });

  it("leaves an event its mapper returns null for to bubble on, and a nested owner still gets its own", async () => {
    const outer = document.createElement("test-also-outer") as AlsoOuter;
    document.body.append(outer);
    await outer.updateComplete;
    const inner = outer.shadowRoot!.querySelector("test-also-inner") as AlsoInner;
    await inner.updateComplete;
    const heard: string[] = [];
    document.body.addEventListener("mc-inner", () => heard.push("inner"));
    document.body.addEventListener("mc-outer", () => heard.push("outer"));
    const above = vi.fn();
    document.body.addEventListener("mc-test-generic", above);
    // The inner control, an event it cannot translate (n = 0): not consumed, it reaches the page.
    inner.shadowRoot!.querySelector("#own")!.dispatchEvent(generic(0));
    expect(heard).toEqual([]);
    expect(above).toHaveBeenCalledTimes(1);
    // The inner control, one it can translate: said once, consumed.
    inner.shadowRoot!.querySelector("#own")!.dispatchEvent(generic(1));
    expect(heard).toEqual(["inner"]);
    expect(above).toHaveBeenCalledTimes(1);
    // The outer control slotted into the inner: the inner did not author it, so the outer reads it.
    outer.shadowRoot!.querySelector("#slotted")!.dispatchEvent(generic(-1));
    expect(heard).toEqual(["inner", "outer"]);
    expect(above).toHaveBeenCalledTimes(1);
  });
});
