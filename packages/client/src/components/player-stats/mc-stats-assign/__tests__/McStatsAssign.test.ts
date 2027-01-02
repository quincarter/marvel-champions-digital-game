// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-stats-assign.js";
import type { StatsEventDetail } from "../../shared/stats-events.types.js";
import type { McStatsAssign } from "../McStatsAssign.js";
import type { StatsAssignModel } from "../mc-stats-assign.types.js";

const picking: StatsAssignModel = {
  heading: "These games belong to a deck",
  intro: "Loose: 2 games",
  choices: [{ deckKey: "custom:d1", label: "Tempo · Justice" }],
  confirm: null,
  cancel: "Cancel",
};
const asking: StatsAssignModel = {
  ...picking,
  choices: [],
  confirm: { text: "Count 2 games?", note: null, label: "Add the games", back: "Back", from: "loose:a:" },
};

async function mount(model: StatsAssignModel) {
  const element = document.createElement("mc-stats-assign");
  element.model = model;
  document.body.append(element);
  await element.updateComplete;
  const said: StatsEventDetail[] = [];
  element.addEventListener("mc-player-stats", (event) => said.push(event.detail));
  const press = (stop: string) => element.shadowRoot!.querySelector<HTMLElement>(`[data-stop="${stop}"]`)!.click();
  return { element, said, press };
}

afterEach(() => document.body.replaceChildren());

describe("mc-stats-assign", () => {
  it("picks a deck, or cancels by its button or the scrim", async () => {
    const t = await mount(picking);
    t.press("assign-to:custom:d1");
    t.press("assign:cancel");
    t.element.shadowRoot!.querySelector("mc-dialog")!.dispatchEvent(new CustomEvent("mc-dialog-dismiss"));
    expect(t.said).toEqual([
      { type: "assign-pick", deckKey: "custom:d1" },
      { type: "assign-cancel" },
      { type: "assign-cancel" },
    ]);
  });

  it("lets a long deck name wrap onto as many lines as it needs", async () => {
    const t = await mount(picking);
    const choice = t.element.shadowRoot!.querySelector('[data-stop="assign-to:custom:d1"]')!;
    expect(choice.hasAttribute("wrap") && choice.hasAttribute("grow")).toBe(true);
  });

  it("asks before moving, with a way back to the list", async () => {
    const t = await mount(asking);
    expect(t.element.shadowRoot!.textContent).toContain("Count 2 games?");
    t.press("assign:back");
    t.press("assign:confirm");
    expect(t.said).toEqual([{ type: "assign", deckKey: "loose:a:" }, { type: "assign-confirm" }]);
  });
});

test("a choice that could not be saved or undone is read out (#1827)", async () => {
  const element = document.createElement("mc-stats-assign") as McStatsAssign;
  const base = { heading: "h", intro: "moved", choices: [], cancel: "Close" };
  const confirm = { text: "Count?", note: "Not saved.", label: "Yes", back: "Back", from: "loose:a:" };
  document.body.append(element);
  const alert = async (model: McStatsAssign["model"]): Promise<string | undefined> => {
    element.model = model;
    await element.updateComplete;
    return element.renderRoot.querySelector('[role="alert"]')?.textContent?.trim();
  };
  expect(await alert({ ...base, confirm })).toBeUndefined();
  expect(await alert({ ...base, failed: true, confirm })).toBe("Not saved.");
  expect(await alert({ ...base, failed: true, confirm: null })).toBe("moved");
  element.remove();
});
