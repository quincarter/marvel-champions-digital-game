/**
 * The game `e2e/defend-text-size.spec.ts` draws: Rhino with a Charge attached attacks Iron Man, who has a ready
 * Mockingbird. Her card is the fullest a defend sheet has: the damage that defeats her, and Overkill.
 */
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { applyCommands, type Command, type PlayerId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { defeatLineOf, defendChoiceViewOf } from "./defend-choice.js";
import { defendOptionNoteLines, defendSheetNoteLines } from "./villain-defend-layout.js";

const replay = JSON.parse(
  readFileSync(new URL("./fixtures/defend-overkill-ally-replay.json", import.meta.url), "utf8"),
) as {
  readonly config: Parameters<EngineSessionCore["start"]>[0];
  readonly commands: readonly { readonly command: Command }[];
};

test("an ally Overkill can defeat: the short card says the threshold and the keyword, a line each", async () => {
  const core = new EngineSessionCore({ storage: new MemoryGameStorage() });
  await core.start(replay.config);
  const result = applyCommands(
    core.save().initialState,
    replay.commands.map(({ command }) => command),
    POOL_DEPS,
  );
  if (!result.ok) throw new Error(result.error.message);
  const { state } = result;
  expect(state.pendingChoice?.prompt.kind).toBe("declareDefender");
  const view = defendChoiceViewOf(state, state.pendingChoice!, POOL_DEPS, "p1" as PlayerId, [])!;
  expect(view.options.map((o) => o.title)).toEqual(["No defense", "You defend", "Mockingbird defends"]);

  const [decline, , ally] = view.options;
  expect(ally!.defenderInstanceId).toBe("i33");
  expect(defeatLineOf(ally!)).toBe("DEFEATED AT 5+");
  // The keywords leave the threshold out, so a card that shortens its sentences has to say both.
  expect(ally!.consequencesShort).toBe("Overkill 5");
  expect(defendSheetNoteLines(ally!)).toBe(2);
  // The docked panel reserves the threshold's line itself, so its own count has the keyword alone.
  expect(defendOptionNoteLines(ally!)).toBe(1);

  expect(defeatLineOf(decline!)).toBeNull();
  expect(defendSheetNoteLines(decline!)).toBe(0);
});
