/**
 * The Aftermath's "what went in the log" (#1681): one row per thing the fold just wrote, with why it was recorded (the
 * instruction as the rulebook prints it) and what it changes later. Read back from the finished history entry through the
 * Dossier's own log model, so both screens name a change with the same words; nothing here decides anything.
 *
 * Only the victory instructions count: the same entry also holds what the issue's setup wrote (units spent at the
 * Market), which the player saw happen before the game.
 */
import type { CampaignDefinition, CampaignInstruction, CampaignLog } from "@mc/engine";
import type { CampaignMarkTone } from "../components/campaign/mc-campaign-mark/mc-campaign-mark.types.js";
import { t } from "../i18n/translate.js";
import { campaignDossierLog, fieldMattersWhen, type DossierLogEntryRow } from "./campaign-dossier-model.js";
import type { CardNameOf } from "./campaign-log-model.js";
import { logChangeTone } from "./campaign-log-tone.js";
import { recapWords } from "./campaign-recap-es.js";
import { campaignDossierPool, type PoolCopy } from "./campaign-pool-model.js";

export interface RecapRow {
  readonly key: string;
  readonly headline: string;
  /** The number the headline opens with, to count up to; null when it opens with a word. */
  readonly count: { readonly sign: string; readonly value: number; readonly rest: string } | null;
  readonly tone: CampaignMarkTone;
  /** The rulebook's instruction that recorded it. */
  readonly why: string;
  readonly citation: string;
  /** When it matters later, in a sentence; null when the box says nothing of it. */
  readonly next: string | null;
}

export interface RecapLookups {
  readonly cardName: CardNameOf;
  readonly heroName: (identityCardId: string) => string;
  readonly cardType: (cardId: string) => string | undefined;
  /** By the card's name: a pool slot names a card, never an id. */
  readonly cardTypeByName?: (name: string) => { readonly type: string } | undefined;
  readonly poolCopy?: PoolCopy;
  readonly firstPlayerName?: string;
}

const COUNTED = /^([+−-]?)(\d+)\b(.*)$/s;

/** The box's sentence for this field says what it recorded, not what comes of it. */
const NOT_AHEAD: ReadonlySet<string> = new Set(["longshotInPlay"]);

/** Fields another row of the same instruction already says, or that no log sheet prints. */
const BOOKKEEPING: ReadonlySet<string> = new Set([
  // The Collection's cards are named by the row beside it.
  "collectionCount",
  "hydraPrison",
  "engagedWithEnemy",
  "healedByObligation",
  // A mission's own result row says it was played.
  "missions",
  "overseers",
]);

/** Fields whose use differs from box to box, so the later issue's own instruction says it. */
const RULEBOOK_SAYS: ReadonlySet<string> = new Set(["recordedCards"]);

/** Whether what the instruction does, or when it runs, names the field. */
const reads = (instruction: CampaignInstruction, field: string): boolean =>
  JSON.stringify([instruction.step, instruction.when ?? null]).includes(`"${field}"`);

/**
 * The rulebook's sentence behind an instruction. A second half the box splits off keeps a note of ours (`unprinted`): its
 * sentence is the printed one it follows.
 */
export function printedReasonOf(
  instructions: readonly CampaignInstruction[],
  id: string,
): { readonly text: string; readonly citation: string } | null {
  const at = instructions.findIndex((instruction) => instruction.id === id);
  const own = instructions[at];
  if (!own?.unprinted) return own ?? null;
  return (
    instructions
      .slice(0, at)
      .filter((each) => !each.unprinted)
      .at(-1) ?? null
  );
}

/**
 * The first later issue whose printed setup (its own, or every issue's) reads `field`, and that instruction in the rulebook's words. Null when none does.
 * An instruction this run's modes ignore (an expert campaign's) is not one that will run, and the one that asks a defeated
 * player whether to rejoin is about them, not about the value.
 */
export function laterUseOf(
  record: CampaignLog,
  definition: CampaignDefinition,
  nodeId: string,
  field: string,
): { readonly issue: number | null; readonly text: string } | null {
  const { nodes } = definition.graph;
  // A box whose players pick their next scenario has no issue number to give, only the scenarios still to play.
  const free = definition.graph.kind === "choice";
  const expert = record.modes.campaign?.expertCampaign === true;
  for (let at = free ? 0 : nodes.findIndex((node) => node.id === nodeId) + 1; at < nodes.length; at++) {
    const node = nodes[at]!;
    if (free && (node.id === nodeId || record.position.resolved[node.id])) continue;
    const reader = [...(definition.everyNodeSetup ?? []), ...node.setup].find(
      (instruction) =>
        !instruction.unprinted &&
        (expert || !instruction.whenModes?.expertCampaign) &&
        !JSON.stringify(instruction.step).includes('"sitOutScenario"') &&
        reads(instruction, field),
    );
    if (reader) return { issue: free ? null : at + 1, text: reader.text };
  }
  return null;
}

/** "+3 units → Groot" as its sign, its number and the rest; null for a headline that opens with a word or spends. */
export function countOf(headline: string): RecapRow["count"] {
  const match = COUNTED.exec(headline);
  if (!match || match[1] === "-" || match[1] === "−") return null;
  return { sign: match[1]!, value: Number(match[2]), rest: match[3]! };
}

export function campaignRecapOf(
  record: CampaignLog,
  definition: CampaignDefinition,
  nodeId: string,
  lookups: RecapLookups,
): readonly RecapRow[] {
  const node = definition.graph.nodes.find((candidate) => candidate.id === nodeId);
  if (!node) return [];
  const victory = [...(definition.everyNodeVictory ?? []), ...node.victory];
  const section = campaignDossierLog(record, definition, lookups.cardName, lookups.heroName).sections.find(
    (candidate) => candidate.nodeId === nodeId,
  );
  const pool = campaignDossierPool(
    record,
    definition,
    lookups.cardTypeByName,
    lookups.poolCopy,
    lookups.firstPlayerName,
  );
  const slots = new Map((pool?.cards ?? []).map((card) => [card.fieldId, card] as const));
  const poolHelps = (fieldId: string): boolean | undefined => slots.get(fieldId)?.helps;

  const inIssue = (issue: number | null, text: string): string =>
    issue === null ? text : t("aftermath.recap.later", { number: issue, text });
  const nextOf = (field: string): string | null => {
    const later = laterUseOf(record, definition, nodeId, field);
    const destination = slots.get(field)?.destination;
    // The issue it comes back in is not always the next one.
    if (destination) return later ? inIssue(later.issue, recapWords(destination)) : recapWords(destination);
    const when = NOT_AHEAD.has(field) ? null : fieldMattersWhen(field);
    return when === null ? later && inIssue(later.issue, later.text) : recapWords(when);
  };

  // A card the log lists by name is not said again by the line that puts it in a deck.
  const listed = new Set(
    (section?.entries ?? []).flatMap(({ source }) =>
      source?.change.kind === "write" && source.change.value.kind === "cardList" ? source.change.value.cardIds : [],
    ),
  );

  const rowOf = (entry: DossierLogEntryRow): RecapRow[] => {
    const { source } = entry;
    if (!source) return [];
    if (source.change.kind === "grant" && listed.has(source.change.cardId)) return [];
    const field = source.change.kind === "write" ? source.change.field : null;
    if (field && BOOKKEEPING.has(field)) return [];
    const reason = printedReasonOf(victory, source.instructionId);
    // A first half only holds a fact for the printed sentence after it, which writes what the player is told.
    if (!reason || (field && victory.find((each) => each.id === source.instructionId)?.unprinted)) return [];
    // A line whose detail is its own sentence already says what the change does later; else the field's sentence does.
    const own =
      entry.detail === source.text || entry.detail === "" || (field && RULEBOOK_SAYS.has(field)) ? null : entry.detail;
    const headline = recapWords(entry.headline);
    return [
      {
        key: entry.key,
        headline,
        count: countOf(headline),
        tone: logChangeTone(source.change, { cardType: lookups.cardType, poolHelps }),
        why: reason.text,
        citation: reason.citation,
        next: own !== null ? recapWords(own) : field ? nextOf(field) : null,
      },
    ];
  };
  return (section?.entries ?? []).flatMap(rowOf);
}
