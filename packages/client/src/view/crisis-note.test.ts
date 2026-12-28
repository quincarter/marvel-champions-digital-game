import { describe, expect, it } from "vitest";
import { withCrisisNote } from "./crisis-note.js";

const side = (name: string, crisis = true, areaLabel: string | null = null) => ({ name, crisis, areaLabel });
const main = (areaLabel: string | null = null): { areaLabel: string | null; crisisNote?: string } => ({ areaLabel });

describe("the crisis to clear first", () => {
  it("names the one side scheme with a crisis icon, and counts several", () => {
    expect(withCrisisNote(main(), [side("Bomb Scare", false), side("Crowd Control")]).crisisNote).toBe(
      "Crisis: clear Crowd Control first",
    );
    expect(withCrisisNote(main(), [side("A"), side("B")]).crisisNote).toBe("Crisis: clear 2 schemes first");
  });

  it("says nothing without a crisis, or for one in another game area", () => {
    expect(withCrisisNote(main(), [side("Bomb Scare", false)]).crisisNote).toBeUndefined();
    expect(withCrisisNote(main("vs Hulk"), [side("A", true, "vs Thor")]).crisisNote).toBeUndefined();
  });
});
