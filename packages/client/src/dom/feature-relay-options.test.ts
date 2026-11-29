// @vitest-environment happy-dom
import { LitElement } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FeatureRelay } from "./feature-relay.js";
import { defineFeature } from "./feature-schema.js";

type Opt = { type: "press"; key: string } | { type: "extra" };

declare global {
  interface FeatureEvents {
    "mc-opt": Opt;
  }
}

const OPT = defineFeature<Opt>("mc-opt", { press: { key: ["string"] }, extra: {} });

class OptionsHost extends LitElement {
  readonly relay = new FeatureRelay<Opt>(this, OPT, {
    detailOf: (action) => (typeof action === "string" ? { type: "press", key: action } : null),
    keepUnknown: true,
    button: (key) => ({ type: "press", key }),
    also: { "mc-extra": () => ({ type: "extra" }) },
    lightDom: true,
  });
}
if (!customElements.get("relay-options-test")) customElements.define("relay-options-test", OptionsHost);

afterEach(() => document.body.replaceChildren());

const press = (action: unknown): CustomEvent =>
  new CustomEvent("mc-pressed", { detail: { action, hold: false }, bubbles: true, composed: true });

function mount() {
  const host = document.createElement("relay-options-test");
  document.body.append(host);
  const heard: unknown[] = [];
  host.addEventListener("mc-opt", (event) => heard.push(event.detail));
  return { host, heard };
}

describe("FeatureRelay options", () => {
  it("reads an action its own way, and lets an unread press bubble", () => {
    const { host, heard } = mount();
    const outer = vi.fn();
    document.body.addEventListener("mc-pressed", outer);
    host.dispatchEvent(press("go"));
    host.dispatchEvent(press({ nope: 1 }));
    expect(heard).toEqual([{ type: "press", key: "go" }]);
    expect(outer).toHaveBeenCalledTimes(1);
  });

  it("relays an mc-button press by its data-stop and other named events", () => {
    const { host, heard } = mount();
    const button = document.createElement("button");
    button.dataset.stop = "close";
    host.append(button);
    button.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    host.dispatchEvent(new CustomEvent("mc-extra", { bubbles: true, composed: true }));
    expect(heard).toEqual([{ type: "press", key: "close" }, { type: "extra" }]);
  });
});
