/**
 * The live-room worker's side of the campaign preflight (#884, docs/host-migration.md 2.14). The check needs the app's campaign
 * store and packs, which only the main thread has, so the worker asks main (`room-campaign-preflight`) and waits for the
 * answer (`room-campaign-preflight-result`). A missing answer is an error after `timeoutMs`, which the controller reads as a
 * refusal (`campaign-check`), so a claim never hangs. Pure: the post and the timers are injected.
 */
import type { HandoverCheck } from "./campaign-handover.js";
import type { RoomState } from "./room-state.js";

/**
 * Below the room's collect window (`HOST_COLLECT_MS`, 3 s): a collect-mode offer that waits longer than that for the check
 * has lapsed anyway. The controller starts the check when the offer arrives, so main's lazy import and storage reads overlap
 * the mirror's catch-up. A first-ever check on a slow device can still outlast the window, and that offer then lapses
 * (the next one finds the module loaded and the answer fast).
 */
export const CAMPAIGN_PREFLIGHT_TIMEOUT_MS = 2500;

interface Timers {
  readonly setTimer: (run: () => void, ms: number) => unknown;
  readonly clearTimer: (handle: unknown) => void;
}

export class CampaignPreflightBridge {
  #next = 0;
  readonly #pending = new Map<
    number,
    { resolve: (check: HandoverCheck | null) => void; reject: (error: Error) => void; timer: unknown }
  >();

  constructor(
    private readonly post: (request: { readonly id: number; readonly state: RoomState }) => void,
    private readonly timers: Timers = {
      setTimer: (run, ms) => setTimeout(run, ms),
      clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    },
    private readonly timeoutMs = CAMPAIGN_PREFLIGHT_TIMEOUT_MS,
  ) {}

  request(state: RoomState): Promise<HandoverCheck | null> {
    // Only a campaign room needs main at all; any other answers null here, with no round trip.
    if (!state.settings?.campaign?.runId) return Promise.resolve(null);
    const id = ++this.#next;
    return new Promise((resolve, reject) => {
      const timer = this.timers.setTimer(() => {
        this.#pending.delete(id);
        reject(new Error("campaign preflight timed out"));
      }, this.timeoutMs);
      this.#pending.set(id, { resolve, reject, timer });
      this.post({ id, state });
    });
  }

  /** Main's answer; one that came after its timeout, or twice, is ignored. */
  answer(id: number, check: HandoverCheck | null): void {
    const entry = this.#pending.get(id);
    if (!entry) return;
    this.#pending.delete(id);
    this.timers.clearTimer(entry.timer);
    entry.resolve(check);
  }
}
