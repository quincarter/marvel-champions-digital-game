import { describe, expect, it } from "vitest";
import { planAttachmentChips, type ChipInput } from "./attachment-chip-plan.js";

const plain: ChipInput = { height: 20, usable: false, owed: false, numbered: false };
const usable: ChipInput = { ...plain, usable: true };
const owed: ChipInput = { ...plain, owed: true };
const damaged: ChipInput = { ...plain, numbered: true };
const room = (limit: number) => (reserved: number) => reserved <= limit;
const base = { unmeasured: 0, identity: true, countHeight: 20 };

describe("planAttachmentChips", () => {
  it("shows every chip, with no count row, when they all fit", () => {
    const plan = planAttachmentChips({ ...base, chips: [plain, plain], fits: room(100) });
    expect(plan.shown).toEqual([0, 1]);
    expect(plan.countRow).toBe(false);
  });

  it("collapses the plain chip and keeps the usable one", () => {
    const plan = planAttachmentChips({ ...base, chips: [plain, usable, plain], fits: room(40) });
    expect(plan.shown).toEqual([1]);
    expect(plan.hidden).toEqual([0, 2]);
    expect(plan.countRow).toBe(true);
    expect(plan.hiddenUsable).toBe(false);
  });

  it("collapses a plain chip before a numbered one, and a numbered one before an owed one", () => {
    expect(planAttachmentChips({ ...base, chips: [damaged, plain, plain], fits: room(40) }).shown).toEqual([0]);
    expect(planAttachmentChips({ ...base, chips: [owed, damaged, plain], fits: room(40) }).shown).toEqual([0]);
  });

  it("flags the count row when it has to hide a usable or owed chip", () => {
    const plan = planAttachmentChips({ ...base, chips: [usable, owed], fits: room(20) });
    expect(plan.countRow).toBe(true);
    expect(plan.shown).toEqual([]);
    expect(plan.hiddenUsable).toBe(true);
    expect(plan.hiddenOwed).toBe(true);
  });

  it("counts attachments past the measured chips", () => {
    const plan = planAttachmentChips({ ...base, unmeasured: 1, chips: [plain], fits: room(100) });
    expect(plan.countRow).toBe(true);
    expect(plan.shown).toEqual([0]);
  });

  it("gives only an identity a count row", () => {
    const plan = planAttachmentChips({ ...base, identity: false, chips: [plain, plain], fits: room(20) });
    expect(plan.countRow).toBe(false);
    expect(plan.shown).toEqual([0]);
  });

  it("falls back to the overflow when not even the count row fits", () => {
    const plan = planAttachmentChips({ ...base, chips: [plain, plain], fits: room(10) });
    expect(plan.countRow).toBe(false);
    expect(plan.shown).toEqual([]);
  });

  it("flags a usable or owed attachment past the measured chips", () => {
    const plan = planAttachmentChips({
      ...base,
      unmeasured: 1,
      unmeasuredUsable: true,
      unmeasuredOwed: true,
      chips: [plain],
      fits: room(100),
    });
    expect(plan.hiddenUsable).toBe(true);
    expect(plan.hiddenOwed).toBe(true);
  });
});
