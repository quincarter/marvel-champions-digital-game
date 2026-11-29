import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { html, render } from "lit";
import "../../../components/controls/mc-chip/mc-chip.js";
import { watchCard } from "../../card-events.js";
import { HOLD_MS } from "../../tap.js";
import { tapped } from "../../tapped.js";

/** Who owns a hold and a context menu: the nearest activation element, decided by the event itself. */

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

const init = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0 };
const down = (el: Element) => el.dispatchEvent(new PointerEvent("pointerdown", init));
const up = (el: Element) => el.dispatchEvent(new PointerEvent("pointerup", init));
const menu = (el: Element) =>
  el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true }));

function mount(template: unknown): HTMLElement {
  const host = document.createElement("div");
  document.body.append(host);
  render(template as never, host);
  return host;
}

describe("an ancestor with a hold and a nested press-only control", () => {
  it("times no hold under the nested control, and the nested control still taps on release", async () => {
    const calls: string[] = [];
    const host = mount(
      html`<div
        id="outer"
        ${tapped(
          () => calls.push("outer-tap"),
          () => calls.push("outer-hold"),
        )}
      >
        <mc-chip id="chip" .action=${"chip"}></mc-chip>
      </div>`,
    );
    const chip = host.querySelector("mc-chip")!;
    await chip.updateComplete;
    chip.addEventListener("mc-pressed", (e) => calls.push(`chip:${String(e.detail.action)}`));
    down(chip);
    vi.advanceTimersByTime(HOLD_MS + 50);
    const lifted = vi.fn();
    document.body.addEventListener("pointerup", lifted);
    up(chip);
    expect(calls).toEqual(["chip:chip"]);
    // The release reached the nested control's own tap and past it: the ancestor consumed nothing.
    expect(lifted).toHaveBeenCalledTimes(1);
  });

  it("gives a hold to the nearest of two nested hold owners only", () => {
    const calls: string[] = [];
    const host = mount(
      html`<div
        id="outer"
        ${tapped(
          () => undefined,
          () => calls.push("outer"),
        )}
      >
        <div
          id="inner"
          ${tapped(
            () => undefined,
            () => calls.push("inner"),
          )}
        ></div>
      </div>`,
    );
    const inner = host.querySelector("#inner")!;
    down(inner);
    vi.advanceTimersByTime(HOLD_MS + 50);
    up(inner);
    menu(inner);
    expect(calls).toEqual(["inner", "inner"]);
    calls.length = 0;
    const outer = host.querySelector("#outer")!;
    down(outer);
    vi.advanceTimersByTime(HOLD_MS + 50);
    up(outer);
    expect(calls).toEqual(["outer"]);
  });

  it("claims a context-menu event by the event, whatever the last pointer did, once, by the nearest owner", () => {
    const calls: string[] = [];
    const host = mount(
      html`<div
        id="outer"
        ${tapped(
          () => undefined,
          () => calls.push("outer"),
        )}
      >
        <div
          id="inner"
          ${tapped(
            () => undefined,
            () => calls.push("inner"),
          )}
        ></div>
        <mc-chip id="plain" .action=${"x"}></mc-chip>
      </div>`,
    );
    const inner = host.querySelector("#inner")!;
    const outer = host.querySelector("#outer")!;
    // A pointer interaction on the inner one, then a keyboard context-menu on the outer one's own focus.
    down(inner);
    up(inner);
    menu(outer);
    expect(calls).toEqual(["outer"]);
    // A keyboard context-menu on the nested control with no pointer before it: only the nearest takes it.
    calls.length = 0;
    menu(inner);
    expect(calls).toEqual(["inner"]);
    // A nested press-only control owns its own context menu: the ancestor's Inspect is not raised for it.
    calls.length = 0;
    menu(host.querySelector("#plain")!);
    expect(calls).toEqual([]);
  });
});

describe("a hold whose control changes under the finger", () => {
  it("delivers nothing and does not consume the release when it went disabled before the timer", () => {
    let enabled = true;
    const calls: string[] = [];
    const host = mount(
      html`<div
        id="target"
        ${tapped(
          () => calls.push("tap"),
          () => calls.push("hold"),
          { enabled: () => enabled },
        )}
      ></div>`,
    );
    const target = host.querySelector("#target")!;
    down(target);
    enabled = false;
    vi.advanceTimersByTime(HOLD_MS + 50);
    const lifted = vi.fn();
    target.addEventListener("pointerup", lifted);
    up(target);
    expect(calls).toEqual([]);
    expect(lifted).toHaveBeenCalledTimes(1);
  });
});

describe("a watched card picture inside a control with a hold of its own", () => {
  function setup() {
    const inspected: string[] = [];
    document.body.addEventListener("mc-card-inspect", (e) => inspected.push((e as CustomEvent).detail.cardId));
    const host = mount(
      html`<mc-chip id="tile" .action=${"tile"} .holdAction=${"tile-look"}>
        <span id="art"></span>
      </mc-chip>`,
    );
    const tile = host.querySelector("mc-chip")!;
    const art = host.querySelector("#art") as HTMLElement;
    watchCard(art, () => ({ cardId: "01001" }));
    const events: string[] = [];
    tile.addEventListener("mc-pressed", (e) =>
      events.push(`${e.detail.hold ? "hold" : "tap"}:${String(e.detail.action)}`),
    );
    return { tile, art, inspected, events };
  }

  it("raises exactly one inspect for a hold on the picture, from the picture", () => {
    const { art, inspected, events } = setup();
    down(art);
    vi.advanceTimersByTime(HOLD_MS + 50);
    up(art);
    expect(inspected).toEqual(["01001"]);
    expect(events).toEqual([]);
  });

  it("raises exactly one inspect for a right-click on the picture", () => {
    const { art, inspected, events } = setup();
    menu(art);
    expect(inspected).toEqual(["01001"]);
    expect(events).toEqual([]);
  });

  it("still lets a tap on the picture press the control it sits in", () => {
    const { tile, art, inspected, events } = setup();
    expect(tile.isConnected).toBe(true);
    down(art);
    up(art);
    expect(events).toEqual(["tap:tile"]);
    expect(inspected).toEqual([]);
  });

  it("raises no inspect from the hover-only variant, so the control's own hold stands", () => {
    const inspected: string[] = [];
    document.body.addEventListener("mc-card-inspect", (e) => inspected.push((e as CustomEvent).detail.cardId));
    const host = mount(html`<mc-chip .action=${"tile"} .holdAction=${"tile-look"}><span id="art"></span></mc-chip>`);
    const tile = host.querySelector("mc-chip")!;
    const art = host.querySelector("#art") as HTMLElement;
    watchCard(art, () => ({ cardId: "01001" }), { inspect: false });
    const events: string[] = [];
    tile.addEventListener("mc-pressed", (e) =>
      events.push(`${e.detail.hold ? "hold" : "tap"}:${String(e.detail.action)}`),
    );
    down(art);
    vi.advanceTimersByTime(HOLD_MS + 50);
    up(art);
    expect(events).toEqual(["hold:tile-look"]);
    expect(inspected).toEqual([]);
  });
});
