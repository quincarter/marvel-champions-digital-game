import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { allyAttachmentsReached, startAllyAttachmentsGame } from "./dev-ally-attachments-game.js";
import { SessionStore } from "./session-store.js";

describe("the ally attachments dev game", () => {
  test("Stinger holds two upgrades and a minion carries one", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startAllyAttachmentsGame(store);
    expect(store.state.error).toBeNull();
    expect(allyAttachmentsReached(store.state.game!)).toBe(true);
  }, 120_000);
});
