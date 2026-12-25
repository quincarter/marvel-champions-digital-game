/**
 * Mutant Genesis's battle lines (#1681). Each note restates a card or a campaign instruction (MC32 pp. 5, 7, 10, 12, 15,
 * 16 and 19), in words that hold in every difficulty and at every player count. The fields are the campaign log's own
 * (`@mc/cards`' `campaigns/mut_gen.ts`).
 *
 * At most two lines open a battle (`view/battle-story-model.ts`), so each list puts the mission's own rule first and
 * then what the past brought, the most telling first.
 */
import type { BattleBeat, BattleStory } from "./battle-story.js";

/** What defeating an issue's own side scheme does (MC32 p. 5 and each issue's Victory and Setup). */
const earned = (next: number): string =>
  `Win, and each player starts issue #${next} with a random role upgrade. The price: a Future Past card just joined the encounter deck.`;

/** The log keeps every Future Past card recorded, those since removed included, so this holds with none left too. */
const FUTURE_NOTE =
  "Each Future Past card that joined an earlier issue and hasn't left the campaign was shuffled into this encounter deck.";

const LIMIT_NOTE =
  "Magneto can't have more than 6 damage per hero until Boarding Party is cleared. Two more side schemes follow, each raising that limit. In an Expert campaign, losing here ends the campaign.";

/** Whether the last issue's side scheme earned each player a role upgrade. Nothing leaves after the last issue. */
function roleUpgrade(node: string, flag: string, scheme: string, issue: number, citation: string): BattleBeat[] {
  return [
    {
      id: `${node}-upgrade`,
      on: { kind: "opening" },
      when: { flag, is: true },
      voice: "you",
      text: "What we did last time paid off. {friend}, use it before you lose it.",
      solo: "What I did last time paid off. Time to use it.",
      note: `Each player has a role upgrade in play, because ${scheme} was defeated in issue #${issue}. ${
        issue === 4 ? "This is the last issue, so use it here." : "It leaves the campaign if you win, used or not."
      }`,
      citation,
    },
    {
      id: `${node}-no-upgrade`,
      on: { kind: "opening" },
      when: { flag, is: false },
      voice: "you",
      text: "No surprises up our sleeves this time. {friend}, we do this the hard way.",
      solo: "No surprises up my sleeve this time. I do this the hard way.",
      note: `Nobody starts with a role upgrade, because ${scheme} was not defeated in issue #${issue}.`,
      citation,
    },
  ];
}

/** Jubilee, back from the issue before (MC32 pp. 12, 16, 19). */
const jubileeBack = (node: string, citation: string): BattleBeat => ({
  id: `${node}-jubilee`,
  on: { kind: "opening" },
  when: { flag: "jubilee", is: true },
  unlessHero: "Jubilee",
  voice: "narrator",
  text: "Jubilee was told to stay home. Jubilee is standing right behind {first}.",
  note: "Jubilee starts in play under the first player's control, because she was in play when you won the last issue.",
  citation,
});

/** Jubilee defeated where the log still asks about her (MC32 pp. 10, 12, 16). */
const jubileeDown = (node: string, next: number, citation: string): BattleBeat => ({
  id: `${node}-jubilee-down`,
  on: { kind: "defeated", cardIds: ["32088b"] },
  voice: "you",
  text: "Jubilee's hurt! {friend}, get her out of here!",
  solo: "Jubilee's hurt! I need to get her out of here!",
  note: `Jubilee won't come back in this battle, so she won't start issue #${next} with you.`,
  citation,
});

export const MUT_GEN_BATTLE: BattleStory = {
  sabretooth: [
    {
      id: "sabretooth-opening",
      on: { kind: "opening" },
      voice: "you",
      text: "The senator is in there with Sabretooth. {friend}, we have to reach him first!",
      solo: "The senator is in there with Sabretooth. I have to reach him first!",
      note: "If Robert Kelly leaves play, you lose. He takes 2 damage each villain phase, or 3 once the main scheme holds 6 threat per hero. Clear Find the Senator to stop that.",
      citation: "MC32 p. 7",
    },
    {
      id: "sabretooth-role",
      on: { kind: "opening" },
      voice: "narrator",
      text: "{you} has trained for this. Everyone on this team has a job to do, and tonight it counts.",
      solo: "{you} has trained for this. There is one job to do tonight, and nobody else to do it.",
      note: "Each player's role upgrade leaves the campaign if you win this issue, used or not. So use it.",
      citation: "MC32 pp. 5, 7",
    },
    {
      id: "sabretooth-found",
      on: { kind: "mainSchemeStage", stage: 2 },
      voice: "villain",
      text: "You found him for me, {you}. Now try keeping him.",
      note: "The first player controls Robert Kelly now. An undefended attack against that player hurts him instead. If this stage fills, you lose.",
      citation: "MC32 p. 7",
    },
    {
      id: "sabretooth-police",
      on: { kind: "defeated", cardIds: ["32171a"] },
      voice: "narrator",
      text: "The officers look at {you}, then at the claw marks on the wall. They lower their guns. They pick a side.",
      note: `Metro P.D. is in play and on your side. ${earned(2)}`,
      citation: "MC32 pp. 7, 10",
    },
    {
      id: "sabretooth-medical",
      on: { kind: "defeated", cardIds: ["32071"] },
      voice: "you",
      text: "Stay with me, Senator. You can go back to hating us tomorrow.",
      note: "Clearing Medical Emergency heals 2 damage from Robert Kelly. Your own cards can't heal him.",
    },
    {
      id: "sabretooth-mystique",
      on: { kind: "defeated", cardIds: ["32080"] },
      voice: "narrator",
      text: "The officer beside {you} hits the floor, and her face turns blue.",
      note: "Mystique no longer stops players from attacking Sabretooth.",
    },
  ],
  "project-wideawake": [
    {
      id: "wideawake-opening",
      on: { kind: "opening" },
      voice: "villain",
      text: "TARGET LOCATED: {you}. THREAT LEVEL: MAXIMUM. SURRENDER.",
      note: "You lose once Operation Zero Tolerance has 3 more facedown cards than there are players. An ally defeated by an enemy's attack goes there, and so does a card from the first player's deck at every 5 threat per hero on the main scheme.",
    },
    ...roleUpgrade("wideawake", "frightenedPolice", "Frightened Police", 1, "MC32 p. 10"),
    {
      id: "wideawake-captive",
      on: { kind: "defeated", cardIds: ["32100"] },
      voice: "you",
      text: "Cell's open! Can you fight? {friend}, we've got company, the good kind.",
      solo: "Cell's open! Can you fight? Good, because I could use the company.",
      note: "A random Captive ally joined the player who cleared this scheme, unless their namesake was already in play. Win, and every Captive who entered play is recorded: from issue #3 on, you may shuffle each of them into a player's deck.",
      citation: "MC32 pp. 10, 12",
    },
    {
      id: "wideawake-jubilee",
      on: { kind: "defeated", cardIds: ["32088a"] },
      unlessHero: "Jubilee",
      voice: "narrator",
      text: "Fireworks go off in the food court. A kid in a yellow coat waves at {you}.",
      note: "Jubilee joins the first player, and a Sentinel minion was revealed too. If she is still in play when you win, she starts issue #3 with you.",
      citation: "MC32 pp. 10, 12",
    },
    {
      id: "wideawake-jubilee-here",
      on: { kind: "defeated", cardIds: ["32088a"] },
      onlyHero: "Jubilee",
      voice: "narrator",
      text: "Fireworks go off in the food court. Jubilee swears she has only been here once this week.",
      note: "The Jubilee ally doesn't join, because she is already one of your heroes. A Sentinel minion was revealed.",
      citation: "MC32 p. 10",
    },
    jubileeDown("wideawake", 3, "MC32 pp. 10, 12"),
    {
      id: "wideawake-magneto",
      on: { kind: "defeated", cardIds: ["32172a"] },
      unlessHero: "Magneto",
      voice: "narrator",
      text: "The Sentinel's arm tears itself off. Magneto lands next to {you} and does not say hello.",
      note: `Magneto joins the first player as an ally. ${earned(3)}`,
      citation: "MC32 pp. 10, 12",
    },
    {
      id: "wideawake-magneto-here",
      on: { kind: "defeated", cardIds: ["32172a"] },
      onlyHero: "Magneto",
      voice: "narrator",
      text: "The Sentinel raises an arm. Magneto closes one fist, and the arm is gone.",
      note: `The Magneto ally doesn't join, because he is already one of your heroes. ${earned(3)}`,
      citation: "MC32 pp. 10, 12",
    },
  ],
  "master-mold": [
    {
      id: "mold-opening",
      on: { kind: "opening" },
      voice: "you",
      text: "It's building them faster than we can break them. {friend}, don't let it get a quiet minute.",
      solo: "It's building them faster than I can break them. I can't give it a quiet minute.",
      note: "Sentinel minions have guard here. When Master Mold schemes against a player, a Sentinel minion enters play engaged with them. The first player controls the Magneto ally, unless he is one of your heroes.",
      citation: "MC32 p. 12",
    },
    jubileeBack("mold", "MC32 p. 12"),
    {
      id: "mold-captives",
      on: { kind: "opening" },
      when: { flag: "captives", is: true },
      voice: "narrator",
      text: "The people {you} pulled out of those cells asked for one thing: a way to pay the Sentinels back.",
      note: "Each Captive ally recorded in issue #2 could be shuffled into a player's deck as this issue began.",
      citation: "MC32 p. 12",
    },
    ...roleUpgrade("mold", "enemyOfMyEnemy", "Enemy of My Enemy", 2, "MC32 p. 12"),
    {
      id: "mold-prisoners",
      on: { kind: "defeated", cardIds: ["32173a"] },
      voice: "you",
      text: "Found them! {friend}, break the guards and the doors will follow.",
      solo: "Found them! I break the guards, and the doors will follow.",
      note: `After your hero defeats a Sentinel minion (an ally doesn't count), you can spend 1 resource to free an ally held here. Any still held when you win can't be used for the rest of the campaign. ${earned(4)}`,
      citation: "MC32 pp. 12, 16",
    },
    {
      id: "mold-agenda",
      on: { kind: "mainSchemeStage", stage: 2 },
      voice: "villain",
      text: "MUTANTS ARE HUMAN. THEREFORE ALL HUMANS MUST BE CONTROLLED. BEGINNING WITH {you}.",
      note: "Each player just got another Sentinel minion. If this stage fills, you lose.",
    },
    jubileeDown("mold", 4, "MC32 pp. 12, 16"),
  ],
  "mansion-attack": [
    {
      id: "mansion-opening",
      on: { kind: "opening" },
      voice: "you",
      text: "There are students in there! {friend}, take the east wing!",
      solo: "There are students in there! Everyone get behind me!",
      note: "Four raiders, one at a time, in random order. Defeat 2 to win on Standard, 3 on Expert, 1 on Skirmish or 4 on Heroic. If two parts of the school fall (their main schemes fill), you lose.",
      citation: "MC32 p. 15",
    },
    {
      id: "mansion-lost",
      on: { kind: "opening" },
      when: { flag: "heldAllies", is: true },
      voice: "narrator",
      text: "There are empty chairs at breakfast. {you} knows every name.",
      note: "The allies still held when you won issue #3 can't be used for the rest of the campaign.",
      citation: "MC32 p. 12",
    },
    jubileeBack("mansion", "MC32 p. 16"),
    ...roleUpgrade("mansion", "findThePrisoners", "Find the Prisoners", 3, "MC32 p. 16"),
    {
      id: "mansion-next",
      on: {
        kind: "defeated",
        cardIds: ["32121a", "32121b", "32122a", "32122b", "32123a", "32123b", "32124a", "32124b"],
      },
      voice: "you",
      text: "Down you go! {friend}, how many more did they bring?",
      solo: "Down you go! How many more did they bring?",
      note: "Each player is dealt an encounter card, and another raider takes over at full hit points.",
    },
    {
      id: "mansion-defenses",
      on: { kind: "defeated", cardIds: ["32174a"] },
      voice: "narrator",
      text: "Deep under the school, a room wakes up and asks {you} for a password.",
      note: `The player who cleared it has Reactivate Defenses: an Alter-Ego Action, once. Spend an energy, a mental and a physical resource to deal 5 damage to every enemy. ${earned(5)}`,
      citation: "MC32 pp. 16, 19",
    },
    {
      id: "mansion-atrium",
      on: { kind: "mainSchemeStage", stage: 2 },
      voice: "you",
      text: "They're in the atrium! {friend}, hold the stairs!",
      solo: "They're in the atrium! I'll hold the stairs!",
      note: "Every character here has steady, yours and theirs: it takes 2 stunned or 2 confused cards to stop one. If two parts of the school fall, you lose.",
      citation: "MC32 p. 15",
    },
    {
      id: "mansion-cafeteria",
      on: { kind: "mainSchemeStage", stage: 3 },
      voice: "you",
      text: "Food fight in the cafeteria! {friend}, not with your hands!",
      solo: "Food fight in the cafeteria! I should have brought a tray!",
      note: "Every character here has retaliate 1, yours and theirs: attacking one costs the attacker 1 damage. If two parts of the school fall, you lose.",
      citation: "MC32 p. 15",
    },
    {
      id: "mansion-court",
      on: { kind: "mainSchemeStage", stage: 4 },
      voice: "you",
      text: "They've taken the basketball court! {friend}, full-court press!",
      solo: "They've taken the basketball court! My ball!",
      note: "Every ally and minion that enters play here gets a tough status card. If two parts of the school fall, you lose.",
      citation: "MC32 p. 15",
    },
    {
      id: "mansion-courtyard",
      on: { kind: "mainSchemeStage", stage: 5 },
      voice: "you",
      text: "They're out in the courtyard! {friend}, no more holding back!",
      solo: "They're out in the courtyard! No more holding back!",
      note: "Every character here has +1 ATK, yours and theirs. If two parts of the school fall, you lose.",
      citation: "MC32 p. 15",
    },
    jubileeDown("mansion", 5, "MC32 pp. 16, 19"),
  ],
  magneto: [
    {
      id: "magneto-opening",
      on: { kind: "opening" },
      unlessHero: "Magneto",
      voice: "villain",
      text: "We fought side by side, {you}. I had hoped you would remember who the enemy is.",
      note: LIMIT_NOTE,
      citation: "MC32 pp. 18, 19",
    },
    {
      id: "magneto-opening-mirror",
      on: { kind: "opening" },
      onlyHero: "Magneto",
      voice: "villain",
      text: "So there are two of us under this sky. One still believes they will accept us. I do not.",
      note: LIMIT_NOTE,
      citation: "MC32 pp. 18, 19",
    },
    {
      id: "magneto-future",
      on: { kind: "opening" },
      when: { flag: "futurePast", atLeast: 3, is: true },
      voice: "narrator",
      text: "{you} has been fighting tomorrow for issues on end. Tonight there is only one way to win it back: up.",
      note: FUTURE_NOTE,
      citation: "MC32 p. 19",
    },
    jubileeBack("magneto", "MC32 p. 19"),
    ...roleUpgrade("magneto", "surpriseAttack", "Surprise Attack", 4, "MC32 p. 19"),
    {
      id: "magneto-boarded",
      on: { kind: "defeated", cardIds: ["32144a"] },
      voice: "you",
      text: "We're aboard! {friend}, find Master Mold and pull the plug!",
      solo: "I'm aboard! Now to find Master Mold and pull the plug!",
      note: "Magneto can now have up to 12 damage per hero. Clear Sabotage Master Mold to raise that again.",
    },
    {
      id: "magneto-sabotaged",
      on: { kind: "defeated", cardIds: ["32144b"] },
      voice: "villain",
      text: "You broke my army, {you}. You have also broken what was keeping us in the sky.",
      note: "Magneto can now have up to 18 damage per hero. Clear Orbital Decay to lift the limit.",
    },
    {
      id: "magneto-strain",
      on: { kind: "defeated", cardIds: ["32145a"] },
      voice: "narrator",
      text: "Magneto holds an asteroid together with his bare will. For the first time tonight, he looks tired.",
      note: "There is no limit on Magneto's damage any more, and he loses steady, so stopping him no longer takes 2 stunned or 2 confused cards.",
    },
    {
      id: "magneto-fortress",
      on: { kind: "defeated", cardIds: ["32175a"] },
      voice: "villain",
      text: "You tear down my walls, {you}? Then I have no more need to hold them up.",
      note: "With Magneto's Fortress gone its crisis icon no longer protects the main scheme. But Magneto gets +1 SCH and +1 ATK, and a Future Past card was shuffled into the encounter deck.",
    },
    {
      id: "magneto-factory",
      on: { kind: "mainSchemeStage", stage: 2 },
      voice: "villain",
      text: "They built machines to destroy us, {you}. Out of metal. Consider how foolish that was.",
      note: "The scheme starts with 1 magnet counter. At 3, a Magnetic card is revealed and the counters come off. Each attack Magneto makes against a player adds 1.",
    },
    {
      id: "magneto-rule",
      on: { kind: "mainSchemeStage", stage: 3 },
      voice: "villain",
      text: "Look at the Earth, {you}. By morning it will have one ruler, and no more hatred.",
      note: "Last stage: if it fills, you lose, and in an Expert campaign that ends the campaign. It starts with 2 magnet counters.",
      citation: "MC32 p. 19",
    },
  ],
};
