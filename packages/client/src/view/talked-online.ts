/**
 * Deadpool's The Merc with the Mouth (44032) asks its player, as the player phase ends, whether they talked during it.
 * The owner's definition (docs/phase7-wave7.md §4.1 Q50): in an online game a text message sent from that seat during
 * the player phase counts as talking, and with none the player is asked; on one device or in solo play the player is
 * always asked. This keeps track of the chat lines this device sent in a room and which player phase each was sent in,
 * so the Board can answer "yes" itself. The room has no voice chat, so the open-microphone half of Q50 has nothing to
 * read and the player is asked.
 *
 * Pure: the room's state and the table's phase are passed in.
 */
import { REPORT_YES, type PendingChoice } from "@mc/engine";

/** A chat line as the room's state holds it: only what this reads. */
export interface TalkLine {
  readonly mine: boolean;
  readonly at: number;
  readonly text: string;
}

export interface TalkTracker {
  /** My lines already seen (by the room's time and text: a line the room sends again after a reconnect is the same). */
  readonly seen: ReadonlySet<string>;
  /** The player phase I last sent a line in (`playerPhaseKey`), or null. */
  readonly talkedIn: string | null;
}

/**
 * The player phase a line sent now belongs to, or null outside one: the game, then the round (one player phase a round).
 * The question itself comes once the phase has ended (the villain phase's first step, same round), so the answer reads
 * the round's key with `roundKey`.
 */
export function playerPhaseKey(
  gameId: string | null,
  game: { readonly step: { readonly phase: string }; readonly round: number } | null | undefined,
): string | null {
  return game?.step.phase === "player" ? roundKey(gameId, game) : null;
}

/** The round's key, whatever the phase: what the question at the player phase's end compares with. */
export function roundKey(gameId: string | null, game: { readonly round: number } | null | undefined): string | null {
  return gameId !== null && game ? `${gameId}:${game.round}` : null;
}

const lineKey = (line: TalkLine): string => `${line.at}:${line.text}`;

/**
 * The tracker after the room showed `lines`. A line of mine not seen before, arriving during a player phase (`key`),
 * marks that phase talked (`key` is read only then). The first call only learns the lines already there (a backlog, or lines from before a
 * reload): none of them counts, so a player whose talk the device lost is asked, the same as with no room.
 */
export function noteChatLines(
  tracker: TalkTracker | null,
  lines: readonly TalkLine[],
  key: () => string | null,
): TalkTracker {
  const mine = lines.filter((line) => line.mine);
  if (tracker === null) return { seen: new Set(mine.map(lineKey)), talkedIn: null };
  const fresh = mine.filter((line) => !tracker.seen.has(lineKey(line)));
  if (fresh.length === 0) return tracker;
  const seen = new Set(tracker.seen);
  for (const line of fresh) seen.add(lineKey(line));
  return { seen, talkedIn: key() ?? tracker.talkedIn };
}

/**
 * The answer the Board sends for a "did you talk this phase?" choice, or null to ask: "yes" when this device plays the
 * seat it is asked of (`local`), the game is a room's, and a line of mine arrived during this round's player phase
 * (`key`: the round's, `roundKey`).
 */
export function talkedAnswerOf(
  choice: PendingChoice,
  local: boolean,
  online: boolean,
  tracker: TalkTracker | null,
  key: string | null,
): string | null {
  if (!local || !online || tracker === null || key === null || tracker.talkedIn !== key) return null;
  const prompt = choice.prompt;
  if (prompt.kind !== "reportFact" || prompt.fact !== "talkedThisPhase") return null;
  return choice.options.some((option) => option.optionId === REPORT_YES) ? REPORT_YES : null;
}
