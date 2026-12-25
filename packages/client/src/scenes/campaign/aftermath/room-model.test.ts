import { describe, expect, it } from "vitest";
import type {
  CampaignBetweenProposal,
  CampaignBetweenSeat,
  CampaignBetweenState,
} from "../../../live/campaign-between-types.js";
import { aftermathRoomViewOf, roomBarOf, roomSeatTone, type AftermathRoomInput } from "./room-model.js";

const seat = (n: number, over: Partial<CampaignBetweenSeat> = {}): CampaignBetweenSeat => ({
  seatNumber: n,
  seat: `h${n}`,
  hero: `hero-${n}`,
  holder: `p-${n}`,
  holderName: `Player ${n}`,
  status: "deciding",
  switchOffers: [],
  freezeOffered: false,
  frozen: false,
  ...over,
});

const state = (seats: CampaignBetweenSeat[], proposals: CampaignBetweenProposal[] = []): CampaignBetweenState => ({
  runId: "run",
  rev: 1,
  step: "aftermath",
  prompts: seats.map((s) => ({
    key: `k${s.seatNumber}`,
    instructionId: "i",
    slot: "s",
    seatNumber: s.seatNumber,
    seat: s.seat,
    text: "",
    citation: "",
    options: ["a", "b"],
    count: 1,
    optional: false,
    minSelections: 1,
    maxSelections: 1,
    exclusive: false,
    random: false,
    open: true,
    picked: null,
  })),
  proposals,
  locked: [],
  seats,
});

const input = (between: CampaignBetweenState, over: Partial<AftermathRoomInput> = {}): AftermathRoomInput => ({
  between,
  hostId: "p-1",
  pending: { chooser: "eachSeat", seatNumber: 1, instructionId: "i", slot: "s" },
  pendingKey: "k1",
  heroNameOf: (n) => `Hero ${n}`,
  cardName: (id) => `Card ${id}`,
  answering: null,
  handing: null,
  candidates: [{ id: "p-9", name: "Zed" }],
  refusal: null,
  ...over,
});

describe("roomSeatTone", () => {
  it("is yours for the host's own hero, whatever its status", () => {
    expect(roomSeatTone(seat(1), "p-1")).toBe("yours");
    expect(roomSeatTone(seat(2, { status: "done" }), "p-1")).toBe("done");
    expect(roomSeatTone(seat(2, { status: "away" }), "p-1")).toBe("away");
    expect(roomSeatTone(seat(2), "p-1")).toBe("waiting");
  });
});

describe("aftermathRoomViewOf", () => {
  it("shows nothing extra when the host holds every hero", () => {
    const view = aftermathRoomViewOf(input(state([seat(1)])));
    expect(view.model).toBeNull();
    expect(view.waiting).toEqual({});
    expect(view.bar).toEqual({ label: null, enabled: null, reason: null, lock: null });
  });

  it("puts 'Waiting for <name>' in a guest's column and holds the bar while that guest's turn is open", () => {
    const view = aftermathRoomViewOf(
      input(state([seat(1), seat(2)]), {
        pending: { chooser: "eachSeat", seatNumber: 2, instructionId: "i", slot: "s" },
        pendingKey: "k2",
      }),
    );
    expect(view.waiting).toEqual({ 2: "Waiting for Player 2" });
    expect(view.model?.seats.map((s) => [s.seat, s.tone, s.line])).toEqual([
      [1, "yours", "Yours to answer"],
      [2, "waiting", "Waiting for Player 2"],
    ]);
    expect(view.bar.enabled).toBe(false);
    expect(view.bar.reason).toBe("Waiting for Player 2.");
  });

  it("never waits for a guest whose hero sits out the victory steps", () => {
    const view = aftermathRoomViewOf(
      input(state([seat(1), seat(2, { status: "done" }), seat(3)]), {
        pending: { chooser: "eachSeat", seatNumber: 1, instructionId: "i", slot: "s", sittingOut: [2] },
      }),
    );
    expect(view.model?.seats.map((s) => s.seat)).toEqual([1, 3]);
    expect(view.waiting).toEqual({ 3: "Waiting for Player 3" });
  });

  it("offers Answer for and Hand to on an away hero with a question open, and the list when it is open", () => {
    const between = state([seat(1), seat(2, { status: "away" })]);
    const closed = aftermathRoomViewOf(input(between)).model!.seats[1]!;
    expect(closed.line).toBe("Player 2 is away");
    expect(closed.answer).toEqual({ stop: "room-answer:2", label: "Answer for Hero 2", active: false });
    expect(closed.hand?.open).toBe(false);
    const open = aftermathRoomViewOf(input(between, { handing: 2 })).model!.seats[1]!;
    expect(open.hand?.open).toBe(true);
    expect(open.hand?.candidates).toEqual([{ stop: "room-give:2:p-9", label: "Zed", participant: "p-9" }]);
  });

  it("names an unheld hero, and shows its column while the host answers for it", () => {
    const between = state([seat(1), seat(2, { status: "away", holder: null, holderName: null })]);
    expect(aftermathRoomViewOf(input(between)).waiting).toEqual({ 2: "Nobody is playing this hero" });
    const answering = aftermathRoomViewOf(input(between, { answering: 2 }));
    expect(answering.waiting).toEqual({});
    expect(answering.model!.seats[1]!.answer?.active).toBe(true);
    expect(answering.model!.seats[1]!.line).toBe("Pick Hero 2's answer below.");
  });

  it("leaves an answered guest's column as it is", () => {
    const between = state([seat(1), seat(2, { status: "done" })]);
    const answered = {
      ...between,
      prompts: between.prompts.map((p) => (p.seatNumber === 2 ? { ...p, picked: ["a"] } : p)),
    };
    const view = aftermathRoomViewOf(input(answered));
    expect(view.waiting).toEqual({});
    expect(view.model!.seats[1]!.line).toBe("Answered");
  });

  it("does not call a guest's hero answered before its question has been asked", () => {
    // The published state calls a hero done when it has no open question; one the fold has not reached yet has none either.
    const between = { ...state([seat(1), seat(2, { status: "done" })]), prompts: [] };
    const view = aftermathRoomViewOf(input(between));
    expect(view.waiting).toEqual({ 2: "Waiting for Player 2" });
    expect(view.model!.seats[1]!.tone).toBe("waiting");
  });

  it("says who plays a hero while the host proposes a group question", () => {
    const between = { ...state([seat(1), seat(2, { status: "done" })]), prompts: [] };
    const view = aftermathRoomViewOf(
      input(between, { pending: { chooser: "group", seatNumber: null, instructionId: "i", slot: "s" } }),
    );
    expect(view.model!.seats[1]!.line).toBe("Played by Player 2");
  });

  it("shows a group question's proposal and marks, and lets the host lock once it has a pick", () => {
    const proposal: CampaignBetweenProposal = {
      key: "g",
      instructionId: "i",
      slot: "s",
      chooser: "group",
      seatNumber: null,
      text: "Pick one",
      citation: "",
      options: ["a", "b"],
      count: 1,
      optional: false,
      minSelections: 1,
      maxSelections: 1,
      random: false,
      proposed: null,
      marks: { 2: "wait" },
      locked: false,
    };
    const base = (p: CampaignBetweenProposal) =>
      aftermathRoomViewOf(
        input(state([seat(1), seat(2)], [p]), {
          pending: { chooser: "group", seatNumber: null, instructionId: "i", slot: "s" },
          pendingKey: "g",
        }),
      );
    const none = base(proposal);
    expect(none.waiting).toEqual({});
    expect(none.model!.proposals[0]!.proposed).toBe("Pick an answer to propose it to every player.");
    expect(none.model!.proposals[0]!.marks).toEqual([{ seat: 2, tone: "wait", text: "Hero 2: wait" }]);
    expect(none.bar).toMatchObject({ label: "Lock", enabled: false, lock: "g" });
    const some = base({ ...proposal, proposed: ["a"] });
    expect(some.model!.proposals[0]!.proposed).toBe("Proposed: Card a");
    expect(some.bar).toMatchObject({ label: "Lock", enabled: true, reason: null });
    expect(some.lockKey).toBe("g");
    expect(base({ ...proposal, proposed: ["a"], locked: true }).bar.enabled).toBe(false);
  });

  it("carries a refusal as the strip's note", () => {
    const view = aftermathRoomViewOf(input(state([seat(1), seat(2)]), { refusal: "stale" }));
    expect(view.model!.note).toBe("That answer was not accepted: stale");
  });
});

describe("roomBarOf", () => {
  const bar = {
    note: null,
    label: "Confirm",
    stop: "commit",
    enabled: false,
    reason: "Pick one.",
    glyph: null,
    action: "commit",
  } as const;
  const room = (over: Partial<ReturnType<typeof aftermathRoomViewOf>["bar"]>) => ({
    model: null,
    waiting: {},
    lockKey: null,
    bar: { label: null, enabled: null, reason: null, lock: null, ...over },
  });

  it("is the offline bar with no room, with a room that says nothing, and on the summary's button", () => {
    expect(roomBarOf(bar, null, false)).toBe(bar);
    expect(roomBarOf(bar, room({}), false)).toEqual(bar);
    const next = { ...bar, action: "next" } as const;
    expect(roomBarOf(next, room({ enabled: false, reason: "x" }), false)).toBe(next);
  });

  it("holds a hero's confirm back, with the reason, while its player decides", () => {
    const decided = { ...bar, enabled: true, reason: null };
    expect(roomBarOf(decided, room({ enabled: false, reason: "Waiting for Ana." }), false)).toMatchObject({
      enabled: false,
      reason: "Waiting for Ana.",
    });
  });

  it("says Lock and stands on the proposal alone, never on the offline every-hero rule, and not while busy", () => {
    const lock = room({ label: "Lock", enabled: true, lock: "g" });
    expect(roomBarOf(bar, lock, false)).toMatchObject({ label: "Lock", enabled: true, reason: null });
    expect(roomBarOf(bar, lock, true).enabled).toBe(false);
    expect(
      roomBarOf(bar, room({ label: "Lock", enabled: false, reason: "Pick first.", lock: "g" }), false),
    ).toMatchObject({
      enabled: false,
      reason: "Pick first.",
    });
  });
});
