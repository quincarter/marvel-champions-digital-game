import { describe, expect, it } from "vitest";
import type { RewindView } from "./campaign-rewind-model.js";
import { lostIssueModelOf, type LostIssueInput } from "./lost-issue-model.js";

const VIEW: RewindView = {
  campaignLost: false,
  issueNumber: 3,
  keptSummary: "",
  gone: [],
  replaySeed: 7,
  logChanged: false,
  keepLog: false,
  keptMarks: [],
};

const modelOf = (view: Partial<RewindView>, input: Partial<LostIssueInput> = {}) =>
  lostIssueModelOf({
    view: { ...VIEW, ...view },
    picture: { src: "villain.webp" },
    speaker: "Taskmaster",
    taunt: "Again.",
    campaignLost: null,
    seats: 1,
    hasMap: true,
    glyph: undefined,
    ...input,
  });

const waysOf = (model: ReturnType<typeof modelOf>): string[] =>
  [model.primary, ...model.pair, ...model.more].map((button) => button.type);

describe("lostIssueModelOf", () => {
  it("offers the drawn choices, the lost game's own hands and its result", () => {
    const model = modelOf({});
    expect(waysOf(model)).toEqual(["again", "edit-decks", "map", "same-hands", "result"]);
    expect(model.kept).toBe("Everything from issues #1 to #2 is kept.");
    expect(model.pair.map((button) => button.label)).toEqual(["Edit deck", "Back to the map"]);
  });

  it("speaks of every deck at a table of several heroes", () => {
    const model = modelOf({}, { seats: 2 });
    expect(model.pair[0]!.label).toBe("Edit decks");
    expect(model.next).toContain("your decks");
  });

  it("names what the log kept: nothing yet, one issue, or a log this defeat wrote in", () => {
    expect(modelOf({ issueNumber: 1 }).kept).toContain("nothing to lose yet");
    expect(modelOf({ issueNumber: 2 }).kept).toBe("Everything from issue #1 is kept.");
    expect(modelOf({ issueNumber: 1, logChanged: true }).kept).toBe(
      "This defeat changed the campaign log, and that stays.",
    );
    expect(modelOf({ logChanged: true }).kept).toMatch(/#1 to #2 is kept\. This defeat changed/);
  });

  it("offers no same hands without the lost game's seed, and no map a campaign does not have", () => {
    const model = modelOf({ replaySeed: null }, { hasMap: false });
    expect(waysOf(model)).toEqual(["again", "edit-decks", "map", "result"]);
    expect(model.pair[1]!.label).toBe("Back to the campaign");
  });

  it("sends a box that keeps its log back to Campaign Setup", () => {
    const model = modelOf({ keepLog: true });
    expect(model.primary).toEqual({ type: "again", label: "Back to Campaign Setup" });
    expect(model.next).toContain("choose a scenario again");
  });

  it("has no rewind once the whole campaign is lost, in the box's own words where it has them", () => {
    const words = { headline: "The end", line: "Red Skull rules." };
    const model = modelOf({ campaignLost: true }, { campaignLost: words });
    expect(waysOf(model)).toEqual(["saga", "result"]);
    expect([model.headline, model.kept]).toEqual([words.headline, words.line]);
    expect(modelOf({ campaignLost: true }).headline).not.toBe("");
  });
});
