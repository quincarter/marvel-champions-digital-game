/**
 * What the replay worker does with each request (`workers/replay.worker.ts` is only the message plumbing around this),
 * and what `LocalReplayBackend` runs in-thread for the tests. One replay at a time: opening another replaces it.
 */
import type { GameStorage, LastPlayedOn } from "../engine/game-storage.js";
import type { CardPool, StateWithoutPool } from "../engine/host.js";
import type { Command, GameOutcome } from "@mc/engine";
import { parseLiveHeader } from "../live/watch-header.js";
import { REPLAY_FORMAT, REPLAY_VERSION } from "./replay-file.js";
import { freshBaseline, type Snapshot } from "../engine/session-core.js";
import {
  decodeReplay,
  encodeReplay,
  replayFileNameOf,
  type ReplayFile,
  type ReplayParseError,
  type ReplayWriter,
} from "./replay-file.js";
import { ReplaySession, withoutPacks, type ReplayInfo, type ReplayLog, type ReplaySource } from "./replay-session.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import { artLanguageNow } from "../art/art-source.js";
import { inLanguage } from "../i18n/translate.js";
import type { CardLanguage } from "../art/card-language.js";
import { loadCardNames } from "../view/card-names.js";

/** Where a replay comes from: a file's bytes, a game saved on this device, or a log in hand. */
export type ReplayOpenSource =
  /** `packs`: the viewer's installed packs, which a file's game is played with when it names them. */
  | { readonly kind: "file"; readonly bytes: Uint8Array; readonly packs?: readonly PackRuntime[] }
  | { readonly kind: "stored"; readonly gameId: string }
  | { readonly kind: "log"; readonly log: ReplayLog }
  /**
   * A game being played right now (issue #876): the live table's header as the room carries it (opaque until read), the
   * log so far and the host's checksums by command count. Followed with `liveAppend`, `liveRewind` and `liveEnd`.
   */
  | {
      readonly kind: "live";
      readonly header: unknown;
      readonly commands: readonly Command[];
      readonly checksums: Readonly<Record<string, string>>;
      readonly outcome: GameOutcome | null;
      readonly packs?: readonly PackRuntime[];
    };

/**
 * Why a replay could not be opened: the file's own reasons, a saved game that is gone, or a scenario that can't be set up.
 * `unreachable`: a live game whose room server never answered, which is also all a page learns of a room it does not know.
 */
export type ReplayOpenErrorCode =
  | ReplayParseError
  | "missing"
  | "unreachable"
  | "setup"
  | "missingPacks"
  | "full"
  | "password"
  /** The room has its own password (#1454) and none, or a wrong one, was sent. */
  | "room-password"
  /** The room's door refused this address's password tries as too many (#1454): wait, then try again. */
  | "rate-limited"
  /** The room's door kept saying its own password tries were spent (#1454) until the wait ran out. */
  | "room-busy"
  | "blocked";

export class ReplayOpenError extends Error {
  readonly code: ReplayOpenErrorCode;

  constructor(code: ReplayOpenErrorCode, message: string = code) {
    super(message);
    this.code = code;
  }
}

export interface ReplayOpened {
  readonly cardPool: CardPool;
  readonly info: ReplayInfo;
}

export interface ReplayExport {
  readonly bytes: Uint8Array;
  readonly name: string;
}

export interface ReplayLogExport {
  readonly text: string;
  readonly name: string;
}

/** A save's writer stamp as a replay writer, when it has the versions (a save from before the stamp has none). */
function playedOnOf(stamp: LastPlayedOn | undefined): { readonly playedOn?: ReplayWriter } {
  if (!stamp?.appVersion || !stamp.contentVersion) return {};
  return {
    playedOn: {
      appVersion: stamp.appVersion,
      contentVersion: stamp.contentVersion,
      ...(stamp.build ? { build: stamp.build } : {}),
    },
  };
}

/** The most commands a replay file may hold: a long four-hero game is a few thousand. */
export const MAX_REPLAY_COMMANDS = 20_000;

/**
 * Whether a file's setup is one the game could have been started with: one to four seats, a custom deck of a deck's
 * size, a heroic level the picker offers. A file is untrusted, and the engine runs some of these numbers as loop bounds.
 */
function plausibleSetup(file: ReplayFile): boolean {
  const { config } = file;
  const players = Array.isArray(config.players) ? config.players : [];
  const heroic = config.modes?.heroic;
  const genePool = config.genePoolThreatPerPlayer;
  return (
    players.length >= 1 &&
    players.length <= 4 &&
    players.every((seat) => !("deck" in seat) || (Array.isArray(seat.deck) && seat.deck.length <= 200)) &&
    (heroic === undefined || (Number.isInteger(heroic) && heroic >= 0 && heroic <= 10)) &&
    (genePool === undefined || (Number.isInteger(genePool) && genePool >= 0 && genePool <= 3)) &&
    Number.isInteger(config.seed) &&
    file.commands.length <= MAX_REPLAY_COMMANDS
  );
}

/**
 * A file's game as the viewer runs it. Nothing the file holds beyond its setup and commands is trusted: its starting
 * state is set up afresh from the config (setup is deterministic, and the file's own first checksum says whether it
 * matches), and its packs are the viewer's own installed copies, by id and version, never pack data from the file
 * (a precon of a billion cards).
 */
export function trustedFile(file: ReplayFile, installed: readonly PackRuntime[]): ReplayFile {
  if (!plausibleSetup(file)) throw new ReplayOpenError("damaged");
  let config = withoutPacks(file.config);
  const refs = file.packs ?? [];
  if (refs.length > 0) {
    const packs = refs.map((ref) => installed.find((pack) => pack.id === ref.id && pack.version === ref.version));
    if (packs.some((pack) => pack === undefined)) throw new ReplayOpenError("missingPacks");
    config = { ...config, packs: packs as PackRuntime[] };
  }
  let initialState: StateWithoutPool;
  try {
    initialState = freshBaseline(config);
  } catch (cause) {
    throw new ReplayOpenError("setup", cause instanceof Error ? cause.message : String(cause));
  }
  return { ...file, config, initialState };
}

export class ReplayCore {
  readonly #here: ReplayWriter;
  readonly #storage: Pick<GameStorage, "load"> | null;
  readonly #now: () => number;
  #session: ReplaySession | null = null;

  constructor(here: ReplayWriter, storage: Pick<GameStorage, "load"> | null, now: () => number = Date.now) {
    this.#here = here;
    this.#storage = storage;
    this.#now = now;
  }

  async open(source: ReplayOpenSource): Promise<ReplayOpened> {
    // A followed game keeps its session if its next open (a reset) fails, so what was shown can still be browsed.
    if (source.kind !== "live") this.#session = null;
    const resolved = await this.#resolve(source);
    let session: ReplaySession;
    try {
      session = ReplaySession.open(resolved, this.#here);
    } catch (cause) {
      throw new ReplayOpenError("setup", cause instanceof Error ? cause.message : String(cause));
    }
    this.#session = session;
    return { cardPool: session.cardPool, info: session.info };
  }

  /** Live watching (issue #876): the host's next commands. Answers the replay's new info. */
  liveAppend(commands: readonly Command[], checksums?: Readonly<Record<string, string>>): ReplayInfo {
    const session = this.#require();
    if (session.info.total + commands.length > MAX_REPLAY_COMMANDS) throw new ReplayOpenError("damaged");
    session.liveAppend(commands, checksums);
    return session.info;
  }

  /** The host cut its log to the first `to` commands. */
  liveRewind(to: number, adjusted = false): ReplayInfo {
    const session = this.#require();
    session.liveRewind(to, adjusted);
    return session.info;
  }

  /** The game ended. */
  liveEnd(outcome: GameOutcome | null, adjusted = false): ReplayInfo {
    const session = this.#require();
    session.liveEnd(outcome, adjusted);
    return session.info;
  }

  snapshot(n: number, played: boolean): Snapshot {
    return this.#require().snapshotAt(n, played);
  }

  async exportFile(): Promise<ReplayExport> {
    const file = this.#require().toFile(this.#now());
    return { bytes: await encodeReplay(file), name: replayFileNameOf(file) };
  }

  /** The game's log as a text file, named like the replay. */
  async exportLog(lang: CardLanguage = artLanguageNow()): Promise<ReplayLogExport> {
    // The worker has no settings of its own: the log is worded in the player's language, the one the request names,
    // with its card names, as the board words it (#1560).
    await loadCardNames(lang);
    const session = this.#require();
    const name = replayFileNameOf(session.toFile(this.#now())).replace(/\.mcreplay$/, "-log.txt");
    return { text: inLanguage(lang, () => session.logText()), name };
  }

  async #resolve(source: ReplayOpenSource): Promise<ReplaySource> {
    switch (source.kind) {
      case "log":
        return { kind: "log", log: source.log };
      case "file": {
        const parsed = await decodeReplay(source.bytes);
        if (!parsed.ok) throw new ReplayOpenError(parsed.error);
        return { kind: "file", file: trustedFile(parsed.file, source.packs ?? []) };
      }
      case "live": {
        const header = parseLiveHeader(source.header);
        if (!header) throw new ReplayOpenError("damaged");
        // The header is built into a file's shape so it is vetted and set up the way a file is (`trustedFile`).
        const file = trustedFile(
          {
            format: REPLAY_FORMAT,
            version: REPLAY_VERSION,
            exportedAt: this.#now(),
            writer: header.writer,
            config: header.config,
            ...(header.packs ? { packs: header.packs } : {}),
            createdAt: header.createdAt,
            outcome: source.outcome,
            round: 0,
            initialState: header.initialState,
            commands: source.commands,
            checksums: [],
          },
          source.packs ?? [],
        );
        return {
          kind: "live",
          checksums: source.checksums,
          log: {
            // `trustedFile` strips the host's room settings; a room game's hidden hands are the one that stays, so
            // a watcher's board keeps every hand face down (#887). An exported file still drops it (`withoutPacks`).
            config: header.config.roomHandsHidden === true ? { ...file.config, roomHandsHidden: true } : file.config,
            initialState: file.initialState,
            commands: file.commands,
            createdAt: file.createdAt,
            outcome: source.outcome,
            round: 0,
            playedOn: header.writer,
            ...(header.adjusted === true ? { adjusted: true as const } : {}),
          },
        };
      }
      case "stored": {
        const stored = this.#storage ? await this.#storage.load(source.gameId) : null;
        if (!stored) throw new ReplayOpenError("missing");
        const { meta } = stored;
        return {
          kind: "log",
          log: {
            config: meta.config,
            initialState: stored.initialState,
            commands: stored.commands,
            createdAt: meta.createdAt,
            outcome: meta.outcome,
            round: meta.round,
            ...(meta.adjusted ? { adjusted: true as const } : {}),
            ...playedOnOf(meta.lastPlayedOn),
          },
        };
      }
    }
  }

  #require(): ReplaySession {
    if (!this.#session) throw new Error("no replay is open");
    return this.#session;
  }
}
