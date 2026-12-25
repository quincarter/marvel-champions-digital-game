/**
 * The Galaxy's Most Wanted's battle lines (#1681, #1682). Each note restates a card or a campaign instruction (MC16
 * pp. 8, 10, 12, 14, 15 and 18), in words that hold in standard and expert, at every player count and under the Balanced
 * house rule (`@mc/cards`' `campaigns/gmw-balanced.ts`). The fields are the campaign log's own (`campaigns/gmw.ts`).
 */
import type { BattleBeat, BattleStory } from "./battle-story.js";

const HEADHUNTER_NOTE =
  "Win this issue and it is marked in the campaign log. Each mark puts one more Headhunter card into every later issue. His Victory 2 also counts toward your units, up to 3 from victory cards.";

/**
 * Badoon Headhunter defeated, in the issues that record it: the first time, or again once the log has a mark. Victory
 * units are capped at 3 (MC16 p. 8), and the ladder shuffles one more card per mark (MC16 pp. 10-18).
 */
function headhunter(node: string, citation: string): readonly BattleBeat[] {
  const on = { kind: "defeated", cardIds: ["16183"] } as const;
  return [
    {
      id: `${node}-headhunter`,
      on,
      when: { flag: "headhunterDefeated", is: false },
      voice: "narrator",
      text: "The Headhunter goes down with {you}'s name still on his contract. Somebody is going to hear about this.",
      note: HEADHUNTER_NOTE,
      citation,
    },
    {
      id: `${node}-headhunter-again`,
      on,
      when: { flag: "headhunterDefeated", is: true },
      voice: "you",
      text: "Another headhunter? {friend}, somebody out there is paying far too much for us.",
      solo: "Another headhunter? Somebody out there is paying far too much for me.",
      note: HEADHUNTER_NOTE,
      citation,
    },
  ];
}

export const GMW_BATTLE: BattleStory = {
  "brotherhood-of-badoon": [
    {
      id: "badoon-opening",
      on: { kind: "opening" },
      voice: "you",
      text: "That ship is lining up its guns. {friend}, one of us needs to fly the Milano!",
      solo: "That ship is lining up its guns. Good thing I've got one of my own.",
      note: "At 4 barrage counters the Badoon Ship deals 2 indirect damage to each player. The first player can exhaust the Milano to remove 3 threat from the main scheme.",
    },
    // No mark can be in the log yet, so only the first of the two can show.
    ...headhunter("badoon", "MC16 pp. 8, 10").slice(0, 1),
    {
      id: "badoon-blitz",
      on: { kind: "defeated", cardIds: ["16178a", "16178b"] },
      voice: "you",
      text: "Their blitz is broken. {friend}, breathe while you can.",
      solo: "Their blitz is broken. I'll breathe while I can.",
      note: "Badoon Blitz has Victory 1. It counts toward your units if you win, up to 3 from victory cards.",
      citation: "MC16 p. 8",
    },
    {
      id: "badoon-invasion",
      on: { kind: "mainSchemeStage", stage: 2 },
      voice: "villain",
      text: "Look down, {you}. My soldiers are standing on your Earth.",
      note: "No unit this issue for holding the main scheme at stage 1. If this stage fills, you lose.",
      citation: "MC16 p. 8",
    },
  ],
  "infiltrate-the-museum": [
    {
      id: "museum-opening",
      on: { kind: "opening" },
      voice: "you",
      text: "{friend}, check your pockets. He already has something of ours behind glass.",
      solo: "He already has something of mine behind glass. I want it back.",
      note: "Each player's top card starts in The Collection. At 5 cards per hero there, you lose. The Grand Collection's Hero Action costs exhausting your hero or 2 resources, and sends one card to its owner's discard pile.",
    },
    {
      id: "museum-bounty",
      on: { kind: "opening" },
      when: { flag: "headhunterDefeated", is: true },
      voice: "narrator",
      text: "Word of what {you} did to that headhunter got here first. The hunt is on.",
      note: "On the Hunt is in the encounter deck because Badoon Headhunter was defeated in issue #1.",
      citation: "MC16 p. 10",
    },
    {
      id: "museum-taken",
      on: { kind: "playerCardTaken", area: "The Collection" },
      voice: "villain",
      text: "Exquisite. Do not fret, {holder}. I take very good care of my things.",
      note: "Your cards still in The Collection when you win will be gone for issue #3.",
      citation: "MC16 pp. 10, 12",
    },
    ...headhunter("museum", "MC16 pp. 10, 12"),
    {
      id: "museum-gallery",
      on: { kind: "defeated", cardIds: ["16179a", "16179b"] },
      voice: "villain",
      text: "You broke my gallery, {you}. I shall restock it from your belongings.",
      note: "Clearing Gallery of Splendor puts another card from each player into The Collection. Its Victory 1 counts toward your units, up to 3 from victory cards.",
      citation: "MC16 p. 10",
    },
  ],
  "escape-the-museum": [
    ...headhunter("escape", "MC16 pp. 12, 14"),
    {
      id: "escape-opening-taken",
      on: { kind: "opening" },
      when: { flag: "collection", is: true },
      voice: "you",
      text: "He still has our gear back there. {friend}, we're flying light.",
      solo: "He still has my gear back there. I'm flying light.",
      note: "The cards recorded in The Collection in issue #2 are removed from this game.",
      citation: "MC16 p. 12",
    },
    {
      id: "escape-opening-clean",
      on: { kind: "opening" },
      when: { flag: "collection", is: false },
      voice: "you",
      text: "He didn't keep a single thing of ours. {friend}, let's leave the same way.",
      solo: "He didn't keep a single thing of mine. Let's leave the same way.",
      note: "No cards were recorded in The Collection in issue #2, so none are removed now.",
      citation: "MC16 p. 12",
    },
    {
      id: "escape-opening",
      on: { kind: "opening" },
      voice: "villain",
      text: "You cannot kill me in my own museum, {you}. You may certainly try to leave it.",
      note: "You win by removing the last threat from the main scheme through all three of its stages. Let a stage fill and you lose.",
      citation: "MC16 p. 12",
    },
    {
      id: "escape-knocked",
      on: { kind: "villainSide", side: "B" },
      voice: "narrator",
      text: "The Collector folds. For a moment, the hallway belongs to {you}.",
      note: "Knocking him down removed up to 3 threat per hero from the main scheme. He can't be defeated now, and he is back up when the round ends.",
    },
    {
      id: "escape-milano",
      on: { kind: "mainSchemeStage", stage: 2 },
      voice: "you",
      text: "There's our ride! {friend}, get to the Milano!",
      solo: "There's my ride! Get to the Milano!",
      note: "This is progress: clearing a stage moves you on. The Milano is in play. While he is standing, the Collector hits and schemes harder at each stage.",
    },
    {
      id: "escape-roof",
      on: { kind: "mainSchemeStage", stage: 3 },
      voice: "narrator",
      text: "Daylight ahead. Behind {you}, every ship the museum owns is waking up.",
      note: "Last stage: remove all its threat to win. The first player can exhaust the Milano to remove 3. Ship Command cards join the encounter deck.",
    },
    {
      id: "escape-artifact",
      on: { kind: "defeated", cardIds: ["16127", "16128", "16129", "16130"] },
      voice: "narrator",
      text: "{you} pockets it on the way past. Something this shiny will not stay quiet for long.",
      note: "Win and it is recorded. Every 2 artifacts you record earn each player 1 unit, but each one comes back in issue #4 to help Nebula.",
      citation: "MC16 pp. 12, 14",
    },
  ],
  nebula: [
    {
      id: "nebula-opening-artifacts",
      on: { kind: "opening" },
      when: { flag: "galacticArtifacts", is: true },
      voice: "you",
      text: "That's our loot from the museum. {friend}, why does Nebula have it?",
      solo: "That's my loot from the museum. Why does Nebula have it?",
      note: "Each artifact recorded in issue #3 is shuffled into the encounter deck, and gave her side an edge as this game was set up.",
      citation: "MC16 p. 14",
    },
    {
      id: "nebula-opening-clean",
      on: { kind: "opening" },
      when: { flag: "galacticArtifacts", is: false },
      voice: "you",
      text: "No museum junk for her to play with. {friend}, it's just us and a very fast ship.",
      solo: "No museum junk for her to play with. It's just me and a very fast ship.",
      note: "No Galactic Artifacts were recorded in issue #3, so none are shuffled in.",
      citation: "MC16 p. 14",
    },
    {
      id: "nebula-opening",
      on: { kind: "opening" },
      voice: "villain",
      text: "Keep up if you can, {you}.",
      note: "The more evasion counters on Nebula's Ship, the faster her scheme grows. The first player can exhaust the Milano and spend up to 2 resources to remove 1 counter for each.",
    },
    {
      id: "nebula-stone",
      on: { kind: "attached", cardId: "16149", to: "hero" },
      voice: "narrator",
      text: "The Power Stone jumps to {holder}. Every bounty hunter in the galaxy just felt it.",
      note: "If {holder} still holds it when you win, issue #5 deals them You Stand Accused! If Nebula deals them 3 or more damage in one attack, she takes the Stone back.",
      citation: "MC16 pp. 15, 18",
    },
    {
      id: "nebula-evasion",
      on: { kind: "counterRemoved", cardId: "16093", counter: "evasion" },
      voice: "you",
      text: "Got a bead on her! {friend}, keep that engine hot.",
      solo: "Got a bead on her! Keep that engine hot.",
      note: "Win with 1 or fewer evasion counters for 1 more unit each. But under 3, every counter fewer puts more threat on Pincer Maneuver in issue #5.",
      citation: "MC16 pp. 15, 18",
    },
    {
      id: "nebula-warp",
      on: { kind: "mainSchemeStage", stage: 2 },
      voice: "villain",
      text: "Warp drive, {you}. Try not to blink.",
      note: "No unit this issue for holding the main scheme at stage 1. If this stage fills, you lose.",
      citation: "MC16 pp. 14, 15",
    },
    ...headhunter("nebula", "MC16 pp. 15, 18"),
  ],
  "ronan-the-accuser": [
    {
      id: "ronan-opening-accused",
      on: { kind: "opening" },
      when: { flag: "powerStoneControl", is: true },
      voice: "villain",
      text: "{holder}. You took what was not yours. You stand accused.",
      note: "{holder} is dealt You Stand Accused! facedown for holding the Power Stone at the end of issue #4.",
      citation: "MC16 p. 18",
    },
    {
      id: "ronan-opening",
      on: { kind: "opening" },
      when: { flag: "powerStoneControl", is: false },
      voice: "villain",
      text: "You have something that belongs to me, {first}.",
      note: "The Power Stone starts with the first player, and Ronan gets an extra boost card against whoever holds it. Nobody starts with You Stand Accused!",
      citation: "MC16 p. 18",
    },
    {
      id: "ronan-pincer",
      on: { kind: "opening" },
      when: { flag: "evasionCounters", atLeast: 3, is: false },
      voice: "you",
      text: "Kree on both sides! {friend}, they saw us coming.",
      solo: "Kree on both sides! They saw me coming.",
      note: "Pincer Maneuver gets extra threat for each player: 3 minus the evasion counters left on Nebula's Ship at the end of issue #4.",
      citation: "MC16 p. 18",
    },
    {
      id: "ronan-pincer-screened",
      on: { kind: "opening" },
      when: { flag: "evasionCounters", atLeast: 3, is: true },
      voice: "you",
      text: "All of Nebula's weaving covered our tracks too. {friend}, that pincer is thinner than he hoped.",
      solo: "All of Nebula's weaving covered my tracks too. That pincer is thinner than he hoped.",
      note: "Pincer Maneuver gets no extra threat: 3 or more evasion counters were recorded in issue #4.",
      citation: "MC16 p. 18",
    },
    {
      id: "ronan-stone",
      on: { kind: "attached", cardId: "16149", to: "villain" },
      voice: "villain",
      text: "Mine, {you}. As it was always going to be.",
      note: "Ronan gets no extra boost card while he holds it, but at stage 2 no threat can be removed from the main scheme. A hero dealing him 3 or more damage in one attack takes it back, unless Superior Tactics is in play.",
    },
    {
      id: "ronan-take",
      on: { kind: "mainSchemeStage", stage: 2 },
      voice: "villain",
      text: "Enough. I will take what is mine from your wreckage, {you}.",
      note: "While Ronan holds the Power Stone, no threat can be removed from this scheme. If it fills you lose, and in an Expert campaign that ends the run.",
      citation: "MC16 p. 18",
    },
    {
      id: "ronan-supremacy",
      on: { kind: "defeated", cardIds: ["16182a", "16182b"] },
      voice: "you",
      text: "His fleet is falling back! {friend}, it's just him now.",
      solo: "His fleet is falling back! It's just him now.",
      note: "Kree Supremacy no longer deals an extra encounter card each villain phase.",
    },
  ],
};
