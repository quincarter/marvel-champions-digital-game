// @vitest-environment happy-dom
import { html, LitElement } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { settleElements } from "./element-settle.js";

class SettleChild extends LitElement {
  static override properties = { text: { type: String } };
  declare text: string;
  override render() {
    return html`<span>${this.text}</span>`;
  }
}
class SettleParent extends LitElement {
  static override properties = { text: { type: String } };
  declare text: string;
  override render() {
    return html`<settle-child .text=${this.text}></settle-child>`;
  }
}
customElements.define("settle-child", SettleChild);
customElements.define("settle-parent", SettleParent);

afterEach(() => document.body.replaceChildren());

class Nest extends LitElement {
  static override properties = { depth: { type: Number } };
  declare depth: number;
  override render() {
    return this.depth > 0 ? html`<settle-nest .depth=${this.depth - 1}></settle-nest>` : html`<b id="leaf">leaf</b>`;
  }
}
class Late extends LitElement {
  static override properties = { ready: { state: true } };
  declare ready: boolean;
  override render() {
    return this.ready ? html`<span id="late">done</span>` : html``;
  }
  override firstUpdated() {
    // A re-entrant update: the second render only happens because the first one finished.
    this.ready = true;
  }
}
customElements.define("settle-nest", Nest);
customElements.define("settle-late", Late);

/** Grows one level deeper with every render: each pass finds a new element, so the tree never settles. */
class Restless extends LitElement {
  override render() {
    return html`<i></i>`;
  }
  override updated() {
    this.renderRoot.append(document.createElement("settle-restless"));
  }
}
customElements.define("settle-restless", Restless);

describe("settleElements", () => {
  it("resolves false when the tree is still updating after the pass budget", async () => {
    const restless = document.createElement("settle-restless");
    document.body.append(restless);
    await expect(settleElements(restless)).resolves.toBe(false);
  });

  it("resolves false, before any render, for a draw the scene has already replaced", async () => {
    const top = document.createElement("settle-nest") as Nest;
    top.depth = 2;
    document.body.append(top);
    await expect(settleElements(top, () => false)).resolves.toBe(false);
  });

  it("settles a page composed deeper than four levels", async () => {
    const top = document.createElement("settle-nest") as Nest;
    top.depth = 8;
    document.body.append(top);
    await settleElements(top);
    let node: Element = top;
    for (let i = 0; i < 8; i++) node = node.shadowRoot!.querySelector("settle-nest")!;
    expect(node.shadowRoot!.querySelector("#leaf")).not.toBeNull();
  });

  it("waits for an element that updates again after its first render", async () => {
    const late = document.createElement("settle-late");
    document.body.append(late);
    await settleElements(late);
    expect(late.shadowRoot!.querySelector("#late")).not.toBeNull();
  });

  it("resolves false once the scene's guard no longer holds, so a stale callback does nothing", async () => {
    const top = document.createElement("settle-nest") as Nest;
    top.depth = 3;
    document.body.append(top);
    let generation = 1;
    const settled = settleElements(top, () => generation === 1);
    generation = 2;
    await expect(settled).resolves.toBe(false);
    await expect(settleElements(top)).resolves.toBe(true);
  });

  it("waits for a parent's render and then its child's, so the text is there when it resolves", async () => {
    const parent = document.createElement("settle-parent") as SettleParent;
    parent.text = "one";
    document.body.append(parent);
    await settleElements(parent);
    const child = parent.shadowRoot!.querySelector("settle-child")!;
    expect(child.shadowRoot!.querySelector("span")!.textContent).toBe("one");
    parent.text = "two";
    await settleElements(parent);
    expect(child.shadowRoot!.querySelector("span")!.textContent).toBe("two");
  });

  it("resolves at once for a tree with nothing updating", async () => {
    document.body.append(document.createElement("div"));
    await expect(settleElements(document.body)).resolves.toBe(true);
  });
});

/** A child whose update never completes (a not-yet-connected child, an overridden update completion). */
class Hangs extends LitElement {
  override get updateComplete(): Promise<boolean> {
    return new Promise<boolean>(() => undefined);
  }
}
/** A child whose update rejects. */
class Throws extends LitElement {
  readonly #failed = Promise.reject<boolean>(new Error("render failed"));
  constructor() {
    super();
    // Read twice by the helper (to recognize the element, then to await it): one promise, as Lit gives, marked handled here.
    this.#failed.catch(() => undefined);
  }
  override get updateComplete(): Promise<boolean> {
    return this.#failed;
  }
}
customElements.define("settle-hangs", Hangs);
customElements.define("settle-throws", Throws);

describe("settleElements cancellation, timeout and errors", () => {
  const mount = (tag: string): HTMLElement => {
    const el = document.createElement("div");
    el.append(document.createElement(tag));
    document.body.append(el);
    return el;
  };

  it("lets go of an update that never resolves as soon as the scene's guard fails", async () => {
    let current = true;
    const settled = settleElements(mount("settle-hangs"), () => current, { timeoutMs: 60_000 });
    setTimeout(() => (current = false), 40);
    await expect(settled).resolves.toBe(false);
  });

  it("lets go of an update that never resolves when the signal aborts, without reporting an error", async () => {
    const controller = new AbortController();
    const onError = vi.fn();
    const settled = settleElements(mount("settle-hangs"), () => true, { signal: controller.signal, onError });
    setTimeout(() => controller.abort(), 10);
    await expect(settled).resolves.toBe(false);
    expect(onError).not.toHaveBeenCalled();
  });

  it("resolves false at once for a signal that is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(settleElements(mount("settle-child"), () => true, { signal: controller.signal })).resolves.toBe(false);
  });

  it("gives up on a child that never settles after the timeout, and says so", async () => {
    const onError = vi.fn();
    await expect(settleElements(mount("settle-hangs"), () => true, { timeoutMs: 30, onError })).resolves.toBe(false);
    expect(onError).toHaveBeenCalledOnce();
    expect(String(onError.mock.calls[0]![0])).toContain("did not settle");
  });

  it("does not reject for an update that rejects: it reports the error once and resolves false", async () => {
    const onError = vi.fn();
    await expect(settleElements(mount("settle-throws"), () => true, { onError })).resolves.toBe(false);
    expect(onError).toHaveBeenCalledOnce();
    expect(onError.mock.calls[0]![0]).toEqual(new Error("render failed"));
  });

  it("reports a child's real failure promptly while a sibling never resolves, not the generic timeout", async () => {
    const onError = vi.fn();
    const root = document.createElement("div");
    root.append(document.createElement("settle-hangs"), document.createElement("settle-throws"));
    document.body.append(root);
    const started = Date.now();
    await expect(settleElements(root, () => true, { timeoutMs: 5000, onError })).resolves.toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(onError).toHaveBeenCalledOnce();
    expect(onError.mock.calls[0]![0]).toEqual(new Error("render failed"));
  });

  it("reports every child that rejected, each once", async () => {
    const onError = vi.fn();
    const root = document.createElement("div");
    root.append(
      document.createElement("settle-throws"),
      document.createElement("settle-hangs"),
      document.createElement("settle-throws"),
    );
    document.body.append(root);
    await expect(settleElements(root, () => true, { timeoutMs: 5000, onError })).resolves.toBe(false);
    expect(onError).toHaveBeenCalledTimes(2);
    expect(onError.mock.calls.every(([error]) => String(error).includes("render failed"))).toBe(true);
  });

  it("leaves no timer or listener behind after it settles", async () => {
    const controller = new AbortController();
    const remove = vi.spyOn(controller.signal, "removeEventListener");
    await expect(settleElements(mount("settle-child"), () => true, { signal: controller.signal })).resolves.toBe(true);
    expect(remove).toHaveBeenCalledWith("abort", expect.any(Function));
  });
});

describe("settleElements over the rendered tree", () => {
  it("does not wait for a light-DOM child no slot draws, but does for one a slot assigns", async () => {
    const host = document.createElement("div");
    host.attachShadow({ mode: "open" }).innerHTML = `<slot name="shown"></slot>`;
    const never = document.createElement("div") as unknown as HTMLElement & { updateComplete: Promise<unknown> };
    never.updateComplete = new Promise(() => undefined);
    never.slot = "nowhere";
    host.append(never);
    document.body.append(host);
    await expect(settleElements(host, () => true, { timeoutMs: 200 })).resolves.toBe(true);
    // Assigned to a slot, the same child is drawn, so the settle waits on it (and times out here).
    never.slot = "shown";
    await expect(settleElements(host, () => true, { timeoutMs: 100, onError: () => undefined })).resolves.toBe(false);
  });

  it("does not wait for a fallback behind assigned text", async () => {
    const host = document.createElement("div");
    host.attachShadow({ mode: "open" }).innerHTML = `<slot><div id="fallback"></div></slot>`;
    const fallback = host.shadowRoot!.querySelector("#fallback") as unknown as { updateComplete: Promise<unknown> };
    fallback.updateComplete = new Promise(() => undefined);
    host.append("assigned text");
    document.body.append(host);
    await expect(settleElements(host, () => true, { timeoutMs: 200 })).resolves.toBe(true);
    // With nothing assigned the fallback is drawn, so the settle waits on it.
    host.replaceChildren();
    await expect(settleElements(host, () => true, { timeoutMs: 100, onError: () => undefined })).resolves.toBe(false);
  });
});
