/**
 * Moving the player's seats between their devices (#886, docs/seat-moves.md), for one room session in the live-room worker:
 * the claim code the old device shows, the seats the room says are on another device, and the claim the new one makes. It
 * holds no seat token (the session does) and decides nothing the room decides: a claim is asked once, and the room answers
 * with the seats' tokens or a refusal.
 */
import {
  ROOM_PROTOCOL_VERSION,
  type ClientMessage,
  type LobbyMod,
  type SeatMoveRef,
  type ServerMessage,
} from "@mc/sync-worker/room-protocol";
import { joinTextOf } from "./room-socket.js";
import type { RoomState, SeatMoveProblem, SeatMoveState } from "./room-state.js";

/** Claims number their requests from here, far above a guest's asks, so a refusal names one or the other. */
const FIRST_RID = 1_000_000;
/** The room answers in well under a second; past this the player is told, and can try again. */
export const SEAT_ANSWER_MS = 15_000;
/** A claim has this long from the press, the way into the room and any reconnect included. */
export const SEAT_CLAIM_MS = 30_000;

/** What a claim goes by: the code the other device shows, or the sync identity both share. */
export type SeatClaimBy = { readonly code: string } | "continue";

export interface SeatMoverDeps {
  readonly say: (message: ClientMessage) => boolean;
  /** The secret the claimed seats will open by (`seat-claim.token`), once it is saved on this device. Null: it was not. */
  readonly claimToken: () => Promise<string | null>;
  /** The room as it is now, for what goes on after a wait. */
  readonly room: () => RoomFacts;
  readonly publish: () => void;
  readonly now: () => number;
  readonly linkBase: string;
  readonly setTimer: (run: () => void, ms: number) => unknown;
  readonly clearTimer: (handle: unknown) => void;
}

/** What the mover reads of the room as the session's model has it. */
export interface RoomFacts extends Pick<RoomState, "code" | "settings" | "mySeats"> {
  /** This device's id in the room: a new one on each connection. */
  readonly me: string | null;
  readonly holders: ReadonlyMap<string, string | null>;
}

interface WantedClaim {
  readonly by: SeatClaimBy;
  readonly mods: readonly LobbyMod[];
}

export class SeatMover {
  readonly #d: SeatMoverDeps;
  #available = false;
  #elsewhere: SeatMoveState["elsewhere"] = null;
  #refs: readonly SeatMoveRef[] = [];
  /** The room has answered this connection's seat key (`seat-elsewhere`, empty or not). */
  #told = false;
  /** This device showed the room a seat key on this connection, so the room will answer it. */
  #keyed = false;
  #code: { readonly code: string; readonly until: number } | null = null;
  /** The seats `#code` was made for. */
  #codeSeats: readonly string[] = [];
  #codeTimer: unknown = null;
  #moved: SeatMoveState["moved"] = null;
  #problem: SeatMoveProblem | null = null;
  #problemSeq = 0;
  /** The claim the player asked for, until the seats are here or the room refuses it: a dropped socket asks again. */
  #wanted: WantedClaim | null = null;
  /** The server's password is being waited for (`hold`). */
  #onHold = false;
  /** The request number of the claim, or code request, in flight on this connection. */
  #claimRid: number | null = null;
  #codeRid: number | null = null;
  #claimTimer: unknown = null;
  #codeAskTimer: unknown = null;
  /** The seats the last lobby showed here. */
  #held: readonly string[] = [];
  /** The last seats this device had, and the ids it has gone by since, until it is known what became of them. */
  #had: { readonly seats: readonly string[]; readonly as: Set<string | null> } | null = null;
  #lost: readonly string[] | null = null;
  /** The room could not store that this connection is back in its seats: they stay the last one's until the next. */
  #notBack = false;
  /** The wanted claim's secret, once it is safely kept; and whether it is being kept now. */
  #token: string | null = null;
  #keeping = false;
  /** The next lobby is the first of this connection: it says whether a token from the last one still held. */
  #fresh = false;
  #arrived: readonly string[] = [];
  /** The player asked for a code and has none yet: a dropped socket asks again. */
  #codeWanted = false;
  #nextRid = FIRST_RID;

  constructor(deps: SeatMoverDeps) {
    this.#d = deps;
  }

  /** The seats this device had that the room has not shown it in again, nor with anyone else (`SeatMoveState.kept`). */
  get kept(): readonly string[] {
    return this.#had?.seats ?? [];
  }

  state(room: Pick<RoomFacts, "code" | "mySeats">): SeatMoveState {
    const held = room.mySeats.length > 0;
    const kept = held ? [] : this.kept;
    const settling = this.#notBack ? [] : kept;
    const code = this.#code && this.#code.until > this.#d.now() && (held || settling.length > 0) ? this.#code : null;
    return {
      available: this.#available,
      byKey: this.#available && this.#keyed,
      elsewhere: held ? null : this.#elsewhere,
      code:
        code && room.code
          ? { ...code, link: `${this.#d.linkBase}#join=${joinTextOf({ code: room.code, seatCode: code.code })}` }
          : null,
      moved: held ? null : this.#moved,
      lost: held ? null : this.#lost,
      kept,
      settling,
      arrived: this.#arrived,
      claiming: this.#wanted !== null,
      problem: this.#problem,
    };
  }

  /** Whether the hello about to go out carries a seat key. */
  connecting(keyed: boolean): void {
    this.#keyed = keyed;
  }

  /** The player's press (or the link they opened): take the seats over once the room has said enough to ask. */
  claim(by: SeatClaimBy, mods: readonly LobbyMod[], room: RoomFacts): void {
    // The same claim pressed twice is one claim.
    if (this.#wanted && this.#claimRid !== null && JSON.stringify(this.#wanted.by) === JSON.stringify(by)) return;
    this.#wanted = { by, mods };
    this.#token = null;
    this.#endClaimWait();
    this.#problem = null;
    if (!this.#onHold) this.#armClaim();
    this.#advance(room);
    this.#d.publish();
  }

  #armClaim(): void {
    this.#claimTimer = this.#d.setTimer(() => {
      this.#claimTimer = null;
      this.#fail({ what: "claim", reason: "no-answer" });
    }, SEAT_CLAIM_MS);
  }

  /** The room can't answer until the player has typed its server's password: a claim's time starts after that. */
  hold(on: boolean): void {
    if (on === this.#onHold) return;
    this.#onHold = on;
    if (on && this.#claimTimer !== null) {
      this.#d.clearTimer(this.#claimTimer);
      this.#claimTimer = null;
    } else if (!on && this.#wanted) this.#armClaim();
  }

  /** The player's press on the old device: a new code (it replaces the last one). */
  requestCode(): void {
    if (!this.#available || this.#codeWanted) return;
    this.#codeWanted = true;
    this.#problem = null;
    // Counted from the press: a socket that never comes back must not leave the sheet waiting.
    this.#codeAskTimer = this.#d.setTimer(() => {
      this.#codeAskTimer = null;
      this.#failCode("no-answer");
    }, SEAT_ANSWER_MS);
    this.#askCode();
    this.#d.publish();
  }

  #askCode(): void {
    // (The room makes one for the seats it has this device in: on a new connection it may not have put it back yet.)
    if (!this.#codeWanted || this.#codeRid !== null || this.#fresh || this.#held.length === 0) return;
    const rid = this.#nextRid++;
    if (this.#d.say({ v: ROOM_PROTOCOL_VERSION, ch: "room", kind: "seat-code-request", rid })) this.#codeRid = rid;
  }

  #endCodeWait(): void {
    this.#codeWanted = false;
    this.#codeRid = null;
    if (this.#codeAskTimer !== null) this.#d.clearTimer(this.#codeAskTimer);
    this.#codeAskTimer = null;
  }

  #failCode(reason: SeatMoveProblem["reason"]): void {
    this.#endCodeWait();
    this.#problem = { what: "code", reason, seq: ++this.#problemSeq };
    this.#d.publish();
  }

  #endClaim(): void {
    this.#wanted = null;
    this.#token = null;
    this.#endClaimWait();
  }

  #endClaimWait(): void {
    this.#claimRid = null;
    if (this.#claimTimer !== null) this.#d.clearTimer(this.#claimTimer);
    this.#claimTimer = null;
  }

  /** The code a claim is waiting to use: shown in the hello, it opens a full room. */
  helloCode(): string | null {
    const by = this.#wanted?.by;
    return by === undefined || by === "continue" ? null : by.code;
  }

  /**
   * The lobby shows `seats` here, opened by a claim's secret: that of the claim under way, or of one whose answer was
   * lost (given up on since, or made before a reload). Either way they are here, and there is nothing left to ask.
   */
  seatsCame(seats: readonly string[]): void {
    this.#arrived = [...new Set([...this.#arrived, ...seats])];
    this.#endClaim();
    if (this.#problem?.what === "claim") this.#problem = null;
  }

  /** The room could not be reached, or is over: that is what the player is told, not that the claim had no answer. */
  roomOver(): void {
    this.#endClaim();
    // (The code sheet may be up, waiting.)
    if (this.#codeWanted) this.#failCode("no-answer");
  }

  /** A room message, after the session's model has it. */
  onMessage(message: ServerMessage, room: RoomFacts): void {
    if (message.ch !== "room") return;
    switch (message.kind) {
      case "welcome":
        this.#available = message.caps.includes("seat-move");
        // What it said last stays on screen until it says again (it answers every key); the claim waits for the answer.
        if (!this.#keyed) this.#elsewhere = null;
        this.#refs = [];
        this.#told = false;
        this.#claimRid = null;
        this.#fresh = true;
        this.#notBack = false;
        this.#codeRid = null;
        this.#had?.as.add(room.me);
        break;
      case "seat-code": {
        this.#endCodeWait();
        this.#code = { code: message.code, until: this.#d.now() + message.ttlMs };
        this.#codeSeats = room.mySeats;
        this.#armCodeTimer(message.ttlMs);
        this.#d.publish();
        return;
      }
      case "seat-elsewhere":
        this.#told = true;
        this.#refs = message.seats;
        this.#elsewhere =
          message.seats.length > 0
            ? { seats: message.seats.map((s) => s.seat), ...(message.device ? { device: message.device } : {}) }
            : null;
        // Said better than a lobby can: the player's own device has it.
        if (this.#elsewhere) this.#lost = null;
        this.#advance(room);
        this.#d.publish();
        return;
      case "seat-moved":
        this.#moved = { seats: message.seats, ...(message.device ? { device: message.device } : {}) };
        this.#had = null;
        this.#dropCode();
        this.#endCodeWait();
        this.#d.publish();
        return;
      case "lobby": {
        this.#followHad(room);
        // A seat the code was for has gone, and the code with it: it must not come back with the seat.
        if (this.#had === null || !this.#codeSeats.every((seat) => this.#had?.seats.includes(seat))) this.#dropCode();
        this.#arrived = this.#arrived.filter((seat) => room.mySeats.includes(seat));
        this.#fresh = false;
        // This device's own token brought the seat back, and the room tells a holder of no other: nothing to continue.
        if (this.#wanted?.by === "continue" && this.#claimRid === null && room.mySeats.length > 0 && !this.#refs.length)
          this.#endClaim();
        // A seat that came another way (the host gave it) leaves nothing to report either.
        if (this.#problem?.what === "claim" && room.mySeats.some((seat) => !this.#held.includes(seat)))
          this.#problem = null;
        this.#held = room.mySeats;
        if (room.mySeats.length > 0) {
          this.#moved = null;
          this.#lost = null;
          // The room tells a holder of no other seat, and a later reconnect empties `mySeats` for a moment.
          this.#elsewhere = null;
          this.#askCode();
        } else if (this.#codeWanted && this.#had === null) this.#endCodeWait();
        break;
      }
      default:
        return;
    }
    this.#advance(room);
  }

  /**
   * What became of the seats this device had. A lobby right after a reconnect can come before the room has put it back in
   * them: they are then still under its old id, and nothing is known yet. Nor is a seat nobody holds one that was taken.
   */
  #followHad(room: RoomFacts): void {
    if (room.mySeats.length > 0) {
      this.#had = { seats: room.mySeats, as: new Set([room.me]) };
      return;
    }
    const holdersOf = (seats: readonly string[]) => seats.flatMap((id) => room.holders.get(id) ?? []);
    // Given up since by whoever had it: it is a free seat now, not a taken one.
    if (this.#lost && holdersOf(this.#lost).length === 0) this.#lost = null;
    const had = this.#had;
    if (!had) return;
    const holders = holdersOf(had.seats);
    if (holders.some((holder) => had.as.has(holder))) return;
    this.#had = null;
    if (holders.length > 0) this.#lost = had.seats;
  }

  /** A refusal of this mover's own request: kept here, not in the lobby's refusal line. */
  takeRefusal(message: ServerMessage): boolean {
    if (message.ch !== "room" || message.kind !== "refused") return false;
    if (message.rid === undefined) {
      // The answer to the hello's own tokens; someone else's lobby change may have come before it. (Any other change that
      // was not saved finds this device in its seats, or with none to come back to, where it says nothing.)
      if (message.reason === "not-saved") this.#notBack = true;
      return false;
    }
    if (message.rid === this.#claimRid) {
      this.#fail({ what: "claim", reason: message.reason });
      return true;
    }
    if (message.rid === this.#codeRid) {
      this.#failCode(message.reason);
      return true;
    }
    // An answer to a request of an earlier connection: nobody is waiting for it.
    return message.rid >= FIRST_RID;
  }

  dismissProblem(): void {
    if (!this.#problem) return;
    this.#problem = null;
    this.#d.publish();
  }

  dispose(): void {
    this.#clearCodeTimer();
    this.#endClaim();
    this.#endCodeWait();
  }

  #fail(problem: Omit<SeatMoveProblem, "seq">): void {
    this.#endClaim();
    this.#problem = { ...problem, seq: ++this.#problemSeq };
    this.#d.publish();
  }

  /** Sends the wanted claim once the lobby is known and, for a shared identity, the room has said where the seats are. */
  #advance(room: RoomFacts): void {
    const wanted = this.#wanted;
    // (Not before a connection's first lobby: until then the seats are the last connection's, and none count as here.)
    if (!wanted || this.#fresh || this.#claimRid !== null || !room.settings) return;
    if (!this.#available) return this.#fail({ what: "claim", reason: "unsupported" });
    const { settings } = room;
    // The room cannot read packs: a device that could not play the seat never takes it from the one that can.
    const missing = settings.mods.some(
      (mod) => !wanted.mods.some((have) => have.id === mod.id && have.version === mod.version),
    );
    if (missing) return this.#fail({ what: "claim", reason: "mods" });
    if (wanted.by === "continue") {
      if (!this.#told) {
        if (!this.#keyed) this.#fail({ what: "claim", reason: "no-key" });
        return;
      }
      if (this.#refs.length === 0) {
        // Its own token had the seat all along: there is nothing to move.
        if (room.mySeats.length > 0) this.#endClaim();
        else this.#fail({ what: "claim", reason: "none" });
        return;
      }
    }
    // Kept first: once the room has stored the claim, that secret is all that opens the seats, a reload included.
    if (this.#token === null) return this.#keepToken(wanted);
    const rid = this.#nextRid++;
    const proof = wanted.by === "continue" ? { seats: this.#refs } : { code: wanted.by.code };
    if (
      !this.#d.say({
        v: ROOM_PROTOCOL_VERSION,
        ch: "room",
        kind: "seat-claim",
        ...proof,
        token: this.#token,
        rid,
      })
    )
      return;
    this.#claimRid = rid;
  }

  #keepToken(wanted: WantedClaim): void {
    if (this.#keeping) return;
    this.#keeping = true;
    void this.#d.claimToken().then((token) => {
      this.#keeping = false;
      // (Another claim asked for meanwhile starts over: the seats this secret was for may have come.)
      if (this.#wanted === wanted) {
        // Nothing has been asked yet, so the seat is where it was.
        if (token === null) return this.#fail({ what: "claim", reason: "not-kept" });
        this.#token = token;
      }
      this.#advance(this.#d.room());
    });
  }

  #armCodeTimer(ms: number): void {
    this.#clearCodeTimer();
    this.#codeTimer = this.#d.setTimer(() => {
      this.#dropCode();
      this.#d.publish();
    }, ms);
  }

  #dropCode(): void {
    this.#code = null;
    this.#codeSeats = [];
    this.#clearCodeTimer();
  }

  #clearCodeTimer(): void {
    if (this.#codeTimer !== null) this.#d.clearTimer(this.#codeTimer);
    this.#codeTimer = null;
  }
}
