import { i as t } from "./translate-7QrPtBxA.js";
import { n as seatNoRewind, t as seatContext } from "./seat-context-C_y0C3I0.js";
import { n as seatOfPlayerIn } from "./room-state-DjyPSKJY.js";
import "./src-Bd5ah3Vu.js";
import { n as sealForTable } from "./hidden-reverse-OYP4jsIK.js";
import { n as hasOffTurnAction } from "./highlights-Ps3aF7yr.js";
import { r as actingPlayer, t as emptyRecord } from "./game-record-Ct8Uw8l3.js";
import { o as setGamePacks } from "./game-deps-B_0NJ16s.js";
// ../sync-worker/src/room-protocol.ts
/** A room's id: 12 characters of the URL-safe base64 alphabet, 72 random bits (the same shape as a replay id). */
var ROOM_ID_PATTERN = /^[A-Za-z0-9_-]{12}$/;
/** A table's id within its room. */
var TABLE_ID_PATTERN = /^[a-z0-9-]{1,16}$/;
/** A room closes this long after any host last sent anything. */
var ROOM_IDLE_MS = 432e5;
/** Checks one entry from the wire (the client's side); null when it is not one. */
function parseLiveRoomEntry(v) {
	if (typeof v !== "object" || v === null) return null;
	const r = v;
	const text = (x) => typeof x === "string" && x.length <= 120;
	if (!text(r.code) || r.code.length !== 6 || !text(r.host) || r.host.trim() === "") return null;
	if (r.mode !== "strict" && r.mode !== "host") return null;
	if (r.scenario !== void 0 && !text(r.scenario)) return null;
	const n = (x) => typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 99;
	if (!n(r.seatsTaken) || !n(r.seatsTotal) || typeof r.started !== "boolean") return null;
	if (typeof r.updatedAt !== "number" || !Number.isFinite(r.updatedAt)) return null;
	return {
		code: r.code,
		host: r.host,
		mode: r.mode,
		...r.scenario ? { scenario: r.scenario } : {},
		seatsTaken: r.seatsTaken,
		seatsTotal: r.seatsTotal,
		started: r.started,
		updatedAt: r.updatedAt
	};
}
var LOBBY_UNDO = /* @__PURE__ */ new Set([
	"off",
	"host",
	"ask",
	"own"
]);
/** The undo policy a mode allows: Strict is always `off`, otherwise the chosen one (`own` when none was or it is unreadable). */
function lobbyUndoFor(playMode, undo) {
	if (playMode === "strict") return "off";
	return LOBBY_UNDO.has(undo) ? undo : "own";
}
// src/view/room-ask-policy.ts
/**
* What a seated guest may ask the host for in a lobby room (#904), pure so the room worker and the screens share it.
* Undo under the "ask" policy, and under "own", where the host's device takes the guest's own move back at once without
* asking (`lobbyUndoFor`; Host only and Off hide it, with the reason where Undo would be).
* A change (Manual adjust) only with cheats on in a Host control room.
*/
/** The room's undo policy as a guest sees it (off when the room's settings are not known). */
var seatUndoPolicyOf = (settings) => settings ? lobbyUndoFor(settings.playMode, settings.undo) : "off";
/** True when a request of this kind is one the room allows a guest to make (and the host to accept). */
function askAllowedOf(what, settings) {
	if (!settings) return false;
	return what === "undo" ? seatUndoPolicyOf(settings) === "ask" || seatUndoPolicyOf(settings) === "own" : settings.playMode === "host" && settings.cheats === true;
}
// src/view/room-strict.ts
/** True for a game started from a lobby room whose rules are Strict. Single-player and plain watchable games: false. */
var roomStrictOf = (config) => config?.roomPlayMode === "strict";
/** The one line that says why a control is off. */
var strictReason = () => t("room.strict.reason");
/**
* True when a lobby room's game takes no Undo or Back out: Strict rules, or the host's Undo setting is Off
* (`SessionConfig.roomUndo`). Manual adjust follows `roomStrictOf` alone.
*/
var roomUndoOffOf = (config) => roomStrictOf(config) || config?.roomUndo === "off";
/** The one line that says why Undo is off: Strict rules, or the host's Undo setting. */
var undoOffReason = (config) => roomStrictOf(config) ? strictReason() : t("room.undo.reason");
/**
* The host's Settings > Cheats as they apply to this game. A game outside a room is unchanged. In a room, cheats off
* (`roomCheats`) turns both off; cheats on honours Manual adjust only in Host control (not Strict) and Undo past a turn
* only while Undo is not Off. These come from this device's settings, so only the host's device ever reads them for a
* room game: a guest has no game config to read them against (it follows the host's log).
*/
function roomCheatsOf(settings, config) {
	if (seatNoRewind()) return {
		manualAdjust: false,
		undoPastTurn: "off"
	};
	if (!config || config.room === void 0 && config.roomPlayMode === void 0) return {
		manualAdjust: settings.allowManualAdjust,
		undoPastTurn: settings.undoPastTurn
	};
	const on = config.roomCheats === true;
	return {
		manualAdjust: on && settings.allowManualAdjust && !roomStrictOf(config),
		undoPastTurn: on && !roomUndoOffOf(config) ? settings.undoPastTurn : "off"
	};
}
/** Why a guest's Undo is off: Strict rules say so, otherwise the host's Undo setting. */
var seatUndoReason = (settings) => settings?.playMode === "strict" ? strictReason() : seatUndoPolicyOf(settings) === "host" ? t("room.undo.hostDetail") : t("room.undo.reason");
// src/view/seat-gate.ts
/**
* Who may act on a room game's board (issue #881): the board is read-only while the decision belongs to a seat this
* device does not act for, the same on the host as on a guest. The engine still refuses what the room's rules forbid;
* this only keeps the screen from offering what is not this device's to do.
*/
/**
* True when the hero who must act sits behind a seat this device does not act for (another person's, or one the host
* has not taken over). `seatGame`: this device plays from a seat (a guest), where a hero with no seat at all is also
* not its to act for. A game with no room, or no hero to act, is never held: nothing changes for single player.
*/
function heldElsewhere(room, playerId, seatGame) {
	if (playerId === null) return false;
	const found = seatOfPlayerIn(room, playerId);
	if (found) return !found.mine;
	return seatGame && room.role === "guest";
}
/**
* The off-turn seats this device may press Act for now (#1019 review): in a room, only heroes it holds as the room
* stands now, so a seat taken over or given back during the same turn gains or loses its Act without an engine update.
*/
function offTurnSeatsHere(seats, room, seatGame) {
	return room ? seats.filter((playerId) => !heldElsewhere(room, playerId, seatGame)) : seats;
}
/**
* Whose eyes a room game's narration reads through (issue #1017): the hero on the screen, unless that hero sits behind
* a seat this device does not act for, in which case the first hero this device does hold (or nobody). On every
* device the store's perspective follows whoever must act, so without this a guest's villain phase screen called the
* host's defend "Rhino attacks you · Declare your defender", and the host's screen did the same for a guest's.
* Outside a room the perspective is returned as it is: nothing changes for single player.
*/
function narrationViewer(room, perspectiveId, seatGame) {
	if (!room || perspectiveId === null || !heldElsewhere(room, perspectiveId, seatGame)) return perspectiveId;
	return room.seats.find((seat) => seat.player !== null && seatOfPlayerIn(room, seat.player)?.mine)?.player ?? null;
}
// src/store/resume-hook.ts
var hook = null;
function setBeforeResume(next) {
	hook = next;
}
async function runBeforeResume(gameId) {
	if (!hook) return;
	try {
		await hook(gameId);
	} catch {}
}
// src/store/session-store.ts
/**
* One store, one dispatch.
*
* A plain TypeScript store with no Phaser imports: it holds the latest
* read-only copy of the game and is the only thing scenes subscribe to. Every
* command leaves through `dispatch`, which hands it to the `EngineHost`
* (PLAN.md Phase 4). The store never decides legality and never mutates a game
* state — it only records what the host published.
*
* Saved games live behind the host too: the host writes each command as it
* lands, and `resume` asks it to replay a stored log. The store only carries
* what the host reports about that — the game's `record` and any `saveError`.
*/
var INITIAL = {
	status: "idle",
	version: -1,
	game: null,
	lastEvents: [],
	lastStates: [],
	resumedHistory: [],
	resumedVillainPhase: null,
	legal: null,
	perspectiveId: null,
	offTurnSeats: [],
	offTurnSeat: null,
	peekSeat: null,
	inFlight: false,
	error: null,
	setupError: null,
	record: emptyRecord(),
	saveError: null,
	config: null,
	gameId: null,
	commandTrail: [],
	adjusted: false
};
var SessionStore = class {
	#state = INITIAL;
	#listeners = /* @__PURE__ */ new Set();
	#host;
	#unsubscribeHost;
	/** The host's prefetched legal actions for whoever must act, kept while the board shows an off-turn seat. */
	#activeLegal = null;
	/** The open (start or resume) in flight or queued, so the next waits for it; null when none (see `#begin`). */
	#opening = null;
	constructor(host) {
		this.#host = host;
		this.#unsubscribeHost = host.subscribe((update) => this.#absorb(update));
	}
	get state() {
		return this.#state;
	}
	/**
	* Hands the current state to every subscriber again, unchanged, so each rebuilds what it derives from it. For a change
	* outside the game that alters how the state is drawn: a language switch (`language-change.ts`).
	*/
	republish() {
		this.#set(this.#state);
	}
	/** Subscribes and immediately delivers the current state. Returns an unsubscribe. */
	subscribe(listener) {
		this.#listeners.add(listener);
		listener(this.#state);
		return () => this.#listeners.delete(listener);
	}
	start(config, options = {}) {
		return this.#begin(async () => void 0, () => this.#host.start(config), options.signal);
	}
	/**
	* Picks a saved game back up. A save that no longer replays fails here with
	* the host's reason, and the host has already retired it, so it isn't offered again.
	*/
	resume(gameId, options = {}) {
		return this.#begin(async () => {
			if (options.sync !== false) await runBeforeResume(gameId);
		}, () => this.#host.resume(gameId), options.signal);
	}
	/**
	* Shows what the host holds already, without syncing or picking anything up: a replay's first position
	* (`replay/replay-mode.ts`), where `resume`'s device sync would only cost a round trip for a game nobody is playing.
	*/
	open() {
		return this.#begin(async () => void 0, () => this.#host.resume(""));
	}
	/** The saved game to offer as "Continue", or null. A storage failure is treated as "none". */
	async latestSave() {
		try {
			return await this.#host.latestSave();
		} catch {
			return null;
		}
	}
	/**
	* Continue's game and the in-progress list in one read, and whether storage failed (#871): Title says the saves
	* didn't load rather than showing a player with no games, which is what `latestSave` and `activeSaves` answer then.
	*/
	async titleSaves() {
		try {
			const [latest, games] = await Promise.all([this.#host.latestSave(), this.#host.activeSaves()]);
			return {
				latest,
				games,
				failed: false
			};
		} catch {
			return {
				latest: null,
				games: [],
				failed: true
			};
		}
	}
	/** Every resumable game in progress, newest first, without guided lesson saves (the title's list). A storage failure is "none". */
	async activeSaves() {
		try {
			return await this.#host.activeSaves();
		} catch {
			return [];
		}
	}
	/** Drops a game from the in-progress list ("abandoned"; it counts as played). Rejects when the write fails. */
	retireSave(gameId) {
		return this.#host.retireSave(gameId);
	}
	/**
	* Fills in the card numbers of games finished before this build recorded them (`engine/summary-backfill.ts`), in
	* the engine worker. Resolves to how many games were written; a failure writes nothing and resolves to 0.
	*/
	async backfillSummaries(ids) {
		try {
			return await this.#host.backfillSummaries(ids);
		} catch {
			return 0;
		}
	}
	/** Every saved game (W9's per-deck record and last played, `view/results-history.ts`). A storage failure is treated as "none recorded". */
	async listSaves() {
		try {
			return await this.#host.listSaves();
		} catch {
			return [];
		}
	}
	/**
	* The single door out. A rejected command is reported and changes nothing —
	* the engine is the judge, so the client shows its message rather than
	* second-guessing it.
	*/
	async dispatch(command) {
		if (this.#state.inFlight) return false;
		const room = seatContext();
		if (room && command.type !== "concede" && heldElsewhere(room.room, command.playerId, room.seatGame)) {
			this.#set({
				...this.#state,
				error: t("seat.refusal.notYourTurn")
			});
			return false;
		}
		this.#set({
			...this.#state,
			inFlight: true
		});
		try {
			const drawsBefore = this.#state.game?.rng.draws;
			const result = await this.#host.dispatch(command);
			if (!result.ok) {
				this.#set({
					...this.#state,
					inFlight: false,
					error: result.error.message
				});
				return false;
			}
			const drawsAfter = this.#state.game?.rng.draws;
			if (this.#state.commandTrail.length >= this.#state.version) return true;
			this.#set({
				...this.#state,
				commandTrail: [...this.#state.commandTrail, {
					playerId: command.playerId,
					command,
					events: result.update.events,
					...drawsBefore !== void 0 && drawsAfter !== void 0 ? { rngDraws: {
						before: drawsBefore,
						after: drawsAfter
					} } : {}
				}]
			});
			return true;
		} catch (cause) {
			this.#set({
				...this.#state,
				inFlight: false,
				status: "failed",
				error: message(cause)
			});
			return false;
		}
	}
	/**
	* Answers the open choice. Issued as the player the engine names, never as
	* "the human", so a multi-handed solo game's command log is identical to the
	* same game played by four people (PLAN.md Phase 4, hero seats).
	*/
	async resolveChoice(selectedOptionIds) {
		const choice = this.#state.game?.pendingChoice;
		if (!choice) return false;
		return this.dispatch({
			type: "resolveChoice",
			playerId: choice.playerId,
			choiceId: choice.choiceId,
			selectedOptionIds
		});
	}
	save() {
		return this.#host.save();
	}
	/**
	* "Back out" (`view/back-out.ts`): truncates the command log to its first `commandCount` commands and adopts the
	* state that leaves the game in. Forces the update through even though its `version` is *lower* than the one
	* already showing — `#absorb`'s own out-of-order guard exists for a stale worker reply racing a newer command,
	* which is never what this is: the caller (the choice scene's Back out button) has already checked this rewind
	* is legal (`view/back-out.ts`'s own rule) before ever calling this.
	*/
	async rewindTo(commandCount, options) {
		if (this.#state.inFlight) return false;
		if (roomUndoOffOf(this.#state.config)) return false;
		this.#set({
			...this.#state,
			inFlight: true
		});
		try {
			const update = await this.#host.rewindTo(commandCount, {
				...options,
				fromVersion: options?.fromVersion ?? this.#state.version
			});
			this.#absorb(update, {
				force: true,
				commandTrail: this.#state.commandTrail.slice(0, update.version)
			});
			return true;
		} catch (cause) {
			this.#set({
				...this.#state,
				inFlight: false,
				error: message(cause)
			});
			return false;
		}
	}
	dispose() {
		this.#updateEpoch++;
		this.#seatRequest++;
		this.#pendingSeat = null;
		this.#unsubscribeHost();
		this.#listeners.clear();
	}
	/** Counts seat changes (taking a seat off turn, a peek, Back): a seat request answered after a newer one is dropped. */
	#seatRequest = 0;
	/**
	* Counts every engine update and session start (`#absorb`, `#begin`): the engine's own version can repeat across a
	* new game, a resume or an Undo, so a late answer is matched to the update it was asked under by this instead.
	*/
	#updateEpoch = 0;
	/** The seat a take is waiting on the host for, or null (#1079 review): the board cancels it, or holds input, while set. */
	#pendingSeat = null;
	/** The request and update a waiting take belongs to: a newer seat change or update leaves it no longer waiting. */
	#pendingAt = {
		request: -1,
		epoch: -1
	};
	/** Whether a seat take is still waiting on the host's answer. */
	get seatTakePending() {
		return this.#pendingSeat !== null && this.#pendingAt.request === this.#seatRequest && this.#pendingAt.epoch === this.#updateEpoch;
	}
	/** Drops a seat take still waiting on the host, so its answer changes nothing. True when one was waiting. */
	cancelSeatTake() {
		if (!this.seatTakePending) return false;
		this.#pendingSeat = null;
		this.#seatRequest++;
		return true;
	}
	/**
	* Shows another seat's side of the table during the active player's turn, with that seat's legal Actions
	* (`notYourTurn`). Only a seat `offTurnSeats` named; the next update puts the board back on whoever must act.
	*/
	async takeOffTurnSeat(playerId) {
		const { game, version } = this.#state;
		if (!game || this.#state.inFlight || !this.#state.offTurnSeats.includes(playerId)) return false;
		const room = seatContext();
		if (room && heldElsewhere(room.room, playerId, room.seatGame)) return false;
		const request = ++this.#seatRequest;
		const epoch = this.#updateEpoch;
		this.#pendingSeat = playerId;
		this.#pendingAt = {
			request,
			epoch
		};
		const current = () => request === this.#seatRequest && epoch === this.#updateEpoch;
		let actions;
		try {
			actions = await this.#host.legalActions(playerId);
		} catch {
			if (current()) {
				this.#pendingSeat = null;
				this.advise("Couldn't open that hero's side of the table. Try again.");
			}
			return false;
		}
		if (!current()) return false;
		this.#pendingSeat = null;
		if (this.#state.version !== version || this.#state.game === null || !hasOffTurnAction(actions)) return false;
		if (this.#state.inFlight || this.#state.offTurnSeat !== null || !this.#state.offTurnSeats.includes(playerId)) return false;
		const roomNow = seatContext();
		if (roomNow && heldElsewhere(roomNow.room, playerId, roomNow.seatGame)) return false;
		this.#set({
			...this.#state,
			offTurnSeat: playerId,
			peekSeat: null,
			perspectiveId: playerId,
			legal: {
				playerId,
				actions
			}
		});
		return true;
	}
	/**
	* Shows another seat's side of the table to look at, hand and all, without acting for it (`peekSeat`). The seat the
	* board belongs to (`perspectiveId`) is the way back: peeking at it ends the peek.
	*/
	peekAtSeat(playerId) {
		const { game, perspectiveId } = this.#state;
		if (!game || !game.players.some((player) => player.playerId === playerId)) return false;
		if (playerId === perspectiveId) {
			this.endSeatPeek();
			return true;
		}
		if (this.#state.peekSeat !== playerId) {
			this.#seatRequest++;
			this.#set({
				...this.#state,
				peekSeat: playerId
			});
		}
		return true;
	}
	/**
	* A refusal worked out before anything was sent (a pick the engine would refuse with nothing paid), shown on the
	* advisory banner as a refused command's message is. Cleared on the next success, like any other.
	*/
	advise(message) {
		this.#set({
			...this.#state,
			error: message
		});
	}
	/** Back to the seat the board belongs to, from any looked-at seat. */
	endSeatPeek() {
		if (this.#state.peekSeat === null) return;
		this.#seatRequest++;
		this.#set({
			...this.#state,
			peekSeat: null
		});
	}
	/**
	* The engine's verdict on a pay step's picks (issue #258), judged where the engine runs: off the main thread on the
	* worker host. Tagged with the version it was judged at, so a caller can drop one the game has moved past.
	*/
	judgePayment(playerId, payment) {
		return this.#host.judgePayment(playerId, payment);
	}
	/** The same verdict at once, when the host runs the engine on this thread (tests, dev states); null otherwise. */
	judgePaymentNow(playerId, payment) {
		return this.#host.judgePaymentNow?.(playerId, payment) ?? null;
	}
	/** Back to whoever must act, with the legal actions the host prefetched for them. */
	leaveOffTurnSeat() {
		const { game, offTurnSeat } = this.#state;
		if (!game || offTurnSeat === null) return;
		this.#seatRequest++;
		this.#set({
			...this.#state,
			offTurnSeat: null,
			peekSeat: null,
			perspectiveId: actingPlayer(game) ?? game.firstPlayerId,
			legal: this.#activeLegal
		});
	}
	/**
	* Opens a game (a start, a resume): **one at a time, in the order asked**. The host swaps its one session when its call completes,
	* and a call that has begun cannot be cancelled, so two overlapping opens would let the slower, older one replace the newer game
	* when it lands. The WHOLE open is queued at the moment it is asked, `prepare` (device sync) included, so a slow sync of an older
	* request can never enter after a newer open. `signal` cancels an open that has not reached the host: it is checked when the
	* open's turn comes, again after `prepare` and before anything is reset; an aborted open returns without touching the session
	* (it is not reset, "starting" is not shown), so the game a newer open or the player already has is left exactly as it was.
	* Once the host call has begun it cannot be cancelled. The first open runs at once.
	*/
	#begin(prepare, open, signal) {
		const run = async () => {
			if (signal?.aborted) return;
			await prepare();
			if (signal?.aborted) return;
			this.#updateEpoch++;
			this.#pendingSeat = null;
			this.#set({
				...INITIAL,
				status: "starting"
			});
			try {
				await open();
				this.#set({
					...this.#state,
					status: "playing"
				});
			} catch (cause) {
				this.#set({
					...this.#state,
					status: "failed",
					error: message(cause),
					setupError: setupFailureOf(cause)
				});
			}
		};
		const started = this.#opening === null ? run() : this.#opening.then(run);
		const settled = started.then(() => void 0, () => void 0);
		this.#opening = settled;
		settled.then(() => {
			if (this.#opening === settled) this.#opening = null;
		});
		return started;
	}
	/**
	* A command a seat holder proposed and the engine applied (issue #881) never went through `dispatch`, so its trail
	* entry is added here: `commandTrail.length === version` stays true, which Undo's target counts read.
	*/
	#withRemote(trail, update, before) {
		const command = update.remote;
		if (!command) return trail;
		return [...trail, {
			playerId: command.playerId,
			command,
			events: update.events,
			...before ? { rngDraws: {
				before: before.rng.draws,
				after: update.state.rng.draws
			} } : {}
		}];
	}
	#absorb(update, options = {}) {
		if (!options.force && !update.rewound && update.version < this.#state.version) return;
		const toAct = actingPlayer(update.state);
		this.#activeLegal = update.legal;
		this.#updateEpoch++;
		this.#pendingSeat = null;
		this.#set({
			status: "playing",
			version: update.version,
			game: sealForTable(update.state),
			lastEvents: update.events,
			lastStates: update.states ?? [],
			resumedHistory: update.history ?? [],
			resumedVillainPhase: update.villainPhase ?? null,
			legal: update.legal,
			perspectiveId: toAct ?? this.#state.perspectiveId ?? update.state.firstPlayerId,
			offTurnSeats: [],
			offTurnSeat: null,
			peekSeat: null,
			inFlight: update.remote ? this.#state.inFlight : false,
			error: null,
			setupError: null,
			record: update.record,
			saveError: update.saveError,
			config: update.config,
			gameId: update.gameId !== void 0 ? update.gameId : this.#state.gameId,
			commandTrail: options.commandTrail ?? update.trail ?? this.#withRemote(this.#state.commandTrail, update, this.#state.game),
			adjusted: update.adjusted === true
		});
		this.#findOffTurnSeats(update, this.#updateEpoch);
	}
	/**
	* Asks the engine which other seats hold an Action during the active player's turn. A one-seat game, a pending
	* choice or any step but a player turn asks nothing. A reply for an older update is dropped.
	*/
	async #findOffTurnSeats(update, epoch) {
		const { state } = update;
		const { step } = state;
		if (state.outcome || state.pendingChoice || state.players.length < 2) return;
		if (step.phase !== "player" || step.kind !== "turn") return;
		const found = [];
		try {
			for (const player of state.players) {
				if (player.playerId === step.activePlayerId || player.eliminated) continue;
				if (hasOffTurnAction(await this.#host.legalActions(player.playerId))) found.push(player.playerId);
			}
		} catch {
			return;
		}
		if (this.#updateEpoch !== epoch || this.#state.offTurnSeat !== null || found.length === 0) return;
		this.#set({
			...this.#state,
			offTurnSeats: found
		});
	}
	#set(next) {
		this.#state = next;
		setGamePacks(next.config?.packs);
		for (const listener of [...this.#listeners]) listener(next);
	}
};
var message = (cause) => cause instanceof Error ? cause.message : String(cause);
/**
* Duck-typed rather than an `instanceof SetupError` check: a worker-hosted
* game rejects with a plain reconstructed `SetupError` (`worker-host.ts`), but
* the store shouldn't have to import `engine/session-core.js` to recognize it
* — its own `code`/`illegalDecks` shape is all that matters here.
*/
function setupFailureOf(cause) {
	if (!cause || typeof cause !== "object") return null;
	const code = cause.code;
	const illegalDecks = cause.illegalDecks;
	if (typeof code !== "string" || !Array.isArray(illegalDecks) || illegalDecks.length === 0) return null;
	return {
		code,
		illegalDecks
	};
}
export { offTurnSeatsHere as a, seatUndoReason as c, seatUndoPolicyOf as d, ROOM_IDLE_MS as f, parseLiveRoomEntry as g, lobbyUndoFor as h, narrationViewer as i, undoOffReason as l, TABLE_ID_PATTERN as m, setBeforeResume as n, roomCheatsOf as o, ROOM_ID_PATTERN as p, heldElsewhere as r, roomUndoOffOf as s, SessionStore as t, askAllowedOf as u };
