/**
 * How a view model asks what a command would do (the engine's `preview`): synchronously, getting the answer, "not
 * known yet" (null) or "there is none to show" (`PREVIEW_UNAVAILABLE`). In the app the preview service (`engine/preview-service.ts`) answers, working each outcome out off
 * the main thread and telling the scenes when answers arrive: one probe is a whole `applyCommand`, and a handful of
 * targets asked in one draw froze a phone for more than a second. With no service installed (tests, headless tools) the
 * engine is asked there and then.
 */
import {
  playPayment,
  preview,
  type Command,
  type EngineDeps,
  type GameState,
  type OutcomePreview,
  type PlayPayment,
  type PlayPaymentQuestion,
  type PreviewAnswers,
} from "@mc/engine";

/** Asking failed (or was given up on): the card is drawn with no outcome, and no room is held for one. */
export const PREVIEW_UNAVAILABLE = "unavailable";

export type PreviewAnswer = OutcomePreview | null | typeof PREVIEW_UNAVAILABLE;

/** `answers`: the target choices the command would park, answered ahead (`PreviewAnswers`). */
export type PreviewAsk = (
  state: GameState,
  command: Command,
  deps: EngineDeps,
  answers?: PreviewAnswers,
) => PreviewAnswer;

let source: PreviewAsk = preview;

export const askPreview: PreviewAsk = (state, command, deps, answers) => source(state, command, deps, answers);

/** The app's service takes over the answers; no argument puts the engine's own back (tests). */
export function setPreviewSource(next: PreviewAsk = preview): void {
  source = next;
}

/** How a view model asks what a play may be paid with (the engine's `playPayment`), the same way. */
export type PaymentReadAsk = (
  state: GameState,
  question: PlayPaymentQuestion,
  deps: EngineDeps,
) => PlayPayment | null | typeof PREVIEW_UNAVAILABLE;

const readHere: PaymentReadAsk = (state, question, deps) => playPayment(state, deps, question);
let paymentSource = readHere;

export const askPlayPayment: PaymentReadAsk = (state, question, deps) => paymentSource(state, question, deps);

export function setPaymentSource(next: PaymentReadAsk = readHere): void {
  paymentSource = next;
}

/** What stands where an outcome will be, until it is known. */
export const PREVIEW_PENDING = "…";
