import { describe, expect, it } from "vitest";
import { CAMPAIGN_ACCEPT } from "@mc/engine";
import { campaignBetweenFixture } from "../../view/campaign-between-fixture.js";
import type { RoomState } from "../../live/room-state.js";
import { NO_ROOM } from "../../live/room-state.js";
import { betweenPageModelOf, type BetweenDeps } from "./page-model.js";

const NAMES: Record<string, string> = {
  "01001a": "Spider-Man",
  "01019a": "She-Hulk",
  "01010a": "Captain Marvel",
  "27040": "Field Agent",
  "27041": "Surveillance Team",
  "27043": "Global Logistics",
  "27044": "Monica Chang",
  "27045": "Spider-Woman",
};
const deps: BetweenDeps = {
  cardName: (id) => NAMES[id],
  picture: () => null,
  art: null,
  glyphs: { back: null, confirm: null },
};
const frame = {
  width: 412,
  height: 924,
  formFactor: "phone",
  phone: true,
  topBar: 56,
  actionBar: 72,
  gutter: 16,
} as const;
const model = (room: RoomState, over: Partial<Parameters<typeof betweenPageModelOf>[0]> = {}) =>
  betweenPageModelOf({ room, frame, picks: new Map(), busy: false, note: null, deps, ...over });

describe("betweenPageModelOf", () => {
  it("shows every seat's status in words and marks mine", () => {
    const m = model(campaignBetweenFixture());
    expect(m.seats.map((seat) => [seat.heroName, seat.status, seat.statusLabel, seat.mine])).toEqual([
      ["Spider-Man", "deciding", "Deciding", true],
      ["She-Hulk", "done", "Done", false],
      ["Captain Marvel", "away", "Away", false],
    ]);
    expect(m.seats[0]?.holder).toBe("You");
    expect(m.bar.right).toBe("AFTERMATH");
  });

  it("shows a seat the host calls done as waiting while its own question is still to come", () => {
    const room = campaignBetweenFixture();
    const between = room.campaignBetween!;
    const early = {
      ...room,
      campaignBetween: {
        ...between,
        seats: between.seats.map((seat) => (seat.seatNumber === 1 ? { ...seat, status: "done" as const } : seat)),
      },
    };
    expect(model(early).seats.map((seat) => [seat.status, seat.statusLabel])).toEqual([
      ["waiting", "Waiting"],
      ["done", "Done"],
      ["away", "Away"],
    ]);
    const answered = {
      ...early,
      campaignBetween: {
        ...early.campaignBetween,
        prompts: early.campaignBetween.prompts.map((prompt) =>
          prompt.seatNumber === 1 ? { ...prompt, picked: ["27043"] } : prompt,
        ),
      },
    };
    expect(model(answered).seats[0]).toMatchObject({ status: "done", statusLabel: "Done" });
  });

  it("lets me answer my own open prompt and only read the others, everyone's pick shown", () => {
    const m = model(campaignBetweenFixture(), { picks: new Map([["reward:victory:1", ["27043"]]]) });
    const [mine, theirs, later] = m.prompts;
    expect(mine?.confirm).toMatchObject({ enabled: true });
    expect(mine?.options.filter((option) => option.pickable)).toHaveLength(4);
    expect(mine?.options.find((option) => option.id === "27043")).toMatchObject({ chosen: true, tag: "Picked" });
    expect(mine?.decline).not.toBeNull();
    expect(theirs?.answered).toBe(true);
    expect(theirs?.options.some((option) => option.pickable)).toBe(false);
    expect(theirs?.options.find((option) => option.id === "27041")?.chosen).toBe(true);
    expect(theirs?.confirm).toBeNull();
    expect(later?.options.some((option) => option.pickable)).toBe(false);
    expect(later?.line).toContain("after the heroes before");
  });

  it("keeps Confirm off until the picks fit the question, and says why", () => {
    const none = model(campaignBetweenFixture()).prompts[0];
    // An optional question may be confirmed with no pick (Keep none is its own button).
    expect(none?.confirm?.enabled).toBe(true);
    const room = campaignBetweenFixture();
    const required = {
      ...room,
      campaignBetween: {
        ...room.campaignBetween!,
        prompts: room.campaignBetween!.prompts.map((p) =>
          p.seat === "s1" ? { ...p, optional: false, minSelections: 1 } : p,
        ),
      },
    };
    const m = model(required).prompts[0];
    expect(m?.confirm).toMatchObject({ enabled: false, reason: "pick your answer first" });
    expect(m?.decline).toBeNull();
  });

  it("shows the host's proposal, each seat's mark and my Fine and Wait until it locks", () => {
    const m = model(campaignBetweenFixture());
    const proposal = m.proposals[0]!;
    expect(proposal.line).toBe("The host proposes: Global Logistics");
    expect(proposal.marks.map((mark) => [mark.hero, mark.mark])).toEqual([
      ["Spider-Man", null],
      ["She-Hulk", "fine"],
      ["Captain Marvel", null],
    ]);
    expect(proposal.mine?.fine.stop).toBe("mark:pick:group:next:fine");
    const room = campaignBetweenFixture();
    const locked = model({ ...room, campaignBetween: { ...room.campaignBetween!, locked: ["pick:group:next"] } })
      .proposals[0]!;
    expect(locked.mine).toBeNull();
    expect(locked.locked).toBe("Locked");
    expect(locked.options.find((option) => option.chosen)?.tag).toBe("Final");
  });

  it("offers my optional rewards from the host's copy, the switch and the freeze, never anything sealed", () => {
    const m = model(campaignBetweenFixture()).mine[0]!;
    expect(m.heading).toBe("Your hero");
    expect(m.rewards.map((reward) => [reward.id, reward.included])).toEqual([
      ["27044", true],
      ["27045", false],
    ]);
    expect(m.switches).toEqual([{ stop: "edit:s1:switch:01010a", hero: "01010a", label: "Switch to Captain Marvel" }]);
    expect(m.freeze).not.toBeNull();
    expect(m.deck).not.toBeNull();
  });

  it("gives one edit panel per held seat, each naming its own seat in every stop and reward", () => {
    const panels = model(campaignBetweenFixture("two")).mine;
    expect(panels.map((panel) => panel.heading)).toEqual(["Your hero: Spider-Man", "Your hero: Captain Marvel"]);
    expect(panels.map((panel) => [panel.seat, panel.heroName])).toEqual([
      ["s1", "Spider-Man"],
      ["s3", "Captain Marvel"],
    ]);
    expect(panels[0]!.rewards.map((reward) => [reward.id, reward.seat, reward.stop])).toEqual([
      ["27044", "s1", "reward:s1:27044"],
      ["27045", "s1", "reward:s1:27045"],
    ]);
    expect(panels[1]!.rewards.map((reward) => [reward.id, reward.seat, reward.stop])).toEqual([
      ["27041", "s3", "reward:s3:27041"],
    ]);
    expect(panels[1]!.deck?.stop).toBe("edit:s3:deck");
    expect(panels[1]!.switches).toEqual([
      { stop: "edit:s3:switch:01001a", hero: "01001a", label: "Switch to Spider-Man" },
    ]);
    expect(panels[1]!.freeze?.stop).toBe("edit:s3:freeze");
    // One seat held: the one panel, as before.
    expect(model(campaignBetweenFixture()).mine).toHaveLength(1);
    expect(model({ ...NO_ROOM, role: "guest" }).mine).toEqual([]);
  });

  it("takes every edit away during the briefing (an issue is about to be composed)", () => {
    const room = campaignBetweenFixture();
    const m = model({ ...room, campaignBetween: { ...room.campaignBetween!, step: "briefing" } }).mine[0]!;
    expect(m.deck).toBeNull();
    expect(m.switches).toEqual([]);
    expect(m.freeze).toBeNull();
    expect(m.rewards).toEqual([]);
  });

  it("ignores a run copy of another run", () => {
    const room = campaignBetweenFixture();
    const m = model({ ...room, campaignCopy: { ...room.campaignCopy!, runId: "other" } }).mine[0]!;
    expect(m.rewards).toEqual([]);
  });

  it("says who holds the step up when nothing is asked of me, and the host's turn when nobody is", () => {
    expect(model(campaignBetweenFixture("waiting")).waiting).toBe("Waiting for Cleo.");
    expect(model(campaignBetweenFixture()).waiting).toBeNull();
    const room = campaignBetweenFixture("waiting");
    const quiet = {
      ...room,
      campaignBetween: {
        ...room.campaignBetween!,
        seats: room.campaignBetween!.seats.map((seat) => ({ ...seat, status: "done" as const })),
      },
    };
    expect(model(quiet).waiting).toBe("Waiting for the host.");
  });

  it("never turns a random choice into cards: its one option is the accept word", () => {
    const room = campaignBetweenFixture();
    const random = {
      ...room,
      campaignBetween: {
        ...room.campaignBetween!,
        prompts: room.campaignBetween!.prompts.map((p) =>
          p.seat === "s1" ? { ...p, random: true, options: [CAMPAIGN_ACCEPT] } : p,
        ),
      },
    };
    const m = model(random).prompts[0]!;
    expect(m.options).toHaveLength(1);
    expect(m.options[0]).toMatchObject({ name: "Take it", cardId: null });
  });

  it("waits for the host with no state, and carries the note and busy flag", () => {
    const m = model({ ...NO_ROOM, role: "guest" }, { note: "Nope.", busy: true });
    expect(m.status).toEqual({ message: "Waiting for the host.", busy: true });
    expect(m.note).toBe("Nope.");
    expect(m.busy).toBe(true);
  });
});
