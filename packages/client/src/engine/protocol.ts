/**
 * The messages between the main thread and the engine worker.
 *
 * Every request carries an `id` the response echoes, so replies can arrive out
 * of order. The card pool travels once, on `started`; every later snapshot goes
 * without it. A resumed game answers with `started` too: to the main thread,
 * picking a game back up and starting one look the same.
 */

import type { ResumeRefusal } from "./resume-refusal.js";
import type {
  BasicPowerRef,
  Command,
  EngineError,
  EngineErrorCode,
  IllegalDeck,
  LegalActions,
  OutcomePreview,
  PreviewAnswers,
  PlayerId,
} from "@mc/engine";
import type { SaveMeta } from "./game-storage.js";
import type { RoomPlayRecord } from "./room-play.js";
import type { CardPool, FilledTargets, RewindOptions, SessionConfig, StateWithoutPool } from "./host.js";
import type { Snapshot } from "./session-core.js";
import type { PaymentState } from "../view/payment-model.js";
import type { JudgedPayment } from "../view/payment-verdict.js";
import type { PlayPayment, PlayPaymentQuestion } from "@mc/engine";

export type HostRequest =
  | { readonly kind: "start"; readonly id: number; readonly config: SessionConfig }
  | { readonly kind: "resume"; readonly id: number; readonly gameId: string }
  | { readonly kind: "dispatch"; readonly id: number; readonly command: Command }
  | {
      readonly kind: "rewindTo";
      readonly id: number;
      readonly commandCount: number;
      readonly options?: RewindOptions;
    }
  | { readonly kind: "legalActions"; readonly id: number; readonly playerId: PlayerId }
  | {
      readonly kind: "legalTargets";
      readonly id: number;
      readonly playerId: PlayerId;
      readonly actions: readonly BasicPowerRef[];
    }
  | { readonly kind: "judgePayment"; readonly id: number; readonly playerId: PlayerId; readonly payment: PaymentState }
  /** One command's outcome on the table at `version`; the client asks these one at a time. */
  | {
      readonly kind: "preview";
      readonly id: number;
      readonly command: Command;
      readonly version: number;
      readonly answers?: PreviewAnswers;
    }
  | {
      readonly kind: "playPayment";
      readonly id: number;
      readonly question: PlayPaymentQuestion;
      readonly version: number;
    }
  | { readonly kind: "save"; readonly id: number }
  | { readonly kind: "latestSave"; readonly id: number }
  /** Answered once every write queued so far has settled. */
  | { readonly kind: "flush"; readonly id: number }
  | { readonly kind: "activeSaves"; readonly id: number }
  | { readonly kind: "retireSave"; readonly id: number; readonly gameId: string }
  | { readonly kind: "deleteSaves"; readonly id: number; readonly gameIds: readonly string[] }
  | { readonly kind: "listSaves"; readonly id: number }
  | { readonly kind: "recordRoomPlay"; readonly id: number; readonly gameId: string; readonly roomPlay: RoomPlayRecord }
  | { readonly kind: "backfillSummaries"; readonly id: number; readonly ids?: readonly string[] }
  /** Fire and forget: the port the worker posts the Discord presence summary to (no reply). */
  | { readonly kind: "presencePort"; readonly id: 0; readonly port: MessagePort }
  /** Fire and forget: the port the worker streams the game to the live-room worker over, while watching is on. */
  | { readonly kind: "livePort"; readonly id: 0; readonly port: MessagePort };

/** A save as it crosses the boundary: the baseline state without its card pool. */
export interface SerializedSave {
  readonly initialState: StateWithoutPool;
  readonly commands: readonly Command[];
}

export type HostResponse =
  | { readonly kind: "started"; readonly id: number; readonly cardPool: CardPool; readonly snapshot: Snapshot }
  | {
      readonly kind: "dispatched";
      readonly id: number;
      readonly result:
        | { readonly ok: true; readonly snapshot: Snapshot }
        | { readonly ok: false; readonly error: EngineError };
    }
  | { readonly kind: "rewound"; readonly id: number; readonly snapshot: Snapshot }
  | { readonly kind: "legalActions"; readonly id: number; readonly actions: LegalActions }
  | { readonly kind: "legalTargets"; readonly id: number; readonly filled: FilledTargets }
  | { readonly kind: "paymentJudged"; readonly id: number; readonly judged: JudgedPayment }
  | { readonly kind: "previewed"; readonly id: number; readonly preview: OutcomePreview | null }
  | { readonly kind: "playPaymentRead"; readonly id: number; readonly read: PlayPayment | null }
  | { readonly kind: "save"; readonly id: number; readonly save: SerializedSave }
  | { readonly kind: "latestSave"; readonly id: number; readonly meta: SaveMeta | null }
  | { readonly kind: "flushed"; readonly id: number }
  | { readonly kind: "activeSaves"; readonly id: number; readonly saves: readonly SaveMeta[] }
  | { readonly kind: "retired"; readonly id: number }
  | { readonly kind: "deletedSaves"; readonly id: number; readonly deleted: number }
  | { readonly kind: "roomPlayRecorded"; readonly id: number }
  | { readonly kind: "listSaves"; readonly id: number; readonly saves: readonly SaveMeta[] }
  | { readonly kind: "backfilled"; readonly id: number; readonly written: number }
  /**
   * Unsolicited (`id` is 0): the worker's storage writes so far have committed. Device sync listens on the main thread,
   * where the worker's own change notifications never arrive; `round` says the command that was written ended a round or the game.
   */
  | { readonly kind: "saved"; readonly id: 0; readonly reason: "game" | "round" }
  /**
   * Unsolicited (`id` is 0): a seat holder's command in a lobby room was accepted and applied (issue #881), so the
   * host's own table moves with it. `command` is what was applied, for the store's trail.
   */
  | { readonly kind: "remoteDispatched"; readonly id: 0; readonly command: Command; readonly snapshot: Snapshot }
  /**
   * The worker threw: an invariant break, a bad setup, or a save that won't
   * replay. Surfaced, never swallowed. `code`/`illegalDecks` are present when
   * the throw was a `SetupError` (`session-core.ts`), so a `start`/`resume`
   * refusal keeps its engine error code across the worker boundary — plain
   * data, not the `SetupError` instance itself, since a class's own fields
   * don't reliably survive structured clone.
   */
  | {
      readonly kind: "failed";
      readonly id: number;
      readonly message: string;
      readonly code?: EngineErrorCode;
      readonly illegalDecks?: readonly IllegalDeck[];
      /** Set when `resume` left a game another build wrote untouched (`resume-refusal.ts`, #1523). */
      readonly resumeRefusal?: ResumeRefusal;
    };
