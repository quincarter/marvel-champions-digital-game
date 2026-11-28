// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { LitElement } from "lit";
import { FeatureRelay } from "./feature-relay.js";

declare global {
  interface FeatureEvents {
    "mc-thing": { type: string };
    "mc-outer": { type: "outer-go" | "outer-stop" };
    "mc-inner": { type: "inner-go" };
  }
}

class RelayHost extends LitElement {
  readonly relay = new FeatureRelay<{ type: string }>(this, "mc-thing");
}
if (!customElements.get("relay-host-test")) customElements.define("relay-host-test", RelayHost);

afterEach(() => document.body.replaceChildren());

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
    class Wrong extends LitElement {
      // @ts-expect-error "mc-inner" carries { type: "inner-go" }, not { type: string }
      readonly relay = new FeatureRelay<{ type: string }>(this, "mc-inner");
    }
    expect(Wrong).toBeDefined();
  });
});

class Inner extends LitElement {
  constructor() {
    super();
    new FeatureRelay<{ type: "inner-go" }>(this, "mc-inner", { accepts: ["inner-go"] });
  }
}
class Outer extends LitElement {
  constructor() {
    super();
    new FeatureRelay<{ type: "outer-go" | "outer-stop" }>(this, "mc-outer", { accepts: ["outer-go", "outer-stop"] });
  }
}
customElements.define("relay-inner-test", Inner);
customElements.define("relay-outer-test", Outer);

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
    foreign.dispatchEvent(press("plain"));
    expect(heardOuter).toEqual([]);
    expect(seen).toHaveBeenCalledTimes(2);
    foreign.dispatchEvent(press({ type: "outer-go" }));
    expect(heardOuter).toEqual([{ type: "outer-go" }]);
  });
});
