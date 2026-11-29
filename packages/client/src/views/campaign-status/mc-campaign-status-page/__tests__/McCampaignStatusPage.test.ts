// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, wordsOf } from "../../../../components/campaign/test-support.js";
import type {
  CampaignStatusEvent,
  CampaignStatusPageModel,
} from "../../../../components/campaign-status/campaign-status.types.js";
import "../mc-campaign-status-page.js";

afterEach(() => document.body.replaceChildren());

const model: CampaignStatusPageModel = {
  phone: false,
  bar: { backLabel: "◂ Back", backName: "Back", title: "Edit deck", backGlyph: null },
  message: "Loading…",
  busy: true,
  retryLabel: null,
};

const stops = (el: Element): string[] =>
  findAll(el, "[data-stop]")
    .map((node) => node.getAttribute("data-stop") ?? "")
    .sort();

describe("mc-campaign-status-page", () => {
  it("says a wait as a status with the bar's Back as its one stop", async () => {
    const el = await mount("mc-campaign-status-page", { model });
    expect(wordsOf(el)).toContain("Loading…");
    expect(findAll(el, "[role]").map((node) => node.getAttribute("role"))).toContain("status");
    expect(stops(el)).toEqual(["back"]);
  });

  it("says a failure as an alert and offers one retry that raises one typed event", async () => {
    const el = await mount("mc-campaign-status-page", {
      model: { ...model, busy: false, message: "Could not open this campaign.", retryLabel: "Try again" },
    });
    expect(findAll(el, "[role]").map((node) => node.getAttribute("role"))).toContain("alert");
    expect(stops(el)).toEqual(["back", "retry"]);
    const seen: CampaignStatusEvent[] = [];
    el.addEventListener("mc-campaign-status", (event) => seen.push((event as CustomEvent<CampaignStatusEvent>).detail));
    findAll(el, "[data-stop='retry']")[0]!.click();
    expect(seen).toEqual([{ type: "retry" }]);
  });

  it("reflects the phone arrangement", async () => {
    const el = await mount("mc-campaign-status-page", { model: { ...model, phone: true } });
    expect(el.hasAttribute("phone")).toBe(true);
  });
});
