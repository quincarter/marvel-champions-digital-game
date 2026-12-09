/**
 * A seat holder's proposal reaching the engine worker (issue #881), apart from the worker global so it can be tested:
 * judged and, when it passes, applied by the engine exactly as a host command is (same log, same checksums, streamed to
 * the room the same way), and the host's own table is told. Otherwise the proposer is told why, through the room.
 * Nothing a seat sends is trusted: `core.dispatchProposal` checks it against the table and the engine's own validation
 * has the last word.
 */
import type { Command } from "@mc/engine";
import type { ProposalRefusal } from "@mc/sync-worker/room-protocol";
import type { LiveControlMessage, LiveGameMessage } from "../live/live-room-protocol.js";
import type { AppliedCommand, EngineSessionCore, Snapshot } from "./session-core.js";

export interface ProposalHandlerDeps {
  readonly core: Pick<EngineSessionCore, "liveGameKey" | "dispatchProposal">;
  /** True while a start, resume or rewind is awaiting: there is no settled table to judge against. */
  readonly busy: () => boolean;
  readonly liveSend: (message: LiveGameMessage) => void;
  /** The accepted command, for the host's own table (`remoteDispatched`). */
  readonly remote: (command: Command, snapshot: Snapshot) => void;
  /**
   * The live stream, told as soon as the command is applied: before the host's table snapshot (its legal actions, which
   * on a full board take most of a second) is built, so the seats see the move without waiting on it (#1364).
   */
  readonly stream: (applied: AppliedCommand) => void;
  /** What follows an applied command, as after a host dispatch: saving and presence. Each may throw. */
  readonly after: readonly ((command: Command, snapshot: Snapshot) => void)[];
}

export function handleProposal(
  deps: ProposalHandlerDeps,
  proposal: Extract<LiveControlMessage, { kind: "proposal" }>,
): void {
  const refuse = (reason: ProposalRefusal): void =>
    deps.liveSend({
      kind: "refuse",
      gameKey: proposal.gameKey,
      to: proposal.from,
      reason,
      base: proposal.base,
      ...(proposal.pid === undefined ? {} : { pid: proposal.pid }),
    });
  if (deps.busy() || deps.core.liveGameKey() !== proposal.gameKey) {
    refuse("stale");
    return;
  }
  // Said before the log's own echo goes out, so the proposer holds it when the command arrives: that is how it tells
  // its own accepted proposal from an identical command someone else got into the log first.
  let accepted = false;
  const accept = (): void => {
    if (accepted) return;
    accepted = true;
    deps.liveSend({
      kind: "accept",
      gameKey: proposal.gameKey,
      to: proposal.from,
      base: proposal.base,
      ...(proposal.pid === undefined ? {} : { pid: proposal.pid }),
    });
  };
  let streamed = false;
  const stream = (applied: AppliedCommand): void => {
    // The command is in the log now: nothing after this may turn it into a refusal.
    accept();
    streamed = true;
    try {
      deps.stream(applied);
    } catch {
      // The stream is nicer-to-have; the accepted command stands.
    }
  };
  let result: ReturnType<ProposalHandlerDeps["core"]["dispatchProposal"]>;
  try {
    result = deps.core.dispatchProposal(proposal.command, proposal.base, proposal.stamp, proposal.players, stream);
  } catch {
    // Already in the log and accepted: a later throw never turns it into a refusal.
    if (accepted) return;
    refuse("illegal");
    return;
  }
  if (!result.ok) {
    refuse(result.reason);
    return;
  }
  accept();
  // Applied, but something threw before the stream was told: tell it now, from the snapshot.
  if (!streamed) {
    const { snapshot } = result;
    stream({
      command: result.command,
      version: snapshot.version,
      outcome: snapshot.state.outcome,
      events: snapshot.events,
    });
  }
  deps.remote(result.command, result.snapshot);
  for (const after of deps.after) {
    try {
      after(result.command, result.snapshot);
    } catch {
      // Saving, presence and the stream are nicer-to-have; the accepted command stands.
    }
  }
}
