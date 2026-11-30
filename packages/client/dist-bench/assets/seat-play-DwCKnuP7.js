import { i as t } from "./translate-7QrPtBxA.js";
import { Ct as gameKeyOf, Jt as startupPacksPending, N as roomState, Tt as watchFailureKey, et as watchRoomGame, qt as startupPacksLoaded, v as onRoomPlayFinished, y as onRoomState } from "./room-Dz31bzXh.js";
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
import { o as swapSessionHost, t as appSession } from "./session-DZB5jeGQ.js";
import { d as refreshUnlocks } from "./progression-CQTdvYyC.js";
import { t as notifySaveDataChanged } from "./save-data-changed-uh6zJI-g.js";
import { t as SessionStore } from "./session-store-Br3D6ePJ.js";
import { a as postRoomCommand, f as setSeatLeaver } from "./live-watch-D67-b6K5.js";
import { i as setSeatGameUp } from "./seat-context-C_y0C3I0.js";
// src/live/seat-heroes.ts
/** The engine player ids this device may act for, in seat order. */
function heroesOfSeats(state) {
	const heroes = [];
	for (const seat of state.seats) if (seat.mine && !seat.mismatch && !seat.takenOver && seat.player) heroes.push(seat.player);
	return heroes;
}
/** Whether two sets of heroes are the same, in the same order. */
var sameHeroes = (a, b) => a.length === b.length && a.every((hero, index) => hero === b[index]);
// src/live/seat-host.ts
var REFUSED = "a seat plays through the room: this device does not keep the game";
/** What a refusal says, in plain words in the player's language (`seat.refusal.*` in the catalogs). */
function refusalMessage(reason) {
	switch (reason) {
		case "stale": return t("seat.refusal.stale");
		case "not-your-turn": return t("seat.refusal.notYourTurn");
		case "illegal": return t("seat.refusal.illegal");
		case "strict": return t("seat.refusal.strict");
		case "build-mismatch": return t("seat.refusal.buildMismatch");
		case "not-seated": return t("seat.refusal.notSeated");
		case "not-away": return t("seat.refusal.notAway");
		case "handover-off": return t("seat.refusal.handoverOff");
		case "out-of-order": return t("seat.refusal.outOfOrder");
		case "rate-limited": return t("seat.refusal.rateLimited");
		default: return t("seat.refusal.generic");
	}
}
var INITIAL_SEAT_STATUS = {
	hostConnected: false,
	over: false,
	failed: false,
	divergedAt: null
};
/** Proposal ids: `generation * PID_COUNTER_SPAN + counter`, a safe integer (2^30 * 2^22 = 2^52). */
var PID_COUNTER_SPAN = 2 ** 22;
var PID_GENERATIONS = 2 ** 30;
var SeatEngineHost = class {
	#backend;
	#o;
	#listeners = /* @__PURE__ */ new Set();
	#statusListeners = /* @__PURE__ */ new Set();
	#savedListeners = /* @__PURE__ */ new Set();
	#pending = [];
	#cardPool = null;
	#current = null;
	/** The room's log as this seat last read it, to tell a reconnect's reset of the same game from a rewind or another game. */
	#log = [];
	/**
	* The room's epoch for the log held (it changes whenever the host cuts the log back, replaces it or starts over); an
	* acceptance counts only for the epoch it names. Undefined until a change names one, or from an older room.
	*/
	#epoch;
	/** The room's log epoch this seat's table is on (a bound Undo carries it, #1019 review). */
	get epoch() {
		return this.#epoch;
	}
	#status = INITIAL_SEAT_STATUS;
	#disposed = false;
	/**
	* Proposal ids are unique across seat-host lifetimes: a random generation in the high part, a counter from 1 in the
	* low part. A restarted host (new game, new feed) never reuses an id a delayed acceptance of the old one carries.
	*/
	#pidGeneration;
	#nextPid = 1;
	constructor(backend, options = {}) {
		this.#backend = backend;
		this.#o = options;
		this.#pidGeneration = options.pidGeneration ?? Math.floor(Math.random() * PID_GENERATIONS);
		backend.onEvent((event) => this.#onEvent(event));
	}
	/** Opens the room's game: settles with its first update once the game has arrived and is rebuilt here. */
	async join() {
		const { cardPool, snapshot } = await this.#backend.open();
		this.#cardPool = cardPool;
		if (snapshot.change.type === "open" || snapshot.change.type === "reset") this.#log = [...snapshot.change.commands];
		const update = this.#hydrate(snapshot);
		this.#current = update;
		return update;
	}
	/** The heroes this device holds; the table is shown again with `legal` for them. */
	async setPlayers(players) {
		const snapshot = await this.#backend.setPlayers(players);
		this.#publish(this.#hydrate(snapshot));
	}
	get status() {
		return this.#status;
	}
	/** The transport's feed of the room's state. Delivers the current state at once. */
	onStatus(listener) {
		this.#statusListeners.add(listener);
		listener(this.#status);
		return () => this.#statusListeners.delete(listener);
	}
	/** Publishes the game's current position (the store's `open` calls this; the id is not read). */
	async resume(_gameId) {
		const update = this.#current ?? await this.join();
		this.#publish(update);
		return update;
	}
	async start(_config) {
		throw new Error(REFUSED);
	}
	/**
	* Proposes `command` to the room's host, built on the log as it is now. Nothing is applied here: the result is the
	* log's own echo of it, or the reason it did not happen.
	*/
	dispatch(command) {
		const current = this.#current;
		if (this.#disposed || !current) return Promise.resolve(this.#failed(command, t("seat.msg.notOpen")));
		if (this.#status.over || this.#status.failed) return Promise.resolve(this.#failed(command, t("seat.msg.over")));
		if (command.type === "concede" && this.#o.leaveSeats && !this.#o.proposesConcede?.()) {
			this.#o.leaveSeats();
			return Promise.resolve({
				ok: true,
				update: current
			});
		}
		const base = current.version;
		return new Promise((resolve) => {
			const setTimer = this.#o.setTimer ?? ((run, ms) => setTimeout(run, ms));
			const pending = {
				pid: this.#pidGeneration * PID_COUNTER_SPAN + this.#nextPid++,
				base,
				command,
				resolve,
				accepted: false,
				timer: setTimer(() => {
					this.#settle(pending, this.#failed(command, t("seat.msg.noAnswer")));
				}, this.#o.proposalTimeoutMs ?? 15e3)
			};
			this.#pending.push(pending);
			this.#backend.propose(command, base, pending.pid);
		});
	}
	async rewindTo(_commandCount) {
		throw new Error(REFUSED);
	}
	legalActions(playerId) {
		return this.#backend.legalActions(playerId);
	}
	judgePayment(playerId, payment) {
		return this.#backend.judgePayment(playerId, payment);
	}
	subscribe(listener) {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	}
	async save() {
		throw new Error(REFUSED);
	}
	async latestSave() {
		return null;
	}
	async activeSaves() {
		return [];
	}
	async retireSave(_gameId) {}
	async listSaves() {
		return [];
	}
	/** A guest's finished row changed after `finishRoomPlay` had answered (the room's end came later, or reopened it). */
	onSaved(listener) {
		this.#savedListeners.add(listener);
		return () => this.#savedListeners.delete(listener);
	}
	/** The room's game ended and this device played it as a guest: the seat worker writes its finished row (#909). */
	async finishRoomPlay(record) {
		return this.#backend.finish(record);
	}
	async backfillSummaries() {
		return 0;
	}
	dispose() {
		this.#disposed = true;
		for (const pending of [...this.#pending]) this.#settle(pending, this.#failed(pending.command, t("seat.msg.left")));
		this.#listeners.clear();
		this.#statusListeners.clear();
		this.#savedListeners.clear();
		this.#backend.dispose();
	}
	#onEvent(event) {
		if (this.#disposed) return;
		switch (event.type) {
			case "update":
				this.#onUpdate(event.snapshot, event.divergedAt, event.epoch);
				return;
			case "refused": {
				const pending = event.pid === void 0 ? this.#pending.find((p) => p.base === event.base) : this.#pending.find((p) => p.pid === event.pid);
				if (pending) this.#settle(pending, this.#failed(pending.command, refusalMessage(event.reason), event.reason));
				return;
			}
			case "accepted": {
				const pending = event.pid === void 0 ? void 0 : this.#pending.find((p) => p.pid === event.pid);
				if (!pending || pending.base !== event.base) return;
				pending.accepted = true;
				if (event.epoch !== void 0) pending.acceptedEpoch = event.epoch;
				const current = this.#current;
				if (current && pending.command.type === "concede") {
					if (this.#concedeAt(pending, this.#log, 0) >= 0) this.#settle(pending, {
						ok: true,
						update: current
					});
				} else if (current && current.version > pending.base) this.#settleOn(pending, this.#verdict(pending, this.#log[pending.base], false), current);
				return;
			}
			case "epoch":
				this.#epoch = event.epoch;
				return;
			case "presence":
				this.#setStatus({
					...this.#status,
					hostConnected: event.hostConnected
				});
				return;
			case "over":
				this.#setStatus({
					...this.#status,
					over: true
				});
				this.#failAll(t("seat.msg.over"));
				return;
			case "saved":
				for (const listener of [...this.#savedListeners]) listener();
				return;
			case "failed":
				this.#setStatus({
					...this.#status,
					over: true,
					failed: true,
					hostConnected: false
				});
				this.#failAll(t("seat.msg.lost"));
				return;
		}
	}
	#onUpdate(snapshot, divergedAt, epoch) {
		const { change } = snapshot;
		const previousEpoch = this.#epoch;
		this.#epoch = epoch;
		const landed = [];
		if (change.type === "append") for (const pending of this.#pending) {
			if (pending.command.type === "concede") {
				if (this.#concedeAt(pending, change.commands, change.from) >= 0) landed.push({
					pending,
					verdict: "ok"
				});
				continue;
			}
			const command = change.commands[pending.base - change.from];
			if (pending.base < change.from || command === void 0) continue;
			const verdict = this.#verdict(pending, command, false);
			if (verdict !== "wait") landed.push({
				pending,
				verdict
			});
		}
		const single = change.type === "append" && change.commands.length === 1 ? change.commands[0] : void 0;
		const remote = single && !landed.some((l) => l.verdict === "ok") ? single : void 0;
		const update = this.#hydrate(snapshot, remote ? { remote } : {});
		this.#publish(update);
		if (divergedAt !== this.#status.divergedAt) this.#setStatus({
			...this.#status,
			divergedAt
		});
		for (const { pending, verdict } of landed) this.#settleOn(pending, verdict, update);
		const previous = this.#log;
		if (change.type === "append") {
			if (change.from === previous.length) this.#log.push(...change.commands);
			else this.#log = [...previous.slice(0, change.from), ...change.commands];
		} else if (change.type === "rewind") this.#log = previous.slice(0, snapshot.version);
		else if (change.type === "open" || change.type === "reset") this.#log = [...change.commands];
		if (change.type === "rewind" || change.type === "open") this.#failAll(t("seat.msg.changed"));
		else if (change.type === "reset") this.#reconcileReset(previous, change.commands, update, previousEpoch);
	}
	/**
	* A reconnect brings the whole log again. When it extends the log held (the same game: the same commands up to the
	* shorter of the two) proposals stay: one the host accepted is mine when the new log has a command at its base,
	* and one still unanswered waits for its ledger result or its timeout. A log cut below a proposal's base, or another
	* game's, fails it.
	*/
	#reconcileReset(previous, next, update, previousEpoch) {
		if (previousEpoch !== void 0 && this.#epoch !== void 0 && previousEpoch !== this.#epoch) {
			this.#failAll(t("seat.msg.changed"));
			return;
		}
		const shared = Math.min(previous.length, next.length);
		let sameGame = true;
		for (let i = 0; i < shared; i++) {
			const was = previous[i];
			const now = next[i];
			if (!was || !now || !sameCommand(was, now)) {
				sameGame = false;
				break;
			}
		}
		for (const pending of [...this.#pending]) {
			const cutBack = previous.length > pending.base && next.length <= pending.base;
			if (!sameGame || next.length < pending.base || cutBack) {
				this.#settle(pending, this.#failed(pending.command, t("seat.msg.changed")));
				continue;
			}
			if (pending.command.type === "concede") {
				if (this.#concedeAt(pending, next, 0) >= 0) this.#settle(pending, {
					ok: true,
					update
				});
				continue;
			}
			this.#settleOn(pending, this.#verdict(pending, next[pending.base], true), update);
		}
	}
	#settleOn(pending, verdict, update) {
		if (verdict === "ok") this.#settle(pending, {
			ok: true,
			update
		});
		else if (verdict === "stale") this.#settle(pending, this.#failed(pending.command, refusalMessage("stale")));
		else if (verdict === "changed") this.#settle(pending, this.#failed(pending.command, t("seat.msg.changed")));
	}
	/**
	* Where an accepted concession stands in `commands` (which start at log position `from`): the first command at or
	* after its base that says the same thing, or -1 (also when the host has not accepted it yet).
	*/
	#concedeAt(pending, commands, from) {
		if (!pending.accepted) return -1;
		return commands.findIndex((c, i) => from + i >= pending.base && sameCommand(c, pending.command));
	}
	/**
	* The one rule every settle path shares: a proposal is ok only when the command in the log at its base is the one
	* proposed AND the host accepted it by its `pid`. Another command there is stale; no command yet, or the same command
	* with no acceptance, waits for the ledger's answer or the timeout. A rewind below the base fails the proposal
	* before this is asked (`#reconcileReset`, the `rewind` change), so an acceptance held across one never reaches it.
	*/
	#verdict(pending, command, afterReset) {
		if (command === void 0) return "wait";
		if (!sameCommand(command, pending.command)) return "stale";
		if (!pending.accepted) return "wait";
		const named = pending.acceptedEpoch;
		if (named === void 0 || this.#epoch === void 0) return afterReset ? "wait" : "ok";
		return named === this.#epoch ? "ok" : "changed";
	}
	#hydrate(snapshot, extra = {}) {
		const pool = this.#cardPool;
		if (!pool) throw new Error("the room's game is not open");
		const { change } = snapshot;
		return {
			version: snapshot.version,
			state: {
				...snapshot.state,
				cardPool: pool
			},
			events: snapshot.events,
			legal: snapshot.legal,
			record: snapshot.record,
			saveError: null,
			config: snapshot.config,
			gameId: null,
			...snapshot.history ? { history: snapshot.history } : {},
			...snapshot.trail ? { trail: snapshot.trail } : {},
			...snapshot.villainPhase ? { villainPhase: {
				startCommand: snapshot.villainPhase.startCommand,
				before: {
					...snapshot.villainPhase.before,
					cardPool: pool
				},
				commands: snapshot.villainPhase.commands.map((command) => ({
					events: command.events,
					states: command.states.map(({ at, state }) => ({
						at,
						state: {
							...state,
							cardPool: pool
						}
					})),
					after: {
						...command.after,
						cardPool: pool
					}
				}))
			} } : {},
			...snapshot.states ? { states: snapshot.states.map(({ at, state }) => ({
				at,
				state: {
					...state,
					cardPool: pool
				}
			})) } : {},
			...extra.remote ? { remote: extra.remote } : {},
			...change.type === "rewind" || change.type === "reset" ? { rewound: true } : {}
		};
	}
	#publish(update) {
		this.#current = update;
		for (const listener of [...this.#listeners]) listener(update);
	}
	#setStatus(status) {
		this.#status = status;
		for (const listener of [...this.#statusListeners]) listener(status);
	}
	#settle(pending, result) {
		const at = this.#pending.indexOf(pending);
		if (at < 0) return;
		this.#pending.splice(at, 1);
		(this.#o.clearTimer ?? ((handle) => clearTimeout(handle)))(pending.timer);
		pending.resolve(result);
	}
	#failAll(message) {
		for (const pending of [...this.#pending]) this.#settle(pending, this.#failed(pending.command, message));
	}
	#failed(command, message, reason) {
		return {
			ok: false,
			error: {
				code: reason === "not-your-turn" ? "not_active_player" : "internal_error",
				message,
				command
			}
		};
	}
};
/** Two commands are the same when they say the same thing (plain data, so its JSON is its identity). */
function sameCommand(a, b) {
	return JSON.stringify(a) === JSON.stringify(b);
}
/** How long the seat worker may take to open the room's game, and to answer anything after. */
var SEAT_OPEN_DEADLINE_MS = 6e4;
var SEAT_QUERY_DEADLINE_MS = 2e4;
/** The seat worker, started when the guest enters the room's game and terminated when they leave. */
var WorkerSeatBackend = class {
	#worker;
	#feed;
	#packs;
	#gameKey;
	#pending = /* @__PURE__ */ new Map();
	#listener = null;
	#nextId = 1;
	/** `feed`: this end of the channel whose other end the room worker follows (`room-follow`). */
	constructor(feed, packs, factory = () => new Worker(new URL(
		/* @vite-ignore */
		"/assets/seat.worker-9lNtg8H8.js",
		"" + import.meta.url
	), {
		type: "module",
		name: "mc-seat"
	}), gameKey) {
		this.#gameKey = gameKey;
		this.#feed = feed;
		this.#packs = packs;
		this.#worker = factory();
		this.#worker.addEventListener("message", (event) => {
			const response = event.data;
			if (response.kind === "event") {
				this.#listener?.(response.event);
				return;
			}
			const pending = this.#pending.get(response.id);
			if (!pending) return;
			this.#pending.delete(response.id);
			if (response.kind === "failed") pending.reject(new Error(response.message));
			else pending.resolve(response);
		});
		this.#worker.addEventListener("error", (event) => {
			const error = new Error(event.message || "the seat worker failed");
			for (const pending of this.#pending.values()) pending.reject(error);
			this.#pending.clear();
			this.#listener?.({ type: "failed" });
		});
	}
	async open() {
		const response = await this.#request({
			kind: "open",
			id: this.#nextId++,
			packs: this.#packs,
			feed: this.#feed,
			...this.#gameKey === void 0 ? {} : { gameKey: this.#gameKey }
		}, SEAT_OPEN_DEADLINE_MS, [this.#feed]);
		if (response.kind !== "opened") throw new Error(`unexpected reply ${response.kind}`);
		return {
			cardPool: response.cardPool,
			snapshot: response.snapshot
		};
	}
	propose(command, base, pid) {
		this.#worker.postMessage({
			kind: "propose",
			id: this.#nextId++,
			command,
			base,
			pid
		});
	}
	async setPlayers(players) {
		const response = await this.#request({
			kind: "players",
			id: this.#nextId++,
			players
		}, SEAT_QUERY_DEADLINE_MS);
		if (response.kind !== "players") throw new Error(`unexpected reply ${response.kind}`);
		return response.snapshot;
	}
	async legalActions(playerId) {
		const response = await this.#request({
			kind: "legalActions",
			id: this.#nextId++,
			playerId
		}, SEAT_QUERY_DEADLINE_MS);
		if (response.kind !== "legalActions") throw new Error(`unexpected reply ${response.kind}`);
		return response.actions;
	}
	async judgePayment(playerId, payment) {
		const response = await this.#request({
			kind: "judgePayment",
			id: this.#nextId++,
			playerId,
			payment
		}, SEAT_QUERY_DEADLINE_MS);
		if (response.kind !== "paymentJudged") throw new Error(`unexpected reply ${response.kind}`);
		return response.judged;
	}
	async finish(record) {
		const response = await this.#request({
			kind: "finish",
			id: this.#nextId++,
			record
		}, SEAT_QUERY_DEADLINE_MS);
		if (response.kind !== "finished") throw new Error(`unexpected reply ${response.kind}`);
		return response.written;
	}
	onEvent(listener) {
		this.#listener = listener;
	}
	dispose() {
		this.#worker.terminate();
		const error = /* @__PURE__ */ new Error("the seat closed");
		for (const pending of this.#pending.values()) pending.reject(error);
		this.#pending.clear();
	}
	#request(request, deadlineMs, transfer = []) {
		return new Promise((resolve, reject) => {
			const deadline = setTimeout(() => {
				this.#worker.terminate();
				const error = /* @__PURE__ */ new Error("the seat took too long");
				for (const pending of this.#pending.values()) pending.reject(error);
				this.#pending.clear();
				this.#listener?.({ type: "failed" });
			}, deadlineMs);
			this.#pending.set(request.id, {
				resolve: (response) => {
					clearTimeout(deadline);
					resolve(response);
				},
				reject: (error) => {
					clearTimeout(deadline);
					reject(error);
				}
			});
			this.#worker.postMessage(request, transfer);
		});
	}
};
// src/platform/seat-play.ts
var defaultDeps = {
	roomState,
	post: postRoomCommand,
	makeBackend: (feed, packs, gameKey) => new WorkerSeatBackend(feed, packs, void 0, gameKey),
	packs: loadedPacks,
	packsPending: startupPacksPending,
	packsLoaded: startupPacksLoaded,
	watch: watchRoomGame
};
/**
* Guest only, once `state.started`: opens the room's game for this device to play from its seats. Never throws; a
* failure is a message key to show. Falls back to the watch view for a guest who has nothing to act for.
*/
async function playRoomGame(deps = defaultDeps) {
	const state = deps.roomState();
	if (state.role !== "guest" || !state.roomId) return {
		ok: false,
		message: "watch.link.gone"
	};
	const heroes = heroesOfSeats(state);
	if (heroes.length === 0) {
		const watched = await deps.watch();
		return watched.ok ? {
			ok: true,
			kind: "watch",
			host: watched.host
		} : watched;
	}
	if (deps.packsPending()) await deps.packsLoaded();
	const channel = new MessageChannel();
	if (!deps.post({
		kind: "room-follow",
		port: channel.port1
	}, [channel.port1])) return {
		ok: false,
		message: "watch.link.gone"
	};
	const host = new SeatEngineHost(deps.makeBackend(channel.port2, deps.packs(), state.gid === null ? void 0 : gameKeyOf(state, null)), {
		proposesConcede: () => deps.roomState().competitive !== null,
		leaveSeats: () => {
			for (const seat of deps.roomState().mySeats) deps.post({
				kind: "room-seat",
				op: "release",
				seat
			});
		}
	});
	const dispose = host.dispose.bind(host);
	host.dispose = () => {
		deps.post({ kind: "room-unfollow" });
		dispose();
	};
	try {
		await host.join();
		await host.setPlayers(heroes);
		return {
			ok: true,
			kind: "seat",
			host
		};
	} catch (cause) {
		host.dispose();
		return {
			ok: false,
			message: watchFailureKey(cause)
		};
	}
}
var seated = null;
/** The seat's host while the board shows the room's game from a seat, else null. */
function activeSeat() {
	return seated?.seat ?? null;
}
/**
* Puts an opened seat on the session and publishes its table: a scene started after this (the board) plays the room's
* game. Replaces a seat already up. `rooms` is the stream of the room's states (the heroes follow it).
*/
async function enterSeatGame(host, rooms = onRoomState, finished = onRoomPlayFinished) {
	if (seated) leaveSeatGame();
	const store = new SessionStore(host);
	const { gameLog, villainReview } = appSession();
	const previous = swapSessionHost(host, store);
	let held = heroesOfSeats(roomState());
	const stopTracking = rooms((state) => {
		const next = heroesOfSeats(state);
		if (sameHeroes(held, next)) return;
		held = next;
		host.setPlayers(next).catch(() => void 0);
	});
	const rowChanged = () => {
		notifySaveDataChanged("game");
		if (seated) seated.refreshOnLeave = true;
		else refreshUnlocks().catch(() => void 0);
	};
	const stopSaved = host.onSaved?.(rowChanged) ?? (() => void 0);
	const stopFinish = finished((record) => {
		if (record.role !== "guest") return;
		host.finishRoomPlay(record).then((written) => {
			if (written) rowChanged();
		}).catch(() => void 0);
	});
	seated = {
		seat: host,
		...previous,
		gameLog,
		villainReview,
		stopTracking,
		stopFinish: () => {
			stopFinish();
			stopSaved();
		}
	};
	setSeatLeaver(leaveSeatGame);
	setSeatGameUp(true);
	try {
		await store.open();
	} catch (cause) {
		leaveSeatGame();
		throw cause;
	}
	if (store.state.status === "failed") {
		const error = store.state.error ?? "the room's game could not be shown";
		leaveSeatGame();
		throw new Error(error);
	}
	return store;
}
/** Puts the device's own host and store back and closes the seat (its worker with it). Nothing to do when none is up. */
function leaveSeatGame() {
	const current = seated;
	if (!current) return;
	seated = null;
	setSeatLeaver(null);
	setSeatGameUp(false);
	current.stopTracking();
	current.stopFinish();
	const { store } = swapSessionHost(current.host, current.store);
	const session = appSession();
	session.gameLog = current.gameLog;
	session.villainReview = current.villainReview;
	store.dispose();
	current.seat.dispose();
	if (current.refreshOnLeave) refreshUnlocks().catch(() => void 0);
}
export { playRoomGame as i, enterSeatGame as n, leaveSeatGame as r, activeSeat as t };
