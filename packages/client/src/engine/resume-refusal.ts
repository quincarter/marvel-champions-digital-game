/**
 * Why a saved game was refused at Continue (issue #1523): it was last written by another build, and this one cannot
 * pick it up. Plain data, so it crosses the worker boundary as it is (`protocol.ts`'s `failed`
 * reply) and the page that shows it words it in the player's language (`view/resume-refusal-text.ts`).
 *
 *  - `newer`: a newer save format or a newer app wrote it. Updating this build is the way on.
 *  - `older`: an older app wrote it and it no longer rebuilds or replays here (the rules or the cards changed under it).
 *  - `otherBuild`: the same app version from another commit or card pool (the web ships ahead of a release), so which
 *    one is newer cannot be told.
 *  - `olderFormat`: an older release's save format this build no longer reads. The only one of these that is retired
 *    (marked incompatible) rather than left as it was.
 *
 * `savedOn` is the version that wrote it, when the save says.
 */
import { isNewerVersion } from "./app-version.js";
import type { LastPlayedOn } from "./game-storage.js";

export type ResumeRefusalKind = "newer" | "older" | "otherBuild" | "olderFormat";

export interface ResumeRefusal {
  readonly kind: ResumeRefusalKind;
  readonly savedOn?: string;
}

/** English, for logs and tests; the player sees `resumeRefusalText`. */
export function resumeRefusalMessage(refusal: ResumeRefusal): string {
  const on = refusal.savedOn ? ` (${refusal.savedOn})` : "";
  switch (refusal.kind) {
    case "newer":
      return "This game was saved by a newer version. Update the game to continue it.";
    case "older":
      return `This game was saved by an older version of the game${on} and can't be continued in this one. It's kept as it was.`;
    case "otherBuild":
      return `This game was saved by a different build of the game${on} and can't be continued in this one. It's kept as it was.`;
    case "olderFormat":
      return "This game was saved by an older version of the game, in a save format this one no longer reads, so it can't be continued.";
  }
}

/** A refusal thrown by `SessionCore.resume`; its message is the English text. */
export class ResumeRefusalError extends Error {
  readonly refusal: ResumeRefusal;

  constructor(refusal: ResumeRefusal) {
    super(resumeRefusalMessage(refusal));
    this.name = "ResumeRefusalError";
    this.refusal = refusal;
  }
}

/** A refusal for a game another build wrote, by how its app version compares with `appVersion` (this build's). */
export function refusalFromWriter(lastPlayedOn: LastPlayedOn | undefined, appVersion: string): ResumeRefusal {
  const savedOn = lastPlayedOn?.appVersion;
  const kind: ResumeRefusalKind = isNewerVersion(savedOn, appVersion)
    ? "newer"
    : savedOn !== undefined && isNewerVersion(appVersion, savedOn)
      ? "older"
      : "otherBuild";
  // Another build of this very version: naming it would name the player's own version, which tells them nothing.
  return savedOn && savedOn !== appVersion ? { kind, savedOn } : { kind };
}

const KINDS: readonly ResumeRefusalKind[] = ["newer", "older", "otherBuild", "olderFormat"];

/**
 * Duck-typed, like the store's `setupFailureOf`: a worker-hosted game rejects with an error rebuilt from plain fields
 * (`worker-host.ts`), so this reads the shape rather than checking `instanceof`.
 */
export function resumeRefusalOf(cause: unknown): ResumeRefusal | null {
  if (!cause || typeof cause !== "object") return null;
  const refusal = (cause as { refusal?: unknown }).refusal;
  if (!refusal || typeof refusal !== "object") return null;
  const { kind, savedOn } = refusal as { kind?: unknown; savedOn?: unknown };
  if (!KINDS.includes(kind as ResumeRefusalKind)) return null;
  return typeof savedOn === "string" && savedOn !== ""
    ? { kind: kind as ResumeRefusalKind, savedOn }
    : { kind: kind as ResumeRefusalKind };
}
