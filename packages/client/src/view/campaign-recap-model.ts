/**
 * The Aftermath's "what went in the log" (#1681): one row per thing the fold just wrote, with why it was recorded (the
 * instruction as the rulebook prints it) and what it changes later. Read back from the finished history entry through
 * the Dossier's own log model, so both screens name a change with the same words; nothing here decides anything.
 *
 * Only the victory instructions count: the same entry also holds what the issue's setup wrote (units spent at the
 * Market), which the player saw happen before the game.
 */
import type { CampaignDefinition, CampaignInstruction, CampaignLog } from "@mc/engine";
import type { CampaignMarkTone } from "../components/campaign/mc-campaign-mark/mc-campaign-mark.types.js";
import { t } from "../i18n/translate.js";
import {
  campaignDossierLog,
  fieldMattersWhen,
  reputationNodesOf,
  type DossierLogEntryRow,
} from "./campaign-dossier-model.js";
import type { CardNameOf } from "./campaign-log-model.js";
import { logChangeTone } from "./campaign-log-tone.js";
import { crossedNodesOf, queuedInstructionsOf, unlockTone, type CrossedNode } from "./campaign-recap-nodes.js";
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
  /** The reputation-track field this row is about (its total, or a node it crossed); absent on every other row. */
  readonly track?: string;
  /** The log field this row writes; absent on a grant and a node's unlock. */
  readonly field?: string;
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
 * The rulebook's sentence behind an instruction. A second half the box splits off keeps a note of ours (`unprinted`):
 * its sentence is the printed one it follows. One printed as the end of a sentence ("… then mark that number of nodes")
 * is quoted with its beginning.
 */
export function printedReasonOf(
  instructions: readonly CampaignInstruction[],
  id: string,
): { readonly text: string; readonly citation: string } | null {
  const at = instructions.findIndex((instruction) => instruction.id === id);
  const own = instructions[at];
  if (!own) return null;
  const before = instructions
    .slice(0, at)
    .filter((each) => !each.unprinted)
    .at(-1);
  if (own.unprinted) return before ?? null;
  if (!own.text.startsWith("…") || !before) return own;
  return { text: `${before.text.replace(/\.$/, "")} ${own.text}`, citation: own.citation };
}

/** Whether the campaign has another issue after this one. */
function issuesAhead(record: CampaignLog, { graph }: CampaignDefinition, nodeId: string): boolean {
  return graph.kind === "choice"
    ? graph.nodes.some((node) => node.id !== nodeId && !record.position.resolved[node.id])
    : graph.nodes.findIndex((node) => node.id === nodeId) + 1 < graph.nodes.length;
}

/**
 * The first later issue whose printed setup (its own, or every issue's) reads `field`, and that instruction in the
 * rulebook's words. Null when none does. One the log itself has switched on (MC27 p. 22's reputation nodes) runs in
 * every issue still to come, which it says first. An instruction this run's modes ignore (an expert campaign's) is not
 * one that will run, and the one that asks a defeated player whether to rejoin is about them, not about the value.
 */
export function laterUseOf(
  record: CampaignLog,
  definition: CampaignDefinition,
  nodeId: string,
  field: string,
): { readonly issue: number | "every" | null; readonly text: string } | null {
  const { nodes } = definition.graph;
  // A box whose players pick their next scenario has no issue number to give, only the scenarios still to play.
  const free = definition.graph.kind === "choice";
  const queued =
    issuesAhead(record, definition, nodeId) &&
    queuedInstructionsOf(record, definition).find((instruction) => reads(instruction, field));
  if (queued) return { issue: "every", text: queued.text };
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
  const trackFields = new Set(reputationNodesOf(definition).map((each) => each.field));
  const slots = new Map((pool?.cards ?? []).map((card) => [card.fieldId, card] as const));
  const poolHelps = (fieldId: string): boolean | undefined => slots.get(fieldId)?.helps;

  const inIssue = (issue: number | "every" | null, text: string): string =>
    issue === null
      ? text
      : issue === "every"
        ? t("aftermath.recap.every", { text })
        : t("aftermath.recap.later", { number: issue, text });
  const ahead = issuesAhead(record, definition, nodeId);
  const nextOf = (field: string): string | null => {
    if (!ahead) return null;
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

  const winning = record.history.find((entry) => entry.nodeId === nodeId && entry.outcome === "won");
  const crossed = winning ? crossedNodesOf(definition, winning) : [];
  /** The field a line is about; a granted card's is the first that names it. */
  const fieldOf = ({ instructionId, change }: NonNullable<DossierLogEntryRow["source"]>): string | undefined =>
    change.kind === "write"
      ? change.field
      : winning?.steps
          .find((each) => each.instructionId === instructionId)
          ?.writes.find(({ value }) => value.kind === "cardRef" && value.cardId === change.cardId)?.field;
  const said = new Set((section?.entries ?? []).flatMap(({ source }) => (source && fieldOf(source)) ?? []));
  /** The nodes that gave this change: a card of theirs was not logged for the reputation total itself. */
  const nodesBehind = (source: NonNullable<DossierLogEntryRow["source"]>): readonly CrossedNode[] => {
    const { instructionId } = source;
    const field = fieldOf(source);
    return crossed.filter((each) => each.instructionId === instructionId && field && each.fields.has(field));
  };
  /** What the nodes crossed by the total this row logs add to every later issue, but for what a card's own row says. */
  const unlockedBy = (row: RecapRow, instructionId: string, field: string): RecapRow[] =>
    !ahead
      ? []
      : crossed
          .filter((node) => node.track === field && node.instructionId === instructionId)
          .flatMap((node) =>
            node.unlocks
              .filter((unlock) => ![...node.fields].some((each) => said.has(each) && reads(unlock, each)))
              .map((unlock) => ({
                key: `${row.key}:${unlock.id}`,
                track: node.track,
                headline: t("aftermath.recap.node", { number: node.threshold }),
                count: null,
                tone: unlockTone(unlock.id),
                why: t("aftermath.recap.nodeWhy", { number: node.threshold }),
                citation: unlock.citation,
                next: t("aftermath.recap.every", { text: unlock.text }),
              })),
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
    const slot = field === null ? undefined : slots.get(field);
    // The log prints a field's name in small letters; a pool slot's is a card's.
    const headline = recapWords(slot ? `${slot.name} added to campaign pool` : entry.headline);
    const nodes = nodesBehind(source);
    const row: RecapRow = {
      key: entry.key,
      headline,
      count: countOf(headline),
      tone: logChangeTone(source.change, { cardType: lookups.cardType, poolHelps }),
      why:
        nodes.length > 0
          ? t("aftermath.recap.nodeWhy", { number: nodes.map((each) => each.threshold).join(", ") })
          : reason.text,
      citation: reason.citation,
      next: own !== null ? recapWords(own) : field ? nextOf(field) : null,
      ...(field && trackFields.has(field) ? { track: field } : {}),
      ...(field ? { field } : {}),
    };
    return field ? [row, ...unlockedBy(row, source.instructionId, field)] : [row];
  };
  // As many copies as a deck may hold (MC27 p. 22) are one line, not one each.
  const rows: { row: RecapRow; copies: number }[] = [];
  for (const row of (section?.entries ?? []).flatMap(rowOf)) {
    const before = rows.at(-1);
    if (before && before.row.headline === row.headline && before.row.next === row.next && before.row.why === row.why)
      before.copies += 1;
    else rows.push({ row, copies: 1 });
  }
  return rows.map(({ row, copies }) => (copies === 1 ? row : { ...row, headline: `${row.headline} ×${copies}` }));
}
