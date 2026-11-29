// @vitest-environment happy-dom
import { LitElement, html } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RenderBinding } from "./render-binding.js";

class Probe extends LitElement {
  static override properties = { n: { type: Number } };
  declare n: number;
  override render() {
    return html`${this.n}`;
  }
}
customElements.define("rb-probe", Probe);

/** An element whose update never finishes. */
class Stuck extends LitElement {
  override get updateComplete(): Promise<boolean> {
    return new Promise(() => undefined);
  }
}
customElements.define("rb-stuck", Stuck);

afterEach(() => document.body.replaceChildren());

const probe = (): Probe => {
  const el = document.createElement("rb-probe") as Probe;
  el.n = 1;
  document.body.append(el);
  return el;
};

describe("RenderBinding", () => {
  it("runs the work once the page settled", async () => {
    const binding = new RenderBinding({ alive: () => true });
    const work = vi.fn();
    expect(await binding.after("stops", probe(), work)).toBe(true);
    expect(work).toHaveBeenCalledTimes(1);
  });

  it("lets only the latest request on a channel run (a rapid second tab switch wins)", async () => {
    const binding = new RenderBinding({ alive: () => true });
    const root = probe();
    const seen: string[] = [];
    const first = binding.after("tab", root, () => seen.push("first"));
    const second = binding.after("tab", root, () => seen.push("second"));
    expect(await first).toBe(false);
    expect(await second).toBe(true);
    expect(seen).toEqual(["second"]);
  });

  it("keeps channels independent", async () => {
    const binding = new RenderBinding({ alive: () => true });
    const root = probe();
    const seen: string[] = [];
    const a = binding.after("stops", root, () => seen.push("stops"));
    const b = binding.after("tab", root, () => seen.push("tab"));
    await Promise.all([a, b]);
    expect(seen.sort()).toEqual(["stops", "tab"]);
  });

  it("skips the work when the scene died, the caller's guard fails, or it was cancelled", async () => {
    let alive = true;
    const binding = new RenderBinding({ alive: () => alive });
    const work = vi.fn();
    expect(await binding.after("a", probe(), work, () => false)).toBe(false);
    const pending = binding.after("b", probe(), work);
    binding.cancel();
    expect(await pending).toBe(false);
    alive = false;
    expect(await binding.after("c", probe(), work)).toBe(false);
    expect(work).not.toHaveBeenCalled();
  });

  it("skips the work when the page never settles (a timeout), reporting it", async () => {
    const onError = vi.fn();
    const binding = new RenderBinding({ alive: () => true, timeoutMs: 30, onError });
    const host = document.createElement("div");
    host.append(document.createElement("rb-stuck"));
    document.body.append(host);
    const work = vi.fn();
    expect(await binding.after("stops", host, work)).toBe(false);
    expect(work).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalled();
  });

  it("works again after a cancel (a re-created scene)", async () => {
    const binding = new RenderBinding({ alive: () => true });
    binding.cancel();
    const work = vi.fn();
    expect(await binding.after("stops", probe(), work)).toBe(true);
  });
});
