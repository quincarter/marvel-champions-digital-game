// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, volume } from "../../test-support.js";
import "../../mc-saga-row/mc-saga-row.js";
import "../../mc-saga-tile/mc-saga-tile.js";

afterEach(() => document.body.replaceChildren());

type Press = HTMLElement & { model: typeof volume | null; press(): void; updateComplete: Promise<unknown> };

for (const tag of ["mc-saga-tile", "mc-saga-row"]) {
  describe(`${tag}: the volume press contract`, () => {
    it("takes its stop, its action and its accessible name from the model", async () => {
      const el = await mount<Press>(tag, { model: volume });
      expect(el.getAttribute("data-stop")).toBe("vol-3");
      expect(el.getAttribute("aria-label")).toBe(volume.label);
      const seen: unknown[] = [];
      el.addEventListener("mc-pressed", (event) =>
        seen.push((event as CustomEvent<{ action: unknown }>).detail.action),
      );
      el.press();
      expect(seen).toEqual([{ type: "volume", number: 3 }]);
    });

    it("exposes the featured volume as pressed, and marks a sealed one", async () => {
      const el = await mount<Press>(tag, { model: { ...volume, selected: true, sealed: true } });
      expect(el.getAttribute("aria-pressed")).toBe("true");
      expect(el.hasAttribute("selected")).toBe(true);
      expect(el.hasAttribute("sealed")).toBe(true);
      el.model = { ...volume, selected: false };
      await el.updateComplete;
      expect(el.getAttribute("aria-pressed")).toBe("false");
      expect(el.hasAttribute("selected")).toBe(false);
    });

    it("clears every old state when the model goes", async () => {
      const el = await mount<Press>(tag, { model: { ...volume, selected: true, sealed: true } });
      el.model = null;
      await el.updateComplete;
      expect(el.getAttribute("data-stop")).toBe("");
      expect(el.hasAttribute("aria-label")).toBe(false);
      expect(el.hasAttribute("selected")).toBe(false);
      expect(el.hasAttribute("sealed")).toBe(false);
      const seen: unknown[] = [];
      el.addEventListener("mc-pressed", () => seen.push(1));
      el.press();
      expect(seen).toEqual([]);
    });
  });
}
