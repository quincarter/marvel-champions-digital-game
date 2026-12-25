/**
 * MojoMania's battle lines (#1681). Each note restates a card or a campaign instruction (the insert's pp. 5-17), in words
 * that hold in standard and expert and at every player count. The fields are the campaign log's own (`campaigns/mojo.ts`).
 */
import type { BattleBeat, BattleStory } from "./battle-story.js";

/** Whether Longshot was still in play at the end of the last show (insert pp. 13 and 17). */
const longshot = (
  node: string,
  citation: string,
  kept: Pick<BattleBeat, "text" | "note">,
  gone: Pick<BattleBeat, "text" | "note">,
): readonly BattleBeat[] => [
  {
    id: `${node}-opening-longshot`,
    on: { kind: "opening" },
    when: { flag: "longshotInPlay", is: true },
    voice: "narrator",
    ...kept,
    citation,
  },
  {
    id: `${node}-opening-no-longshot`,
    on: { kind: "opening" },
    when: { flag: "longshotInPlay", is: false },
    voice: "narrator",
    ...gone,
    citation,
  },
];

export const MOJO_BATTLE: BattleStory = {
  magog: [
    {
      id: "magog-opening",
      on: { kind: "opening" },
      voice: "you",
      text: "An arena, a crowd and a very loud man called MaGog. {friend}, smile for the cameras.",
      solo: "An arena, a crowd and a very loud man called MaGog. Fine. I'll smile for the cameras.",
      note: "Win over the crowd: you win when The Challengers has 10 ratings counters per player. If The Champion gets there first, you lose.",
      citation: "Insert p. 7",
    },
    {
      id: "magog-opening-longshot",
      on: { kind: "opening" },
      voice: "narrator",
      text: "Somewhere behind the curtain, a man with very good luck is waiting for his cue.",
      note: "Longshot is shuffled into the encounter deck. If he is in play when you win, one player may reveal him at the start of the next show.",
      citation: "Insert pp. 9, 13",
    },
    {
      id: "magog-challengers",
      on: { kind: "turnedOver", cardId: "39004a" },
      voice: "villain",
      text: "They cheer for {you}? No! They cheer for MAGOG!",
      note: "Surprise Contender joins in, engaged with the first player, or gets a tough status card if already in play. Defeating it puts 2 ratings counters per player on The Challengers.",
    },
    {
      id: "magog-champion",
      on: { kind: "turnedOver", cardId: "39003a" },
      voice: "narrator",
      text: "The crowd is on its feet for MaGog. Up in the control room, somebody is counting money.",
      note: "Each player draws 1 card. At 10 ratings counters per player here, you lose. The card you record if you win can now cost 2 at most, not 3.",
      citation: "Insert p. 9",
    },
    {
      id: "magog-contender",
      on: { kind: "defeated", cardIds: ["39007"] },
      voice: "you",
      text: "Surprise. Next contender, please.",
      note: "That puts 2 ratings counters per player on The Challengers.",
    },
    {
      id: "magog-crowd",
      on: { kind: "defeated", cardIds: ["39008"] },
      voice: "you",
      text: "Hear that? Those are real fans. I think.",
      note: "That puts 1 ratings counter per player on The Challengers.",
    },
  ],
  spiral: [
    {
      id: "spiral-opening",
      on: { kind: "opening" },
      voice: "you",
      text: "She keeps changing the channel. {friend}, whatever show we land in, keep running.",
      solo: "She keeps changing the channel. Fine. I'll chase her through every show there is.",
      note: "While Spiral is on her Escaped side, she can't take damage and no threat can be removed from the main scheme. Each time you clear The Search for Spiral, the top card of the show deck is revealed. Cornered! is in there, and it flips her.",
      citation: "Insert p. 11",
    },
    ...longshot(
      "spiral",
      "Insert p. 13",
      {
        text: "Longshot is still wearing last week's jacket. Different show, same grin.",
        note: "He was in play when you won issue #1, so one player could reveal him at the start. If nobody did, he is in the encounter deck.",
      },
      {
        text: "The credits rolled without Longshot last time. He has never let that stop him.",
        note: "He wasn't in play when you won issue #1, so he is shuffled into the encounter deck.",
      },
    ),
    {
      id: "spiral-cornered",
      on: { kind: "villainSide", side: "B" },
      voice: "you",
      text: "Nowhere left to dance, Spiral. {friend}, now!",
      solo: "Nowhere left to dance, Spiral. My turn.",
      note: "Now she can take damage, and threat can be removed from the main scheme. Each time she activates she gains a teleport counter. With enough of them, she escapes again.",
    },
    {
      id: "spiral-escaped",
      on: { kind: "villainSide", side: "A" },
      voice: "villain",
      text: "Good episode, {you}. Let's see if you make it to the next one.",
      note: "Spiral can't take damage again until Cornered! is revealed.",
    },
    {
      id: "spiral-swords",
      on: { kind: "attached", cardId: "39018", to: "villain" },
      voice: "villain",
      text: "Six arms, {you}. I'd hate to leave any of them empty.",
      note: "Spiral gets +1 ATK for each sword counter here. In hero form, while she is Cornered, you can spend 2 physical resources to remove one.",
    },
  ],
  mojo: [
    {
      id: "mojo-opening",
      on: { kind: "opening" },
      voice: "villain",
      text: "Welcome to the season finale, darlings! {you}, do lose with your good side to the camera.",
      note: "The main scheme starts with 10 threat per player, plus the cost of any recorded cards put into play. At 25 per player, you lose.",
      citation: "Insert pp. 16, 17",
    },
    {
      id: "mojo-cameras",
      on: {
        kind: "abilityResolved",
        abilityId: ["39022.mojo-forced-response", "39023.mojo-forced-response", "39024.mojo-forced-response"],
      },
      voice: "narrator",
      text: "Every camera in the studio swings toward the heroes. In here, fame has a weight.",
      note: "After each of your turns in hero form, Mojo can put threat on your hero. When a character flips or leaves play, all its threat moves to the main scheme.",
      citation: "Insert p. 16",
    },
    ...longshot(
      "mojo",
      "Insert p. 17",
      {
        text: "Longshot has fought his way out of this studio before. Tonight he came back on purpose.",
        note: "He was in play when you won issue #2, so one player could reveal him at the start. If nobody did, he is in the encounter deck.",
      },
      {
        text: "Longshot isn't on tonight's call sheet. That has never kept him out of a finale.",
        note: "He wasn't in play when you won issue #2, so he is shuffled into the encounter deck.",
      },
    ),
    {
      id: "mojo-wheel",
      on: { kind: "turnedOver", cardId: "39026a" },
      voice: "narrator",
      text: "The Wheel of Genres clicks to a stop. The set changes before anyone can read the script.",
      note: "A stopped wheel brings in a new genre set when encounter cards are dealt, and deals the first player 2 extra facedown cards. If the encounter deck runs out with no sets left aside, you lose.",
    },
    {
      id: "mojo-domo",
      on: { kind: "attached", cardId: "39027", to: "villain" },
      voice: "narrator",
      text: "Major Domo glides in with a clipboard and a long list of notes on {you}'s performance.",
      note: "After Mojo attacks, discard as many cards from the encounter deck as the damage that attack dealt. Emptying the deck turns the Wheel of Genres, or loses you the game if no sets are left aside.",
    },
    {
      id: "mojo-undercover",
      on: { kind: "defeated", cardIds: ["39031"] },
      voice: "you",
      text: "Take off the fake mustache, Mojo. Nobody was fooled.",
      note: "Undercover Mojo no longer takes the damage meant for Mojo.",
    },
  ],
};
