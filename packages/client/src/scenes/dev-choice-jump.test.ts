import { expect, test } from "vitest";
import { choiceSourceOf } from "../view/choice-source.js";
import { cardName } from "../view/names.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";

/** `?screen=choice` (`boot-dev-jump.ts`) must reach a Crimson Bands pick with two enemies, or the sheet never opens (#1135). */
test("Klaw seed 7 reaches Crimson Bands of Cyttorak's enemy pick with two candidates", async () => {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "klaw",
    difficulty: "standard",
    players: [{ starterDeckId: "drs-protection" }],
    seed: 7,
  });
  for (let step = 0; step < 12 && store.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = store.state.legal.actions;
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
  }
  let legal = store.state.legal?.actions;
  if (legal?.kind === "turn") {
    const flip = legal.legal.find((e) => e.action.kind === "changeForm");
    if (flip) await store.dispatch(flip.example);
  }
  legal = store.state.legal?.actions;
  if (legal?.kind !== "turn") throw new Error("expected a turn");
  const spell = legal.legal.find(
    (e) => e.action.kind === "useAbility" && e.action.abilityId === "09001a.spell-mastery",
  );
  if (!spell) throw new Error("expected Spell Mastery");
  await store.dispatch(spell.example);
  const after = store.state.legal?.actions;
  if (after?.kind !== "choice" || after.choice.prompt.kind !== "chooseTarget")
    throw new Error("expected a chooseTarget");
  expect(after.choice.options.length).toBeGreaterThanOrEqual(2);
  const source = choiceSourceOf(store.state.game!, after.choice);
  expect(cardName(store.state.game!, source!.instanceId)).toBe("Crimson Bands of Cyttorak");
}, 120_000);
