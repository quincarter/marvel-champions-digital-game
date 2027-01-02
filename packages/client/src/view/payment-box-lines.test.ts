import { describe, expect, it } from "vitest";
import { closedPaymentBoxLines, paymentBoxLines } from "./payment-box-lines.js";
import type { PaymentView } from "./payment-model.js";
import { lineSteps } from "./prompt-box-layout.js";

const payment: PaymentView = {
  priceNote: null,
  searchNote: null,
  outstanding: [{ type: "physical", count: 1 }],
  counterNotes: ["Web-Shooter 3 → 2"],
  overpaidNote: "Overpaid by 1",
  overpayHint: null,
  lockedNote: "Mr. Hollywood: only to overpay",
  helperLines: ["Helped by Ana: 1 energy"],
  orderNote: "It lands on top of your discard pile.",
  blockedBy: "not enough resources",
  payReady: false,
  judging: false,
  paid: 2,
  required: 2,
} as unknown as PaymentView;

// The room left for an owed resource's icon is closed up.
const said = (view: PaymentView) =>
  lineSteps(closedPaymentBoxLines(view, true)).map((step) =>
    step.map((line) => line.text.replace(/\s+\./, ".").replace(/\u00a0/g, " ")),
  );

describe("what a payment's closed-up box leaves out", () => {
  it("drops the instruction, then the order note, the counters and the helpers, and keeps the rest", () => {
    const steps = said(payment);
    const gone = steps.slice(1).map((step, index) => steps[index]!.filter((line) => !step.includes(line)));
    expect(gone).toEqual([
      ["Tap cards to spend."],
      ["It lands on top of your discard pile."],
      ["Web-Shooter 3 → 2."],
      ["Helped by Ana: 1 energy."],
    ]);
    expect(steps.at(-1)).toEqual(["Still needs 1 physical.", "Overpaid by 1.", "Mr. Hollywood: only to overpay."]);
  });

  it("says why Pay is shut with the count full where no other line does", () => {
    const view = { ...payment, outstanding: [], lockedNote: null };
    expect(said(view).at(-1)).toEqual(["Overpaid by 1.", "not enough resources."]);
    expect(said({ ...view, paid: 1 }).at(-1)).toEqual(["Overpaid by 1."]);
  });
});

describe("the overpaying line", () => {
  const hinted = { ...payment, overpayHint: { text: "Overpay: If you overpaid for Firebird.", met: false } };

  it("is the first thing a closed-up box leaves out until met", () => {
    const steps = said(hinted);
    expect(steps[0]).toContain("Overpay: If you overpaid for Firebird.");
    expect(steps[1]).not.toContain("Overpay: If you overpaid for Firebird.");
    expect(steps[1]).toContain("Tap cards to spend.");
    expect(steps[1]).toContain("Web-Shooter 3 → 2.");
  });

  it("carries its short words into a box with room, met or not", () => {
    const unmet = { ...hinted, overpayHint: { ...hinted.overpayHint, short: "see the card" } };
    expect(paymentBoxLines(unmet, "Spend 1.", false)).toContainEqual({
      text: "Overpay: If you overpaid for Firebird.",
      short: "see the card",
    });
  });

  it("stays in a closed-up box once met: it is what says the picks overpay", () => {
    const met = { ...hinted, overpaidNote: null, overpayHint: { text: "✓ Overpaid by 1.", met: true } };
    expect(said(met).at(-1)).toContain("✓ Overpaid by 1.");
  });

  it("is lit once met, with room to spare too", () => {
    const met = { ...hinted, overpayHint: { text: "✓ Overpaid.", met: true } };
    expect(paymentBoxLines(met, "Spend 1.", false)).toContainEqual({ text: "✓ Overpaid.", lit: true });
    expect(paymentBoxLines(hinted, "Spend 1.", false).some((line) => line.lit)).toBe(false);
  });

  it("carries the count alone, for a box too narrow for the sentence", () => {
    const met = { ...hinted, overpayHint: { text: "✓ Overpaid by 1: words.", short: "✓ Overpaid by 1", met: true } };
    expect(closedPaymentBoxLines(met, false).find((line) => line.lit)?.short).toBe("✓ Overpaid by 1");
  });
});
