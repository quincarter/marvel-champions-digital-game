// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { FOCUS_SERVICE_EVENT, FocusServiceRequest } from "./focus/focus-stops.js";
import { installPageServices } from "./install-services.js";

vi.mock("../scenes/board/input.js", () => ({ currentKeyboardHand: () => "right" }));
vi.mock("../session.js", () => ({ appSession: () => ({ settings: { cardHoverScale: "2x" } }) }));
vi.mock("../content/pool.js", () => ({ CARDS_BY_ID: new Map() }));

function shell(): { app: HTMLElement; outlet: HTMLElement; phaser: HTMLElement } {
  const app = document.createElement("div");
  const phaser = document.createElement("div");
  const outlet = document.createElement("div");
  outlet.id = "mc-outlet";
  app.append(phaser, outlet);
  document.body.append(app);
  return { app, outlet, phaser };
}

afterEach(() => document.body.replaceChildren());

describe("installPageServices", () => {
  it("answers a page's focus request from the outlet, and not one from a Phaser-hosted panel", () => {
    const { app, outlet, phaser } = shell();
    const services = installPageServices(app);
    const fromPage = new FocusServiceRequest();
    outlet.dispatchEvent(fromPage);
    expect(fromPage.service).toBe(services.focus);
    const fromOverlay = new FocusServiceRequest();
    phaser.dispatchEvent(fromOverlay);
    expect(fromOverlay.service).toBeNull();
    services.dispose();
  });

  it("opens no card popover for a card picture in a Phaser-hosted panel", () => {
    vi.useFakeTimers();
    const { app, phaser } = shell();
    const services = installPageServices(app);
    phaser.dispatchEvent(
      new CustomEvent("mc-card-hover", {
        bubbles: true,
        detail: { cardId: "x", rect: { left: 1, top: 1, width: 80, height: 100, x: 1, y: 1 } },
      }),
    );
    vi.advanceTimersByTime(1000);
    expect(services.hover.shownFor).toBeNull();
    services.dispose();
    vi.useRealTimers();
  });

  it("takes no key when no page has registered a stop, so Phaser-hosted screens keep their keyboard", () => {
    const { app } = shell();
    const services = installPageServices(app);
    const event = new KeyboardEvent("keydown", { code: "Tab", key: "Tab", cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    const escape = new KeyboardEvent("keydown", { code: "Escape", key: "Escape", cancelable: true });
    window.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(false);
    services.dispose();
  });

  it("removes everything on dispose", () => {
    const { app, outlet } = shell();
    installPageServices(app).dispose();
    expect(document.querySelector(".mc-focus-ring, .mc-hover-popover")).toBeNull();
    const request = new FocusServiceRequest();
    outlet.dispatchEvent(request);
    expect(request.service).toBeNull();
    expect(FOCUS_SERVICE_EVENT).toBe("mc-focus-service");
  });
});
