import { d as saveGuidePrefs, i as loadGuidePrefs } from "./guide-prefs-CzNMKVzA.js";
// src/guide/guide-store.ts
/**
* The app's one live `GuidePrefs` value (docs/guided-mode.md §4 G2b): loaded once from `localStorage` the same way
* `progression/progression.ts` exposes its own `unlocks()` singleton, written back on every change, and broadcast
* to whoever is drawing a guide control right now.
*
* `guide-prefs.ts` stays pure data plus pure helpers (`withLevel`, `silenceWarning`, …) with no notion of "the
* current one" — this module is the thin wiring layer over it, so a scene never has to read/parse/write
* `localStorage` itself, the same division `unlocks.ts`/`progression.ts` already draw.
*/
var current = null;
var listeners = /* @__PURE__ */ new Set();
/**
* A read-only "for this run only" guide level (guided mode G6c, `docs/guided-mode.md` §4's "How to play" hub:
* "Modules always run at Full for that run only, the saved level stays untouched"). `guide/start-tutorial.ts` sets
* this to `"full"` before starting a lesson from the hub, so every caller reading `guidePrefs().level` right now —
* the hint heuristics (`view/guide-hints.ts` via `scenes/board/controller.ts`), the opportunistic tips, the guide
* mount itself — sees Full without a single write to `mc-guide`.
*
* `current` always holds the *real* saved prefs; only `guidePrefs()`'s return value is faked. `setGuidePrefs`
* below restores the real saved `level` before persisting, so a `markLessonDone`/`markAspectLessonDone` call made
* during an overridden run (which necessarily reads `guidePrefs()` first) can never leak the override into
* `localStorage`.
*/
var runLevelOverride = null;
/** The current guide prefs, read from `localStorage` once and cached after that — `level` reflects the run
* override, if one is set (see `runLevelOverride`'s own doc comment above). */
function guidePrefs() {
	current ??= loadGuidePrefs();
	return runLevelOverride ? {
		...current,
		level: runLevelOverride
	} : current;
}
/** Replaces the current guide prefs, persists them, and notifies every listener (`onGuidePrefsChange`). Restores
* the real saved `level` first if a run override is active, so an overridden read-modify-write never persists the
* override (see `runLevelOverride`'s own doc comment). */
function setGuidePrefs(next) {
	current = runLevelOverride && current ? {
		...next,
		level: current.level
	} : next;
	saveGuidePrefs(current);
	for (const listener of listeners) listener(guidePrefs());
}
/** Sets or clears the run-only guide level override (`runLevelOverride`'s own doc comment). Notifies every
* listener, same as `setGuidePrefs`, so a live guide surface redraws immediately. */
function setGuideRunLevelOverride(level) {
	runLevelOverride = level;
	if (!current) return;
	const prefs = guidePrefs();
	for (const listener of listeners) listener(prefs);
}
/** Subscribes to every future `setGuidePrefs` call. Returns an unsubscribe function. */
function onGuidePrefsChange(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
/**
* Device sync wrote `mc-guide` (another device's prefs arrived): forgets the cached value, reads the stored one and tells
* every listener, so the next setter builds on what is stored and not on what this session read earlier.
*/
function reloadGuidePrefsFromStorage() {
	current = loadGuidePrefs();
	const prefs = guidePrefs();
	for (const listener of listeners) listener(prefs);
}
export { setGuideRunLevelOverride as a, setGuidePrefs as i, onGuidePrefsChange as n, reloadGuidePrefsFromStorage as r, guidePrefs as t };
