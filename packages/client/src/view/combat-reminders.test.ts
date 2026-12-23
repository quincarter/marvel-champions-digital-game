/**
 * The combat reminders of #1424, against real engine games: nothing here is a hand-built fixture of what the engine
 * says, so each line proves the number comes from the engine's own preview or the abilities' own trigger patterns.
 */
import { describe, expect, test, vi } from "vitest";
import { draw, interrupt, preventDamage, when, YOUR_IDENTITY } from "@mc/cards";
import { cardId } from "@mc/content";
import { t } from "../i18n/translate.js";
import {
  applyCommand,
  cardOf,
  defenseBarFor,
  defendPreview,
  legalActions,
  maxHitPoints,
  remainingHitPoints,
  type Command,
  type DefendOptionPreview,
  type GameState,
  type InstanceId,
  type PendingChoice,
  type PlannedDefense,
  type PlayerId,
} from "@mc/engine";
import { setArtLanguage } from "../art/art-source.js";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { startAttackersGame } from "../store/dev-attackers-game.js";
import { SHOCKER, startSidearmAttackGame, withWhiplash } from "../store/dev-combat-reminders-game.js";
import { SessionStore } from "../store/session-store.js";
import { loadCardText, resetCardTextForTest } from "./card-text.js";
import { optionPreventionsOf } from "./choice-prevention.js";
import { attackedEnemyNotesOf, attackSaverTagOf, defenseRemindersOf } from "./combat-reminders.js";
import { combatNotesOf, defendChoiceViewOf } from "./defend-choice.js";
import { targetingPanelOf } from "./targeting-panel.js";

/** `code`'s first copy of `player` moved into their hand (state surgery, as the cards package's harness does). */
function inHand(state: GameState, player: PlayerId, code: string): GameState {
  const owner = state.players.find((seat) => seat.playerId === player)!;
  const id = [...owner.hand, ...owner.deck, ...owner.discard].find(
    (candidate) => state.instances[candidate]?.cardId === code,
  );
  if (!id) throw new Error(`${player} has no ${code}`);
  return {
    ...state,
    players: state.players.map((seat) =>
      seat.playerId === player
        ? {
            ...seat,
            deck: seat.deck.filter((x) => x !== id),
            discard: seat.discard.filter((x) => x !== id),
            hand: [...seat.hand.filter((x) => x !== id), id],
          }
        : seat,
    ),
  };
}

/** Every copy of `code` out of the player's hand, back under their deck. */
function outOfHand(state: GameState, player: PlayerId, code: string): GameState {
  return {
    ...state,
    players: state.players.map((seat) => {
      if (seat.playerId !== player) return seat;
      const out = seat.hand.filter((id) => state.instances[id]?.cardId === code);
      return { ...seat, hand: seat.hand.filter((id) => !out.includes(id)), deck: [...seat.deck, ...out] };
    }),
  };
}

/** A card in play under the player's control, relabeled from the top of their deck, with `counters` on it. */
function withInPlay(
  state: GameState,
  viewer: PlayerId,
  code: string,
  counters: Readonly<Record<string, number>> = {},
): GameState {
  const id = state.players.find((one) => one.playerId === viewer)!.deck[0]!;
  return {
    ...state,
    players: state.players.map((one) =>
      one.playerId === viewer
        ? { ...one, deck: one.deck.filter((other) => other !== id), playArea: [...one.playArea, id] }
        : one,
    ),
    instances: {
      ...state.instances,
      [id]: { ...state.instances[id]!, cardId: cardId(code), faceup: true, controllerId: viewer, counters },
    },
  };
}

async function playToDeclareDefender(
  deck: string,
  seed: number,
): Promise<{ state: GameState; choice: PendingChoice; viewer: PlayerId }> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({ scenarioId: "rhino", difficulty: "standard", players: [{ starterDeckId: deck }], seed });
  const viewer = store.state.game!.players[0]!.playerId;
  let changedForm = false;
  for (let step = 0; step < 40; step++) {
    const legal = store.state.legal;
    if (!legal) break;
    if (legal.actions.kind === "choice") {
      const { choice } = legal.actions;
      if (choice.prompt.kind === "declareDefender") return { state: store.state.game!, choice, viewer };
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
      continue;
    }
    if (legal.actions.kind !== "turn") break;
    if (!changedForm) {
      changedForm = true;
      const toHero = legal.actions.legal.find((entry) => entry.action.kind === "changeForm");
      if (toHero) {
        await store.dispatch(toHero.example);
        continue;
      }
    }
    const end = legal.actions.legal.find((entry) => entry.action.kind === "endTurn");
    if (!end) break;
    await store.dispatch(end.example);
  }
  throw new Error("never reached a declareDefender choice");
}

/** The enemy whose attack the defend prompt is about. */
function attackerOf(choice: PendingChoice): InstanceId {
  if (choice.prompt.kind !== "declareDefender") throw new Error("not a defend prompt");
  return choice.prompt.attack.enemyInstanceId;
}

/** The open prompt's "No defense", and the viewer's own hero defending, as the engine previews them. */
const noDefense = (state: GameState): PlannedDefense =>
  defendPreview(state, POOL_DEPS)!.find((option) => option.defenderInstanceId === null)!;
const heroDefends = (state: GameState, viewer: PlayerId): PlannedDefense => {
  const hero = state.players.find((seat) => seat.playerId === viewer)!.identity.instanceId;
  return defendPreview(state, POOL_DEPS)!.find((option) => option.defenderInstanceId === hero)!;
};
const saverTag = (state: GameState, choice: PendingChoice, viewer: PlayerId): string | null =>
  attackSaverTagOf(state, POOL_DEPS, viewer, attackerOf(choice), noDefense(state));

/** An option of an attack that is not the open prompt's, dealing `damage` to its target. */
const plannedOption = (
  viewer: PlayerId,
  target: InstanceId,
  over: Partial<PlannedDefense> & { readonly damage?: number } = {},
): PlannedDefense => {
  const { damage = 2, ...rest } = over;
  return {
    defenderInstanceId: null,
    basicDefense: false,
    targetInstanceId: target,
    damagedInstanceId: target,
    targetPlayerId: viewer,
    exhausts: [],
    defenseReduction: 0,
    bands: [
      {
        boostFrom: 0,
        boostTo: 0,
        damageDealt: damage,
        damageTaken: damage,
        toughSpent: false,
        defeated: false,
        overkillToInstanceId: null,
        overkillAmount: 0,
        retaliateToAttacker: 0,
      },
    ],
    ...rest,
  };
};

const COUNTER_PUNCH = "01077";
const BACKFLIP = "01003";

describe("defense reminders on the You defend option (#1424 item 1)", () => {
  test("a Response to your hero defending in hand is listed with what it does; with none in hand there is no list", async () => {
    const { state, choice, viewer } = await playToDeclareDefender("core-black-panther-protection", 5);
    const withCard = inHand(state, viewer, COUNTER_PUNCH);
    const view = defendChoiceViewOf(withCard, choice, POOL_DEPS, viewer, [])!;
    const own = view.options.find((option) => option.title === "You defend")!;
    expect(own.reminders).toHaveLength(1);
    expect(own.reminders[0]).toContain("Counter-Punch");
    expect(own.reminders[0]).toMatch(/defends/);
    expect(own.reminderNames).toEqual(["Counter-Punch"]);
    // Only the player's own character carries them, and "No defense" does not while nobody defends.
    expect(view.options.filter((option) => option.reminders.length > 0)).toHaveLength(1);

    const without = defendChoiceViewOf(outOfHand(state, viewer, COUNTER_PUNCH), choice, POOL_DEPS, viewer, [])!;
    expect(without.options.every((option) => option.reminders.length === 0)).toBe(true);
  }, 120_000);

  test("a hero a (defense) card already made the defender keeps them on both options (RRG 1.8 p. 16)", async () => {
    const { state, choice, viewer } = await playToDeclareDefender("core-black-panther-protection", 5);
    const hero = state.players.find((seat) => seat.playerId === viewer)!.identity.instanceId;
    const held = inHand(state, viewer, COUNTER_PUNCH);
    const defending: GameState = {
      ...held,
      stack: held.stack.map((frame) =>
        frame.kind === "enemyAttack" ? { ...frame, defenderInstanceId: hero, basicDefense: false } : frame,
      ),
    };
    const view = defendChoiceViewOf(defending, choice, POOL_DEPS, viewer, [])!;
    const namesOf = (title: string) => view.options.find((option) => option.title === title)!.reminderNames;
    expect(namesOf("You defend")).toEqual(["Counter-Punch"]);
    expect(namesOf("No defense")).toEqual(["Counter-Punch"]);
  }, 120_000);

  test("with Spanish card text, says what the card does and not the line printed above it (#1449 review)", async () => {
    const { state, choice, viewer } = await playToDeclareDefender("core-black-panther-protection", 5);
    const skilled = withInPlay(outOfHand(state, viewer, COUNTER_PUNCH), viewer, "38014", { judo: 3 });
    const lines = () =>
      defenseRemindersOf(skilled, POOL_DEPS, viewer, attackerOf(choice), heroDefends(skilled, viewer)).map(
        (reminder) => reminder.line,
      );
    expect(lines()).toEqual([expect.stringMatching(/^Interrupt: When you defend against an enemy attack/)]);
    vi.stubGlobal("__CARD_LANGS__", "en,es");
    setArtLanguage("es");
    try {
      await loadCardText("es");
      expect(lines()).toEqual([expect.stringMatching(/^Interrupción: cuando defiendas contra un ataque enemigo/)]);
    } finally {
      setArtLanguage("en");
      vi.unstubAllGlobals();
      resetCardTextForTest();
    }
  }, 120_000);

  test("a card that answers only its own minion's attack is not listed for another enemy's (#1449 review)", async () => {
    const { state, choice, viewer } = await playToDeclareDefender("core-black-panther-protection", 5);
    const base = withWhiplash(outOfHand(state, viewer, COUNTER_PUNCH));
    const minion = "whiplash" as InstanceId;
    const id = base.players[0]!.deck[0]!;
    // Under Control (48015), on the minion.
    const attached: GameState = {
      ...base,
      players: base.players.map((seat) => ({ ...seat, deck: seat.deck.filter((one) => one !== id) })),
      instances: {
        ...base.instances,
        [id]: {
          ...base.instances[id]!,
          cardId: cardId("48015"),
          faceup: true,
          controllerId: viewer,
          attachedTo: minion,
        },
        [minion]: { ...base.instances[minion]!, attachments: [id] },
      },
    };
    const names = (attacker: InstanceId) =>
      defenseRemindersOf(attached, POOL_DEPS, viewer, attacker, heroDefends(attached, viewer)).map(
        (reminder) => reminder.name,
      );
    expect(names(minion)).toEqual(["Under Control"]);
    expect(names(attackerOf(choice))).toEqual([]);
  }, 120_000);

  test("another seat's hand is never read: with no viewer there is nothing", async () => {
    const { state, choice, viewer } = await playToDeclareDefender("core-black-panther-protection", 5);
    const withCard = inHand(state, viewer, COUNTER_PUNCH);
    const view = defendChoiceViewOf(withCard, choice, POOL_DEPS, null, [])!;
    expect(view.options.every((option) => option.reminders.length === 0 && option.tag === null)).toBe(true);
    expect(
      defenseRemindersOf(withCard, POOL_DEPS, viewer, attackerOf(choice), heroDefends(withCard, viewer)).map(
        (r) => r.name,
      ),
    ).toEqual(["Counter-Punch"]);
  }, 120_000);
});

describe("the Backflip tag on No defense (#1424 item 2)", () => {
  test("an event in hand whose interrupt prevents an attack's damage tags No defense; Backflip out of hand does not", async () => {
    const { state, choice, viewer } = await playToDeclareDefender("core-spider-man-justice", 2026);
    const held = inHand(state, viewer, BACKFLIP);
    expect(saverTag(held, choice, viewer)).toBe("Backflip in hand");
    const tagged = defendChoiceViewOf(held, choice, POOL_DEPS, viewer, [])!;
    expect(tagged.options.find((option) => option.kind === "decline")!.tag).toBe("Backflip in hand");
    expect(tagged.options.filter((option) => option.kind === "defender").every((option) => option.tag === null)).toBe(
      true,
    );

    const gone = outOfHand(state, viewer, BACKFLIP);
    expect(saverTag(gone, choice, viewer)).toBeNull();
    expect(
      defendChoiceViewOf(gone, choice, POOL_DEPS, viewer, [])!.options.every((option) => option.tag === null),
    ).toBe(true);
  }, 120_000);

  test.each([
    ["05005", "Wiggle Room"],
    ["14015", "Side Step"],
    ["18004", "Crosscounter"],
    ["19006", "Parry"],
    ["27014", "Jump Flip"],
  ])(
    "%s %s, which prevents any damage, is tagged like one that names an attack's (#1449 review)",
    async (code, name) => {
      const { state, choice, viewer } = await playToDeclareDefender("core-spider-man-justice", 2026);
      const base = outOfHand(state, viewer, BACKFLIP);
      const slot = base.players.find((seat) => seat.playerId === viewer)!.hand[0]!;
      const held: GameState = {
        ...base,
        instances: { ...base.instances, [slot]: { ...base.instances[slot]!, cardId: cardId(code), faceup: true } },
      };
      expect(saverTag(held, choice, viewer)).toBe(`${name} in hand`);
      const view = defendChoiceViewOf(held, choice, POOL_DEPS, viewer, [])!;
      expect(view.defenseEventsNote).not.toBe("Nothing playable in hand right now.");
    },
    120_000,
  );

  test("a card that waits on 'when an enemy attacks' is not promised: that window closed before the defender was declared", async () => {
    // Magic Barrier (45040) interrupts the enemy attack itself, which the engine opens as the attack begins, before this
    // prompt; Shadow and Steel, Arm Block and the like are the same. At the defend prompt it can no longer be played, so
    // neither the tag nor the note may say it can (#1449 review B3).
    const { state, choice, viewer } = await playToDeclareDefender("core-spider-man-justice", 2026);
    const base = outOfHand(state, viewer, BACKFLIP);
    const slot = base.players.find((seat) => seat.playerId === viewer)!.hand[0]!;
    const barrier: GameState = {
      ...base,
      instances: { ...base.instances, [slot]: { ...base.instances[slot]!, cardId: cardId("45040"), faceup: true } },
    };
    expect(barrier.players.find((seat) => seat.playerId === viewer)!.hand).toContain(slot);
    expect(saverTag(barrier, choice, viewer)).toBeNull();
    const view = defendChoiceViewOf(barrier, choice, POOL_DEPS, viewer, [])!;
    expect(view.options.every((option) => option.tag === null)).toBe(true);
    expect(view.defenseEventsNote).toBe("Nothing playable in hand right now.");
  }, 120_000);
});

describe("what a defense card certainly cannot do is not promised (#1449 Codex)", () => {
  test("another player's defense closing the attack takes the Backflip tag away", async () => {
    const { state, choice, viewer } = await playToDeclareDefender("core-spider-man-justice", 2026);
    const held = inHand(state, viewer, BACKFLIP);
    expect(saverTag(held, choice, viewer)).toBe("Backflip in hand");
    // Another seat has already resolved a "(defense)" ability for this attack (`defenseLabeledBy`): the engine's bar.
    const locked: GameState = {
      ...held,
      stack: held.stack.map((frame) =>
        frame.kind === "event" && frame.event.kind === "enemyAttack"
          ? { ...frame, defenseLabeledBy: "someone-else" as PlayerId }
          : frame,
      ),
    };
    expect(defenseBarFor(locked, viewer)).not.toBeNull();
    expect(saverTag(locked, choice, viewer)).toBeNull();
    const view = defendChoiceViewOf(locked, choice, POOL_DEPS, viewer, [])!;
    expect(view.options.every((option) => option.tag === null)).toBe(true);
  }, 120_000);

  test("a card in play that exhausts as its cost is left out once it is exhausted", async () => {
    const { state, choice, viewer } = await playToDeclareDefender("core-black-panther-protection", 5);
    const held = inHand(state, viewer, COUNTER_PUNCH);
    const id = held.players[0]!.hand.at(-1)!;
    const down = (exhausted: boolean): GameState => ({
      ...held,
      players: held.players.map((seat) => ({
        ...seat,
        hand: seat.hand.filter((one) => one !== id),
        playArea: [...seat.playArea, id],
      })),
      instances: { ...held.instances, [id]: { ...held.instances[id]!, exhausted } },
    });
    // Counter-Punch's own window, as a card in play with "Exhaust this" for its cost would have it.
    const abilities = Object.fromEntries(
      Object.entries(POOL_DEPS.abilities).map(([key, one]) => [
        key,
        key.includes(COUNTER_PUNCH) || key.includes("counter-punch") ? { ...one, cost: { exhaustSelf: true } } : one,
      ]),
    ) as typeof POOL_DEPS.abilities;
    const deps = { ...POOL_DEPS, abilities };
    const names = (exhausted: boolean) =>
      defenseRemindersOf(down(exhausted), deps, viewer, attackerOf(choice), heroDefends(down(exhausted), viewer)).map(
        (r) => r.name,
      );
    expect(names(false)).toEqual(["Counter-Punch"]);
    expect(names(true)).toEqual([]);
  }, 120_000);

  describe("an event whose cost nothing could pay (the real path, #1449)", () => {
    const SIDE_STEP = "14015"; // cost 1, one [mental] icon
    const CAPTAIN_AMERICAS_SHIELD = "03009";
    const WEB_SHOOTER = "01008"; // generates a resource for a web counter

    /** The viewer's hand cut to `codes`, each the first of their cards relabeled as that code, the rest under their deck. */
    function holding(state: GameState, viewer: PlayerId, codes: readonly string[]): GameState {
      const seat = state.players.find((one) => one.playerId === viewer)!;
      const slots = seat.hand.slice(0, codes.length);
      return {
        ...state,
        players: state.players.map((one) =>
          one.playerId === viewer
            ? { ...one, hand: slots, deck: [...one.deck, ...one.hand.filter((id) => !slots.includes(id))] }
            : one,
        ),
        instances: {
          ...state.instances,
          ...Object.fromEntries(
            slots.map((id, index) => [id, { ...state.instances[id]!, cardId: cardId(codes[index]!), faceup: true }]),
          ),
        },
      };
    }

    test("one the rest of the hand cannot pay for is left out; a resource generator in play brings it back", async () => {
      const { state, choice, viewer } = await playToDeclareDefender("core-spider-man-justice", 2026);
      // Side Step costs 1 and is the only card in hand: nothing to discard for it.
      const alone = holding(state, viewer, [SIDE_STEP]);
      expect(saverTag(alone, choice, viewer)).toBeNull();
      // With a support that makes resources in play, the cost may be paid after all.
      expect(saverTag(withInPlay(alone, viewer, WEB_SHOOTER, { web: 3 }), choice, viewer)).toBe("Side Step in hand");
    }, 120_000);

    test("Shield Block, which exhausts Captain America's Shield, is listed only with the Shield in play", async () => {
      const { state, choice, viewer } = await playToDeclareDefender("core-spider-man-justice", 2026);
      const held = holding(state, viewer, ["03005"]);
      expect(saverTag(held, choice, viewer)).toBeNull();
      expect(saverTag(withInPlay(held, viewer, CAPTAIN_AMERICAS_SHIELD), choice, viewer)).toBe("Shield Block in hand");
    }, 120_000);
  });

  // Vine Shield (16010), in play: "... remove 1 growth counter from Groot" is its cost, so without one it is never offered.
  test.each([0, 1])(
    "Vine Shield with %i growth counters on Groot",
    async (growth) => {
      const { state, choice, viewer } = await playToDeclareDefender("groot-protection", 5);
      const groot = state.players[0]!.identity.instanceId;
      const held = withInPlay(state, viewer, "16010");
      const game: GameState = {
        ...held,
        instances: { ...held.instances, [groot]: { ...held.instances[groot]!, counters: { growth } } },
      };
      const names = defenseRemindersOf(game, POOL_DEPS, viewer, attackerOf(choice), heroDefends(game, viewer)).map(
        (reminder) => reminder.name,
      );
      expect(names.includes("Vine Shield")).toBe(growth > 0);
      // What the engine then offers once the hero is declared the defender.
      const hero = applyCommand(
        game,
        { type: "resolveChoice", playerId: viewer, choiceId: choice.choiceId, selectedOptionIds: [groot] },
        POOL_DEPS,
      );
      if (!hero.ok) throw new Error(hero.error.message);
      const offered = hero.state.pendingChoice?.options.some((option) => option.label.includes("Vine Shield")) ?? false;
      expect(offered).toBe(growth > 0);
    },
    120_000,
  );

  test("the words claim a possibility, never a certainty", () => {
    for (const text of [
      t("combat.windows"),
      t("combat.windowsShort", { count: 2, names: "A, B" }),
      t("combat.windowsShortOne", { names: "A" }),
      t("combat.windowsCount", { count: 2 }),
      t("combat.windowsCountOne"),
      t("combat.saverNote", { tag: "Backflip in hand" }),
    ]) {
      expect(text).toMatch(/may/);
    }
  });
});

describe("the saver tag follows the character that takes the damage (#1449)", () => {
  const AERIAL_INTERVENTION = "42014"; // "When a character would take damage from an attack": any character, cost 0

  /** The attackers game (Captain Marvel in hero form, three allies) with Whiplash engaged, and one card relabeled in hand. */
  async function tableHolding(code: string) {
    const store = new SessionStore(new LocalEngineHost());
    await startAttackersGame(store);
    const base = withWhiplash(store.state.game!);
    const seat = base.players[0]!;
    const slot = seat.hand[0]!;
    const [ally, falcon] = seat.playArea.filter((id) => cardOf(base, id)?.type === "ally") as [InstanceId, InstanceId];
    const state: GameState = {
      ...base,
      instances: {
        ...base.instances,
        [slot]: { ...base.instances[slot]!, cardId: cardId(code), faceup: true },
        // An Aerial ally, which Aerial Intervention exhausts.
        [falcon]: { ...base.instances[falcon]!, cardId: cardId("03011") },
      },
    };
    return {
      state,
      viewer: seat.playerId,
      hero: seat.identity.instanceId,
      ally,
      enemy: "whiplash" as InstanceId,
    };
  }

  const declineOn = (viewer: PlayerId, damaged: InstanceId) => plannedOption(viewer, damaged) as DefendOptionPreview;

  test("Backflip, which names the hero, is tagged for the hero's damage but not for an ally's or a redirected one", async () => {
    const { state, viewer, hero, ally, enemy } = await tableHolding(BACKFLIP);
    expect(attackSaverTagOf(state, POOL_DEPS, viewer, enemy, plannedOption(viewer, hero))).toBe("Backflip in hand");
    expect(attackSaverTagOf(state, POOL_DEPS, viewer, enemy, plannedOption(viewer, ally))).toBeNull();
    // Psychic Misdirection and the like send the damage to an enemy: the card cannot protect that.
    expect(
      attackSaverTagOf(state, POOL_DEPS, viewer, enemy, plannedOption(viewer, hero, { damagedInstanceId: enemy })),
    ).toBeNull();
  }, 120_000);

  test("a card that prevents any damage, not only an attack's (Slippery, #1655), is tagged like Backflip", async () => {
    const { state, viewer, hero, ally, enemy } = await tableHolding(BACKFLIP);
    // Slippery is a community pack's; its wording is put on the card in hand.
    const [ability] = Object.keys(POOL_DEPS.abilities).filter((id) => id.startsWith(`${BACKFLIP}.`));
    const slippery = interrupt(when.damage(YOUR_IDENTITY), preventDamage(2), draw(2));
    const deps = { ...POOL_DEPS, abilities: { ...POOL_DEPS.abilities, [ability!]: slippery } };
    expect(attackSaverTagOf(state, deps, viewer, enemy, plannedOption(viewer, hero))).toBe("Backflip in hand");
    expect(attackSaverTagOf(state, deps, viewer, enemy, plannedOption(viewer, ally))).toBeNull();
  }, 120_000);

  test("a card that protects any character is still listed for an ally's attack", async () => {
    const { state, viewer, hero, ally, enemy } = await tableHolding(AERIAL_INTERVENTION);
    for (const damaged of [hero, ally]) {
      expect(attackSaverTagOf(state, POOL_DEPS, viewer, enemy, plannedOption(viewer, damaged))).toBe(
        "Aerial Intervention in hand",
      );
    }
  }, 120_000);

  test("the No defense option of an attack on an ally carries the tag its damage allows", async () => {
    const backflip = await tableHolding(BACKFLIP);
    const onAlly = declineOn(backflip.viewer, backflip.ally);
    expect(combatNotesOf(backflip.state, POOL_DEPS, onAlly, backflip.viewer, backflip.enemy).tag).toBeNull();
    const onHero = declineOn(backflip.viewer, backflip.hero);
    expect(combatNotesOf(backflip.state, POOL_DEPS, onHero, backflip.viewer, backflip.enemy).tag).toBe(
      "Backflip in hand",
    );

    const aerial = await tableHolding(AERIAL_INTERVENTION);
    const aerialOnAlly = declineOn(aerial.viewer, aerial.ally);
    expect(combatNotesOf(aerial.state, POOL_DEPS, aerialOnAlly, aerial.viewer, aerial.enemy).tag).toBe(
      "Aerial Intervention in hand",
    );
  }, 120_000);
});

describe("a forced response is no defense window (#1449)", () => {
  async function shadowcat(phased: boolean) {
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "shadowcat-aggression" }],
      seed: 3,
    });
    // Setup puts the mass form into play: keep the dealt hand and take the first answer to anything else.
    for (let choice = store.state.game!.pendingChoice; choice; choice = store.state.game!.pendingChoice) {
      await store.resolveChoice(choice.minSelections > 0 ? [choice.options[0]!.optionId] : []);
    }
    const game = store.state.game!;
    const viewer = game.players[0]!.playerId;
    const mass = Object.values(game.instances).find((instance) =>
      String(instance.cardId).startsWith("32031"),
    )!.instanceId;
    const villain = Object.values(game.instances).find(
      (instance) => cardOf(game, instance.instanceId)?.type === "villain",
    )!.instanceId;
    const state: GameState = {
      ...game,
      instances: { ...game.instances, [mass]: { ...game.instances[mass]!, flipped: phased } },
    };
    const hero = game.players[0]!.identity.instanceId;
    const option = plannedOption(viewer, hero, { defenderInstanceId: hero, basicDefense: true, exhausts: [hero] });
    return { state, viewer, mass, villain, option };
  }

  test("Solid's optional response is a window; Phased's forced one, which resolves by itself, is not", async () => {
    const solid = await shadowcat(false);
    const solidWindows = defenseRemindersOf(solid.state, POOL_DEPS, solid.viewer, solid.villain, solid.option);
    expect(solidWindows.map((window) => window.instanceId)).toContain(solid.mass);

    // Cards in the opening hand may answer a defense themselves: only the mass form's own forced response is under test.
    const phased = await shadowcat(true);
    const phasedWindows = defenseRemindersOf(phased.state, POOL_DEPS, phased.viewer, phased.villain, phased.option);
    expect(phasedWindows.map((window) => window.instanceId)).not.toContain(phased.mass);
  }, 120_000);
});

describe("the Retaliate warning on an ally's attack target (#1424 item 3)", () => {
  async function panelOf(adjust: (state: GameState, ally: InstanceId) => GameState = (state) => state) {
    const store = new SessionStore(new LocalEngineHost());
    await startAttackersGame(store);
    const base = withWhiplash(store.state.game!);
    const seat = base.players[0]!;
    const allyEntry = legalActions(base, seat.playerId, POOL_DEPS);
    if (allyEntry.kind !== "turn") throw new Error("expected a turn");
    const attacks = allyEntry.legal.filter(
      (entry) => entry.action.kind === "basicAttack" && entry.action.instanceId !== seat.identity.instanceId,
    );
    // An ally with 3 hit points left survives Retaliate 1 and the 1 consequential damage its own attack deals it;
    // Spider-Woman, with 2, would not.
    const sturdy = (entry: (typeof attacks)[number]): boolean =>
      entry.action.kind === "basicAttack" && (remainingHitPoints(base, entry.action.instanceId, POOL_DEPS) ?? 0) > 2;
    const hill = attacks.find((entry) => entry.targets.includes("whiplash" as InstanceId) && sturdy(entry));
    if (!hill || hill.action.kind !== "basicAttack") throw new Error("expected an ally attack on Whiplash");
    const state = adjust(base, hill.action.instanceId);
    const retarget = (target: InstanceId): Command =>
      hill.example.type === "basicAttack" ? { ...hill.example, targetInstanceId: target } : hill.example;
    const identityEntry = legalActions(state, seat.playerId, POOL_DEPS);
    if (identityEntry.kind !== "turn") throw new Error("expected a turn");
    const hero = identityEntry.legal.find(
      (entry) => entry.action.kind === "basicAttack" && entry.action.instanceId === seat.identity.instanceId,
    )!;
    const heroRetarget = (target: InstanceId): Command =>
      hero.example.type === "basicAttack" ? { ...hero.example, targetInstanceId: target } : hero.example;
    return {
      ally: hill.action.instanceId,
      panel: targetingPanelOf(
        state,
        hill,
        { label: "Attack", name: "Ally", instanceId: hill.action.instanceId },
        retarget,
        POOL_DEPS,
      ),
      heroPanel: targetingPanelOf(
        state,
        hero,
        { label: "Attack", name: "Hero", instanceId: seat.identity.instanceId },
        heroRetarget,
        POOL_DEPS,
      ),
      state,
    };
  }

  test("an ally attacking Whiplash is told Retaliate 1 hits it; the villain, with no Retaliate, carries no warning", async () => {
    const { panel, ally, state } = await panelOf();
    const whiplash = panel.options.find((option) => option.instanceId === ("whiplash" as InstanceId))!;
    expect(whiplash.warning).toMatch(/^Retaliate 1: .+ takes 1 damage$/);
    expect(whiplash.warning).not.toMatch(/defeated/);
    expect(remainingHitPoints(state, ally, POOL_DEPS)).toBeGreaterThan(2);
    for (const option of panel.options.filter((o) => o.instanceId !== ("whiplash" as InstanceId)))
      expect(option.warning).toBeUndefined();
  }, 120_000);

  test("an ally with 1 hit point left is told it is defeated", async () => {
    const { panel } = await panelOf((state, ally) => ({
      ...state,
      instances: {
        ...state.instances,
        [ally]: { ...state.instances[ally]!, damage: (maxHitPoints(state, ally, POOL_DEPS) ?? 1) - 1 },
      },
    }));
    const whiplash = panel.options.find((option) => option.instanceId === ("whiplash" as InstanceId))!;
    expect(whiplash.warning).toMatch(/^Retaliate 1: .+ takes 1 damage and is defeated$/);
  }, 120_000);

  test("an ally with tough statuses takes none of Retaliate's damage: nothing to warn of, and no damage counted twice", async () => {
    const { panel } = await panelOf((state, ally) => ({
      ...state,
      instances: {
        ...state.instances,
        [ally]: { ...state.instances[ally]!, statuses: { ...state.instances[ally]!.statuses, tough: 2 } },
      },
    }));
    const whiplash = panel.options.find((option) => option.instanceId === ("whiplash" as InstanceId))!;
    // The consequential damage and the Retaliate hit both meet a tough card, so the preview shows no damage taken.
    expect(whiplash.warning).toBeUndefined();
  }, 120_000);

  test("the hero's own attack is not an ally's: no warning on its tiles", async () => {
    const { heroPanel } = await panelOf();
    expect(heroPanel.options.every((option) => option.warning === undefined)).toBe(true);
  }, 120_000);
});

describe("the attacked enemy marked on a when-you-attack pick (#1424 item 4)", () => {
  async function sidearmChoice(): Promise<{ state: GameState; choice: PendingChoice; shocker: string; other: string }> {
    const store = new SessionStore(new LocalEngineHost());
    expect(await startSidearmAttackGame(store)).toBe(true);
    const state = store.state.game!;
    const choice = state.pendingChoice!;
    const shocker = [...Object.values(state.instances)].find((i) => i.cardId === SHOCKER && i.engagedWith)!.instanceId;
    const options = choice.options.flatMap((option) => (option.ref.kind === "card" ? [option.ref.instanceId] : []));
    const other = options.find((id) => id !== shocker)!;
    return { state, choice, shocker, other };
  }

  test("Shocker, the enemy being attacked, says what the attack will do to him; the other enemy has no mark", async () => {
    const { state, choice, shocker, other } = await sidearmChoice();
    const notes = attackedEnemyNotesOf(state, choice, POOL_DEPS);
    const byOption = (id: string) =>
      choice.options.find((o) => o.ref.kind === "card" && o.ref.instanceId === id)!.optionId;
    expect(notes.get(byOption(shocker))).toEqual({
      level: "warn",
      note: "Being attacked: 2 damage",
      shorter: ["Attacked: 2 dmg", "Attacked"],
    });
    expect(notes.has(byOption(other))).toBe(false);
    // The same note reaches the tile through the one map the sheet reads.
    expect(optionPreventionsOf(state, choice, POOL_DEPS).get(byOption(shocker))?.note).toBe("Being attacked: 2 damage");
  }, 120_000);

  test("an attack that will defeat him says so, and a hit the interrupt would not change is the attack's alone", async () => {
    const { state, choice, shocker } = await sidearmChoice();
    const hurt: GameState = {
      ...state,
      instances: { ...state.instances, [shocker]: { ...state.instances[shocker]!, damage: 1 } },
    };
    const note = [...attackedEnemyNotesOf(hurt, choice, POOL_DEPS).values()][0];
    expect(note).toEqual({
      level: "warn",
      note: "Being attacked: 2 damage, defeated",
      shorter: ["Attacked: 2 dmg, defeat", "Attacked"],
    });
  }, 120_000);

  test("a tough status on the attacked enemy prevents the hit: the mark says the damage is prevented, not 0 damage", async () => {
    const { state, choice, shocker } = await sidearmChoice();
    const toughShocker: GameState = {
      ...state,
      instances: {
        ...state.instances,
        [shocker]: { ...state.instances[shocker]!, statuses: { ...state.instances[shocker]!.statuses, tough: 1 } },
      },
    };
    const note = [...attackedEnemyNotesOf(toughShocker, choice, POOL_DEPS).values()][0];
    expect(note).toEqual({
      level: "warn",
      note: "Being attacked: 2 damage, prevented",
      shorter: ["Attacked: 2 dmg, prevented", "Attacked"],
    });
  }, 120_000);

  test("a pick that is not made inside an attack has no mark", async () => {
    const { state, choice } = await sidearmChoice();
    const quiet: GameState = {
      ...state,
      stack: state.stack.filter((frame) => !(frame.kind === "event" && frame.event.kind === "attack")),
    };
    expect(attackedEnemyNotesOf(quiet, choice, POOL_DEPS).size).toBe(0);
  }, 120_000);
});
