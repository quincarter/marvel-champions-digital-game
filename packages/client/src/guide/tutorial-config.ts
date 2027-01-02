/**
 * The tutorial game (docs/guided-mode.md G5a, §3.1–4, §5.1): Rhino, standard, solo Spider-Man (Justice), with a
 * `bomb_scare` modular and a stacked game so the eleven lessons land exactly where §5.1 says they do, over three
 * guided rounds (issue #1753).
 *
 * A fixed seed alone would still shuffle the deck randomly; `SessionConfig.stack` (G1, `@mc/engine`'s `SetupStack`)
 * is what makes three rounds of player draws and encounter cards replay-safe. Both are needed: the seed pins
 * everything the stack doesn't (round 4 onward, when the guide has let go),
 * and the stack pins the cards the lessons actually read.
 *
 * **The opening hand (6 cards, Peter Parker's alter-ego hand size).** "Paying for cards" spends all but one of them, so
 * the turn never ends with moves left on the table (the owner, #555). Each play pays its cost exactly, so nothing trips
 * Hold on!'s `wastedPay`:
 * - Aunt May (01006, cost 1) — played first, paid with Peter Parker's own Scientist ability (his alter-ego "Resource:
 *   Generate a [mental] resource", limit once per round).
 * - Black Cat (01002, cost 2) — played second, while still Peter Parker, and "The villain phase" relies on her as a
 *   defender.
 * - Energy (01088) — a double print, paying Black Cat's cost of 2 alone.
 * - Interrogation Room (01063, cost 1) — played third. It does nothing until a minion is defeated, but it's a play the
 *   player would otherwise be left holding.
 * - For Justice! (01060, prints one [energy] resource) — discarded to pay for Interrogation Room: any card can pay.
 * - Backflip (01003) — a defense event that can only be played as an interrupt, so it stays in hand harmlessly.
 *
 * **The next five cards.** Black Cat's response reveals the top two, and the hero then draws the next three, so the
 * first villain phase runs on a hand this file chose. Left to the seed, Great Responsibility arrives there and opens
 * its own prompt in the middle of the villain phase lesson.
 *
 * **The cards after that.** Round 2 opens on Backflip, Genius, Swinging Web Kick, Surveillance Team and The Power of
 * Justice: Genius and Surveillance Team pay for the Web Kick (3) exactly, and Backflip is kept for Rhino's turn. Round
 * 3 is dealt Jessica Jones (3), paid exactly by The Power of Justice (doubled for a Justice card) and First Aid, and a
 * second Web-Shooter for Scientist to pay for. Spider-Sense may draw one of these early in either villain phase; the
 * lessons' cards are the same ones in hand by the next turn either way (`tutorial-config.test.ts` plays all four).
 *
 * **The encounter deck, in the order it is used:**
 * - Armored Rhino Suit (01098, boost 0) — round 1's boost card. Before the first encounter card is ever revealed,
 *   the villain's activation deals a boost card from the top of the encounter deck and adds its boost icons to the
 *   activation's stat (RRG "Boost Icons"). A boost-0 card keeps Rhino's printed ATK (2) unboosted for the round-1
 *   attack "The villain phase" walks through.
 * - Advance (01186, boost 0, "When Revealed: The villain schemes.") — the first card actually revealed. It adds a
 *   second, ordinary villain activation (a scheme) with no damage and no player decision, so round 2 opens with
 *   threat on the main scheme for the thwart lesson without any surprises along the way.
 * - Gang-Up (01189, boost 1) — that scheme's boost card: round 2 opens with 3 threat.
 * - Explosion (01111, boost 2) — round 2's attack boost: Rhino hits for 4, the hit Backflip is kept for.
 * - Hydra Bomber (01110) — round 2's revealed card: a choice to answer, and a minion Spider-Man can defeat in one
 *   attack in round 3 while Interrogation Room is in play.
 * - 01104 (boost 0) and Hydra Mercenary (01101) — round 3's boost and reveal, after the guide's last lesson.
 *
 * **Why paying for cards comes before the flip, and Spider-Man flips in round 1 regardless.** §5.1 now stages
 * "Paying for cards" before "Hero & alter-ego" — the owner's reorder, since Peter Parker's
 * own Scientist ability only exists on the alter-ego face, so Black Cat has to be played while still Peter. §5.1
 * also stages "The villain phase" as a round-1 lesson, which only works if Rhino *attacks* that round — and RRG
 * has the villain scheme instead of attack while every hero is in alter-ego form. `TUTORIAL_SCRIPT` therefore
 * flips to hero form after those plays but before ending the round-1 turn, exactly as "Hero & alter-ego" ("Flip once
 * per turn") teaches. The Break-In!'s printed acceleration (+1 threat/player, every villain phase, from round 1
 * on) still places 1 threat during round 1's villain phase regardless of form — that's what the villain phase lesson
 * calls "threat is placed" before the villain activates, and it's why round 1's own threat isn't yet the thwart
 * lesson's concern (nothing thwartable exists until round 1's *player* phase, before that placement happens).
 *
 * **What actually happens to Black Cat.** Declaring her as defender exhausts her and she takes the full attack
 * (RRG "Defend"): Rhino's printed ATK 2 exactly equals her printed HP 2, so she's defeated absorbing it — Spider-Man
 * takes zero damage. That is the intended, RRG-correct outcome for "Black Cat blocks"; the lesson does
 * not require her to survive, only to demonstrate that an ally can take a hit meant for the hero.
 *
 * **The owner's "Attack Rhino" addition (2026-09-29).** "Hero & alter-ego", right after the flip, now has both
 * Spider-Man (ATK 2) and Black Cat (ATK 1, 0 consequential damage on her own attack — the card's own
 * `consequentialDamage`, only her *thwart* costs 1) attack Rhino once each: his stage-1 HP drops from 14 to 11. Neither
 * attack changes the villain phase lesson's own math — Black Cat is still exactly full HP (2) when she defends, since
 * attacking cost her nothing — and both attackers ready again at the end of the player phase (RRG "Ready", the
 * end-of-phase ready step), so Black Cat is exhausted from her own attack but ready again in time to defend Rhino's
 * round-1 attack.
 */
import type { Command, PlayerId } from "@mc/engine";
import { choiceId, instanceId, playerId } from "@mc/engine";
import { abilityId, cardId } from "@mc/content";
import type { SessionConfig } from "../engine/host.js";

/** The lone seat in the tutorial game. */
export const TUTORIAL_PLAYER_ID: PlayerId = playerId("p1");

/**
 * Rhino, standard, solo Spider-Man (Justice), `bomb_scare` modular, stacked opening (see file header). The seed
 * (2024) is otherwise arbitrary — the stack pins every card either lesson reads, and nothing in §5.1 depends on an
 * unstacked draw.
 */
export const TUTORIAL_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  modularSetIds: ["bomb_scare"],
  players: [{ starterDeckId: "core-spider-man-justice" }],
  seed: 2024,
  stack: {
    players: {
      0: [
        cardId("01006"), // Aunt May
        cardId("01002"), // Black Cat
        cardId("01088"), // Energy
        cardId("01063"), // Interrogation Room
        cardId("01060"), // For Justice!
        cardId("01003"), // Backflip
        // The two cards Black Cat's response reveals, then the three the hero draws at the end of the turn.
        cardId("01089"), // Genius — added to the hand by Black Cat's response
        cardId("01008"), // Web-Shooter
        cardId("01005"), // Swinging Web Kick
        cardId("01064"), // Surveillance Team
        cardId("01062"), // The Power of Justice
        // Drawn at the end of round 2's turn (or one of them early, by Spider-Sense).
        cardId("01059"), // Jessica Jones
        cardId("01086"), // First Aid
        cardId("01008"), // Web-Shooter
        // Round 4's hand, once the guide has let go.
        cardId("01090"), // Strength
        cardId("01007"), // Spider-Tracer
        cardId("01087"), // Haymaker
        cardId("01065"), // Heroic Intuition
      ],
    },
    encounter: [
      cardId("01098"), // Armored Rhino Suit — round 1's boost card (boost 0)
      cardId("01186"), // Advance — the first revealed encounter card (boost 0, "the villain schemes")
      cardId("01189"), // Gang-Up — that scheme's boost card (boost 1)
      cardId("01111"), // Explosion — round 2's boost card (boost 2)
      cardId("01110"), // Hydra Bomber — round 2's revealed card
      cardId("01104"), // round 3's boost card (boost 0)
      cardId("01101"), // Hydra Mercenary — round 3's revealed card
    ],
  },
};

/**
 * The commands a tutorial player issues to walk `TUTORIAL_CONFIG` from setup to the last play of round 3, one command
 * per lesson beat (docs/guided-mode.md §5.1). Every command here needs no
 * further input from the engine (no ability choices, no ordering prompts) except the ones this list itself answers,
 * so a test can dispatch them in order and assert each lesson's precondition after the matching step.
 *
 * Reused by later boxes (G5b/G7) so the lesson model and controller drive the exact same path this file proves.
 * `instanceId`s are what `createGame` assigns this stacked setup, in this order, every time (replay-safe): `i1` is
 * Rhino (the villain), `i3` is Spider-Man's identity, `i4` is Black Cat, `i12` is Aunt May, `i22` is For Justice!,
 * `i27` is Interrogation Room, `i38` is Energy; `i11` is Swinging Web Kick, `i39` is Genius, `i29` is Surveillance
 * Team, `i6` is Backflip, `i20` is Jessica Jones, `i25` is The Power of Justice, `i36` is First Aid, `i68` is Hydra
 * Bomber, `i16` is the second Web-Shooter.
 */
export const TUTORIAL_SCRIPT: readonly Command[] = [
  // Setup step 15 (mulligan): keep the stacked hand, discard nothing.
  { type: "resolveChoice", playerId: TUTORIAL_PLAYER_ID, choiceId: choiceId("c1"), selectedOptionIds: [] },
  // "Paying for cards", still as Peter Parker: Aunt May paid with his Scientist ability ("Resource: Generate a [mental]
  // resource"), Black Cat paid with Energy's two printed resources, and Interrogation Room paid by discarding For
  // Justice! for its printed [energy] resource. Any resource type pays any cost.
  {
    type: "playCard",
    playerId: TUTORIAL_PLAYER_ID,
    cardInstanceId: instanceId("i12"),
    payment: [{ ability: { instanceId: instanceId("i3"), abilityId: abilityId("01001b.scientist") } }],
    attachToInstanceId: null,
  },
  {
    type: "playCard",
    playerId: TUTORIAL_PLAYER_ID,
    cardInstanceId: instanceId("i4"),
    payment: [{ fromHand: instanceId("i38") }],
    attachToInstanceId: null,
  },
  {
    type: "playCard",
    playerId: TUTORIAL_PLAYER_ID,
    cardInstanceId: instanceId("i27"),
    payment: [{ fromHand: instanceId("i22") }],
    attachToInstanceId: null,
  },
  // "Hero & alter-ego": flip to Spider-Man.
  { type: "changeForm", playerId: TUTORIAL_PLAYER_ID },
  // The same lesson's "Attack Rhino" steps (owner addition, 2026-09-29): Black Cat attacks first (ATK 1, 0
  // consequential damage on attack), then Spider-Man (ATK 2) — both exhaust attacking, and both ready again at the
  // end of the player phase, so Black Cat is still available to defend Rhino's round-1 attack.
  {
    type: "basicAttack",
    playerId: TUTORIAL_PLAYER_ID,
    attackerInstanceId: instanceId("i4"),
    targetInstanceId: instanceId("i1"),
  },
  {
    type: "basicAttack",
    playerId: TUTORIAL_PLAYER_ID,
    attackerInstanceId: instanceId("i3"),
    targetInstanceId: instanceId("i1"),
  },
  { type: "endTurn", playerId: TUTORIAL_PLAYER_ID },
  // End-of-player-phase discard down to hand size: nothing to discard with the stacked hand.
  { type: "resolveChoice", playerId: TUTORIAL_PLAYER_ID, choiceId: choiceId("c2"), selectedOptionIds: [] },
  // Rhino's round-1 attack offers Spider-Sense (an interrupt draw) before the defend prompt; the script declines it.
  { type: "resolveChoice", playerId: TUTORIAL_PLAYER_ID, choiceId: choiceId("c3"), selectedOptionIds: [] },
  // "The villain phase": defend Rhino's attack with Black Cat (i4).
  { type: "resolveChoice", playerId: TUTORIAL_PLAYER_ID, choiceId: choiceId("c4"), selectedOptionIds: ["i4"] },
  // Round 2, "Threat & thwarting": Spider-Man thwarts.
  {
    type: "basicThwart",
    playerId: TUTORIAL_PLAYER_ID,
    thwarterInstanceId: instanceId("i3"),
    schemeInstanceId: instanceId("i2"),
  },
  // "Events": Swinging Web Kick, paid with Genius and Surveillance Team, at Rhino.
  {
    type: "playCard",
    playerId: TUTORIAL_PLAYER_ID,
    cardInstanceId: instanceId("i11"),
    payment: [{ fromHand: instanceId("i39") }, { fromHand: instanceId("i29") }],
    attachToInstanceId: null,
  },
  { type: "resolveChoice", playerId: TUTORIAL_PLAYER_ID, choiceId: choiceId("c5"), selectedOptionIds: ["i1"] },
  // "Acting on his turn": end the turn, keep the hand, pass on Spider-Sense, take the hit, Backflip, 2 damage from the
  // Bomber.
  { type: "endTurn", playerId: TUTORIAL_PLAYER_ID },
  { type: "resolveChoice", playerId: TUTORIAL_PLAYER_ID, choiceId: choiceId("c6"), selectedOptionIds: [] },
  { type: "resolveChoice", playerId: TUTORIAL_PLAYER_ID, choiceId: choiceId("c7"), selectedOptionIds: [] },
  { type: "resolveChoice", playerId: TUTORIAL_PLAYER_ID, choiceId: choiceId("c8"), selectedOptionIds: ["decline"] },
  {
    type: "resolveChoice",
    playerId: TUTORIAL_PLAYER_ID,
    choiceId: choiceId("c9"),
    selectedOptionIds: ["i6:01003.backflip-interrupt"],
  },
  { type: "resolveChoice", playerId: TUTORIAL_PLAYER_ID, choiceId: choiceId("c10"), selectedOptionIds: ["0"] },
  // Round 3, "Minions & allies": Jessica Jones, Spider-Man defeats the Bomber, Interrogation Room, Jessica attacks
  // Rhino.
  {
    type: "playCard",
    playerId: TUTORIAL_PLAYER_ID,
    cardInstanceId: instanceId("i20"),
    payment: [{ fromHand: instanceId("i25") }, { fromHand: instanceId("i36") }],
    attachToInstanceId: null,
  },
  {
    type: "basicAttack",
    playerId: TUTORIAL_PLAYER_ID,
    attackerInstanceId: instanceId("i3"),
    targetInstanceId: instanceId("i68"),
  },
  {
    type: "resolveChoice",
    playerId: TUTORIAL_PLAYER_ID,
    choiceId: choiceId("c11"),
    selectedOptionIds: ["i27:01063.interrogation-room-response"],
  },
  { type: "resolveChoice", playerId: TUTORIAL_PLAYER_ID, choiceId: choiceId("c12"), selectedOptionIds: ["i2"] },
  {
    type: "basicAttack",
    playerId: TUTORIAL_PLAYER_ID,
    attackerInstanceId: instanceId("i20"),
    targetInstanceId: instanceId("i1"),
  },
  // "Back to Peter": flip, Aunt May heals, Web-Shooter paid with Scientist.
  { type: "changeForm", playerId: TUTORIAL_PLAYER_ID },
  {
    type: "useAbility",
    playerId: TUTORIAL_PLAYER_ID,
    cardInstanceId: instanceId("i12"),
    abilityId: abilityId("01006.aunt-may-action"),
    payment: [],
  },
  {
    type: "playCard",
    playerId: TUTORIAL_PLAYER_ID,
    cardInstanceId: instanceId("i16"),
    payment: [{ ability: { instanceId: instanceId("i3"), abilityId: abilityId("01001b.scientist") } }],
    attachToInstanceId: null,
  },
];
