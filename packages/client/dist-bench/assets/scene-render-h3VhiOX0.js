import { t as settleElements } from "./element-settle-mwDfdOgy.js";
// src/dom/scene-render.ts
/**
* # Scene render turns
* The one lifecycle a scene's panel render goes through: set the page's properties, wait for the tree to settle, then wire
* what reads the drawn page (the route's stops, picture leases, the hover). A scene made each of those waits by hand, and
* each forgot a case: a settle that failed was wired as if it had settled, an obsolete wait ran to its timeout, and a render
* that was superseded or closed still finished.
*
* `render(page, done)` starts a turn. It ends the previous turn (its wait is aborted, not left to time out), and calls
* `done` only when the page settled and the turn is still the latest and the scene still alive. `after(page, fn)` gives a
* later step (a focus after a render) the same rule: it runs `fn` only if the turn it was asked in is current and settled.
* `close()` ends the current turn and any later one; call it from the scene's shutdown.
*
* Each turn has one lifetime signal, shared by its `render` wait and every `after` asked during it: it aborts when a newer
* turn replaces it and on `close()`, so no wait of a finished turn is left to run to its timeout.
*
* A wiring callback that throws is reported to `onWiringError` (default `console.error`) and never becomes an unhandled
* rejection, so a scene need not catch its own callbacks.
*
*   #turns = new SceneRender(() => this.#alive);
*   this.#turns.render(page, () => this.#wire(model));
*   // on shutdown: this.#turns.close();
*/
var SceneRender = class {
	#alive;
	#options;
	#onWiringError;
	#generation = 0;
	/** The current turn's lifetime: aborted when a newer turn starts and on close. */
	#life = new AbortController();
	#closed = false;
	constructor(alive = () => true, options = {}) {
		const { onWiringError, ...settle } = options;
		this.#alive = alive;
		this.#options = settle;
		this.#onWiringError = onWiringError ?? ((error) => console.error("SceneRender wiring:", error));
	}
	/** Whether `turn` (a number `render` returned) is still the latest turn of a scene that is still open. */
	current(turn) {
		return !this.#closed && turn === this.#generation && this.#alive();
	}
	/** Runs a wiring callback; a throw is reported, not left to reject a detached promise. Returns whether it completed. */
	#run(fn) {
		try {
			fn();
			return true;
		} catch (error) {
			try {
				this.#onWiringError(error);
			} catch {}
			return false;
		}
	}
	/**
	* Ends the turn in flight and starts a new one: awaits the page's settle, then calls `done` if it succeeded and is current.
	* `failed` is called instead when this turn is still the latest but the page did not settle (a timeout, an update that
	* rejected), for a scene that holds a flag while it waits. A superseded or closed turn calls neither.
	*/
	render(page, done, failed) {
		this.#life.abort();
		this.#life = new AbortController();
		const turn = ++this.#generation;
		if (this.#closed) {
			this.#life.abort();
			return turn;
		}
		const signal = this.#life.signal;
		settleElements(page, () => this.current(turn), {
			...this.#options,
			signal
		}).then((settled) => {
			if (!this.current(turn)) return;
			if (settled) this.#run(done);
			else if (failed) this.#run(failed);
		});
		return turn;
	}
	/**
	* Waits for the page the way `render` does, on the current turn's lifetime, then runs `fn`: only for a settled page, on
	* the latest turn, while open. A newer turn or `close()` ends the wait at once.
	*/
	async after(page, fn) {
		const turn = this.#generation;
		if (!await settleElements(page, () => this.current(turn), {
			...this.#options,
			signal: this.#life.signal
		}) || !this.current(turn)) return false;
		return this.#run(fn);
	}
	/** The scene is shutting down: the wait in flight ends and nothing more runs. Safe to call twice. */
	close() {
		this.#closed = true;
		this.#generation += 1;
		this.#life.abort();
	}
	/** The scene came back (a scene object is reused across starts). */
	reopen() {
		if (this.#closed) this.#life = new AbortController();
		this.#closed = false;
	}
};
export { SceneRender as t };
