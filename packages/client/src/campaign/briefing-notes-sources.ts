/**
 * The English row each Spanish "Handled for you" row in `briefing-notes-es.ts` was written for: its English title, in
 * order, by `<campaignId>/<nodeId>`. `briefingNotesIn` (`briefing-text.ts`) uses the Spanish rows only when the story's
 * rows still carry exactly these titles in this order, so reordering, replacing or inserting an English row never pairs
 * Spanish copy with another row's status or citation: the English rows show until the Spanish is rewritten and this list
 * updated alongside it.
 */
export const BRIEFING_NOTE_SOURCES: Readonly<Record<string, readonly string[]>> = {
  "mts/thanos": ["Pool resolved in printed order", "Infinity Gauntlet attached to Thanos", "Pool keeps growing"],
  "mts/loki": ["Pool resolved in printed order", "Infinity Gauntlet attached to Loki", "Pool closes"],
  "sm/venom": ["Reputation track carries over", "The track keeps moving"],
  "sm/venom-goblin": ["The reputation track closes out here", "Optional final score"],
  "mojo/magog": [
    "Longshot is shuffled into the encounter deck",
    "Your genre set joins the encounter deck",
    "Heroes are locked in",
    "A win checks off the genre set and records a card",
  ],
  "mojo/spiral": [
    "Three genre sets, none you have used",
    "Longshot comes back, or is shuffled in",
    "Recorded cards come into play",
    "A win checks off all three sets",
  ],
  "mojo/mojo": [
    "One genre set, plus one for each hero",
    "Longshot comes back, or is shuffled in",
    "Every recorded card comes into play",
    "A win finishes the campaign",
  ],
  "next_evol/morlock-siege": [
    "Your side scheme comes into play",
    "Defeated Marauders are recorded",
    "Morlocks you save count",
  ],
  "next_evol/on-the-run": [
    "A new Marauder, chosen at random",
    "Morlocks you saved lend a hand",
    "An earned environment helps you",
    "A new side scheme, a new environment",
  ],
  "next_evol/juggernaut": [
    "Every earned environment is in play",
    "Black Tom Cassidy is dealt out",
    "Hope's damage is recorded",
  ],
  "next_evol/mister-sinister": [
    "Teleported Away comes into play",
    "Hope's damage carries over",
    "Hope's damage is recorded again",
  ],
  "next_evol/stryfe": [
    "Earned environments are in play",
    "Each player reveals a minion or Psionic card",
    "A win finishes the campaign",
  ],
  "aos/black-widow": ["Evidence prepared", "Executive Board", "Recorded at the end"],
  "aos/batroc": [
    "Executive Board restored",
    "Alert Level",
    "Evidence setups",
    "Expert campaign",
    "Recorded at the end",
  ],
  "aos/modok": [
    "Executive Board restored",
    "Holding Cell locks",
    "Evidence setups",
    "Expert campaign",
    "Recorded at the end",
  ],
  "aos/thunderbolts": ["Executive Board restored", "Evidence setups", "Expert campaign", "Recorded at the end"],
  "aos/baron-zemo": [
    "Executive Board restored",
    "Adaptoids return",
    "Thunderbolts return",
    "Envelopes set aside",
    "Evidence setups",
    "Expert campaign",
  ],
};
