// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../scenes/keys.js";
import { html, LitElement } from "lit";
import { deepActiveElement } from "../dom/element-stops.js";
import { installOverlayLayer, overlayUp, PAGE_LIVE_EVENT } from "./overlay-layer.js";

/** A Lit toolbar with its own shadow root holding the button, inside a Lit page's shadow root. */
class TestOverlayToolbar extends LitElement {
  override render() {
    return html`<button>Settings</button>`;
  }
}
class TestOverlayPage extends LitElement {
  override render() {
    return html`<test-overlay-toolbar></test-overlay-toolbar>`;
  }
}
customElements.define("test-overlay-toolbar", TestOverlayToolbar);
customElements.define("test-overlay-page", TestOverlayPage);

afterEach(() => document.body.replaceChildren());

describe("overlayUp", () => {
  it("is false with only screens, chrome and the always-on scenes running", () => {
    expect(
      overlayUp([SCENES.boot, SCENES.music, SCENES.title, SCENES.themeButton, SCENES.reportButton], SCENES.title),
    ).toBe(false);
  });

  it("is true for a modal DOM overlay", () => {
    for (const key of [SCENES.settings, SCENES.syncSetupPrompt, SCENES.tutorialResumeConfirm])
      expect(overlayUp([SCENES.music, SCENES.title, key], SCENES.title), key).toBe(true);
  });

  it("is false for the top row's own pop-ups, which leave the screen pressable", () => {
    for (const key of [SCENES.languagePopup, SCENES.musicPlayer, SCENES.reportIssue])
      expect(overlayUp([SCENES.music, SCENES.title, key], SCENES.title), key).toBe(false);
  });

  it("is false for a canvas overlay, which hides the page instead", () => {
    expect(overlayUp([SCENES.music, SCENES.title, SCENES.gamesList], SCENES.title)).toBe(false);
  });

  it("counts a route-bearing scene as an overlay unless it is the committed screen", () => {
    // Your stats launched over Settings over a Title page: the Title page has no scene running.
    expect(overlayUp([SCENES.music, SCENES.settings, SCENES.playerStats], SCENES.title)).toBe(true);
    expect(overlayUp([SCENES.music, SCENES.aspectLesson], SCENES.title)).toBe(true);
    // The same scene as the screen itself is no overlay.
    expect(overlayUp([SCENES.music, SCENES.playerStats], SCENES.playerStats)).toBe(false);
    // An overlay over a scene screen.
    expect(overlayUp([SCENES.music, SCENES.decks, SCENES.playerStats], SCENES.decks)).toBe(true);
  });
});

describe("installOverlayLayer", () => {
  function rig() {
    const outlet = document.createElement("div");
    const button = document.createElement("button");
    outlet.append(button);
    document.body.append(outlet);
    let running: string[] = [SCENES.music, SCENES.title];
    const layer = installOverlayLayer(
      outlet,
      () => running,
      () => SCENES.title,
    );
    return { outlet, button, layer, set: (keys: string[]) => (running = keys) };
  }

  it("tells the pages it is live again when the last overlay closes, so they read their stops again", () => {
    const { layer, set } = rig();
    const live = vi.fn();
    window.addEventListener(PAGE_LIVE_EVENT, live);
    set([SCENES.music, SCENES.title, SCENES.settings]);
    layer.sync();
    expect(live).not.toHaveBeenCalled();
    set([SCENES.music, SCENES.title]);
    layer.sync();
    expect(live).toHaveBeenCalledTimes(1);
    window.removeEventListener(PAGE_LIVE_EVENT, live);
  });

  it("makes the page inert while an overlay is up, and live again when it closes", () => {
    const { outlet, layer, set } = rig();
    layer.sync();
    expect(outlet.hasAttribute("inert")).toBe(false);
    set([SCENES.music, SCENES.title, SCENES.settings]);
    layer.sync();
    expect(outlet.hasAttribute("inert")).toBe(true);
    set([SCENES.music, SCENES.title]);
    layer.sync();
    expect(outlet.hasAttribute("inert")).toBe(false);
  });

  it("returns focus to the control that had it when the first overlay opened", () => {
    const { button, layer, set } = rig();
    button.focus();
    // The launch is asked for before it happens: the opener is the control with focus then.
    layer.capture();
    set([SCENES.music, SCENES.title, SCENES.settings]);
    layer.sync();
    button.blur();
    set([SCENES.music, SCENES.title, SCENES.settings, SCENES.languagePopup]);
    layer.sync();
    set([SCENES.music, SCENES.title]);
    layer.sync();
    expect(document.activeElement).toBe(button);
  });

  it("returns keyboard focus to a button nested in Lit shadow roots, not to the page element hosting it", async () => {
    const { outlet, layer, set } = rig();
    // A page whose toolbar (its own Lit element) draws the button that opens a modal.
    const page = document.createElement("test-overlay-page") as TestOverlayPage;
    outlet.replaceChildren(page);
    await page.updateComplete;
    const toolbar = page.shadowRoot!.querySelector("test-overlay-toolbar") as TestOverlayToolbar;
    await toolbar.updateComplete;
    const opener = toolbar.shadowRoot!.querySelector("button")!;
    // The keyboard press: Enter on the focused button asks for the overlay (the launch is captured before it is up).
    opener.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      layer.capture();
      set([SCENES.music, SCENES.title, SCENES.settings]);
    });
    opener.focus();
    expect(deepActiveElement()).toBe(opener);
    opener.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true }));
    layer.sync();
    expect(outlet.hasAttribute("inert")).toBe(true);
    // The modal takes focus while it is up.
    const dialog = document.createElement("button");
    document.body.append(dialog);
    dialog.focus();
    expect(deepActiveElement()).toBe(dialog);
    dialog.remove();
    set([SCENES.music, SCENES.title]);
    layer.sync();
    expect(deepActiveElement(), "the button itself has focus again").toBe(opener);
    expect(toolbar.shadowRoot!.activeElement).toBe(opener);
  });

  it("does not move focus when the control is gone", () => {
    const { button, layer, set } = rig();
    button.focus();
    layer.capture();
    set([SCENES.music, SCENES.title, SCENES.settings]);
    layer.sync();
    button.remove();
    set([SCENES.music, SCENES.title]);
    layer.sync();
    // Nothing to give focus back to: it is not moved onto something else.
    expect(document.activeElement).not.toBe(button);
    expect(document.activeElement === document.body || document.activeElement === null).toBe(true);
  });

  it("keeps the page inert under a route-bearing overlay until the last overlay closes, whichever closes first", () => {
    const { outlet, layer, set } = rig();
    set([SCENES.music, SCENES.settings, SCENES.playerStats]);
    layer.sync();
    expect(outlet.hasAttribute("inert")).toBe(true);
    // Settings closes first: Your stats is still up over the page.
    set([SCENES.music, SCENES.playerStats]);
    layer.sync();
    expect(outlet.hasAttribute("inert")).toBe(true);
    set([SCENES.music]);
    layer.sync();
    expect(outlet.hasAttribute("inert")).toBe(false);
    // And the other way round.
    set([SCENES.music, SCENES.playerStats, SCENES.aspectLesson]);
    layer.sync();
    set([SCENES.music, SCENES.aspectLesson]);
    layer.sync();
    expect(outlet.hasAttribute("inert")).toBe(true);
    set([SCENES.music]);
    layer.sync();
    expect(outlet.hasAttribute("inert")).toBe(false);
  });

  it("leaves the page live when disposed", () => {
    const { outlet, layer, set } = rig();
    set([SCENES.music, SCENES.title, SCENES.settings]);
    layer.sync();
    layer.dispose();
    expect(outlet.hasAttribute("inert")).toBe(false);
  });
});
