/**
 * Shadowland's battle lines (#1681). Each note restates a card or a campaign instruction (MC65 pp. 7-17), in words that
 * hold in standard and expert and at every player count. The fields are the campaign log's own (`campaigns/shadowland.ts`).
 */
import type { BattleBeat, BattleStory } from "./battle-story.js";

/** Creeping Corruption turned to its OVERPOWERING side; `later` is what the log makes of it in this mission. */
const overpowering = (node: string, later: Pick<BattleBeat, "note" | "citation">): BattleBeat => ({
  id: `${node}-overpowering`,
  on: { kind: "turnedOver", cardId: "65072a" },
  voice: "narrator",
  text: "The whisper is a roar now, and it sounds like a friend.",
  ...later,
});

export const SHADOWLAND_BATTLE: BattleStory = {
  "shadows-in-the-night": [
    {
      id: "night-opening",
      on: { kind: "opening" },
      voice: "you",
      text: "A fortress in the middle of Hell's Kitchen. {friend}, do we take the street or the rooftop?",
      solo: "A fortress in the middle of Hell's Kitchen. Street or rooftop? Let's see where they want me less.",
      note: "While the heroes and the villain share a position, every character gets +1 ATK. While they don't, each attack does 1 less damage to each character, and no threat can be removed from the main scheme.",
      citation: "MC65 p. 8",
    },
    {
      id: "night-opening-corruption",
      on: { kind: "opening" },
      voice: "narrator",
      text: "Something cold has settled in {you}'s chest. It says it only wants to help.",
      note: "Creeping Corruption draws you cards, one corruption counter at a time. At 5 it flips to its OVERPOWERING side. At 5 more there, you are defeated.",
      citation: "MC65 p. 9",
    },
    {
      id: "night-street",
      on: { kind: "turnedOver", cardId: "65004a" },
      voice: "you",
      text: "Great view from up here. Shame about the neighbors.",
    },
    {
      id: "night-second-side",
      on: { kind: "villainSide", side: "B" },
      voice: "villain",
      text: "That was the lesson, {you}. This is the exam.",
      note: "This is the villain's last side: defeat it and you win. The villain you beat won't be drawn again, though some of them return later as minions.",
      citation: "MC65 p. 9",
    },
    {
      id: "night-lockdown",
      on: { kind: "mainSchemeStage", stage: 2 },
      voice: "narrator",
      text: "Every door in the fortress slams at once. The Hand would like {you} to stay outside.",
      note: "If this stage fills, you lose.",
    },
    {
      id: "night-entrances",
      on: { kind: "defeated", cardIds: ["65007"] },
      voice: "you",
      text: "They sealed that door very well. They forgot about the hinges.",
    },
    overpowering("night", {
      note: "At 5 corruption counters on this side, you are defeated. Win like this and it is marked in the campaign log: you start each later mission with an extra corruption counter.",
      citation: "MC65 pp. 9, 14, 17",
    }),
  ],
  "shadow-labyrinth": [
    {
      id: "maze-opening",
      on: { kind: "opening" },
      voice: "you",
      text: "That wall just moved. {friend}, stay where I can see you.",
      solo: "That wall just moved. Fine. I can move walls too.",
      note: "Damage to Shifting Corridors removes that much threat from the main scheme instead. Clear it all to reach the last room, before the passage counters run out.",
      citation: "MC65 p. 13",
    },
    {
      id: "maze-opening-marked",
      on: { kind: "opening" },
      when: { flag: "overpowering1", is: true },
      voice: "narrator",
      text: "The voice from that first night never went away. It has been learning the way through the maze.",
      note: "Each player who won the last mission with Creeping Corruption OVERPOWERING starts with 1 corruption counter on it.",
      citation: "MC65 p. 14",
    },
    {
      id: "maze-opening-clear",
      on: { kind: "opening" },
      when: { flag: "overpowering1", is: false },
      voice: "narrator",
      text: "The voice tries again, softer this time. When the first night ended, it held nobody.",
      note: "Nobody won the last mission with Creeping Corruption OVERPOWERING, so nobody starts with a corruption counter for it.",
      citation: "MC65 p. 14",
    },
    {
      id: "maze-passage",
      on: { kind: "counterRemoved", cardId: "65037", counter: "passage" },
      voice: "narrator",
      text: "Stone grinds on stone, and a way out stops being one.",
      note: "When Shifting Corridors would activate, it loses 1 passage counter and reveals a trap instead. If the last passage counter goes, you lose.",
      citation: "MC65 p. 13",
    },
    {
      id: "maze-hidden-door",
      on: { kind: "defeated", cardIds: ["65043"] },
      voice: "you",
      text: "A hidden door! {friend}, quick, before it changes its mind.",
      solo: "A hidden door! Quick, before it changes its mind.",
      note: "Clearing Hall of Hidden Doors also removes 5 threat from the main scheme, then reveals a minion or side scheme from the encounter deck.",
    },
    {
      id: "maze-last-room",
      on: { kind: "mainSchemeStage", stage: 2 },
      voice: "villain",
      text: "You found the last room, {you}. Did you ask yourself why nobody comes back from it?",
      note: "Defeat this villain to win. If this stage fills, you lose. Here, the first time each player thwarts the main scheme each round, a trap is revealed.",
    },
    overpowering("maze", {
      note: "At 5 corruption counters on this side, you are defeated. Win like this and it is marked in the campaign log: you start the last mission with an extra corruption counter.",
      citation: "MC65 pp. 15, 17",
    }),
  ],
  "heart-of-shadow": [
    {
      id: "heart-opening",
      on: { kind: "opening" },
      voice: "villain",
      text: "You carried my flower all this way, {you}. How thoughtful.",
      note: "You don't lose when stage 1 of the main scheme fills. Instead it empties, and each player chooses 2 corruption counters, or 3 damage and a facedown encounter card.",
    },
    {
      id: "heart-opening-marked",
      on: { kind: "opening" },
      when: { flag: "overpowering2", is: true },
      voice: "narrator",
      text: "The black flower opens as the heroes walk in. It recognizes company.",
      note: "You start with 1 corruption counter for each earlier mission you won with Creeping Corruption OVERPOWERING.",
      citation: "MC65 p. 17",
    },
    {
      id: "heart-opening-clear",
      on: { kind: "opening" },
      when: { flag: "overpowering2", is: false },
      voice: "narrator",
      text: "The black flower came out of the labyrinth holding nobody. It has not forgiven anyone.",
      note: "You start with 1 corruption counter for each earlier mission you won with Creeping Corruption OVERPOWERING. The last mission adds none.",
      citation: "MC65 p. 17",
    },
    {
      id: "heart-opening-proteges",
      on: { kind: "opening" },
      voice: "narrator",
      text: "Four more shadows step away from the wall. The flower got to them first.",
      note: "Each player is dealt one of four Dark Protégé minions as a facedown encounter card. Any left over are in the encounter deck.",
      citation: "MC65 p. 17",
    },
    {
      id: "heart-protege",
      on: { kind: "defeated", cardIds: ["65020", "65021", "65022", "65023"] },
      voice: "narrator",
      text: "The black goes out of those eyes. For a moment, somebody else looks back at {you}.",
    },
    {
      id: "heart-beast",
      on: { kind: "mainSchemeStage", stage: 2 },
      voice: "villain",
      text: "You broke the vessel, {you}. The Beast never needed one.",
      note: "Each villain phase now, each player adds 1 corruption counter or puts 3 threat on the main scheme. If this stage fills, you lose.",
    },
    overpowering("heart", { note: "At 5 corruption counters on this side, you are defeated." }),
  ],
};
