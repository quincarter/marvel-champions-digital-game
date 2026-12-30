// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-replay-menu";
import type { ReplayMenuModel } from "../mc-replay-menu.types";

afterEach(() => document.body.replaceChildren());

const model: ReplayMenuModel = {
  heading: "Replay",
  groups: [
    [
      { key: "share", label: "Share link", enabled: true },
      { key: "prevMoment", label: "Previous round or phase", enabled: false },
    ],
    [],
    [{ key: "settings", label: "Settings", enabled: true }],
  ],
  closeLabel: "Close",
};

async function menu() {
  const el = document.createElement("mc-replay-menu");
  el.model = model;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-replay-menu", () => {
  it("is a stop per button and Close, with nothing drawn for an empty group", async () => {
    const root = (await menu()).shadowRoot!;
    const stops = [...root.querySelectorAll<HTMLElement>("[data-stop]")].map((at) => at.dataset.stop);
    expect(stops).toEqual(["share", "prevMoment", "settings", "close"]);
    expect(root.querySelectorAll(".group")).toHaveLength(2);
  });

  it("says which button was pressed, and nothing for a dimmed one", async () => {
    const el = await menu();
    const seen: string[] = [];
    el.addEventListener("mc-activate", (event) => seen.push((event as CustomEvent<{ key: string }>).detail.key));
    for (const key of ["share", "prevMoment", "close"]) {
      const button = el.shadowRoot!.querySelector(`[data-stop="${key}"]`)!;
      button.shadowRoot!.querySelector("button")!.click();
    }
    expect(seen).toEqual(["share", "close"]);
  });
});
