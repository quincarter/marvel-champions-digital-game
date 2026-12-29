/**
 * The one place a preview, or what a play may be paid with, is worked out for the table (`view/previews.ts` is how view
 * models ask).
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
import { playPayment, preview, type GameState, type OutcomePreview, type PlayPayment } from "@mc/engine";
import {
  PREVIEW_UNAVAILABLE,
  setPaymentSource,
  setPreviewSource,
  type PaymentReadAsk,
  type PreviewAsk,
} from "../view/previews.js";
import type { EngineHost } from "./host.js";

/** The game on the table: the host that holds it, the state shown, and the host's command count for that state. */
export interface PreviewTable {
  readonly host: EngineHost;
  readonly state: GameState | null;
  readonly version: number;
}

type Answer = OutcomePreview | PlayPayment;

interface Question {
  readonly key: string;
  /** The host's own answer at `version`, or undefined for a host that cannot be asked. */
  readonly ofHost: (host: EngineHost, version: number) => Promise<Answer | null> | undefined;
  /** The same worked out on this thread. */
  readonly here: (state: GameState) => Answer;
}

export class PreviewService {
  readonly #table: () => PreviewTable;
  readonly #listeners = new Set<() => void>();
  /** The state the answers and the queue belong to. */
  #state: GameState | null = null;
  /** By question: the answer, null while asked, or unavailable when the host could not say. */
  readonly #answers = new Map<string, Answer | null | typeof PREVIEW_UNAVAILABLE>();
  #queue: Question[] = [];
  #asking = false;
  /** An answer has arrived that no listener has heard of. */
  #news = false;

  constructor(table: () => PreviewTable) {
    this.#table = table;
  }

  readonly ask: PreviewAsk = (state, command, deps, targets) =>
    this.#ask(state, {
      key: JSON.stringify(targets ? [command, targets] : command),
      ofHost: (host, version) => host.preview?.(command, version, targets),
      here: (table) => preview(table, command, deps, targets),
    }) as ReturnType<PreviewAsk>;

  readonly askPayment: PaymentReadAsk = (state, question, deps) =>
    this.#ask(state, {
      key: JSON.stringify(["payment", question]),
      ofHost: (host, version) => host.playPayment?.(question, version),
      here: (table) => playPayment(table, deps, question),
    }) as ReturnType<PaymentReadAsk>;

  #ask(state: GameState, question: Question): Answer | null | typeof PREVIEW_UNAVAILABLE {
    // Only the state on the table is asked about: the host holds no other.
    if (state !== this.#table().state) return null;
    this.#follow(state);
    const known = this.#answers.get(question.key);
    if (known !== undefined) return known;
    this.#answers.set(question.key, null);
    this.#queue.push(question);
    if (!this.#asking) void this.#pump();
    return null;
  }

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
      let answer: Answer | typeof PREVIEW_UNAVAILABLE = PREVIEW_UNAVAILABLE;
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

  #tell(): void {
    if (!this.#news) return;
    this.#news = false;
    for (const listener of [...this.#listeners]) listener();
  }

  async #answer(state: GameState, { ofHost, here }: Question): Promise<Answer | null> {
    const { host, version } = this.#table();
    const asked = ofHost(host, version);
    if (asked) return asked;
    await nextTask();
    return state === this.#table().state ? here(state) : null;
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
  setPaymentSource(service.askPayment);
  installed = service;
  return service;
}
