/**
 * "In play when you start": the schemes and environments certain to be on the table once the composed issue is set up
 * (`engine/certain-setup.ts`, the engine's own setup, never a list of our own). Worked out in a worker, once for each
 * answer to what it depends on.
 */
import type { SetupCard } from "../../../engine/certain-setup.js";
import type { SessionConfig } from "../../../engine/host.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import type { InPlayRequest, InPlayResponse } from "../../../workers/in-play.worker.js";
import { easierStartIsOn } from "../../../view/campaign-easier-start-model.js";
import { setupVariantOn } from "../../../view/campaign-setup-variant-model.js";

export type InPlayDeal = (config: SessionConfig) => Promise<readonly SetupCard[]>;

/**
 * What the deal depends on beside the composed attempt: the setup variant and the easier start (a storage may keep the
 * attempt's object through both), the pack settings and the seats held here.
 */
export function inPlayKeyOf(record: CampaignRecord, epoch: number, held: string): string {
  return JSON.stringify([setupVariantOn(record), easierStartIsOn(record), epoch, held]);
}

/** One visit's readings: the last one asked for, and the promise of it while it is being dealt. */
export class InPlayReader {
  readonly #deal: InPlayDeal;
  #asked: { readonly attempt: object; readonly key: string; cards: readonly SetupCard[] | null } | null = null;

  constructor(deal: InPlayDeal = dealInWorker) {
    this.#deal = deal;
  }

  /**
   * The cards for this attempt under `key`, empty while they are being dealt. The first ask starts the deal, and
   * `arrived` is called once it has something new to draw.
   */
  cards(attempt: object, key: string, config: () => SessionConfig, arrived: () => void): readonly SetupCard[] {
    const asked = this.#asked;
    if (asked?.attempt === attempt && asked.key === key) return asked.cards ?? [];
    const next = { attempt, key, cards: null as readonly SetupCard[] | null };
    this.#asked = next;
    let dealt: Promise<readonly SetupCard[]>;
    try {
      dealt = this.#deal(config());
    } catch {
      dealt = Promise.resolve([]);
    }
    void dealt
      .catch(() => [])
      .then((cards) => {
        next.cards = cards;
        if (this.#asked === next && cards.length > 0) arrived();
      });
    return [];
  }
}

let worker: Worker | null = null;
let sent = 0;
const waiting = new Map<number, (cards: readonly SetupCard[]) => void>();

function dealInWorker(config: SessionConfig): Promise<readonly SetupCard[]> {
  if (typeof Worker === "undefined") return Promise.resolve([]);
  if (!worker) {
    worker = new Worker(new URL("../../../workers/in-play.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<InPlayResponse>) => {
      waiting.get(data.id)?.(data.cards);
      waiting.delete(data.id);
    };
    worker.onerror = () => {
      for (const answer of waiting.values()) answer([]);
      waiting.clear();
      worker?.terminate();
      worker = null;
    };
  }
  const id = ++sent;
  return new Promise((resolve) => {
    waiting.set(id, resolve);
    worker!.postMessage({ id, config } satisfies InPlayRequest);
  });
}
