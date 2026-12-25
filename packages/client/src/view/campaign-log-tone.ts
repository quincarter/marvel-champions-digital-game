/**
 * Whether a line of the campaign log helps the player or counts against them, for the colour and the word beside it
 * (#1680). A field is listed only where the box's own later instructions settle it (the sentence `fieldMattersWhen`
 * shows says the same); everything else is plain, and so is a card struck from the campaign, which is either.
 */
import type { CampaignMarkTone } from "../components/campaign/mc-campaign-mark/mc-campaign-mark.types.js";
import type { LogChange } from "./campaign-dossier-model.js";
import { missionResultWordsOf } from "./campaign-mission-model.js";

/** The card types the encounter deck brings: such a card added to the campaign is against the players. */
const ENCOUNTER_TYPES: ReadonlySet<string> = new Set([
  "minion",
  "treachery",
  "side_scheme",
  "obligation",
  "main_scheme",
  "villain",
  "attachment",
  "environment",
]);

const FIELD_TONE: Readonly<Record<string, CampaignMarkTone>> = {
  // Rise of Red Skull
  rescuedAllies: "help",
  techUpgrade: "help",
  basicUpgrade: "help",
  obligations: "harm",
  experimental: "harm",
  delayCounters: "harm",
  imprisonedAllies: "harm",
  // Galaxy's Most Wanted
  units: "help",
  evasionCounters: "help",
  headhunterDefeated: "harm",
  collection: "harm",
  collectionCount: "harm",
  powerStoneControl: "harm",
  // Each comes back in Nebula's encounter deck, and brings her something (MC16 p. 14)
  galacticArtifacts: "harm",
  // The Mad Titan's Shadow: damage, and half a deck, at a later setup
  avengersTowerDamaged: "harm",
  infinityStones1BCompleted: "harm",
  // Mutant Genesis: a defeated campaign side scheme earns role upgrades next issue
  frightenedPolice: "help",
  enemyOfMyEnemy: "help",
  findThePrisoners: "help",
  surpriseAttack: "help",
  jubilee: "help",
  futurePast: "harm",
  heldAllies: "harm",
  captives: "help",
  // Sinister Motives: its counters go on as threat
  wakingNightmare: "harm",
  // Shuffled into every later encounter deck (MC27 p. 22)
  osbornTech: "harm",
  // Found and put in hand at every later setup
  planningAhead: "help",
  // Each comes back in issue #5's encounter deck
  lastOnesStanding: "harm",
  // MojoMania and Shadowland
  recordedCards: "help",
  // Revealed on the players' side, instead of shuffled into the encounter deck
  longshotInPlay: "help",
  // A corruption counter for each at later setups
  overpowering1: "harm",
  overpowering2: "harm",
  // NeXt Evolution
  environmentsEarned: "help",
  maraudersDefeated: "help",
  morlocksSaved: "help",
  encounterCards: "harm",
  hopeDamage3: "harm",
  hopeDamage4: "harm",
  // Agents of S.H.I.E.L.D.
  rescuedCaptives: "help",
  minionsAndSideSchemes: "harm",
  survivingThunderbolts: "harm",
  adaptoidEnvironments: "harm",
  evidence: "help",
  // Fear No Evil: Typhoid Mary's ally side joins only while she is trusted and not defeated
  trustEstablished: "help",
  maryDefeated: "harm",
};

/** Fields the players pay with: a total that went down was spent on something, not lost. */
const SPENT: ReadonlySet<string> = new Set(["units"]);

export interface LogToneLookups {
  /** A card's printed type, by its id. */
  readonly cardType: (cardId: string) => string | undefined;
  /** Whether a campaign pool slot's card is on the players' side; undefined for a field that is no pool slot. */
  readonly poolHelps: (fieldId: string) => boolean | undefined;
}

export function logChangeTone(change: LogChange, lookups: LogToneLookups): CampaignMarkTone {
  if (change.kind === "removed") return "plain";
  if (change.kind === "grant") {
    const type = lookups.cardType(change.cardId as string);
    if (type === undefined) return "plain";
    return ENCOUNTER_TYPES.has(type) ? "harm" : "help";
  }
  const { field, value } = change;
  const pool = lookups.poolHelps(field);
  if (pool !== undefined) return pool ? "help" : "harm";
  // A mission row (MC45 p. 24): the option it was given says how it went.
  const mission = value.kind === "choice" ? missionResultWordsOf(field, value.option) : null;
  if (mission) return mission.result === "defeated" ? "help" : "harm";
  const tone = FIELD_TONE[field] ?? "plain";
  // Nothing saved up is the worst of it: Nebula's Ship starts issue #5 with no evasion counters (MC16 p. 18).
  if (field === "evasionCounters" && value.kind === "number" && value.value === 0) return "harm";
  // A total that went down is the other way round (counters taken off), unless the players spent it.
  if (tone === "plain" || value.kind !== "number" || value.value >= 0) return tone;
  if (SPENT.has(field)) return "plain";
  return tone === "help" ? "harm" : "help";
}
