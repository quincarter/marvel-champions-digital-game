/**
 * The Collector's museum on the table (#1682): which games have it, each card's exhibit number and label, the count in
 * plain words, and how strong the alarm light is. Flavor only: it reads the game and never feeds back into it. Pure;
 * `scenes/board/museum-mount.ts` and `ui/exhibit-case.ts` draw it.
 */
import { getInstance, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { t, tPlural } from "../i18n/translate.js";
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

/**
 * The museum's accession book: each card that goes on display takes the next number, and keeps it when others leave.
 * A card that comes back is a new accession. An undo strikes out what it takes back; a resumed game is read again from
 * its history, so the numbers are the same as before.
 */
export class ExhibitLedger {
  #game: string | null = null;
  #version = 0;
  #history: readonly GameEvent[] | null = null;
  #entries: { readonly instanceId: InstanceId; readonly version: number }[] = [];

  observe(update: {
    readonly game: string;
    readonly version: number;
    readonly events: readonly GameEvent[];
    readonly history: readonly GameEvent[];
    /** The cards in The Collection now. One no event told of (a staged state) takes the next number. */
    readonly shown: readonly InstanceId[];
  }): void {
    const { game, version, events, history, shown } = update;
    if (game !== this.#game) {
      this.#game = game;
      this.#version = 0;
      this.#history = null;
      this.#entries = [];
    }
    const add = (ids: readonly InstanceId[]): void => {
      for (const instanceId of ids) this.#entries.push({ instanceId, version });
    };
    if (history.length > 0 && history !== this.#history) {
      this.#history = history;
      this.#entries = [];
      add(exhibitArrivals(history));
    } else if (version < this.#version) {
      this.#entries = this.#entries.filter((entry) => entry.version <= version);
    } else if (version > this.#version) add(exhibitArrivals(events));
    this.#version = version;
    add(shown.filter((id) => this.numberOf(id) === null));
  }

  numberOf(instanceId: InstanceId): number | null {
    const index = this.#entries.map((entry) => entry.instanceId).lastIndexOf(instanceId);
    return index < 0 ? null : index + 1;
  }
}

export interface ExhibitLabel {
  /** "Exhibit No. 7"; null for a card the book has no number for. */
  readonly number: string | null;
  readonly name: string;
  /** "On loan from Groot" or "Found in the encounter deck"; null for a facedown card, which names nothing. */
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
