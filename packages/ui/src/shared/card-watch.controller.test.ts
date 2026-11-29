// @vitest-environment happy-dom
import { html, LitElement } from "lit";
import { afterEach, describe, expect, it } from "vitest";
import { CardWatchController, HostCardWatch } from "./card-watch.controller.js";

class WatchHost extends LitElement {
  static override properties = { card: { type: String } };
  declare card: string;
  constructor() {
    super();
    this.card = "a";
    new CardWatchController(this);
  }
  override render() {
    return html`<div class="pic" data-card=${this.card}></div>`;
  }
}
customElements.define("watch-host", WatchHost);

afterEach(() => document.body.replaceChildren());

const enter = (target: Element): void => {
  const event = new Event("pointerenter") as Event & { pointerType?: string };
  event.pointerType = "mouse";
  target.dispatchEvent(event);
};

describe("CardWatchController", () => {
  it("binds a picture once and reads its card when the mouse arrives", async () => {
    const host = document.createElement("watch-host") as WatchHost;
    document.body.append(host);
    await host.updateComplete;
    const seen: string[] = [];
    host.addEventListener("mc-card-hover", (event) => seen.push((event as CustomEvent).detail.cardId));
    const pic = host.shadowRoot!.querySelector(".pic")!;
    enter(pic);
    pic.dispatchEvent(new Event("pointerleave"));
    host.card = "b";
    await host.updateComplete;
    enter(pic);
    expect(seen).toEqual(["a", "b"]);
  });

  it("does nothing for an empty card id", async () => {
    const host = document.createElement("watch-host") as WatchHost;
    host.card = "";
    document.body.append(host);
    await host.updateComplete;
    const seen: unknown[] = [];
    host.addEventListener("mc-card-hover", () => seen.push(1));
    enter(host.shadowRoot!.querySelector(".pic")!);
    expect(seen).toEqual([]);
  });

  it("binds its pictures again when it is detached and attached with nothing changed", async () => {
    const host = document.createElement("watch-host") as WatchHost;
    document.body.append(host);
    await host.updateComplete;
    const parent = host.parentElement!;
    host.remove();
    parent.append(host);
    // No property changed, so Lit does not update it: the watcher itself must rebind.
    const seen: string[] = [];
    host.addEventListener("mc-card-hover", (event) => seen.push((event as CustomEvent).detail.cardId));
    enter(host.shadowRoot!.querySelector(".pic")!);
    expect(seen).toEqual(["a"]);
  });
});

class SelfHost extends LitElement {
  static override properties = { card: { type: String } };
  declare card: string;
  constructor() {
    super();
    this.card = "a";
    new HostCardWatch(this, () => (this.card ? { cardId: this.card } : null));
  }
  override render() {
    return html``;
  }
}
customElements.define("self-watch-host", SelfHost);

describe("HostCardWatch", () => {
  it("keeps the pointer-over state across a card going null and coming back, and announces the new card", async () => {
    const host = document.createElement("self-watch-host") as SelfHost;
    document.body.append(host);
    await host.updateComplete;
    const seen: string[] = [];
    host.addEventListener("mc-card-hover", (e) => seen.push(`hover:${(e as CustomEvent).detail.cardId}`));
    host.addEventListener("mc-card-hover-end", (e) => seen.push(`end:${(e as CustomEvent).detail.cardId}`));
    enter(host);
    host.card = "";
    await host.updateComplete;
    host.card = "b";
    await host.updateComplete;
    expect(seen).toEqual(["hover:a", "end:a", "hover:b"]);
  });

  it("is watching again after a detach and attach with nothing changed", async () => {
    const host = document.createElement("self-watch-host") as SelfHost;
    document.body.append(host);
    await host.updateComplete;
    host.remove();
    document.body.append(host);
    const seen: string[] = [];
    host.addEventListener("mc-card-hover", (e) => seen.push((e as CustomEvent).detail.cardId));
    enter(host);
    expect(seen).toEqual(["a"]);
  });
});
