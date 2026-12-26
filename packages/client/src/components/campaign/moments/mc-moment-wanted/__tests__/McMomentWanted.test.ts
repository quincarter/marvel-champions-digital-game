// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import "../mc-moment-wanted.js";
import type { WantedMomentModel } from "../../../../../view/campaign-moment/briefing-moment.types.js";
import type { McMomentWanted } from "../McMomentWanted.js";

const poster = (id: string, state: "large" | "taken", news: "stamp" | "torn" | null) => ({
  id,
  name: `Mutant ${id}`,
  picture: { src: null },
  state,
  stamp: state === "large" ? "At large" : "Taken",
  news,
});

const model: WantedMomentModel = {
  kind: "wanted",
  key: "wall-test",
  reducedMotion: true,
  heading: "The wanted wall",
  summary: "At large: 1. Taken: 2.",
  pictureLabel: "The wall in words.",
  notes: ["A note. (MC32 p. 12)"],
  posters: [poster("1", "large", "torn"), poster("2", "taken", "stamp"), poster("3", "taken", null)],
  heroesLabel: "Your team",
  heroes: [{ name: "Colossus", cardId: "32001a", face: { src: null } }],
};

describe("mc-moment-wanted", () => {
  it("puts the team among the posters, says it all in words and holds no control", async () => {
    const element = document.createElement("mc-moment-wanted") as McMomentWanted;
    element.model = model;
    document.body.append(element);
    await element.updateComplete;
    const root = element.shadowRoot!;
    expect(root.querySelector(".wall")!.getAttribute("aria-label")).toBe("The wall in words.");
    expect([...root.querySelectorAll(".poster")].map((p) => p.getAttribute("data-id") ?? "team")).toEqual([
      "1",
      "2",
      "team",
      "3",
    ]);
    // The card hover popover reads each picture's card.
    expect([...root.querySelectorAll(".card")].map((c) => c.getAttribute("card-id"))).toEqual(["1", "2", "3"]);
    expect(root.querySelector(".face")!.getAttribute("card-id")).toBe("32001a");
    // Only a freed mutant keeps the torn sheet's scrap.
    expect(root.querySelectorAll(".scrap")).toHaveLength(1);
    expect(root.querySelector('[data-id="1"] .scrap')).not.toBeNull();
    expect(root.querySelector(".note")!.textContent).toBe("A note. (MC32 p. 12)");
    expect(root.querySelector("button, [data-stop], [tabindex]")).toBeNull();
    expect(element.hasAttribute("entering")).toBe(false);
    element.remove();
  });

  it("plays once for its mission", async () => {
    const first = document.createElement("mc-moment-wanted") as McMomentWanted;
    first.model = { ...model, key: "wall-once", reducedMotion: false };
    document.body.append(first);
    await first.updateComplete;
    expect(first.hasAttribute("entering")).toBe(true);
    first.remove();
    const again = document.createElement("mc-moment-wanted") as McMomentWanted;
    again.model = first.model;
    document.body.append(again);
    await again.updateComplete;
    expect(again.hasAttribute("entering")).toBe(false);
    again.remove();
  });

  it("numbers only the posters with news, and lets the last of nine finish before the entrance ends", async () => {
    vi.useFakeTimers();
    const element = document.createElement("mc-moment-wanted") as McMomentWanted;
    const nine = Array.from({ length: 9 }, (_, index) => poster(`n${index}`, "taken", "stamp"));
    element.model = { ...model, key: "wall-nine", reducedMotion: false, posters: nine };
    document.body.append(element);
    await element.updateComplete;
    const root = element.shadowRoot!;
    const turns = [...root.querySelectorAll<HTMLElement>(".poster[data-news]")].map((p) =>
      p.style.getPropertyValue("--i"),
    );
    expect(turns).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8"]);
    const step = parseInt(root.querySelector<HTMLElement>("section")!.style.getPropertyValue("--step"), 10);
    // The last stamp: its delay (350ms and eight steps) and its 320ms.
    const lastEnds = 350 + 8 * step + 320;
    vi.advanceTimersByTime(lastEnds);
    expect(element.hasAttribute("entering")).toBe(true);
    vi.advanceTimersByTime(3000 - lastEnds);
    expect(element.hasAttribute("entering")).toBe(false);
    element.remove();
    vi.useRealTimers();
  });

  it("gives one late poster the first turn", async () => {
    const element = document.createElement("mc-moment-wanted") as McMomentWanted;
    element.model = {
      ...model,
      posters: [poster("1", "large", null), poster("2", "large", null), poster("3", "taken", "stamp")],
    };
    document.body.append(element);
    await element.updateComplete;
    const last = element.shadowRoot!.querySelector<HTMLElement>('[data-id="3"]')!;
    expect(last.style.getPropertyValue("--i")).toBe("0");
    element.remove();
  });

  it("holds its entrance, not itself, until a model that may play it", async () => {
    const element = document.createElement("mc-moment-wanted") as McMomentWanted;
    element.model = { ...model, key: "wall-held", reducedMotion: false, held: true };
    document.body.append(element);
    await element.updateComplete;
    expect(element.shadowRoot!.querySelectorAll(".poster")).toHaveLength(4);
    expect(element.hasAttribute("entering")).toBe(false);
    element.model = { ...element.model!, held: false };
    await element.updateComplete;
    expect(element.hasAttribute("entering")).toBe(true);
    element.remove();
  });
});
