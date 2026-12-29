import { describe, expect, test } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { startOneOfEffects, startResponse, startSchemePick } from "../store/dev-asked-box-game.js";
import { SessionStore } from "../store/session-store.js";
import { answersInBox, askedBoxOf } from "./asked-box.js";

async function asked(start: typeof startOneOfEffects, seats = 1) {
  const store = new SessionStore(new LocalEngineHost());
  await start(store, seats);
  const state = store.state.game!;
  const choice = state.pendingChoice!;
  const viewer = choice.playerId;
  return {
    state,
    choice,
    box: () =>
      askedBoxOf({
        state,
        choice,
        copies: new Map(),
        viewer,
        perspectiveId: viewer,
        epic: null,
        deps: gameDeps(),
      }),
  };
}

describe("the box that asks beside the asking card", () => {
  test("one of several effects names its card, offers what can be chosen and says why the rest cannot", async () => {
    const { state, choice, box } = await asked(startOneOfEffects);
    expect(answersInBox(state, choice)).toBe(true);
    const drawn = box();
    expect(drawn.asker?.name).toBe("Nick Fury");
    expect(drawn.direct).toBe(true);
    expect(drawn.rows.map((row) => row.kind)).toEqual(["barred", "option", "option"]);
    expect(drawn.rows[0]).toMatchObject({ why: "Not available: no scheme has threat on it." });
    expect(drawn.lines.join(" ")).not.toContain("choose one");
  }, 120_000);

  test("one Response alone is its card's question, to use or pass", async () => {
    const { state, choice, box } = await asked(startResponse);
    expect(answersInBox(state, choice)).toBe(true);
    const drawn = box();
    expect(drawn.asker?.name).toBe("Daredevil");
    expect(drawn.lone?.label).toBe("Daredevil");
    expect(drawn.rows).toEqual([]);
  }, 120_000);

  test("a pick of schemes is asked on the table, not in the box", async () => {
    const { state, choice } = await asked(startSchemePick);
    expect(answersInBox(state, choice)).toBe(false);
  }, 120_000);
});
