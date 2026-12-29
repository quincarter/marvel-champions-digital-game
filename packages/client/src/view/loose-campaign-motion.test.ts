/** What a campaign box's cards do moves by kind (#659): real scenarios, their own scripts and real commands. */
import { cardId } from "@mc/content";
import {
  applyCommand,
  cardOf,
  cardsInPlay,
  legalActions,
  type Command,
  type GameEvent,
  type GameState,
  type InstanceId,
  type PendingChoice,
} from "@mc/engine";
import { describe, expect, it } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { startEnchantressGame } from "../store/dev-enchantress-game.js";
import { shadowlandFixtureState } from "../store/dev-shadowland-game.js";
import { nextTurn } from "../store/dev-game-steps.js";
import { withSpell, withTeamAssembled } from "../store/dev-loose-marks-game.js";
import { SessionStore } from "../store/session-store.js";
import { campaignChanges, type CampaignChange } from "./loose-campaign-changes.js";
import { planCampaignMotion } from "./loose-campaign-motion.js";
import { withSpentDiscarded } from "./villain-replay.js";
import { campaignStepPlan, LOOSE_MOTION_CAP_MS, planLooseMotion, stillPlan } from "./loose-motion.js";

async function start(scenarioId: string, seed = 3): Promise<GameState> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId,
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed,
  });
  await nextTurn(store);
  return store.state.game!;
}

type Pick = (choice: PendingChoice) => readonly string[];
const fewest: Pick = (choice) => choice.options.slice(0, choice.minSelections).map((o) => o.optionId);
const takeIt: Pick = (choice) =>
  choice.options.slice(0, Math.max(choice.minSelections, Math.min(1, choice.maxSelections))).map((o) => o.optionId);

/** One command and every choice it opens, as the engine plays them. */
function run(state: GameState, command: Command, pick: Pick = fewest) {
  const events: GameEvent[] = [];
  let next = state;
  let step: Command = command;
  for (let guard = 0; guard < 60; guard++) {
    const result = applyCommand(next, step, POOL_DEPS);
    if (!result.ok) throw new Error(result.error.message);
    next = result.state;
    events.push(...result.events);
    const choice = next.pendingChoice;
    if (!choice || next.outcome) break;
    step = {
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: pick(choice),
    };
  }
  return { after: next, events };
}

const me = (state: GameState) => state.players[0]!;
const hero = (state: GameState) => me(state).identity.instanceId;
const inPlay = (state: GameState, code: string) =>
  cardsInPlay(state).find((id) => state.instances[id]!.cardId === cardId(code))!;
const set = (state: GameState, id: InstanceId, fields: Record<string, unknown>) =>
  ({
    ...state,
    instances: { ...state.instances, [id]: { ...state.instances[id]!, ...fields } },
  }) as GameState;
const asHero = (state: GameState) => run(state, { type: "changeForm", playerId: me(state).playerId }).after;
const endTurn = (state: GameState) => run(state, { type: "endTurn", playerId: me(state).playerId });
const changesOf = (before: GameState, after: GameState) => campaignChanges(before, after, POOL_DEPS).changes;
const kinds = (changes: readonly CampaignChange[]) => changes.map((change) => change.kind);

/** The command's motion as the table plans it. */
function planned(before: GameState, after: GameState, events: readonly GameEvent[]) {
  return planLooseMotion({
    events: events.filter((event) => event.type !== "stepChanged" && event.type !== "roundStarted"),
    card: (id) => ({
      role: id === hero(before) ? "hero" : cardOf(after, id)?.type === "ally" ? "ally" : "other",
      playerId: me(before).playerId,
    }),
    beats: [],
    choicePending: false,
    campaign: changesOf(before, after),
  })!;
}

const names = (plan: { readonly cues: readonly { readonly name: string }[] }) => plan.cues.map((cue) => cue.name);
const words = (changes: readonly CampaignChange[]) =>
  planCampaignMotion(changes, 0, LOOSE_MOTION_CAP_MS).acts.flatMap((act) => (act.kind === "stamp" ? [act.word] : []));

/** Ends turns until `found` says a command did it. */
async function until(
  scenarioId: string,
  found: (changes: readonly CampaignChange[]) => boolean,
  prepare: (state: GameState) => GameState = (state) => state,
) {
  for (let seed = 1; seed < 12; seed++) {
    let state = prepare(await start(scenarioId, seed));
    for (let turn = 0; turn < 6 && !state.outcome; turn++) {
      const { after, events } = endTurn(state);
      if (found(changesOf(state, after))) return { before: state, after, events };
      state = after;
    }
  }
  throw new Error(`no ${scenarioId} game did it`);
}

describe("a counter that counts down (Ebony Maw's spells)", () => {
  it("ticks as a counter comes off and the spell stays", async () => {
    const before = await start("ebony-maw");
    const spell = inPlay(before, "21078");
    const { after, events } = endTurn(before);
    const change = changesOf(before, after).find((each) => each.kind === "countdown")!;
    expect(change).toMatchObject({ ticked: [spell], off: [] });
    const plan = planned(before, after, events);
    expect(plan.acts).toContainEqual(expect.objectContaining({ kind: "tick", card: spell }));
    expect(names(plan)).toContain("spell-tick");
  });

  it("holds up the spell whose last counter comes off", async () => {
    const maw = await start("ebony-maw");
    const before = set(maw, inPlay(maw, "21078"), { counters: { invocation: 1 } });
    const { after, events } = endTurn(before);
    const change = changesOf(before, after).find((each) => each.kind === "countdown")!;
    expect(change).toMatchObject({ off: [inPlay(before, "21078")] });
    const plan = planned(before, after, events);
    expect(names(plan)).toContain("spell-goes-off");
    expect(plan.flown.has(inPlay(before, "21078"))).toBe(true);
  });

  it("stamps the status the spell put on the hero", async () => {
    const maw = asHero(await start("ebony-maw"));
    const spelled = withSpell(maw);
    const spell = inPlay(spelled, "21077");
    const before = set(spelled, inPlay(spelled, "21078"), { counters: { invocation: 9 } });
    const after = set(set(before, spell, { counters: {} }), hero(before), {
      statuses: { ...before.instances[hero(before)]!.statuses, confused: 1 },
    });
    const gone = {
      ...after,
      players: after.players.map((player) => ({ ...player, playArea: player.playArea.filter((id) => id !== spell) })),
    } as GameState;
    expect(words(changesOf(before, gone))).toEqual(["confused"]);
  });
});

it("flies the glider from one scheme to the next", async () => {
  const { before, after, events } = await until("venom-goblin", (changes) => kinds(changes).includes("marker"));
  const holder = (state: GameState) => cardsInPlay(state).find((id) => state.instances[id]!.counters["glider"])!;
  const change = changesOf(before, after).find((each) => each.kind === "marker")!;
  expect(change).toMatchObject({ from: holder(before), to: holder(after) });
  const plan = planned(before, after, events);
  expect(plan.acts).toContainEqual(
    expect.objectContaining({ kind: "glide", from: holder(before), card: holder(after) }),
  );
  expect(names(plan)).toContain("glider-flight");
});

it("brings a freed captive out from under its scheme and stamps Free!", async () => {
  const game = asHero(await start("sabretooth"));
  const scheme = inPlay(game, "32065a");
  const kelly = inPlay(game, "32066");
  const before = set(game, scheme, { threat: 1 });
  const { after, events } = run(before, {
    type: "basicThwart",
    playerId: me(before).playerId,
    thwarterInstanceId: hero(before),
    schemeInstanceId: scheme,
  });
  expect(changesOf(before, after)).toContainEqual({ kind: "freed", card: kelly, from: scheme });
  const plan = planned(before, after, events);
  const arrive = plan.acts.find((act) => act.kind === "arrive")!;
  const lunge = plan.acts.find((act) => act.kind === "lunge")!;
  expect(arrive).toMatchObject({ card: kelly, from: { under: scheme } });
  // Only after the thwart has struck.
  expect(arrive.start).toBeGreaterThanOrEqual(lunge.kind === "lunge" ? lunge.hit : Infinity);
  expect(words(changesOf(before, after))).toEqual(["free"]);
  expect(plan.endAt).toBeLessThanOrEqual(LOOSE_MOTION_CAP_MS);
});

describe("a card that fills up, then flips (the Bell Tower)", () => {
  const attack = (state: GameState) =>
    run(
      state,
      {
        type: "basicAttack",
        playerId: me(state).playerId,
        attackerInstanceId: hero(state),
        targetInstanceId: inPlay(state, "27073"),
      },
      takeIt,
    );

  it("turns over and stamps Dong! when it rings", async () => {
    const game = asHero(await start("venom"));
    const bell = inPlay(game, "27077a");
    const before = set(game, bell, { counters: { chime: 2 } });
    const { after, events } = attack(before);
    expect(changesOf(before, after)).toContainEqual({ kind: "flip", card: bell, word: "dong", wash: null });
    expect(names(planned(before, after, events))).toContain("bell-rings");
  });

  it("bursts what it gained while it has not filled", async () => {
    const before = asHero(await start("venom"));
    const bell = inPlay(before, "27077a");
    const { after, events } = attack(before);
    const gained = after.instances[bell]!.counters["chime"]!;
    expect(changesOf(before, after)).toContainEqual({ kind: "fills", card: bell, amount: gained });
    expect(planned(before, after, events).acts).toContainEqual(
      expect.objectContaining({ kind: "burst", target: bell, texts: [`+${gained}`] }),
    );
  });
});

// The replay records the table before the engine discards what a new place replaces, a step before it shows it gone.
it("takes the older place off the replay's table, so it leaves once, as the new one arrives", async () => {
  const { before, after } = await until("absorbing-man", (changes) => kinds(changes).includes("place"));
  const change = changesOf(before, after).find((each) => each.kind === "place")!;
  if (change.kind !== "place") throw new Error("no place");
  const old = change.gone[0]!;
  const both: GameState = {
    ...after,
    instances: { ...after.instances, [old]: before.instances[old]! },
    villainArea: [old, ...after.villainArea],
  };
  const shown = withSpentDiscarded(both);
  expect(cardsInPlay(shown)).not.toContain(old);
  expect(cardsInPlay(shown)).toContain(change.card);
  expect(Object.values(shown.encounterDecks).flatMap((piles) => piles.discard)).toContain(old);
  expect(kinds(changesOf(before, shown))).toContain("place");
  expect(kinds(changesOf(shown, after))).not.toContain("place");
  expect(withSpentDiscarded(both)).toBe(shown);
});

it("takes a spell counted down to nothing off the replay's table", async () => {
  const game = await start("ebony-maw");
  const spell = inPlay(game, "21078");
  expect(cardsInPlay(withSpentDiscarded(set(game, spell, { counters: { invocation: 1 } })))).toContain(spell);
  expect(cardsInPlay(withSpentDiscarded(set(game, spell, { counters: { invocation: 0 } })))).not.toContain(spell);
});

// A show is also revealed from the encounter deck, and no wheel picks that one.
it("spins no wheel for a show that was not set aside", async () => {
  const { before, after } = await until("mojo", (changes) => kinds(changes).includes("place"), stopped);
  const change = changesOf(before, after).find((each) => each.kind === "place")!;
  if (change.kind !== "place") throw new Error("no place");
  expect(change.wheel).not.toBeNull();
  const [deckId, piles] = Object.entries(before.encounterDecks)[0]!;
  const drawn: GameState = {
    ...before,
    encounterSetAside: before.encounterSetAside.filter((id) => id !== change.card),
    encounterDecks: { ...before.encounterDecks, [deckId]: { ...piles, deck: [change.card, ...piles.deck] } },
  };
  expect(changesOf(drawn, after).find((each) => each.kind === "place")).toMatchObject({ wheel: null });
});

/** The Wheel of Genres on its STOPPED side, which picks a show at step three. */
const stopped = (state: GameState) => set(state, inPlay(state, "39026a"), { flipped: true });

describe("a place that replaces the last one", () => {
  it.each([
    ["absorbing-man", false, undefined],
    ["mojo", true, stopped],
  ])(
    "in %s comes in as the old one leaves, out of the encounter deck or the wheel",
    async (scenario, wheel, prepare) => {
      const { before, after, events } = await until(scenario, (changes) => kinds(changes).includes("place"), prepare);
      const change = changesOf(before, after).find((each) => each.kind === "place")!;
      if (change.kind !== "place") throw new Error("no place");
      expect(change.wheel !== null).toBe(wheel);
      expect(cardsInPlay(after)).not.toContain(change.gone[0]);
      const plan = planned(before, after, events);
      expect(plan.acts).toContainEqual(expect.objectContaining({ kind: "leave", card: change.gone[0] }));
      expect(plan.acts).toContainEqual(
        expect.objectContaining({ kind: "arrive", card: change.card, from: wheel ? "wheel" : "encounterDeck" }),
      );
      expect(plan.acts.some((act) => act.kind === "wheel")).toBe(wheel);
      const spin = plan.acts.find((act) => act.kind === "wheel");
      if (spin?.kind === "wheel") expect(spin.end - spin.start).toBe(1300);
    },
  );
});

it("washes the table and stamps across it when the card on the hero fills and turns", async () => {
  const store = new SessionStore(new LocalEngineHost());
  await startEnchantressGame(store);
  const game = store.state.game!;
  const gaze = Object.values(game.instances).find((each) => (each.counters["charm"] ?? 0) > 0)!.instanceId;
  const before = set(game, gaze, { counters: { charm: 4 } });
  const legal = legalActions(before, me(before).playerId, POOL_DEPS);
  if (legal.kind !== "turn") throw new Error(legal.kind);
  const kiss = legal.legal.find(
    (entry) => entry.action.kind === "useAbility" && /forced-action/.test(entry.action.abilityId),
  )!;
  const { after, events } = run(before, kiss.example as Command);
  const plan = planned(before, after, events);
  expect(plan.acts).toContainEqual(expect.objectContaining({ kind: "stamp", word: "enthralled", across: true }));
  expect(plan.acts).toContainEqual(expect.objectContaining({ kind: "wash" }));
  expect(names(plan)).toContain("enthralled");
});

it("says Up! as the position cards turn to their higher faces, and Down! as they turn back", async () => {
  const { state } = await shadowlandFixtureState({ corruption: 4, traps: 5, flip: false });
  const { state: atop } = await shadowlandFixtureState({ corruption: 4, traps: 5, flip: true });
  const said = (before: GameState, after: GameState) => new Set(words(changesOf(before, after)));
  expect(said(state, atop)).toEqual(new Set(["up"]));
  expect(said(atop, state)).toEqual(new Set(["down"]));
});

it("clicks a lock off a cell that stays shut", async () => {
  const game = await start("modok");
  const cell = inPlay(game, "50108a");
  const changes = changesOf(set(game, cell, { counters: { lock: 3 } }), set(game, cell, { counters: { lock: 2 } }));
  expect(changes).toEqual([{ kind: "lock", card: cell }]);
  expect(words(changes)).toEqual(["click"]);
});

it("opens a cell on its last lock and lands the prisoner", async () => {
  const game = asHero(await start("modok"));
  const cell = inPlay(game, "50108a");
  const energy = me(game).deck.filter((id) => game.instances[id]!.cardId === cardId("01088"));
  const before = set(
    {
      ...game,
      players: game.players.map((player) => ({
        ...player,
        hand: [...player.hand, ...energy],
        deck: player.deck.filter((id) => !energy.includes(id)),
      })),
    } as GameState,
    cell,
    { counters: { lock: 1 } },
  );
  const legal = legalActions(before, me(before).playerId, POOL_DEPS);
  if (legal.kind !== "turn") throw new Error(legal.kind);
  const open = legal.legal.find((entry) => entry.action.kind === "useAbility" && entry.action.instanceId === cell)!;
  const { after, events } = run(before, open.example as Command, takeIt);
  const change = changesOf(before, after).find((each) => each.kind === "cell")!;
  expect(change).toMatchObject({ cell });
  const plan = planned(before, after, events);
  expect(names(plan)).toEqual(expect.arrayContaining(["lock-off", "cell-opens"]));
  expect(words(changesOf(before, after))).toEqual(["free"]);
});

it("calls a Team Assembled ally out of the deck, across the search it opens", async () => {
  const game = withTeamAssembled(await start("rhino"));
  const team = inPlay(game, "40190b");
  const before = set(game, team, { counters: { assembly: 1 } });
  let next = before;
  let calling = false;
  const seen: CampaignChange[] = [];
  let command: Command = {
    type: "useAbility",
    playerId: me(before).playerId,
    cardInstanceId: team,
    abilityId: "40190b.team-assembled-action" as never,
    payment: [],
  };
  // Command by command, as the table hears them.
  for (let guard = 0; guard < 10; guard++) {
    const result = applyCommand(next, command, POOL_DEPS);
    if (!result.ok) throw new Error(result.error.message);
    const read = campaignChanges(next, result.state, POOL_DEPS, calling);
    calling = read.calling;
    seen.push(...read.changes);
    next = result.state;
    const choice = next.pendingChoice;
    if (!choice) break;
    command = {
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: takeIt(choice),
    };
  }
  expect(kinds(seen)).toEqual(["called"]);
  expect(words(seen)).toEqual(["teamUp"]);
  expect(calling).toBe(false);
});

it("sends an ally from the hand to the mission", async () => {
  const before = await start("rhino");
  const ally = [...me(before).hand, ...me(before).deck].find((id) => cardOf(before, id)!.type === "ally")!;
  const held = {
    ...before,
    players: before.players.map((player) => ({ ...player, hand: [ally], deck: [] })),
  } as GameState;
  const after = {
    ...held,
    players: held.players.map((player) => ({ ...player, hand: [] })),
    scenarioPlayAreas: { mission: { cards: [ally], closed: false } },
  } as GameState;
  expect(changesOf(held, after)).toContainEqual({ kind: "mission", card: ally, area: "mission" });
});

it("says nothing twice, and nothing for a table that has not changed", async () => {
  const before = await start("ebony-maw");
  const { after } = endTurn(before);
  expect(changesOf(after, after)).toEqual([]);
  expect(campaignStepPlan([], 0)).toBeNull();
});

it("only fades under reduced motion", async () => {
  const { before, after, events } = await until("absorbing-man", (changes) => kinds(changes).includes("place"));
  const still = stillPlan(planned(before, after, events))!;
  expect(still.cues).toEqual([]);
  expect(still.releaseAt).toBe(0);
  expect(still.acts.some((act) => act.kind === "wheel" || act.kind === "glide" || act.kind === "wash")).toBe(false);
});

// The replay holds both shows for a step: the old one goes as the new one arrives, spun for though it left the set-aside
// pile a step earlier.
it("tells a show replacing a show at one step of a replay, with its wheel", async () => {
  const { before, after } = await until("mojo", (changes) => kinds(changes).includes("place"), stopped);
  const change = changesOf(before, after).find((each) => each.kind === "place")!;
  if (change.kind !== "place") throw new Error("no place");
  const old = change.gone[0]!;
  const both: GameState = {
    ...after,
    instances: { ...after.instances, [old]: before.instances[old]! },
    villainArea: [old, ...after.villainArea],
  };
  const between: GameState = {
    ...before,
    encounterSetAside: before.encounterSetAside.filter((id) => id !== change.card),
  };
  const step = campaignChanges(between, withSpentDiscarded(both), POOL_DEPS, false, before).changes;
  expect(step.find((each) => each.kind === "place")).toMatchObject({ card: change.card, gone: [old] });
  expect(step.find((each) => each.kind === "place")).not.toMatchObject({ wheel: null });
});

it("tells a new show at the step it appears, though the old one left the table a step before", async () => {
  const { before, after } = await until("mojo", (changes) => kinds(changes).includes("place"), stopped);
  const change = changesOf(before, after).find((each) => each.kind === "place")!;
  if (change.kind !== "place") throw new Error("no place");
  const empty: GameState = { ...after, villainArea: after.villainArea.filter((id) => id !== change.card) };
  const step = campaignChanges(empty, after, POOL_DEPS, false, before).changes;
  expect(step.find((each) => each.kind === "place")).toMatchObject({ card: change.card, gone: [] });
  expect(step.find((each) => each.kind === "place")).not.toMatchObject({ wheel: null });
});

it("turns a climber's place card over on its middle line and stamps as it opens", () => {
  const plan = planCampaignMotion([{ kind: "flip", card: "place" as InstanceId, word: "up", wash: null }], 0, 10_000);
  expect(plan.acts).toEqual([
    { kind: "reface", card: "place", start: 0, turn: 210, end: 420, flat: true },
    { kind: "stamp", card: "place", word: "up", start: 260, end: 1260 },
  ]);
});

it("grows the next active villain into its place, settles the old one and says whose turn it is", () => {
  const card = "next" as InstanceId;
  const old = "last" as InstanceId;
  const plan = planCampaignMotion([{ kind: "activated", card, old }], 0, 10_000);
  expect(plan.acts).toEqual([
    { kind: "activate", card, old, start: 0, end: 480 },
    { kind: "stamp", card, word: "myTurn", start: 300, end: 1300 },
  ]);
  expect(plan.cues.map((cue) => cue.name)).toEqual(["word-stamp"]);
});

it("flies a captured ally to what holds it and stamps it there", () => {
  const card = "ally" as InstanceId;
  const on = "prison" as InstanceId;
  const plan = planCampaignMotion([{ kind: "captured", card, on, facedown: true }], 0, 10_000);
  expect(plan.acts).toEqual([
    { kind: "capture", card, on, facedown: true, start: 0, land: 1500, end: 1800 },
    { kind: "stamp", card: on, word: "captured", start: 1420, end: 2420 },
  ]);
  expect([...plan.flown]).toEqual([card]);
});

it("brings an Infinity Stone out of its deck as the Gauntlet glows", () => {
  const card = "stone" as InstanceId;
  const gauntlet = "gauntlet" as InstanceId;
  const plan = planCampaignMotion([{ kind: "stone", card, gauntlet }], 0, 10_000);
  expect(plan.acts).toEqual([
    { kind: "arrive", card, from: "scenarioDeck", start: 0, land: 1500, end: 1800 },
    { kind: "glow", card: gauntlet, start: 300, end: 1100 },
  ]);
  expect(plan.cues.map((cue) => cue.name)).toEqual(["stone-glow", "stone-set"]);
});

it("flies the ship past what it shoots and bursts what was taken off it", () => {
  const card = "milano" as InstanceId;
  const target = "ship" as InstanceId;
  const plan = planCampaignMotion([{ kind: "shot", card, target, amount: 2 }], 0, 10_000);
  expect(plan.acts).toEqual([
    { kind: "shot", card, target, start: 0, end: 1000 },
    { kind: "tick", card: target, start: 720, end: 1020, bare: true },
  ]);
  expect(plan.bursts).toEqual([{ target, text: "-2", at: 720, tone: "threat" }]);
  expect(plan.cues.map((cue) => cue.name)).toEqual(["ship-swoop", "ship-blast"]);
});

/** Surgery: `id` out of every pile and into the player's play area. */
function putInPlay(state: GameState, id: InstanceId, fields: Record<string, unknown> = {}): GameState {
  const out = (pile: readonly InstanceId[]) => pile.filter((each) => each !== id);
  return set(
    {
      ...state,
      players: state.players.map((player, at) => ({
        ...player,
        deck: out(player.deck),
        hand: out(player.hand),
        discard: out(player.discard),
        playArea: at === 0 ? [...out(player.playArea), id] : out(player.playArea),
      })),
      encounterSetAside: out(state.encounterSetAside),
    },
    id,
    { faceup: true, controllerId: me(state).playerId, ...fields },
  );
}
const instanceOf = (state: GameState, code: string) =>
  Object.values(state.instances).find((each) => each.cardId === cardId(code))!.instanceId;

describe("an ally that is captured", () => {
  it("is turned over under Operation Zero Tolerance when an attack defeats it (32104)", async () => {
    const start32 = asHero(await start("project-wideawake", 1));
    const ally = instanceOf(start32, "01002");
    const before = putInPlay(start32, ally, { damage: 1 });
    const prison = inPlay(before, "32104");
    const { after } = run(before, { type: "endTurn", playerId: me(before).playerId }, (choice) => {
      const mine = choice.options.find((option) => option.optionId.includes(ally));
      return mine ? [mine.optionId] : fewest(choice);
    });
    expect(changesOf(before, after)).toContainEqual({ kind: "captured", card: ally, on: prison, facedown: true });
  });

  it("stays faceup on Hostage Situation (50121)", async () => {
    const modok = await start("modok", 1);
    // A Holding Cell turned to its Rescued ally: out of the cell deck and into play on that face.
    const [ally, ...cells] = modok.scenarioDecks["Holding Cell"]!.deck;
    const emptied = {
      ...modok,
      scenarioDecks: {
        ...modok.scenarioDecks,
        "Holding Cell": { ...modok.scenarioDecks["Holding Cell"]!, deck: cells },
      },
    } as GameState;
    let before = putInPlay(emptied, ally!, { cardId: (cardOf(emptied, ally!) as { otherFaceId: string }).otherFaceId });
    const hostage = instanceOf(before, "50121");
    before = {
      ...before,
      encounterDecks: Object.fromEntries(
        Object.entries(before.encounterDecks).map(([key, pile]) => {
          const rest = pile.deck.filter((id) => id !== hostage);
          return [key, { ...pile, deck: [rest[0]!, rest[1]!, hostage, ...rest.slice(2)] }];
        }),
      ),
    };
    // Under the two boost cards of the villain's activations: the card dealt to the player.
    const { after } = endTurn(before);
    expect(changesOf(before, after)).toContainEqual({ kind: "captured", card: ally!, on: hostage, facedown: false });
  });
});

describe("a ship that shoots (the Milano at Nebula's Ship)", () => {
  it("is a shot once its action exhausts it and takes evasion off", async () => {
    let state = asHero(await start("nebula", 1));
    state = endTurn(state).after;
    const ship = inPlay(state, "16093");
    const milano = inPlay(state, "16142");
    const actions = legalActions(state, me(state).playerId, POOL_DEPS);
    if (actions.kind !== "turn") throw new Error("not a turn");
    const action = actions.legal
      .map((entry) => entry.example)
      .find((example) => example.type === "useAbility" && example.cardInstanceId === ship)!;
    const { after, events } = run(state, action, takeIt);
    const change = changesOf(state, after).find((each) => each.kind === "shot");
    expect(change).toMatchObject({ card: milano, target: ship });
    expect(planned(state, after, events).acts).toContainEqual(expect.objectContaining({ kind: "shot", card: milano }));
  });
});

describe("an Infinity Stone", () => {
  it("is one when it comes out of its deck into play", async () => {
    const { before, after } = await until("thanos", (changes) => kinds(changes).includes("stone"));
    const change = changesOf(before, after).find((each) => each.kind === "stone")!;
    expect(change).toMatchObject({ gauntlet: inPlay(after, "21129") });
    expect(cardsInPlay(before)).not.toContain(change.kind === "stone" && change.card);
  });
});

describe("another villain taking the active counter", () => {
  it("is heard when the active one is defeated (Sinister Six)", async () => {
    const six = asHero(await start("sinister-six", 1));
    const old = six.activeVillainId;
    const before = set(six, old, { damage: 999 });
    const { after } = run(before, {
      type: "basicAttack",
      playerId: me(before).playerId,
      attackerInstanceId: hero(before),
      targetInstanceId: old,
    });
    expect(changesOf(before, after)).toContainEqual({ kind: "activated", card: after.activeVillainId, old });
  });
});
