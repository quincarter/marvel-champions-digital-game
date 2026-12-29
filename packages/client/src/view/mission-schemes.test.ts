import { beforeAll, describe, expect, it } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { boardModel, type BoardModel } from "./board-model.js";
import { withMissionsAmongSchemes } from "./mission-schemes.js";
import { startedRhinoGame, withMission } from "./wave8-fixture.js";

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

  it("drops an area with nothing but its mission, and has nothing more to move after that", () => {
    const [area] = model.scenarioPlayAreas;
    const alone = { ...model, scenarioPlayAreas: [{ ...area!, cards: area!.cards.slice(0, 1) }] };
    const among = withMissionsAmongSchemes(alone);
    expect(among.scenarioPlayAreas).toEqual([]);
    expect(withMissionsAmongSchemes(among)).toBe(among);
  });

  it("leaves a neutral area as it is", () => {
    const neutral = {
      ...model,
      scenarioPlayAreas: model.scenarioPlayAreas.map((area) => ({ ...area, neutral: true })),
    };
    expect(withMissionsAmongSchemes(neutral as BoardModel)).toBe(neutral);
  });
});
