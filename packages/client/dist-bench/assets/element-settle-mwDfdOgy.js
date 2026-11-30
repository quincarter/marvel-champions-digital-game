import { d as composedSelfAndElements } from "./dom-ring-DIjOu6gq.js";
// src/dom/element-settle.ts
/**
* Waits until a page of custom elements has finished rendering: its own update, then its children's (which only exist, or
* only changed, once their parent rendered), through open shadow roots, to any depth. A scene calls it after setting a
* page's properties and before it reads the page's focus stops or rects (`dom/element-stops.ts`). This is the one
* render-settle helper: it stops on a stable tree (a pass that finds no update in flight and no element it has not
* already seen), so a deeply composed page settles in as many passes as it has levels, not a fixed four.
*
* It resolves true only for a tree that is stable. It never rejects, and it never waits forever: every way it can fail to
* settle resolves false, and the caller must not wire the page as if it had settled.
*
* - **Cancellation.** `isCurrent` is the scene's lifecycle guard (its draw generation, its alive flag), `signal` its
*   `AbortSignal`. Both are watched while an update is awaited, not only between passes: a child whose `updateComplete`
*   never resolves (not yet connected, an overridden update) is let go as soon as the guard fails or the signal aborts.
* - **Timeout.** `timeoutMs` (default 5 s) bounds the whole wait; the tree is reported as not settled.
* - **Errors.** An element whose update rejects is reported to `onError` (default: `console.error`), once, and the wait
*   resolves false. It fails fast: a child that rejects ends the wait at once, even while a sibling's update never
*   resolves, so a hang can never hide another child's real failure. Every child that rejected by then is reported, each
*   once. A timeout is reported the same way. Plain cancellation is not an error and is not reported.
*/
var MAX_PASSES = 64;
var DEFAULT_TIMEOUT_MS = 5e3;
/** How often the guard is read while an update is awaited. */
var GUARD_POLL_MS = 25;
var isUpdating = (element) => "updateComplete" in element && element.updateComplete instanceof Promise;
/** Every element under (and including) `root` that renders through Lit, over the rendered tree (`composed-tree.ts`). */
function updatingUnder(root) {
	return composedSelfAndElements(root).filter(isUpdating);
}
/**
* Resolves true once the tree under `root` is stable (and `isCurrent`, if given, still holds); false when `isCurrent` stopped
* holding, the signal aborted, the timeout passed, an update rejected, or the pass budget ran out with the tree still updating.
*/
async function settleElements(root, isCurrent = () => true, options = {}) {
	const { signal, timeoutMs = DEFAULT_TIMEOUT_MS, onError = (error) => console.error("settleElements:", error) } = options;
	let cleanup = [];
	let stopNow = () => void 0;
	/** Every rejection seen so far, in order: a handler is attached to each update as it is awaited. */
	const failures = [];
	let failNow = () => void 0;
	const failed = new Promise((resolve) => {
		failNow = () => resolve("failed");
	});
	/** Reports every rejection collected (after a tick, so siblings that rejected alongside the first are in), each once. */
	const reportFailures = async () => {
		await new Promise((resolve) => setTimeout(resolve, 0));
		for (const reason of failures.splice(0)) onError(reason);
	};
	/** Resolves when the wait must end early; one promise for the whole run. */
	const stopped = new Promise((resolve) => {
		stopNow = resolve;
		const cancelled = () => resolve({ kind: "cancelled" });
		if (signal) {
			if (signal.aborted) cancelled();
			signal.addEventListener("abort", cancelled, { once: true });
			cleanup.push(() => signal.removeEventListener("abort", cancelled));
		}
		const timer = setTimeout(() => resolve({ kind: "timeout" }), timeoutMs);
		cleanup.push(() => clearTimeout(timer));
		const poll = setInterval(() => {
			if (!isCurrent()) cancelled();
		}, GUARD_POLL_MS);
		cleanup.push(() => clearInterval(poll));
	});
	try {
		let seen = /* @__PURE__ */ new Set();
		for (let pass = 0; pass < MAX_PASSES; pass++) {
			if (!isCurrent() || signal?.aborted) return false;
			const now = updatingUnder(root);
			const fresh = now.filter((element) => !seen.has(element));
			const pending = now.filter((element) => element.isUpdatePending);
			if (fresh.length === 0 && pending.length === 0 && pass > 0) return true;
			seen = new Set(now);
			const updates = now.map((element) => {
				const update = element.updateComplete;
				update.then(void 0, (reason) => {
					failures.push(reason);
					failNow();
				});
				return update.then(() => void 0, () => void 0);
			});
			const outcome = await Promise.race([
				Promise.all(updates),
				failed,
				stopped
			]);
			if (outcome === "failed") {
				await reportFailures();
				return false;
			}
			if (outcome !== void 0 && !Array.isArray(outcome)) {
				if (outcome.kind === "timeout") {
					await reportFailures();
					onError(/* @__PURE__ */ new Error(`the page did not settle within ${timeoutMs} ms`));
				}
				return false;
			}
			if (failures.length > 0) {
				await reportFailures();
				return false;
			}
		}
		return false;
	} finally {
		for (const undo of cleanup) undo();
		cleanup = [];
		stopNow({ kind: "cancelled" });
	}
}
export { settleElements as t };
