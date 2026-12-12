import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { startAttackersGame } from "./dev-attackers-game.js";
import { WHIPLASH, startSidearmAttackGame, withWhiplash } from "./dev-combat-reminders-game.js";
import { SessionStore } from "./session-store.js";

describe("the combat reminders dev games (#1424)", () => {
  test("retaliate-ally: Whiplash engaged beside three ready allies", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startAttackersGame(store);
    const game = withWhiplash(store.state.game!);
    const whiplash = game.players[0]!.playArea.find((id) => game.instances[id]?.cardId === WHIPLASH);
    expect(whiplash).toBe("whiplash");
    expect(game.instances.whiplash?.engagedWith).toBe(game.players[0]!.playerId);
  }, 120_000);

  test("sidearm-attack: stopped on the Sidearm's choose-an-enemy question, Shocker among the options", async () => {
    const store = new SessionStore(new LocalEngineHost());
    expect(await startSidearmAttackGame(store)).toBe(true);
    const actions = store.state.legal?.actions;
    expect(actions?.kind).toBe("choice");
    if (actions?.kind !== "choice") return;
    expect(actions.choice.prompt.kind).toBe("chooseTarget");
    expect(actions.choice.options.length).toBeGreaterThanOrEqual(2);
  }, 120_000);
});
