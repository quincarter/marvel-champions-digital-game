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

/** Whether what the instruction does, or when it runs, names the field. */
const reads = (instruction: CampaignInstruction, field: string): boolean =>
  JSON.stringify([instruction.step, instruction.when ?? null]).includes(`"${field}"`);

/**
 * The rulebook's sentence behind an instruction. One the box splits in two keeps a note of ours on its first or second half
 * (`unprinted`): the sentence is then the instruction that reads the field it recorded, else the one it follows.
 */
export function printedReasonOf(
  instructions: readonly CampaignInstruction[],
  id: string,
  field: string | null,
): { readonly text: string; readonly citation: string } | null {
  const at = instructions.findIndex((instruction) => instruction.id === id);
  const own = instructions[at];
  if (!own || !own.unprinted) return own ?? null;
  const reader = field === null ? undefined : instructions.find((each) => !each.unprinted && reads(each, field));
  return (
    reader ??
    instructions
      .slice(0, at)
      .filter((each) => !each.unprinted)
      .at(-1) ??
    null
  );
}

/**
 * The first later issue whose printed setup reads `field`, in the rulebook's words: "Issue #3: ...". Null when none does. An
 * instruction this run's modes ignore (an expert campaign's) is not one that will run.
 */
export function laterUseOf(record: CampaignLog, definition: CampaignDefinition, nodeId: string, field: string) {
  const { nodes } = definition.graph;
  const expert = record.modes.campaign?.expertCampaign === true;
  for (let at = nodes.findIndex((node) => node.id === nodeId) + 1; at < nodes.length; at++) {
    const reader = nodes[at]!.setup.find(
      (instruction) =>
        !instruction.unprinted && (expert || !instruction.whenModes?.expertCampaign) && reads(instruction, field),
    );
    if (reader) return t("aftermath.recap.later", { number: at + 1, text: reader.text });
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
  const victory = new Set(node.victory.map((instruction) => instruction.id));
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

  const nextOf = (field: string): string | null =>
    slots.get(field)?.destination ??
    (NOT_AHEAD.has(field) ? null : fieldMattersWhen(field)) ??
    laterUseOf(record, definition, nodeId, field);

  const rowOf = (entry: DossierLogEntryRow): RecapRow[] => {
    const { source } = entry;
    if (!source || !victory.has(source.instructionId)) return [];
    const field = source.change.kind === "write" ? source.change.field : null;
    const reason = printedReasonOf(node.victory, source.instructionId, field);
    // A half-sentence with no printed other half says nothing the player could look up.
    if (!reason) return [];
    // A line whose detail is its own sentence already says what the change does later; else the field's sentence does.
    const own = entry.detail === source.text || entry.detail === "" ? null : entry.detail;
    return [
      {
        key: entry.key,
        headline: entry.headline,
        count: countOf(entry.headline),
        tone: logChangeTone(source.change, { cardType: lookups.cardType, poolHelps }),
        why: reason.text,
        citation: reason.citation,
        next: own ?? (field ? nextOf(field) : null),
      },
    ];
  };
  return (section?.entries ?? []).flatMap(rowOf);
}
