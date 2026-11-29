import { afterEach, describe, expect, it, vi } from "vitest";
import "../mc-dialog";

afterEach(() => document.body.replaceChildren());

const tap = (target: Element): void => {
  const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0, pointerType: "touch" };
  target.dispatchEvent(new PointerEvent("pointerdown", at));
  target.dispatchEvent(new PointerEvent("pointerup", at));
};

async function dialog() {
  const el = document.createElement("mc-dialog");
  el.heading = "Search help";
  el.innerHTML = `<p>body</p><button slot="footer">Back</button>`;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-dialog", () => {
  it("draws its heading and puts the body and footer in their slots", async () => {
    const el = await dialog();
    expect(el.shadowRoot!.querySelector(".heading")!.textContent).toBe("Search help");
    expect(el.shadowRoot!.querySelector('slot[name="footer"]')).not.toBeNull();
    expect(el.scroller).not.toBeNull();
  });

  it("says dismiss for a tap on the scrim, and not for one inside the box", async () => {
    const el = await dialog();
    let dismissed = 0;
    el.addEventListener("mc-dialog-dismiss", () => dismissed++);
    tap(el.shadowRoot!.querySelector(".box")!);
    expect(dismissed).toBe(0);
    tap(el.shadowRoot!.querySelector(".scrim")!);
    expect(dismissed).toBe(1);
  });

  it("sets its widest from the width property", async () => {
    const el = await dialog();
    el.width = 720;
    await el.updateComplete;
    expect(el.style.getPropertyValue("--dialog-width")).toBe("720px");
  });

  it("draws no heading when it has none", async () => {
    const el = await dialog();
    el.heading = "";
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".heading")).toBeNull();
  });

  describe("grab handle", () => {
    const touch = (target: Element, type: string, y: number): void => {
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          composed: true,
          clientX: 5,
          clientY: y,
          pointerId: 2,
          pointerType: "touch",
        }),
      );
    };

    it("offers a handle unless a host cancels mc-dialog-grab", async () => {
      expect((await dialog()).shadowRoot!.querySelector(".grab")).not.toBeNull();
      document.body.replaceChildren();
      const host = document.createElement("div");
      host.addEventListener("mc-dialog-grab", (event) => event.preventDefault());
      const el = document.createElement("mc-dialog");
      host.append(el);
      document.body.append(host);
      await el.updateComplete;
      await el.updateComplete;
      expect(el.shadowRoot!.querySelector(".grab")).toBeNull();
    });

    it("says dismiss for a touch drag down from the handle, and not for a small one", async () => {
      const el = await dialog();
      let dismissed = 0;
      el.addEventListener("mc-dialog-dismiss", () => dismissed++);
      const grab = el.shadowRoot!.querySelector(".grab")!;
      touch(grab, "pointerdown", 10);
      touch(grab, "pointermove", 14);
      touch(grab, "pointerup", 14);
      expect(dismissed).toBe(0);
      touch(grab, "pointerdown", 10);
      touch(grab, "pointermove", 200);
      touch(grab, "pointerup", 200);
      expect(dismissed).toBe(1);
    });

    it("ignores a mouse press on the handle", async () => {
      const el = await dialog();
      let dismissed = 0;
      el.addEventListener("mc-dialog-dismiss", () => dismissed++);
      const grab = el.shadowRoot!.querySelector(".grab")!;
      const mouse = (type: string, y: number) =>
        grab.dispatchEvent(new PointerEvent(type, { bubbles: true, clientY: y, pointerId: 3, pointerType: "mouse" }));
      mouse("pointerdown", 10);
      mouse("pointermove", 300);
      mouse("pointerup", 300);
      expect(dismissed).toBe(0);
    });
  });

  it("tones: paper by default, ink on request, drawn by the host attribute", async () => {
    const el = await dialog();
    expect(el.tone).toBe("paper");
    el.tone = "ink";
    await el.updateComplete;
    expect(el.getAttribute("tone")).toBe("ink");
  });

  it("locked: a tap on the scrim says nothing", async () => {
    const el = await dialog();
    el.locked = true;
    await el.updateComplete;
    let dismissed = 0;
    el.addEventListener("mc-dialog-dismiss", () => dismissed++);
    tap(el.shadowRoot!.querySelector(".scrim")!);
    expect(dismissed).toBe(0);
  });

  it("alert and label: an alertdialog named by the sentence when there is no heading", async () => {
    const el = await dialog();
    el.heading = "";
    el.alert = true;
    el.label = "This ends the game";
    await el.updateComplete;
    const box = el.shadowRoot!.querySelector(".box")!;
    expect(box.getAttribute("role")).toBe("alertdialog");
    expect(box.getAttribute("aria-label")).toBe("This ends the game");
  });

  it("is a modal dialog named by its heading, and by its label when it has none", async () => {
    const el = await dialog();
    const box = el.shadowRoot!.querySelector(".box")!;
    expect(box.getAttribute("aria-modal")).toBe("true");
    const heading = el.shadowRoot!.querySelector(".heading")!;
    expect(box.getAttribute("aria-labelledby")).toBe(heading.id);
    expect(box.hasAttribute("aria-label")).toBe(false);
    el.heading = "";
    el.label = "Leave the table";
    await el.updateComplete;
    expect(box.hasAttribute("aria-labelledby")).toBe(false);
    expect(box.getAttribute("aria-label")).toBe("Leave the table");
  });

  it("moves focus into the box when it opens and gives it back to the opener when it closes", async () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    expect(document.activeElement).toBe(opener);
    const el = await dialog();
    expect(el.shadowRoot!.activeElement).toBe(el.shadowRoot!.querySelector(".box"));
    el.remove();
    expect(document.activeElement).toBe(opener);
  });

  it("leaves focus alone when a part inside took it first", async () => {
    const el = document.createElement("mc-dialog");
    el.heading = "Name";
    el.innerHTML = `<input id="name" />`;
    document.body.append(el);
    el.querySelector("input")!.focus();
    await el.updateComplete;
    expect(document.activeElement).toBe(el.querySelector("input"));
  });

  it("keeps Tab inside: from the last control it wraps to the first, and Shift+Tab from the first to the last", async () => {
    const el = document.createElement("mc-dialog");
    el.heading = "Pick";
    el.innerHTML = `<button id="a">A</button><button id="b" slot="footer">B</button>`;
    document.body.append(el);
    await el.updateComplete;
    const a = el.querySelector<HTMLElement>("#a")!;
    const b = el.querySelector<HTMLElement>("#b")!;
    const tab = (shiftKey: boolean) => {
      const event = new KeyboardEvent("keydown", {
        key: "Tab",
        shiftKey,
        bubbles: true,
        composed: true,
        cancelable: true,
      });
      // happy-dom does not route events through slots, so the key is raised on the box, as a browser bubbles it there.
      el.shadowRoot!.querySelector(".box")!.dispatchEvent(event);
      return event.defaultPrevented;
    };
    b.focus();
    expect(tab(false)).toBe(true);
    expect(document.activeElement).toBe(a);
    expect(tab(true)).toBe(true);
    expect(document.activeElement).toBe(b);
    // In the middle the browser's own Tab order is left alone.
    a.focus();
    expect(tab(false)).toBe(false);
  });

  describe("Tab ownership", () => {
    async function dialogWith(buttons: string) {
      const el = document.createElement("mc-dialog");
      el.heading = "Pick";
      el.innerHTML = buttons;
      document.body.append(el);
      await el.updateComplete;
      return el;
    }
    const tabOn = (el: HTMLElement, shiftKey = false) => {
      const event = new KeyboardEvent("keydown", {
        key: "Tab",
        shiftKey,
        bubbles: true,
        composed: true,
        cancelable: true,
      });
      el.shadowRoot!.querySelector(".box")!.dispatchEvent(event);
      return event;
    };

    it("asks its host first, and stands aside (no wrap, key left for the host's route) when the host cancels", async () => {
      const el = await dialogWith('<button id="a">A</button><button id="b">B</button>');
      const asked: boolean[] = [];
      el.addEventListener("mc-dialog-tab", (event) => {
        asked.push((event as CustomEvent<{ shift: boolean }>).detail.shift);
        event.preventDefault();
      });
      el.querySelector<HTMLElement>("#b")!.focus();
      const event = tabOn(el);
      expect(asked).toEqual([false]);
      expect(event.defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(el.querySelector("#b"));
    });

    it("holds Tab inside itself while the caret is in a text field, even if the host owns Tab (no route reads it then)", async () => {
      const el = await dialogWith('<input id="a" /><input id="b" />');
      el.addEventListener("mc-dialog-tab", (event) => event.preventDefault());
      el.querySelector<HTMLElement>("#b")!.focus();
      const event = tabOn(el);
      expect(event.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(el.querySelector("#a"));
    });

    it("takes the key itself when nobody owns it, and keeps it from any listener above (read once)", async () => {
      const el = await dialogWith('<button id="a">A</button><button id="b">B</button>');
      let above = 0;
      document.body.addEventListener("keydown", () => above++);
      el.querySelector<HTMLElement>("#b")!.focus();
      const event = tabOn(el);
      expect(event.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(el.querySelector("#a"));
      expect(above).toBe(0);
    });
  });

  describe("a swipe whose dismissal changes nothing", () => {
    afterEach(() => vi.useRealTimers());

    function swipe(el: HTMLElement) {
      const grab = el.shadowRoot!.querySelector(".grab")!;
      const at = (type: string, y: number) =>
        Object.assign(new PointerEvent(type, { pointerId: 1, pointerType: "touch", clientY: y, bubbles: true }), {});
      Object.defineProperty(el.shadowRoot!.querySelector(".box")!, "offsetHeight", { value: 200 });
      grab.dispatchEvent(at("pointerdown", 0));
      grab.dispatchEvent(at("pointermove", 120));
      grab.dispatchEvent(at("pointerup", 120));
    }

    it("puts the box and the scrim back once the exit would have run, when the dialog is still there", async () => {
      vi.useFakeTimers();
      const el = document.createElement("mc-dialog");
      el.heading = "Pick";
      document.body.append(el);
      await el.updateComplete;
      let dismissed = 0;
      // A host that takes no answer (covered by another modal, or leaving): nothing closes.
      el.addEventListener("mc-dialog-dismiss", () => dismissed++);
      swipe(el);
      const box = el.shadowRoot!.querySelector<HTMLElement>(".box")!;
      expect(dismissed).toBe(1);
      expect(box.style.transform).toContain("translateY(120px)");
      vi.advanceTimersByTime(600);
      expect(box.style.transform).toBe("");
      expect(el.style.getPropertyValue("--dialog-fade")).toBe("1");
    });

    it("does nothing to a dialog that has closed meanwhile", async () => {
      vi.useFakeTimers();
      const el = document.createElement("mc-dialog");
      el.heading = "Pick";
      document.body.append(el);
      await el.updateComplete;
      swipe(el);
      el.remove();
      expect(() => vi.advanceTimersByTime(600)).not.toThrow();
    });
  });

  describe("the same instance attached again", () => {
    it("starts from rest after a detach mid-swipe, takes focus again, and asks its host about the grab handle again", async () => {
      const outside = document.createElement("button");
      document.body.append(outside);
      outside.focus();
      const el = document.createElement("mc-dialog");
      el.heading = "Pick";
      document.body.append(el);
      await el.updateComplete;
      const box = el.shadowRoot!.querySelector<HTMLElement>(".box")!;
      box.style.transform = "translateY(90px)";
      el.style.setProperty("--dialog-fade", "0.4");
      const grabs: number[] = [];
      el.addEventListener("mc-dialog-grab", () => grabs.push(1));
      el.remove();
      expect(box.style.transform).toBe("");
      expect(el.style.getPropertyValue("--dialog-fade")).toBe("");
      outside.focus();
      document.body.append(el);
      await el.updateComplete;
      await Promise.resolve();
      expect(grabs).toHaveLength(1);
      expect(el.shadowRoot!.querySelector(".box")!.matches(":focus") || document.activeElement === el).toBe(true);
    });

    it("lets a host that now refuses the handle remove it, and one that now allows it bring it back", async () => {
      const el = document.createElement("mc-dialog");
      el.heading = "Pick";
      let refuse = true;
      el.addEventListener("mc-dialog-grab", (event) => refuse && event.preventDefault());
      document.body.append(el);
      await el.updateComplete;
      expect(el.grab).toBe(false);
      refuse = false;
      el.remove();
      document.body.append(el);
      await el.updateComplete;
      await Promise.resolve();
      await el.updateComplete;
      expect(el.grab).toBe(true);
    });
  });
});
