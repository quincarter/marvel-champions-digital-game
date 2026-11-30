import { a as isCompetitiveSave, c as isLessonSave, o as isCurrentSchema, p as writtenByNewerApp } from "./game-storage-DtGzLCd2.js";
import { t as CLIENT_VERSION } from "./version-CV8y2rRT.js";
import { n as aspectStampOf, t as aspectName } from "./aspect-stamp-CfxuPBrd.js";
import { c as queryScoreOf } from "./deck-search-BIRMHXTh.js";
import { n as gameLabelOf } from "./continue-label-Wy4wmbIM.js";
// src/view/past-games-model.ts
/**
* Past games (issue #706): the catalog of finished games saved on this device, each one to look over, watch as a
* replay, share as a link or export (`scenes/past-games.ts` draws it). Plain data and geometry here.
*
* A past game is a save whose game is over: won, lost, or left unfinished (retired from the in-progress list, which
* marks it `abandoned`). Saves this build cannot replay are left out: one a newer build wrote, one of a retired schema
* (`incompatible`), and an aspect or mechanic lesson (a scripted demonstration, not a game the player played). A game
* retired before its first move has nothing to watch and is left out too.
*
* Each row says how the game went before it is watched: the villain and the heroes, won or lost and why (the villain
* defeated, the scheme completed, every hero defeated), how many rounds, and which heroes fell and which stood. Who
* fell is the game summary's (`engine/game-summary.ts`), written when a game ends; a game with no summary (one left
* unfinished, or one from before summaries) says only what its save knows.
*/
/** The filter tabs along the top: every game, or only the wins or the losses. */
var PAST_GAME_FILTERS = [
	"all",
	"won",
	"lost"
];
function resultOf(save) {
	switch (save.status) {
		case "won": return "won";
		case "lost": return "lost";
		case "tie": return "tie";
		case "abandoned": {
			const outcome = save.outcome;
			return outcome?.result === "conceded" || outcome?.result === "teams" && outcome.reason === "teamConceded" ? "conceded" : "unfinished";
		}
		default: return null;
	}
}
function reasonOf(save, result) {
	if (result === "unfinished") return "unfinished";
	if (result === "conceded") return "conceded";
	const outcome = save.outcome;
	if (outcome?.result === "teams") return "competitive";
	if (outcome?.result === "win") return "villainDefeated";
	if (outcome?.reason === "mainSchemeCompleted") return "schemeCompleted";
	if (outcome?.reason === "allPlayersDefeated") return "heroesDefeated";
	if (outcome?.reason === "cardAbility") return "cardLoss";
	if (outcome?.reason === "encounterDeckExhausted") return "encounterDeckExhausted";
	if (outcome) return "unknown";
	switch (save.summary?.lossReason) {
		case "schemeCompleted": return "schemeCompleted";
		case "playersDefeated": return "heroesDefeated";
		case "conceded": return "conceded";
		case null: return result === "won" ? "villainDefeated" : "unknown";
		default: return "unknown";
	}
}
/** Whether a save belongs in the catalog: a game over that this build can replay (see the module comment). */
function isPastGame(save, appVersion = CLIENT_VERSION) {
	return resultOf(save) !== null && save.commandCount > 0 && isCurrentSchema(save) && !isLessonSave(save) && !writtenByNewerApp(save, appVersion);
}
/** `names` widened with the game's own packs, when it carries any and the names know how. */
function namesOf(save, names) {
	const packs = save.config.packs;
	return packs && packs.length > 0 && names.forPacks ? names.forPacks(packs) : names;
}
var TOP_CARDS = 3;
/** An aspect's display word from the app's one name table (`aspectName`): "'Pool", never "Pool". */
var aspectWordOf = (aspect) => aspectName(aspect);
var plainWord = (word) => word.toLowerCase().replace(/^'/, "");
/**
* A seat's aspect words that its deck's name does not already say ("Spider-Man (Justice)" says Justice), compared
* without case or the 'Pool apostrophe, against the same display words the row shows.
*/
function aspectsNotInName(deckName, aspects) {
	const name = deckName === null ? "" : plainWord(deckName);
	return aspects.filter((aspect) => !name.includes(plainWord(aspect)));
}
/** The deck a seat played (#756): the summary's record of it, else the game's own config seat. */
function deckNameOf(seat, player, names) {
	const starter = seat?.starterDeckId ?? (player && "starterDeckId" in player ? player.starterDeckId : void 0);
	if (starter) return names.starterDeckName(starter) ?? null;
	return seat?.deckName ?? (player && !("starterDeckId" in player) ? player.deckName ?? null : null);
}
function topCardsOf(plays, names) {
	return Object.entries(plays).map(([cardId, count]) => ({
		cardId,
		name: names.cardName?.(cardId) ?? cardId,
		count
	})).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, TOP_CARDS);
}
function seatsOf(save, names) {
	const named = (identityCardId) => names.identityName(identityCardId) ?? identityCardId;
	const result = resultOf(save);
	const unfinished = result === "unfinished" || result === "conceded";
	const summarized = save.summary?.seats;
	if (summarized && summarized.length > 0) return summarized.flatMap((seat, index) => seat.satOut === true ? [] : [{
		identityCardId: seat.identityCardId,
		name: named(seat.identityCardId),
		fell: seat.defeated ? true : unfinished ? null : false,
		damage: seat.damage,
		thwart: seat.thwart,
		aspects: (seat.aspects ?? []).map((aspect) => aspectWordOf(aspect)),
		aspectIds: [...seat.aspects ?? []],
		deckName: deckNameOf(seat, save.config.players[index], names),
		topCards: topCardsOf(seat.plays ?? {}, names)
	}]);
	const wiped = reasonOf(save, resultOf(save) ?? "unfinished") === "heroesDefeated";
	return save.config.players.flatMap((player) => {
		const identity = "identityCardId" in player ? player.identityCardId : names.starterIdentity(player.starterDeckId);
		if (!identity) return [];
		const ownAspects = "identityCardId" in player ? player.aspects ?? [] : names.starterAspects?.(player.starterDeckId) ?? [];
		return [{
			identityCardId: identity,
			name: named(identity),
			fell: wiped ? true : null,
			damage: null,
			thwart: null,
			aspects: ownAspects.map((aspect) => aspectWordOf(aspect)),
			aspectIds: [...ownAspects],
			deckName: deckNameOf(null, player, names),
			topCards: []
		}];
	});
}
/** The catalog's rows for `filter`, most recently ended first. */
function pastGameRowsOf(saves, allNames, filter = "all", appVersion = CLIENT_VERSION, query = "") {
	return saves.filter((save) => isPastGame(save, appVersion)).filter((save) => inTab(save, filter)).sort((a, b) => b.updatedAt - a.updatedAt).map((save) => {
		const result = resultOf(save);
		const names = namesOf(save, allNames);
		return {
			id: save.id,
			title: gameLabelOf(save.config, names),
			scenarioId: save.config.scenarioId,
			campaign: save.campaignId === null ? null : names.campaignName(save.campaignId) ?? save.campaignId,
			result,
			reason: reasonOf(save, result),
			round: save.round,
			endedAt: save.updatedAt,
			playedMs: save.playedMs ?? null,
			villainCardId: names.scenarioCardId(save.config.scenarioId) ?? null,
			villainName: names.scenarioName(save.config.scenarioId) ?? null,
			seats: seatsOf(save, names),
			save
		};
	}).filter((row) => pastGameMatches(row, query));
}
/**
* Whether a row matches the search box: every word of `query` finds a hero's name, the villain or scenario, the title,
* a deck's name, the campaign or an aspect, through the app's one fuzzy matcher (`queryScoreOf`: accents and case
* ignored, a typo or a letter left out forgiven, partial words). An empty query matches every row. The names are the
* ones the row shows, so they follow the language the screen is in.
*/
function pastGameMatches(row, query) {
	if (query.trim() === "") return true;
	return queryScoreOf(query, {
		primary: [
			row.title,
			row.villainName,
			...row.seats.map((seat) => seat.name),
			...row.seats.map((seat) => seat.deckName),
			row.campaign
		],
		secondary: row.seats.flatMap((seat) => seat.aspects)
	}) !== null;
}
/** How many past games each filter holds, for the tabs' counts. */
function pastGameCounts(saves, appVersion = CLIENT_VERSION, search) {
	if (search && search.query.trim() !== "") {
		const rows = pastGameRowsOf(saves, search.names, "all", appVersion, search.query);
		const won = rows.filter((row) => row.result === "won").length;
		const lost = rows.filter((row) => row.result === "lost").length;
		return {
			all: rows.length,
			won,
			lost
		};
	}
	const past = saves.filter((save) => isPastGame(save, appVersion));
	return {
		all: past.length,
		won: past.filter((save) => inTab(save, "won")).length,
		lost: past.filter((save) => inTab(save, "lost")).length
	};
}
/**
* Whether a save belongs under a filter tab. A competitive game counts as played only (the owner, 2026-11-20; issue
* #883): it is listed under All, never under Won or Lost, whatever its team's result.
*/
function inTab(save, filter) {
	if (filter === "all") return true;
	return !isCompetitiveSave(save) && resultOf(save) === filter;
}
/** Whole minutes played, at least one: "42". Null when the save didn't count the time. */
function playedMinutesOf(playedMs) {
	return playedMs === null ? null : Math.max(1, Math.round(playedMs / 6e4));
}
/**
* Who fell and who stood, for the row's last line: the fallen first, then those who stood. Heroes the save cannot
* speak for are not listed; an empty answer means there is nothing to say.
*/
function seatFatesOf(seats) {
	const fell = seats.filter((seat) => seat.fell === true).map((seat) => seat.name);
	return {
		fell,
		stood: seats.filter((seat) => seat.fell === false).map((seat) => seat.name),
		wiped: seats.length > 0 && fell.length === seats.length
	};
}
/** The four per-game actions in the details: Watch, then Share, Export and Log. */
var PAST_GAME_ACTIONS = [
	"watch",
	"share",
	"export",
	"log"
];
var CORE_ASPECTS = [
	"aggression",
	"justice",
	"protection",
	"leadership",
	"pool",
	"basic"
];
var isCoreAspect = (aspect) => CORE_ASPECTS.includes(aspect);
/** A short code for each aspect, for a chip too narrow to spell it. */
var ASPECT_CODE = {
	aggression: "AGG",
	justice: "JUS",
	protection: "PRO",
	leadership: "LDR",
	pool: "'PL",
	basic: "BAS"
};
/**
* The aspect chips of a hero's picture, as the words each can say: one per aspect the seat's deck used (the ones the app
* has a frame color for, each once), in the deck's order. A seat with none gets none. `mc-aspect-stamps` writes the one
* that fits its width; the order and the aspects are `aspectChipsOf`'s.
*/
function aspectBadgesOf(aspectIds) {
	return [...new Set(aspectIds.filter(isCoreAspect))].map((id) => {
		const stamp = aspectStampOf(id);
		return {
			id,
			full: stamp.label.toUpperCase(),
			code: ASPECT_CODE[id],
			letter: stamp.label.replace(/^'/, "").charAt(0).toUpperCase()
		};
	});
}
/**
* Whether the details sit in a side panel beside the list (desktop and tablet, either way up) or open as a popup over
* it (a phone).
*/
var pastGamesSidePanel = (width) => width >= 700;
/**
* Where a game's exported log stops short: the moves this build could replay (`ReplayInfo.length`) when a command
* failed or the replay ends before the log does, else null for a log that runs to the end.
*/
function partialLogStop(info) {
	return info && (info.failure !== null || info.length < info.total) ? info.length : null;
}
export { isPastGame as a, pastGameRowsOf as c, seatFatesOf as d, aspectsNotInName as i, pastGamesSidePanel as l, PAST_GAME_FILTERS as n, partialLogStop as o, aspectBadgesOf as r, pastGameCounts as s, PAST_GAME_ACTIONS as t, playedMinutesOf as u };
