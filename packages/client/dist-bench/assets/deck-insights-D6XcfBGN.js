import { a as isCompetitiveSave } from "./game-storage-DtGzLCd2.js";
import { n as mySeatsOf } from "./room-play-DUOxtgzl.js";
import { n as mergeRoomGames } from "./room-seats-Cux08ftV.js";
// src/view/deck-insights.ts
/** A room game with Cheats on counts for nothing, like an adjusted one (#909). */
var isRoomCheatSave = (meta) => meta.roomPlay?.cheats === true;
/** Whether the seat at `index` of the game's config is this device's (every seat, unless it is a room row). */
function isMySeatIndex(meta, index) {
	return mySeatsOf(meta).includes(`p${index + 1}`);
}
/** One row per room game, host and guest seats merged (`mergeRoomGames`, #909). */
var dedupeRoomGames = mergeRoomGames;
var blank = () => ({
	games: 0,
	wins: 0,
	losses: 0,
	lostToScheme: 0,
	lostToWipe: 0,
	tracked: 0,
	inDeck: {},
	usedIn: {},
	wonWith: {},
	damage: 0,
	thwart: 0,
	plays: {},
	activations: {}
});
var bump = (counts, id) => {
	counts[id] = (counts[id] ?? 0) + 1;
};
/** The deck key of a seat's config, or null for a saved deck seat from before decks carried ids. */
function deckKeyOfPlayer(player) {
	if ("starterDeckId" in player) return `starter:${player.starterDeckId}`;
	return player.deckId ? `custom:${player.deckId}` : null;
}
function addGame(into, won, lossReason, seat) {
	into.games++;
	if (won) into.wins++;
	else {
		into.losses++;
		if (lossReason === "schemeCompleted") into.lostToScheme++;
		if (lossReason === "playersDefeated") into.lostToWipe++;
	}
	if (!seat) return;
	into.tracked++;
	into.damage += seat.damage;
	into.thwart += seat.thwart;
	for (const id of seat.deck) bump(into.inDeck, id);
	for (const [id, n] of Object.entries(seat.plays)) into.plays[id] = (into.plays[id] ?? 0) + n;
	for (const [id, n] of Object.entries(seat.activations)) into.activations[id] = (into.activations[id] ?? 0) + n;
	for (const id of /* @__PURE__ */ new Set([...Object.keys(seat.plays), ...Object.keys(seat.entered ?? {})])) {
		bump(into.usedIn, id);
		if (won) bump(into.wonWith, id);
	}
}
/** Every hero's and every deck's games, from the saved games' rows. */
function deckInsightsOf(saves, names) {
	const heroes = {};
	const decks = {};
	const villains = {};
	for (const meta of dedupeRoomGames(saves)) {
		if (meta.guided || meta.adjusted || isRoomCheatSave(meta) || meta.status !== "won" && meta.status !== "lost") continue;
		if (isCompetitiveSave(meta)) continue;
		const won = meta.status === "won";
		const summary = meta.summary ?? null;
		const lossReason = summary?.lossReason ?? (won ? null : meta.outcome?.reason === "mainSchemeCompleted" ? "schemeCompleted" : meta.outcome?.reason === "allPlayersDefeated" ? "playersDefeated" : "other");
		const villain = villainNameOf(meta, names);
		meta.config.players.forEach((player, index) => {
			if (!isMySeatIndex(meta, index)) return;
			const seat = summary?.seats?.[index] ?? null;
			if (seat?.satOut) return;
			const identity = seat?.identityCardId ?? ("starterDeckId" in player ? (names.forSave?.(meta) ?? names).starterDeck(player.starterDeckId)?.identityCardId : player.identityCardId);
			if (identity) addGame(heroes[identity] ??= blank(), won, lossReason, seat);
			const key = deckKeyOfPlayer(player);
			if (key) addGame(decks[key] ??= blank(), won, lossReason, seat);
			if (!seat) return;
			const against = villains[villain] ??= {
				wins: 0,
				losses: 0,
				inWins: {},
				inLosses: {}
			};
			if (won) against.wins++;
			else against.losses++;
			for (const id of seat.deck) bump(won ? against.inWins : against.inLosses, id);
		});
	}
	return {
		heroes,
		decks,
		villains
	};
}
/** Player card types the lists name: ones played from hand. Resources are meant to be spent, not played. */
var PLAYED_TYPES = /* @__PURE__ */ new Set([
	"ally",
	"event",
	"support",
	"upgrade"
]);
var LIST = 3;
/** Decks faced before a villain's card lists show: one game says nothing about a card. */
var MIN_DECKS = 2;
var plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** The villain's name as Your stats gives it: the game's villains, else its scenario's name on an older save. */
function villainNameOf(meta, names) {
	const villains = meta.summary?.villains;
	if (villains && villains.length > 0) return villains.join(" & ");
	return names.scenarioName(meta.config.scenarioId) ?? meta.config.scenarioId;
}
/** Whether this deck may take a card: a basic card, one of the deck's aspects, or the hero's own. */
var deckTakes = (id, identityCardId, aspects, names) => {
	const aspect = names.cardAspect(id) ?? "";
	return aspect === "basic" || aspects.includes(aspect) || aspect === `hero:${identityCardId}`;
};
/** Every villain your decks have faced, most faced first: what the "Against" stepper walks. */
function villainsFacedOf(insights) {
	const decksOf = ({ wins, losses }) => wins + losses;
	return Object.entries(insights.villains).sort(([a, x], [b, y]) => decksOf(y) - decksOf(x) || a.localeCompare(b)).map(([name]) => name);
}
/**
* The villains the "Against" stepper walks: Your decks, only those you have faced; Everyone, those first and then every
* other villain in the pool (`poolVillains`), sorted by name.
*/
function againstStepOf(insights, poolVillains, source) {
	const faced = villainsFacedOf(insights);
	if (source === "yours") return faced;
	const seen = new Set(faced);
	const others = [...new Set(poolVillains)].filter((name) => !seen.has(name)).sort((a, b) => a.localeCompare(b));
	return [...faced, ...others];
}
/** The note under the "Against" stepper when no card is left to show, here or once a screen's own lists have theirs. */
var NOTHING_STANDS_OUT = "No card stands out against this villain yet.";
/**
* The cards your winning decks against `villain` had and your losing ones did not, and the other way around, against the
* deck being built. A card leans by the share of winning decks it was in less the share of losing decks. Suggestions only.
*/
function againstVillainOf(insights, villain, identityCardId, deckCards, aspects, names) {
	const faced = insights.villains[villain];
	if (!faced) return null;
	const headline = `Against ${villain} · ${plural(faced.wins, "win")}, ${plural(faced.losses, "loss", "losses")}`;
	const nameOf = (id) => names.cardName(id) ?? id;
	const lean = (id) => (faced.wins > 0 ? (faced.inWins[id] ?? 0) / faced.wins : 0) - (faced.losses > 0 ? (faced.inLosses[id] ?? 0) / faced.losses : 0);
	const detail = (id) => `In ${faced.inWins[id] ?? 0} of ${plural(faced.wins, "win")} · ${faced.inLosses[id] ?? 0} of ${plural(faced.losses, "loss", "losses")}`;
	const played = (id) => PLAYED_TYPES.has(names.cardType(id) ?? "");
	if (faced.wins + faced.losses < MIN_DECKS) return {
		headline,
		tryCards: [],
		cutCards: [],
		note: "Nothing stands out yet: face this villain a few more times."
	};
	const inDeckNow = new Set(deckCards);
	const tryCards = Object.keys(faced.inWins).filter((id) => !inDeckNow.has(id) && played(id) && lean(id) > 0 && deckTakes(id, identityCardId, aspects, names)).sort((a, b) => lean(b) - lean(a) || nameOf(a).localeCompare(nameOf(b))).slice(0, LIST).map((id) => ({
		cardId: id,
		detail: detail(id)
	}));
	const cutCards = [...inDeckNow].filter((id) => (faced.inLosses[id] ?? 0) > 0 && played(id) && lean(id) < 0).filter((id) => names.cardAspect(id) !== `hero:${identityCardId}`).sort((a, b) => lean(a) - lean(b) || nameOf(a).localeCompare(nameOf(b))).slice(0, LIST).map((id) => ({
		cardId: id,
		detail: detail(id)
	}));
	return {
		headline,
		tryCards,
		cutCards,
		note: tryCards.length === 0 && cutCards.length === 0 ? NOTHING_STANDS_OUT : null
	};
}
/**
* The deck builder's "From your games" tab for the deck being built: `identityCardId`'s games, against the cards in
* the deck now (`deckCards`) and its aspects. A card is offered to try only when this deck may take it: a basic card,
* one of the deck's aspects, or the hero's own.
*/
function fromYourGamesOf(insights, identityCardId, deckCards, aspects, names) {
	const usage = insights.heroes[identityCardId];
	const heroName = (names.cardName(identityCardId) ?? identityCardId).replace(/ \(.*\)$/, "");
	if (!usage || usage.games === 0) return {
		headline: null,
		insight: null,
		cut: [],
		tryCards: [],
		keep: [],
		note: `Play ${heroName} and finish a game: what you play shows up here.`
	};
	const headline = `${heroName} · ${plural(usage.games, "game")} · ${usage.wins}–${usage.losses}`;
	const parts = [];
	if (usage.losses > 0) {
		if (usage.lostToScheme > usage.lostToWipe) parts.push(`${usage.lostToScheme} of ${plural(usage.losses, "loss", "losses")} came from the main scheme.`);
		else if (usage.lostToWipe > 0) parts.push(`${usage.lostToWipe} of ${plural(usage.losses, "loss", "losses")} came from every hero falling.`);
	}
	if (usage.tracked > 0) parts.push(`You remove ${(usage.thwart / usage.tracked).toFixed(1)} threat and deal ${(usage.damage / usage.tracked).toFixed(1)} damage a game.`);
	if (usage.tracked === 0) return {
		headline,
		insight: parts.join(" ") || null,
		cut: [],
		tryCards: [],
		keep: [],
		note: "Card suggestions start with the next game you finish with this hero."
	};
	const inDeckNow = new Set(deckCards);
	const played = (id) => PLAYED_TYPES.has(names.cardType(id) ?? "");
	const rate = (id) => (usage.usedIn[id] ?? 0) / (usage.inDeck[id] ?? 1);
	const nameOf = (id) => names.cardName(id) ?? id;
	const mine = [...inDeckNow].filter((id) => played(id) && (usage.inDeck[id] ?? 0) >= 2);
	const required = (id) => names.cardAspect(id) === `hero:${identityCardId}`;
	const cut = mine.filter((id) => rate(id) < .25 && !required(id)).sort((a, b) => rate(a) - rate(b) || (usage.inDeck[b] ?? 0) - (usage.inDeck[a] ?? 0) || nameOf(a).localeCompare(nameOf(b))).slice(0, LIST).map((id) => {
		const used = usage.usedIn[id] ?? 0;
		const games = usage.inDeck[id] ?? 0;
		return {
			cardId: id,
			detail: used === 0 ? `Never played in ${plural(games, "game")}` : `Played in ${used} of ${games}`
		};
	});
	const keep = mine.filter((id) => rate(id) >= .75).sort((a, b) => (usage.usedIn[b] ?? 0) - (usage.usedIn[a] ?? 0) || nameOf(a).localeCompare(nameOf(b))).slice(0, 4).map((id) => ({
		cardId: id,
		detail: `Played in ${usage.usedIn[id]} of ${usage.inDeck[id]}`
	}));
	const tryCards = Object.entries(usage.wonWith).filter(([id]) => !inDeckNow.has(id) && played(id) && deckTakes(id, identityCardId, aspects, names)).sort(([a, x], [b, y]) => y - x || nameOf(a).localeCompare(nameOf(b))).slice(0, LIST).map(([id, n]) => ({
		cardId: id,
		detail: `In ${plural(n, "win")} with ${heroName}`
	}));
	const empty = cut.length === 0 && tryCards.length === 0 && keep.length === 0;
	return {
		headline,
		insight: parts.join(" ") || null,
		cut,
		tryCards,
		keep,
		note: empty ? "Nothing stands out yet: play a few more games with this deck." : null
	};
}
/**
* One card's "Your play" (#529): the Decks screen's card pane and Inspect. With a hero, that hero's games only (the
* card in a game, or in that hero's deck); without one, every hero's together. Null when the card was never in a deck
* in a game with card numbers.
*/
function cardPlayOf(insights, cardId, identityCardId, names) {
	const heroes = identityCardId ? [[identityCardId, insights.heroes[identityCardId]]].filter(([, usage]) => usage !== void 0) : Object.entries(insights.heroes);
	let inDeck = 0;
	let usedIn = 0;
	let wonWith = 0;
	let plays = 0;
	let activations = 0;
	const playedBy = [];
	for (const [hero, usage] of heroes) {
		if (!usage) continue;
		const used = usage.usedIn[cardId] ?? 0;
		inDeck += usage.inDeck[cardId] ?? 0;
		usedIn += used;
		wonWith += usage.wonWith[cardId] ?? 0;
		plays += usage.plays[cardId] ?? 0;
		activations += usage.activations[cardId] ?? 0;
		if (used > 0) playedBy.push((names.cardName(hero) ?? hero).replace(/ \(.*\)$/, ""));
	}
	if (inDeck === 0 && usedIn === 0) return null;
	const lines = [{
		label: "In your deck",
		value: plural(inDeck, "game")
	}, {
		label: "Came out",
		value: inDeck > 0 ? `${usedIn} of ${plural(inDeck, "game")}` : plural(usedIn, "game")
	}];
	if (plays > 0) lines.push({
		label: "Played",
		value: `${plays}×`
	});
	if (activations > 0) lines.push({
		label: "Abilities used",
		value: `${activations}×`
	});
	if (usedIn > 0) lines.push({
		label: "Won when it came out",
		value: `${Math.round(wonWith / usedIn * 100)}% (${wonWith} of ${usedIn})`
	});
	if (!identityCardId && playedBy.length > 0) lines.push({
		label: "Played with",
		value: playedBy.sort().join(", ")
	});
	return lines;
}
/**
* The From your games rail's sizes (Decks & Collection and the deck builder). Those two screens opt out of the desktop
* type bump (`ui/desktop-type.ts`) to keep their card grids tight, but this rail is reading text, so it sizes up itself.
*/
function fromYourGamesType(desktop) {
	return desktop ? {
		text: 14,
		note: 14,
		label: 12,
		lines: 3,
		thumb: {
			width: 40,
			height: 56
		}
	} : {
		text: 12,
		note: 12,
		label: 9,
		lines: 2,
		thumb: {
			width: 30,
			height: 42
		}
	};
}
export { deckInsightsOf as a, fromYourGamesOf as c, isRoomCheatSave as d, villainNameOf as f, cardPlayOf as i, fromYourGamesType as l, againstStepOf as n, deckKeyOfPlayer as o, villainsFacedOf as p, againstVillainOf as r, dedupeRoomGames as s, NOTHING_STANDS_OUT as t, isMySeatIndex as u };
