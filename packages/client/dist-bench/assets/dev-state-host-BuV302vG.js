import { di as sessionApply, fi as startSession, ti as legalActions } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { n as sealForTable } from "./hidden-reverse-OYP4jsIK.js";
import { t as judgePayment } from "./payment-verdict-B20P-zRR.js";
import { n as recordEvents, r as actingPlayer, t as emptyRecord } from "./game-record-Ct8Uw8l3.js";
// src/engine/dev-state-host.ts
/**
* A dev-only `EngineHost` that plays from a `GameState` someone else built, in the page's own thread.
*
* The app's host builds every game from a `SessionConfig`, and the campaign is not registered in the client yet, so
* there is no menu path to a game with a mission area (docs/phase7-wave8.md). A dev jump (`scenes/boot.ts`,
* `?screen=board&fixture=mission`) builds the state with the cards package's own test builder and hands it here. It is
* reached only through a dynamic import behind `__MC_TEST_HOOKS__`, so a production build never pulls it in. It keeps
* no storage: nothing here saves, resumes or rewinds.
*/
var DevStateHost = class {
	#initial;
	#deps;
	#listeners = /* @__PURE__ */ new Set();
	#session = null;
	#version = 0;
	#record = emptyRecord();
	constructor(initial, deps) {
		this.#initial = initial;
		this.#deps = deps;
	}
	/** Starts from the given state; the config only labels the update (a rematch is not offered for a dev state). */
	async start(config) {
		this.#session = startSession(this.#initial);
		this.#version = 0;
		this.#record = recordEvents(emptyRecord(), [], this.#initial, this.#deps);
		return this.#publish([], config);
	}
	async resume() {
		throw new Error("a dev state has nothing to resume");
	}
	async dispatch(command) {
		const session = this.#require();
		const result = sessionApply(session, command, this.#deps);
		if (!result.ok) return {
			ok: false,
			error: result.error
		};
		this.#session = result.session;
		this.#version += 1;
		this.#record = recordEvents(this.#record, result.events, result.session.state, this.#deps);
		return {
			ok: true,
			update: this.#publish(result.events, null)
		};
	}
	async rewindTo() {
		throw new Error("a dev state cannot be rewound");
	}
	async legalActions(playerId) {
		return legalActions(this.#require().state, playerId, this.#deps);
	}
	async judgePayment(playerId, payment) {
		return this.judgePaymentNow(playerId, payment);
	}
	judgePaymentNow(playerId, payment) {
		return {
			version: this.#version,
			verdict: judgePayment(this.#require().state, playerId, payment, this.#deps)
		};
	}
	subscribe(listener) {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	}
	async save() {
		const { log } = this.#require();
		return {
			initialState: log.initialState,
			commands: log.commands
		};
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
	async backfillSummaries() {
		return 0;
	}
	dispose() {
		this.#listeners.clear();
	}
	#publish(events, config) {
		const { state } = this.#require();
		const toAct = actingPlayer(state);
		const update = {
			version: this.#version,
			state: sealForTable(state),
			events,
			legal: toAct ? {
				playerId: toAct,
				actions: legalActions(state, toAct, this.#deps)
			} : null,
			record: this.#record,
			saveError: null,
			config
		};
		for (const listener of [...this.#listeners]) listener(update);
		return update;
	}
	#require() {
		if (!this.#session) throw new Error("the dev state has not been started");
		return this.#session;
	}
};
export { DevStateHost as t };
