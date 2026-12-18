// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import type { McDialog } from "@mc/ui";
import "../mc-showcase-preview.js";
import { SHOWCASE_SIDE_QUERY, type McShowcasePreview } from "../McShowcasePreview.js";
import type { ShowcasePreviewModel } from "../mc-showcase-preview.types.js";

const model: ShowcasePreviewModel = {
  heading: "Deck picture",
  src: "blob:picture",
  alt: "The picture of the deck Justice",
  marks: 3,
  busy: false,
  busyLabel: "Making picture…",
  failed: false,
  failedLabel: "Couldn't make the picture.",
  retryLabel: "Try again",
  holding: false,
  usage: { title: "Show usage", detail: "Marks the deck's 5 most used cards.", state: "OFF", on: false },
  buttons: [
    { id: "save", label: "Save" },
    { id: "copy", label: "Copy" },
  ],
  closeLabel: "Close",
  status: "",
  tone: "",
};

async function mount(preview: ShowcasePreviewModel | null): Promise<McShowcasePreview> {
  const el = document.createElement("mc-showcase-preview");
  el.preview = preview;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const stop = (el: McShowcasePreview, key: string): HTMLElement | null =>
  el.shadowRoot!.querySelector<HTMLElement>(`[data-stop="${key}"]`);

const heard = (el: McShowcasePreview): ReturnType<typeof vi.fn> => {
  const fn = vi.fn();
  el.addEventListener("mc-deck-check", (event) => fn(event.detail));
  return fn;
};

describe("mc-showcase-preview", () => {
  it("shows the picture whole, with the switch, the hand-out buttons and Close as focus stops", async () => {
    const el = await mount(model);
    const img = el.shadowRoot!.querySelector<HTMLImageElement>("img.picture")!;
    expect(img.getAttribute("src")).toBe("blob:picture");
    expect(img.alt).toBe("The picture of the deck Justice");
    expect(img.dataset["marks"]).toBe("3");
    for (const key of ["showcase-usage", "showcase-save", "showcase-copy", "showcase-close"]) {
      expect(stop(el, key)).not.toBeNull();
    }
    expect(stop(el, "showcase-share")).toBeNull();
    expect(stop(el, "showcase-retry")).toBeNull();
    expect(el.shadowRoot!.querySelector<McDialog>("mc-dialog")!.heading).toBe("Deck picture");
    el.preview = null;
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("mc-dialog")).toBeNull();
    el.remove();
  });

  it("says each press as a showcase-preview action", async () => {
    const el = await mount({ ...model, buttons: [{ id: "share", label: "Share picture" }] });
    const fn = heard(el);
    const press = (key: string): void => {
      stop(el, key)!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    };
    press("showcase-share");
    press("showcase-close");
    stop(el, "showcase-usage")!.dispatchEvent(
      new CustomEvent("mc-pressed", { bubbles: true, composed: true, detail: { action: "usage", hold: false } }),
    );
    expect(fn.mock.calls.map(([detail]) => detail)).toEqual([
      { type: "showcase-preview", action: "share" },
      { type: "showcase-preview", action: "close" },
      { type: "showcase-preview", action: "usage" },
    ]);
    el.remove();
  });

  it("while the picture is made, says so and holds the hand-out buttons and the switch", async () => {
    const el = await mount({ ...model, src: "", busy: true });
    expect(el.shadowRoot!.querySelector("img.picture")).toBeNull();
    expect(el.shadowRoot!.querySelector(".making")!.textContent).toBe("Making picture…");
    expect((stop(el, "showcase-save") as HTMLElement & { disabled: boolean }).disabled).toBe(true);
    expect((stop(el, "showcase-usage") as HTMLElement & { unavailable: boolean }).unavailable).toBe(true);
    expect((stop(el, "showcase-close") as HTMLElement & { disabled: boolean }).disabled).toBe(false);
    el.remove();
  });

  it("a picture that could not be made says so and offers Try again, held while a Copy is in flight", async () => {
    const el = await mount({ ...model, src: "", failed: true, status: "Couldn't make the picture.", tone: "error" });
    expect(el.shadowRoot!.querySelector("img.picture")).toBeNull();
    // Never "Making picture…" once nothing is being made.
    expect(el.shadowRoot!.querySelector(".failed .making")!.textContent).toBe("Couldn't make the picture.");
    expect(el.shadowRoot!.textContent).not.toContain("Making picture…");
    const retry = stop(el, "showcase-retry") as HTMLElement & { disabled: boolean; label: string };
    expect(retry.label).toBe("Try again");
    expect(retry.disabled).toBe(false);
    expect((stop(el, "showcase-copy") as HTMLElement & { disabled: boolean }).disabled).toBe(true);
    const fn = heard(el);
    retry.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(fn.mock.calls.map(([detail]) => detail)).toEqual([{ type: "showcase-preview", action: "retry" }]);
    el.preview = { ...el.preview!, holding: true };
    await el.updateComplete;
    expect(retry.disabled).toBe(true);
    expect((stop(el, "showcase-usage") as HTMLElement & { unavailable: boolean }).unavailable).toBe(true);
    el.remove();
  });

  describe("on a short, wide screen (a phone held sideways)", () => {
    afterEach(() => vi.unstubAllGlobals());
    const shaped = (side: boolean): void => {
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: side && query === SHOWCASE_SIDE_QUERY,
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
    };

    it("lays the picture out beside the title and controls, with nothing in the footer", async () => {
      shaped(true);
      const el = await mount(model);
      expect(el.getAttribute("layout")).toBe("side");
      const row = el.shadowRoot!.querySelector(".side-by-side")!;
      expect(row.querySelector(".frame img.picture")).not.toBeNull();
      const side = row.querySelector(".side")!;
      expect(side.querySelector(".title")!.textContent).toBe("Deck picture");
      for (const key of ["showcase-usage", "showcase-save", "showcase-copy", "showcase-close"]) {
        expect(side.querySelector(`[data-stop="${key}"]`)).not.toBeNull();
      }
      expect(el.shadowRoot!.querySelector('[slot="footer"]')).toBeNull();
      // The dialog's own heading would take height from the picture: the title moves beside it, the name stays.
      const dialog = el.shadowRoot!.querySelector<McDialog>("mc-dialog")!;
      expect(dialog.heading).toBe("");
      expect(dialog.label).toBe("Deck picture");
      el.remove();
    });

    it("keeps focus on the same control when the phone turns and the layout changes", async () => {
      let side = false;
      const listeners: (() => void)[] = [];
      vi.stubGlobal("matchMedia", (query: string) => ({
        get matches() {
          return side && query === SHOWCASE_SIDE_QUERY;
        },
        addEventListener: (_type: string, listener: () => void) => listeners.push(listener),
        removeEventListener: () => {},
      }));
      const el = await mount(model);
      const focusedKey = (): string | null =>
        el.shadowRoot!.activeElement?.closest("[data-key]")?.getAttribute("data-key") ?? null;
      const before = stop(el, "showcase-copy")!;
      before.focus();
      expect(focusedKey()).toBe("showcase-copy");
      side = true;
      for (const listener of listeners) listener();
      await el.updateComplete;
      await (stop(el, "showcase-copy") as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
      expect(el.getAttribute("layout")).toBe("side");
      const after = stop(el, "showcase-copy")!;
      expect(after).not.toBe(before);
      expect(el.shadowRoot!.activeElement).toBe(after);
      // And back again.
      side = false;
      for (const listener of listeners) listener();
      await el.updateComplete;
      await (stop(el, "showcase-copy") as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
      expect(el.getAttribute("layout")).toBe("stack");
      expect(focusedKey()).toBe("showcase-copy");
      el.remove();
    });

    it("stacks the controls under the picture everywhere else", async () => {
      shaped(false);
      const el = await mount(model);
      expect(el.getAttribute("layout")).toBe("stack");
      expect(el.shadowRoot!.querySelector(".side-by-side")).toBeNull();
      expect(el.shadowRoot!.querySelector('[slot="footer"] [data-stop="showcase-close"]')).not.toBeNull();
      expect(el.shadowRoot!.querySelector<McDialog>("mc-dialog")!.heading).toBe("Deck picture");
      el.remove();
    });
  });

  it("a tap on the scrim closes it, Tab is left to the screen's route, and the status line speaks", async () => {
    const el = await mount({ ...model, status: "Picture saved.", tone: "success" });
    const fn = heard(el);
    const dialog = el.shadowRoot!.querySelector<McDialog>("mc-dialog")!;
    await dialog.updateComplete;
    const scrim = dialog.shadowRoot!.querySelector<HTMLElement>(".scrim")!;
    const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0, pointerType: "touch" };
    scrim.dispatchEvent(new PointerEvent("pointerdown", at));
    scrim.dispatchEvent(new PointerEvent("pointerup", at));
    expect(fn.mock.calls.map(([detail]) => detail)).toEqual([{ type: "showcase-preview", action: "close" }]);
    const tab = new CustomEvent("mc-dialog-tab", { bubbles: true, composed: true, cancelable: true });
    dialog.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(true);
    const status = el.shadowRoot!.querySelector<HTMLElement>('[role="status"]')!;
    expect(status.textContent!.trim()).toBe("Picture saved.");
    expect(status.dataset.tone).toBe("success");
    el.remove();
  });
});
