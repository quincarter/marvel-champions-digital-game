/** What the yellow box says a card in play can be used for, over every ally, upgrade and support there is. */
import { afterAll, beforeAll, expect, test } from "vitest";
import type { AbilityId } from "@mc/content";
import type { GameState, InstanceId } from "@mc/engine";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { useEnglish } from "../i18n/test-language.js";
import { startAbilityDragGame } from "../store/dev-ability-drag-game.js";
import { SessionStore } from "../store/session-store.js";
import { abilityParagraphAmong, sourceCardPanelFor } from "./choice-source-panel.js";
import { useWordsOf } from "./hand-use-choice.js";

const MUNITIONS_BUNKER = "23003";
const deps = gameDeps();
let game: GameState;
let slot: InstanceId;

/** The game with a card in the player's hand turned into `code`, which is all its words depend on. */
const holding = (code: string): GameState =>
  ({
    ...game,
    instances: { ...game.instances, [slot]: { ...game.instances[slot]!, cardId: code } },
  }) as GameState;
const wordsOf = (code: string, uses: readonly string[]): readonly string[] => {
  const state = holding(code);
  const panel = sourceCardPanelFor(state, slot, state.players[0]!.playerId, deps);
  return useWordsOf(state, panel, uses as AbilityId[], deps);
};

beforeAll(async () => {
  useEnglish();
  const store = new SessionStore(new LocalEngineHost());
  await startAbilityDragGame(store);
  game = store.state.game!;
  slot = game.players[0]!.hand[0]!;
}, 120_000);
afterAll(useEnglish);

test("the one ability there is to use is told apart from the other form's", () => {
  expect(wordsOf(MUNITIONS_BUNKER, ["23003.munitions-bunker-hero-action"])).toEqual([
    expect.stringMatching(/^Hero Action: .*move each ammo counter/),
  ]);
});

test("every Action of every ally, upgrade and support has its own words", () => {
  const unclear: string[] = [];
  let several = 0;
  for (const card of Object.values(game.cardPool)) {
    if (card.type !== "ally" && card.type !== "upgrade" && card.type !== "support") continue;
    const actions = card.abilities
      .filter(({ id }) => deps.abilities[id]?.trigger.kind === "action")
      .map(({ id }) => id);
    if (actions.length === 0) continue;
    if (actions.length > 1) several++;
    const words = wordsOf(card.id, actions);
    if (words.length !== actions.length || new Set(words.map((line) => line.slice(3))).size !== actions.length)
      unclear.push(card.id);
  }
  expect(several).toBeGreaterThan(5);
  expect(unclear).toEqual([]);
});

test("the Spanish card text tells the forms apart too", () => {
  const text = "Acción de alter ego: Agota esta carta.\nAcción de Héroe: Mueve cada contador.";
  const [alterEgo, hero] = [
    { kind: "action", form: "alterEgo" },
    { kind: "action", form: "hero" },
  ] as const;
  expect(abilityParagraphAmong(text, hero, [alterEgo, hero])).toMatch(/^Acción de Héroe/);
  expect(abilityParagraphAmong(text, alterEgo, [alterEgo, hero])).toMatch(/^Acción de alter ego/);
});
