import { afterEach, describe, expect, it, vi } from "vitest";
import "./mc-button.js";
import { McButtonStyles } from "./mc-button.styles.js";

function pointer(type: string, x: number, y: number): PointerEvent {
  return new PointerEvent(type, { bubbles: true, composed: true, clientX: x, clientY: y, pointerId: 1, button: 0 });
}

async function button(): Promise<{ element: HTMLElementTagNameMap["mc-button"]; presses: () => number }> {
  const element = document.createElement("mc-button");
  element.label = "On";
  document.body.append(element);
  await element.updateComplete;
  let count = 0;
  element.addEventListener("mc-press", () => count++);
  return { element, presses: () => count };
}

describe("mc-button", () => {
  it("presses on a tap: down and up on it, close together", async () => {
    const { element, presses } = await button();
    element.dispatchEvent(pointer("pointerdown", 10, 10));
    element.dispatchEvent(pointer("pointerup", 13, 12));
    expect(presses()).toBe(1);
    element.remove();
  });

  it("says whether what it opens is showing, only when it opens something", async () => {
    const { element } = await button();
    const inner = () => element.shadowRoot!.querySelector("button")!;
    expect(inner().hasAttribute("aria-expanded")).toBe(false);
    element.expanded = false;
    await element.updateComplete;
    expect(inner().getAttribute("aria-expanded")).toBe("false");
    element.expanded = true;
    await element.updateComplete;
    expect(inner().getAttribute("aria-expanded")).toBe("true");
    element.remove();
  });

  it("does not press when the finger lifts over it at the end of a swipe", async () => {
    const { element, presses } = await button();
    // A swipe that began elsewhere: only the lift lands here.
    element.dispatchEvent(pointer("pointerup", 10, 10));
    // A swipe that began here but travelled.
    element.dispatchEvent(pointer("pointerdown", 10, 10));
    element.dispatchEvent(pointer("pointermove", 10, 60));
    element.dispatchEvent(pointer("pointerup", 10, 12));
    // A list scrolled under the finger between the press and the lift.
    element.dispatchEvent(pointer("pointerdown", 10, 10));
    window.dispatchEvent(new Event("scroll"));
    element.dispatchEvent(pointer("pointerup", 10, 10));
    expect(presses()).toBe(0);
    element.remove();
  });

  it("does not press when a list it sits in scrolled under the press, even inside a shadow root", async () => {
    const host = document.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    const scroller = document.createElement("div");
    Object.assign(scroller.style, { height: "40px", overflow: "auto" });
    const element = document.createElement("mc-button");
    scroller.append(element);
    root.append(scroller);
    document.body.append(host);
    await element.updateComplete;
    let count = 0;
    element.addEventListener("mc-press", () => count++);
    element.dispatchEvent(pointer("pointerdown", 10, 10));
    // The scroll event of an element inside a shadow root is not composed: only its offset tells.
    scroller.scrollTop = 30;
    element.dispatchEvent(pointer("pointerup", 10, 10));
    expect(count).toBe(0);
    scroller.scrollTop = 0;
    element.dispatchEvent(pointer("pointerdown", 10, 10));
    element.dispatchEvent(pointer("pointerup", 10, 10));
    expect(count).toBe(1);
    host.remove();
  });

  it("does not press when it was disabled while held", async () => {
    const { element, presses } = await button();
    element.dispatchEvent(pointer("pointerdown", 10, 10));
    element.disabled = true;
    element.dispatchEvent(pointer("pointerup", 10, 10));
    expect(presses()).toBe(0);
    element.remove();
  });

  it("does nothing while disabled, and reflects its state for the stylesheet", async () => {
    const { element, presses } = await button();
    element.disabled = true;
    element.selected = true;
    await element.updateComplete;
    element.dispatchEvent(pointer("pointerdown", 10, 10));
    element.dispatchEvent(pointer("pointerup", 10, 10));
    expect(presses()).toBe(0);
    expect(element.hasAttribute("disabled")).toBe(true);
    expect(element.hasAttribute("selected")).toBe(true);
    expect(element.shadowRoot!.querySelector(".label")!.textContent).toBe("On");
    element.remove();
  });

  it("stays dimmed but still presses when pressable, so a screen can say why it does nothing", async () => {
    const { element, presses } = await button();
    element.disabled = true;
    element.pressable = true;
    await element.updateComplete;
    element.dispatchEvent(pointer("pointerdown", 10, 10));
    element.dispatchEvent(pointer("pointerup", 10, 10));
    expect(presses()).toBe(1);
    expect(element.hasAttribute("disabled")).toBe(true);
    element.remove();
  });

  it("is a tab cell as kind rail: selected reflects for the ink fill, and it presses like any button", async () => {
    const { element, presses } = await button();
    element.kind = "rail";
    element.selected = true;
    await element.updateComplete;
    expect(element.getAttribute("kind")).toBe("rail");
    expect(element.hasAttribute("selected")).toBe(true);
    element.dispatchEvent(pointer("pointerdown", 10, 10));
    element.dispatchEvent(pointer("pointerup", 10, 10));
    expect(presses()).toBe(1);
    element.remove();
  });
});

describe("mc-button wrap fit", () => {
  // happy-dom lays nothing out, so the measures are stubbed: a label of three lines (36px) in a button 20px tall.
  async function wrapped(grow: boolean): Promise<HTMLElement> {
    const element = document.createElement("mc-button");
    element.label = "A long label that needs three lines";
    element.wrap = true;
    element.grow = grow;
    Object.defineProperty(element, "clientWidth", { value: 300, configurable: true });
    Object.defineProperty(element, "clientHeight", { value: 20, configurable: true });
    document.body.append(element);
    await element.updateComplete;
    const label = element.shadowRoot!.querySelector<HTMLElement>(".label")!;
    Object.defineProperty(label, "scrollHeight", { value: 36, configurable: true });
    // The label is 12px in the stylesheet; fit again now that the measures are in.
    vi.spyOn(window, "getComputedStyle").mockReturnValue({
      fontSize: "12px",
      getPropertyValue: () => "",
    } as unknown as CSSStyleDeclaration);
    element.updated();
    return label;
  }

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it("shrinks a wrapping label a step at a time until its height fits the button", async () => {
    const label = await wrapped(false);
    expect(label.style.fontSize).toBe("8px");
  });

  it("leaves the size alone when the button grows with its label", async () => {
    const label = await wrapped(true);
    expect(label.style.fontSize).toBe("");
  });
});

describe("mc-button tap height", () => {
  // happy-dom lays nothing out, so the floor is checked where it is declared: on the host and on the inner button, as a
  // 44px default that a compact control lowers with --mc-button-min-height. (A flex or grid parent that stretches a
  // button to zero, or a percentage height of an auto parent, cannot take it below its own min-block-size.)
  const css = McButtonStyles.cssText;

  it("keeps a 44px floor on the host, and the button inside takes the host's, for every kind but quiet, rail and a hugging chip", () => {
    expect(css).toMatch(/--mc-min-h:\s*var\(--mc-button-min-height,\s*44px\)/);
    const rule = String.raw`:host\(:not\(\[hug\]\):not\(\[kind="quiet"\]\):not\(\[kind="rail"\]\)\)`;
    expect(css).toMatch(new RegExp(`${rule}${String.raw`\s*\{\s*min-block-size:\s*var\(--mc-min-h\)`}`));
    expect(css).toMatch(/button\s*\{\s*all: unset;\s*box-sizing: border-box;[^}]*min-block-size:\s*inherit/);
  });

  it("a primary call to action owns its label size, whatever a screen sets as --mc-button-size", () => {
    expect(css).toMatch(
      /:host\(\[kind="primary"\]\[display\]\) \.label\s*\{\s*font-size:\s*var\(--mc-primary-label-size,\s*22px\)/,
    );
  });

  it("a compact control opts out with --mc-button-min-height: 0", async () => {
    const { element } = await button();
    element.style.setProperty("--mc-button-min-height", "0px");
    expect(element.style.getPropertyValue("--mc-button-min-height")).toBe("0px");
    element.remove();
  });

  it("focus() puts the browser focus on its inner button, so a focus route's real focus follows the stop", async () => {
    const { element } = await button();
    element.focus();
    expect(element.shadowRoot!.activeElement).toBe(element.shadowRoot!.querySelector("button"));
    element.remove();
  });

  it("is a row button with a subtitle and a chevron, and still presses like any button", async () => {
    const { element, presses } = await button();
    element.row = true;
    element.label = "Read issue #3";
    element.subtitle = "Taskmaster";
    element.chevron = true;
    await element.updateComplete;
    const root = element.shadowRoot!;
    expect(root.querySelector(".label")?.textContent).toBe("Read issue #3");
    expect(root.querySelector(".sub")?.textContent).toBe("Taskmaster");
    expect(root.querySelector(".chevron")?.textContent).toBe("▸");
    element.dispatchEvent(pointer("pointerdown", 10, 10));
    element.dispatchEvent(pointer("pointerup", 10, 10));
    expect(presses()).toBe(1);
    element.remove();
  });

  it("draws no subtitle or chevron outside a row", async () => {
    const { element } = await button();
    element.subtitle = "ignored";
    element.chevron = true;
    await element.updateComplete;
    expect(element.shadowRoot!.querySelector(".sub")).toBeNull();
    expect(element.shadowRoot!.querySelector(".chevron")).toBeNull();
    element.remove();
  });

  it("fits a row's label to its own text box, whatever the glyph slot and the chevron take", async () => {
    // The label is 10px wide per px of font; the host would allow it at 20px, the text box (less the glyph and chevron) at 12px.
    const style = vi.spyOn(window, "getComputedStyle").mockImplementation(
      (element) =>
        ({
          fontSize: (element as HTMLElement).style.fontSize || "20px",
          getPropertyValue: () => "8",
        }) as unknown as CSSStyleDeclaration,
    );
    const { element } = await button();
    element.row = true;
    element.chevron = true;
    element.label = "Continuar la partida";
    element.style.setProperty("--mc-label-inset", "40px");
    await element.updateComplete;
    const root = element.shadowRoot!;
    const label = root.querySelector<HTMLElement>(".label")!;
    const text = root.querySelector<HTMLElement>(".text")!;
    Object.defineProperty(element, "clientWidth", { value: 300, configurable: true });
    Object.defineProperty(text, "clientWidth", { value: 120, configurable: true });
    Object.defineProperty(label, "scrollWidth", {
      get: () => parseFloat(label.style.fontSize || "20") * 10,
      configurable: true,
    });
    element.label = "Continuar la partida guardada";
    await element.updateComplete;
    expect(label.style.fontSize).toBe("12px");
    style.mockRestore();
    element.remove();
  });

  describe("fits a label to the room its padding leaves", () => {
    // The label is 10px wide per px of font, 20px in the stylesheet; the padding is what the button's style says.
    async function fitted(clientWidth: number, padding: number): Promise<HTMLElement> {
      vi.spyOn(window, "getComputedStyle").mockImplementation(
        (element) =>
          ({
            fontSize: (element as HTMLElement).style.fontSize || "20px",
            paddingLeft: `${padding}px`,
            paddingRight: `${padding}px`,
            getPropertyValue: () => "8",
          }) as unknown as CSSStyleDeclaration,
      );
      const { element } = await button();
      element.label = "Open the Briefing";
      await element.updateComplete;
      const label = element.shadowRoot!.querySelector<HTMLElement>(".label")!;
      Object.defineProperty(element, "clientWidth", { value: clientWidth, configurable: true });
      Object.defineProperty(label, "scrollWidth", {
        get: () => parseFloat(label.style.fontSize || "20") * 10,
        configurable: true,
      });
      element.label = "Open the briefing";
      await element.updateComplete;
      return label;
    }

    afterEach(() => {
      vi.restoreAllMocks();
      document.body.replaceChildren();
    });

    it("keeps 16px to spare with the default padding, as the Phaser button does", async () => {
      expect((await fitted(216, 6)).style.fontSize).toBe("");
      expect((await fitted(215, 6)).style.fontSize).toBe("19.5px");
    });

    it("keeps a wider --mc-button-pad-inline clear, and no more (#1544)", async () => {
      // 16px a side: a button exactly as wide as its label and padding shows it at full size; a pixel less shrinks it.
      expect((await fitted(232, 16)).style.fontSize).toBe("");
      expect((await fitted(231, 16)).style.fontSize).toBe("19.5px");
      expect((await fitted(220, 16)).style.fontSize).toBe("18.5px");
    });
  });

  it("is a toggle in the game, and a plain button on an ordinary page unless it is selected", async () => {
    const { element } = await button();
    const pressed = async () => {
      await element.updateComplete;
      return element.shadowRoot!.querySelector("button")!.getAttribute("aria-pressed");
    };
    element.selected = false;
    expect(await pressed()).toBe("false");
    element.tabbable = true;
    expect(await pressed()).toBeNull();
    element.selected = true;
    expect(await pressed()).toBe("true");
    element.remove();
  });
});
