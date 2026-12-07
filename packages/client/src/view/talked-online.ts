/**
 * Deadpool's The Merc with the Mouth (44032) asks its player, as the player phase ends, whether they talked during it.
 * The owner's definition (docs/phase7-wave7.md §4.1 Q50): in an online game a text message sent from that seat during
 * the player phase counts as talking, and with none the player is asked; on one device or in solo play the player is
 * always asked. This keeps track of the chat lines this device sent in a room and which player phase each was sent in
 * (at the moment of sending, not when the room's echo arrives),
 * so the Board can answer "yes" itself. The room has no voice chat, so the open-microphone half of Q50 has nothing to
 * read and the player is asked.
 *
 * Pure: the room's state, the table and the phase clock are passed in.
 */
import { REPORT_YES, type PendingChoice } from "@mc/engine";
import { MAX_CHAT_LENGTH } from "@mc/sync-worker/room-protocol";

/** A chat line as the room's state holds it: only what this reads. */
export interface TalkLine {
  readonly mine: boolean;
  readonly at: number;
  readonly text: string;
}

export interface TalkTracker {
  /** My lines already seen (by the room's time and text: a line the room sends again after a reconnect is the same). */
  readonly seen: ReadonlySet<string>;
  /** The player phases (`playerPhaseKey`) I sent a line in. */
  readonly talked: ReadonlySet<string>;
  /** Lines I sent that the room has not echoed yet, each with the player phase it was sent in (null: outside one). */
  readonly pending: readonly SentLine[];
}

/** A line as this device sent it, keyed by the player phase at the moment of sending. */
export interface SentLine {
  readonly text: string;
  readonly key: string | null;
}

/** Lines sent and not yet echoed that are kept: the room refuses some (rate limit), and those never come back. */
const MAX_PENDING = 8;

/** What this reads of the table: the step's phase, the round and, with two teams, the team whose phases run. */
export interface TalkTable {
  readonly step: { readonly phase: string };
  readonly round: number;
  readonly activeTeamId?: string;
}

/**
 * Counts the player phases this device has seen begin. A round can hold more than one (each team's in a Competitive
 * game, MC56 p. 16; a player phase played in place of a villain phase), so a line is keyed by the phase it was sent in,
 * not by the round: a new phase begins when the table enters the player phase, or when the team whose player phase it
 * is changes.
 */
export interface PhaseClock {
  readonly count: number;
  /** The player phase being played (its team), or null outside one. */
  readonly playing: string | null;
}

export const PHASE_CLOCK_START: PhaseClock = { count: 0, playing: null };

/** The clock after seeing `game`; the same clock when nothing began. */
export function tickPhaseClock(clock: PhaseClock, game: TalkTable | null | undefined): PhaseClock {
  const playing = game?.step.phase === "player" ? (game.activeTeamId ?? "") : null;
  if (playing === clock.playing) return clock;
  return { count: playing === null ? clock.count : clock.count + 1, playing };
}

/**
 * The player phase a line sent now belongs to, or null outside one: the game, the round and the phase's count. The
 * question comes once that phase has ended, before another begins, so it reads the same key with `lastPhaseKey`.
 */
export function playerPhaseKey(
  gameId: string | null,
  game: TalkTable | null | undefined,
  clock: PhaseClock,
): string | null {
  return game?.step.phase === "player" ? lastPhaseKey(gameId, game, clock) : null;
}

/** The key of the player phase last begun, whatever the phase now: what the question at its end compares with. */
export function lastPhaseKey(
  gameId: string | null,
  game: TalkTable | null | undefined,
  clock: PhaseClock,
): string | null {
  return gameId !== null && game ? `${gameId}:${game.round}:${clock.count}` : null;
}

const lineKey = (line: TalkLine): string => `${line.at}:${line.text}`;

/**
 * The tracker after this device sent `text` while the table was in the player phase `key` (`playerPhaseKey`, null
 * outside one). The line counts once the room echoes it, for the phase it was sent in: a line typed in the last moments
 * of a player phase still counts for it when the echo arrives after the villain phase has begun.
 */
export function noteChatSent(tracker: TalkTracker | null, text: string, key: string | null): TalkTracker | null {
  if (tracker === null || text.trim() === "") return tracker;
  return { ...tracker, pending: [...tracker.pending, { text: text.trim(), key }].slice(-MAX_PENDING) };
}

/** The room trims a line and cuts one past `MAX_CHAT_LENGTH`: its echo is the sent text, or the start of a long one. */
function echoes(line: TalkLine, sent: SentLine): boolean {
  const text = line.text.trim();
  return text === sent.text || (sent.text.length > MAX_CHAT_LENGTH && text !== "" && sent.text.startsWith(text));
}

/**
 * The tracker after the room showed `lines`. A line of mine not seen before marks talked the player phase it was sent
 * in (`noteChatSent`); one this device did not see sent (sent before a reload, or from another path) takes the phase it
 * arrived in (`key`, read only then). The first call only learns the lines already there (a backlog, or lines from
 * before a reload): none of them counts, so a player whose talk the device lost is asked, as with no room.
 */
export function noteChatLines(
  tracker: TalkTracker | null,
  lines: readonly TalkLine[],
  key: () => string | null,
): TalkTracker {
  const mine = lines.filter((line) => line.mine);
  if (tracker === null) return { seen: new Set(mine.map(lineKey)), talked: new Set(), pending: [] };
  const fresh = mine.filter((line) => !tracker.seen.has(lineKey(line)));
  if (fresh.length === 0) return tracker;
  const seen = new Set(tracker.seen);
  const talked = new Set(tracker.talked);
  const pending = [...tracker.pending];
  for (const line of fresh) {
    seen.add(lineKey(line));
    // The same words sent more than once, in different phases, before an echo: the room may have refused any of them
    // (rate limit), so which one this echo is cannot be told. It counts for no phase, and the player is asked; the oldest
    // send is taken off, as the room echoes in order.
    const matches = pending.flatMap((sent, at) => (echoes(line, sent) ? [at] : []));
    let phase: string | null;
    if (matches.length === 0) phase = key();
    else {
      const first = pending[matches[0]!]!.key;
      phase = matches.every((at) => pending[at]!.key === first) ? first : null;
      pending.splice(matches[0]!, 1);
    }
    if (phase !== null) talked.add(phase);
  }
  return { seen, talked, pending };
}

/**
 * The answer the Board sends for a "did you talk this phase?" choice, or null to ask: "yes" when this device plays the
 * seat it is asked of (`local`), the game is a room's, and a line of mine arrived during the player phase that just
 * ended (`key`, `lastPhaseKey`). Engine interpretation of "from that seat": a line from this device counts for every
 * seat it plays, as one profile's history does for every local seat (Q48).
 */
export function talkedAnswerOf(
  choice: PendingChoice,
  local: boolean,
  online: boolean,
  tracker: TalkTracker | null,
  key: string | null,
): string | null {
  if (!local || !online || tracker === null || key === null || !tracker.talked.has(key)) return null;
  const prompt = choice.prompt;
  if (prompt.kind !== "reportFact" || prompt.fact !== "talkedThisPhase") return null;
  return choice.options.some((option) => option.optionId === REPORT_YES) ? REPORT_YES : null;
}

/** The last talked question answered for the player: its phase key and choice. */
export interface TalkAnswered {
  readonly key: string;
  readonly choiceId: string;
}

/**
 * The answer to send for `choice` given the one already sent (`talkedAnswerOf`), and what to remember. A second question
 * under the same phase key is a later phase the clock did not see begin (a player phase in place of the villain phase
 * can begin within one move): it is asked, so a line is never counted for two phases.
 */
export function answerTalkOnce(
  answered: TalkAnswered | null,
  choice: PendingChoice,
  key: string | null,
  answer: string | null,
): { readonly answer: string | null; readonly answered: TalkAnswered | null } {
  if (answer === null || key === null) return { answer: null, answered };
  const id = choice.choiceId as string;
  if (answered && answered.key === key && answered.choiceId !== id) return { answer: null, answered };
  return { answer, answered: { key, choiceId: id } };
}
