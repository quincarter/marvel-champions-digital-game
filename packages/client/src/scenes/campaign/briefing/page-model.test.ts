// @vitest-environment happy-dom
import { missionDifferencesIn } from "../../mission-guide/page-model.js";
import { issueGuideDataOf } from "./guide-data.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { newBriefingState, type BriefingState } from "./context.js";
import type { BriefingHints } from "./hints.js";
import { pageModelOf } from "./page-model.js";
import { useEnglish, useSpanish } from "../../../i18n/test-language.js";
import { loadCardText } from "../../../view/card-text.js";
import { count, list, newRun, play } from "../../../view/campaign-moment/run-log.test-helper.js";
import { campaignDefinitionOf } from "@mc/cards";

const frame = { phone: false, width: 1024, topBar: 60 };
const shape = vi.fn();

vi.mock("../../../ui/campaign-chrome.js", () => ({
  campaignFrame: () => frame,
  campaignCoverPicture: () => null,
  villainPicture: () => null,
}));
const viewFor = vi.fn();
vi.mock("./view-of.js", () => ({ briefingViewFor: () => viewFor() }));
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

// The moment's pictures: nothing is leased in these tests.
vi.mock("./pictures.js", () => ({ cardPicture: () => ({ src: null }), heroFace: () => null }));

const leases = {} as PictureLeases;
const hints = { glyph: () => null } as unknown as BriefingHints;

function state(pending: boolean): BriefingState {
  return {
    ...newBriefingState({ runId: "run" }, false),
    record: { campaignId: "mut_gen", seats: [] } as never,
    pending: pending ? ({ seatNumber: 1 } as never) : null,
  };
}

const modelOf = (s: BriefingState) =>
  pageModelOf({ frame: frame as never, state: s, leases, hints, deckProblems: () => new Map() })!;

beforeEach(() => {
  frame.phone = false;
  shape.mockReset().mockReturnValue({ seatCall: false, ownsScroll: false });
  viewFor.mockReset().mockReturnValue(null);
});

describe("the Briefing page model", () => {
  it("is null before the run is loaded", () => {
    const s = { ...state(false), record: null };
    expect(pageModelOf({ frame: frame as never, state: s, leases, hints, deckProblems: () => new Map() })).toBeNull();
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

/** A Galaxy's Most Wanted run at Ronan, its issue composed. */
function ronan(over: object = {}, pending = false): BriefingState {
  return {
    ...state(pending),
    definition: campaignDefinitionOf("gmw")!,
    record: {
      id: "run-1",
      campaignId: "gmw",
      seats: [{}, {}],
      shared: {},
      hidden: {},
      position: { nextNodeId: "ronan-the-accuser" },
      attempt: { nodeId: "ronan-the-accuser", input: { instructions: [{ instructionId: "setup" }] } },
      modes: { campaign: { campaignId: "gmw" } },
      issueModes: {},
      ...over,
    } as never,
  };
}
const points = (s: BriefingState) => modelOf(s).differences?.points ?? [];
const words = (s: BriefingState) =>
  points(s)
    .flatMap((point) => [point.text, ...point.items])
    .join(" ");

describe("what's different, on the Briefing", () => {
  it("follows the run's modes and the issue's own", () => {
    expect(points(ronan()).map((point) => point.id)).toEqual(["ronan-stone", "ronan-extras"]);
    expect(words(ronan({ issueModes: { campaign: { campaignId: "gmw", expertCampaign: true } } }))).toContain(
      "1 more threat per player",
    );
    const both = words(ronan({ modes: { campaign: { campaignId: "gmw", balanced: true, expertCampaign: true } } }));
    expect(both).toContain("starts with only 1 threat per player");
    expect(both).not.toContain("1 more threat");
    expect(both).not.toContain("no starting threat");
  });

  it("follows the Balanced toggles the run keeps", () => {
    const modes = { campaign: { campaignId: "gmw", balanced: true } };
    expect(words(ronan({ modes }))).toContain("You may also start Kree Supremacy");
    const hidden = { balancedKreeSupremacy: { kind: "flag", value: true } };
    const toggled = words(ronan({ modes, hidden }));
    expect(toggled).toContain("Kree Supremacy is shuffled");
    expect(toggled).toContain("no starting threat");
  });

  it("tells how the villain picked for the scenario fights, and no other", () => {
    const node = "art-museum-heist";
    const heist = ronan({
      campaignId: "fne",
      shared: { [`villain.${node}`]: { kind: "choice", option: "electro" } },
      position: { nextNodeId: node },
      attempt: { nodeId: node, input: { instructions: [{ instructionId: "setup" }] } },
      modes: { campaign: { campaignId: "fne" } },
    });
    const shown = points({ ...heist, definition: campaignDefinitionOf("fne")! }).map((point) => point.id);
    expect(shown).toEqual(["art-pieces", "art-electro", "art-stakes"]);
    // What an earlier scenario left, as the composed game carries it.
    const instructions = [{ instructionId: "mc60.setup.environment.the-getaway.failed" }];
    const later = { ...heist, record: { ...heist.record, attempt: { nodeId: node, input: { instructions } } } };
    const carried = points({ ...later, definition: campaignDefinitionOf("fne")! } as unknown as typeof heist).at(-1)!;
    expect(carried.items.join(" ")).toContain("The Getaway, failed:");
    // The Mission guide opened from here says the same.
    const record = later.record as never;
    const guide = missionDifferencesIn(issueGuideDataOf(campaignDefinitionOf("fne")!, record)!);
    expect(guide).toEqual(points({ ...later, definition: campaignDefinitionOf("fne")! } as unknown as typeof heist));
  });

  it("starts open on a wide screen, closed on a phone or under a question", () => {
    expect(modelOf(ronan()).differences).toMatchObject({ key: "run-1:ronan-the-accuser", startOpen: true });
    expect(modelOf(ronan({}, true)).differences!.startOpen).toBe(false);
    frame.phone = true;
    expect(modelOf(ronan()).differences!.startOpen).toBe(false);
  });

  it("waits for the issue to compose or ask, and is hidden during a seat call", () => {
    expect(modelOf(ronan({ attempt: undefined })).differences).toBeNull();
    expect(modelOf(ronan({ attempt: undefined }, true)).differences).not.toBeNull();
    shape.mockReturnValue({ seatCall: true, ownsScroll: false });
    expect(modelOf(ronan({}, true)).differences).toBeNull();
  });

  it("says setup is done when the issue opens, unless the issue has no instruction at all", () => {
    viewFor.mockReturnValue({ handled: [], decks: [], pool: null, deckNote: undefined });
    expect(modelOf(ronan()).handled.none).toBe("The campaign's setup is done for you when the issue opens.");
    expect(
      modelOf(ronan({ attempt: { nodeId: "ronan-the-accuser", input: { instructions: [] } } })).handled.none,
    ).toBeUndefined();
    useSpanish();
    expect(modelOf(ronan()).handled.none).toBe("La preparación de la campaña se hace sola al abrir el número.");
    useEnglish();
  });
});

describe("the campaign's moment, on the Briefing", () => {
  /** A Mutant Genesis run at Master Mold: Jubilee and Rictor free. */
  function wall(over: Partial<BriefingState> = {}): BriefingState {
    const definition = campaignDefinitionOf("mut_gen")!;
    const one = play(definition, newRun(definition, ["colossus", "shadowcat"]), "won");
    const two = play(definition, one, "won", [
      ["mc32.s2.victory.jubilee", "jubilee", { kind: "flag", value: true }],
      ["mc32.s2.victory.captives", "captives", list("32089")],
    ]);
    const record = { ...two, modes: { campaign: { campaignId: "mut_gen" } }, issueModes: {} };
    return { ...state(false), definition, record: record as never, ...over };
  }
  const moment = (s: BriefingState) => modelOf(s).moment ?? null;

  it("stands from the first draw, its entrance held until the issue composes or asks", () => {
    expect(moment(wall())).toMatchObject({ kind: "wanted", held: true });
    expect(moment(wall({ composing: true }))).toMatchObject({ held: true });
  });

  it("stays while an answered question composes, and plays once composed, asked or failed", () => {
    const asked = wall({ pending: { seatNumber: 1 } as never });
    expect(moment(asked)).toMatchObject({ held: false });
    expect(moment({ ...asked, pending: null, composing: true })).not.toBeNull();
    const composed = wall();
    const attempt = { nodeId: "master-mold", input: { instructions: [] } };
    expect(moment({ ...composed, record: { ...composed.record!, attempt } as never })).toMatchObject({ held: false });
    expect(moment(wall({ composeFailed: true }))).toMatchObject({ held: false });
  });

  it("leaves the column to a seat call", () => {
    shape.mockReturnValue({ seatCall: true, ownsScroll: false });
    expect(moment(wall({ pending: { seatNumber: 1 } as never }))).toBeNull();
  });

  it("is absent where the log has nothing to show", () => {
    const fresh = wall();
    const record = { ...fresh.record!, history: [], shared: { morlocksSaved: count(1) } };
    expect(moment({ ...fresh, record: record as never })).toBeNull();
  });

  it("names the mutants as the Spanish cards print them", async () => {
    useSpanish();
    try {
      await loadCardText("es");
      const m = moment(wall());
      expect(m?.kind === "wanted" && m.posters.map((poster) => poster.name)).toEqual([
        "Júbilo",
        "Rictor",
        "Bum Bum",
        "Bala de Cañón",
        "Loba Venenosa",
      ]);
    } finally {
      useEnglish();
    }
  });
});
