// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { newBriefingState, type BriefingState } from "./context.js";
import { bottomModelOf, topBarOf } from "./chrome-model.js";

// The campaign chrome draws with Phaser; the bottom bar needs none of it.
vi.mock("../../../ui/campaign-chrome.js", () => ({
  campaignCoverPicture: () => null,
  villainPicture: () => null,
}));

const record = (attempt: boolean): CampaignRecord =>
  ({ campaignId: "mut_gen", seats: [], position: { nextNodeId: null }, attempt: attempt ? {} : null }) as never;

function state(over: Partial<BriefingState> = {}): BriefingState {
  return { ...newBriefingState({ runId: "run" }, false), issueNumber: 3, ...over };
}

const bottom = (s: BriefingState, r: CampaignRecord, problems = new Map<number, string>(), phone = false) =>
  bottomModelOf({ ...s, record: r }, r, problems, null, phone);

describe("the Briefing's bottom bar", () => {
  it("opens only a composed issue with nothing pending, composing, starting, toggling or blocked", () => {
    expect(bottom(state(), record(true)).actionBar.canOpen).toBe(true);
    expect(bottom(state(), record(false)).actionBar.canOpen).toBe(false);
    for (const over of [
      { pending: {} as never },
      { composing: true },
      { starting: true },
      { toggling: true },
      { editing: true },
    ] as const) {
      expect(bottom(state(over), record(true)).actionBar.canOpen, JSON.stringify(Object.keys(over))).toBe(false);
    }
    expect(bottom(state(), record(true), new Map([[1, "bad"]])).actionBar.canOpen).toBe(false);
  });

  it("words the button Opening, Fix a deck, Continue, then Open, in that order of precedence", () => {
    const blocked = new Map([[1, "Too many copies"]]);
    expect(bottom(state({ starting: true }), record(true), blocked).actionBar.openLabel).toBe("OPENING…");
    expect(bottom(state({ inProgress: true }), record(true), blocked).actionBar.openLabel).toBe("FIX A DECK FIRST");
    expect(bottom(state({ inProgress: true }), record(true)).actionBar.openLabel).toBe("CONTINUE ISSUE #3 ▸");
    expect(bottom(state(), record(true)).actionBar.openLabel).toBe("OPEN ISSUE #3 ▸");
    // Without a composed attempt a deck problem does not block: nothing has been dealt yet.
    expect(bottom(state(), record(false), blocked).actionBar.openLabel).toBe("OPEN ISSUE #3 ▸");
  });

  it("shows the watch toggle only with no reason to wait, no chooser and no game on the table", () => {
    const on = bottom(state({ watchable: true }), record(true)).actionBar.watch;
    expect(on).toEqual({ label: "Let people watch this game", on: true });
    expect(bottom(state(), record(true)).actionBar.watch?.on).toBe(false);
    expect(bottom(state({ inProgress: true }), record(true)).actionBar.watch).toBeNull();
    expect(bottom(state({ seatPicker: true }), record(true)).actionBar.watch).toBeNull();
    // A deck problem is a reason, and outranks the toggle.
    expect(bottom(state(), record(true), new Map([[1, "Too many copies"]])).actionBar.watch).toBeNull();
    expect(bottom(state({ composing: true }), record(true)).actionBar.watch).toBeNull();
  });

  it("puts the reason or the toggle in the phone strip, and the start error under it", () => {
    const quiet = bottom(state({ watchable: true }), record(true), new Map(), true);
    expect(quiet.strip).toEqual({ reason: "", watch: { label: "Let people watch this game", on: true } });
    const reason = bottom(state(), record(true), new Map([[1, "Too many copies"]]), true);
    expect(reason.strip?.watch).toBeNull();
    expect(reason.strip?.reason.startsWith("! ")).toBe(true);
    expect(reason.actionBar.editLabel).toBe("DECKS");
    expect(bottom(state({ inProgress: true }), record(true)).strip).toBeNull();
    expect(bottom(state({ startError: "Could not open." }), record(true)).error).toBe("Could not open.");
  });
});

describe("the Briefing's title bar with house rules (#1135)", () => {
  const frame = { width: 375, phone: true, topBar: 48 };
  const bar = (extra: Record<string, unknown>) =>
    topBarOf(
      state({ record: record(true) }),
      {
        ...record(true),
        modes: {},
        ...extra,
      } as never,
      frame,
      null,
    );

  it("says only HOUSE RULE or HOUSE RULES, never the names, so the bar that never wraps still fits", () => {
    const one = bar({ houseRules: ["a"], houseRulePacks: [{ id: "a", name: "A very long house rule name" }] });
    expect(one.title).toBe("BRIEFING · ISSUE #3 · HOUSE RULE");
    expect(one.title).not.toContain("LONG");
    expect(bar({ houseRules: ["a", "b"] }).title).toBe("BRIEFING · ISSUE #3 · HOUSE RULES");
  });

  it("is untouched for a run with none", () => {
    expect(bar({}).title).toBe("BRIEFING · ISSUE #3");
  });
});
