// @vitest-environment happy-dom
import { html, LitElement, type PropertyDeclarations } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScrollMemory } from "./scroll-memory.js";
import { ScrollRegionController, revealInRegion, scrollRegionBy } from "./scroll-region.controller.js";

afterEach(() => document.body.replaceChildren());

class ScrollProbe extends LitElement {
  static override properties: PropertyDeclarations = {
    listId: { type: String },
    items: { attribute: false },
    memory: { attribute: false },
  };
  declare listId: string;
  declare items: readonly string[];
  declare memory: ScrollMemory;
  rendered = vi.fn();
  region: ScrollRegionController;

  constructor() {
    super();
    this.listId = "a";
    this.items = ["x"];
    this.memory = new ScrollMemory();
    this.region = new ScrollRegionController(this, {
      scroller: () => this.renderRoot.querySelector<HTMLElement>(".scroller"),
      key: () => this.listId,
      memory: () => this.memory,
      version: () => this.items,
      rendered: () => this.rendered(),
    });
  }

  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".scroller");
  }

  override render() {
    return this.items.length === 0 ? html`<p>empty</p>` : html`<div class="scroller">${this.items.join(",")}</div>`;
  }
}
if (!customElements.get("scroll-probe")) customElements.define("scroll-probe", ScrollProbe);

async function mount(props: Partial<ScrollProbe> = {}): Promise<ScrollProbe> {
  const el = document.createElement("scroll-probe") as ScrollProbe;
  Object.assign(el, props);
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const scrollTo = (el: ScrollProbe, top: number): void => {
  el.scroller!.scrollTop = top;
  el.scroller!.dispatchEvent(new Event("scroll"));
};

describe("ScrollRegionController stale scrolls", () => {
  it("writes a queued scroll to the list it was restored against, not the key set since", async () => {
    const el = await mount({ listId: "a" });
    el.listId = "b";
    // The key changed but the update has not run: a scroll from list a arrives now.
    scrollTo(el, 70);
    expect(el.memory.get("a")).toBe(70);
    expect(el.memory.get("b")).toBe(0);
    await el.updateComplete;
    scrollTo(el, 12);
    expect(el.memory.get("b")).toBe(12);
    expect(el.memory.get("a")).toBe(70);
  });

  it("writes to the memory it was restored against when another is injected before the next update", async () => {
    const el = await mount();
    const first = el.memory;
    const second = new ScrollMemory();
    el.memory = second;
    scrollTo(el, 33);
    expect(first.get("a")).toBe(33);
    expect(second.get("a")).toBe(0);
    await el.updateComplete;
    scrollTo(el, 5);
    expect(second.get("a")).toBe(5);
  });
});

/** A list whose content grows only when told (`draw`), in a browser that cuts an offset to what the content allows. */
class LateProbe extends LitElement {
  static override properties: PropertyDeclarations = { listId: { type: String }, memory: { attribute: false } };
  declare listId: string;
  declare memory: ScrollMemory;
  region: ScrollRegionController;
  /** How far the list can scroll now. */
  max = 0;
  #draws: (() => void)[] = [];

  constructor() {
    super();
    this.listId = "a";
    this.memory = new ScrollMemory();
    this.region = new ScrollRegionController(this, {
      scroller: () => this.scroller,
      key: () => this.listId,
      memory: () => this.memory,
      ready: () => new Promise<void>((resolve) => this.#draws.push(resolve)),
    });
  }

  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".scroller");
  }

  protected override firstUpdated(): void {
    let top = 0;
    Object.defineProperty(this.scroller!, "scrollTop", {
      configurable: true,
      get: () => Math.min(top, this.max),
      set: (value: number) => {
        top = Math.min(Math.max(0, value), this.max);
        this.scroller!.dispatchEvent(new Event("scroll"));
      },
    });
  }

  /** The list's parts have drawn: it is `max` long, and every `ready` asked for so far resolves. */
  async draw(max: number): Promise<void> {
    this.max = max;
    for (const done of this.#draws.splice(0)) done();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  override render() {
    return html`<div class="scroller"></div>`;
  }
}
if (!customElements.get("late-probe")) customElements.define("late-probe", LateProbe);

describe("ScrollRegionController with a list that draws late (`ready`)", () => {
  /** A drawn list a, and list b left at 400, which is shown now and has not drawn. */
  async function waiting(): Promise<LateProbe> {
    const el = document.createElement("late-probe") as LateProbe;
    document.body.append(el);
    await el.updateComplete;
    el.memory.keep("b", 400);
    el.listId = "b";
    await el.updateComplete;
    return el;
  }

  it("puts the place back once the list has drawn, and never remembers the cut one", async () => {
    const el = await waiting();
    expect(el.scroller!.scrollTop).toBe(0);
    expect(el.memory.get("b")).toBe(400);
    // Another update meanwhile does not take the short list's offset for its place either.
    el.requestUpdate();
    await el.updateComplete;
    expect(el.memory.get("b")).toBe(400);
    await el.draw(1000);
    expect(el.scroller!.scrollTop).toBe(400);
    el.region.scrollBy(50);
    expect(el.memory.get("b")).toBe(450);
  });

  it("remembers what the list can show when it has drawn shorter than it was", async () => {
    const el = await waiting();
    await el.draw(120);
    expect(el.scroller!.scrollTop).toBe(120);
    expect(el.memory.get("b")).toBe(120);
  });

  it("drops the place when another list comes, the host leaves or the list is sent to its top before it has drawn", async () => {
    const other = await waiting();
    other.listId = "c";
    await other.updateComplete;
    await other.draw(1000);
    expect(other.scroller!.scrollTop).toBe(0);
    expect(other.memory.get("b")).toBe(400);

    const gone = await waiting();
    gone.remove();
    expect(gone.memory.get("b")).toBe(400);
    await gone.draw(1000);
    expect(gone.scroller!.scrollTop).toBe(0);

    const top = await waiting();
    top.region.reset();
    await top.draw(1000);
    expect(top.scroller!.scrollTop).toBe(0);
    expect(top.memory.get("b")).toBe(0);
  });

  it("a move made before `ready` resolves starts from the place, and is not undone when it does", async () => {
    const el = await waiting();
    // The parts have drawn, but nobody has said so yet.
    el.max = 1000;
    scrollRegionBy(el.scroller!, { top: 30 });
    expect(el.memory.get("b")).toBe(430);
    await el.draw(1000);
    expect(el.scroller!.scrollTop).toBe(430);
  });
});

describe("ScrollMemory", () => {
  it("is bounded: the list scrolled least recently is forgotten first", () => {
    const memory = new ScrollMemory(2);
    memory.keep("a", 10);
    memory.keep("b", 20);
    memory.keep("a", 11);
    memory.keep("c", 30);
    expect(memory.size).toBe(2);
    expect(memory.get("b")).toBe(0);
    expect(memory.get("a")).toBe(11);
    expect(memory.get("c")).toBe(30);
  });

  it("does not remember an unnamed list, and clear drops everything", () => {
    const memory = new ScrollMemory();
    memory.keep("", 50);
    expect(memory.size).toBe(0);
    memory.keep("a", 5);
    memory.clear();
    expect(memory.get("a")).toBe(0);
  });

  it("is per owner: two memories never share an offset", () => {
    const one = new ScrollMemory();
    const two = new ScrollMemory();
    one.keep("grid:all", 99);
    expect(two.get("grid:all")).toBe(0);
  });
});

describe("ScrollRegionController", () => {
  it("remembers a scroll under the list's key and puts it back when the key comes round again", async () => {
    const el = await mount();
    scrollTo(el, 120);
    expect(el.memory.get("a")).toBe(120);
    el.listId = "b";
    await el.updateComplete;
    expect(el.scroller!.scrollTop).toBe(0);
    scrollTo(el, 40);
    el.listId = "a";
    await el.updateComplete;
    expect(el.scroller!.scrollTop).toBe(120);
  });

  it("a reset sends the list to its top and remembers it there (a filter reset)", async () => {
    const el = await mount();
    scrollTo(el, 70);
    el.region.reset();
    expect(el.scroller!.scrollTop).toBe(0);
    expect(el.memory.get("a")).toBe(0);
  });

  it("puts the place back when the content changes or goes from empty to populated", async () => {
    const el = await mount();
    scrollTo(el, 33);
    el.items = [];
    await el.updateComplete;
    expect(el.scroller).toBeNull();
    el.items = ["y", "z"];
    await el.updateComplete;
    expect(el.scroller!.scrollTop).toBe(33);
  });

  it("says rendered once per update, whatever drew", async () => {
    const el = await mount();
    const before = el.rendered.mock.calls.length;
    el.items = ["a", "b"];
    await el.updateComplete;
    el.listId = "other";
    await el.updateComplete;
    expect(el.rendered.mock.calls.length - before).toBe(2);
  });

  it("stops listening when the host leaves and listens again, restoring the place, when it returns", async () => {
    const el = await mount();
    scrollTo(el, 50);
    const scroller = el.scroller!;
    el.remove();
    scroller.scrollTop = 999;
    scroller.dispatchEvent(new Event("scroll"));
    expect(el.memory.get("a")).toBe(50);
    document.body.append(el);
    await el.updateComplete;
    expect(el.scroller!.scrollTop).toBe(50);
    scrollTo(el, 60);
    expect(el.memory.get("a")).toBe(60);
  });

  it("a content shrink clamps the place to what the list can show, and the clamp is what is kept", async () => {
    const el = await mount();
    scrollTo(el, 500);
    // happy-dom does not clamp; the browser does, and then raises a scroll with the clamped place.
    el.scroller!.scrollTop = 20;
    el.scroller!.dispatchEvent(new Event("scroll"));
    expect(el.memory.get("a")).toBe(20);
  });

  it("skips an update that finishes after the host left, and does it when the host comes back", async () => {
    const el = await mount();
    scrollTo(el, 50);
    const rendered = el.rendered.mock.calls.length;
    el.items = ["y", "z"];
    el.remove();
    await el.updateComplete;
    // The queued update drew a new scroller while detached: it is not listened to, restored or announced.
    expect(el.rendered.mock.calls.length).toBe(rendered);
    const detached = el.scroller!;
    detached.scrollTop = 999;
    detached.dispatchEvent(new Event("scroll"));
    expect(el.memory.get("a")).toBe(50);
    document.body.append(el);
    await el.updateComplete;
    expect(el.rendered.mock.calls.length).toBe(rendered + 1);
    expect(el.scroller!.scrollTop).toBe(50);
    scrollTo(el, 61);
    expect(el.memory.get("a")).toBe(61);
  });

  it("a reset asked after the key changed leaves the previous list's scroller and place alone, and the update applies it", async () => {
    const el = await mount();
    scrollTo(el, 70);
    el.memory.keep("b", 30);
    el.listId = "b";
    el.region.reset();
    // Still list a's scroller: not moved (a real scroll from the move would write 0 over a's 70).
    expect(el.scroller!.scrollTop).toBe(70);
    expect(el.memory.get("a")).toBe(70);
    expect(el.memory.get("b")).toBe(0);
    await el.updateComplete;
    expect(el.scroller!.scrollTop).toBe(0);
    expect(el.memory.get("a")).toBe(70);
  });

  it("keeps the outgoing list's place when the key changes before a scroll event is delivered, and gives it back", async () => {
    const el = await mount({ listId: "a" });
    // A move made in code: no scroll event has been delivered yet.
    el.scroller!.scrollTop = 80;
    el.listId = "b";
    await el.updateComplete;
    expect(el.memory.get("a")).toBe(80);
    expect(el.scroller!.scrollTop).toBe(0);
    el.listId = "a";
    await el.updateComplete;
    expect(el.scroller!.scrollTop).toBe(80);
  });

  it("does not undo an intentional reset when the next update captures the outgoing place", async () => {
    const el = await mount({ listId: "a" });
    scrollTo(el, 60);
    el.region.reset();
    el.items = ["q", "r"];
    await el.updateComplete;
    expect(el.memory.get("a")).toBe(0);
    expect(el.scroller!.scrollTop).toBe(0);
  });

  it("reconnecting with a key change still waiting to render restores the incoming list against its own DOM, never the outgoing one", async () => {
    const el = await mount({ listId: "a" });
    scrollTo(el, 90);
    el.memory.keep("b", 15);
    el.remove();
    // While detached the host's model moves on to list b, whose update has not rendered.
    el.listId = "b";
    document.body.append(el);
    // The page still holds list a's scroller: it is not restored to b's place, and a scroll from it writes nowhere.
    expect(el.scroller!.scrollTop).toBe(90);
    el.scroller!.scrollTop = 5;
    el.scroller!.dispatchEvent(new Event("scroll"));
    expect(el.memory.get("a")).toBe(90);
    expect(el.memory.get("b")).toBe(15);
    await el.updateComplete;
    expect(el.scroller!.scrollTop).toBe(15);
    expect(el.memory.get("a")).toBe(90);
    expect(el.memory.get("b")).toBe(15);
  });

  it("keeps a programmatic scroll when the host is removed before its scroll event arrives", async () => {
    const el = await mount({ listId: "a" });
    el.scroller!.scrollTop = 44;
    el.remove();
    expect(el.memory.get("a")).toBe(44);
    document.body.append(el);
    await el.updateComplete;
    expect(el.scroller!.scrollTop).toBe(44);
  });

  it("does not write another list's offset on disconnect when its key no longer matches the scroller", async () => {
    const el = await mount({ listId: "a" });
    scrollTo(el, 30);
    el.listId = "b";
    el.scroller!.scrollTop = 77;
    el.remove();
    // The scroller still belongs to list a: its offset is a's, and b (never drawn) is untouched.
    expect(el.memory.get("b")).toBe(0);
    expect(el.memory.get("a")).toBe(77);
  });

  it("records a programmatic scroll at once, so removal before any scroll event keeps it, in a browser too", async () => {
    const el = await mount({ listId: "a" });
    scrollRegionBy(el.scroller!, { top: 52 });
    // A detached scroller reads 0 in a browser: the offset must already be in memory, no event and no disconnect read needed.
    expect(el.memory.get("a")).toBe(52);
    Object.defineProperty(el.scroller!, "isConnected", { value: false, configurable: true });
    el.remove();
    expect(el.memory.get("a")).toBe(52);
    document.body.append(el);
    await el.updateComplete;
    expect(el.scroller!.scrollTop).toBe(52);
  });

  it("scrolls a scroller no region follows without a controller, and stops following a replaced one", async () => {
    const loose = document.createElement("div");
    scrollRegionBy(loose, { top: 9 });
    expect(loose.scrollTop).toBe(9);
    const el = await mount({ listId: "a" });
    const first = el.scroller!;
    el.items = [];
    await el.updateComplete;
    scrollRegionBy(first, { top: 5 });
    expect(el.memory.get("a")).toBe(0);
  });

  it("reveals an item in a followed scroller alone and records the offset at once, and leaves other scrollers to the caller", async () => {
    const el = await mount({ listId: "a" });
    const item = document.createElement("div");
    el.scroller!.append(item);
    for (const [name, value] of [
      ["clientWidth", 100],
      ["clientHeight", 100],
      ["offsetWidth", 100],
      ["offsetHeight", 100],
    ] as const)
      Object.defineProperty(el.scroller!, name, { value, configurable: true });
    el.scroller!.getBoundingClientRect = () =>
      ({ left: 0, right: 100, top: 0, bottom: 100, width: 100, height: 100 }) as DOMRect;
    item.getBoundingClientRect = () =>
      ({ top: 180 - el.scroller!.scrollTop, bottom: 220 - el.scroller!.scrollTop, height: 40 }) as DOMRect;
    expect(revealInRegion(el.scroller!, item)).toBe(true);
    expect(el.scroller!.scrollTop).toBe(120);
    expect(el.memory.get("a")).toBe(120);
    expect(revealInRegion(document.createElement("div"), item)).toBe(false);
  });
});
