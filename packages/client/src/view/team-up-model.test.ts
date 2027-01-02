import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  applyCommand,
  cardOf,
  getInstance,
  legalActions,
  type GameState,
  type InstanceId,
  type PlayerId,
} from "@mc/engine";
import { LocalEngineHost } from "../engine/local-host.js";
import type { SessionConfig } from "../engine/host.js";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { handRefusalWords, wrongFormWords } from "./card-refusal.js";
import { inspectModel } from "./inspect-model.js";
import { loadCardText, resetCardTextForTest } from "./card-text.js";
import { SessionStore } from "../store/session-store.js";
import {
  activeTeamUps,
  observeTeamUps,
  resumedGame,
  teamUpDetail,
  teamUpProviders,
  poolTeamUpPairs,
  seatLabel,
  teamUpNoticeFor,
  teamUpWhyNot,
  presentTeamUps,
  ringLabel,
  splashTitle,
  teamUpBlurbFor,
  teamUpNeedText,
  teamUpWaitingSeats,
  teamUpStatus,
  teamUpRoleOf,
  teamUpTagFor,
  teamUpPairsOf,
  type TeamUpForm,
} from "./team-up-model.js";

const PAIRS = teamUpPairsOf(POOL_CARDS);
const GAMBIT_ROGUE = PAIRS.find((pair) => pair.key === "gambit-rogue")!;

const config = (...decks: string[]): SessionConfig => ({
  scenarioId: "rhino",
  difficulty: "standard",
  players: decks.map((starterDeckId) => ({ starterDeckId })),
  seed: 5,
});

async function startGame(...decks: string[]): Promise<GameState> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start(config(...decks));
  return store.state.game!;
}

/** Past setup's choices (the mulligans), each answered with its first option. */
function withoutChoices(game: GameState): GameState {
  let ready = game;
  for (let i = 0; i < 20 && ready.pendingChoice; i++) {
    const { playerId, choiceId, options } = ready.pendingChoice;
    const command = { type: "resolveChoice", playerId, choiceId, selectedOptionIds: [options[0]!.optionId] } as const;
    const result = applyCommand(ready, command, POOL_DEPS);
    if (!result.ok) throw new Error(result.error.message);
    ready = result.state;
  }
  return ready;
}

/** Puts the card `cardId` from `player`'s own deck into their play area, as an ally they control. */
function withAllyInPlay(game: GameState, player: PlayerId, cardId: string): GameState {
  const owner = game.players.find((p) => p.playerId === player)!;
  const id = Object.values(game.instances).find((i) => i.cardId === cardId && i.ownerId === player)!
    .instanceId as InstanceId;
  const strip = (list: readonly InstanceId[]): InstanceId[] => list.filter((other) => other !== id);
  const players = game.players.map((p) =>
    p.playerId === owner.playerId
      ? { ...p, hand: strip(p.hand), deck: strip(p.deck), playArea: [...strip(p.playArea), id] }
      : p,
  );
  const instance = { ...getInstance(game, id)!, controllerId: player };
  return { ...game, players, instances: { ...game.instances, [id]: instance } };
}

/** What the table says of `cardId` in `seat`'s hand, from the engine's own refusal to play it on their turn. */
function refusedLine(from: GameState, seat: number, cardId: string, code: string): string {
  const playerId = from.players[seat]!.playerId;
  const { game, id } = withCardInHand(from, playerId, cardId);
  const legal = legalActions(game, playerId, POOL_DEPS);
  if (legal.kind !== "turn") throw new Error(`expected a turn, got ${legal.kind}`);
  const refused = legal.illegal.find((e) => e.action.kind === "playCard" && e.action.instanceId === id)!;
  expect(refused.reason).toBe(code);
  const line = handRefusalWords(game, playerId, id, { code: refused.reason, message: refused.message }, "a tag", null);
  // Inspect's status (its "Right now" line and the disabled Play button's reason) says the same.
  const status = inspectModel(game, id, legal, playerId, POOL_DEPS).status.message;
  expect(line).toBe(code === "wrong_form" ? status : `${status}.`);
  return line;
}

/** Flips every seat to hero form: a Team-Up names Gambit, not Remy LeBeau, and an identity counts as the face showing. */
function heroForms(game: GameState): GameState {
  return {
    ...game,
    players: game.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0 } })),
  };
}

describe("teamUpPairsOf", () => {
  test("finds each pair once, from the keyword's names", () => {
    expect(PAIRS.filter((pair) => pair.key === "gambit-rogue")).toHaveLength(1);
    expect(GAMBIT_ROGUE.label).toBe("Gambit and Rogue");
    expect(PAIRS.length).toBeGreaterThan(3);
  });
});

describe("activeTeamUps", () => {
  let both: GameState;
  let gambitSolo: GameState;
  let rogueSolo: GameState;
  let spiderSolo: GameState;

  beforeAll(async () => {
    both = heroForms(await startGame("gambit-justice", "rogue-protection"));
    gambitSolo = heroForms(await startGame("gambit-justice"));
    rogueSolo = await startGame("rogue-protection");
    spiderSolo = await startGame("core-spider-man-justice");
  });

  test("alter-ego faces do not count: the keyword names Gambit and Rogue, not Remy LeBeau and Anna Marie", async () => {
    const atSetup = await startGame("gambit-justice", "rogue-protection");
    expect(activeTeamUps(atSetup, PAIRS)).toEqual([]);
  });

  test("both identities in hero form: active", () => {
    expect(activeTeamUps(both, PAIRS).map((pair) => pair.key)).toEqual(["gambit-rogue"]);
  });

  test("an identity and an ally that player controls: active", () => {
    expect(activeTeamUps(gambitSolo, PAIRS)).toEqual([]);
    const withRogue = withAllyInPlay(gambitSolo, gambitSolo.players[0]!.playerId, "37002");
    expect(activeTeamUps(withRogue, PAIRS).map((pair) => pair.key)).toEqual(["gambit-rogue"]);
  });

  test("an ally under one player and an identity under another: active", async () => {
    const seats = heroForms(await startGame("gambit-justice", "core-spider-man-justice"));
    const [gambit, spider] = seats.players;
    expect(activeTeamUps(seats, PAIRS)).toEqual([]);
    const withRogue = withAllyInPlay(seats, gambit!.playerId, "37002");
    // Rogue is Gambit's own ally; moved to Spider-Man's table it is still a friendly character in play.
    const moved: GameState = {
      ...withRogue,
      players: withRogue.players.map((p) => ({
        ...p,
        playArea:
          p.playerId === spider!.playerId
            ? [
                ...p.playArea,
                ...withRogue.players[0]!.playArea.filter((id) => getInstance(withRogue, id)?.cardId === "37002"),
              ]
            : p.playArea.filter((id) => getInstance(withRogue, id)?.cardId !== "37002"),
      })),
    };
    expect(activeTeamUps(moved, PAIRS).map((pair) => pair.key)).toEqual(["gambit-rogue"]);
  });

  test("ally and ally under different players, with both identities in alter-ego form: active", async () => {
    const seats = await startGame("gambit-justice", "rogue-protection");
    const [gambit, rogue] = seats.players;
    expect(activeTeamUps(seats, PAIRS)).toEqual([]);
    const game = withAllyInPlay(withAllyInPlay(seats, gambit!.playerId, "37002"), rogue!.playerId, "38003");
    expect(activeTeamUps(game, PAIRS).map((pair) => pair.key)).toEqual(["gambit-rogue"]);
  });

  test("neither character in play: inactive", () => {
    expect(activeTeamUps(rogueSolo, PAIRS)).toEqual([]);
    expect(activeTeamUps(spiderSolo, PAIRS)).toEqual([]);
  });

  test("a pair irrelevant to the game is never reported, whatever else is in the pool", () => {
    const others = PAIRS.filter((pair) => pair.key !== "gambit-rogue");
    expect(others.length).toBeGreaterThan(0);
    expect(activeTeamUps(both, others)).toEqual([]);
    // Names nobody in this game carries, even though both could be "in play" by title elsewhere.
    expect(activeTeamUps(both, [{ names: ["Nobody", "Nowhere"], key: "nobody-nowhere", label: "x" }])).toEqual([]);
  });

  test("the pair leaves when the ally does", () => {
    const withRogue = withAllyInPlay(gambitSolo, gambitSolo.players[0]!.playerId, "37002");
    const gone: GameState = { ...withRogue, players: gambitSolo.players };
    expect(activeTeamUps(gone, PAIRS)).toEqual([]);
  });
});

describe("observeTeamUps", () => {
  const none = { resumed: false };

  test("the first state of a fresh game announces what is already active", () => {
    const { announce, watch } = observeTeamUps(null, [GAMBIT_ROGUE], none);
    expect(announce).toEqual([GAMBIT_ROGUE]);
    expect([...watch.shown]).toEqual(["gambit-rogue"]);
  });

  test("a resumed game's first state announces nothing, but later arrivals do", () => {
    const first = observeTeamUps(null, [GAMBIT_ROGUE], { resumed: true });
    expect(first.announce).toEqual([]);
    expect(observeTeamUps(first.watch, [GAMBIT_ROGUE], { resumed: true }).announce).toEqual([]);
    const fresh = observeTeamUps(null, [], { resumed: true });
    expect(observeTeamUps(fresh.watch, [GAMBIT_ROGUE], { resumed: true }).announce).toEqual([GAMBIT_ROGUE]);
  });

  test("a pair that becomes active mid-game is announced once, and not again after leaving and returning", () => {
    const start = observeTeamUps(null, [], none);
    const arrived = observeTeamUps(start.watch, [GAMBIT_ROGUE], none);
    expect(arrived.announce).toEqual([GAMBIT_ROGUE]);
    expect(observeTeamUps(arrived.watch, [GAMBIT_ROGUE], none).announce).toEqual([]);
    const left = observeTeamUps(arrived.watch, [], none);
    expect(left.announce).toEqual([]);
    expect(observeTeamUps(left.watch, [GAMBIT_ROGUE], none).announce).toEqual([]);
  });
});

describe("resumedGame", () => {
  test("a store whose version is ahead of its command trail was loaded from a save", () => {
    expect(resumedGame({ version: 12, commandTrail: [] })).toBe(true);
    expect(resumedGame({ version: 2, commandTrail: [{}, {}] })).toBe(false);
    expect(resumedGame({ version: 0, commandTrail: [] })).toBe(false);
  });
});

describe("teamUpDetail", () => {
  test("names the providers, the rule, and the Team-Up card with copies counted per seated deck", async () => {
    const seats = await startGame("gambit-justice", "rogue-protection");
    const game = withAllyInPlay(seats, seats.players[0]!.playerId, "37002");
    const seatName = (id: PlayerId): string => `Player ${game.players.findIndex((p) => p.playerId === id) + 1}`;
    const detail = teamUpDetail(
      {
        ...game,
        players: game.players.map((p, i) =>
          i === 1 ? { ...p, identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0 } } : p,
        ),
      },
      GAMBIT_ROGUE,
      POOL_CARDS,
      seatName,
    );
    expect(detail.title).toBe("Team-Up: Gambit and Rogue");
    expect(detail.rule).toContain("RRG 1.8 p. 43");
    // Rogue is both Player 2's hero and Player 1's ally; the identity is found first.
    expect(detail.providers).toEqual([
      {
        name: "Gambit",
        by: "Player 1's hero, in alter-ego form (Remy LeBeau)",
        inPlay: true,
        showing: false,
        need: { name: "Gambit", form: "hero" },
      },
      { name: "Rogue", by: "Player 2's hero, in hero form", inPlay: true, showing: true, need: null },
    ]);
    expect(detail.cards.map((card) => card.name)).toEqual(["Beauty and the Thief"]);
    const [row] = detail.cards;
    expect(row!.cost).toBe("2");
    expect(row!.text).toContain("Deal 4 damage to an enemy");
    expect(row!.copies.length).toBeGreaterThan(0);
  });

  test("a Team-Up card in nobody's deck reads as none", async () => {
    const game = await startGame("core-spider-man-justice");
    const detail = teamUpDetail(game, GAMBIT_ROGUE, POOL_CARDS, () => "Player 1");
    expect(detail.cards[0]!.copies).toEqual(["none in this game's decks"]);
    expect(detail.providers.every((p) => p.by === "not in play")).toBe(true);
  });
});

describe("teamUpProviders", () => {
  test("both identities: each seat provides one", async () => {
    const game = heroForms(await startGame("gambit-justice", "rogue-protection"));
    expect(teamUpProviders(game, GAMBIT_ROGUE)).toEqual(game.players.map((p) => p.playerId));
  });

  test("solo with the partner as an ally: one seat, listed once", async () => {
    const solo = heroForms(await startGame("gambit-justice"));
    const game = withAllyInPlay(solo, solo.players[0]!.playerId, "37002");
    expect(teamUpProviders(game, GAMBIT_ROGUE)).toEqual([solo.players[0]!.playerId]);
  });

  test("a seat providing neither character is not listed", async () => {
    const game = heroForms(await startGame("gambit-justice", "core-spider-man-justice"));
    const withRogue = withAllyInPlay(game, game.players[0]!.playerId, "37002");
    expect(teamUpProviders(withRogue, GAMBIT_ROGUE)).toEqual([game.players[0]!.playerId]);
  });
});

/** Puts the first copy of `cardId` that `player` owns into their hand, whatever zone it was in. */
function withCardInHand(game: GameState, player: PlayerId, cardId: string): { game: GameState; id: InstanceId } {
  const id = Object.values(game.instances).find((i) => i.cardId === cardId && i.ownerId === player)!
    .instanceId as InstanceId;
  const strip = (list: readonly InstanceId[]): InstanceId[] => list.filter((other) => other !== id);
  const players = game.players.map((p) =>
    p.playerId === player
      ? { ...p, hand: [...strip(p.hand), id], deck: strip(p.deck), playArea: strip(p.playArea) }
      : p,
  );
  return { game: { ...game, players }, id };
}

const BEAUTY = "37019";
const ROGUE_ALLY = "37002";

describe("Team-Up roles, tags and the Inspect notice", () => {
  let two: GameState;
  let twoAlterEgos: GameState;
  let solo: GameState;

  beforeAll(async () => {
    twoAlterEgos = await startGame("gambit-justice", "rogue-protection");
    two = heroForms(twoAlterEgos);
    solo = heroForms(await startGame("gambit-justice"));
  });

  const pairsOf = (game: GameState) => poolTeamUpPairs(game);
  const card = (game: GameState, id: InstanceId) => game.cardPool[getInstance(game, id)!.cardId as string]!;

  test("a Team-Up card with its pair active: tagged, full when playable, quiet when not", () => {
    const { game, id } = withCardInHand(two, two.players[0]!.playerId, BEAUTY);
    const role = teamUpRoleOf(game, id, pairsOf(game));
    expect(role).toMatchObject({ kind: "teamUpCard", active: true });
    expect(teamUpTagFor(role, true)).toEqual({ text: "▶ Team-Up", go: true });
    expect(teamUpTagFor(role, false)).toEqual({ text: "Team-Up", go: false });
  });

  test("a Team-Up card with its pair present but not showing: the quiet tag, and the notice names the form needed", () => {
    const { game, id } = withCardInHand(twoAlterEgos, twoAlterEgos.players[0]!.playerId, BEAUTY);
    const role = teamUpRoleOf(game, id, pairsOf(game));
    expect(role).toMatchObject({ kind: "teamUpCard", active: false, present: true });
    expect(teamUpTagFor(role, false)).toEqual({ text: "Team-Up", go: false });
    const notice = teamUpNoticeFor(game, card(game, id), id, pairsOf(game))!;
    expect(notice.kind).toBe("needs");
    expect(notice.text).toBe("Team-Up: needs Gambit and Rogue in hero form.");
  });

  test("with one of the two in hero form the notice names only the other", () => {
    const flipped: GameState = {
      ...twoAlterEgos,
      players: twoAlterEgos.players.map((p, i) =>
        i === 0 ? { ...p, identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0 } } : p,
      ),
    };
    const { game, id } = withCardInHand(flipped, flipped.players[0]!.playerId, BEAUTY);
    const notice = teamUpNoticeFor(game, card(game, id), id, pairsOf(game))!;
    expect(notice.text).toBe("Team-Up: needs Rogue in hero form.");
  });

  test("a Team-Up card with a character absent gets no tag, and the notice names who is missing", async () => {
    const spider = await startGame("gambit-justice", "core-spider-man-justice");
    const { game, id } = withCardInHand(spider, spider.players[0]!.playerId, BEAUTY);
    const role = teamUpRoleOf(game, id, pairsOf(game));
    expect(role).toMatchObject({ kind: "teamUpCard", active: false, present: false });
    expect(teamUpTagFor(role, false)).toBeNull();
    const notice = teamUpNoticeFor(game, card(game, id), id, pairsOf(game))!;
    expect(notice.text).toBe("Team-Up: needs Gambit and Rogue both in play. Missing: Rogue.");
  });

  test("the engine's why-not is reworded when the character is in play on her alter-ego side", () => {
    const { game, id } = withCardInHand(twoAlterEgos, twoAlterEgos.players[0]!.playerId, BEAUTY);
    expect(teamUpWhyNot(game, id, "Team-Up needs Gambit and Rogue in play")).toBe(
      "Team-Up needs Gambit and Rogue in hero form",
    );
    expect(teamUpWhyNot(game, id, "not enough resources")).toBe("not enough resources");
    const hero = withCardInHand(two, two.players[0]!.playerId, BEAUTY);
    expect(teamUpWhyNot(hero.game, hero.id, "Team-Up needs Rogue in play")).toBe("Team-Up needs Rogue in play");
  });

  test("the active notice says so and names who provides each character", () => {
    const { game, id } = withCardInHand(two, two.players[0]!.playerId, BEAUTY);
    const notice = teamUpNoticeFor(game, card(game, id), id, pairsOf(game))!;
    expect(notice.kind).toBe("active");
    expect(notice.text).toBe("Team-Up active: Gambit and Rogue are both in play, so this card can be played.");
    expect(notice.lines).toEqual([
      `Gambit: ${seatLabel(game, game.players[0]!.playerId)}'s hero, in hero form.`,
      `Rogue: ${seatLabel(game, game.players[1]!.playerId)}'s hero, in hero form.`,
    ]);
  });

  test("with no game behind the sheet only the neutral rule line shows, and only on a Team-Up card", () => {
    const beauty = POOL_CARDS.find((c) => (c.id as string) === BEAUTY)!;
    expect(teamUpNoticeFor(null, beauty, null, [])).toMatchObject({
      kind: "needs",
      text: "Team-Up: needs Gambit and Rogue both in play.",
    });
    const rogue = POOL_CARDS.find((c) => (c.id as string) === ROGUE_ALLY)!;
    expect(teamUpNoticeFor(null, rogue, null, [])).toBeNull();
  });

  test("an ally in hand whose partner is in play completes the pair: tagged, with the Team-Up cards listed", () => {
    const { game, id } = withCardInHand(solo, solo.players[0]!.playerId, ROGUE_ALLY);
    const role = teamUpRoleOf(game, id, pairsOf(game));
    expect(role).toMatchObject({ kind: "completesPair", name: "Rogue", partner: "Gambit" });
    expect(teamUpTagFor(role, true)?.go).toBe(true);
    expect(teamUpTagFor(role, false)?.go).toBe(false);
    const notice = teamUpNoticeFor(game, card(game, id), id, pairsOf(game))!;
    expect(notice.kind).toBe("completes");
    expect(notice.text).toBe(
      "Team-Up: playing Rogue brings Gambit and Rogue together. Team-Up cards for this pair: Beauty and the Thief (in Gambit's deck: 1).",
    );
  });

  test("an ally whose partner is only in alter-ego form still completes the pair (present, not yet playable)", () => {
    const alterEgo = withCardInHand(
      { ...solo, players: solo.players.map((p) => ({ ...p, identity: { ...p.identity, form: "alterEgo" as const } })) },
      solo.players[0]!.playerId,
      ROGUE_ALLY,
    );
    expect(teamUpRoleOf(alterEgo.game, alterEgo.id, pairsOf(alterEgo.game))).toMatchObject({
      kind: "completesPair",
      partner: "Gambit",
    });
    expect(teamUpNoticeFor(alterEgo.game, card(alterEgo.game, alterEgo.id), alterEgo.id, PAIRS)!.lines).toEqual([
      "It also needs Gambit in hero form.",
    ]);
  });

  test("an ally whose partner is not in play either gets no tag and the neutral line", async () => {
    const seats = await startGame("gambit-justice", "core-spider-man-justice");
    // Gambit's seat is dropped (its Rogue ally card stays among the instances) and the ally goes to Spider-Man's hand.
    const spiderSolo: GameState = { ...seats, players: seats.players.slice(1) };
    const spiderSeat = spiderSolo.players[0]!.playerId;
    const rogueCard = Object.values(seats.instances).find((i) => i.cardId === ROGUE_ALLY)!;
    const rogueAlterEgo = withCardInHand(
      {
        ...spiderSolo,
        instances: { ...spiderSolo.instances, [rogueCard.instanceId]: { ...rogueCard, ownerId: spiderSeat } },
      },
      spiderSeat,
      ROGUE_ALLY,
    );
    const role = teamUpRoleOf(rogueAlterEgo.game, rogueAlterEgo.id, pairsOf(rogueAlterEgo.game));
    expect(role).toMatchObject({ kind: "needsPartner", partner: "Gambit" });
    expect(teamUpTagFor(role, true)).toBeNull();
    const notice = teamUpNoticeFor(
      rogueAlterEgo.game,
      card(rogueAlterEgo.game, rogueAlterEgo.id),
      rogueAlterEgo.id,
      pairsOf(rogueAlterEgo.game),
    )!;
    expect(notice.text).toBe("Team-Up with Gambit: needs both in play.");
  });

  test("once the ally is in play there is no tag, and an ordinary card has no role", () => {
    const inPlay = withAllyInPlay(solo, solo.players[0]!.playerId, ROGUE_ALLY);
    const id = inPlay.players[0]!.playArea.find((i) => getInstance(inPlay, i)?.cardId === ROGUE_ALLY)!;
    expect(teamUpRoleOf(inPlay, id, pairsOf(inPlay))).toBeNull();
    const ordinary = solo.players[0]!.hand[0]!;
    expect(teamUpRoleOf(solo, ordinary, pairsOf(solo))).toBeNull();
  });
});

describe("presentTeamUps: present in any form, playable only when both show the side named", () => {
  const keys = (game: GameState) => presentTeamUps(game, PAIRS).map((s) => [s.pair.key, s.playable]);
  const presentPairs = (game: GameState) => presentTeamUps(game, PAIRS).map((s) => s.pair);
  const formOf = (game: GameState, index: number, form: "hero" | "alterEgo"): GameState => ({
    ...game,
    players: game.players.map((p, i) =>
      i === index ? { ...p, identity: { ...p.identity, form, ...(form === "hero" ? { heroFormIndex: 0 } : {}) } } : p,
    ),
  });
  let seats: GameState;

  beforeAll(async () => {
    seats = await startGame("gambit-justice", "rogue-protection");
  });

  test("two heroes: hero+hero is present and playable", () => {
    expect(keys(heroForms(seats))).toEqual([["gambit-rogue", true]]);
  });

  test("two heroes: hero+alter-ego is present but not playable, either way round", () => {
    expect(keys(formOf(heroForms(seats), 1, "alterEgo"))).toEqual([["gambit-rogue", false]]);
    expect(keys(formOf(heroForms(seats), 0, "alterEgo"))).toEqual([["gambit-rogue", false]]);
    expect(presentTeamUps(formOf(heroForms(seats), 1, "alterEgo"), PAIRS)[0]!.needs).toEqual([
      { name: "Rogue", form: "hero" },
    ]);
    expect(presentTeamUps(formOf(heroForms(seats), 0, "alterEgo"), PAIRS)[0]!.needs).toEqual([
      { name: "Gambit", form: "hero" },
    ]);
  });

  test("two heroes: alter-ego+alter-ego (the start of a game) is present but not playable", () => {
    expect(keys(seats)).toEqual([["gambit-rogue", false]]);
  });

  test("identity + ally: the identity counts by its hero title on either side", async () => {
    const solo = await startGame("gambit-justice");
    const withRogue = withAllyInPlay(solo, solo.players[0]!.playerId, ROGUE_ALLY);
    expect(keys(withRogue)).toEqual([["gambit-rogue", false]]);
    expect(keys(heroForms(withRogue))).toEqual([["gambit-rogue", true]]);
    expect(keys(solo)).toEqual([]);
  });

  test("ally + ally: always playable, whatever the identities show", () => {
    const one = withAllyInPlay(seats, seats.players[0]!.playerId, ROGUE_ALLY);
    expect(keys(withAllyInPlay(one, seats.players[1]!.playerId, "38003"))).toEqual([["gambit-rogue", true]]);
  });

  test("neither: nothing, and a pair whose characters are in no seated deck is never present", async () => {
    expect(keys(await startGame("core-spider-man-justice"))).toEqual([]);
    expect(presentTeamUps(heroForms(seats), [{ names: ["Nobody", "Nowhere"], key: "n", label: "x" }])).toEqual([]);
  });

  test("the splash fires once when the pair first becomes present, never again when it becomes playable", () => {
    const start = observeTeamUps(null, presentPairs(seats), { resumed: false });
    expect(start.announce.map((p) => p.key)).toEqual(["gambit-rogue"]);
    const flipped = observeTeamUps(start.watch, presentPairs(heroForms(seats)), { resumed: false });
    expect(flipped.announce).toEqual([]);
  });

  test("a resumed game's pair already present at load gets no splash", () => {
    expect(observeTeamUps(null, presentPairs(seats), { resumed: true }).announce).toEqual([]);
  });

  test("the panel names each character's form and ends with a one-line status", () => {
    const seatName = (id: PlayerId): string => seatLabel(seats, id);
    const quiet = teamUpDetail(formOf(heroForms(seats), 1, "alterEgo"), GAMBIT_ROGUE, POOL_CARDS, seatName);
    expect(quiet.providers.map((p) => `${p.name}: ${p.by}.`)).toEqual([
      "Gambit: Player 1's hero, in hero form.",
      "Rogue: Player 2's hero, in alter-ego form (Anna Marie).",
    ]);
    expect(quiet.playable).toBe(false);
    expect(quiet.status).toBe("Team-Up cards need Rogue in hero form.");
    const both = teamUpDetail(heroForms(seats), GAMBIT_ROGUE, POOL_CARDS, seatName);
    expect(both.playable).toBe(true);
    expect(both.status).toBe("Team-Up cards can be played now.");
  });

  test("teamUpStatus names every character still waiting, and an absent one as needing play", () => {
    const showing = { name: "A", by: "x", inPlay: true, showing: true, need: null };
    expect(teamUpStatus([showing, showing]).text).toBe("Team-Up cards can be played now.");
    const waiting = [
      { name: "A", by: "p", inPlay: true, showing: false, need: { name: "A", form: "hero" as const } },
      { name: "B", by: "q", inPlay: true, showing: false, need: { name: "B", form: "hero" as const } },
    ];
    expect(teamUpStatus(waiting).text).toBe("Team-Up cards need A and B in hero form.");
    expect(
      teamUpStatus([showing, { name: "B", by: "not in play", inPlay: false, showing: false, need: null }]).text,
    ).toBe("Team-Up cards need B in play.");
  });
});

describe("which panels carry the yellow 'needs ... form' blurb", () => {
  let seats: GameState;
  const flip = (game: GameState, index: number, form: "hero" | "alterEgo"): GameState => ({
    ...game,
    players: game.players.map((p, i) =>
      i === index ? { ...p, identity: { ...p.identity, form, ...(form === "hero" ? { heroFormIndex: 0 } : {}) } } : p,
    ),
  });
  const waiting = (game: GameState): number[] => {
    const set = teamUpWaitingSeats(game, presentTeamUps(game, PAIRS));
    return game.players.flatMap((p, i) => (set.has(p.playerId) ? [i] : []));
  };

  beforeAll(async () => {
    seats = await startGame("gambit-justice", "rogue-protection");
  });

  test("both in alter-ego: each seat gets one", () => {
    expect(waiting(seats)).toEqual([0, 1]);
  });

  test("one in hero form: only the other seat, whichever it is", () => {
    expect(waiting(flip(seats, 0, "hero"))).toEqual([1]);
    expect(waiting(flip(seats, 1, "hero"))).toEqual([0]);
  });

  test("both in hero form: none", () => {
    expect(waiting(flip(flip(seats, 0, "hero"), 1, "hero"))).toEqual([]);
  });

  test("an ally provider never gets one, and neither does a seat outside the pair", async () => {
    const solo = await startGame("gambit-justice");
    const withRogue = withAllyInPlay(solo, solo.players[0]!.playerId, ROGUE_ALLY);
    expect(waiting(withRogue)).toEqual([0]);
    expect(waiting(flip(withRogue, 0, "hero"))).toEqual([]);
    const mixed = await startGame("gambit-justice", "core-spider-man-justice");
    const mixedWithRogue = withAllyInPlay(mixed, mixed.players[0]!.playerId, ROGUE_ALLY);
    expect(waiting(mixedWithRogue)).toEqual([0]);
  });

  test("a pair named by its alter-egos asks a hero to flip back, everywhere it is said", async () => {
    const both = await startGame("ghost-spider", "spider-man-morales");
    const pair = PAIRS.find(({ names }) => names.includes("Gwen Stacy"))!;
    const states = (game: GameState) => presentTeamUps(game, [pair]);
    expect(states(both)[0]!.playable).toBe(true);
    const game = flip(both, 0, "hero");
    const [state] = states(game);
    expect(ringLabel({ ...state!, label: pair.label })).toBe(
      `Team-Up: ${pair.label} (needs Gwen Stacy in alter-ego form)`,
    );
    expect([...teamUpWaitingSeats(game, [state!])]).toEqual([
      [game.players[0]!.playerId, { name: "Gwen Stacy", form: "alterEgo", pairs: [pair.key] }],
    ]);
    expect(teamUpDetail(game, pair, [], (seat) => seat).status).toBe(
      "Team-Up cards need Gwen Stacy in alter-ego form.",
    );
    const card = Object.values(game.instances).find(({ cardId }) => cardId === "27019")!.instanceId as InstanceId;
    expect(teamUpWhyNot(game, card, "Team-Up needs Gwen Stacy in play")).toBe(
      "Team-Up needs Gwen Stacy in alter-ego form",
    );
    // Her own form bars the Alter-Ego Action first.
    expect(refusedLine(withoutChoices(game), 0, "27019", "wrong_form")).toBe(
      "Team-Up needs Gwen Stacy in alter-ego form.",
    );
    // One on the wrong side and one not in play at all: each is asked for what it lacks.
    const alone: GameState = { ...game, players: game.players.slice(0, 1) };
    expect(teamUpWhyNot(alone, card, "Team-Up needs Gwen Stacy and Miles Morales in play")).toBe(
      "Team-Up needs Gwen Stacy in alter-ego form and Miles Morales in play",
    );
    expect(teamUpNoticeFor(alone, cardOf(alone, card)!, card, [pair])).toMatchObject({
      text: `Team-Up: needs ${pair.label} both in play. Missing: Miles Morales.`,
      lines: ["It also needs Gwen Stacy in alter-ego form."],
    });
    expect(teamUpNoticeFor(game, cardOf(game, card)!, card, [pair])!.text).toBe(
      "Team-Up: needs Gwen Stacy in alter-ego form.",
    );
  });

  test("where only one of two hero forms has the name, it is named, from Archangel and from Warren", async () => {
    const start = await startGame("angel-protection", "psylocke-justice");
    const pair = PAIRS.find(({ names }) => names.includes("Angel"))!;
    const game = heroForms(start);
    const archangel = (from: GameState): GameState => ({
      ...from,
      players: from.players.map((p, i) =>
        i === 0 ? { ...p, identity: { ...p.identity, form: "hero", heroFormIndex: 1 } } : p,
      ),
    });
    expect(presentTeamUps(game, [pair])[0]!.playable).toBe(true);
    for (const wrong of [archangel(game), flip(game, 0, "alterEgo")]) {
      const states = presentTeamUps(wrong, [pair]);
      expect(states[0]!.needs).toEqual([{ name: "Angel", form: "face" }]);
      expect(teamUpNeedText(teamUpWaitingSeats(wrong, states).get(wrong.players[0]!.playerId)!, "needsShort")).toBe(
        "Team-Up: Angel form",
      );
    }
    // Each needs its own form: the sentence says both.
    const mixed = teamUpDetail(archangel(start), pair, [], (seat) => seat);
    expect(mixed.status).toBe("Team-Up cards need the Angel hero form and Psylocke in hero form.");
    expect(mixed.providers[0]!.by).toContain("in hero form (Archangel)");
  });

  test("a card the player's own form bars first still names the side the pair needs, as Inspect does", async () => {
    const start = withoutChoices(await startGame("angel-protection", "psylocke-justice"));
    const said = (from: GameState) => refusedLine(from, 0, "42021", "wrong_form");
    expect(said(flip(start, 1, "hero"))).toBe("Team-Up needs the Angel hero form.");
    expect(said(start)).toBe("Team-Up needs the Angel hero form and Psylocke in hero form.");
    const apart = {
      ...start,
      gameAreas: start.players.map((player, i) => ({ areaId: `area-${i}`, playerIds: [player.playerId] })),
    } as unknown as GameState;
    const { game, id } = withCardInHand(apart, apart.players[0]!.playerId, "42021");
    expect(wrongFormWords(game, game.players[0]!.playerId, id)).toBe(
      "Team-Up needs the Angel hero form and Psylocke in play.",
    );
  });

  test("a hero whose name an ally shows already is not asked to change form (Janet beside Nadia)", async () => {
    const start = await startGame("ant-leadership", "wsp-aggression");
    // Neither deck holds Janet, so a card of Player 1's becomes her.
    const spare = getInstance(start, start.players[0]!.deck[0]!)!;
    const withJanet: GameState = {
      ...start,
      cardPool: { ...start.cardPool, "13012": POOL_CARDS.find(({ id }) => id === "13012")! },
      instances: { ...start.instances, [spare.instanceId]: { ...spare, cardId: "13012" as typeof spare.cardId } },
    };
    const pair = PAIRS.find(({ names }) => names.includes("Wasp"))!;
    const both = withAllyInPlay(withJanet, start.players[0]!.playerId, "13012");
    const [state] = presentTeamUps(both, [pair]);
    expect(state!.needs).toEqual([{ name: "Ant-Man", form: "hero" }]);
    expect([...teamUpWaitingSeats(both, [state!]).keys()]).toEqual([both.players[0]!.playerId]);
    const ready = flip(both, 0, "hero");
    expect(presentTeamUps(ready, [pair])[0]!.playable).toBe(true);
    expect(teamUpWaitingSeats(ready, presentTeamUps(ready, [pair])).size).toBe(0);
    expect(teamUpDetail(ready, pair, [], (seat) => seat).playable).toBe(true);
  });

  test("the hover label says who needs which form, each form once", () => {
    const base = { label: "Gambit and Rogue" };
    const needs = (["Gambit", "Rogue"] as const).map((name) => ({ name, form: "hero" as const }));
    expect(ringLabel({ ...base, playable: false, needs })).toBe(
      "Team-Up: Gambit and Rogue (needs Gambit and Rogue in hero form)",
    );
    expect(ringLabel({ ...base, playable: true, needs: [] })).toBe("Team-Up active: Gambit and Rogue");
  });
});

describe("the splash banner", () => {
  test("says Team-Up, or Equipo in Spanish", () => {
    expect(splashTitle("Gambit and Rogue")).toBe("TEAM-UP: GAMBIT AND ROGUE");
    useSpanish();
    expect(splashTitle("Gambito y Pícara")).toBe("EQUIPO: GAMBITO Y PÍCARA");
    useEnglish();
  });
});

describe("the blurb's one-line text", () => {
  const need = (form: TeamUpForm) => ({ name: "Angel", form });
  test("the full sentence when it fits, the short one when it does not", () => {
    expect(teamUpBlurbFor(() => true, need("hero"))).toBe("Team-Up: needs hero form");
    expect(teamUpBlurbFor((text) => text.length < 20, need("hero"))).toBe("Team-Up: hero form");
    expect(teamUpBlurbFor(() => false, need("hero"))).toBe("Team-Up: hero form");
    expect(teamUpBlurbFor(() => false, need("hero"), true)).toBe("Hero form");
    expect(teamUpBlurbFor(() => true, need("alterEgo"))).toBe("Team-Up: needs alter-ego form");
    expect(teamUpBlurbFor(() => true, need("face"))).toBe("Team-Up: needs Angel form");
  });
});

describe("Team-Up in Spanish", () => {
  let two: GameState;
  let spider: GameState;

  beforeAll(async () => {
    two = heroForms(await startGame("gambit-justice", "rogue-protection"));
    spider = heroForms(await startGame("gambit-justice", "core-spider-man-justice"));
    useSpanish();
    await loadCardText("es");
  });
  afterAll(() => {
    useEnglish();
    resetCardTextForTest();
  });

  test("the panel names and words each card as Inspect does, and names the characters in Spanish", () => {
    const detail = teamUpDetail(two, GAMBIT_ROGUE, POOL_CARDS, (id) => seatLabel(two, id));
    expect(detail.title).toBe("Equipo: Gambito y Pícara");
    expect(detail.providers.map((p) => p.name)).toEqual(["Gambito", "Pícara"]);
    const row = detail.cards.find((c) => c.cardId === BEAUTY)!;
    expect(row.name).toBe("La bella y el ladrón");
    expect(row.text).toMatch(/^Equipo \(Gambito y Pícara\)/);
    expect(row.copies).toContain("en el mazo de Gambito: 1");
  });

  test("why it can't be played keeps the engine's missing character, in Spanish", () => {
    // The engine's own refusal, past setup's mulligans, so the wording this reads is the one the engine writes.
    const ready = withoutChoices(spider);
    const { game, id } = withCardInHand(ready, ready.players[0]!.playerId, BEAUTY);
    const legal = legalActions(game, game.players[0]!.playerId, POOL_DEPS);
    if (legal.kind !== "turn") throw new Error(`expected a turn, got ${legal.kind}`);
    const refused = legal.illegal.find((e) => e.action.kind === "playCard" && e.action.instanceId === id)!;
    expect(teamUpWhyNot(game, id, refused.message)).toBe("Equipo necesita a Pícara en juego");
  });

  test("the line on the table says it too, not the hand tag's word", () => {
    const turn = withoutChoices(two);
    const without = (seat: number): GameState => ({
      ...turn,
      players: turn.players.map((p, i) =>
        i === seat ? { ...p, identity: { ...p.identity, form: "alterEgo", heroFormIndex: null } } : p,
      ),
    });
    expect(refusedLine(without(1), 0, BEAUTY, "no_valid_target")).toBe("Equipo necesita a Pícara en forma de héroe.");
    expect(refusedLine(without(0), 0, BEAUTY, "wrong_form")).toBe("Equipo necesita a Gambito en forma de héroe.");
  });

  test("the panel names the hero form showing in Spanish (Arcángel)", async () => {
    const start = await startGame("angel-protection", "psylocke-justice");
    const game: GameState = {
      ...start,
      players: start.players.map((p, i) =>
        i === 0 ? { ...p, identity: { ...p.identity, form: "hero", heroFormIndex: 1 } } : p,
      ),
    };
    const pair = PAIRS.find(({ names }) => names.includes("Angel"))!;
    expect(teamUpDetail(game, pair, [], (seat) => seat).providers[0]!.by).toContain("(Arcángel)");
  });

  test("with the table split, a character in another game area stays missing, as the engine says", () => {
    const split = {
      ...two,
      gameAreas: two.players.map((player, i) => ({ areaId: `area-${i}`, playerIds: [player.playerId] })),
    } as unknown as GameState;
    const { game, id } = withCardInHand(split, split.players[0]!.playerId, BEAUTY);
    expect(teamUpWhyNot(game, id, "Team-Up needs Rogue in play")).toBe("Equipo necesita a Pícara en juego");
    // On her other side over there, a flip would not help either.
    const rogue = game.players[1]!;
    const anna = { ...rogue, identity: { ...rogue.identity, form: "alterEgo" as const, heroFormIndex: null } };
    const flipped: GameState = { ...game, players: [game.players[0]!, anna] };
    expect(teamUpWhyNot(flipped, id, "Team-Up needs Rogue in play")).toBe("Equipo necesita a Pícara en juego");
    expect(teamUpRoleOf(flipped, id, PAIRS)).toMatchObject({ present: false });
    // Player 1's own Rogue ally is the one who counts, not the hero in the other area.
    const withAlly = withAllyInPlay(game, game.players[0]!.playerId, ROGUE_ALLY);
    const notice = teamUpNoticeFor(withAlly, cardOf(withAlly, id)!, id, PAIRS)!;
    expect(notice.kind).toBe("active");
    expect(notice.lines[1]).toContain("aliado");
  });
});
