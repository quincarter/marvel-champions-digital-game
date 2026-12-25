/**
 * What the campaign map (#1688) knows of a run: the state of each place, where the crew is, and what each place remembers.
 * Pure, over the Run's own model and the log. Nothing here decides what may be played or when the Market opens: `marketOpen`
 * is the campaign runner's answer (its very next question is the Market's), null when it could not be asked.
 */
import type { CampaignAttempt, CampaignDefinition, CampaignHistoryEntry, CampaignLog, LogValue } from "@mc/engine";
import type {
  CampaignMap,
  MapIssueSpec,
  MapMarketSpec,
  MapMemorySpec,
  MapPlaceSpec,
} from "../campaign/maps/campaign-map.js";
import { walletFieldsOf, type WalletFields } from "./campaign-dossier-model.js";
import { resolvedWritesOf, type LogWriteGroup } from "./campaign-log-deltas.js";
import type { CampaignRunModel, RunIssueRow } from "./campaign-run-model.js";

export type MapMarketState =
  /** The runner is asking the Market's questions now. */
  | "open"
  /** This visit is over: the issue after it is composed or played. */
  | "passed"
  /** The issue before it is not won yet. */
  | "later"
  /** The crew is here, and the runner has nothing to ask (no units to spend). */
  | "shut"
  /** The crew is here, and the runner's next question could not be read. */
  | "unknown";

export interface MapSeatUnits {
  readonly seatNumber: number;
  readonly units: number;
}

export interface MapMemory {
  readonly spec: MapMemorySpec;
  readonly count: number;
  readonly cardIds: readonly string[];
}

export interface MapIssuePlace {
  readonly kind: "issue";
  readonly spec: MapIssueSpec;
  readonly id: string;
  readonly row: RunIssueRow;
  /**
   * Failed, only where they choose the order: by its marks without a win here, or "turned" from a win by a later loss
   * (Fear No Evil's Kingpin in Expert, MC60 p. 23).
   */
  readonly failed: "marks" | "turned" | null;
  /**
   * Still to be chosen: one of several, the last one left, or one that waits because the team is on another case. Null
   * once it is chosen or settled, and wherever the order is printed.
   */
  readonly pick: "any" | "last" | "waits" | null;
  /** Marks against it, and how many make it fail; null where nothing is marked. */
  readonly marks: { readonly count: number; readonly of: number } | null;
  /** A game was played here. */
  readonly played: boolean;
  /** Times this issue was lost: before it was won, or so far. */
  readonly losses: number;
  /** Units its win paid each seat. */
  readonly earned: readonly MapSeatUnits[];
  readonly memories: readonly MapMemory[];
}

export interface MapMarketPlace {
  readonly kind: "market";
  readonly spec: MapMarketSpec;
  readonly id: string;
  readonly state: MapMarketState;
  /** The number of the issue it comes before. */
  readonly before: number;
  readonly bought: readonly { readonly seatNumber: number; readonly cardId: string }[];
  /** What each seat has to spend; only while it is open. */
  readonly wallets: readonly MapSeatUnits[];
}

export type MapPlace = MapIssuePlace | MapMarketPlace;

export interface CampaignMapModel {
  /** In the map's own order; where the players choose it, in the order they went, then the rest. */
  readonly places: readonly MapPlace[];
  /** The place the crew is at: -1 where they have chosen none yet. */
  readonly here: number;
  /** The players choose the order. */
  readonly anyOrder: boolean;
}

export const mapPlaceIdOf = (spec: MapPlaceSpec): string =>
  spec.kind === "issue" ? spec.nodeId : `market-${spec.before}`;

type MapLog = Pick<CampaignLog, "seats" | "history" | "status" | "attempt" | "position">;

/** How much a write was: a number, the options it struck, or the counters on the cards whose state it recorded. */
function amountOf(value: LogValue): number {
  if (value.kind === "number") return value.value;
  if (value.kind === "strikeList") return value.struck.length;
  if (value.kind !== "cardState") return 0;
  const counters = Object.values(value.cards).flatMap((card) => Object.values(card.counters));
  return counters.reduce((sum, count) => sum + count, 0);
}

/** The cards a recorded state shows on their other face. */
function turnedIn(value: LogValue | undefined): readonly string[] {
  if (value?.kind !== "cardState") return [];
  return Object.entries(value.cards).flatMap(([id, card]) => (card.face !== undefined && card.face !== id ? [id] : []));
}

function cardsOf(value: LogValue): readonly string[] {
  if (value.kind === "cardList") return value.cardIds;
  // An empty name is the engine's "nobody" (no identity held the Power Stone).
  return value.kind === "cardRef" && value.cardId !== "" ? [value.cardId] : [];
}

/** What a won issue wrote in the log: by its setup, and by its Victory instructions. */
function writesOf(
  definition: CampaignDefinition,
  entry: CampaignHistoryEntry,
): { readonly setup: readonly LogWriteGroup[]; readonly victory: readonly LogWriteGroup[] } {
  const node = definition.graph.nodes.find((candidate) => candidate.id === entry.nodeId);
  const victory = new Set(
    [...(node?.victory ?? []), ...(definition.everyNodeVictory ?? [])].map((instruction) => instruction.id),
  );
  const writes = resolvedWritesOf(entry);
  return {
    setup: writes.filter((write) => !victory.has(write.step.instructionId)),
    victory: writes.filter((write) => victory.has(write.step.instructionId)),
  };
}

function memoriesOf(
  specs: readonly MapMemorySpec[],
  won: CampaignHistoryEntry | undefined,
  { setup, victory }: ReturnType<typeof writesOf>,
): readonly MapMemory[] {
  const wasOf = (field: string): boolean => {
    const before = won?.logBefore.shared[field];
    return before?.kind === "flag" && before.value;
  };
  return specs.flatMap((spec): readonly MapMemory[] => {
    const mine = (spec.from === "setup" ? setup : victory).filter((write) => write.field === spec.field);
    if (spec.is !== undefined) {
      if (spec.was !== undefined && wasOf(spec.field) !== spec.was) return [];
      // Each player's own last answer, or the one they share.
      const answers = new Map(mine.map((write) => [write.seatNumber, write.value]));
      const count = [...answers.values()].filter((value) => value.kind === "flag" && value.value === spec.is).length;
      return count > 0 ? [{ spec, count, cardIds: [] }] : [];
    }
    if (spec.option !== undefined) {
      const last = mine.at(-1)?.value;
      return last?.kind === "choice" && last.option === spec.option ? [{ spec, count: 1, cardIds: [] }] : [];
    }
    if (spec.turnedSince !== undefined) {
      const before = turnedIn(won?.logBefore.shared[spec.turnedSince]);
      const cardIds = turnedIn(mine.at(-1)?.value).filter((id) => !before.includes(id));
      return cardIds.length > 0 ? [{ spec, count: cardIds.length, cardIds }] : [];
    }
    const recorded = mine.flatMap((write) => cardsOf(write.value));
    const cardIds = spec.distinct ? [...new Set(recorded)] : recorded;
    const count = cardIds.length > 0 ? cardIds.length : mine.reduce((sum, write) => sum + amountOf(write.value), 0);
    return count > 0 ? [{ spec, count, cardIds }] : [];
  });
}

function earnedOf(
  seats: CampaignLog["seats"],
  wallet: WalletFields | null,
  writes: readonly LogWriteGroup[],
): readonly MapSeatUnits[] {
  if (!wallet) return [];
  return seats
    .map(({ seatNumber }) => ({
      seatNumber,
      units: writes
        .filter((write) => write.field === wallet.currencyField && write.seatNumber === seatNumber)
        .reduce((sum, write) => sum + amountOf(write.value), 0),
    }))
    .filter((seat) => seat.units > 0);
}

/** What was bought on the visit before `nodeId`: read from the attempt in hand, else from the issue's last game. */
function boughtOf(log: MapLog, nodeId: string, wallet: WalletFields | null): MapMarketPlace["bought"] {
  const trip: CampaignAttempt | CampaignHistoryEntry | undefined =
    log.attempt?.nodeId === nodeId ? log.attempt : [...log.history].reverse().find((entry) => entry.nodeId === nodeId);
  if (!wallet || !trip) return [];
  return resolvedWritesOf(trip, (field) => field === wallet.cardListField).flatMap((write) =>
    write.seatNumber === null ? [] : cardsOf(write.value).map((cardId) => ({ seatNumber: write.seatNumber!, cardId })),
  );
}

export function campaignMapModelOf(
  map: CampaignMap,
  run: CampaignRunModel,
  log: MapLog,
  definition: CampaignDefinition,
  marketOpen: boolean | null,
): CampaignMapModel {
  const wallet = walletFieldsOf(definition);
  const rowOf = (nodeId: string): RunIssueRow | undefined => run.issues.find((issue) => issue.nodeId === nodeId);

  const marketOf = (spec: MapMarketSpec, row: RunIssueRow): MapMarketPlace => {
    const reached = row.status === "current" || row.status === "finished";
    const state: MapMarketState = !reached
      ? "later"
      : row.status === "finished" || log.attempt?.nodeId === spec.before
        ? "passed"
        : marketOpen
          ? "open"
          : marketOpen === null
            ? "unknown"
            : "shut";
    return {
      kind: "market",
      spec,
      id: mapPlaceIdOf(spec),
      state,
      before: row.number,
      bought: state === "passed" ? boughtOf(log, spec.before, wallet) : [],
      wallets:
        state === "open" && wallet
          ? log.seats.map((seat) => ({
              seatNumber: seat.seatNumber,
              units: amountOf(seat.fields[wallet.currencyField] ?? { kind: "number", value: 0 }),
            }))
          : [],
    };
  };

  const { graph } = definition;
  const anyOrder = graph.kind === "choice";
  const marksToFail = graph.kind === "choice" ? graph.progressToFail : undefined;
  // The route takes the settled cases in the order they are numbered, then those lost and still open, and ends at the
  // one in hand.
  const visited = [...new Set(log.history.map((entry) => entry.nodeId as string).reverse())].reverse();
  const settled = Object.keys(log.position.resolved).filter((id) => visited.includes(id));
  const at = log.attempt?.nodeId ?? visited.at(-1);
  const played = [...settled, ...visited.filter((id) => !settled.includes(id))].filter(
    (id) => id !== log.attempt?.nodeId,
  );
  if (log.attempt) played.push(log.attempt.nodeId);
  const turn = (spec: MapPlaceSpec): number => {
    const id = spec.kind === "issue" ? spec.nodeId : spec.before;
    const taken = played.indexOf(id);
    return taken >= 0 ? taken : played.length + run.issues.findIndex((issue) => issue.nodeId === id);
  };
  // The finale is never chosen: it is simply next.
  const pickable = run.issues.filter((issue) => issue.status === "open" && issue.number === 0).length;
  const pick = log.attempt ? "waits" : pickable > 1 ? "any" : "last";
  const specs = anyOrder ? [...map.places].sort((a, b) => turn(a) - turn(b)) : map.places;
  const places = specs.flatMap((spec): readonly MapPlace[] => {
    const row = rowOf(spec.kind === "issue" ? spec.nodeId : spec.before);
    if (!row) return [];
    if (spec.kind === "market") return [marketOf(spec, row)];
    const games = log.history.filter((entry) => entry.nodeId === spec.nodeId);
    const won = games.find((entry) => entry.outcome === "won");
    const writes = won ? writesOf(definition, won) : { setup: [], victory: [] };
    const last = row.number === run.issues.length;
    const failed = !anyOrder || log.position.resolved[spec.nodeId] !== "failed" ? null : won ? "turned" : "marks";
    const marked = log.position.progress[spec.nodeId] ?? 0;
    return [
      {
        kind: "issue",
        spec,
        id: mapPlaceIdOf(spec),
        row,
        failed,
        pick: row.status === "open" && row.number === 0 ? pick : null,
        marks: marksToFail !== undefined && marked > 0 ? { count: marked, of: marksToFail } : null,
        played: games.length > 0,
        losses: games.filter((entry) => entry.outcome !== "won").length,
        earned: earnedOf(log.seats, wallet, writes.victory),
        // What a win brought is gone once its case has turned to Failed.
        memories: memoriesOf(
          map.memories.filter((memory) => !(last && memory.from === "setup") && !(failed && memory.ends === "failed")),
          won,
          writes,
        ),
      },
    ];
  });

  // The last place played is where the crew still is until they have chosen the next.
  if (anyOrder) return { places, here: places.findIndex((place) => place.id === at), anyOrder };

  const open = places.findIndex((place) => place.kind === "market" && place.state === "open");
  const current = places.findIndex((place) => place.kind === "issue" && place.row.status === "current");
  // A run that has ended stays where its last game was.
  const last = places.reduce(
    (found, place, index) => (place.kind === "issue" && place.row.status === "finished" ? index : found),
    -1,
  );
  return { places, here: open >= 0 ? open : Math.max(current >= 0 ? current : last, 0), anyOrder };
}
