// @vitest-environment happy-dom
import { html, LitElement, type PropertyDeclarations } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ModalController } from "./modal-controller.js";

afterEach(() => document.body.replaceChildren());

class ModalHost extends LitElement {
  static override properties: PropertyDeclarations = { open: { type: Boolean } };
  declare open: boolean;
  dismissed = vi.fn();
  readonly modal = new ModalController(this, {
    open: () => this.open,
    dialog: () => this.renderRoot.querySelector<HTMLElement>(".dialog"),
    label: () => "Choose",
    background: () => [this.renderRoot.querySelector<HTMLElement>(".page")],
    dismiss: () => {
      this.dismissed();
      this.open = false;
    },
  });
  constructor() {
    super();
    this.open = false;
  }
  override render() {
    return html`<div class="page"><button class="opener">Edit</button></div>
      ${this.open ? html`<div class="dialog"><button class="first">One</button><button>Two</button></div>` : ""}`;
  }
}
if (!customElements.get("modal-host-test")) customElements.define("modal-host-test", ModalHost);

async function mount() {
  const el = document.createElement("modal-host-test") as ModalHost;
  document.body.append(el);
  await el.updateComplete;
  return el;
}
const root = (el: ModalHost) => el.shadowRoot!;

describe("ModalController", () => {
  it("while open: a named modal dialog, an inert background and focus inside", async () => {
    const el = await mount();
    root(el).querySelector<HTMLElement>(".opener")!.focus();
    el.open = true;
    await el.updateComplete;
    const dialog = root(el).querySelector(".dialog")!;
    expect(dialog.getAttribute("role")).toBe("dialog");
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.getAttribute("aria-label")).toBe("Choose");
    expect(root(el).querySelector(".page")!.hasAttribute("inert")).toBe(true);
    expect(root(el).activeElement).toBe(root(el).querySelector(".first"));
    expect(el.modal.isOpen).toBe(true);
  });

  it("on close: the background is live again and focus returns to where it was", async () => {
    const el = await mount();
    const opener = root(el).querySelector<HTMLElement>(".opener")!;
    opener.focus();
    el.open = true;
    await el.updateComplete;
    el.open = false;
    await el.updateComplete;
    expect(root(el).querySelector(".page")!.hasAttribute("inert")).toBe(false);
    expect(root(el).activeElement).toBe(opener);
    expect(el.modal.isOpen).toBe(false);
  });

  it("Escape dismisses it through the owner, and does nothing while it is closed", async () => {
    const el = await mount();
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(el.dismissed).not.toHaveBeenCalled();
    el.open = true;
    await el.updateComplete;
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(el.dismissed).toHaveBeenCalledOnce();
    await el.updateComplete;
    expect(root(el).querySelector(".page")!.hasAttribute("inert")).toBe(false);
  });

  it("a host removed while open leaves nothing inert", async () => {
    const el = await mount();
    el.open = true;
    await el.updateComplete;
    const page = root(el).querySelector(".page")!;
    el.remove();
    expect(page.hasAttribute("inert")).toBe(false);
  });

  it("dismiss() from the owner's own B path takes the same route", async () => {
    const el = await mount();
    el.open = true;
    await el.updateComplete;
    el.modal.dismiss();
    expect(el.dismissed).toHaveBeenCalledOnce();
  });
});
