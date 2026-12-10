import { describe, expect, test } from "vitest";
import { CAMPAIGN_ACCEPT, type CampaignPendingChoice } from "@mc/engine";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import {
  betweenBlockers,
  betweenKeyOf,
  buildBetweenState,
  EMPTY_BETWEEN_LOCAL,
  waitingSeatsOf,
  withLock,
  withMark,
  withProposed,
  type BetweenPendingEntry,
  type BetweenSeatHolder,
} from "./campaign-between.js";

export const recordOf = (seatNumbers: number[], extra: Record<string, unknown> = {}): CampaignRecord =>
  ({
    id: "run1",
    campaignId: "trors",
    revision: 7,
    seats: seatNumbers.map((seatNumber) => ({
      seatNumber,
      identityCardId: `hero${seatNumber}`,
      deck: { identityCardId: `hero${seatNumber}`, aspects: [], cards: [] },
      grants: [],
      fields: {},
    })),
    attempt: null,
    ...extra,
  }) as unknown as CampaignRecord;

export const choiceOf = (extra: Partial<CampaignPendingChoice>): CampaignPendingChoice => ({
  instructionId: "i1",
  slot: "s1",
  seatNumber: 1,
  text: "Pick one.",
  citation: "MC10 p. 1",
  chooser: "eachSeat",
  options: ["a", "b"],
  count: 1,
  optional: false,
  minSelections: 1,
  maxSelections: 1,
  ...extra,
});

const holders = (...held: [number, string | null, boolean?][]): BetweenSeatHolder[] =>
  held.map(([seatNumber, holder, away]) => ({ seatNumber, holder, holderName: holder, away: away ?? false }));

describe("buildBetweenState", () => {
  test("a prompt goes to the seat it names and carries the printed text", () => {
    const pending: BetweenPendingEntry[] = [{ choice: choiceOf({ seatNumber: 2 }) }];
    const state = buildBetweenState({
      record: recordOf([1, 2]),
      step: "aftermath",
      pending,
      holders: holders([1, "host"], [2, "guest"]),
    });
    expect(state.runId).toBe("run1");
    expect(state.rev).toBe(7);
    expect(state.step).toBe("aftermath");
    expect(state.prompts).toHaveLength(1);
    expect(state.prompts[0]).toMatchObject({ seatNumber: 2, seat: "h2", text: "Pick one.", open: true, picked: null });
    expect(state.seats.map((seat) => [seat.seat, seat.holder, seat.status])).toEqual([
      ["h1", "host", "done"],
      ["h2", "guest", "deciding"],
    ]);
  });

  test("a legacy record reads revision 0", () => {
    const state = buildBetweenState({
      record: recordOf([1], { revision: undefined }),
      step: "edit",
      pending: [],
      holders: holders([1, "host"]),
    });
    expect(state.rev).toBe(0);
    expect(state.locked).toEqual([]);
  });

  test("non-exclusive eachSeat prompts open for every seat at once", () => {
    const pending = [1, 2, 3].map((seatNumber) => ({ choice: choiceOf({ seatNumber }) }));
    const state = buildBetweenState({
      record: recordOf([1, 2, 3]),
      step: "aftermath",
      pending,
      holders: holders([1, "a"], [2, "b"], [3, "c"]),
    });
    expect(state.prompts.map((prompt) => prompt.open)).toEqual([true, true, true]);
  });

  test("exclusive prompts open in seat order and the next opens once the first is answered", () => {
    const choices = [1, 2, 3].map((seatNumber) => choiceOf({ seatNumber, exclusive: true }));
    const base = {
      record: recordOf([1, 2, 3]),
      step: "aftermath" as const,
      holders: holders([1, "a"], [2, "b"], [3, "c"]),
    };
    const first = buildBetweenState({ ...base, pending: choices.map((choice) => ({ choice })) });
    expect(first.prompts.map((prompt) => prompt.open)).toEqual([true, false, false]);
    expect(first.seats.map((seat) => seat.status)).toEqual(["deciding", "waiting", "waiting"]);
    const next = buildBetweenState({
      ...base,
      pending: choices.map((choice, index) => ({ choice, picked: index === 0 ? ["a"] : null })),
    });
    expect(next.prompts.map((prompt) => [prompt.open, prompt.picked])).toEqual([
      [false, ["a"]],
      [true, null],
      [false, null],
    ]);
  });

  test("exclusive order follows the record's seat order, not the input order", () => {
    const choices = [3, 1, 2].map((seatNumber) => choiceOf({ seatNumber, exclusive: true }));
    const state = buildBetweenState({
      record: recordOf([1, 2, 3]),
      step: "aftermath",
      pending: choices.map((choice) => ({ choice })),
      holders: holders([1, "a"], [2, "b"], [3, "c"]),
    });
    expect(state.prompts.filter((prompt) => prompt.open).map((prompt) => prompt.seatNumber)).toEqual([1]);
  });

  test("a random choice never carries anything but the accept token, nor its draw in an answer", () => {
    const choice = choiceOf({
      random: true,
      optional: true,
      minSelections: 0,
      options: [CAMPAIGN_ACCEPT, "secret-card"],
    });
    const state = buildBetweenState({
      record: recordOf([1]),
      step: "aftermath",
      pending: [{ choice, picked: [CAMPAIGN_ACCEPT, "secret-card"] }],
      holders: holders([1, "host"]),
    });
    expect(state.prompts[0]!.options).toEqual([CAMPAIGN_ACCEPT]);
    expect(state.prompts[0]!.picked).toEqual([CAMPAIGN_ACCEPT]);
    expect(JSON.stringify(state)).not.toContain("secret-card");
  });

  test("fields the whitelist does not name never ride along", () => {
    const choice = { ...choiceOf({}), hiddenDraw: ["secret"] } as CampaignPendingChoice;
    const state = buildBetweenState({
      record: recordOf([1]),
      step: "aftermath",
      pending: [{ choice }],
      holders: holders([1, "host"]),
    });
    expect(JSON.stringify(state)).not.toContain("secret");
  });

  test("a group choice becomes a proposal with the host's pick, marks and lock", () => {
    const choice = choiceOf({ chooser: "group", seatNumber: null });
    const key = betweenKeyOf(choice);
    let local = withProposed(EMPTY_BETWEEN_LOCAL, key, ["b"]);
    local = withMark(local, key, 2, "wait");
    local = withMark(local, key, 1, "fine");
    const base = {
      record: recordOf([1, 2]),
      step: "briefing" as const,
      pending: [{ choice }],
      holders: holders([1, "host"], [2, "guest"]),
    };
    const open = buildBetweenState({ ...base, local });
    expect(open.prompts).toEqual([]);
    expect(open.proposals[0]).toMatchObject({
      key,
      chooser: "group",
      seatNumber: null,
      proposed: ["b"],
      marks: { 1: "fine", 2: "wait" },
      locked: false,
    });
    expect(open.locked).toEqual([]);
    expect(waitingSeatsOf(open.proposals[0]!)).toEqual([2]);
    const locked = buildBetweenState({ ...base, local: withLock(local, key) });
    expect(locked.proposals[0]!.locked).toBe(true);
    expect(locked.locked).toEqual([key]);
    // The Lock is the host's alone: marks do not gate it, and a locked proposal ignores further marks and picks.
    expect(withMark(withLock(local, key), key, 2, "fine")).toEqual(withLock(local, key));
    expect(withProposed(withLock(local, key), key, ["a"]).proposed[key]).toEqual(["b"]);
  });

  test("a first-player question names the seat that answers it and keeps that seat deciding", () => {
    const choice = choiceOf({ chooser: "firstPlayer", seatNumber: null });
    const state = buildBetweenState({
      record: recordOf([1, 2]),
      step: "briefing",
      pending: [{ choice }],
      holders: holders([1, "host"], [2, "guest"]),
      firstPlayerSeat: 2,
    });
    expect(state.proposals[0]).toMatchObject({ chooser: "firstPlayer", seatNumber: 2 });
    expect(state.seats.map((seat) => seat.status)).toEqual(["done", "deciding"]);
  });

  test("an away seat with a question open is away and holds the step up; an unheld seat too", () => {
    const pending = [1, 2, 3].map((seatNumber) => ({ choice: choiceOf({ seatNumber }) }));
    const state = buildBetweenState({
      record: recordOf([1, 2, 3]),
      step: "aftermath",
      pending,
      holders: holders([1, "a"], [2, "b", true]),
    });
    expect(state.seats.map((seat) => seat.status)).toEqual(["deciding", "away", "away"]);
    expect(betweenBlockers(state)).toEqual([2, 3]);
  });

  test("an away seat with nothing to answer is done, and answered prompts stay visible", () => {
    const state = buildBetweenState({
      record: recordOf([1]),
      step: "aftermath",
      pending: [{ choice: choiceOf({}), picked: ["a"] }],
      holders: holders([1, "a", true]),
    });
    expect(state.seats[0]!.status).toBe("done");
    expect(state.prompts[0]!.picked).toEqual(["a"]);
  });

  test("the deck freeze is offered only where a box makes it optional, once", () => {
    const sm = (opt: number[]) => recordOf([1, 2], { campaignId: "sm", deckFreezeOptIns: opt });
    const base = { step: "edit" as const, pending: [], holders: holders([1, "a"], [2, "b"]) };
    expect(buildBetweenState({ ...base, record: recordOf([1]) }).seats[0]).toMatchObject({
      freezeOffered: false,
      frozen: false,
    });
    expect(buildBetweenState({ ...base, record: sm([2]) }).seats.map((s) => [s.freezeOffered, s.frozen])).toEqual([
      [true, false],
      [false, true],
    ]);
  });

  test("hero switches the seat still has open are listed by identity", () => {
    const record = recordOf([1, 2]);
    (record.seats as unknown as { heroSwitchOffers?: unknown }[])[0]!.heroSwitchOffers = [{ identityCardId: "namor" }];
    const state = buildBetweenState({ record, step: "edit", pending: [], holders: holders([1, "a"], [2, "b"]) });
    expect(state.seats.map((seat) => seat.switchOffers)).toEqual([["namor"], []]);
  });
});
