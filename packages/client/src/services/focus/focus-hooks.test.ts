import { describe, expect, it, vi } from "vitest";
import { revealStopIn } from "./focus-hooks.js";

describe("revealStopIn", () => {
  it("scrolls the named stop into view, nearest edge, and leaves the others alone", () => {
    const share = { scrollIntoView: vi.fn() } as unknown as Element;
    const deck = { scrollIntoView: vi.fn() } as unknown as Element;
    revealStopIn(
      [
        { id: "rail:deck", element: deck },
        { id: "games:share", element: share },
      ],
      "games:share",
    );
    expect(share.scrollIntoView).toHaveBeenCalledWith({ block: "nearest", inline: "nearest" });
    expect(deck.scrollIntoView).not.toHaveBeenCalled();
  });

  it("does nothing for a stop that is not there", () => {
    expect(() => revealStopIn([], "games:share")).not.toThrow();
  });
});
