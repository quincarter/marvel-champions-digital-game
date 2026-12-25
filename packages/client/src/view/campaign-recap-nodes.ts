/**
 * The nodes of a box's reputation track that one win crossed (MC27 pp. 5, 22), for the Aftermath: what each gave and
 * the setup instructions it adds to every later issue. Read off the definition and the finished history entry; nothing
 * here decides whether a node was crossed.
 */
import type {
  CampaignDefinition,
  CampaignHistoryEntry,
  CampaignInstruction,
  CampaignLog,
  CampaignOp,
} from "@mc/engine";
import type { CampaignMarkTone } from "../components/campaign/mc-campaign-mark/mc-campaign-mark.types.js";
import { reputationNodesOf } from "./campaign-dossier-model.js";

export interface CrossedNode {
  /** The victory instruction that marked it. */
  readonly instructionId: string;
  /** The log field the track counts. */
  readonly track: string;
  readonly threshold: number;
  /** The fields marking it writes. */
  readonly fields: ReadonlySet<string>;
  /** The printed instructions it adds to every later issue. */
  readonly unlocks: readonly CampaignInstruction[];
}

/** Every op of `ops`, the ones inside a condition or a "each player" included. */
const flat = (ops: readonly CampaignOp[]): readonly CampaignOp[] =>
  ops.flatMap((op) =>
    op.kind === "forEachSeat"
      ? [op, ...flat(op.ops)]
      : op.kind === "if"
        ? [op, ...flat(op.then), ...flat(op.else ?? [])]
        : [op],
  );

const queuedIds = (shared: CampaignLog["shared"]): readonly string[] =>
  Object.values(shared).flatMap((value) => (value.kind === "instructionList" ? value.ids : []));

/** The instructions the log has switched on for every issue still to come, but for our own unprinted halves. */
export function queuedInstructionsOf(
  record: CampaignLog,
  definition: CampaignDefinition,
): readonly CampaignInstruction[] {
  return queuedIds(record.shared)
    .flatMap((id) => definition.conditionalInstructions?.[id] ?? [])
    .filter((each) => !each.unprinted);
}

/** The nodes `entry` crossed, in track order: those whose own instructions it switched on. */
export function crossedNodesOf(definition: CampaignDefinition, entry: CampaignHistoryEntry): readonly CrossedNode[] {
  // A list is written whole, with what earlier issues switched on.
  const before = new Set(queuedIds(entry.logBefore.shared));
  return reputationNodesOf(definition).flatMap((node) => {
    const ops = flat(node.ops);
    const ids = new Set(
      ops.flatMap((op) =>
        op.kind === "appendToList" && op.value.kind === "const" && typeof op.value.value === "string"
          ? [op.value.value]
          : [],
      ),
    );
    const step = entry.steps.find((each) =>
      each.writes.some(
        ({ value }) => value.kind === "instructionList" && value.ids.some((id) => ids.has(id) && !before.has(id)),
      ),
    );
    if (!step) return [];
    return [
      {
        instructionId: step.instructionId,
        track: node.field,
        threshold: node.threshold,
        fields: new Set(ops.flatMap((op) => (op.kind === "setField" || op.kind === "appendToList" ? [op.field] : []))),
        unlocks: [...ids]
          .flatMap((id) => definition.conditionalInstructions?.[id] ?? [])
          .filter((each) => !each.unprinted),
      },
    ];
  });
}

/** Which side of the node each switched-on instruction is printed on (MC27 p. 22): its reward or its penalty. */
const UNLOCK_TONE: Readonly<Record<string, CampaignMarkTone>> = {
  "sm.rep.node1.penalty": "harm",
  "sm.rep.node5.reward": "help",
  "sm.rep.node5.penalty": "harm",
  "sm.rep.node9.penalty": "harm",
  "sm.rep.node13.reward": "help",
  "sm.rep.node17.reward": "help",
  "sm.rep.node17.penalty": "harm",
  "sm.rep.node21.reward": "help",
  "sm.rep.node25.reward": "help",
  "sm.rep.node25.penalty": "harm",
};

export const unlockTone = (instructionId: string): CampaignMarkTone => UNLOCK_TONE[instructionId] ?? "plain";
