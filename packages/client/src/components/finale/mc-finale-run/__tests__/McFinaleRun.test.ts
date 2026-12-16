// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, findAll, mount, wordsOf } from "../../test-support.js";
import type { FinaleRunModel } from "../../finale.types.js";
import "../mc-finale-run.js";

afterEach(() => document.body.replaceChildren());

const model: FinaleRunModel = {
  title: "Your run",
  facts: [
    { label: "At the table", value: "3 h" },
    { label: "Issues", value: "5 won" },
    { label: "Rewards", value: "4" },
  ],
  points: { label: "Champion points", value: "+60" },
  earned: {
    label: "Achievements earned",
    items: [{ key: "a", name: "Victor", description: "Win it.", value: "+10", fraction: 1 }],
  },
  nearest: {
    label: "Closest next",
    items: [{ key: "b", name: "Hoarder", description: "Buy five.", value: "2/5", fraction: 0.4 }],
  },
  note: null,
};

describe("mc-finale-run", () => {
  it("says the title, facts, points, achievements and the closest next with a bar, and has no stops", async () => {
    const el = await mount("mc-finale-run", { model });
    const words = wordsOf(el);
    for (const word of ["YOUR RUN", "AT THE TABLE", "3 h", "+60", "Victor", "+10", "Hoarder", "2/5"])
      expect(words).toContain(word);
    expect(findAll(el, ".facts li")).toHaveLength(3);
    expect((find(el, "progress") as HTMLProgressElement).value).toBe(40);
    expect(findAll(el, "[data-stop]")).toHaveLength(0);
  });

  it("shows the note in place of the achievements, and leaves out what is null", async () => {
    const el = await mount("mc-finale-run", {
      model: { ...model, points: null, earned: null, nearest: null, note: "Adjusted run." },
    });
    expect(find(el, ".note")!.textContent).toBe("Adjusted run.");
    expect(find(el, ".points")).toBeNull();
    expect(find(el, ".earned")).toBeNull();
    expect(find(el, ".nearest")).toBeNull();
  });

  it("sets the fade while content overflows below, and clears it at the end", async () => {
    const el = await mount<HTMLElement & { measure(): void; updateComplete: Promise<boolean> }>("mc-finale-run", {
      model,
    });
    const size = async (scrollHeight: number, clientHeight: number, scrollTop: number): Promise<void> => {
      Object.defineProperty(el, "scrollHeight", { value: scrollHeight, configurable: true });
      Object.defineProperty(el, "clientHeight", { value: clientHeight, configurable: true });
      el.scrollTop = scrollTop;
      el.measure();
      await el.updateComplete;
    };
    await size(500, 240, 0);
    expect(el.hasAttribute("more")).toBe(true);
    await size(500, 240, 260);
    expect(el.hasAttribute("more")).toBe(false);
    await size(200, 240, 0);
    expect(el.hasAttribute("more")).toBe(false);
  });
});
