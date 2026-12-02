// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-stats-histogram";
import type { StatsMoreModel } from "../mc-stats-histogram.types";

afterEach(() => document.body.replaceChildren());

const more: StatsMoreModel = {
  title: "Most played",
  button: "Show more (2)",
  close: "Close",
  summary: "Most played: 2 cards",
  entries: [
    { key: "k:a", cardId: "01008", label: "Web-Shooter", value: "8×", detail: "In 4 games", ratio: 1, picture: null },
    { key: "k:b", cardId: "01009", label: "Swinging Web Kick", value: "2×", detail: "", ratio: 0.25, picture: null },
  ],
};

async function histogram() {
  const el = document.createElement("mc-stats-histogram");
  el.more = more;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-stats-histogram", () => {
  it("lists every card with its name, its figure and a bar, and the card hover's tile", async () => {
    const root = (await histogram()).shadowRoot!;
    const rows = [...root.querySelectorAll(".row")];
    expect(rows.map((r) => r.querySelector(".label")!.textContent)).toEqual(["Web-Shooter", "Swinging Web Kick"]);
    expect(rows.map((r) => r.querySelector(".value")!.textContent)).toEqual(["8×", "2×"]);
    expect(rows[1]!.querySelector<HTMLElement>(".bar")!.getAttribute("style")).toContain("--ratio:0.25");
    expect(rows[0]!.querySelector("mc-picture-tile")!.getAttribute("card-id")).toBe("01008");
    expect(root.querySelector("mc-dialog")!.heading).toBe("Most played");
  });

  it("closes from the footer's Close stop and from the scrim", async () => {
    const el = await histogram();
    let closed = 0;
    el.addEventListener("mc-stats-more-close", () => closed++);
    const close = el.shadowRoot!.querySelector<HTMLElement>("[data-stop='more:close']")!;
    expect(close).not.toBeNull();
    close.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    el.shadowRoot!.querySelector("mc-dialog")!.dispatchEvent(
      new CustomEvent("mc-dialog-dismiss", { bubbles: true, composed: true }),
    );
    expect(closed).toBe(2);
  });

  it("draws nothing without a list", async () => {
    const el = await histogram();
    el.more = null;
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("mc-dialog")).toBeNull();
  });
});
