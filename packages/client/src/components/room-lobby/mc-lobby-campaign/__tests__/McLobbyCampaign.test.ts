// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it } from "vitest";
import "../mc-lobby-campaign.js";
import type { McLobbyCampaign } from "../McLobbyCampaign.js";
import type { LobbyCampaignModel } from "../mc-lobby-campaign.types.js";
import type { LobbyEvent } from "../../room-lobby.types.js";

afterEach(() => document.body.replaceChildren());

const MODEL: LobbyCampaignModel = {
  heading: "CAMPAIGN",
  name: "Mutants",
  issue: "Next: Rise of the Mutants",
  heroes: "Heroes: Storm, Cyclops",
  buttons: [
    { stop: "campaign-log", label: "Campaign log", kind: "secondary", command: { type: "campaign", what: "log" } },
    {
      stop: "campaign-stop",
      label: "Stop the campaign",
      kind: "secondary",
      command: { type: "campaign", what: "stop" },
    },
  ],
};

async function mount(model: LobbyCampaignModel | null): Promise<McLobbyCampaign> {
  const element = document.createElement("mc-lobby-campaign") as McLobbyCampaign;
  element.model = model;
  document.body.append(element);
  await element.updateComplete;
  for (const child of element.shadowRoot!.querySelectorAll<HTMLElement & { updateComplete?: Promise<unknown> }>("*")) {
    await child.updateComplete;
  }
  return element;
}

describe("mc-lobby-campaign", () => {
  it("draws nothing without a model", async () => {
    const element = await mount(null);
    expect(element.shadowRoot!.querySelector(".banner")).toBeNull();
  });

  it("shows the run's name, issue and heroes, and a button for each command", async () => {
    const element = await mount(MODEL);
    const root = element.shadowRoot!;
    expect(root.querySelector(".name")?.textContent).toBe("Mutants");
    expect(root.querySelector(".issue")?.textContent).toBe("Next: Rise of the Mutants");
    expect(root.querySelector(".heroes")?.textContent).toBe("Heroes: Storm, Cyclops");
    expect(root.querySelectorAll("mc-lobby-button")).toHaveLength(2);
  });

  it("leaves the issue line and the buttons out when there are none", async () => {
    const element = await mount({ ...MODEL, issue: null, buttons: [] });
    const root = element.shadowRoot!;
    expect(root.querySelector(".issue")).toBeNull();
    expect(root.querySelector(".buttons")).toBeNull();
  });

  it("says the command of a pressed button as one mc-room-lobby event", async () => {
    const element = await mount(MODEL);
    const seen: LobbyEvent[] = [];
    element.addEventListener("mc-room-lobby", (event) => seen.push(event.detail));
    const buttons = element.shadowRoot!.querySelectorAll("mc-lobby-button");
    buttons[0]!.dispatchEvent(
      new CustomEvent("mc-pressed", {
        detail: { action: MODEL.buttons[0]!.command, hold: false },
        bubbles: true,
        composed: true,
      }),
    );
    expect(seen).toEqual([{ type: "campaign", what: "log" }]);
  });

  it("says who is holding the between-scenarios step up, and nothing without one", async () => {
    const holding = await mount({ ...MODEL, holdingUp: "Waiting on Storm between scenarios." });
    expect(holding.shadowRoot!.querySelector(".holding")?.textContent).toBe("Waiting on Storm between scenarios.");
    document.body.replaceChildren();
    const quiet = await mount(MODEL);
    expect(quiet.shadowRoot!.querySelector(".holding")).toBeNull();
  });
});
