import { describe, expect, it } from "vitest";
import { closedPaymentBoxLines } from "./payment-box-lines.js";
import type { PaymentView } from "./payment-model.js";
import { lineSteps } from "./prompt-box-layout.js";

const payment: PaymentView = {
  priceNote: null,
  searchNote: null,
  outstanding: [{ type: "physical", count: 1 }],
  counterNotes: ["Web-Shooter 3 → 2"],
  overpaidNote: "Overpaid by 1",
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
