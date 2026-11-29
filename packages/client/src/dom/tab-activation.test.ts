// @vitest-environment happy-dom
import "@mc/ui";
import type { McTabRail } from "@mc/ui";
import { afterEach, describe, expect, it } from "vitest";
import { ownedTabId } from "./tab-activation.js";

afterEach(() => document.body.replaceChildren());

const TABS = [
  { id: "a", label: "A" },
  { id: "b", label: "B", disabled: "Not yet" },
];

async function rail(): Promise<{ rail: McTabRail; taken: (string | null)[]; above: Event[] }> {
  const el = document.createElement("mc-tab-rail") as McTabRail;
  el.tabs = TABS;
  const taken: (string | null)[] = [];
  const above: Event[] = [];
  document.body.addEventListener("mc-activate", (event) => above.push(event));
  el.addEventListener("mc-activate", (event) => taken.push(ownedTabId(event, { tabs: TABS })));
  document.body.append(el);
  await el.updateComplete;
  return { rail: el, taken, above };
}

const activate = (target: EventTarget, detail: unknown): void => {
  target.dispatchEvent(new CustomEvent("mc-activate", { detail, bubbles: true, composed: true }));
};

describe("ownedTabId", () => {
  it("takes and stops an activation the rail raised for a tab in the model", async () => {
    const { rail: el, taken, above } = await rail();
    activate(el, { key: "tab:a", id: "a" });
    expect(taken).toEqual(["a"]);
    expect(above).toHaveLength(0);
  });

  it("leaves a nested control's activation with an identical id untouched", async () => {
    const { rail: el, taken, above } = await rail();
    const nested = document.createElement("button");
    el.append(nested);
    activate(nested, { key: "tab:a", id: "a" });
    expect(taken).toEqual([null]);
    expect(above).toHaveLength(1);
  });

  it("leaves unknown, disabled, mistyped and wrong-key ids untouched", async () => {
    const { rail: el, taken, above } = await rail();
    activate(el, { key: "tab:zz", id: "zz" });
    activate(el, { key: "tab:b", id: "b" });
    activate(el, { key: "tab:a", id: 7 });
    activate(el, { key: "chip:a", id: "a" });
    activate(el, undefined);
    expect(taken).toEqual([null, null, null, null, null]);
    expect(above).toHaveLength(5);
  });
});
