// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it } from "vitest";
import { dialogKeys, ownedDialogDismiss, ownedDialogKey } from "./dialog-actions.js";

afterEach(() => document.body.replaceChildren());

const activate = (target: EventTarget, key: unknown): CustomEvent =>
  new CustomEvent("mc-activate", { detail: { key }, bubbles: true, composed: true, cancelable: true });

const popup = (key: string, disabled?: string): HTMLElement => {
  const el = document.createElement("mc-popup-button") as HTMLElement & { button: unknown };
  el.button = { key, label: key, kind: "primary", ...(disabled === undefined ? {} : { disabled }) };
  return el;
};

describe("ownedDialogKey", () => {
  function host(owned: readonly string[]): { own: HTMLElement; seen: (string | null)[]; above: Event[] } {
    const outer = document.createElement("div");
    const root = outer.attachShadow({ mode: "open" });
    const wrap = document.createElement("mc-dialog");
    root.append(wrap);
    const own = popup("cancel");
    wrap.append(own);
    const seen: (string | null)[] = [];
    const above: Event[] = [];
    document.body.addEventListener("mc-activate", (event) => above.push(event));
    wrap.addEventListener("mc-activate", (event) => seen.push(ownedDialogKey(event, owned)));
    document.body.append(outer);
    return { own, seen, above };
  }

  it("takes and stops a press from the dialog own enabled button with an allowed key", () => {
    const { own, seen, above } = host(["send", "cancel"]);
    own.dispatchEvent(activate(own, "cancel"));
    expect(seen).toEqual(["cancel"]);
    expect(above).toEqual([]);
  });

  it("leaves a nested popup button with an identical key, a disabled button and an unlisted key untouched", () => {
    const { own, seen, above } = host(["cancel"]);
    const wrap = own.parentElement!;
    // A nested reusable control draws its own popup button, in a root of its own, with the same key.
    const nestedHost = document.createElement("div");
    const nestedRoot = nestedHost.attachShadow({ mode: "open" });
    const nested = popup("cancel");
    nestedRoot.append(nested);
    wrap.append(nestedHost);
    nested.dispatchEvent(activate(nested, "cancel"));
    const disabled = popup("cancel", "Not now");
    wrap.append(disabled);
    disabled.dispatchEvent(activate(disabled, "cancel"));
    own.dispatchEvent(activate(own, "mystery"));
    wrap.dispatchEvent(activate(wrap, "cancel"));
    own.dispatchEvent(activate(own, undefined));
    expect(seen).toEqual([null, null, null, null, null]);
    expect(above).toHaveLength(5);
  });

  it("a nested dialog authored in the same root with identical keys is the nested dialog's, not the outer's", () => {
    const root = document.createElement("div");
    document.body.append(root);
    const outer = document.createElement("mc-dialog");
    const inner = document.createElement("mc-dialog");
    const outerButton = popup("cancel");
    const innerButton = popup("cancel");
    inner.append(innerButton);
    outer.append(inner, outerButton);
    root.append(outer);
    const seen: string[] = [];
    for (const [name, dialog] of [
      ["outer", outer],
      ["inner", inner],
    ] as const) {
      dialog.addEventListener("mc-activate", (event) => {
        if (ownedDialogKey(event, ["cancel"])) seen.push(name);
      });
    }
    innerButton.dispatchEvent(activate(innerButton, "cancel"));
    expect(seen).toEqual(["inner"]);
    // A nested dialog that does not take the press (no listener, other keys) must not hand it to the outer dialog.
    seen.length = 0;
    const bare = document.createElement("mc-dialog");
    const bareButton = popup("cancel");
    bare.append(bareButton);
    outer.append(bare);
    bareButton.dispatchEvent(activate(bareButton, "cancel"));
    expect(seen).toEqual([]);
    outerButton.dispatchEvent(activate(outerButton, "cancel"));
    expect(seen).toEqual(["outer"]);
  });

  it("lists the keys of the buttons that are there", () => {
    expect(dialogKeys([{ key: "a", label: "A", kind: "primary" }, null, undefined])).toEqual(["a"]);
  });
});

describe("ownedDialogDismiss", () => {
  it("takes a dialog's own dismissal but leaves a nested dialog's, which has no handler, to its own owner", () => {
    const outer = document.createElement("mc-dialog");
    const inner = document.createElement("mc-dialog");
    outer.append(inner);
    document.body.append(outer);
    const taken: string[] = [];
    const above: Event[] = [];
    document.body.addEventListener("mc-dialog-dismiss", (event) => above.push(event));
    outer.addEventListener("mc-dialog-dismiss", (event) => {
      if (ownedDialogDismiss(event)) taken.push("outer");
    });
    const dismiss = (): CustomEvent => new CustomEvent("mc-dialog-dismiss", { bubbles: true, composed: true });
    inner.dispatchEvent(dismiss());
    expect(taken).toEqual([]);
    expect(above).toHaveLength(1);
    outer.dispatchEvent(dismiss());
    expect(taken).toEqual(["outer"]);
    expect(above).toHaveLength(1);
  });
});
