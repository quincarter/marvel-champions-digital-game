// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../mc-aspect-stamps";
import type { McAspectStamps } from "../McAspectStamps";
import type { McAspectStamp } from "../mc-aspect-stamps.types";

afterEach(() => document.body.replaceChildren());

async function mount(stamps: readonly McAspectStamp[], look?: McAspectStamps["look"]): Promise<McAspectStamps> {
  const el = document.createElement("mc-aspect-stamps");
  el.stamps = stamps;
  if (look) el.look = look;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const justice: McAspectStamp = { label: "JUSTICE", fill: "#fc0", ink: "#000", code: "JUS", letter: "J" };
const basic: McAspectStamp = { label: "BASIC", fill: "#ccc", ink: "#000" };
const aggression: McAspectStamp = { label: "AGGRESSION", fill: "#c00", ink: "#fff", code: "AGG", letter: "A" };

describe("mc-aspect-stamps", () => {
  it("tag look (default): one tag per stamp, its name in words on its own colours", async () => {
    const el = await mount([justice, basic]);
    expect(el.getAttribute("look")).toBe("tag");
    const tags = [...el.shadowRoot!.querySelectorAll<HTMLElement>(".stamp")];
    expect(tags.map((tag) => tag.textContent)).toEqual(["JUSTICE", "BASIC"]);
    expect(tags[0]!.getAttribute("style")).toContain("--stamp-fill:#fc0");
    expect(tags[0]!.getAttribute("style")).toContain("--stamp-ink:#000");
  });

  it("foot look: the same stamps, flush along a picture's foot", async () => {
    const el = await mount([justice], "foot");
    expect(el.getAttribute("look")).toBe("foot");
    expect(el.shadowRoot!.querySelector(".stamp")!.textContent).toBe("JUSTICE");
  });

  it("fit look: the name, its code and its letter in each chip, sized by the length of the name", async () => {
    const el = await mount([basic, justice, aggression], "fit");
    const chips = [...el.shadowRoot!.querySelectorAll<HTMLElement>(".stamp")];
    expect(chips).toHaveLength(3);
    expect(chips[1]!.querySelector(".full")!.textContent).toBe("JUSTICE");
    expect(chips[1]!.querySelector(".code")!.textContent).toBe("JUS");
    expect(chips[1]!.querySelector(".letter")!.textContent).toBe("J");
    expect([...el.shadowRoot!.querySelectorAll<HTMLElement>(".word")].map((word) => word.dataset.fit)).toEqual([
      "short",
      "mid",
      "long",
    ]);
  });

  it("fit look: a stamp with no short forms falls back to the name's first letters", async () => {
    const el = await mount([basic], "fit");
    expect(el.shadowRoot!.querySelector(".code")!.textContent).toBe("BAS");
    expect(el.shadowRoot!.querySelector(".letter")!.textContent).toBe("B");
  });

  it("draws nothing without stamps", async () => {
    const el = await mount([], "fit");
    expect(el.shadowRoot!.querySelectorAll(".stamp")).toHaveLength(0);
  });
});
