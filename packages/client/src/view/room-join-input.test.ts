import { describe, expect, it } from "vitest";
import { joinLinkFromInput, tidyJoinInput } from "./room-join-input.js";

const official = { target: "ABC234", server: null };

describe("joinLinkFromInput", () => {
  it("reads a code in any case, with dashes", () => {
    expect(joinLinkFromInput("abc-234")).toEqual(official);
    expect(joinLinkFromInput(" abc 234 ")).toEqual(official);
  });
  it("reads a pasted web link and an app link", () => {
    expect(joinLinkFromInput("https://marvel.champions-digital-game.com/#join=abc234")).toEqual(official);
    expect(joinLinkFromInput("marvelchampions://join/abc234")).toEqual(official);
  });
  it("reads the server a pasted link names (#1456)", () => {
    const there = { target: "ABC234", server: "https://rooms.example.com" };
    expect(
      joinLinkFromInput("https://marvel.champions-digital-game.com/#join=ABC234&server=rooms.example.com"),
    ).toEqual(there);
    expect(joinLinkFromInput("marvelchampions://join/abc234?server=rooms.example.com")).toEqual(there);
  });
  it("is null until it names a room", () => {
    expect(joinLinkFromInput("")).toBeNull();
    expect(joinLinkFromInput("ABC")).toBeNull();
    expect(joinLinkFromInput("ILO000")).toBeNull();
  });
});

describe("tidyJoinInput", () => {
  it("uppercases a code and leaves a link alone", () => {
    expect(tidyJoinInput("abc 234")).toBe("ABC234");
    expect(tidyJoinInput("https://x.test/#join=abc234")).toBe("https://x.test/#join=abc234");
  });
});
