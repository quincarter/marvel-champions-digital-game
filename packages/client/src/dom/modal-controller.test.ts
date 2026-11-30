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

class LateDialog extends LitElement {
  static override properties: PropertyDeclarations = { ready: { type: Boolean } };
  declare ready: boolean;
  constructor() {
    super();
    this.ready = false;
  }
  override render() {
    return this.ready ? html`<button class="late">Choose</button>` : html``;
  }
}
if (!customElements.get("late-dialog-test")) customElements.define("late-dialog-test", LateDialog);

class NestedHost extends LitElement {
  static override properties: PropertyDeclarations = { open: { type: Boolean }, which: { type: Number } };
  declare open: boolean;
  declare which: number;
  readonly modal = new ModalController(this, {
    open: () => this.open,
    dialog: () => this.renderRoot.querySelector<HTMLElement>("late-dialog-test"),
    label: () => "Receipt",
    background: () => [this.renderRoot.querySelector<HTMLElement>(".page")],
    dismiss: () => (this.open = false),
  });
  constructor() {
    super();
    this.open = false;
    this.which = 1;
  }
  override render() {
    return html`<div class="page" inert-test><button class="opener">Open</button></div>
      ${this.open ? html`<late-dialog-test data-which=${this.which}></late-dialog-test>` : ""}`;
  }
}
if (!customElements.get("nested-modal-host-test")) customElements.define("nested-modal-host-test", NestedHost);

describe("ModalController with a child that renders later", () => {
  it("retries the focus entry when the dialog's own content appears after the host updated", async () => {
    const el = document.createElement("nested-modal-host-test") as NestedHost;
    document.body.append(el);
    await el.updateComplete;
    el.open = true;
    await el.updateComplete;
    const dialog = el.shadowRoot!.querySelector("late-dialog-test") as LateDialog;
    // Nothing to focus yet: focus entry is pending, not lost.
    expect(dialog.shadowRoot?.activeElement ?? null).toBeNull();
    dialog.ready = true;
    await dialog.updateComplete;
    el.modal.sync();
    expect(dialog.shadowRoot!.activeElement).toBe(dialog.shadowRoot!.querySelector(".late"));
  });

  it("a replacement dialog gets its own semantics and its own focus entry", async () => {
    const el = document.createElement("nested-modal-host-test") as NestedHost;
    document.body.append(el);
    await el.updateComplete;
    el.open = true;
    await el.updateComplete;
    const first = el.shadowRoot!.querySelector("late-dialog-test") as LateDialog;
    first.ready = true;
    await first.updateComplete;
    el.modal.sync();
    // The dialog is replaced by another element while the modal stays open.
    first.remove();
    const second = document.createElement("late-dialog-test") as LateDialog;
    second.ready = true;
    el.shadowRoot!.append(second);
    await second.updateComplete;
    el.modal.sync();
    expect(second.getAttribute("role")).toBe("dialog");
    expect(second.getAttribute("aria-label")).toBe("Receipt");
    expect(second.shadowRoot!.activeElement).toBe(second.shadowRoot!.querySelector(".late"));
  });

  it("a sync that is still pending after the host was removed does nothing: no inert is re-applied to a detached tree", async () => {
    const el = document.createElement("nested-modal-host-test") as NestedHost;
    document.body.append(el);
    await el.updateComplete;
    el.open = true;
    await el.updateComplete;
    const page = el.shadowRoot!.querySelector(".page")!;
    el.remove();
    expect(page.hasAttribute("inert")).toBe(false);
    el.modal.sync();
    expect(page.hasAttribute("inert")).toBe(false);
    const dialog = el.shadowRoot!.querySelector("late-dialog-test") as LateDialog;
    dialog.ready = true;
    await dialog.updateComplete;
    expect(page.hasAttribute("inert")).toBe(false);
  });

  it("restores only the inert it set: a part that was already inert stays inert after the modal closes", async () => {
    const el = document.createElement("nested-modal-host-test") as NestedHost;
    document.body.append(el);
    await el.updateComplete;
    const page = el.shadowRoot!.querySelector(".page")!;
    page.setAttribute("inert", "");
    el.open = true;
    await el.updateComplete;
    el.open = false;
    await el.updateComplete;
    expect(page.hasAttribute("inert")).toBe(true);
  });

  it("a host removed while open returns focus to its opener when the opener is still in the page", async () => {
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    const el = document.createElement("nested-modal-host-test") as NestedHost;
    document.body.append(el);
    await el.updateComplete;
    el.open = true;
    await el.updateComplete;
    el.remove();
    expect(document.activeElement).toBe(outside);
  });
});
