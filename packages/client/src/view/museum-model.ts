/**
 * The Collector's museum on the table (#1682): which games have it, each card's exhibit number and label, the count in
 * plain words, and how strong the alarm light is. Flavor only: it reads the game and never feeds back into it. Pure;
 * `scenes/board/scenery/museum-mount.ts` and `ui/exhibit-case.ts` draw it.
 */
import { getInstance, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { t, tPlural } from "../i18n/translate.js";
import type { Rect } from "./layout.js";
import { playerName } from "./names.js";
import { pileCellView } from "./pile-cell.js";
import { COLLECTION_AREA } from "./table-changes.js";

const MUSEUM_SCENARIOS: readonly string[] = ["infiltrate-the-museum", "escape-the-museum"];
const ALARM_SCENARIO = "escape-the-museum";

/** Whether this game is played in the museum: the campaign's two battles and one-off games of the same scenarios. */
export const inMuseum = (scenarioId: string | undefined): boolean =>
  scenarioId !== undefined && MUSEUM_SCENARIOS.includes(scenarioId);

export const hasAlarm = (scenarioId: string | undefined): boolean => scenarioId === ALARM_SCENARIO;

/** The cards `events` put into The Collection, in order. */
export function exhibitArrivals(events: readonly GameEvent[]): InstanceId[] {
  return events.flatMap((event) =>
    event.type === "cardMoved" && event.to.kind === "scenarioArea" && event.to.name === COLLECTION_AREA
      ? [event.instanceId]
      : [],
  );
}

/** The cards `events` took back out of The Collection, in order. */
export function exhibitReturns(events: readonly GameEvent[]): InstanceId[] {
  return events.flatMap((event) =>
    event.type === "cardMoved" && event.from.kind === "scenarioArea" && event.from.name === COLLECTION_AREA
      ? [event.instanceId]
      : [],
  );
}

/** The parts of the session state the game's event log is read from. */
export interface LogSource {
  readonly version: number;
  readonly creationEvents: readonly GameEvent[] | null;
  readonly commandTrail: readonly { readonly events: readonly GameEvent[] }[];
  readonly lastEvents: readonly GameEvent[];
  readonly resumedHistory: readonly GameEvent[];
}

/**
 * Every event of the game being played, from its creation: what the store keeps, which Undo (`rewindTo`) already cuts
 * back. The store takes a new command into the trail just after publishing it, so until then its events are the last
 * ones. A replay keeps no trail (`replayLogAfter`).
 */
export function liveLog(source: LogSource): readonly GameEvent[] {
  const { version, commandTrail, lastEvents, resumedHistory } = source;
  // Short by more than the command just published: only a whole history can stand for it.
  if (commandTrail.length < version - 1 && resumedHistory.length > 0) return resumedHistory;
  const creation = source.creationEvents ?? (version === 0 ? lastEvents : []);
  const commands = commandTrail.slice(0, version).flatMap((entry) => entry.events);
  return [...creation, ...commands, ...(commandTrail.length < version ? lastEvents : [])];
}

/** A replay's log up to the table on screen: a seek brings it whole, a step adds its own events. */
export interface ReplayLog {
  readonly version: number;
  readonly events: readonly GameEvent[];
}

export function replayLogAfter(
  kept: ReplayLog | null,
  update: Pick<LogSource, "version" | "lastEvents" | "resumedHistory">,
): ReplayLog {
  const { version, lastEvents, resumedHistory } = update;
  if (resumedHistory.length > 0) return { version, events: resumedHistory };
  if (kept?.version === version) return kept;
  return { version, events: [...(kept?.events ?? []), ...lastEvents] };
}

/**
 * Each card's exhibit number: its place in the order cards went on display, so it keeps it when others leave. A card
 * that comes back is a new accession. Cards on display that no event tells of (a staged state) were there first, in
 * the order of `shown` (the area's own: oldest first).
 */
export function exhibitNumbers(
  log: readonly GameEvent[],
  shown: readonly InstanceId[],
): (instanceId: InstanceId) => number | null {
  const arrivals = exhibitArrivals(log);
  const told = new Set(arrivals);
  const book = [...shown.filter((id) => !told.has(id)), ...arrivals];
  const last = new Map(book.map((id, index) => [id, index + 1]));
  return (instanceId) => last.get(instanceId) ?? null;
}

export interface ExhibitLabel {
  /** "Exhibit No. 7"; null for a card the book has no number for. */
  readonly number: string | null;
  readonly name: string;
  /** "On loan from Groot" or "An encounter card"; null for a facedown card, which names nothing. */
  readonly loan: string | null;
  /** Whose card it is, for the mark drawn beside the words. */
  readonly source: "player" | "encounter" | "facedown";
}

export function exhibitLabel(state: GameState, id: InstanceId, number: number | null): ExhibitLabel {
  const instance = getInstance(state, id);
  const numbered = number === null ? null : t("museum.exhibit", { n: number });
  if (!instance || instance.faceup === false)
    return { number: numbered, name: t("lossCallout.facedownCard"), loan: null, source: "facedown" };
  const name = pileCellView(state, id).name;
  return instance.ownerId === null
    ? { number: numbered, name, loan: t("museum.encounter"), source: "encounter" }
    : {
        number: numbered,
        name,
        loan: t("museum.onLoan", { hero: playerName(state, instance.ownerId) }),
        source: "player",
      };
}

/** The gallery's line about the count: against the number that loses, where the scheme sets one. */
export function exhibitCountLine(count: number, limit: number | null): string {
  return limit === null ? tPlural("museum.count", count, {}) : t("museum.countLimit", { count, limit });
}

/** What the pile view needs to show The Collection as a gallery. */
export interface ExhibitGallery {
  readonly labels: Readonly<Record<string, ExhibitLabel>>;
  readonly countLine: string;
}

export interface MuseumLight {
  readonly tone: "alarm" | "day";
  readonly alpha: number;
}

/** The light at main scheme stage `stageIndex` of `stageCount`: red, stronger each stage, and daylight at the last. */
export function museumLight(stageIndex: number, stageCount: number): MuseumLight {
  if (stageIndex >= stageCount - 1) return { tone: "day", alpha: 0.2 };
  return { tone: "alarm", alpha: Math.min(0.8, 0.45 + 0.2 * stageIndex) };
}

/** How long the alarm's opening takes: the light's one rise, then its one settling. Each is over a second long. */
export const ALARM_RISE_MS = 1600;
export const ALARM_SETTLE_MS = 1800;
export const ALARM_OPENING_MS = ALARM_RISE_MS + ALARM_SETTLE_MS;

/**
 * The opening at `elapsed`: how far the sweep has crossed and how strong the light is. One slow rise past the stage's
 * level and one slow settling to it, never a flash. Under reduced motion there is no opening, only the level.
 */
export function alarmOpening(
  elapsed: number,
  level: number,
  reduced: boolean,
): { readonly sweep: number; readonly alpha: number } {
  if (reduced || elapsed >= ALARM_OPENING_MS) return { sweep: 1, alpha: level };
  const peak = 0.9;
  if (elapsed < ALARM_RISE_MS) {
    const rise = Math.max(0, elapsed / ALARM_RISE_MS);
    return { sweep: rise, alpha: peak * rise };
  }
  return { sweep: 1, alpha: peak + (level - peak) * ((elapsed - ALARM_RISE_MS) / ALARM_SETTLE_MS) };
}

/** A footprint the returning card may take: its whole picture, label and lifted case. */
export interface Footprint {
  readonly width: number;
  readonly height: number;
}

const SPOT_STEP = 8;

/**
 * Where a returning card stands: the first of `sizes` (best first) with a spot in `viewport` that covers none of the
 * `taken` rects, at the spot nearest `anchor` (The Collection's pile). Null when no size fits anywhere.
 */
export function returnSpot<Size extends Footprint>(input: {
  readonly viewport: Rect;
  readonly anchor: Rect;
  readonly sizes: readonly Size[];
  readonly taken: readonly Rect[];
}): { readonly rect: Rect; readonly size: Size } | null {
  const { viewport, anchor, sizes, taken } = input;
  const middle = { x: anchor.x + anchor.width / 2, y: anchor.y + anchor.height / 2 };
  for (const size of sizes) {
    const { width, height } = size;
    let best: Rect | null = null;
    let near = Infinity;
    for (let y = viewport.y; y + height <= viewport.y + viewport.height; y += SPOT_STEP) {
      for (let x = viewport.x; x + width <= viewport.x + viewport.width; x += SPOT_STEP) {
        const distance = Math.hypot(x + width / 2 - middle.x, y + height / 2 - middle.y);
        if (distance >= near) continue;
        const covers = taken.some(
          (other) =>
            x < other.x + other.width && other.x < x + width && y < other.y + other.height && other.y < y + height,
        );
        if (covers) continue;
        near = distance;
        best = { x, y, width, height };
      }
    }
    if (best) return { rect: best, size };
  }
  return null;
}
