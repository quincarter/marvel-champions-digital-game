import { afterEach, describe, expect, it, vi } from "vitest";
import { typingInTextField } from "./keyboard-intent.js";

/** A Lit text field: the document sees its host, the `<input>` is inside its shadow root. */
const input = { tagName: "INPUT" };
const host = { tagName: "MC-TEXT-FIELD", shadowRoot: { activeElement: input } };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("typingInTextField", () => {
  it("knows a key typed in an input inside a shadow root, from the event's composed path", () => {
    vi.stubGlobal("document", { activeElement: null });
    expect(typingInTextField({ target: host, composedPath: () => [input, host] })).toBe(true);
  });

  it("knows focus inside a shadow root, however deep, with no event", () => {
    const outer = { tagName: "MC-LOBBY-CHAT", shadowRoot: { activeElement: host } };
    vi.stubGlobal("document", { activeElement: outer });
    expect(typingInTextField()).toBe(true);
  });

  it("is false for a key on a button host whose shadow root holds no text field", () => {
    const button = { tagName: "MC-BUTTON", shadowRoot: { activeElement: { tagName: "BUTTON" } } };
    vi.stubGlobal("document", { activeElement: button });
    expect(typingInTextField({ target: button, composedPath: () => [{ tagName: "BUTTON" }, button] })).toBe(false);
  });
});
