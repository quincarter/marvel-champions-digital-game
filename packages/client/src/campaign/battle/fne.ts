/**
 * Fear No Evil's battle lines (#1681). Each note restates a card or a campaign instruction (MC60 pp. 5, 8, 9 and
 * 13-24), in words that hold in standard and expert and at every player count. The fields are the campaign log's own
 * (`campaigns/fne.ts`). The scenarios are played in any order, each against any of the five underlings, so no line
 * numbers an issue or names a villain unless it is gated on one (`BattleBeat.villain`).
 */
import type { BattleBeat, BattleStory } from "./battle-story.js";

/** The five underlings: how each one enters, and one moment of their own, the same in whichever scenario they turn up. */
const underlings = (node: string): readonly BattleBeat[] => [
  {
    id: `${node}-hammerhead`,
    on: { kind: "opening" },
    villain: "hammerhead",
    voice: "villain",
    text: "I lead with my head, {you}. It hasn't lost an argument yet.",
    note: "When Hammerhead attacks and damages a character, he stuns them. If they were already stunned, he deals more damage.",
    citation: "MC60 p. 5",
  },
  {
    id: `${node}-hammerhead-gun`,
    on: { kind: "attached", cardId: "60089", to: "villain" },
    villain: "hammerhead",
    voice: "villain",
    text: "You've met the head, {you}. Now meet the gun.",
    note: "After Hammerhead attacks, if his target wasn't defeated, he discards the gun and attacks it again.",
  },
  {
    id: `${node}-bullseye`,
    on: { kind: "opening" },
    villain: "bullseye",
    voice: "villain",
    text: "Pick anything you can see, {you}. Then guess where it lands.",
    note: "Each of Bullseye's boost cards gets an extra boost icon. From stage II, his Adamantium-Laced Spine stops all but 3 damage of every hit.",
    citation: "MC60 p. 5",
  },
  {
    id: `${node}-bullseye-spine`,
    on: { kind: "turnedOver", cardId: "60068a" },
    villain: "bullseye",
    voice: "you",
    text: "That spine isn't built for this. Hit him now, as hard as you like.",
    note: "While the spine is damaged, it stops nothing. It repairs a little each time he schemes.",
  },
  {
    id: `${node}-electro`,
    on: { kind: "opening" },
    villain: "electro",
    voice: "villain",
    text: "Feel that in the air, {you}? That's me, warming up.",
    note: "When Electro attacks, she spends a charge counter for an extra boost card and overkill. In hero form, spend 1 energy resource, or any 2, to remove a counter.",
    citation: "MC60 p. 5",
  },
  {
    id: `${node}-electro-charge`,
    on: { kind: "defeated", cardIds: ["60082"] },
    villain: "electro",
    voice: "villain",
    text: "Did you just unplug that, {you}? All of it had to go somewhere.",
    note: "Clearing Charging Up puts 3 charge counters on Electric Charge.",
  },
  {
    id: `${node}-purple-man`,
    on: { kind: "opening" },
    villain: "purple_man",
    voice: "villain",
    text: "Put your hands down, {you}. You want to hear me out. Everyone does.",
    note: "His Influenced minions have guard, and defeating one costs you. Stun or confuse a vulnerable one and it is discarded without the cost.",
    citation: "MC60 p. 5",
  },
  {
    id: `${node}-purple-man-crowd`,
    on: { kind: "defeated", cardIds: ["60101", "60102", "60103", "60104"] },
    villain: "purple_man",
    voice: "narrator",
    text: "The purple fades from their eyes. It was somebody's neighbor all along.",
  },
  {
    id: `${node}-mary`,
    on: { kind: "opening" },
    villain: "typhoid_mary",
    voice: "villain",
    text: "Which one of us did you come to see, {you}?",
    note: "She flips at the end of every villain phase. You win with 3 tokens on Disturbed Psyche: 1 each time her hit points run out, and 1 each time Establish Trust is cleared.",
    citation: "MC60 p. 5",
  },
  {
    id: `${node}-mary-trust`,
    // Permanent: clearing Establish Trust turns it into Mary Walker rather than defeating it.
    on: { kind: "becameCard", cardIds: ["60113b"] },
    villain: "typhoid_mary",
    voice: "you",
    text: "Mary? It's all right. Nobody has to fight for a minute.",
    note: "She can't activate until she takes damage or the round ends, and then each player is dealt a facedown encounter card. Win with at least 2 of these threat tokens on Disturbed Psyche, and she can join you as an ally in later games.",
    citation: "MC60 pp. 5, 9",
  },
];

/** The marks beside a scenario in the log: the group was elsewhere while it moved on (MC60 pp. 8 and 9). */
const late = (node: string, text: string, note: string, citation: string): BattleBeat => ({
  id: `${node}-late`,
  on: { kind: "opening" },
  when: { flag: "checks", is: true },
  voice: "narrator",
  text,
  note,
  citation,
});

/** Typhoid Mary as the group's ally: trust established and never broken since (MC60 p. 9 step 13). */
const maryHelps = (
  node: string,
  after = " If she is in the victory display when you win, she won't be back.",
): BattleBeat => ({
  id: `${node}-mary-ally`,
  on: { kind: "opening" },
  when: [
    { flag: "trustEstablished", is: true },
    { flag: "maryDefeated", is: false },
  ],
  voice: "narrator",
  text: "Mary said she might come. She is already here, checking every exit.",
  note: `You earned her trust, so Typhoid Mary starts in play as an ally.${after}`,
  citation: "MC60 p. 9",
});

/** The Art pieces changing hands: each does something to whoever holds it. */
const art = (id: string, cardId: string, text: string, note: string): BattleBeat => ({
  id: `art-${id}`,
  on: { kind: "attached", cardId, to: "hero" },
  voice: "you",
  text,
  note,
});

const stamina = (id: string, cardId: string, text: string): BattleBeat => ({
  id: `presses-${id}`,
  on: { kind: "counterRemoved", cardId, counter: "stamina" },
  voice: "narrator",
  text,
});

export const FNE_BATTLE: BattleStory = {
  "art-museum-heist": [
    {
      id: "art-opening",
      on: { kind: "opening" },
      voice: "you",
      text: "They're emptying the whole gallery. {friend}, grab something before they do!",
      solo: "They're emptying the whole gallery. I'd better grab something before they do.",
      note: "Each Art piece on the villain speeds up the main scheme. In hero form, spend the resource it asks for or exhaust your hero to take one. An undefended attack against you gives one back.",
      citation: "MC60 p. 17",
    },
    late(
      "art",
      "The first crates left the museum before anyone called {you}.",
      "This scenario is marked in the campaign log, so the main scheme starts with more threat.",
      "MC60 p. 17",
    ),
    maryHelps("art"),
    ...underlings("art"),
    art(
      "object",
      "60122",
      "I've got it. I just can't work out which way up it goes.",
      "Impossible Object confuses whoever it is attached to.",
    ),
    art(
      "pottery",
      "60123",
      "Got the pottery. Nobody sneeze.",
      "While you hold Inspiring Pottery, you can't be stunned or confused.",
    ),
    art(
      "shield",
      "60124",
      "It's only a replica. It's a very good replica.",
      "Replica Shield gives a tough status card to whoever it is attached to.",
    ),
    art(
      "landscape",
      "60125",
      "Oh, that's lovely. Give me a second.",
      "Stunning Landscape stuns whoever it is attached to.",
    ),
  ],
  "the-getaway": [
    {
      id: "getaway-opening",
      on: { kind: "opening" },
      voice: "you",
      text: "They're pulling away. {friend}, hold on to something!",
      solo: "They're pulling away. I hope this thing goes faster.",
      note: "While the villain is Out Front, damage to them removes threat from the main scheme instead. Remove all of it to pull up alongside.",
      citation: "MC60 p. 19",
    },
    late(
      "getaway",
      "They had a head start on {you}, and they left a tanker across the road to keep it.",
      "This scenario is marked in the campaign log, so Jackknifed Tanker Truck is revealed at the start. While it is in play, the villain can't be dealt damage, so hitting them doesn't slow the chase either.",
      "MC60 p. 19",
    ),
    maryHelps("getaway"),
    ...underlings("getaway"),
    {
      id: "getaway-alongside",
      on: { kind: "turnedOver", cardId: "60129a" },
      voice: "you",
      text: "Window to window. Pull over!",
      note: "Now you can damage the villain. If there is threat on the main scheme when the round ends, they pull out front again.",
      citation: "MC60 p. 19",
    },
    {
      id: "getaway-tanker",
      on: { kind: "defeated", cardIds: ["60131"] },
      voice: "narrator",
      text: "The tanker rolls aside. In the getaway car, somebody checks the mirror and floors it.",
      note: "Jackknifed Tanker Truck no longer protects the villain from damage.",
    },
    {
      id: "getaway-escort",
      on: { kind: "defeated", cardIds: ["60130"] },
      voice: "you",
      text: "One less car in the convoy. I hope they paid for the insurance.",
    },
  ],
  "protection-racket": [
    {
      id: "racket-opening",
      on: { kind: "opening" },
      voice: "you",
      text: "Every shop on this block pays to be left alone. Not today. {friend}, take the one next door.",
      solo: "Every shop on this block pays to be left alone. Not today.",
      note: "Each player guards a shop, a main scheme of their own. If any one reaches 10 threat, or any player is eliminated, everybody loses.",
      citation: "MC60 p. 13",
    },
    late(
      "racket",
      "The first envelopes were handed over before {you} turned the corner.",
      "This scenario is marked in the campaign log, so every main scheme starts with extra threat.",
      "MC60 p. 13",
    ),
    maryHelps("racket"),
    ...underlings("racket"),
    {
      id: "racket-man-bull",
      on: { kind: "defeated", cardIds: ["60140"] },
      voice: "narrator",
      text: "Man-Bull goes out through the front window. It was the last one on the street.",
    },
    {
      id: "racket-owner",
      on: { kind: "defeated", cardIds: ["60139"] },
      voice: "villain",
      text: "See what happens, {you}? They should have paid on time.",
      note: "When Shop Proprietor leaves play, 4 threat goes on the main scheme of the player who controlled them.",
    },
  ],
  "the-raft-breakout": [
    {
      id: "raft-opening",
      on: { kind: "opening" },
      voice: "you",
      text: "That's every door on the Raft. {friend}, how many people do they keep in here?",
      solo: "That's every door on the Raft. How many people do they keep in here?",
      note: "Each player starts with a Prisoner minion. Each minion defeated removes 1 threat from the main scheme, or 2 if it is Elite.",
    },
    late(
      "raft",
      "The alarm had been ringing for an hour before {you} landed. The prisoners used the time.",
      "This scenario is marked in the campaign log, so the Prisoners in play start with a tough status card.",
      "MC60 p. 15",
    ),
    maryHelps("raft"),
    ...underlings("raft"),
    {
      id: "raft-prisoner",
      on: { kind: "defeated", cardIds: ["60144", "60145", "60146", "60147", "60148", "60149"] },
      voice: "you",
      text: "Back in your cell. Yes, that one. I'm not fetching you another.",
      note: "Every Prisoner is Elite, so that also removes 2 threat from the main scheme.",
    },
  ],
  "stop-the-presses": [
    {
      id: "presses-opening",
      on: { kind: "opening" },
      voice: "you",
      text: "The Bugle has the whole story. {friend}, nobody touches these people until it prints.",
      solo: "The Bugle has the whole story. Nobody touches these people until it prints.",
      note: "Each player starts with a Daily Bugle support. If any of them leaves play, you lose. After an undefended attack against you, add threat to the main scheme or remove 1 stamina counter from one of yours.",
      citation: "MC60 p. 21",
    },
    late(
      "presses",
      "The newsroom had been fighting this alone for days before {you} walked in.",
      "This scenario is marked in the campaign log, so the Daily Bugle supports start with fewer stamina counters.",
      "MC60 p. 21",
    ),
    maryHelps("presses"),
    ...underlings("presses"),
    stamina("urich", "60153", "Ben Urich underlines a name twice and asks for more coffee."),
    stamina("brant", "60154", "Betty Brant hangs up on the third threat today and dials the next number."),
    stamina("jameson", "60155", "J. Jonah Jameson shouts at the villain, at the printer and at {you}, in that order."),
    stamina("robertson", "60156", "Robbie Robertson hasn't slept, but the front page is starting to look right."),
    {
      id: "presses-interview",
      on: { kind: "defeated", cardIds: ["60157"] },
      voice: "you",
      text: "Interview's over. No further questions.",
      note: "Daily Bugle supports can ready again.",
    },
  ],
  kingpin: [
    {
      id: "kingpin-opening",
      on: { kind: "opening" },
      voice: "villain",
      text: "You have cost me time and money, {you}. Sit. Let us discuss what you owe.",
      note: "Kingpin can't be dealt damage yet. Defeat minions to put counters on Public Support. When a villain phase begins with 2 per player plus 2 there, he has to face you himself.",
      citation: "MC60 p. 23",
    },
    {
      id: "kingpin-opening-nemesis",
      on: { kind: "opening" },
      voice: "narrator",
      text: "He has done his homework. Somebody steps out of the elevator who has been waiting for {you}.",
      note: "Each player starts by revealing their own nemesis minion, or an Underling if that character is already in play.",
      citation: "MC60 p. 23",
    },
    {
      id: "kingpin-opening-press",
      on: { kind: "opening" },
      when: { flag: "completed.stop-the-presses", is: true },
      voice: "narrator",
      text: "This morning's Daily Bugle is open on his desk. He has read it twice.",
      note: "You won Stop the Presses!, so each player starts with a Daily Bugle support in play.",
      citation: "MC60 p. 9",
    },
    {
      id: "kingpin-opening-no-press",
      on: { kind: "opening" },
      when: { flag: "completed.stop-the-presses", is: false },
      voice: "narrator",
      text: "The Bugle never ran the story. Outside this tower, nobody knows {you} came.",
      note: "Stop the Presses! failed, so each player is dealt 1 facedown encounter card at the start (2 in expert mode).",
      citation: "MC60 p. 9",
    },
    // The last game of the campaign: there is no later one for her to miss.
    maryHelps("kingpin", ""),
    {
      id: "kingpin-endgame",
      on: { kind: "villainSide", side: "B" },
      voice: "villain",
      text: "Enough. I built this city with my hands, {you}. I can settle this with them too.",
      note: "Now he can be damaged: defeat him to win. Every minion has guard, and if this stage of the main scheme fills, you lose.",
      citation: "MC60 p. 23",
    },
    {
      id: "kingpin-wesley",
      on: { kind: "attached", cardId: "60165", to: "villain" },
      voice: "narrator",
      text: "James Wesley straightens his glasses and hands his employer a file with {you}'s name on it.",
      note: "In hero form, discard a Thwart event from your hand to be rid of him. Kingpin then schemes.",
    },
    {
      id: "kingpin-vanessa",
      on: { kind: "attached", cardId: "60168", to: "villain" },
      voice: "villain",
      text: "You may insult me all you like, {you}. You will not raise your voice to her.",
      note: "In hero form, discard an Attack event from your hand to make her leave. Kingpin then attacks you, or schemes if he isn't facing you himself yet.",
    },
    {
      // Not Black Cat (60169): with enough threat on her she is an ally, and her defeat is no win.
      id: "kingpin-underling",
      on: { kind: "defeated", cardIds: ["60170", "60171", "60172"] },
      voice: "you",
      text: "One less name on the payroll.",
      note: "Every minion defeated puts 1 support counter on Public Support.",
    },
  ],
};
