/**
 * Sets a composed issue's game up off the main thread and answers with what is certain to be on the scenario's side
 * when setup ends (`engine/certain-setup.ts`), for the Briefing's "In play when you start" (`briefing/in-play.ts`).
 */
import { certainSetupCards, type SetupCard } from "../engine/certain-setup.js";
import type { SessionConfig } from "../engine/host.js";

export interface InPlayRequest {
  readonly id: number;
  readonly config: SessionConfig;
}

export interface InPlayResponse {
  readonly id: number;
  readonly cards: readonly SetupCard[];
}

interface WorkerGlobal {
  postMessage(message: InPlayResponse): void;
  onmessage: ((event: MessageEvent<InPlayRequest>) => void) | null;
}

const worker = self as unknown as WorkerGlobal;

worker.onmessage = ({ data: { id, config } }) => {
  let cards: readonly SetupCard[] = [];
  try {
    cards = certainSetupCards(config);
  } catch {
    // A setup that will not build or finish shows none.
  }
  worker.postMessage({ id, cards });
};
