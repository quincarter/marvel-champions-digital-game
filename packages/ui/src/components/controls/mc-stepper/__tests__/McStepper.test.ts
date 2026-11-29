// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../mc-stepper";
import type { PressDetail } from "../../../../shared/press/press.types";

afterEach(() => document.body.replaceChildren());

async function stepper(set: (el: HTMLElementTagNameMap["mc-stepper"]) => void) {
  const el = document.createElement("mc-stepper");
  set(el);
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-stepper", () => {
  it("draws an arrow either side of the choice, each a focus stop that raises its own action", async () => {
    const el = await stepper((s) => {
      s.label = "Spider-Man · 4 games";
      s.prevStop = "hero:previous";
      s.nextStop = "hero:next";
      s.prevAction = { dir: -1 };
      s.nextAction = { dir: 1 };
    });
    const chips = [...el.shadowRoot!.querySelectorAll("mc-chip")];
    expect(chips.map((c) => c.getAttribute("data-stop"))).toEqual(["hero:previous", "", "hero:next"]);
    expect(chips[1]!.getAttribute("label")).toBe("Spider-Man · 4 games");
    const seen: PressDetail[] = [];
    el.addEventListener("mc-pressed", (e) => seen.push(e.detail));
    (chips[2] as HTMLElement & { press(): void }).press();
    (chips[0] as HTMLElement & { press(): void }).press();
    expect(seen.map((d) => d.action)).toEqual([{ dir: 1 }, { dir: -1 }]);
  });

  it("names the arrows only with the caller's translated words, in both variants", async () => {
    const chipEl = await stepper(() => {});
    expect(chipEl.shadowRoot!.querySelector("mc-chip")!.hasAttribute("aria-label")).toBe(false);
    chipEl.prevAria = "Anterior";
    chipEl.nextAria = "Siguiente";
    await chipEl.updateComplete;
    const arrows = chipEl.shadowRoot!.querySelectorAll(".arrow mc-chip");
    expect([...arrows].map((c) => c.getAttribute("aria-label"))).toEqual(["Anterior", "Siguiente"]);
    const buttonEl = await stepper((s) => {
      s.variant = "button";
      s.prevAria = "Anterior";
      s.nextAria = "Siguiente";
    });
    const buttons = buttonEl.shadowRoot!.querySelectorAll("mc-button");
    await Promise.all([...buttons].map((b) => b.updateComplete));
    expect(buttons[0]!.accessibleLabel).toBe("Anterior");
    expect(buttons[1]!.accessibleLabel).toBe("");
    expect(buttons[2]!.accessibleLabel).toBe("Siguiente");
    expect(buttons[0]!.shadowRoot!.querySelector("button")!.getAttribute("aria-label")).toBe("Anterior");
  });

  it("shows a plain choice as words, not a chip", async () => {
    const el = await stepper((s) => {
      s.plain = true;
      s.label = "3";
    });
    expect(el.shadowRoot!.querySelector(".value")!.textContent).toBe("3");
    expect(el.shadowRoot!.querySelector("mc-chip.name")).toBeNull();
  });

  it("stands alone with one choice: no arrows", async () => {
    const el = await stepper((s) => {
      s.label = "Only one";
      s.several = false;
    });
    expect(el.shadowRoot!.querySelectorAll("mc-chip")).toHaveLength(1);
  });

  it("names the middle chip as a stop when it has one", async () => {
    const el = await stepper((s) => {
      s.nameStop = "hero:01001a";
    });
    expect(el.shadowRoot!.querySelector(".name")!.getAttribute("data-stop")).toBe("hero:01001a");
  });

  it("offers a prev and a next slot for an owner's own arrows, with the chips as their fallback", async () => {
    const el = await stepper(() => {});
    const slots = [...el.shadowRoot!.querySelectorAll("slot")];
    expect(slots.map((s) => s.name)).toEqual(["prev", "next"]);
    expect(slots.map((s) => s.querySelectorAll("mc-chip").length)).toEqual([1, 1]);
  });

  describe("one part policy for both variants", () => {
    const press = (el: Element) => (el as HTMLElement & { press(): void }).press();

    it("gives the chip middle its own action (or its name) and its disabled state, like the button variant", async () => {
      const el = await stepper((s) => {
        s.nameStop = "n";
        s.nameAction = { pick: 1 };
      });
      const seen: PressDetail[] = [];
      el.addEventListener("mc-pressed", (e) => seen.push(e.detail));
      press(el.shadowRoot!.querySelector(".name")!);
      el.nameAction = null;
      await el.updateComplete;
      press(el.shadowRoot!.querySelector(".name")!);
      expect(seen.map((d) => d.action)).toEqual([{ pick: 1 }, "name"]);
      el.nameDisabled = true;
      await el.updateComplete;
      expect(el.shadowRoot!.querySelector(".name")!.hasAttribute("disabled")).toBe(true);
    });

    it("names the chip arrows when the owner set no action, and dims each on its own", async () => {
      const el = await stepper((s) => {
        s.nextDisabled = true;
      });
      const seen: PressDetail[] = [];
      el.addEventListener("mc-pressed", (e) => seen.push(e.detail));
      const [prev, , next] = [...el.shadowRoot!.querySelectorAll("mc-chip")];
      expect(prev!.hasAttribute("disabled")).toBe(false);
      expect(next!.hasAttribute("disabled")).toBe(true);
      press(prev!);
      expect(seen.map((d) => d.action)).toEqual(["prev"]);
    });
  });

  describe("button variant", () => {
    const valueStepper = () =>
      stepper((s) => {
        s.variant = "button";
        s.label = "All packs";
        s.prevStop = "pack:prev";
        s.nameStop = "pack:name";
        s.nextStop = "pack:next";
      });

    it("draws three buttons carrying the focus stop keys it was given", async () => {
      const el = await valueStepper();
      const stops = [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-stop]")].map((b) => b.dataset.stop);
      expect(stops).toEqual(["pack:prev", "pack:name", "pack:next"]);
    });

    it("raises mc-pressed naming the part, and keeps the button's own event inside", async () => {
      const el = await valueStepper();
      const seen: PressDetail[] = [];
      const leaked: Event[] = [];
      el.addEventListener("mc-pressed", (e) => seen.push(e.detail));
      document.body.addEventListener("mc-press", (e) => leaked.push(e));
      const buttons = el.shadowRoot!.querySelectorAll<HTMLElement>("mc-button");
      buttons[2]!.click();
      buttons[1]!.click();
      expect(seen.map((d) => d.action)).toEqual(["next", "name"]);
      expect(leaked).toHaveLength(0);
    });

    it("raises the owner's own action for a part when it set one", async () => {
      const el = await valueStepper();
      el.prevAction = { dir: -1 };
      const seen: PressDetail[] = [];
      el.addEventListener("mc-pressed", (e) => seen.push(e.detail));
      el.shadowRoot!.querySelectorAll<HTMLElement>("mc-button")[0]!.click();
      expect(seen[0]!.action).toEqual({ dir: -1 });
    });

    it("marks the middle chosen only when selected, and each disabled part, with the arrows' own words", async () => {
      const el = await valueStepper();
      expect(el.shadowRoot!.querySelectorAll("mc-button")[1]!.hasAttribute("selected")).toBe(false);
      el.selected = true;
      el.nextDisabled = true;
      el.prevLabel = "−";
      await el.updateComplete;
      const buttons = el.shadowRoot!.querySelectorAll("mc-button");
      expect(buttons[1]!.hasAttribute("selected")).toBe(true);
      expect(buttons[2]!.hasAttribute("disabled")).toBe(true);
      expect(buttons[0]!.label).toBe("−");
    });
  });
});
