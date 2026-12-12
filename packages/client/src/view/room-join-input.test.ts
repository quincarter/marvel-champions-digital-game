import { describe, expect, it } from "vitest";
import { joinTargetFromInput, tidyJoinInput } from "./room-join-input.js";

describe("joinTargetFromInput", () => {
  it("reads a code in any case, with dashes", () => {
    expect(joinTargetFromInput("abc-234")).toBe("ABC234");
    expect(joinTargetFromInput(" abc 234 ")).toBe("ABC234");
  });
  it("reads a pasted web link and an app link", () => {
    expect(joinTargetFromInput("https://marvel.champions-digital-game.com/#join=abc234")).toBe("ABC234");
    expect(joinTargetFromInput("marvelchampions://join/abc234")).toBe("ABC234");
  });
  it("is null until it names a room", () => {
    expect(joinTargetFromInput("")).toBeNull();
    expect(joinTargetFromInput("ABC")).toBeNull();
    for (const part of ["ABC234-", "ABC234-7", "ABC234-7K4PQ"]) expect(joinTargetFromInput(part)).toBeNull();
    expect(joinTargetFromInput("ILO000")).toBeNull();
  });
});

describe("tidyJoinInput", () => {
  it("uppercases a code and leaves a link alone", () => {
    expect(tidyJoinInput("abc 234")).toBe("ABC234");
    expect(tidyJoinInput("https://x.test/#join=abc234")).toBe("https://x.test/#join=abc234");
  });
});

describe("a claim code after the room's code (#886)", () => {
  it("reads a pair, with a dash, spaces or neither case", () => {
    expect(joinTargetFromInput("ABC234-7K4PQ2")).toBe("ABC234-7K4PQ2");
    expect(joinTargetFromInput("abc234 7k4pq2")).toBe("ABC234-7K4PQ2");
    expect(joinTargetFromInput(" abc234 - 7k4pq2 ")).toBe("ABC234-7K4PQ2");
  });
  it("reads a pair out of a pasted link", () => {
    expect(joinTargetFromInput("https://x.test/#join=ABC234-7K4PQ2")).toBe("ABC234-7K4PQ2");
    expect(joinTargetFromInput("marvelchampions://join/abc234-7k4pq2")).toBe("ABC234-7K4PQ2");
  });
  it("is null for a pair with a claim code that is not one", () => {
    expect(joinTargetFromInput("ABC234-7K4P")).toBeNull();
    expect(joinTargetFromInput("ABC234-7K4PQ0")).toBeNull();
  });

  // 12 characters with a dash is the shape of a room id (a link's own), so a half-typed claim code reads as one: the room
  // answers "not found" for it. Known, and only for the one length.
  it("puts the dash in as the second part is typed, one character at a time", () => {
    let field = "";
    for (const key of "abc2347k4pq2") {
      field = tidyJoinInput(field + key);
    }
    expect(field).toBe("ABC234-7K4PQ2");
  });
  it("keeps a dash typed after the room's code, and lets it be rubbed out", () => {
    expect(tidyJoinInput("ABC234-")).toBe("ABC234-");
    expect(tidyJoinInput("abc234 ")).toBe("ABC234-");
    // Backspace over the dash: the field reads ABC234 again, and the dash is not put back.
    expect(tidyJoinInput("ABC234")).toBe("ABC234");
    // Backspace over the first claim character leaves the dash, as typed.
    expect(tidyJoinInput("ABC234-")).toBe("ABC234-");
  });
  it("tidies spaces and a dash anywhere in a pasted pair", () => {
    expect(tidyJoinInput("abc 234 7k4 pq2")).toBe("ABC234-7K4PQ2");
    expect(tidyJoinInput("abc234-7k4-pq2")).toBe("ABC234-7K4PQ2");
  });
  it("leaves a link whole, and a long pasted pair with more than a claim code alone", () => {
    expect(tidyJoinInput("https://x.test/#join=ABC234-7K4PQ2")).toBe("https://x.test/#join=ABC234-7K4PQ2");
    expect(tidyJoinInput("marvelchampions://join/ABC234-7K4PQ2")).toBe("marvelchampions://join/ABC234-7K4PQ2");
  });
});
