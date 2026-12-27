import { cardOf, type Command, type InstanceId } from "@mc/engine";
import { afterEach, expect, it } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { startAttackersGame } from "../store/dev-attackers-game.js";
import { nextTurn } from "../store/dev-game-steps.js";
import { PLAY_AREA_FULL_CONFIG, playAreaFullState, withEnemies } from "../store/dev-play-area-full-game.js";
import { SessionStore } from "../store/session-store.js";
import { guardedBy } from "./attack-bar.js";
import { basicRefusalWords } from "./basic-refusal-words.js";
import { targetingPanelOf } from "./targeting-panel.js";
import { thwartRefusalWording } from "./thwart-bar.js";

it("names the cards that keep a target from a basic attack or thwart", async () => {
  const store = new SessionStore(new DevStateHost(withEnemies(await playAreaFullState()), POOL_DEPS));
  await store.start(PLAY_AREA_FULL_CONFIG);
  await nextTurn(store);
  const game = store.state.game!;
  const ally = game.players[0]!.playArea.find((id) => cardOf(game, id)?.type === "ally")!;
  const named = (name: string) =>
    Object.values(game.instances).find((each) => each.faceup && cardOf(game, each.instanceId)?.name === name)!;
  const guard = named("Hydra Mercenary");
  const engagedWith = game.players[0]!.playerId;
  const guarded = { ...game, instances: { ...game.instances, [guard.instanceId]: { ...guard, engagedWith } } };
  expect(guardedBy(guarded, POOL_DEPS, ally, game.activeVillainId)).toBe("Hydra Mercenary has Guard");
  expect(guardedBy(game, POOL_DEPS, ally, game.activeVillainId)).toBeNull();
  expect(guardedBy(guarded, POOL_DEPS, ally, named("Sandman").instanceId)).toBeNull();
  const scheme = game.mainScheme.instanceId;
  expect(thwartRefusalWording(game, POOL_DEPS, ally, scheme)).toBe("Crisis icon: Crowd Control");
  const open = {
    ...game,
    instances: Object.fromEntries(
      Object.entries(game.instances).filter(([id]) => id !== named("Crowd Control").instanceId),
    ),
  };
  expect(thwartRefusalWording(open as typeof game, POOL_DEPS, ally, scheme)).toBe("No threat to remove");
});

/** Why a whole power is greyed, as the engine words it. */
const GREYED = [
  "character is exhausted",
  "identity is exhausted",
  "form may only be changed once each round",
  "alter-egos cannot attack or thwart",
  "recovery is an alter-ego power",
  "you cannot recover",
  "an identity with no damage cannot recover",
];

/** The same command at another target, whichever of the two powers it is. */
const aimedAt =
  (command: Command) =>
  (id: InstanceId): Command =>
    ({ ...command, [command.type === "basicAttack" ? "targetInstanceId" : "schemeInstanceId"]: id }) as Command;

afterEach(useEnglish);

it("puts every word of the outcome and the refusals into Spanish", async () => {
  const store = new SessionStore(new LocalEngineHost());
  await startAttackersGame(store);
  const { game, legal } = store.state;
  const { actions } = legal!;
  if (actions.kind !== "turn") throw new Error("not a turn");
  const said = (lang: "en" | "es") => {
    if (lang === "en") useEnglish();
    else useSpanish();
    return actions.legal
      .filter((entry) => ["basicAttack", "basicThwart"].includes(entry.action.kind))
      .flatMap((entry) => {
        const source = { label: "", name: "", instanceId: game!.players[0]!.identity.instanceId };
        const panel = targetingPanelOf(game!, entry, source, aimedAt(entry.example), POOL_DEPS);
        return [...panel.options.flatMap((each) => each.lines), ...panel.refusals!.map((each) => each.label)];
      });
  };
  const [english, spanish] = [said("en"), said("es")];
  expect(english.length).toBeGreaterThan(4);
  expect(spanish).toHaveLength(english.length);
  for (const [i, line] of spanish.entries()) expect(line).not.toBe(english[i]);
  for (const message of ["that enemy is in another game area", "Seduced: you cannot make basic attacks", ...GREYED])
    expect(basicRefusalWords(message)).not.toBe(message);
  expect(basicRefusalWords("something new")).toBe("something new");
});
