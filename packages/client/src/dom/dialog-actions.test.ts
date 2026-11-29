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
import { dialogKeys, ownedDialogKey } from "./dialog-actions.js";

afterEach(() => document.body.replaceChildren());

const activate = (target: EventTarget, key: unknown): CustomEvent =>
  new CustomEvent("mc-activate", { detail: { key }, bubbles: true, composed: true, cancelable: true });

describe("ownedDialogKey", () => {
  it("takes and stops only a key the dialog owns, and leaves anything else untouched", () => {
    const own = activate(document, "send");
    expect(ownedDialogKey(own, ["send", "cancel"])).toBe("send");
    const foreign = activate(document, "mystery");
    let stopped = false;
    foreign.stopPropagation = () => (stopped = true);
    expect(ownedDialogKey(foreign, ["send", "cancel"])).toBeNull();
    expect(stopped).toBe(false);
    expect(ownedDialogKey(activate(document, undefined), ["send"])).toBeNull();
    expect(ownedDialogKey(new Event("mc-activate"), ["send"])).toBeNull();
  });

  it("lists the keys of the buttons that are there", () => {
    expect(dialogKeys([{ key: "a", label: "A", kind: "primary" }, null, undefined])).toEqual(["a"]);
  });
});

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
    expect(seen).toEqual([]);
    dialog.dispatchEvent(activate(dialog, "continue"));
    dialog.dispatchEvent(activate(dialog, "cancel"));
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
      const target = el.shadowRoot!.querySelector("mc-popup-button")!;
      target.dispatchEvent(activate(target, "not-mine"));
      expect(seen).toEqual([]);
      target.dispatchEvent(activate(target, key));
      expect(seen).toEqual([{ type: "press", key }]);
    }
  });
});
