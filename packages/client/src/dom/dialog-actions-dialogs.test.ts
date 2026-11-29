// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it } from "vitest";
import "../components/room-dialogs/mc-room-ask-dialog/mc-room-ask-dialog.js";
import "../components/room-dialogs/mc-room-give-dialog/mc-room-give-dialog.js";
import "../views/online/mc-online-name-dialog/mc-online-name-dialog.js";
import "../views/online/mc-rejoin-dialog/mc-rejoin-dialog.js";
import "../views/room-mode/mc-room-mode-picker/mc-room-mode-picker.js";
import type { McRoomAskDialog } from "../components/room-dialogs/mc-room-ask-dialog/McRoomAskDialog.js";
import type { McRoomGiveDialog } from "../components/room-dialogs/mc-room-give-dialog/McRoomGiveDialog.js";
import type { McOnlineNameDialog } from "../views/online/mc-online-name-dialog/McOnlineNameDialog.js";

afterEach(() => document.body.replaceChildren());

const activate = (target: EventTarget, key: unknown): CustomEvent =>
  new CustomEvent("mc-activate", { detail: { key }, bubbles: true, composed: true, cancelable: true });

describe("dialogs built on the shared adapter", () => {
  const button = (key: string) => ({ key, label: key, kind: "primary" as const });

  it("name dialog: a foreign activation never continues, and an owned one does", async () => {
    const el = document.createElement("mc-online-name-dialog") as McOnlineNameDialog;
    el.model = {
      title: "Your name",
      body: "",
      value: "Ava",
      placeholder: "Name",
      maxLength: 20,
      problem: null,
      cancelLabel: "Cancel",
      continueLabel: "Continue",
      cancelGlyph: null,
    };
    document.body.append(el);
    await el.updateComplete;
    const seen: string[] = [];
    el.addEventListener("mc-online-name", (event) => seen.push((event as CustomEvent<{ type: string }>).detail.type));
    const dialog = el.shadowRoot!.querySelector("mc-dialog")!;
    dialog.dispatchEvent(activate(dialog, "something-else"));
    // A press on the dialog itself with an allowed key is not a button press, so it never continues.
    dialog.dispatchEvent(activate(dialog, "continue"));
    expect(seen).toEqual([]);
    for (const key of ["continue", "cancel"]) {
      const b = [...el.shadowRoot!.querySelectorAll<HTMLElement & { button: { key: string } }>("mc-popup-button")].find(
        (candidate) => candidate.button.key === key,
      )!;
      b.dispatchEvent(activate(b, key));
    }
    expect(seen).toEqual(["continue", "cancel"]);
  });

  it("ask and give dialogs share one press path with the same owned-key rule", async () => {
    const ask = document.createElement("mc-room-ask-dialog") as McRoomAskDialog;
    ask.model = {
      heading: "Ask",
      body: "",
      placeholder: "",
      value: "",
      cancel: button("cancel"),
      send: button("send"),
      glyphs: {},
    };
    const give = document.createElement("mc-room-give-dialog") as McRoomGiveDialog;
    give.model = {
      heading: "Give",
      empty: null,
      people: [{ id: "p1", button: button("give:p1") }],
      cancel: button("cancel"),
      glyphs: {},
    };
    document.body.append(ask, give);
    await Promise.all([ask.updateComplete, give.updateComplete]);
    for (const [el, key] of [
      [ask, "send"],
      [give, "give:p1"],
    ] as const) {
      const seen: unknown[] = [];
      el.addEventListener("mc-room-dialog", (event) => seen.push((event as CustomEvent).detail));
      const target = [
        ...el.shadowRoot!.querySelectorAll<HTMLElement & { button: { key: string } }>("mc-popup-button"),
      ].find((b) => b.button.key === key)!;
      target.dispatchEvent(activate(target, "not-mine"));
      expect(seen).toEqual([]);
      target.dispatchEvent(activate(target, key));
      expect(seen).toEqual([{ type: "press", key }]);
    }
  });
});
