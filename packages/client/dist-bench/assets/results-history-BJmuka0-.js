import { a as isCompetitiveSave, c as isLessonSave, i as isAdjustedSave } from "./game-storage-DtGzLCd2.js";
// src/view/results-history.ts
var DIFFICULTIES = [
	"standard",
	"expert",
	"extreme"
];
/** A stable string form of `DeckKey`, safe to use as a `Map`/object key or a list `key` prop. */
function deckKeyToString(key) {
	return key.kind === "starter" ? `starter:${key.starterDeckId}` : `custom:${key.deckId}`;
}
var PLAYED_STATUSES = /* @__PURE__ */ new Set([
	"won",
	"lost",
	"tie",
	"abandoned",
	"active"
]);
function emptyTally() {
	return {
		wins: 0,
		losses: 0,
		gamesPlayed: 0,
		bestClearRounds: null
	};
}
/** A competitive game's status, read as a result: played only, so never a win or a loss (issue #883). */
var resultStatusOf = (meta) => isCompetitiveSave(meta) ? "tie" : meta.status;
function foldInto(tally, meta) {
	const status = resultStatusOf(meta);
	return {
		wins: tally.wins + (status === "won" ? 1 : 0),
		losses: tally.losses + (status === "lost" ? 1 : 0),
		gamesPlayed: tally.gamesPlayed + 1,
		bestClearRounds: status === "won" ? tally.bestClearRounds === null ? meta.round : Math.min(tally.bestClearRounds, meta.round) : tally.bestClearRounds
	};
}
/** The seat's deck key, or `null` when it's an unattributed custom seat (see doc comment). */
function keyOfSeat(seat) {
	if ("starterDeckId" in seat) return {
		kind: "starter",
		starterDeckId: seat.starterDeckId
	};
	return seat.deckId ? {
		kind: "custom",
		deckId: seat.deckId
	} : null;
}
/** Every distinct `DeckKey` string a played game's seats resolve to, plus how many seats didn't resolve. */
function seatKeysOf(meta) {
	const keys = /* @__PURE__ */ new Set();
	let unattributedSeats = 0;
	for (const seat of meta.config.players) {
		const key = keyOfSeat(seat);
		if (key) keys.add(deckKeyToString(key));
		else unattributedSeats += 1;
	}
	return {
		keys,
		unattributedSeats
	};
}
/** `saves` is whatever `GameStorage.list()` returned — order doesn't matter, and the input isn't mutated. */
function resultsHistoryOf(saves) {
	const played = saves.filter((meta) => PLAYED_STATUSES.has(meta.status) && !isLessonSave(meta) && !isAdjustedSave(meta));
	const scenarioTallies = /* @__PURE__ */ new Map();
	const deckKeys = /* @__PURE__ */ new Map();
	const deckTallies = /* @__PURE__ */ new Map();
	let unattributedGameCount = 0;
	let unattributedSeatCount = 0;
	for (const meta of played) {
		const scenarioId = meta.config.scenarioId;
		let scenario = scenarioTallies.get(scenarioId);
		if (!scenario) {
			scenario = {
				byDifficulty: /* @__PURE__ */ new Map(),
				combined: emptyTally()
			};
			scenarioTallies.set(scenarioId, scenario);
		}
		const difficulty = meta.config.difficulty;
		scenario.byDifficulty.set(difficulty, foldInto(scenario.byDifficulty.get(difficulty) ?? emptyTally(), meta));
		scenario.combined = foldInto(scenario.combined, meta);
		const { keys, unattributedSeats } = seatKeysOf(meta);
		if (unattributedSeats > 0) {
			unattributedGameCount += 1;
			unattributedSeatCount += unattributedSeats;
		}
		for (const seat of meta.config.players) {
			const key = keyOfSeat(seat);
			if (!key) continue;
			const keyString = deckKeyToString(key);
			deckKeys.set(keyString, key);
		}
		for (const keyString of keys) {
			const deck = deckTallies.get(keyString) ?? {
				wins: 0,
				losses: 0,
				gamesPlayed: 0,
				lastPlayedAt: null
			};
			deck.wins += resultStatusOf(meta) === "won" ? 1 : 0;
			deck.losses += resultStatusOf(meta) === "lost" ? 1 : 0;
			deck.gamesPlayed += 1;
			deck.lastPlayedAt = deck.lastPlayedAt === null ? meta.updatedAt : Math.max(deck.lastPlayedAt, meta.updatedAt);
			deckTallies.set(keyString, deck);
		}
	}
	return {
		scenarios: [...scenarioTallies.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([scenarioId, entry]) => ({
			scenarioId,
			byDifficulty: Object.fromEntries(DIFFICULTIES.filter((difficulty) => entry.byDifficulty.has(difficulty)).map((difficulty) => [difficulty, entry.byDifficulty.get(difficulty)])),
			combined: entry.combined
		})),
		decks: [...deckTallies.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([keyString, tally]) => ({
			key: deckKeys.get(keyString),
			...tally
		})),
		unattributedGameCount,
		unattributedSeatCount
	};
}
export { resultsHistoryOf as n, deckKeyToString as t };
