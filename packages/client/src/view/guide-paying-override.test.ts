import { describe, expect, test } from "vitest";
import { abilityId, cardId } from "@mc/content";
import type { LessonPayer, LessonStep } from "./lesson-model.js";
import { payingOverrideFor, type PayingOverrideSnapshot, type ResolvedPayer } from "./guide-paying-override.js";

const SUBJECT = cardId("01002"); // Black Cat, standing in for any signature card
const PAYER_CARD = cardId("01088"); // Energy, standing in for any single-card payer
const SUBJECT_INSTANCE = "instance:subject";
const PAYER_INSTANCE = "instance:payer";

const ONE_PAYER: LessonPayer = { kind: "handCard", code: PAYER_CARD, doThis: "Tap Energy, then Pay" };
const ONE_PAYER_OPTION_ID = `hand:${PAYER_INSTANCE}`;

function resolved(payer: LessonPayer, instanceId: string | null): readonly ResolvedPayer[] {
  return [{ payer, instanceId }];
}

const STEP_WITH_PAY_WITH: LessonStep = {
  id: "play-signature",
  anchor: { kind: "card", code: SUBJECT },
  copy: {
    title: "Play it",
    body: "…",
    doThis: "Tap it to play it",
    doThisSmallScreen: "Tap it, then Play",
    payWith: [ONE_PAYER],
  },
  mode: "await",
};

const STEP_WITHOUT_PAY_WITH: LessonStep = {
  id: "play-two-card-cost",
  anchor: { kind: "card", code: SUBJECT },
  copy: { title: "Play it", body: "…", doThis: "Play it" },
  mode: "await",
};

describe("payingOverrideFor", () => {
  test("null with no step, no anchor, a non-card anchor, or no payWith — nothing to walk", () => {
    expect(payingOverrideFor(null, SUBJECT_INSTANCE, resolved(ONE_PAYER, PAYER_INSTANCE), null, false)).toBeNull();
    expect(payingOverrideFor(STEP_WITHOUT_PAY_WITH, SUBJECT_INSTANCE, [], null, false)).toBeNull();
    const zoneAnchorStep: LessonStep = {
      ...STEP_WITH_PAY_WITH,
      anchor: { kind: "zone", id: "villain" },
    };
    expect(
      payingOverrideFor(zoneAnchorStep, SUBJECT_INSTANCE, resolved(ONE_PAYER, PAYER_INSTANCE), null, false),
    ).toBeNull();
  });

  test("before the signature card is the payment subject: no override on desktop", () => {
    expect(
      payingOverrideFor(STEP_WITH_PAY_WITH, SUBJECT_INSTANCE, resolved(ONE_PAYER, PAYER_INSTANCE), null, false),
    ).toBeNull();
    expect(
      payingOverrideFor(
        STEP_WITH_PAY_WITH,
        SUBJECT_INSTANCE,
        resolved(ONE_PAYER, PAYER_INSTANCE),
        { subject: "instance:someone-else", spentOptionIds: [], covered: false },
        false,
      ),
    ).toBeNull();
  });

  test("before the signature card is the payment subject: doThisSmallScreen on a small screen", () => {
    expect(
      payingOverrideFor(STEP_WITH_PAY_WITH, SUBJECT_INSTANCE, resolved(ONE_PAYER, PAYER_INSTANCE), null, true),
    ).toEqual({ doThis: "Tap it, then Play" });
  });

  test("no doThisSmallScreen set: still null on a small screen before the card is the subject", () => {
    const { doThisSmallScreen: _unused, ...copyWithoutIt } = STEP_WITH_PAY_WITH.copy;
    const withoutSmallScreenCopy: LessonStep = { ...STEP_WITH_PAY_WITH, copy: copyWithoutIt };
    expect(
      payingOverrideFor(withoutSmallScreenCopy, SUBJECT_INSTANCE, resolved(ONE_PAYER, PAYER_INSTANCE), null, true),
    ).toBeNull();
  });

  test("the signature card is the subject, nothing paid: TRY THIS moves to the payer card", () => {
    const payment: PayingOverrideSnapshot = { subject: SUBJECT_INSTANCE, spentOptionIds: [], covered: false };
    expect(
      payingOverrideFor(STEP_WITH_PAY_WITH, SUBJECT_INSTANCE, resolved(ONE_PAYER, PAYER_INSTANCE), payment, false),
    ).toEqual({ anchor: { kind: "card", code: PAYER_CARD }, doThis: "Tap Energy, then Pay" });
  });

  test("the payer card is gone from the hand: any other card stands in for it, then Pay", () => {
    const after = (spentOptionIds: string[], covered: boolean) =>
      payingOverrideFor(
        STEP_WITH_PAY_WITH,
        SUBJECT_INSTANCE,
        resolved(ONE_PAYER, null),
        { subject: SUBJECT_INSTANCE, spentOptionIds, covered },
        false,
      );
    const another = { anchor: { kind: "zone", id: "hand" }, doThis: "Pay with another card from your hand" };
    expect(after([], false)).toEqual(another);
    // The missing one gave two resources, so one card in its place may not be enough.
    expect(after(["hand:other"], false)).toEqual(another);
    expect(after(["hand:other", "hand:more"], true)?.doThis).toBe("Tap Pay");
  });

  test("the payer's own option id is already spent: TRY THIS moves to Pay", () => {
    const payment: PayingOverrideSnapshot = {
      subject: SUBJECT_INSTANCE,
      spentOptionIds: [ONE_PAYER_OPTION_ID],
      covered: true,
    };
    expect(
      payingOverrideFor(STEP_WITH_PAY_WITH, SUBJECT_INSTANCE, resolved(ONE_PAYER, PAYER_INSTANCE), payment, false),
    ).toEqual({ anchor: { kind: "control", id: "payment:pay" }, doThis: "Tap Pay" });
  });

  test("two payers: rings the first not-yet-spent one, then the second, then Pay", () => {
    const first: LessonPayer = {
      kind: "identityAbility",
      abilityId: abilityId("01001b.scientist"),
      doThis: "Tap Scientist",
    };
    const firstInstance = "instance:identity";
    const second = ONE_PAYER;
    const secondInstance = PAYER_INSTANCE;
    const payers = [
      { payer: first, instanceId: firstInstance },
      { payer: second, instanceId: secondInstance },
    ];

    const notPaid: PayingOverrideSnapshot = { subject: SUBJECT_INSTANCE, spentOptionIds: [], covered: false };
    expect(payingOverrideFor(STEP_WITH_PAY_WITH, SUBJECT_INSTANCE, payers, notPaid, false)).toEqual({
      anchor: { kind: "control", id: `card:${firstInstance}` },
      doThis: "Tap Scientist",
    });

    const firstSpent: PayingOverrideSnapshot = {
      subject: SUBJECT_INSTANCE,
      spentOptionIds: [`ability:${firstInstance}:01001b.scientist`],
      covered: false,
    };
    expect(payingOverrideFor(STEP_WITH_PAY_WITH, SUBJECT_INSTANCE, payers, firstSpent, false)).toEqual({
      anchor: { kind: "card", code: PAYER_CARD },
      doThis: "Tap Energy, then Pay",
    });

    const bothSpent: PayingOverrideSnapshot = {
      subject: SUBJECT_INSTANCE,
      spentOptionIds: [`ability:${firstInstance}:01001b.scientist`, `hand:${secondInstance}`],
      covered: true,
    };
    expect(payingOverrideFor(STEP_WITH_PAY_WITH, SUBJECT_INSTANCE, payers, bothSpent, false)).toEqual({
      anchor: { kind: "control", id: "payment:pay" },
      doThis: "Tap Pay",
    });
  });

  test("a resource ability on a card in play is a payer too: ringed by its tile, then Pay once spent", () => {
    const muscles: LessonPayer = {
      kind: "cardAbility",
      code: cardId("32005"),
      abilityId: abilityId("32005.titanium-muscles-resource"),
      doThis: "Tap Titanium Muscles",
    };
    const payers = [{ payer: muscles, instanceId: "instance:upgrade" }];
    const open: PayingOverrideSnapshot = { subject: SUBJECT_INSTANCE, spentOptionIds: [], covered: false };
    expect(payingOverrideFor(STEP_WITH_PAY_WITH, SUBJECT_INSTANCE, payers, open, false)).toEqual({
      anchor: { kind: "control", id: "card:instance:upgrade" },
      doThis: "Tap Titanium Muscles",
    });
    const spent: PayingOverrideSnapshot = {
      subject: SUBJECT_INSTANCE,
      spentOptionIds: ["ability:instance:upgrade:32005.titanium-muscles-resource"],
      covered: true,
    };
    expect(payingOverrideFor(STEP_WITH_PAY_WITH, SUBJECT_INSTANCE, payers, spent, false)).toEqual({
      anchor: { kind: "control", id: "payment:pay" },
      doThis: "Tap Pay",
    });
  });
});
