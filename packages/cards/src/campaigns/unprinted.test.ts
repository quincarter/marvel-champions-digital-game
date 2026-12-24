/**
 * The client's Mission guide prints every instruction without `unprinted` when a box's rulebook is not loaded, so a
 * note to the engine's reader must carry the flag (#1678).
 */
import { describe, expect, it } from "vitest";
import { CAMPAIGNS, campaignInstructionsOf } from "./index.js";

const all = Object.values(CAMPAIGNS).flatMap(campaignInstructionsOf);

/** "(Not printed: …)", "(The heal half of …)", "(Composition half of …)", "(Balanced house rule: …)". */
const NOTE = /^\((?:Not printed|[^:)]*\bhalf\b|Balanced house rule)/;

/** A step that says it is there for another one. */
const SERVES_ANOTHER = /(?:by the next instruction|for the instructions that follow)\.?$/;

describe("campaign instructions a player may read", () => {
  it("flags every engine note, house rule and half of a sentence", () => {
    const notes = all.filter((instruction) => NOTE.test(instruction.text));
    expect(notes.length).toBeGreaterThan(0);
    expect(notes.filter((instruction) => !instruction.unprinted).map((instruction) => instruction.id)).toEqual([]);
  });

  it("flags every step that only serves another instruction", () => {
    const steps = all.filter((instruction) => SERVES_ANOTHER.test(instruction.text));
    expect(steps.length).toBeGreaterThan(0);
    expect(steps.filter((instruction) => !instruction.unprinted).map((instruction) => instruction.id)).toEqual([]);
  });

  it.each(Object.entries(CAMPAIGNS))("%s flags instructions of the same text alike", (_, campaign) => {
    const flags = new Map<string, boolean>();
    const mismatched = campaignInstructionsOf(campaign).filter((instruction) => {
      const flag = instruction.unprinted === true;
      const first = flags.get(instruction.text) ?? flag;
      flags.set(instruction.text, first);
      return first !== flag;
    });
    expect(mismatched.map((instruction) => instruction.id)).toEqual([]);
  });

  it("flags MojoMania's first genre set step, which the insert does not print", () => {
    expect(all.find((instruction) => instruction.id === "mojo.s1.composition.sets")?.unprinted).toBe(true);
  });
});
