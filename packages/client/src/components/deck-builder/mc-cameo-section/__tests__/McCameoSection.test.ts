// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { builderEvents, inner, mount, press, stop, stopKeys } from "../../shared/test-support.js";
import "../mc-cameo-section.js";
import type { McCameoSection } from "../McCameoSection.js";
import type { CameoSectionModel } from "../mc-cameo-section.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<CameoSectionModel> = {}): CameoSectionModel => ({
  label: "Cameo's ally",
  ally: { cardId: "01002", name: "Black Cat", hero: "Spider-Man", picture: { src: null }, need: null },
  noneText: "None chosen yet.",
  chooseLabel: "Change ally",
  clearLabel: "Clear",
  note: "Only a plan.",
  ...over,
});

describe("mc-cameo-section", () => {
  it("shows the planned ally with its hero and the note, and offers to change or clear it", async () => {
    const el = await mount<McCameoSection>("mc-cameo-section", { model: model() });
    expect(inner(el, ".name")!.textContent).toBe("Black Cat");
    expect(inner(el, ".hero")!.textContent).toBe("Spider-Man");
    expect(inner(el, ".note")!.textContent).toBe("Only a plan.");
    expect(stopKeys(el)).toEqual(["cameo-ally", "cameo-choose", "cameo-clear"]);
    const events = builderEvents(el);
    press(stop(el, "cameo-ally"));
    press(stop(el, "cameo-choose"));
    press(stop(el, "cameo-clear"));
    expect(events).toEqual([{ type: "open", cardId: "01002" }, { type: "cameo-choose" }, { type: "cameo-clear" }]);
  });

  it("says in words what the planned ally lacks here, only when it lacks something", async () => {
    const quiet = await mount<McCameoSection>("mc-cameo-section", { model: model() });
    expect(inner(quiet, ".need")).toBeNull();
    const ally = { ...model().ally!, need: "Not in this deck: X-23" };
    const el = await mount<McCameoSection>("mc-cameo-section", { model: model({ ally }) });
    expect(inner(el, ".need")!.textContent).toBe("Not in this deck: X-23");
  });

  it("says none is chosen and offers only the choice", async () => {
    const el = await mount<McCameoSection>("mc-cameo-section", { model: model({ ally: null }) });
    expect(inner(el, ".none")!.textContent).toBe("None chosen yet.");
    expect(inner(el, "mc-card-art")).toBeNull();
    expect(stopKeys(el)).toEqual(["cameo-choose"]);
  });
});
