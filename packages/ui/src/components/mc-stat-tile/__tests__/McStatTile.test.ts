import { afterEach, describe, expect, it } from "vitest";
import "../mc-stat-tile.js";
import type { McStatTile } from "../McStatTile.js";

afterEach(() => document.body.replaceChildren());

async function tile(variant: McStatTile["variant"], props: Partial<McStatTile> = {}) {
  const el = document.createElement("mc-stat-tile");
  el.variant = variant;
  Object.assign(el, props);
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-stat-tile", () => {
  it("is a boxed count by default, with no focus stop", async () => {
    const el = document.createElement("mc-stat-tile");
    el.text = "Events 14";
    document.body.append(el);
    await el.updateComplete;
    expect(el.getAttribute("variant")).toBe("count");
    expect(el.shadowRoot!.textContent).toBe("Events 14");
    expect(el.hasAttribute("tabindex")).toBe(false);
  });

  it("small: a caption, a headline and a line, and a focus stop", async () => {
    const el = await tile("small", {
      stop: "tile:aspect",
      label: "Favorite aspect",
      value: "Justice",
      detail: "6 games",
    });
    const root = el.shadowRoot!;
    expect(el.getAttribute("data-stop")).toBe("tile:aspect");
    expect(el.getAttribute("tabindex")).toBe("-1");
    expect(root.querySelector(".caption")!.textContent).toBe("Favorite aspect");
    expect(root.querySelector(".value")!.textContent).toBe("Justice");
    expect(root.querySelector(".body")!.textContent).toBe("6 games");
  });

  it("figures: each figure as a label and its value under the caption", async () => {
    const el = await tile("figures", {
      stop: "tile:per-game",
      label: "Each game",
      lines: [
        { label: "Rounds", value: "7" },
        { label: "Damage", value: "1,065" },
      ],
    });
    const root = el.shadowRoot!;
    expect(root.querySelector(".caption")!.textContent).toBe("Each game");
    expect([...root.querySelectorAll("dt")].map((d) => d.textContent)).toEqual(["Rounds", "Damage"]);
    expect([...root.querySelectorAll("dd")].map((d) => d.textContent)).toEqual(["7", "1,065"]);
  });

  it("split: hands its parts to a labelled bar under the caption", async () => {
    const el = await tile("split", {
      label: "How you lose",
      detail: "Mostly schemes.",
      parts: [{ count: 3, color: "#c62828", label: "Scheme 3" }],
      summary: "How you lose: Scheme 3",
    });
    const root = el.shadowRoot!;
    expect(root.querySelector(".caption")!.textContent).toBe("How you lose");
    const bar = root.querySelector("mc-segment-bar")!;
    expect(bar.parts).toHaveLength(1);
    expect(bar.hasAttribute("labels")).toBe(true);
    expect(bar.summary).toBe("How you lose: Scheme 3");
    expect(root.querySelector(".body")!.textContent).toBe("Mostly schemes.");
  });

  it("record: says the record, the rate and the streak, and fills the track to the share won", async () => {
    const props = { label: "Wins-losses", record: "12-5", rate: "71% win rate", detail: "Best streak 4" };
    const el = await tile("record", { ...props, fraction: 0.7 });
    const root = el.shadowRoot!;
    expect(root.querySelector(".record")!.textContent).toBe("12-5");
    expect([...root.querySelectorAll(".caption")].map((c) => c.textContent)).toEqual(["Wins-losses", "71% win rate"]);
    expect(root.querySelector(".body")!.textContent).toBe("Best streak 4");
    expect(root.querySelector<HTMLElement & { fraction: number }>("mc-progress-bar")!.fraction).toBe(0.7);
    expect(root.querySelector("mc-progress-bar")!.getAttribute("aria-label")).toBe("Wins-losses 71% win rate");
    expect(
      (await tile("record", { ...props, fraction: 0 }))
        .shadowRoot!.querySelector("mc-progress-bar")!
        .hasAttribute("empty"),
    ).toBe(true);
  });

  it("portrait: gives the picture to a picture tile, the words under it, and reflects the layout", async () => {
    const props = {
      label: "Favorite hero",
      name: "Spider-Man",
      detail: "9 games",
      picture: { src: "/hero.png", cover: { x: 0.5, y: 0.2 } },
    };
    const stack = await tile("portrait", { ...props, extra: "Best against Rhino" });
    const root = stack.shadowRoot!;
    expect(stack.getAttribute("layout")).toBe("stack");
    expect(root.querySelector("mc-picture-tile")!.picture!.src).toBe("/hero.png");
    expect(root.querySelector(".name")!.textContent).toBe("Spider-Man");
    expect(root.querySelector(".extra")!.textContent).toBe("Best against Rhino");
    const hero = await tile("portrait", { ...props, layout: "hero" });
    expect(hero.getAttribute("layout")).toBe("hero");
    expect(hero.shadowRoot!.querySelector(".extra")).toBeNull();
  });
});
