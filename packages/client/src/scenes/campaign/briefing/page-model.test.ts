// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { newBriefingState, type BriefingState } from "./context.js";
import type { BriefingHints } from "./hints.js";
import { pageModelOf } from "./page-model.js";

const frame = { phone: false, width: 1024, topBar: 60 };
const shape = vi.fn();

vi.mock("../../../ui/campaign-chrome.js", () => ({
  campaignFrame: () => frame,
  campaignCoverPicture: () => null,
  villainPicture: () => null,
}));
vi.mock("./view-of.js", () => ({ briefingViewFor: () => null }));
vi.mock("./speaker-model.js", () => ({ speakerModelOf: () => ({ text: "speaker" }) }));
vi.mock("./sections/sections-model.js", () => ({
  NO_SECTIONS: { scheme: null, mission: null, shield: null, easier: null, modes: [] },
  poolModelOf: () => null,
  sectionsModelOf: () => ({ scheme: null, mission: null, shield: null, easier: { on: false }, modes: [] }),
}));
vi.mock("./calls/call-model.js", () => ({
  callShapeOf: (...args: unknown[]) => shape(...args),
  isGenreSetPick: () => false,
  callModelOf: () => ({ key: "k" }),
}));
vi.mock("./chrome-model.js", () => ({
  artOf: () => ({ picture: null, paneGround: "#000" }),
  bottomModelOf: () => ({ actionBar: {}, strip: null, error: null }),
  seatPickerOf: () => null,
  topBarOf: () => ({}),
}));

const leases = {} as PictureLeases;
const hints = { glyph: () => null } as unknown as BriefingHints;
const scene = {} as Phaser.Scene;

function state(pending: boolean): BriefingState {
  return {
    ...newBriefingState({ runId: "run" }, false),
    record: { campaignId: "mut_gen", seats: [] } as never,
    pending: pending ? ({ seatNumber: 1 } as never) : null,
  };
}

const modelOf = (s: BriefingState) => pageModelOf({ scene, state: s, leases, hints, deckProblems: () => new Map() })!;

beforeEach(() => {
  frame.phone = false;
  shape.mockReset().mockReturnValue({ seatCall: false, ownsScroll: false });
});

describe("the Briefing page model", () => {
  it("is null before the run is loaded", () => {
    const s = { ...state(false), record: null };
    expect(pageModelOf({ scene, state: s, leases, hints, deckProblems: () => new Map() })).toBeNull();
  });

  it("shows the story, the sections and no call when nothing is pending", () => {
    const m = modelOf(state(false));
    expect(m.plan).toEqual({ hasPool: false, seatCall: false, callOwnsScroll: false });
    expect(m.speaker).not.toBeNull();
    expect(m.sections.easier).not.toBeNull();
    expect(m.call).toBeNull();
  });

  it("a seat call on a phone takes the page: no speaker and no sections", () => {
    frame.phone = true;
    shape.mockReturnValue({ seatCall: true, ownsScroll: false });
    const m = modelOf(state(true));
    expect(m.plan.seatCall).toBe(true);
    expect(m.plan.callOwnsScroll).toBe(false);
    expect(m.speaker).toBeNull();
    expect(m.sections.easier).toBeNull();
    expect(m.call).not.toBeNull();
    expect(shape).toHaveBeenCalledWith(expect.anything(), expect.anything(), true);
  });

  it("a call that scrolls itself is a seat call wherever the window is, and owns the scroll", () => {
    shape.mockReturnValue({ seatCall: false, ownsScroll: true });
    const m = modelOf(state(true));
    expect(m.plan).toMatchObject({ seatCall: true, callOwnsScroll: true });
    expect(m.speaker).toBeNull();
  });

  it("says Composing while no question is pending and the issue is composing", () => {
    const s = { ...state(false), composing: true };
    expect(modelOf(s).composing).toBe("Composing this issue…");
    expect(modelOf({ ...state(true), composing: true }).composing).toBeNull();
  });
});
