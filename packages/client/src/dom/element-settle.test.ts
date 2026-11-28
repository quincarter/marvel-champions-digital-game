// @vitest-environment happy-dom
import { html, LitElement } from "lit";
import { afterEach, describe, expect, it } from "vitest";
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
