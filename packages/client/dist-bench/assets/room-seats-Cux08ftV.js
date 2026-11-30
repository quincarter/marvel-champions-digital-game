import { n as mySeatsOf } from "./room-play-DUOxtgzl.js";
import { a as isCompetitiveSave, i as isAdjustedSave } from "./game-storage-DtGzLCd2.js";
// src/progression/room-seats.ts
/**
* One row per room game (#909). A synced account can hold a game as the host's row on one device and as a seated
* guest's row on another: the same game (`roomPlay.gameKey`), so it counts once. The host's row is the base (else the
* newest by `updatedAt`, ties to the first), and its `mySeats` (and `friends`) become the union of both rows', so a
* seat held on either device is credited. Rows without `roomPlay` pass through; order follows each game's first row.
*/
function mergeRoomGames(rows) {
	const groups = /* @__PURE__ */ new Map();
	for (const row of rows) {
		const key = row.roomPlay?.gameKey;
		if (key !== void 0) groups.set(key, [...groups.get(key) ?? [], row]);
	}
	const out = [];
	const done = /* @__PURE__ */ new Set();
	for (const row of rows) {
		const key = row.roomPlay?.gameKey;
		if (key === void 0) {
			out.push(row);
			continue;
		}
		if (done.has(key)) continue;
		done.add(key);
		const group = groups.get(key);
		if (group.length === 1) {
			out.push(row);
			continue;
		}
		let base = group[0];
		for (const candidate of group.slice(1)) {
			const hostBeats = candidate.roomPlay.role === "host" && base.roomPlay.role !== "host";
			const sameRole = candidate.roomPlay.role === base.roomPlay.role;
			if (hostBeats || sameRole && (candidate.updatedAt ?? 0) > (base.updatedAt ?? 0)) base = candidate;
		}
		const mySeats = [...new Set(group.flatMap((r) => r.roomPlay.mySeats))];
		const friends = [...new Set(group.flatMap((r) => r.roomPlay.friends ?? []))];
		out.push({
			...base,
			roomPlay: {
				...base.roomPlay,
				mySeats,
				...base.roomPlay.friends === void 0 ? {} : { friends }
			}
		});
	}
	return out;
}
/** A game played in a room, as host or guest. */
var isRoomRow = (row) => row.roomPlay !== void 0;
/** A Civil War Competitive game: played only for everything but the competitive achievements. */
var isCompetitiveRow = (row) => isCompetitiveSave(row);
/** True for a room row where this device held at least one seat; every row played alone has them all. */
var holdsASeat = (row) => mySeatsOf(row).length > 0;
/**
* Whether a row earns anything: not adjusted, not a Cheats room, and, for a room game, a seat of this device in it. A
* game played alone always counts (its seats are all this device's, even a record that lists none).
*/
function countsForAchievements(row) {
	if (isAdjustedSave(row)) return false;
	if (row.roomPlay?.cheats === true) return false;
	return isRoomRow(row) ? holdsASeat(row) : true;
}
/** The 0-based seat indexes of a row this device holds (seat `pN` is `config.players[N - 1]`). */
function mySeatIndexesOf(row) {
	const mine = new Set(mySeatsOf(row));
	return row.config.players.flatMap((_, index) => mine.has(`p${index + 1}`) ? [index] : []);
}
/** The game rows of a history, as `MultiplayerFacts`. `skip` drops lessons and custom-content games. */
function multiplayerFactsOf(saves, skip, watched) {
	const rows = [];
	const competitiveRows = [];
	const hostedRows = [];
	for (const save of mergeRoomGames(saves)) {
		if (save.status !== "won" && save.status !== "lost" || skip(save)) continue;
		if (isAdjustedSave(save) || save.roomPlay?.cheats === true) continue;
		const row = {
			save,
			won: save.status === "won",
			summary: save.summary ?? null,
			roomPlay: save.roomPlay,
			config: save.config,
			mySeats: mySeatsOf(save),
			mySeatIndexes: mySeatIndexesOf(save)
		};
		if (save.roomPlay?.role === "host") hostedRows.push(row);
		if (!countsForAchievements(save)) continue;
		(isCompetitiveRow(save) ? competitiveRows : rows).push(row);
	}
	return {
		rows,
		competitiveRows,
		hostedRows,
		watched
	};
}
/** Identity helper that type-checks a definition (`tracked`, `showProgress` and `points` default as in `def`). */
var multiplayerDef = (fields) => fields;
/** `{ current, target }` with current capped at target, as `achievements.ts` does. */
var progressCount = (current, target) => ({
	current: Math.min(current, target),
	target
});
export { mySeatIndexesOf as a, multiplayerFactsOf as i, mergeRoomGames as n, progressCount as o, multiplayerDef as r, countsForAchievements as t };
