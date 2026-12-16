/**
 * The engine worker's `failed` reply for a throw (`protocol.ts`), as plain data: a `SetupError`'s code and seats, or a
 * `ResumeRefusalError`'s refusal (#1523), ride beside the message, since a class's own fields don't reliably survive
 * structured clone. `worker-host.ts` rebuilds the error from them.
 */
import type { HostResponse } from "./protocol.js";
import { ResumeRefusalError } from "./resume-refusal.js";
import { SetupError } from "./session-core.js";

export type FailedReply = Extract<HostResponse, { readonly kind: "failed" }>;

export function failedReplyOf(id: number, cause: unknown): FailedReply {
  const message = cause instanceof Error ? cause.message : String(cause);
  if (cause instanceof SetupError) {
    return {
      kind: "failed",
      id,
      message,
      code: cause.code,
      ...(cause.illegalDecks ? { illegalDecks: cause.illegalDecks } : {}),
    };
  }
  if (cause instanceof ResumeRefusalError) return { kind: "failed", id, message, resumeRefusal: cause.refusal };
  return { kind: "failed", id, message };
}
