import { beforeAll, describe, expect, it } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { restingLayoutOptions } from "./board-layout-options.js";
import { boardModel, type BoardModel } from "./board-model.js";
import { schemesWithStrip, withMissionsAmongSchemes } from "./mission-schemes.js";
import { openGroupOf } from "./open-group.js";
import type { StripPlace } from "./scenario-strip.js";
import { startedRhinoGame, withMission } from "./wave8-fixture.js";

const box = { x: 0, y: 0, width: 400, height: 100 };
const place = (folded: boolean): StripPlace => ({ schemes: box, strip: box, folded, beside: false });
const nothing = { evidence: null, referenceCards: [] };

describe("withMissionsAmongSchemes", () => {
  let model: BoardModel;
  let mission: string;
  beforeAll(async () => {
    const fixture = withMission(await startedRhinoGame());
    mission = fixture.mission;
    model = boardModel(fixture.state, fixture.me, POOL_DEPS);
  }, 30_000);

  it("lays the mission after the side schemes, and leaves who is there in the area", () => {
    const among = withMissionsAmongSchemes(model);
    const laid = among.sideSchemes.at(-1)!;
    expect(laid.instanceId).toBe(mission);
    expect(laid.threat).toBe(5);
    expect(laid.areaLabel).toBeTruthy();
    const [area] = among.scenarioPlayAreas;
    const others = model.scenarioPlayAreas[0]!.cards.filter((card) => card.instanceId !== mission);
    expect(area!.cards).toEqual(others);
    expect(area!.count).toBe(others.length);
  });

  it("makes the side schemes a group to open out, though it is the only one", () => {
    expect(model.sideSchemes).toEqual([]);
    expect(openGroupOf(model, "schemes")).toEqual({ group: "schemes", sideways: true });
  });

  it("drops an area with nothing but its mission, and has nothing more to move after that", () => {
    const [area] = model.scenarioPlayAreas;
    const alone = { ...model, scenarioPlayAreas: [{ ...area!, cards: area!.cards.slice(0, 1) }] };
    const among = withMissionsAmongSchemes(alone);
    expect(among.scenarioPlayAreas).toEqual([]);
    expect(withMissionsAmongSchemes(among)).toBe(among);
  });

  it("moves out of a strip that would fold, which says that who is left is at the mission", () => {
    const { model: laid, laid: strip } = schemesWithStrip(model, nothing, (table) => place(table === model));
    expect(laid.sideSchemes.at(-1)!.instanceId).toBe(mission);
    expect(strip!.place.folded).toBe(false);
    expect([...strip!.strip.headings.values()]).toEqual(["AT MISSION"]);
    expect(strip!.strip.items.some((item) => item.kind === "scheme")).toBe(false);
  });

  it("stays in a strip with room for its picture", () => {
    const { model: laid, laid: strip } = schemesWithStrip(model, nothing, () => place(false));
    expect(laid).toBe(model);
    expect([...strip!.strip.headings.values()]).toEqual(["MISSION"]);
    expect(strip!.strip.items.some((item) => item.kind === "scheme")).toBe(true);
  });

  it("leaves no strip when it was the only thing there", () => {
    const [area] = model.scenarioPlayAreas;
    const alone = { ...model, scenarioPlayAreas: [{ ...area!, cards: area!.cards.slice(0, 1) }] };
    const { model: laid, laid: strip } = schemesWithStrip(alone, nothing, () => place(true));
    expect(laid.sideSchemes.at(-1)!.instanceId).toBe(mission);
    expect(strip).toBeNull();
  });

  it("counts as a side scheme for a layout that asks which places fit beside them, and its chip as who is there", () => {
    const { villainRow } = restingLayoutOptions({ model, chromeExtra: 0, storyRow: 0, cardScale: 1 });
    expect(villainRow).toMatchObject({ sides: model.sideSchemes.length + 1, chips: 1 });
  });

  it("leaves a neutral area as it is", () => {
    const neutral = {
      ...model,
      scenarioPlayAreas: model.scenarioPlayAreas.map((area) => ({ ...area, neutral: true })),
    };
    expect(withMissionsAmongSchemes(neutral as BoardModel)).toBe(neutral);
  });
});
