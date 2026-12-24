import { describe, expect, it, vi } from "vitest";
import type { SessionStore } from "../../../store/session-store.js";
import { concedeGame } from "../concede-game.js";

const store = (accepts: boolean, error: string | null, perspectiveId: string | null = "p1", inFlight = false) => {
  const dispatch = vi.fn(async () => accepts);
  return { dispatch, store: { state: { perspectiveId, error, inFlight }, dispatch } as unknown as SessionStore };
};

describe("Concede from Pause", () => {
  it("is null once the game is conceded", async () => {
    const { store: over, dispatch } = store(true, null);
    expect(await concedeGame(over)).toBeNull();
    expect(dispatch).toHaveBeenCalledWith({ type: "concede", playerId: "p1" });
  });

  it("says why it did not go through, for the setup screen shows no error of its own", async () => {
    expect(await concedeGame(store(false, "The game is over.").store)).toBe("Not accepted: The game is over.");
  });

  it("still says so with no reason given, or no player to concede for", async () => {
    const words = "Not accepted: That answer was not accepted.";
    expect(await concedeGame(store(false, null).store)).toBe(words);
    expect(await concedeGame(store(true, null, null).store)).toBe(words);
    // An error an earlier answer left is not why this one was refused.
    expect(await concedeGame(store(false, "Not enough resources.", "p1", true).store)).toBe(words);
    expect(await concedeGame(store(false, "Not enough resources.", null).store)).toBe(words);
  });
});
