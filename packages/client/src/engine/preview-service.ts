/**
 * The one place a preview is worked out for the table (`view/previews.ts` is how view models ask).
 *
 * Answers are kept by game state and command until the state on the table changes. Questions go to the host one at a
 * time, so a command dispatched meanwhile waits behind at most one of them, never behind a queue. Listeners are told
 * once, when everything asked has been answered, and at once of a question that got no answer (one that timed out has
 * been long in coming, and others may be queued behind it); an answer for a state that has gone is dropped. A host with no
 * `preview` of its own (a replay) is answered here, one question a task, so frames still draw between them.
 *
 * The host previews on the same sealed state this thread holds (`sealForTable`), with the engine's own truncation rule,
 * so nothing hidden from the table today is shown by asking off the main thread.
 */
import { preview, type Command, type EngineDeps, type GameState, type OutcomePreview } from "@mc/engine";
import { PREVIEW_UNAVAILABLE, setPreviewSource, type PreviewAnswer, type PreviewAsk } from "../view/previews.js";
import { setOutcomesSource, type OutcomesAsk } from "../view/outcomes.js";
import { cardOutcomesOf, type CardOutcomes } from "./card-outcomes.js";
import type { EngineHost } from "./host.js";

/** The game on the table: the host that holds it, the state shown, and the host's command count for that state. */
export interface PreviewTable {
  readonly host: EngineHost;
  readonly state: GameState | null;
  readonly version: number;
}

interface Question {
  readonly key: string;
  readonly command: Command;
  readonly deps: EngineDeps;
  /** Set for a `cardOutcomes` question, else a `preview`. */
  readonly outcomes?: true;
}

export class PreviewService {
  readonly #table: () => PreviewTable;
  readonly #listeners = new Set<() => void>();
  /** The state the answers and the queue belong to. */
  #state: GameState | null = null;
  /** By command: the outcome, null while asked, or unavailable when the host could not say. */
  readonly #answers = new Map<string, PreviewAnswer>();
  readonly #outcomes = new Map<string, CardOutcomes | null>();
  #queue: Question[] = [];
  #asking = false;
  /** An answer has arrived that no listener has heard of. */
  #news = false;

  constructor(table: () => PreviewTable) {
    this.#table = table;
  }

  readonly ask: PreviewAsk = (state, command, deps) => {
    // Only the state on the table is previewed: the host holds no other.
    if (state !== this.#table().state) return null;
    this.#follow(state);
    const key = JSON.stringify(command);
    const known = this.#answers.get(key);
    if (known !== undefined) return known;
    this.#answers.set(key, null);
    this.#queue.push({ key, command, deps });
    if (!this.#asking) void this.#pump();
    return null;
  };

  /** `ask`'s twin for `cardOutcomesOf`: null while it is worked out (or once it has no answer). */
  readonly askOutcomes: OutcomesAsk = (state, command, deps) => {
    if (state !== this.#table().state) return null;
    this.#follow(state);
    const key = `outcomes:${JSON.stringify(command)}`;
    const known = this.#outcomes.get(key);
    if (known !== undefined) return known;
    this.#outcomes.set(key, null);
    this.#queue.push({ key, command, deps, outcomes: true });
    if (!this.#asking) void this.#pump();
    return null;
  };

  /** The game on the table ended: nothing of its last state is kept. */
  release(): void {
    this.#follow(null);
  }

  /** Told once per batch of answers, and of each question with none. */
  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** Forgets the last state's answers and questions once another is on the table. */
  #follow(state: GameState | null): void {
    if (state === this.#state) return;
    this.#state = state;
    this.#answers.clear();
    this.#outcomes.clear();
    this.#queue = [];
    this.#news = false;
  }

  async #pump(): Promise<void> {
    this.#asking = true;
    // Followed only while something is queued, so a released state is not taken up again.
    while (this.#queue.length > 0) {
      this.#follow(this.#table().state);
      const next = this.#queue.shift();
      if (!next) break;
      const asked = this.#state!;
      if (next.outcomes) {
        await this.#pumpOutcomes(asked, next);
        continue;
      }
      let answer: PreviewAnswer = PREVIEW_UNAVAILABLE;
      try {
        answer = (await this.#answer(asked, next)) ?? PREVIEW_UNAVAILABLE;
      } catch {
        // A preview is a courtesy: the target stays pressable with no words. Not asked again for this state.
      }
      if (asked === this.#table().state && asked === this.#state) {
        this.#answers.set(next.key, answer);
        this.#news = true;
        if (answer === PREVIEW_UNAVAILABLE) this.#tell();
      }
    }
    this.#asking = false;
    this.#tell();
  }

  /** A courtesy like a preview: no answer leaves its lines out, and is not asked again for this state. */
  async #pumpOutcomes(asked: GameState, { key, command, deps }: Question): Promise<void> {
    let outcomes: CardOutcomes | null = null;
    try {
      const { host, version } = this.#table();
      if (host.cardOutcomes) outcomes = await host.cardOutcomes(command, version);
      else {
        await nextTask();
        if (asked === this.#table().state) outcomes = cardOutcomesOf(asked, command, deps);
      }
    } catch {
      return;
    }
    if (outcomes && asked === this.#table().state && asked === this.#state) {
      this.#outcomes.set(key, outcomes);
      this.#news = true;
    }
  }

  #tell(): void {
    if (!this.#news) return;
    this.#news = false;
    for (const listener of [...this.#listeners]) listener();
  }

  async #answer(state: GameState, { command, deps }: Question): Promise<OutcomePreview | null> {
    const { host, version } = this.#table();
    if (host.preview) return host.preview(command, version);
    await nextTask();
    return state === this.#table().state ? preview(state, command, deps) : null;
  }
}

/** A turn of the event loop, so whatever is waiting (a frame, a press) goes first. */
export const nextTask = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const listeners = new Set<() => void>();

/** The scenes' feed: a batch of answers is in, draw again. Silent until a service is installed. */
export function onPreviewAnswers(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let installed: PreviewService | null = null;

/** The game screen is gone: the installed service keeps nothing of its state. */
export const releasePreviews = (): void => installed?.release();

/** Makes `askPreview` answer through a service over `table` (the app's session, `main.ts`). */
export function installPreviewService(table: () => PreviewTable): PreviewService {
  const service = new PreviewService(table);
  service.subscribe(() => {
    for (const listener of [...listeners]) listener();
  });
  setPreviewSource(service.ask);
  setOutcomesSource(service.askOutcomes);
  installed = service;
  return service;
}
