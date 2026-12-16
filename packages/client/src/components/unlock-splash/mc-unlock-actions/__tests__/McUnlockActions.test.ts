// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, stopsOf, wordsOf } from "../../../campaign/test-support.js";
import type { UnlockActionsModel, UnlockSplashEvent } from "../../unlock-splash.types.js";
import type { McUnlockActions } from "../McUnlockActions.js";
import "../mc-unlock-actions.js";

afterEach(() => document.body.replaceChildren());

const model: UnlockActionsModel = {
  skip: "Press to skip",
  continueLabel: "Continue to Age of Apocalypse ▸",
  back: "Back to the saga",
  glyph: null,
};

const heard = (el: Element): UnlockSplashEvent[] => {
  const seen: UnlockSplashEvent[] = [];
  el.addEventListener("mc-unlock-splash", (event) => seen.push((event as CustomEvent<UnlockSplashEvent>).detail));
  return seen;
};

describe("mc-unlock-actions", () => {
  it("is one skip control while the reveal plays, and says skip", async () => {
    const el = await mount<McUnlockActions>("mc-unlock-actions", { model });
    expect(stopsOf(el)).toEqual(["skip"]);
    expect(wordsOf(el)).toBe("PRESS TO SKIP");
    const seen = heard(el);
    find(el, "[data-stop='skip']")!.click();
    expect(seen).toEqual([{ type: "skip" }]);
  });

  it("is Continue and Back at the end, each a focus stop that says its own event", async () => {
    const el = await mount<McUnlockActions>("mc-unlock-actions", { model, done: true });
    expect(stopsOf(el)).toEqual(["continue", "back"]);
    const seen = heard(el);
    find(el, "[data-stop='back']")!.click();
    find(el, "[data-stop='continue']")!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen).toEqual([{ type: "back" }, { type: "continue" }]);
  });

  it("leaves Continue out when the win opens no box", async () => {
    const el = await mount<McUnlockActions>("mc-unlock-actions", {
      model: { ...model, continueLabel: null },
      done: true,
    });
    expect(stopsOf(el)).toEqual(["back"]);
  });
});
