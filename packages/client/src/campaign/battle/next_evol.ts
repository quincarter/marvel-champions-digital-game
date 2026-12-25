/**
 * NeXt Evolution's battle lines (#1681). Each note restates a card or a campaign instruction (MC40 pp. 7, 9, 11, 14, 16
 * and 18), in words that hold in standard and expert and at every player count. The fields are the campaign log's own
 * (`@mc/cards`' `campaigns/next_evol.ts`).
 *
 * At most two lines open a battle (`view/battle-story-model.ts`), so each list puts the mission's own rule first and
 * then what the past brought, the most telling first.
 */
import type { BattleBeat, BattleStory } from "./battle-story.js";

/** The six campaign player side schemes, one picked for each issue (MC40 p. 7). */
const CAMPAIGN_SCHEMES = ["40190a", "40191a", "40192a", "40193a", "40194a", "40195a"];

/** The issue's own side scheme cleared: its environment, and what it costs in the issue after. */
const schemeCleared = (node: string, words: { text: string; solo: string }, after: string, citation: string) =>
  ({
    id: `${node}-scheme`,
    on: { kind: "defeated", cardIds: CAMPAIGN_SCHEMES },
    voice: "you",
    ...words,
    note: `Its environment is in play now. ${after}`,
    citation,
  }) as const satisfies BattleBeat;

/** What the environments already earned give the enemy as this battle starts. */
const environments = (node: string, note: string, citation: string): BattleBeat => ({
  id: `${node}-environments`,
  on: { kind: "opening" },
  when: { flag: "environmentsEarned", is: true },
  voice: "you",
  text: "We came prepared. {friend}, so did they.",
  solo: "I came prepared. So did they.",
  note,
  citation,
});

/** Hope as the issue before left her (MC40 pp. 16, 18). */
const hopeHurt = (node: string, flag: string, issue: number, scheme: string, citation: string): BattleBeat[] => [
  {
    id: `${node}-hope-hurt`,
    on: { kind: "opening" },
    when: { flag, is: true },
    voice: "narrator",
    text: "Hope hasn't forgotten the last fight. She tells {you} it was nothing. It wasn't.",
    note: `The damage Hope had at the end of issue #${issue} came back: on her, or as that much threat on ${scheme}, as you chose.`,
    citation,
  },
  {
    id: `${node}-hope-well`,
    on: { kind: "opening" },
    when: { flag, is: false },
    voice: "narrator",
    text: "Not a scratch on Hope. She has {you} to thank, and she won't admit it.",
    note: `Hope had no damage at the end of issue #${issue}, so she starts unhurt and ${scheme} gets no extra threat for it.`,
    citation,
  },
];

export const NEXT_EVOL_BATTLE: BattleStory = {
  "morlock-siege": [
    {
      id: "siege-opening",
      on: { kind: "opening" },
      voice: "you",
      text: "They're pounding on the tunnel doors. {friend}, nobody gets past us.",
      solo: "They're pounding on the tunnel doors. Nobody gets past me.",
      note: "Marauders come one at a time, in random order. Put 3 of them under Routed to win.",
      citation: "MC40 p. 9",
    },
    {
      id: "siege-opening-scheme",
      on: { kind: "opening" },
      voice: "narrator",
      text: "A plan, a way out and somebody to trust. {you} has two of the three so far.",
      note: "Defeat the side scheme you picked and win, and you keep its environment for every later issue. Win without defeating it, and it leaves the campaign.",
      citation: "MC40 p. 7",
    },
    schemeCleared(
      "siege",
      {
        text: "That's one thing gone right. {friend}, hold on to it.",
        solo: "That's one thing gone right. I'm holding on to it.",
      },
      "Win, and it is yours in every later issue. The Marauders adapt too: each enemy in play starts issue #2 with a tough status card.",
      "MC40 pp. 7, 9, 11",
    ),
    {
      id: "siege-inside",
      on: { kind: "mainSchemeStage", stage: 2 },
      voice: "villain",
      text: "Knock, knock, {you}. We let ourselves in.",
      note: "Each player gets a Morlock ally, or 2 if you play alone. An enemy that attacks you attacks a Morlock you control instead. If no Morlocks are in play, or this stage fills, you lose.",
    },
    {
      id: "siege-routed",
      on: {
        kind: "defeated",
        cardIds: ["40070", "40071", "40072", "40073", "40074", "40075", "40076"].flatMap((id) => [`${id}a`, `${id}b`]),
      },
      voice: "you",
      text: "Look at that one run! {friend}, eyes front, here comes the next!",
      solo: "Look at that one run! And here comes the next!",
      note: "The next Marauder activates against each player at once, with no damage, status cards or attachments carried over. Win, and the ones you routed can't be the villain of issue #2.",
      citation: "MC40 pp. 9, 11",
    },
    {
      id: "siege-morlock-lost",
      on: { kind: "defeated", cardIds: ["40079"] },
      voice: "narrator",
      text: "The tunnels go quiet for a second. {you} will remember that second.",
      note: "Each Morlock still in play when you win lets a player search their deck for a card at the start of issue #2.",
      citation: "MC40 pp. 9, 11",
    },
  ],
  "on-the-run": [
    {
      id: "run-opening",
      on: { kind: "opening" },
      voice: "villain",
      text: "One more step, {you}, and the girl gets hurt.",
      note: "You must defeat this Marauder twice. While a Marauder minion is engaged with you, the villain schemes instead of attacking you. If the main scheme fills, you lose.",
      citation: "MC40 p. 11",
    },
    {
      id: "run-morlocks",
      on: { kind: "opening" },
      when: { flag: "morlocksSaved", is: true },
      voice: "narrator",
      text: "A Morlock steps out of the dark, presses something into {you}'s hand and is gone.",
      note: "For each Morlock you saved in issue #1, a player searched their deck for a card and added it to their hand.",
      citation: "MC40 p. 11",
    },
    environments(
      "run",
      "The environment you earned in issue #1 is in play. Because of it, each enemy in play was given a tough status card.",
      "MC40 p. 11",
    ),
    {
      id: "run-alone",
      on: { kind: "opening" },
      when: { flag: "morlocksSaved", is: false },
      voice: "you",
      text: "No one's coming up from the tunnels. {friend}, it's on us.",
      solo: "No one's coming up from the tunnels. It's on me.",
      note: "No Morlocks were saved in issue #1, so nobody searched their deck for a card.",
      citation: "MC40 p. 11",
    },
    schemeCleared(
      "run",
      {
        text: "Remember this one, {friend}. I have a feeling we'll need it.",
        solo: "I'll remember this one. I have a feeling I'll need it.",
      },
      "Win, and it is yours in every later issue. In issue #3, Juggernaut starts with 1 more momentum counter for each environment you have.",
      "MC40 pp. 7, 11, 14",
    ),
    {
      id: "run-desperate",
      on: { kind: "mainSchemeStage", stage: 2 },
      voice: "villain",
      text: "You think I came this far to hand her back, {you}?",
      note: "Not beaten yet: the villain is back at full with 6 more hit points per hero, +1 SCH and +1 ATK, and Marauder minions now have guard. Defeat this villain again to win. If this stage fills, you lose.",
      citation: "MC40 p. 11",
    },
  ],
  juggernaut: [
    {
      id: "jugg-opening",
      on: { kind: "opening" },
      voice: "villain",
      text: "Nothing stops the Juggernaut, {you}! Send the girl out and I'll only break the building!",
      note: "He gets +1 ATK for each momentum counter on him. A hero can spend 3 resources of the same type on his Helmet to remove them all. If Hope leaves play, you lose.",
      citation: "MC40 p. 14",
    },
    environments(
      "jugg",
      "Your environments are in play, and Juggernaut started with 1 more momentum counter for each.",
      "MC40 p. 14",
    ),
    {
      id: "jugg-no-environments",
      on: { kind: "opening" },
      when: { flag: "environmentsEarned", is: false },
      voice: "you",
      text: "No plan, no backup. {friend}, at least he's easy to find.",
      solo: "No plan, no backup. At least he's easy to find.",
      note: "You have earned no environments yet, so Juggernaut starts with no extra momentum counters.",
      citation: "MC40 p. 14",
    },
    {
      id: "jugg-unstoppable",
      on: { kind: "abilityResolved", abilityId: "40121b.the-unstoppable-juggernaut-forced-interrupt" },
      voice: "villain",
      text: "You thought you could wear me out, {you}? Nobody stops me!",
      note: "When this scheme fills, you don't lose. Its threat is removed, his Helmet goes back on if it was off, he gets a momentum counter, and he attacks each player, even in alter-ego form.",
    },
    {
      id: "jugg-helmet",
      on: { kind: "turnedOver", cardId: "40122a" },
      voice: "you",
      text: "The helmet's off! {friend}, get in his head!",
      solo: "The helmet's off! Time to get in his head!",
      note: "He takes 1 more damage from each card with a printed mental resource. After he schemes, the helmet goes back on and he gets a momentum counter.",
    },
    {
      id: "jugg-steam",
      on: { kind: "attached", cardId: "40123", to: "villain" },
      voice: "narrator",
      text: "The floor shakes. Then the walls. Then {you} sees why.",
      note: "While Head of Steam is on him, each attack on Juggernaut deals the attacker damage equal to his momentum counters. After he attacks you in hero form, you can spend 1 resource for each damage his attack dealt to discard it.",
    },
    {
      id: "jugg-black-tom",
      on: { kind: "defeated", cardIds: ["40132"] },
      voice: "villain",
      text: "Tom! You'll pay for that, {you}. You'll pay for that with the whole block!",
    },
    schemeCleared(
      "jugg",
      {
        text: "That will come in handy. {friend}, mind the big guy.",
        solo: "That will come in handy. Now, about the big guy.",
      },
      "Win, and it is yours in every later issue. In issue #4, Teleported Away gets 1 more threat per hero for each environment you have.",
      "MC40 pp. 7, 14, 16",
    ),
    {
      id: "jugg-hope-free",
      on: { kind: "defeated", cardIds: ["40131"] },
      voice: "narrator",
      text: 'Hope shakes off the rope and cracks her knuckles. "Took you long enough, {you}."',
      note: "Hope can ready again. Her damage is recorded when you win, and it follows you into issue #4.",
      citation: "MC40 pp. 14, 16",
    },
  ],
  "mister-sinister": [
    {
      id: "sinister-opening",
      on: { kind: "opening" },
      voice: "villain",
      text: "Do come in, {you}. You've brought me the one specimen I was missing.",
      note: "While Teleported Away is in play he can't take damage, and he schemes instead of attacking. Each time the main scheme fills, it moves on. If the last stage fills or Hope leaves play, you lose.",
      citation: "MC40 p. 16",
    },
    ...hopeHurt("sinister", "hopeDamage3", 3, "Teleported Away", "MC40 p. 16"),
    {
      id: "sinister-found",
      on: { kind: "defeated", cardIds: ["40146"] },
      voice: "you",
      text: "There he is! {friend}, don't let him blink out again!",
      solo: "There he is! He's not blinking out on me again!",
      note: "Mister Sinister can take damage now, and he attacks again.",
    },
    {
      id: "sinister-flight",
      on: { kind: "mainSchemeStage", stage: 2 },
      voice: "villain",
      text: "Wings are so crude, {you}. I prefer simply not to fall.",
      note: "He has Flight for the rest of the game: +1 ATK, and his attacks have overkill. The rest of the Flight cards joined the encounter deck.",
    },
    {
      id: "sinister-strength",
      on: { kind: "mainSchemeStage", stage: 3 },
      voice: "villain",
      text: "Feel that, {you}? I grew it this morning.",
      note: "He has Super Strength for the rest of the game: +1 ATK and steady, so it takes 2 stunned or 2 confused cards to stop him. The rest of its cards joined the encounter deck.",
    },
    {
      id: "sinister-telepathy",
      on: { kind: "mainSchemeStage", stage: 4 },
      voice: "villain",
      text: "What a noisy little mind you have, {you}.",
      note: "He has Telepathy for the rest of the game: +1 SCH and retaliate 1. The rest of the Telepathy cards joined the encounter deck.",
    },
    {
      id: "sinister-ends",
      on: { kind: "mainSchemeStage", stage: 5 },
      voice: "villain",
      text: "Enough. Come here, child. {you} can't protect you from what you are.",
      note: "Last stage: when he attacks, he attacks Hope instead, but your characters can defend her. If Hope leaves play or this stage fills, you lose.",
    },
    schemeCleared(
      "sinister",
      {
        text: "Got it. {friend}, whatever comes next, we'll be ready.",
        solo: "Got it. Whatever comes next, I'll be ready.",
      },
      "Win, and it is yours in issue #5, where Stryfe's Grasp gets 1 more threat per hero for each environment you have.",
      "MC40 pp. 7, 16, 18",
    ),
  ],
  stryfe: [
    {
      id: "stryfe-opening",
      on: { kind: "opening" },
      voice: "villain",
      text: "I can hear every plan in your head, {you}. They are all very loud.",
      note: "Count the cards of the most common type in your hand. Stryfe gets that much extra ATK against you, and each villain phase you add that much threat, after you may discard 1 card. If the scheme fills or Hope leaves play, you lose.",
      citation: "MC40 p. 18",
    },
    ...hopeHurt("stryfe", "hopeDamage4", 4, "Stryfe's Grasp", "MC40 p. 18"),
    {
      id: "stryfe-bomb",
      on: { kind: "mainSchemeStage", stage: 2 },
      voice: "narrator",
      text: "The light pouring out of Hope is too bright to look at. {you} looks anyway.",
      note: "Stryfe can't be defeated until Living Bomb is cleared, and he can't be stunned or confused. Each player has +2 hand size, but every player card costs 1 more. If this stage fills, you lose, and in an Expert campaign that ends the campaign.",
      citation: "MC40 p. 18",
    },
    {
      id: "stryfe-calm",
      on: { kind: "defeated", cardIds: ["40168b"] },
      voice: "you",
      text: "She's got it under control! {friend}, now it's his turn!",
      solo: "She's got it under control! Now it's his turn!",
      note: "Living Bomb is gone, so Stryfe can be defeated.",
    },
    schemeCleared(
      "stryfe",
      {
        text: "That's the last ace we've got. {friend}, make it count.",
        solo: "That's the last ace I've got. I'd better make it count.",
      },
      "This is the last issue, so use it here.",
      "MC40 p. 7",
    ),
  ],
};
