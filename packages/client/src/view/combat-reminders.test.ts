/**
 * The combat reminders of #1424, against real engine games: nothing here is a hand-built fixture of what the engine
 * says, so each line proves the number comes from the engine's own preview or the abilities' own trigger patterns.
 */
import { describe, expect, test } from "vitest";
import { cardId } from "@mc/content";
import { t } from "../i18n/translate.js";
import {
  defenseBarFor,
  legalActions,
  maxHitPoints,
  remainingHitPoints,
  type Command,
  type GameState,
  type InstanceId,
  type PendingChoice,
  type PlayerId,
} from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { startAttackersGame } from "../store/dev-attackers-game.js";
import { SHOCKER, startSidearmAttackGame, withWhiplash } from "../store/dev-combat-reminders-game.js";
import { SessionStore } from "../store/session-store.js";
import { optionPreventionsOf } from "./choice-prevention.js";
import { attackedEnemyNotesOf, attackSaverTagOf, costIsOutOfReach, defenseRemindersOf } from "./combat-reminders.js";
import { defendChoiceViewOf } from "./defend-choice.js";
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
    // Only the player's own character carries them, and "No defense" never does.
    expect(view.options.filter((option) => option.reminders.length > 0)).toHaveLength(1);

    const without = defendChoiceViewOf(outOfHand(state, viewer, COUNTER_PUNCH), choice, POOL_DEPS, viewer, [])!;
    expect(without.options.every((option) => option.reminders.length === 0)).toBe(true);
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
      defenseRemindersOf(attached, POOL_DEPS, viewer, viewer, attacker).map((reminder) => reminder.name);
    expect(names(minion)).toEqual(["Under Control"]);
    expect(names(attackerOf(choice))).toEqual([]);
  }, 120_000);

  test("another seat's hand is never read: with no viewer there is nothing", async () => {
    const { state, choice, viewer } = await playToDeclareDefender("core-black-panther-protection", 5);
    const withCard = inHand(state, viewer, COUNTER_PUNCH);
    const view = defendChoiceViewOf(withCard, choice, POOL_DEPS, null, [])!;
    expect(view.options.every((option) => option.reminders.length === 0 && option.tag === null)).toBe(true);
    expect(defenseRemindersOf(withCard, POOL_DEPS, viewer, viewer, attackerOf(choice)).map((r) => r.name)).toEqual([
      "Counter-Punch",
    ]);
  }, 120_000);
});

describe("the Backflip tag on No defense (#1424 item 2)", () => {
  test("an event in hand whose interrupt prevents an attack's damage tags No defense; Backflip out of hand does not", async () => {
    const { state, choice, viewer } = await playToDeclareDefender("core-spider-man-justice", 2026);
    const held = inHand(state, viewer, BACKFLIP);
    expect(attackSaverTagOf(held, POOL_DEPS, viewer, attackerOf(choice))).toBe("Backflip in hand");
    const tagged = defendChoiceViewOf(held, choice, POOL_DEPS, viewer, [])!;
    expect(tagged.options.find((option) => option.kind === "decline")!.tag).toBe("Backflip in hand");
    expect(tagged.options.filter((option) => option.kind === "defender").every((option) => option.tag === null)).toBe(
      true,
    );

    const gone = outOfHand(state, viewer, BACKFLIP);
    expect(attackSaverTagOf(gone, POOL_DEPS, viewer, attackerOf(choice))).toBeNull();
    expect(
      defendChoiceViewOf(gone, choice, POOL_DEPS, viewer, [])!.options.every((option) => option.tag === null),
    ).toBe(true);
  }, 120_000);

  test.each([
    ["03005", "Shield Block"],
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
      expect(attackSaverTagOf(held, POOL_DEPS, viewer, attackerOf(choice))).toBe(`${name} in hand`);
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
    expect(attackSaverTagOf(barrier, POOL_DEPS, viewer, attackerOf(choice))).toBeNull();
    const view = defendChoiceViewOf(barrier, choice, POOL_DEPS, viewer, [])!;
    expect(view.options.every((option) => option.tag === null)).toBe(true);
    expect(view.defenseEventsNote).toBe("Nothing playable in hand right now.");
  }, 120_000);
});

describe("what a defense card certainly cannot do is not promised (#1449 Codex)", () => {
  test("another player's defense closing the attack takes the Backflip tag away", async () => {
    const { state, choice, viewer } = await playToDeclareDefender("core-spider-man-justice", 2026);
    const held = inHand(state, viewer, BACKFLIP);
    expect(attackSaverTagOf(held, POOL_DEPS, viewer, attackerOf(choice))).toBe("Backflip in hand");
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
    expect(attackSaverTagOf(locked, POOL_DEPS, viewer, attackerOf(choice))).toBeNull();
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
      defenseRemindersOf(down(exhausted), deps, viewer, viewer, attackerOf(choice)).map((r) => r.name);
    expect(names(false)).toEqual(["Counter-Punch"]);
    expect(names(true)).toEqual([]);
  }, 120_000);

  test("a cost that nothing in hand or in play could pay is out of reach; one that could is not", () => {
    expect(costIsOutOfReach(3, 2, false)).toBe(true);
    expect(costIsOutOfReach(2, 2, false)).toBe(false);
    expect(costIsOutOfReach(0, 0, false)).toBe(false);
    // A generator in play or a teammate who could pay: unsure, so kept.
    expect(costIsOutOfReach(5, 0, true)).toBe(false);
  });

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
