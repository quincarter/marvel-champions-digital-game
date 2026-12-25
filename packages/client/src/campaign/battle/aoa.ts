/**
 * Age of Apocalypse's battle lines (#1681). Each note restates a card or a campaign instruction (MC45 pp. 5, 6, 8, 11,
 * 12, 14, 16, 19, 20 and 24), in words that hold in standard and expert and at every player count. The fields are the
 * campaign log's own (`@mc/cards`' `campaigns/aoa.ts`).
 */
import type { BattleBeat, BattleStory } from "./battle-story.js";

/** Mister Sinister, The Shadow King, Abyss, Sugar Man and Mikhail Rasputin. */
const OVERSEERS = ["45179a", "45180a", "45181a", "45182a", "45183a"];

const FOUR_TRIES = "Allies you play to the mission make the attempts, and you get 4.";

/** One mission's lines: as the battle opens, once it is defeated, and once its attempts run out (MC45 pp. 5, 6, 24). */
interface MissionLines {
  readonly id: string;
  /** As the log's `currentMission` keeps it. */
  readonly name: string;
  readonly front: string;
  readonly back: string;
  readonly opening: Pick<BattleBeat, "voice" | "text" | "solo" | "note">;
  readonly won: Pick<BattleBeat, "voice" | "text" | "solo" | "note">;
  readonly lost: Pick<BattleBeat, "voice" | "text" | "solo" | "note">;
}

const MISSIONS: readonly MissionLines[] = [
  {
    id: "liberate",
    name: "Liberate the Seattle Core",
    front: "45166a",
    back: "45166b",
    opening: {
      voice: "you",
      text: "There are people caged inside the Seattle Core. {friend}, somebody has to open that door.",
      solo: "There are people caged inside the Seattle Core. Somebody has to open that door.",
      note: `${FOUR_TRIES} Fail, and 2 threat per hero goes on the main scheme.`,
    },
    won: {
      voice: "narrator",
      text: "The Seattle Core stands open. The people walking out of it are done being afraid.",
      note: "Each player adds a Desperate Measures, an upgrade for an ally, to their hand. Win, and each player may shuffle one into their deck in every issue after this.",
    },
    lost: {
      voice: "narrator",
      text: "The doors of the Seattle Core close again, and nobody comes out.",
      note: "That was the last attempt: 2 threat per hero goes on the main scheme. Win now, and Desperate Measures is out of the run.",
    },
  },
  {
    id: "evacuate",
    name: "Evacuate Survivors",
    front: "45167a",
    back: "45167b",
    opening: {
      voice: "you",
      text: "There are families in the crossfire. {friend}, get them moving.",
      solo: "There are families in the crossfire. They need a way out.",
      note: `${FOUR_TRIES} Panicked Refugees went into each deck: exhaust in alter-ego form to remove yours. Fail the mission, and each player is dealt a facedown encounter card.`,
    },
    won: {
      voice: "narrator",
      text: "The last truck pulls away full. Somebody on the tailgate waves at {you}.",
      note: "Each player searches their deck and discard pile for any 1 card. Win, and the refugees leave the run and each player picks an upgrade from any aspect to keep.",
    },
    lost: {
      voice: "you",
      text: "Too many of them are still out there. {friend}, we're not done with this.",
      solo: "Too many of them are still out there. I'm not done with this.",
      note: "That was the last attempt: each player is dealt a facedown encounter card. Win now, and Panicked Refugees is in every deck for the rest of the run.",
    },
  },
  {
    id: "sabotage",
    name: "Sabotage the Sea Wall",
    front: "45168a",
    back: "45168b",
    opening: {
      voice: "you",
      text: "That sea wall keeps everybody in. {friend}, I want a hole in it.",
      solo: "That sea wall keeps everybody in. It needs a hole.",
      note: `${FOUR_TRIES} North American Sea Wall is in the encounter deck: while it is in play, the villain can't take damage. Fail the mission, and it is revealed.`,
    },
    won: {
      voice: "narrator",
      text: "The charges go off in a line, and the sea does the rest.",
      note: "North American Sea Wall leaves the game, and each player deals 3 damage to an enemy. Win, and it leaves the run too, and each player picks a support from any aspect to keep.",
    },
    lost: {
      voice: "narrator",
      text: "The charges never go off. The wall is still there, and now so are its guns.",
      note: "That was the last attempt: North American Sea Wall is revealed. Win now, and it is in the encounter deck for the rest of the run.",
    },
  },
  {
    id: "find",
    name: "Find Lost Mutants",
    front: "45169a",
    back: "45169b",
    opening: {
      voice: "you",
      text: "Four mutants are missing out there. {friend}, let's go and find them.",
      solo: "Four mutants are missing out there. Time to go and find them.",
      note: `${FOUR_TRIES} Defeat it, and each player takes in Destiny, Blink, Morph or X-Man. Fail, and each player discards a card.`,
    },
    won: {
      voice: "narrator",
      text: "They had given up on being found. Then {you}'s people came through the door.",
      note: "Each player adds one of the four, Destiny, Blink, Morph or X-Man, to their hand. Win, and each player picks one to keep for the rest of the run.",
    },
    lost: {
      voice: "narrator",
      text: "The trail goes cold. Four people stay lost.",
      note: "That was the last attempt: each player discards a card. Win now, and Destiny, Blink, Morph and X-Man are out of the run.",
    },
  },
];

/** The drawn mission's lines and its Overseer's, for issues #1 to #4. */
function missionBeats(node: string, issuePage: string): readonly BattleBeat[] {
  return [
    ...MISSIONS.map(({ id, name, opening }): BattleBeat => ({
      id: `${node}-${id}`,
      on: { kind: "opening" },
      when: { flag: "currentMission", is: true, equals: name },
      ...opening,
      citation: `MC45 pp. 5, 6, ${issuePage}, 24`,
    })),
    ...MISSIONS.flatMap(({ id, front, back, won, lost }): BattleBeat[] => [
      {
        id: `${node}-${id}-won`,
        on: { kind: "defeated", cardIds: [front] },
        ...won,
        citation: "MC45 p. 24",
      },
      {
        id: `${node}-${id}-lost`,
        on: { kind: "becameCard", cardIds: [back] },
        unless: `${node}-${id}-won`,
        ...lost,
        citation: "MC45 p. 24",
      },
    ]),
    {
      id: `${node}-overseer`,
      on: { kind: "defeated", cardIds: OVERSEERS },
      // The attempt that beat it can settle the mission too, which says it all.
      notWith: MISSIONS.flatMap(({ id }) => [`${node}-${id}-won`, `${node}-${id}-lost`]),
      voice: "you",
      text: "Their Overseer is down! {friend}, tell the team the way is clear.",
      solo: "Their Overseer is down! Tell the team the way is clear.",
      note: "A mission can't be defeated while a minion is there. With this one gone, clearing its threat is enough, unless another minion has joined. Win, and this Overseer won't be drawn again.",
      citation: "MC45 pp. 5, 6",
    },
  ];
}

/**
 * How the last issue's mission went, told in issues #2 to #5 the first time Mission Team is used, whether for an attempt
 * or a cheaper ally (MC45 p. 24). The battle opens on the villain and the new mission, which leave no room for it
 * (`OPENING_LINES`).
 */
const lastMission = (node: string, won: string, lost: string, lostSolo: string): readonly BattleBeat[] => [
  {
    id: `${node}-last-won`,
    on: { kind: "abilityResolved", abilityId: "45171a.mission-team-action" },
    when: { flag: "missionDefeated", is: true },
    voice: "narrator",
    text: won,
    note: "The last issue's mission was defeated. What it won you stays for the rest of the run.",
    citation: "MC45 p. 24",
  },
  {
    id: `${node}-last-lost`,
    on: { kind: "abilityResolved", abilityId: "45171a.mission-team-action" },
    when: { flag: "missionDefeated", is: false },
    voice: "you",
    text: lost,
    solo: lostSolo,
    note: "The last issue's mission was not defeated. What that cost you stays for the rest of the run.",
    citation: "MC45 p. 24",
  },
];

export const AOA_BATTLE: BattleStory = {
  unus: [
    {
      id: "unus-opening",
      on: { kind: "opening" },
      voice: "villain",
      text: "They call me Untouchable, {you}. Do come closer and find out why.",
      note: "Gene Pool starts with 4 threat and never leaves play. At 3 threat Unus has retaliate 1, at 6 he is stalwart too, at 9 he gets an amplify icon. It grows every villain phase, so keep thwarting it.",
      citation: "MC45 p. 8",
    },
    ...missionBeats("unus", "8"),
    {
      id: "unus-ranks",
      on: { kind: "defeated", cardIds: ["45068"] },
      voice: "villain",
      text: "You broke a line of them, {you}? I have already sent for the next.",
      note: "Defeating Endless Ranks puts 3 threat on Gene Pool.",
    },
  ],
  "four-horsemen": [
    ...lastMission(
      "horsemen",
      "Somewhere, people are breathing easier because {you} came through on the last mission.",
      "I keep thinking about the last mission. {friend}, this one we bring home.",
      "I keep thinking about the last mission. This one comes home.",
    ),
    {
      id: "horsemen-opening",
      on: { kind: "opening" },
      voice: "villain",
      text: "Look well, {you}. Nobody sees all four of us twice.",
      note: "In the villain phase only the Horseman with the active counter activates, then it passes to the next, though some encounter cards activate the others. None of the four can be defeated while another still has hit points, so all four have to go down together.",
      citation: "MC45 p. 11",
    },
    ...missionBeats("horsemen", "12"),
    {
      id: "horsemen-held",
      on: { kind: "villainHeldAtZero" },
      voice: "narrator",
      text: "The Horseman sinks to one knee, and refuses to fall while the others ride.",
      note: "A Horseman with no hit points left stays in play and can still activate, because none can be defeated while another has at least 1. Bring all four to 0.",
      citation: "MC45 p. 11",
    },
    {
      id: "horsemen-scheme",
      on: { kind: "defeated", cardIds: ["45086", "45087", "45088", "45089"] },
      voice: "narrator",
      text: "The scheme falls apart, and the Horseman behind it takes something in return.",
      note: "Each Horseman's side scheme costs whoever defeats it: an upgrade or support, 10 cards off their deck, their identity's text until the next villain phase, or 1 damage to each of their characters.",
    },
    {
      id: "horsemen-horse",
      on: { kind: "attached", cardId: "45090", to: "villain" },
      voice: "narrator",
      text: "Hooves ring out over the ruins, and a Horseman swings up into a golden saddle.",
      note: "The Horseman with Golden Horse counts as having at least 1 hit point, so the others can't be defeated. To discard it, attack that Horseman, then take their Forced Response as if they had attacked you.",
    },
  ],
  apocalypse: [
    ...lastMission(
      "apocalypse",
      "Word of the last mission travels faster than {you} does. The Resistance is starting to believe.",
      "We left the last mission unfinished. {friend}, not this time.",
      "I left the last mission unfinished. Not this time.",
    ),
    {
      id: "apocalypse-opening",
      on: { kind: "opening" },
      voice: "villain",
      text: "I have buried every hero who stood where you are standing, {you}.",
      note: "For now, at 0 hit points Apocalypse isn't defeated: he loses his attachments, heals in full, and threat comes off the main scheme. First clear his three side schemes in turn. None of them loses threat while a Prelate is in play.",
      citation: "MC45 p. 14",
    },
    ...missionBeats("apocalypse", "14"),
    {
      id: "apocalypse-reset",
      on: { kind: "villainReset" },
      voice: "villain",
      text: "You thought that was the end, {you}? I was only resting.",
      note: "He would have been defeated, but The Age of Apocalypse heals him in full instead. He lost his attachments, and threat came off the main scheme. Clear his three side schemes in turn to make a defeat count.",
      citation: "MC45 p. 14",
    },
    {
      id: "apocalypse-heart",
      on: { kind: "defeated", cardIds: ["45104a"] },
      voice: "you",
      text: "That was his city. {friend}, next is his front door.",
      solo: "That was his city. Next is his front door.",
      note: "The Towering Citadel is next, then The Tyrant's Throne. The first player reveals another Prelate, and every other player is dealt an encounter card.",
    },
    {
      id: "apocalypse-unworthy",
      on: { kind: "defeated", cardIds: ["45105a"] },
      voice: "villain",
      text: "Unworthy? I decide who is worthy, {you}. I always have.",
      note: "No Longer Worthy is on Apocalypse: defeat him now and you win. He healed up to 5 damage per hero, and he can't take damage while a Prelate is in play.",
      citation: "MC45 p. 14",
    },
  ],
  "dark-beast": [
    ...lastMission(
      "beast",
      "The last mission is done, and somebody has painted {you}'s name on a wall.",
      "The last mission still keeps me awake. {friend}, let's get this one right.",
      "The last mission still keeps me awake. This one has to go right.",
    ),
    {
      id: "beast-opening",
      on: { kind: "opening" },
      voice: "villain",
      text: "Mind the machine, {you}. It takes people to the most dreadful places.",
      note: "He fights in the Savage Land, Genosha or the Blue Area of the Moon, picked at random. Each time he attacks you, that place's Special goes off. When his next stage arrives, so does a new place.",
      citation: "MC45 p. 16",
    },
    ...missionBeats("beast", "16"),
    {
      id: "beast-shenanigans",
      on: { kind: "defeated", cardIds: ["45126"] },
      voice: "villain",
      text: "You pulled out the wrong cable, {you}. Something is coming through.",
      note: "Whoever defeats Time-Travel Shenanigans discards from the encounter deck until a card from the current place's own set turns up, and reveals it.",
    },
  ],
  "en-sabah-nur": [
    ...lastMission(
      "nur",
      "The last mission came home. In a world that is coming apart, a few people sleep soundly because of {you}.",
      "We never finished the last mission. {friend}, this is the one that counts.",
      "I never finished the last mission. This is the one that counts.",
    ),
    {
      id: "nur-opening",
      on: { kind: "opening" },
      voice: "villain",
      text: "All this way through time, {you}, for one dying man?",
      note: "The main scheme gains 1 power counter each villain phase. At 4, the first player spends them and reveals a Superpower card. He also changes form: Biomorph has overkill, Cyberpath retaliate 1, Giant stalwart.",
      citation: "MC45 p. 19",
    },
    {
      id: "nur-professor",
      on: { kind: "opening" },
      voice: "you",
      text: "The Professor is running out of time. {friend}, that cure comes home with us.",
      solo: "The Professor is running out of time. That cure comes home with me.",
      note: "Protect the Professor decides the campaign, and an Overseer guards it: beat that minion first. If all 4 attempts run out, you lose this game. If you beat Apocalypse without defeating the mission first, you lose the campaign.",
      citation: "MC45 pp. 5, 6, 20",
    },
    {
      id: "nur-professor-won",
      on: { kind: "defeated", cardIds: ["45170a"] },
      voice: "you",
      text: "We have the cure! {friend}, now we finish this.",
      solo: "I have the cure! Now to finish this.",
      note: "Protect the Professor is defeated, and each player searches their deck and discard pile for an ally. Beat Apocalypse now and you win the campaign.",
      citation: "MC45 p. 20",
    },
    {
      id: "nur-overseer",
      on: { kind: "defeated", cardIds: OVERSEERS },
      notWith: ["nur-professor-won"],
      voice: "you",
      text: "One guard fewer on the Professor. {friend}, go!",
      solo: "One guard fewer on the Professor. Now for the cure.",
      note: "The Overseer is gone. Protect the Professor can't be defeated while a minion is there, so unless another has joined, clearing its threat is enough.",
      citation: "MC45 pp. 5, 6, 20",
    },
    {
      id: "nur-cyberpath",
      on: { kind: "villainSide", side: "B" },
      voice: "villain",
      text: "Flesh is one weapon, {you}. I have others.",
      note: "Cyberpath form: Apocalypse has retaliate 1, and changing to it put threat on every scheme in play.",
      citation: "MC45 p. 19",
    },
    {
      id: "nur-giant",
      on: { kind: "villainSide", side: "C" },
      voice: "villain",
      text: "Look up, {you}. Higher.",
      note: "Giant form: Apocalypse is stalwart, so he can't be stunned or confused, and changing to it heals him.",
      citation: "MC45 p. 19",
    },
    {
      id: "nur-rise",
      on: { kind: "mainSchemeStage", stage: 2 },
      voice: "narrator",
      text: "The pyramid wakes under {you}'s feet, one stone at a time.",
      note: "The first player reveals a Superpower card. This is the last stage: if it fills, you lose.",
    },
  ],
};
