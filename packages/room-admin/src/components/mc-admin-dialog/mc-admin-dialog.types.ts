import type { RoomBlockScope } from "@mc/sync-worker/room-access-protocol";

/** What `mc-admin-answer` carries: yes, with what to keep the person out of and what its form holds, or no. */
export type AdminAnswerDetail =
  | { readonly yes: true; readonly block: RoomBlockScope | null; readonly values?: Readonly<Record<string, string>> }
  | { readonly yes: false };

declare global {
  interface HTMLElementEventMap {
    "mc-admin-answer": CustomEvent<AdminAnswerDetail>;
  }
}
