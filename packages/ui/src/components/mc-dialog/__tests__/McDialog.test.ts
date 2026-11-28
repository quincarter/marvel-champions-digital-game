import { afterEach, describe, expect, it } from "vitest";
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
});
