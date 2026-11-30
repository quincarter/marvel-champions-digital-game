import { r as withLoadedPacks } from "./game-packs-BubFS9oL.js";
import { t as MemoryGameStorage } from "./game-storage-DtGzLCd2.js";
import { t as EngineSessionCore } from "./session-core-nZsStAzY.js";
// src/engine/local-host.ts
/**
* The in-thread `EngineHost`, for Vitest and for debugging without a worker.
*
* Its methods are async to match the interface, but they resolve on the
* microtask queue, so a test can `await host.dispatch(...)` and read the
* store synchronously afterwards.
*
* It keeps games in memory by default. Pass the same `GameStorage` to two
* hosts and the second can resume what the first played — the in-thread
* stand-in for "refresh the page".
*/
var LocalEngineHost = class {
	#core;
	#listeners = /* @__PURE__ */ new Set();
	#cardPool = null;
	constructor(storage = new MemoryGameStorage()) {
		this.#core = new EngineSessionCore({ storage });
	}
	async start(config) {
		return this.#begin(await this.#core.start(withLoadedPacks(config)));
	}
	async resume(gameId) {
		return this.#begin(await this.#core.resume(gameId));
	}
	async dispatch(command) {
		const result = this.#core.dispatch(command);
		if (!result.ok) return {
			ok: false,
			error: result.error
		};
		const update = this.#hydrate(result.snapshot);
		this.#publish(update);
		return {
			ok: true,
			update
		};
	}
	async rewindTo(commandCount, options) {
		const snapshot = await this.#core.rewindTo(commandCount, options);
		const update = this.#hydrate(snapshot);
		this.#publish(update);
		return update;
	}
	async legalActions(playerId) {
		return this.#core.legalActions(playerId);
	}
	async judgePayment(playerId, payment) {
		return this.judgePaymentNow(playerId, payment);
	}
	judgePaymentNow(playerId, payment) {
		return this.#core.judgePayment(playerId, payment);
	}
	subscribe(listener) {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	}
	async save() {
		return this.#core.save();
	}
	latestSave() {
		return this.#core.latestSave();
	}
	activeSaves() {
		return this.#core.activeSaves();
	}
	retireSave(gameId) {
		return this.#core.retireSave(gameId);
	}
	recordRoomPlay(gameId, roomPlay) {
		return this.#core.recordRoomPlay(gameId, roomPlay);
	}
	listSaves() {
		return this.#core.listSaves();
	}
	backfillSummaries(ids) {
		return this.#core.backfillSummaries(ids);
	}
	/** Resolves once every queued write has settled — so a test can "refresh" after it. */
	flushed() {
		return this.#core.flushed();
	}
	dispose() {
		this.#listeners.clear();
	}
	#begin(started) {
		this.#cardPool = started.cardPool;
		const update = this.#hydrate(started.snapshot);
		this.#publish(update);
		return update;
	}
	/** Re-attaches the card pool so consumers get a complete `GameState`. */
	#hydrate(snapshot) {
		if (!this.#cardPool) throw new Error("the engine session has not been started");
		const pool = this.#cardPool;
		return {
			version: snapshot.version,
			state: {
				...snapshot.state,
				cardPool: this.#cardPool
			},
			events: snapshot.events,
			legal: snapshot.legal,
			record: snapshot.record,
			saveError: snapshot.saveError,
			config: snapshot.config,
			...snapshot.gameId !== void 0 ? { gameId: snapshot.gameId } : {},
			...snapshot.adjusted ? { adjusted: snapshot.adjusted } : {},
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
			})) } : {}
		};
	}
	#publish(update) {
		for (const listener of [...this.#listeners]) listener(update);
	}
};
export { LocalEngineHost as t };
