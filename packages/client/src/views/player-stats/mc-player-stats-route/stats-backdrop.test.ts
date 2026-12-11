// @vitest-environment happy-dom
import { render } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
import { StatsBackdropDom } from "./stats-backdrop.js";

afterEach(() => document.body.replaceChildren());

/** Listens as a visit would (remembering what it listened to), and stops when told the visit ended. */
function visit() {
  const offs: (() => void)[] = [];
  const targets: EventTarget[] = [];
  return {
    targets,
    listen: (target: EventTarget, type: string, fn: () => void) => {
      targets.push(target);
      target.addEventListener(type, fn);
      offs.push(() => target.removeEventListener(type, fn));
    },
    end: () => offs.splice(0).forEach((off) => off()),
  };
}

const draw = (backdrop: StatsBackdropDom): HTMLElement => {
  const host = document.createElement("div");
  document.body.append(host);
  render(backdrop.render(), host);
  return host;
};

const ART = { key: "title-art:a.jpg", url: "/a.jpg" };

describe("StatsBackdropDom", () => {
  it("shows the ground alone until the picture loads, then the picture under the wash, cropped a little above its middle", () => {
    const v = visit();
    const loaded = vi.fn();
    const backdrop = new StatsBackdropDom(ART, v.listen, loaded);
    expect(backdrop.drawn).toBeNull();
    expect(draw(backdrop).querySelectorAll(".mc-stats-backdrop > *")).toHaveLength(0);
    const image = v.targets[0] as HTMLImageElement;
    expect(image.getAttribute("src")).toBe("/a.jpg");
    image.dispatchEvent(new Event("load"));
    expect(backdrop.drawn).toBe("title-art:a.jpg");
    expect(loaded).toHaveBeenCalledTimes(1);
    const host = draw(backdrop);
    const img = host.querySelector("img")!;
    expect(img.style.objectFit).toBe("cover");
    expect(img.style.objectPosition).toBe("50% 30%");
    const wash = host.querySelector<HTMLElement>(".mc-stats-backdrop > div")!;
    // The paper fill token, so dark mode turns the ground and the wash charcoal with every panel (#1424).
    expect(wash.getAttribute("style")).toContain("color-mix(in srgb, var(--mc-fill-paper) 76%, transparent)");
    expect(wash.getAttribute("style")).toContain("color-mix(in srgb, var(--mc-fill-paper) 94%, transparent)");
  });

  it("a picture that loads after the page left draws nothing", () => {
    const v = visit();
    const loaded = vi.fn();
    const backdrop = new StatsBackdropDom(ART, v.listen, loaded);
    v.end();
    (v.targets[0] as HTMLImageElement).dispatchEvent(new Event("load"));
    expect(backdrop.drawn).toBeNull();
    expect(loaded).not.toHaveBeenCalled();
  });

  it("with no picture to show, it is the ground alone", () => {
    const backdrop = new StatsBackdropDom(null, visit().listen, vi.fn());
    expect(backdrop.drawn).toBeNull();
    const ground = draw(backdrop).querySelector<HTMLElement>(".mc-stats-backdrop");
    expect(ground).not.toBeNull();
    expect(ground!.getAttribute("style")).toContain("background:var(--mc-fill-paper)");
  });
});
