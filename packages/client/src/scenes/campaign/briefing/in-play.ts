/**
 * "In play when you start": the schemes and environments certain to be on the table once the composed issue is set up
 * (`engine/certain-setup.ts`, the engine's own setup, never a list of our own). Worked out in a worker the visit owns,
 * once for each answer to what it depends on.
 */
import type { SetupCard } from "../../../engine/certain-setup.js";
import type { SessionConfig } from "../../../engine/host.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import type { InPlayRequest, InPlayResponse } from "../../../workers/in-play.worker.js";
import { easierStartIsOn } from "../../../view/campaign-easier-start-model.js";
import { setupVariantOn } from "../../../view/campaign-setup-variant-model.js";

/** The part of `Worker` used, so a test can stand in for it. */
export interface InPlayWorkerLike {
  postMessage(message: InPlayRequest): void;
  onmessage: ((event: { readonly data: InPlayResponse }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  terminate(): void;
}

/** The app's worker, or null where workers are unavailable. */
function spawnInPlayWorker(): InPlayWorkerLike | null {
  if (typeof Worker === "undefined") return null;
  try {
    return new Worker(new URL("../../../workers/in-play.worker.ts", import.meta.url), {
      type: "module",
      name: "mc-in-play",
    }) as unknown as InPlayWorkerLike;
  } catch {
    return null;
  }
}

/**
 * What the deal depends on beside the composed attempt: the setup variant and the easier start (a storage may keep the
 * attempt's object through both), the pack settings and the seats held here.
 */
export function inPlayKeyOf(record: CampaignRecord, epoch: number, held: string): string {
  return JSON.stringify([setupVariantOn(record), easierStartIsOn(record), epoch, held]);
}

/**
 * One visit's readings: the last one asked for, and the worker dealing it. A deal cannot be called off inside a running
 * worker, so a newer ask ends a busy one and starts another; an idle one is used again until the visit ends.
 */
export class InPlayReader {
  readonly #spawn: () => InPlayWorkerLike | null;
  #asked: { readonly attempt: object; readonly key: string; cards: readonly SetupCard[] } | null = null;
  #worker: InPlayWorkerLike | null = null;
  #dealing = false;
  #sent = 0;
  #closed = false;

  constructor(spawn: () => InPlayWorkerLike | null = spawnInPlayWorker) {
    this.#spawn = spawn;
  }

  /**
   * The cards for this attempt under `key`, empty while they are being dealt. The first ask starts the deal, and
   * `arrived` is called once it has something new to draw.
   */
  cards(attempt: object, key: string, config: () => SessionConfig, arrived: () => void): readonly SetupCard[] {
    if (this.#closed) return [];
    const asked = this.#asked;
    if (asked?.attempt === attempt && asked.key === key) return asked.cards;
    const next = { attempt, key, cards: [] as readonly SetupCard[] };
    this.#asked = next;
    if (this.#dealing) this.#end();
    try {
      this.#deal(config(), (cards) => {
        next.cards = cards;
        if (cards.length > 0) arrived();
      });
    } catch {
      this.#end();
    }
    return [];
  }

  /** The visit is over: the worker ends, and nothing more is dealt or drawn. */
  destroy(): void {
    this.#closed = true;
    this.#end();
  }

  #deal(config: SessionConfig, done: (cards: readonly SetupCard[]) => void): void {
    this.#worker ??= this.#spawn();
    const worker = this.#worker;
    if (!worker) return;
    const id = ++this.#sent;
    worker.onmessage = ({ data }) => {
      if (this.#worker !== worker || data.id !== id) return;
      this.#dealing = false;
      done(data.cards);
    };
    // A worker that failed shows no cards for this attempt; an ask for another one starts a fresh worker.
    worker.onerror = () => {
      if (this.#worker === worker) this.#end();
    };
    this.#dealing = true;
    worker.postMessage({ id, config });
  }

  #end(): void {
    this.#worker?.terminate();
    this.#worker = null;
    this.#dealing = false;
  }
}
