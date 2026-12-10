/**
 * A guest's pending between-scenarios requests (docs/online-campaigns.md section 5.3): each `campaign-answer`, `-edit` or
 * `-mark` carries a fresh integer `ref`, and the host's `campaign-result` echoes it. This tracker hands out the refs and turns
 * the matching result (or the end of the wait) into the promise the page awaits. Plain logic: the clock is injected.
 */
import type { CampaignRefusal, CampaignResultMsg } from "./campaign-between-types.js";

/** How long a request waits for the host's answer before it counts as unanswered. */
export const CAMPAIGN_REQUEST_TIMEOUT_MS = 15_000;

/**
 * What became of a request: accepted, refused by the host (`refused` and its `reason` line), or never answered
 * (`timeout`: the host did not reply in time; `unsent`: nothing was sent, the socket is not up or this is not a guest;
 * `dropped`: the room session ended while it waited).
 */
export type CampaignRequestOutcome =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly refused: CampaignRefusal | CampaignRoomRefusal | "timeout" | "unsent" | "dropped";
      readonly reason?: string;
    };

/** A refusal by the room itself (it never reached the host, and carries no `ref`): a seat not held, over the limit, or the run changed. */
export type CampaignRoomRefusal = "campaign" | "rate-limited" | "out-of-order" | "not-allowed";

export interface CampaignRequestTrackerDeps {
  readonly after: (ms: number, run: () => void) => () => void;
  readonly timeoutMs?: number;
}

interface Pending {
  readonly runId: string;
  readonly settle: (outcome: CampaignRequestOutcome) => void;
  readonly cancel: () => void;
}

export class CampaignRequestTracker {
  readonly #deps: CampaignRequestTrackerDeps;
  readonly #pending = new Map<number, Pending>();
  #next = 1;

  constructor(deps: CampaignRequestTrackerDeps) {
    this.#deps = deps;
  }

  /** How many requests wait for an answer. */
  get size(): number {
    return this.#pending.size;
  }

  /** A fresh `ref` and the promise its result settles. Call `send` with the ref; when it returns false the wait ends `unsent`. */
  start(runId: string, send: (ref: number) => boolean): Promise<CampaignRequestOutcome> {
    const ref = this.#next++;
    return new Promise((resolve) => {
      const settle = (outcome: CampaignRequestOutcome): void => {
        const entry = this.#pending.get(ref);
        if (!entry) return;
        this.#pending.delete(ref);
        entry.cancel();
        resolve(outcome);
      };
      const cancel = this.#deps.after(this.#deps.timeoutMs ?? CAMPAIGN_REQUEST_TIMEOUT_MS, () =>
        settle({ ok: false, refused: "timeout" }),
      );
      this.#pending.set(ref, { runId, settle, cancel });
      if (!send(ref)) settle({ ok: false, refused: "unsent" });
    });
  }

  /** The host's `campaign-result`: settles the request with that `ref` (false when none waits: late, or not ours). */
  result(msg: Pick<CampaignResultMsg, "runId" | "ref" | "refused" | "reason">): boolean {
    const entry = this.#pending.get(msg.ref);
    if (!entry || entry.runId !== msg.runId) return false;
    entry.settle(
      msg.refused === undefined
        ? { ok: true }
        : { ok: false, refused: msg.refused, ...(msg.reason === undefined ? {} : { reason: msg.reason }) },
    );
    return true;
  }

  /**
   * The room itself turned the request `ref` down (its `refused` message echoes the `ref`): that request settles with the
   * refusal rather than waiting out the timeout. False when no such request waits (a refusal with no `ref` is never this).
   */
  refuse(ref: number, refused: CampaignRoomRefusal): boolean {
    const entry = this.#pending.get(ref);
    if (!entry) return false;
    entry.settle({ ok: false, refused });
    return true;
  }

  /** Ends every wait (the room session is over): each request settles `dropped`. */
  clear(): void {
    for (const entry of [...this.#pending.values()]) entry.settle({ ok: false, refused: "dropped" });
  }
}
