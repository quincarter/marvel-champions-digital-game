// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PictureLeases } from "../../../../dom/picture-leases.js";
import type { BriefingView } from "../../../../view/campaign-briefing-model.js";
import { newBriefingState, type BriefingState } from "../context.js";
import { NO_SECTIONS, sectionsModelOf } from "./sections-model.js";

let launch: () => unknown = () => ({ scenarioId: "rhino" });
let launches = 0;
vi.mock("../../../../session.js", () => ({
  campaignService: () => ({
    launchConfig: () => {
      launches += 1;
      return launch();
    },
  }),
}));
vi.mock("../../../../view/campaign-easier-start-model.js", () => ({ easierStartBriefingOf: () => ({ on: true }) }));
vi.mock("../../../../view/campaign-modes-model.js", () => ({
  issueModeRowsOf: () => [{ id: "expert", name: "Difficulty", meta: "", state: {}, chips: [] }],
}));

const leases = { image: () => ({ src: null }) } as unknown as PictureLeases;
const view = { sideScheme: null, missions: null, shield: null } as unknown as BriefingView;

function state(over: Partial<BriefingState> = {}, attempt = true): BriefingState {
  return {
    ...newBriefingState({ runId: "run" }, false),
    record: { campaignId: "mut_gen", attempt: attempt ? {} : null, issueModes: {} } as never,
    ...over,
  };
}

beforeEach(() => {
  launches = 0;
  launch = () => ({ scenarioId: "rhino" });
});

describe("the Briefing's issue sections", () => {
  it("has none before a record or a composed view exists", () => {
    expect(sectionsModelOf(state({ record: null }), view, leases, false)).toBe(NO_SECTIONS);
    expect(sectionsModelOf(state(), null, leases, false)).toBe(NO_SECTIONS);
  });

  it("offers the easier start and the modes of the game the composed issue would launch", () => {
    const sections = sectionsModelOf(state(), view, leases, false);
    expect(sections.easier).toEqual({ on: true });
    expect(sections.modes).toHaveLength(1);
  });

  it("has no modes for a game already on the table, which keeps the modes it was composed under", () => {
    const sections = sectionsModelOf(state({ inProgress: true }), view, leases, false);
    expect(sections.modes).toEqual([]);
    expect(sections.easier).toEqual({ on: true });
  });

  it("has neither the easier start nor the modes when the issue cannot be launched", () => {
    launch = () => {
      throw new Error("not launchable");
    };
    const sections = sectionsModelOf(state(), view, leases, false);
    expect(sections.easier).toBeNull();
    expect(sections.modes).toEqual([]);
  });

  it("has neither before an attempt is composed", () => {
    const sections = sectionsModelOf(state({}, false), view, leases, false);
    expect(sections.easier).toBeNull();
    expect(sections.modes).toEqual([]);
    expect(launches).toBe(0);
  });
});
