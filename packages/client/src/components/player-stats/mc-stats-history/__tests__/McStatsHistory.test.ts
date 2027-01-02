// @vitest-environment happy-dom
import { afterEach, expect, it } from "vitest";
import "@mc/ui";
import "../mc-stats-history.js";
import type { StatsEventDetail } from "../../shared/stats-events.types.js";
import type { StatsHistoryModel } from "../mc-stats-history.types.js";

const model: StatsHistoryModel = {
  heading: "History: Tempo",
  message: null,
  failed: false,
  total: "All together: 4 games · 50% won",
  notes: ["Every finished game counts here."],
  keep: { label: "Keep the record (2 games)", detail: "1 card changed from Webs", checked: true },
  versions: [
    {
      key: "1",
      title: "Version 1 · now",
      result: "4 games · 50% won",
      notes: [],
      added: [{ key: "history-card:0+x", cardId: "x", value: "+1", detail: "X", picture: null }],
      removed: [],
      addedLabel: "Cards in",
      removedLabel: "Cards out",
      showcase: {
        stop: "history-showcase:0",
        label: "Showcase",
        accessibleLabel: "Showcase: Tempo",
        detail: { type: "history-showcase", version: 0 },
      },
    },
  ],
  close: "Close",
};

async function mount(shown: StatsHistoryModel) {
  const element = document.createElement("mc-stats-history");
  element.model = shown;
  document.body.append(element);
  await element.updateComplete;
  const said: StatsEventDetail[] = [];
  element.addEventListener("mc-player-stats", (event) => said.push(event.detail));
  const at = (stop: string) => element.shadowRoot!.querySelector<HTMLElement>(`[data-stop="${stop}"]`)!;
  return { root: element.shadowRoot!, said, at };
}
afterEach(() => document.body.replaceChildren());

it("says the other answer, a version's Showcase, a card to read, and Close", async () => {
  const t = await mount(model);
  t.at("history-keep").click();
  t.at("history-showcase:0").click();
  t.root.querySelector<HTMLElement>("mc-stats-card")!.click();
  t.at("history-close").click();
  t.root.querySelector("mc-dialog")!.dispatchEvent(new CustomEvent("mc-dialog-dismiss"));
  expect(t.said).toEqual([
    { type: "history-keep", keep: false },
    { type: "history-showcase", version: 0 },
    { type: "card", cardId: "x" },
    { type: "history-close" },
    { type: "history-close" },
  ]);
});

it("heads only the side that has cards", async () => {
  const t = await mount(model);
  expect([...t.root.querySelectorAll("h4")].map((h) => h.textContent)).toEqual(["Cards in"]);
});

it("reads a failure out, and nothing else as one", async () => {
  const failed = await mount({ ...model, failed: true, notes: ["Scope", "Not saved."] });
  expect([...failed.root.querySelectorAll('[role="alert"]')].map((p) => p.textContent)).toEqual(["Not saved."]);
  const fine = await mount(model);
  expect(fine.root.querySelector('[role="alert"]')).toBeNull();
});
