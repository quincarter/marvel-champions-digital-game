import { describe, expect, it } from "vitest";
import type { CampaignGrant } from "@mc/engine";
import type { CardId, DeckContents } from "@mc/content";
import {
  beforeLoadOf,
  campaignCopiesNow,
  loadOverDraft,
  setRewardIncluded,
  undoLoad,
  unmarkLoadCut,
  markRewardsLeftOut,
  reconcileRewards,
  rewardsCutByLoad,
  rewardsLeftOutSince,
  loadIntoCampaignSeat,
  reloadCopies,
  withCopies,
} from "./campaign-deck-edit-model.js";

const id = (raw: string): CardId => raw as CardId;
const grant = (cardId: string, extra: Partial<CampaignGrant> = {}): CampaignGrant => ({
  cardId: id(cardId),
  permanence: "campaign",
  grantedAtNodeId: "node-1",
  ...extra,
});

const seatDeck: DeckContents = {
  identityCardId: id("hero"),
  aspects: ["justice"],
  cards: [
    { cardId: id("own-a"), quantity: 2 },
    { cardId: id("tech"), quantity: 1 },
    { cardId: id("reward"), quantity: 2 },
  ],
};

describe("loadIntoCampaignSeat (issue #1150; MC10 p. 3)", () => {
  it("takes the loaded deck's aspects and cards, keeping the seat's identity", () => {
    const out = loadIntoCampaignSeat(
      seatDeck,
      { aspects: ["aggression"], cards: [{ cardId: id("own-b"), quantity: 3 }] },
      [],
    );
    expect(out).toEqual({ identityCardId: "hero", aspects: ["aggression"], cards: [{ cardId: "own-b", quantity: 3 }] });
  });

  it("carries a must-keep granted copy over on top of the loaded deck's own copies of its title", () => {
    const loaded = {
      aspects: ["leadership" as const],
      cards: [
        { cardId: id("tech"), quantity: 2 },
        { cardId: id("own-b"), quantity: 2 },
      ],
    };
    const out = loadIntoCampaignSeat(seatDeck, loaded, [grant("tech")]);
    expect(out.cards).toEqual([
      { cardId: "tech", quantity: 3 },
      { cardId: "own-b", quantity: 2 },
    ]);
  });

  it("keeps only the granted copy of a title the seat also held copies of, not the player's own (MC32 p. 5 role cards)", () => {
    const seat = { ...seatDeck, cards: [{ cardId: id("role"), quantity: 3 }] };
    const out = loadIntoCampaignSeat(seat, { aspects: ["justice"], cards: [] }, [
      grant("role", { permanence: "thisGame" }),
    ]);
    expect(out.cards).toEqual([{ cardId: "role", quantity: 1 }]);
  });

  it("carries each included reward copy over on top of the loaded deck's own copies, and leaves a left-out reward out", () => {
    const loaded = { aspects: ["justice" as const], cards: [{ cardId: id("reward"), quantity: 1 }] };
    const included = loadIntoCampaignSeat(seatDeck, loaded, [grant("reward", { optional: true })]);
    expect(included.cards).toEqual([{ cardId: "reward", quantity: 2 }]);
    const leftOut = loadIntoCampaignSeat(
      { ...seatDeck, cards: seatDeck.cards.filter((line) => line.cardId !== "reward") },
      loaded,
      [grant("reward", { optional: true, leftOut: true })],
    );
    expect(leftOut.cards).toEqual([{ cardId: "reward", quantity: 1 }]);
  });

  it("drops the seat's own copies of a reward title, keeping only the reward copies", () => {
    // The seat holds 2 copies of the reward title: 1 is the reward, 1 the player chose. Only the reward comes over.
    const out = loadIntoCampaignSeat(seatDeck, { aspects: ["justice"], cards: [] }, [
      grant("reward", { optional: true }),
    ]);
    expect(out.cards).toEqual([{ cardId: "reward", quantity: 1 }]);
  });
});

describe("My deck before the load (issue #1150)", () => {
  const before: DeckContents = {
    identityCardId: id("hero"),
    aspects: ["justice"],
    cards: [
      { cardId: id("own-a"), quantity: 2 },
      { cardId: id("reward"), quantity: 1 },
    ],
  };
  /** Load `loaded` over `draft`, then take the deck before the load back, with `grants` stored by the time of each. */
  const roundTrip = (
    draft: DeckContents,
    loaded: DeckContents["cards"],
    grants: { atLoad: readonly CampaignGrant[]; atUndo: readonly CampaignGrant[] },
  ) => {
    const snapshot = beforeLoadOf(draft, grants.atLoad);
    return {
      loaded: withCopies(loaded, campaignCopiesNow(snapshot, grants.atLoad)),
      restored: withCopies(snapshot.deck.cards, campaignCopiesNow(snapshot, grants.atUndo)),
    };
  };
  const included = [grant("reward", { optional: true })];
  const leftOut = [grant("reward", { optional: true, leftOut: true })];

  it("gives the deck back unchanged when no grant changed", () => {
    expect(roundTrip(before, [], { atLoad: included, atUndo: included }).restored).toEqual(before.cards);
  });

  it("puts a reward included since the load back in, on top of an own copy of its title", () => {
    expect(roundTrip(before, [], { atLoad: leftOut, atUndo: included }).restored).toEqual([
      { cardId: "own-a", quantity: 2 },
      { cardId: "reward", quantity: 2 },
    ]);
  });

  it("leaves a reward left out since the load out", () => {
    expect(roundTrip(before, [], { atLoad: included, atUndo: leftOut }).restored).toEqual([
      { cardId: "own-a", quantity: 2 },
    ]);
  });

  it("keeps a reward the player cut out, when the loaded deck holds its own copy of the title", () => {
    // The reward is still included in storage, but the draft cut its copy: neither the load nor the undo brings it back.
    const cut = { ...before, cards: [{ cardId: id("own-a"), quantity: 2 }] };
    const out = roundTrip(cut, [{ cardId: id("reward"), quantity: 1 }], { atLoad: included, atUndo: included });
    expect(out.loaded).toEqual([{ cardId: "reward", quantity: 1 }]);
    expect(out.restored).toEqual([{ cardId: "own-a", quantity: 2 }]);
  });

  it("does not count a loaded deck's own copy of a title as the campaign's on a second load", () => {
    const snapshot = beforeLoadOf(before, included);
    // Second load over the first: the copies come from the snapshot, not from the first loaded deck's own reward copy.
    expect(withCopies([{ cardId: id("own-b"), quantity: 1 }], campaignCopiesNow(snapshot, included))).toEqual([
      { cardId: "own-b", quantity: 1 },
      { cardId: "reward", quantity: 1 },
    ]);
  });

  it("keeps a reward cut between two loads cut on the second load, and the undo still gives the first draft back", () => {
    const first = reloadCopies(beforeLoadOf(before, included), before.cards, included);
    const loaded = withCopies([{ cardId: id("own-b"), quantity: 1 }], first.copies);
    expect(loaded).toEqual([
      { cardId: "own-b", quantity: 1 },
      { cardId: "reward", quantity: 1 },
    ]);
    // The player cuts the reward copy, then loads another deck: it stays cut.
    const cut = loaded.filter((line) => line.cardId !== "reward");
    const second = reloadCopies(first.before, cut, included);
    expect(withCopies([{ cardId: id("own-c"), quantity: 1 }], second.copies)).toEqual([
      { cardId: "own-c", quantity: 1 },
    ]);
    // "My deck before the load" is still the deck from before the first load.
    expect(withCopies(second.before.deck.cards, campaignCopiesNow(second.before, included))).toEqual(before.cards);
  });
});

describe("a reward cut before a load stays out on Save (issue #1150)", () => {
  const included = [grant("must"), grant("reward", { optional: true })];
  const draft: DeckContents = {
    identityCardId: id("hero"),
    aspects: ["justice"],
    cards: [
      { cardId: id("own-a"), quantity: 2 },
      { cardId: id("must"), quantity: 1 },
    ],
  };

  it("names the cut reward, so the loaded deck's own copy of its title is not taken for it", () => {
    const before = beforeLoadOf(draft, included);
    const loaded = withCopies(
      [{ cardId: id("reward"), quantity: 1 }],
      reloadCopies(before, draft.cards, included).copies,
    );
    const cut = rewardsCutByLoad(before, loaded, included);
    expect(cut).toEqual(["reward"]);
    const grants = reconcileRewards({ ...draft, cards: loaded }, markRewardsLeftOut(included, cut));
    expect(grants.find((g) => g.cardId === "reward")?.leftOut).toBe(true);
    // Without the cut, the own copy would stand in for the reward.
    expect(reconcileRewards({ ...draft, cards: loaded }, included).find((g) => g.cardId === "reward")?.leftOut).toBe(
      undefined,
    );
  });

  it("names nothing when the draft kept the reward, or a reward included since the load", () => {
    const kept = { ...draft, cards: [...draft.cards, { cardId: id("reward"), quantity: 1 }] };
    const before = beforeLoadOf(kept, included);
    const loaded = withCopies([], reloadCopies(before, kept.cards, included).copies);
    expect(rewardsCutByLoad(before, loaded, included)).toEqual([]);
    const leftOut = [grant("must"), grant("reward", { optional: true, leftOut: true })];
    const cutThen = beforeLoadOf(draft, leftOut);
    // Including the reward after the load puts its copy in the draft (\`setRewardIncluded\`).
    const reloaded = withCopies([], reloadCopies(cutThen, draft.cards, leftOut).copies);
    const withReward = withCopies(reloaded, [{ cardId: id("reward"), quantity: 1 }]);
    expect(rewardsCutByLoad(cutThen, withReward, included)).toEqual([]);
  });
});

describe("rewardsLeftOutSince", () => {
  it("names each reward the builder left out that storage still includes, and nothing storage already left out", () => {
    const stored = [grant("r1", { optional: true }), grant("r2", { optional: true, leftOut: true })];
    const draft = [grant("r1", { optional: true, leftOut: true }), grant("r2", { optional: true, leftOut: true })];
    expect(rewardsLeftOutSince(stored, draft)).toEqual(["r1"]);
    expect(rewardsLeftOutSince(stored, stored)).toEqual([]);
  });
});

describe("load and undo over a reward (issue #1150)", () => {
  const R = id("reward");
  const stored = [grant("must"), grant("reward", { optional: true })];
  const base: DeckContents = {
    identityCardId: id("hero"),
    aspects: ["justice"],
    cards: [
      { cardId: id("own-a"), quantity: 2 },
      { cardId: id("must"), quantity: 1 },
    ],
  };
  const keptR: DeckContents = { ...base, cards: [...base.cards, { cardId: R, quantity: 1 }] };
  const withOwnR = [
    { cardId: id("own-b"), quantity: 1 },
    { cardId: R, quantity: 1 },
  ];
  /** What Save stores (`setSeatDeck`): the builder's left-out rewards first, then `reconcileRewards`. */
  const saved = (deck: DeckContents, draftGrants: readonly CampaignGrant[]) =>
    reconcileRewards(deck, markRewardsLeftOut(stored, rewardsLeftOutSince(stored, draftGrants)));
  const leftOut = (grants: readonly CampaignGrant[]) => grants.find((g) => g.cardId === R)?.leftOut === true;

  it("cut, then load a deck holding the title: Save stores the reward left out, the own copy counted as the player's", () => {
    const load = loadOverDraft(null, base, withOwnR, stored);
    expect(leftOut(load.grants)).toBe(true);
    expect(leftOut(saved({ ...base, cards: load.cards }, load.grants))).toBe(true);
  });

  it("cut, load, then put the reward back on the strip: Save keeps it included", () => {
    const load = loadOverDraft(null, base, withOwnR, stored);
    const edit = setRewardIncluded({ ...base, cards: load.cards }, load.grants, R, true);
    expect(leftOut(edit.grants)).toBe(false);
    expect(unmarkLoadCut(load.before, R).loadCut).toEqual([]);
    expect(leftOut(saved(edit.deck, edit.grants))).toBe(false);
  });

  it("keep, load, cut, load again, undo: the reward comes back, included", () => {
    const first = loadOverDraft(null, keptR, [{ cardId: id("own-b"), quantity: 1 }], stored);
    const cut = first.cards.filter((line) => line.cardId !== R);
    const second = loadOverDraft(first.before, { ...keptR, cards: cut }, withOwnR, first.grants);
    expect(leftOut(second.grants)).toBe(true);
    const undone = undoLoad(second.before, second.grants);
    expect(leftOut(undone.grants)).toBe(false);
    expect(undone.deck.cards).toEqual(keptR.cards);
  });

  it("cut, load, undo: the strip shows the reward as it was before the load", () => {
    const load = loadOverDraft(null, base, withOwnR, stored);
    const undone = undoLoad(load.before, load.grants);
    expect(undone.grants).toEqual(stored);
    expect(undone.deck.cards).toEqual(base.cards);
  });
});
