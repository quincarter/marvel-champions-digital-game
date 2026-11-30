import { a as isCompetitiveSave } from "./game-storage-DtGzLCd2.js";
import { a as isPastGame } from "./past-games-model-CbjeXuze.js";
import { d as isRoomCheatSave, f as villainNameOf, o as deckKeyOfPlayer, s as dedupeRoomGames, u as isMySeatIndex } from "./deck-insights-D6XcfBGN.js";
// src/view/matchup-grid.ts
/** Easiest first: a cell shows the last of these it has a win at. */
var WIN_TIERS = [
	"skirmish",
	"standard",
	"expert",
	"extreme",
	"heroic1",
	"heroic2",
	"heroic3",
	"heroic4"
];
/** Which of the Matchups views is on: `heat` and `stamps` are grids; `shelves` and `focus` are lists. */
var MATCHUP_VIEWS = [
	"heat",
	"stamps",
	"shelves",
	"focus"
];
/** What a stamp says, so a tier is never told by its color alone. */
var TIER_MARKS = {
	skirmish: "SK",
	standard: "S",
	expert: "E",
	extreme: "X",
	heroic1: "H1",
	heroic2: "H2",
	heroic3: "H3",
	heroic4: "H4"
};
var TIER_LABELS = {
	skirmish: "Skirmish",
	standard: "Standard",
	expert: "Expert",
	extreme: "Extreme",
	heroic1: "Heroic 1",
	heroic2: "Heroic 2",
	heroic3: "Heroic 3",
	heroic4: "Heroic 4"
};
/** Which tier a game of this setup counts at. Every Heroic level is harder than any plain difficulty. */
function winTierOf(config) {
	if (config.modes?.skirmish) return "skirmish";
	const heroic = config.modes?.heroic ?? 0;
	if (heroic > 0) return `heroic${Math.min(heroic, 4)}`;
	if (config.modes?.expert || config.difficulty === "expert") return "expert";
	return config.difficulty === "extreme" ? "extreme" : "standard";
}
/** The pool's entries, then any id the games hold that the pool does not, so no game drops off the grid. */
function axisOf(pool, played, nameOf) {
	const known = new Set(pool.map((entry) => entry.id));
	const extra = [...new Set(played)].filter((id) => !known.has(id)).map((id) => ({
		id,
		name: nameOf(id)
	}));
	return [...pool, ...extra];
}
function gridOf(games, rows, columns, columnsOf) {
	const rowAt = new Map(rows.map((entry, index) => [entry.id, index]));
	const columnAt = new Map(columns.map((entry, index) => [entry.id, index]));
	const cells = /* @__PURE__ */ new Map();
	for (const game of games) {
		const row = rowAt.get(game.scenarioId);
		for (const id of new Set(columnsOf(game))) {
			const column = columnAt.get(id);
			const key = `${row}:${column}`;
			const cell = cells.get(key) ?? {
				row,
				column,
				wins: {},
				losses: 0
			};
			if (game.won) cell.wins[game.tier] = (cell.wins[game.tier] ?? 0) + 1;
			else cell.losses++;
			cells.set(key, cell);
		}
	}
	return {
		rows,
		columns,
		cells: [...cells.values()]
	};
}
function matchupsOf(games, axes, names) {
	const rows = axisOf(axes.scenarios, games.map((game) => game.scenarioId), names.scenario);
	const heroes = axisOf(axes.heroes, games.flatMap((game) => game.heroIds), names.hero);
	const modulars = axisOf(axes.modulars, games.flatMap((game) => game.modularIds), names.modular);
	return {
		heroes: gridOf(games, rows, heroes, (game) => game.heroIds),
		modulars: gridOf(games, rows, modulars, (game) => game.modularIds)
	};
}
/** The same grid with its axes swapped (the Flip chip). */
function flipGrid(grid) {
	return {
		rows: grid.columns,
		columns: grid.rows,
		cells: grid.cells.map((cell) => ({
			...cell,
			row: cell.column,
			column: cell.row
		}))
	};
}
var winsIn = (cell) => Object.values(cell.wins).reduce((sum, n) => sum + n, 0);
/** The hardest tier a cell has a win at, or null for a pairing not beaten yet. */
function hardestWin(cell) {
	return [...WIN_TIERS].reverse().find((tier) => (cell.wins[tier] ?? 0) > 0) ?? null;
}
/** How a cell draws. With "Played, not beaten" off, a pairing with no win looks unplayed. */
function cellLookOf(cell, showPlayed) {
	if (!cell) return { kind: "unplayed" };
	const tier = hardestWin(cell);
	if (tier) return {
		kind: "won",
		tier,
		count: winsIn(cell)
	};
	return showPlayed ? {
		kind: "played",
		count: cell.losses
	} : { kind: "unplayed" };
}
/** What the line under the grid says about the pairing at (`row`, `column`): every tier in words, hardest first. */
function readoutOf(grid, row, column) {
	const title = `${grid.rows[row]?.name ?? ""} × ${grid.columns[column]?.name ?? ""}`;
	const cell = grid.cells.find((c) => c.row === row && c.column === column);
	if (!cell) return {
		title,
		detail: "Not played yet"
	};
	const wins = [...WIN_TIERS].reverse().filter((tier) => (cell.wins[tier] ?? 0) > 0).map((tier) => `${TIER_LABELS[tier]}: ${cell.wins[tier]} ${cell.wins[tier] === 1 ? "win" : "wins"}`);
	const losses = cell.losses > 0 ? [`${cell.losses} ${cell.losses === 1 ? "loss" : "losses"}`] : [];
	return {
		title,
		detail: [...wins, ...losses].join(" · ")
	};
}
/** The key under the grid: only the tiers this grid shows, easiest first, then the two looks with no win. */
function legendOf(grid, showPlayed) {
	const shown = new Set(grid.cells.map(hardestWin));
	return [
		...WIN_TIERS.filter((tier) => shown.has(tier)).map((tier) => ({
			kind: "tier",
			tier,
			label: TIER_LABELS[tier]
		})),
		...showPlayed ? [{
			kind: "played",
			label: "Played, not beaten"
		}] : [],
		{
			kind: "unplayed",
			label: "Not played"
		}
	];
}
/** Each row's looks, by column. */
function looksOf(grid, showPlayed) {
	const looks = grid.rows.map(() => grid.columns.map(() => ({ kind: "unplayed" })));
	for (const cell of grid.cells) looks[cell.row][cell.column] = cellLookOf(cell, showPlayed);
	return looks;
}
function shelvesOf(grid, showPlayed) {
	const total = grid.columns.length;
	return looksOf(grid, showPlayed).map((looks, row) => {
		const wins = looks.flatMap((look) => look.kind === "won" ? [look.tier] : []);
		const tried = looks.filter((look) => look.kind === "played").length;
		const best = [...WIN_TIERS].reverse().find((tier) => wins.includes(tier)) ?? null;
		const beaten = `${wins.length} of ${total}`;
		return {
			row,
			name: grid.rows[row].name,
			total,
			bar: WIN_TIERS.flatMap((tier) => {
				const count = wins.filter((win) => win === tier).length;
				return count > 0 ? [{
					tier,
					count
				}] : [];
			}),
			best,
			bestLabel: best ? TIER_LABELS[best] : "",
			summary: tried > 0 ? `${beaten} beaten · ${tried} tried` : `${beaten} beaten`,
			short: tried > 0 ? `${beaten} · ${tried} tried` : beaten,
			pips: [
				...[...WIN_TIERS].reverse().flatMap((tier) => wins.filter((win) => win === tier)),
				...Array.from({ length: tried }, () => "played"),
				...Array.from({ length: total - wins.length - tried }, () => "unplayed")
			],
			score: `${wins.length}/${total}`
		};
	});
}
/** Every column of one row, in axis order, for the Focus view. */
function tilesOf(grid, row, showPlayed, showCounts) {
	return grid.columns.map((entry, column) => {
		const look = cellLookOf(grid.cells.find((cell) => cell.row === row && cell.column === column), showPlayed);
		const word = look.kind === "won" ? TIER_LABELS[look.tier] : look.kind === "played" ? "Tried" : "Not played";
		return {
			column,
			name: entry.name,
			look,
			ribbon: showCounts && look.kind !== "unplayed" ? `${word} · ${look.count}` : word
		};
	});
}
/** "The Rose (by PermaKarma)": a custom pack's content tagged with its designer, so it never reads as an official card. */
var byDesigner = (name, designer) => designer ? `${name} (by ${designer})` : name;
/**
* `byDesigner` read back (an upper-cased label too): "The Rose (by PermaKarma)" as the name and its credit, "by
* PermaKarma", for a view to keep the credit on a line of its own; null with no credit. The credit drops its brackets so
* a clip ends it in an ellipsis ("by Perma…") rather than removing it as a trailing aside.
*/
function designerLines(label) {
	const credit = / \((by [^)]+)\)$/i.exec(label);
	return credit ? [label.slice(0, credit.index), credit[1]] : null;
}
// src/view/player-stats-model.ts
var ASPECT_LABELS = {
	aggression: "Aggression",
	justice: "Justice",
	leadership: "Leadership",
	protection: "Protection",
	pool: "'Pool"
};
var ASPECTS = new Set(Object.keys(ASPECT_LABELS));
/** The card types the "rarely played" list reads: ones a player plays from hand. */
var UNPLAYED_TYPES = /* @__PURE__ */ new Set([
	"ally",
	"event",
	"support",
	"upgrade"
]);
/** How many cards a top list shows. */
var TOP = 5;
/** A hero, villain or side scheme needs this many games before it can be "best" or "hardest". */
var MIN_SAMPLE = 3;
var percent = (part, whole) => whole > 0 ? `${Math.round(part / whole * 100)}%` : "–";
var plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
var record = (wins, losses) => `${wins}–${losses}`;
var aspectLabel = (aspect) => ASPECT_LABELS[aspect] ?? aspect;
/** A seat's deck key and recorded name: the summary's own (version 6), else the game's config seat (`deckKeyOfPlayer`). */
function deckOfSeat(seat, player, identityCardId, aspects) {
	const configName = player && !("starterDeckId" in player) ? player.deckName ?? null : null;
	const deckName = seat?.deckName ?? configName;
	if (seat?.starterDeckId) return {
		deckKey: `starter:${seat.starterDeckId}`,
		deckName: null
	};
	if (seat?.deckId) return {
		deckKey: `custom:${seat.deckId}`,
		deckName
	};
	return {
		deckKey: (player ? deckKeyOfPlayer(player) : null) ?? `loose:${identityCardId}:${[...aspects].sort().join("+")}`,
		deckName
	};
}
function seatsOf(meta, names) {
	const detailed = meta.summary?.seats;
	if (detailed) return detailed.flatMap((seat, index) => seat.satOut || !isMySeatIndex(meta, index) ? [] : [{
		identityCardId: seat.identityCardId,
		aspects: seat.aspects,
		summary: seat,
		...deckOfSeat(seat, meta.config.players[index], seat.identityCardId, seat.aspects)
	}]);
	return meta.config.players.flatMap((player, index) => {
		if (!isMySeatIndex(meta, index)) return [];
		if ("starterDeckId" in player) {
			const starter = (names.forSave?.(meta) ?? names).starterDeck(player.starterDeckId);
			return starter ? [{
				identityCardId: starter.identityCardId,
				aspects: starter.aspects,
				summary: null,
				...deckOfSeat(null, player, starter.identityCardId, starter.aspects)
			}] : [];
		}
		return [{
			identityCardId: player.identityCardId,
			aspects: player.aspects ?? [],
			summary: null,
			...deckOfSeat(null, player, player.identityCardId, player.aspects ?? [])
		}];
	});
}
function factsOf(meta, names) {
	if (meta.guided || meta.adjusted || isRoomCheatSave(meta)) return null;
	if (isCompetitiveSave(meta)) return null;
	if (meta.status !== "won" && meta.status !== "lost") return null;
	const summary = meta.summary ?? null;
	const lossReason = meta.status === "won" ? null : summary?.lossReason ?? lossReasonOfOutcome(meta);
	const seats = seatsOf(meta, names);
	if (seats.length === 0) return null;
	return {
		gameId: isPastGame(meta) ? meta.id : null,
		result: meta.status,
		at: meta.updatedAt,
		round: meta.round,
		scenarioId: meta.config.scenarioId,
		villainKey: [
			meta.config.scenarioId,
			meta.config.villainSetId ?? "",
			meta.config.villainCardId ?? ""
		].join("|"),
		villain: villainNameOf(meta, names),
		expert: meta.config.difficulty !== "standard",
		difficulty: meta.config.difficulty,
		tier: winTierOf(meta.config),
		modulars: meta.config.modularSetIds ?? (names.forSave?.(meta) ?? names).scenarioModulars?.(meta.config.scenarioId) ?? [],
		summary,
		lossReason: lossReason === "conceded" || lossReason === "competitive" ? "other" : lossReason,
		lossCause: lossCauseOfMeta(meta),
		heroesDefeated: summary ? summary.heroesDefeated : null,
		seats,
		detailed: summary?.seats !== void 0,
		sideSchemes: summary?.sideSchemes ?? null,
		platform: meta.lastPlayedOn?.platform ?? null,
		playedMs: meta.playedMs ?? null
	};
}
/** A save from before summaries still has its outcome, which names a loss's reason. */
function lossReasonOfOutcome(meta) {
	const reason = meta.outcome?.reason;
	if (reason === "mainSchemeCompleted") return "schemeCompleted";
	if (reason === "allPlayersDefeated") return "playersDefeated";
	return "other";
}
/** Why a save was lost, as Your stats breaks it down; null for anything but a loss. Shared with the global win rates. */
function lossCauseOfMeta(meta) {
	if (meta.status !== "lost") return null;
	const summary = meta.summary ?? null;
	return lossCauseOf(summary?.lossReason ?? lossReasonOfOutcome(meta), summary);
}
var DEFEAT_CAUSES = {
	villainAttack: "villain",
	minionAttack: "minions",
	encounterCard: "encounter",
	other: "other"
};
/** "unknown": every hero fell in a game the backfill could not replay, so nothing says what dealt the last blow. */
function lossCauseOf(reason, summary) {
	if (reason === "schemeCompleted") return "scheme";
	if (reason !== "playersDefeated") return "other";
	return summary?.defeatedBy ? DEFEAT_CAUSES[summary.defeatedBy] : "unknown";
}
var LOSS_LABELS = {
	scheme: "Scheme",
	villain: "Villain",
	minions: "Minions",
	encounter: "Encounter cards",
	other: "Other",
	unknown: "Unknown"
};
var LOSS_PHRASES = {
	scheme: "The main scheme",
	villain: "Villain attacks",
	minions: "Minion attacks",
	encounter: "Encounter cards",
	other: "Something else",
	unknown: "Not recorded"
};
/** The causes of these games' losses in a fixed order, so bars read the same from row to row. */
function lossPartsOf(games) {
	const counts = /* @__PURE__ */ new Map();
	for (const game of games) if (game.lossCause) counts.set(game.lossCause, (counts.get(game.lossCause) ?? 0) + 1);
	return Object.keys(LOSS_LABELS).filter((cause) => counts.has(cause)).map((cause) => ({
		cause,
		label: LOSS_LABELS[cause],
		count: counts.get(cause)
	}));
}
/** The row extra for `stat`: the loss bar, when these games have losses. */
function lossesOf(games) {
	const losses = lossPartsOf(games);
	return losses.length > 0 ? { losses } : {};
}
var isConcession = (meta) => !meta.guided && !meta.adjusted && !isRoomCheatSave(meta) && meta.status === "abandoned" && meta.outcome?.result === "conceded";
var tallyOf = (games) => ({
	wins: games.filter((g) => g.result === "won").length,
	losses: games.filter((g) => g.result === "lost").length
});
function groupBy(games, keysOf) {
	const groups = /* @__PURE__ */ new Map();
	for (const game of games) for (const key of new Set(keysOf(game))) {
		const list = groups.get(key);
		if (list) list.push(game);
		else groups.set(key, [game]);
	}
	return groups;
}
/** Most games first, then most wins, then name: a stable order for every "by X" list. */
function byPlayed(groups, nameOf) {
	return [...groups.entries()].sort(([ka, a], [kb, b]) => b.length - a.length || tallyOf(b).wins - tallyOf(a).wins || nameOf(ka).localeCompare(nameOf(kb)));
}
function streaksOf(games) {
	const ordered = [...games].sort((a, b) => a.at - b.at);
	let best = 0;
	let run = 0;
	for (const game of ordered) {
		run = game.result === "won" ? run + 1 : 0;
		best = Math.max(best, run);
	}
	const last = ordered.at(-1);
	if (!last) return {
		best,
		current: null
	};
	let n = 0;
	for (let i = ordered.length - 1; i >= 0 && ordered[i].result === last.result; i--) n++;
	return {
		best,
		current: {
			result: last.result,
			n
		}
	};
}
function headerOf(games) {
	const { wins, losses } = tallyOf(games);
	const { best, current } = streaksOf(games);
	const currentLabel = current ? plural(current.n, current.result === "won" ? "win" : "loss", current.result === "won" ? "wins" : "losses") : "none";
	return {
		record: record(wins, losses),
		rate: games.length > 0 ? `${percent(wins, games.length)} win rate` : "No games yet",
		played: `${plural(games.length, "game")} played`,
		streak: `Best streak ${best} · Current: ${currentLabel}`,
		fraction: games.length > 0 ? wins / games.length : 0
	};
}
var stat = (id, label, value, detail = "", extra = {}) => ({
	kind: "stat",
	id,
	label,
	value,
	detail,
	...extra
});
/** `{ gameId }` for a record that came from one game Past games lists, else nothing. */
var gameLink = (game) => game.gameId ? { gameId: game.gameId } : {};
function overviewOf(games, concessions, older) {
	const { wins, losses } = tallyOf(games);
	const rows = [stat("ov:played", "Games played", String(games.length), `${record(wins, losses)} · ${percent(wins, games.length)} won`)];
	const fastest = [...games.filter((g) => g.result === "won")].sort((a, b) => a.round - b.round || a.at - b.at)[0];
	if (fastest) rows.push(stat("ov:fastest", "Fastest win", `Round ${fastest.round}`, `Against ${fastest.villain}`, gameLink(fastest)));
	if (games.length > 0) {
		const avg = games.reduce((sum, g) => sum + g.round, 0) / games.length;
		rows.push(stat("ov:length", "Average game", `${avg.toFixed(1)} rounds`, ""));
	}
	const lost = games.filter((g) => g.result === "lost");
	if (lost.length > 0) {
		const scheme = lost.filter((g) => g.lossReason === "schemeCompleted").length;
		const wiped = lost.filter((g) => g.lossReason === "playersDefeated").length;
		rows.push(stat("ov:losses", "How you lose", `${percent(scheme, lost.length)} scheme`, `${plural(scheme, "loss", "losses")} to a completed main scheme, ${wiped} to every hero falling`));
	}
	const expert = games.filter((g) => g.expert);
	if (expert.length > 0) {
		const t = tallyOf(expert);
		rows.push(stat("ov:expert", "Expert and harder", record(t.wins, t.losses), `${percent(t.wins, expert.length)} won`));
	}
	const solo = games.filter((g) => g.seats.length === 1);
	const multi = games.filter((g) => g.seats.length > 1);
	if (solo.length > 0 && multi.length > 0) {
		const s = tallyOf(solo);
		const m = tallyOf(multi);
		rows.push(stat("ov:seats", "One hero or several", `${percent(s.wins, solo.length)} / ${percent(m.wins, multi.length)}`, `One hero ${record(s.wins, s.losses)} · Two or more ${record(m.wins, m.losses)}`));
	}
	const fallen = games.reduce((sum, g) => sum + (g.heroesDefeated ?? 0), 0);
	if (fallen > 0) rows.push(stat("ov:fallen", "Heroes fallen", String(fallen), "Identities defeated across every game"));
	const detailed = games.filter((g) => g.detailed);
	if (detailed.length > 0) {
		const seats = detailed.flatMap((g) => g.seats.map((s) => s.summary));
		const damage = seats.reduce((sum, s) => sum + s.damage, 0);
		const thwart = seats.reduce((sum, s) => sum + s.thwart, 0);
		const plays = seats.reduce((sum, s) => sum + Object.values(s.plays).reduce((a, b) => a + b, 0), 0);
		rows.push(stat("ov:damage", "Damage dealt", String(damage), `${(damage / seats.length).toFixed(1)} per hero per game`), stat("ov:thwart", "Threat removed", String(thwart), `${(thwart / seats.length).toFixed(1)} per hero per game`), stat("ov:plays", "Cards played", String(plays), `${(plays / seats.length).toFixed(1)} per hero per game`));
	}
	const favorite = byPlayed(groupBy(games, (g) => g.seats.flatMap((s) => s.aspects)), aspectLabel)[0];
	if (favorite) {
		const t = tallyOf(favorite[1]);
		rows.push(stat("ov:aspect", "Favorite aspect", aspectLabel(favorite[0]), `${plural(favorite[1].length, "game")} · ${record(t.wins, t.losses)}`, { highlight: true }));
	}
	if (concessions > 0) rows.push(stat("ov:conceded", "Conceded", String(concessions), "Not counted as wins or losses"));
	if (older > 0) rows.push({
		kind: "note",
		id: "ov:older",
		text: `${plural(older, "game")} finished before this update ${older === 1 ? "counts" : "count"} toward wins and losses, but not toward card, side scheme, damage or thwart stats.`
	});
	return {
		id: "overview",
		title: "Overview",
		count: plural(games.length, "game"),
		rows
	};
}
function heroesOf(games, names) {
	const heroName = (id) => names.cardName(id) ?? id;
	const groups = byPlayed(groupBy(games, (g) => g.seats.map((s) => s.identityCardId)), heroName);
	const rows = [];
	const favorite = groups[0];
	if (favorite) rows.push(stat("hero:favorite", "Favorite hero", heroName(favorite[0]), plural(favorite[1].length, "game"), {
		highlight: true,
		cardId: favorite[0]
	}));
	const best = groups.filter(([, list]) => list.length >= MIN_SAMPLE).sort(([, a], [, b]) => tallyOf(b).wins / b.length - tallyOf(a).wins / a.length || b.length - a.length)[0];
	if (best && groups.length > 1) {
		const t = tallyOf(best[1]);
		rows.push(stat("hero:best", "Best win rate", heroName(best[0]), `${percent(t.wins, best[1].length)} · ${record(t.wins, t.losses)}`, {
			highlight: true,
			cardId: best[0]
		}));
	}
	for (const [id, list] of groups) {
		const t = tallyOf(list);
		const detailParts = [plural(list.length, "game"), `${percent(t.wins, list.length)} won`];
		const seats = list.flatMap((g) => g.seats.filter((s) => s.identityCardId === id && s.summary).map((s) => s.summary));
		if (seats.length > 0) {
			const dmg = seats.reduce((sum, s) => sum + s.damage, 0) / seats.length;
			const thw = seats.reduce((sum, s) => sum + s.thwart, 0) / seats.length;
			detailParts.push(`${dmg.toFixed(1)} damage, ${thw.toFixed(1)} thwart a game`);
			const fell = seats.filter((s) => s.defeated).length;
			if (fell > 0) detailParts.push(`fell in ${plural(fell, "game")}`);
		}
		const fastest = list.filter((g) => g.result === "won").sort((a, b) => a.round - b.round)[0];
		if (fastest) detailParts.push(`fastest win round ${fastest.round}`);
		rows.push(stat(`hero:${id}`, heroName(id), record(t.wins, t.losses), detailParts.join(" · "), {
			cardId: id,
			...lossesOf(list)
		}));
	}
	rows.splice(Math.min(rows.length, best && groups.length > 1 ? 2 : 1), 0, ...pairRowsOf(games, heroName));
	return {
		id: "heroes",
		title: "Heroes",
		count: plural(groups.length, "hero", "heroes"),
		rows
	};
}
function villainsOf(games) {
	const groups = byPlayed(groupBy(games, (g) => [g.villain]), (v) => v);
	const rows = [];
	const favorite = groups[0];
	if (favorite) rows.push(stat("villain:favorite", "Most faced", favorite[0], plural(favorite[1].length, "game"), { highlight: true }));
	const causes = lossPartsOf(games);
	const worstCause = [...causes].sort((a, b) => Number(a.cause === "unknown") - Number(b.cause === "unknown") || b.count - a.count)[0];
	if (worstCause) {
		const total = causes.reduce((sum, part) => sum + part.count, 0);
		rows.push(stat("villain:why", "Why you lose", LOSS_PHRASES[worstCause.cause], `${percent(worstCause.count, total)} of ${plural(total, "loss", "losses")}`, { losses: causes }));
	}
	const lossesBy = (reason) => groups.map(([name, list]) => ({
		name,
		n: list.filter((g) => g.result === "lost" && (reason === "any" || g.lossReason === reason)).length
	})).filter((entry) => entry.n > 0).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))[0];
	const nemesis = lossesBy("any");
	if (nemesis) rows.push(stat("villain:nemesis", "Beaten by most", nemesis.name, plural(nemesis.n, "loss", "losses"), { highlight: true }));
	const scheme = lossesBy("schemeCompleted");
	if (scheme) rows.push(stat("villain:scheme", "Won by scheme most", scheme.name, `Completed the main scheme ${plural(scheme.n, "time")}`));
	const wiped = lossesBy("playersDefeated");
	if (wiped) rows.push(stat("villain:wiped", "Wiped the table most", wiped.name, `Defeated every hero ${plural(wiped.n, "time")}`));
	const hardest = groups.filter(([, list]) => list.length >= MIN_SAMPLE).sort(([, a], [, b]) => tallyOf(a).wins / a.length - tallyOf(b).wins / b.length || b.length - a.length)[0];
	if (hardest && groups.length > 1) {
		const t = tallyOf(hardest[1]);
		rows.push(stat("villain:hardest", "Toughest villain", hardest[0], `${percent(t.wins, hardest[1].length)} won · ${record(t.wins, t.losses)}`));
	}
	rows.push(...nemesisByDifficultyOf(games));
	for (const [name, list] of groups) {
		const t = tallyOf(list);
		const fastest = list.filter((g) => g.result === "won").sort((a, b) => a.round - b.round)[0];
		const parts = [plural(list.length, "game"), `${percent(t.wins, list.length)} won`];
		if (fastest) parts.push(`fastest win round ${fastest.round}`);
		rows.push(stat(`villain:${name}`, name, record(t.wins, t.losses), parts.join(" · "), lossesOf(list)));
	}
	return {
		id: "villains",
		title: "Villains",
		count: plural(groups.length, "villain"),
		rows
	};
}
function sideSchemesOf(games, names) {
	const revealed = /* @__PURE__ */ new Map();
	const defeated = /* @__PURE__ */ new Map();
	const tracked = games.filter((g) => g.sideSchemes);
	for (const game of tracked) {
		for (const [id, n] of Object.entries(game.sideSchemes.seen)) revealed.set(id, (revealed.get(id) ?? 0) + n);
		for (const [id, n] of Object.entries(game.sideSchemes.defeated)) defeated.set(id, (defeated.get(id) ?? 0) + n);
	}
	const ids = [.../* @__PURE__ */ new Set([...revealed.keys(), ...defeated.keys()])];
	const nameOf = (id) => names.cardName(id) ?? id;
	const rows = [];
	if (tracked.length === 0) {
		rows.push({
			kind: "note",
			id: "side:none",
			text: "Side scheme stats start with the next game you finish."
		});
		return {
			id: "side-schemes",
			title: "Side schemes",
			count: "–",
			rows
		};
	}
	const totalRevealed = [...revealed.values()].reduce((a, b) => a + b, 0);
	const totalDefeated = [...defeated.values()].reduce((a, b) => a + b, 0);
	rows.push(stat("side:total", "Side schemes in play", String(totalRevealed), `${(totalRevealed / tracked.length).toFixed(1)} a game · ${totalDefeated} cleared`));
	const ordered = ids.sort((a, b) => (revealed.get(b) ?? 0) - (revealed.get(a) ?? 0) || nameOf(a).localeCompare(nameOf(b)));
	const common = ordered[0];
	if (common && (revealed.get(common) ?? 0) > 0) rows.push(stat("side:common", "Seen most", nameOf(common), `In play ${plural(revealed.get(common), "time")}`, {
		highlight: true,
		cardId: common
	}));
	const hardest = ordered.filter((id) => (revealed.get(id) ?? 0) >= 2).sort((a, b) => (defeated.get(a) ?? 0) / revealed.get(a) - (defeated.get(b) ?? 0) / revealed.get(b))[0];
	if (hardest) rows.push(stat("side:hardest", "Hardest to clear", nameOf(hardest), `Cleared ${defeated.get(hardest) ?? 0} of ${revealed.get(hardest)} times`, { cardId: hardest }));
	for (const id of ordered) {
		const r = revealed.get(id) ?? 0;
		const d = defeated.get(id) ?? 0;
		rows.push(stat(`side:${id}`, nameOf(id), `${r} seen`, `Cleared ${d}${r > 0 ? ` (${percent(Math.min(d, r), r)})` : ""}`, { cardId: id }));
	}
	return {
		id: "side-schemes",
		title: "Side schemes",
		count: plural(ids.length, "scheme"),
		rows
	};
}
/** Card id to [total count, games it counted in], summed over seats. */
function countsOf(seats, pick) {
	const counts = /* @__PURE__ */ new Map();
	for (const seat of seats) for (const [id, n] of Object.entries(pick(seat))) {
		const entry = counts.get(id) ?? {
			total: 0,
			games: 0
		};
		counts.set(id, {
			total: entry.total + n,
			games: entry.games + 1
		});
	}
	return counts;
}
function heroCardsOf(identityCardId, games, names) {
	const nameOf = (id) => names.cardName(id) ?? id;
	const mine = games.flatMap((g) => g.seats.filter((s) => s.identityCardId === identityCardId).map((s) => ({
		game: g,
		seat: s
	})));
	const seats = mine.flatMap(({ seat }) => seat.summary ? [seat.summary] : []);
	const rows = [];
	const aspectGames = /* @__PURE__ */ new Map();
	for (const { game, seat } of mine) for (const aspect of seat.aspects) aspectGames.set(aspect, [...aspectGames.get(aspect) ?? [], game]);
	const aspectPlays = /* @__PURE__ */ new Map();
	for (const seat of seats) for (const [id, n] of Object.entries(seat.plays)) {
		const aspect = names.cardAspect(id);
		if (aspect && ASPECTS.has(aspect)) aspectPlays.set(aspect, (aspectPlays.get(aspect) ?? 0) + n);
	}
	[...aspectGames.entries()].sort(([a, ga], [b, gb]) => gb.length - ga.length || (aspectPlays.get(b) ?? 0) - (aspectPlays.get(a) ?? 0) || a.localeCompare(b)).forEach(([aspect, list], index) => {
		const t = tallyOf(list);
		const played = aspectPlays.get(aspect);
		rows.push(stat(`${identityCardId}:aspect:${aspect}`, index === 0 ? "Favorite aspect" : "Also played", aspectLabel(aspect), [
			plural(list.length, "game"),
			record(t.wins, t.losses),
			...played ? [`${plural(played, "aspect card")} played`] : []
		].join(" · "), index === 0 ? { highlight: true } : {}));
	});
	if (seats.length === 0) {
		rows.push({
			kind: "note",
			id: `${identityCardId}:none`,
			text: "Card stats start with the next game you finish with this hero."
		});
		return {
			id: `cards:${identityCardId}`,
			title: `${nameOf(identityCardId)} · cards`,
			count: plural(mine.length, "game"),
			rows
		};
	}
	const plays = countsOf(seats, (s) => s.plays);
	const activations = countsOf(seats, (s) => s.activations);
	const top = (label, key, counts, keep, verb) => {
		const list = [...counts.entries()].filter(([id]) => keep(id)).sort(([a, x], [b, y]) => y.total - x.total || y.games - x.games || nameOf(a).localeCompare(nameOf(b))).slice(0, TOP);
		if (list.length === 0) return;
		rows.push({
			kind: "note",
			id: `${identityCardId}:${key}:head`,
			text: label
		});
		for (const [id, entry] of list) rows.push(stat(`${identityCardId}:${key}:${id}`, nameOf(id), `${entry.total}×`, `${verb} in ${entry.games} of ${plural(seats.length, "game")}`, { cardId: id }));
	};
	const typed = (...types) => (id) => types.includes(names.cardType(id) ?? "");
	top("Most played supports and upgrades", "su", plays, typed("support", "upgrade"), "Played");
	top("Most played allies", "ally", plays, typed("ally"), "Played");
	top("Most played events", "event", plays, typed("event"), "Played");
	top("Most activated cards", "act", activations, () => true, "Used");
	top("Most activated aspect cards", "aact", activations, (id) => ASPECTS.has(names.cardAspect(id) ?? ""), "Used");
	const inDeck = /* @__PURE__ */ new Map();
	const usedIn = /* @__PURE__ */ new Map();
	for (const seat of seats) {
		for (const id of seat.deck) inDeck.set(id, (inDeck.get(id) ?? 0) + 1);
		for (const id of /* @__PURE__ */ new Set([...Object.keys(seat.plays), ...Object.keys(seat.entered ?? {})])) usedIn.set(id, (usedIn.get(id) ?? 0) + 1);
	}
	const unplayed = [...inDeck.entries()].filter(([id]) => UNPLAYED_TYPES.has(names.cardType(id) ?? "")).map(([id, games]) => ({
		id,
		games,
		playedIn: usedIn.get(id) ?? 0
	})).filter((entry) => entry.playedIn / entry.games < .5).sort((a, b) => a.playedIn / a.games - b.playedIn / b.games || b.games - a.games || nameOf(a.id).localeCompare(nameOf(b.id))).slice(0, TOP);
	if (unplayed.length > 0) {
		rows.push({
			kind: "note",
			id: `${identityCardId}:unplayed:head`,
			text: "Rarely played (not counting resources)"
		});
		for (const entry of unplayed) rows.push(stat(`${identityCardId}:unplayed:${entry.id}`, nameOf(entry.id), entry.playedIn === 0 ? "never" : `${entry.playedIn} of ${entry.games}`, entry.playedIn === 0 ? `In your deck for ${plural(entry.games, "game")}, never played` : `Played in ${entry.playedIn} of the ${entry.games} games it was in your deck`, { cardId: entry.id }));
	}
	return {
		id: `cards:${identityCardId}`,
		title: `${nameOf(identityCardId)} · cards`,
		count: plural(mine.length, "game"),
		rows
	};
}
var PLATFORM_LABELS = {
	web: "Web browser",
	windows: "Windows",
	macos: "macOS",
	linux: "Linux",
	android: "Android",
	ios: "iPhone and iPad"
};
/**
* Devices: where each game was last played (device sync stamps every save it writes). Null when no game says, which
* is every game played before the stamp existed.
*/
function devicesOf(games) {
	const stamped = games.filter((g) => g.platform !== null);
	if (stamped.length === 0) return null;
	const labelOf = (platform) => PLATFORM_LABELS[platform] ?? platform;
	const groups = byPlayed(groupBy(stamped, (g) => [g.platform]), labelOf);
	const rows = [];
	const most = groups[0];
	rows.push(stat("device:most", "Played most on", labelOf(most[0]), plural(most[1].length, "game"), { highlight: true }));
	for (const [platform, list] of groups) {
		const t = tallyOf(list);
		const avg = list.reduce((sum, g) => sum + g.round, 0) / list.length;
		rows.push(stat(`device:${platform}`, labelOf(platform), record(t.wins, t.losses), `${plural(list.length, "game")} · ${percent(t.wins, list.length)} won · ${avg.toFixed(1)} rounds a game`));
	}
	if (stamped.length < games.length) rows.push({
		kind: "note",
		id: "device:unstamped",
		text: `${plural(games.length - stamped.length, "game")} from before devices were recorded are not counted here.`
	});
	rows.push({
		kind: "note",
		id: "device:last",
		text: "A game counts for the device it was last played on."
	});
	return {
		id: "devices",
		title: "Devices",
		count: plural(groups.length, "device"),
		rows
	};
}
var statRowsOf = (section) => section.rows.filter((row) => row.kind === "stat");
/** The Overview tab's tiles, from the same facts the sections give. */
function overviewTilesOf(games, header, overview, heroes, villains, sideSchemes, villainScenario) {
	const byId = new Map(statRowsOf(overview).map((row) => [row.id, row]));
	const tiles = [];
	const fastest = byId.get("ov:fastest");
	tiles.push({
		kind: "record",
		id: "record",
		record: header.record,
		rate: header.rate,
		fraction: header.fraction,
		detail: [header.streak, ...fastest ? [`Fastest win round ${fastest.value.replace("Round ", "")} (${fastest.detail.replace("Against ", "")})`] : []].join(" · ")
	});
	const lost = games.filter((g) => g.result === "lost");
	if (lost.length > 0) {
		const scheme = lost.filter((g) => g.lossReason === "schemeCompleted").length;
		const wiped = lost.filter((g) => g.lossReason === "playersDefeated").length;
		const other = lost.length - scheme - wiped;
		const parts = [
			{
				label: "Scheme",
				count: scheme,
				tone: "caution"
			},
			{
				label: "Wiped",
				count: wiped,
				tone: "ink"
			},
			{
				label: "Other",
				count: other,
				tone: "muted"
			}
		].filter((part) => part.count > 0);
		const top = [...parts].sort((a, b) => b.count - a.count)[0];
		tiles.push({
			kind: "split",
			id: "lose",
			label: "How you lose",
			parts,
			detail: `${percent(top.count, lost.length)} of losses are ${{
				Scheme: "the main scheme completing",
				Wiped: "every hero falling",
				Other: "another way the scenario ends"
			}[top.label]}.`
		});
	}
	const lines = [];
	const perGame = (id, label) => {
		const row = byId.get(id);
		if (row) lines.push({
			label,
			value: row.detail.split(" ")[0]
		});
	};
	perGame("ov:damage", "Damage per hero");
	perGame("ov:thwart", "Thwart per hero");
	perGame("ov:plays", "Cards per hero");
	const length = byId.get("ov:length");
	if (length) lines.push({
		label: "Length",
		value: length.value
	});
	if (lines.length > 0) tiles.push({
		kind: "figures",
		id: "per-game",
		label: "Each game",
		lines
	});
	const heroRows = heroes ? statRowsOf(heroes) : [];
	const favorite = heroRows.find((row) => row.id === "hero:favorite");
	if (favorite?.cardId) {
		const own = heroRows.find((row) => row.id === `hero:${favorite.cardId}`);
		const best = heroRows.find((row) => row.id === "hero:best");
		tiles.push({
			kind: "portrait",
			id: "hero",
			label: "Favorite hero",
			name: favorite.value,
			detail: own ? `${own.detail.split(" · ").slice(0, 2).join(" · ")} · ${own.value}` : favorite.detail,
			extra: best ? `Best win rate: ${best.value}, ${best.detail.split(" · ")[0]}` : "",
			art: { hero: favorite.cardId },
			wide: true
		});
	}
	const villainRows = villains ? statRowsOf(villains) : [];
	const villainTile = (id, label) => {
		const row = villainRows.find((r) => r.id === id);
		const scenario = row ? villainScenario(row.value) : void 0;
		if (!row || !scenario || tiles.some((t) => t.kind === "portrait" && t.name === row.value && t.id !== "hero")) return;
		const own = villainRows.find((r) => r.id === `villain:${row.value}`);
		tiles.push({
			kind: "portrait",
			id,
			label,
			name: row.value,
			detail: own ? `${own.detail.split(" · ")[0]} · ${own.value}` : row.detail,
			extra: own && own.detail.startsWith(row.detail) ? "" : row.detail,
			art: { scenario },
			wide: false
		});
	};
	villainTile("villain:nemesis", "Beaten by most");
	villainTile("villain:wiped", "Wiped the table most");
	villainTile("villain:favorite", "Most faced");
	const small = (row, id, label = row?.label ?? "") => {
		if (row) tiles.push({
			kind: "small",
			id,
			label,
			value: row.value,
			detail: row.detail
		});
	};
	small(byId.get("ov:aspect"), "aspect");
	const side = sideSchemes ? statRowsOf(sideSchemes) : [];
	const total = side.find((row) => row.id === "side:total");
	const hardest = side.find((row) => row.id === "side:hardest");
	if (total) tiles.push({
		kind: "small",
		id: "side",
		label: "Side schemes",
		value: `${total.detail.split(" ")[0]} a game`,
		detail: hardest ? `Hardest to clear: ${hardest.value}` : total.detail
	});
	small(byId.get("ov:expert"), "expert");
	small(byId.get("ov:seats"), "seats");
	small(byId.get("ov:fallen"), "fallen");
	small(byId.get("ov:conceded"), "conceded");
	const note = overview.rows.find((row) => row.kind === "note");
	return {
		tiles,
		note: note?.kind === "note" ? note.text : null
	};
}
/** A hero's cards section, as the Cards by hero tab draws it: aspect rows, then each group's cards. */
function heroCardsViewOf(section, identityCardId, name) {
	const aspects = [];
	const groups = [];
	let note = null;
	for (const row of section.rows) {
		if (row.kind === "note") {
			if (row.id.endsWith(":head")) groups.push({
				id: row.id.replace(/:head$/, ""),
				title: row.text,
				cards: []
			});
			else note = row.text;
			continue;
		}
		if (row.id.includes(":aspect:")) {
			aspects.push({
				aspect: row.id.split(":aspect:")[1],
				label: row.value,
				detail: row.detail
			});
			continue;
		}
		if (row.cardId) groups.at(-1)?.cards.push({
			cardId: row.cardId,
			value: row.value,
			detail: row.detail
		});
	}
	return {
		identityCardId,
		name,
		games: section.count,
		aspects,
		groups,
		note
	};
}
/** How many cards a list on the Cards tab shows. */
var ALL_TOP = 8;
/**
* The Cards tab (#529): every seat's cards across every hero. Most played, most activated, the best win rate when a
* card comes out (3 games or more), and the cards that sit in decks. A card "comes out" in a game it was played in or
* came into play in.
*/
function allCardsOf(games, names) {
	const nameOf = (id) => names.cardName(id) ?? id;
	const used = games.flatMap((game) => game.seats.flatMap((seat) => seat.summary ? [{
		won: game.result === "won",
		seat: seat.summary
	}] : []));
	if (used.length === 0) return null;
	const plays = /* @__PURE__ */ new Map();
	const activations = /* @__PURE__ */ new Map();
	const activatedIn = /* @__PURE__ */ new Map();
	const inDeck = /* @__PURE__ */ new Map();
	const cameOut = /* @__PURE__ */ new Map();
	const wonOut = /* @__PURE__ */ new Map();
	const heroes = /* @__PURE__ */ new Map();
	const add = (map, id, n = 1) => void map.set(id, (map.get(id) ?? 0) + n);
	for (const { won, seat } of used) {
		for (const [id, n] of Object.entries(seat.plays)) add(plays, id, n);
		for (const [id, n] of Object.entries(seat.activations)) {
			add(activations, id, n);
			add(activatedIn, id);
		}
		for (const id of seat.deck) add(inDeck, id);
		for (const id of /* @__PURE__ */ new Set([...Object.keys(seat.plays), ...Object.keys(seat.entered ?? {})])) {
			add(cameOut, id);
			if (won) add(wonOut, id);
			(heroes.get(id) ?? heroes.set(id, /* @__PURE__ */ new Set()).get(id)).add(seat.identityCardId);
		}
	}
	const played = (id) => UNPLAYED_TYPES.has(names.cardType(id) ?? "");
	const heroCount = (id) => {
		const n = heroes.get(id)?.size ?? 0;
		return n > 1 ? ` · ${n} heroes` : "";
	};
	const byName = (a, b) => nameOf(a).localeCompare(nameOf(b));
	const groups = [];
	const group = (id, title, cards) => {
		if (cards.length > 0) groups.push({
			id,
			title,
			cards
		});
	};
	group("all:played", "Most played", [...plays.entries()].filter(([id]) => played(id)).sort(([a, x], [b, y]) => y - x || byName(a, b)).slice(0, ALL_TOP).map(([id, n]) => ({
		cardId: id,
		value: `${n}×`,
		detail: `In ${plural(cameOut.get(id) ?? 0, "game")}${heroCount(id)}`
	})));
	group("all:activated", "Most activated", [...activations.entries()].sort(([a, x], [b, y]) => y - x || byName(a, b)).slice(0, ALL_TOP).map(([id, n]) => ({
		cardId: id,
		value: `${n}×`,
		detail: `Used in ${plural(activatedIn.get(id) ?? 0, "game")}`
	})));
	group("all:wins", "Best win rate when it comes out", [...cameOut.entries()].filter(([id, n]) => played(id) && n >= MIN_SAMPLE).sort(([a, x], [b, y]) => (wonOut.get(b) ?? 0) / y - (wonOut.get(a) ?? 0) / x || y - x || byName(a, b)).slice(0, ALL_TOP).map(([id, n]) => ({
		cardId: id,
		value: percent(wonOut.get(id) ?? 0, n),
		detail: `Won ${wonOut.get(id) ?? 0} of the ${n} games it came out`
	})));
	for (const [id, title, pick, unit] of [
		[
			"all:ally-damage",
			"Allies: most damage",
			(seat) => seat.allyDamage,
			"damage"
		],
		[
			"all:ally-blocks",
			"Allies: most defenses",
			(seat) => seat.allyBlocks,
			"defense"
		],
		[
			"all:ally-martyr",
			"Allies: fell defending most",
			(seat) => seat.allyDiedBlocking,
			"time"
		]
	]) {
		const totals = /* @__PURE__ */ new Map();
		for (const { seat } of used) for (const [card, n] of Object.entries(pick(seat) ?? {})) add(totals, card, n);
		group(id, title, [...totals.entries()].filter(([, n]) => n > 0).sort(([a, x], [b, y]) => y - x || byName(a, b)).slice(0, ALL_TOP).map(([card, n]) => ({
			cardId: card,
			value: unit === "damage" ? `${n}` : `${n}×`,
			detail: unit === "damage" ? `damage in ${plural(cameOut.get(card) ?? 0, "game")}` : plural(n, unit === "defense" ? "defense" : "time")
		})));
	}
	const paid = /* @__PURE__ */ new Map();
	for (const { seat } of used) for (const [card, n] of Object.entries(seat.paidWith ?? {})) add(paid, card, n);
	group("all:paid", "Paid with most (not counting resources)", [...paid.entries()].filter(([card]) => played(card)).sort(([a, x], [b, y]) => y - x || byName(a, b)).slice(0, ALL_TOP).map(([card, n]) => ({
		cardId: card,
		value: `${n}×`,
		detail: `Played ${plays.get(card) ?? 0}×`
	})));
	group("all:unplayed", "Rarely played (not counting resources)", [...inDeck.entries()].filter(([id, n]) => played(id) && n >= 2 && (cameOut.get(id) ?? 0) / n < .5).sort(([a, x], [b, y]) => (cameOut.get(a) ?? 0) / x - (cameOut.get(b) ?? 0) / y || y - x || byName(a, b)).slice(0, ALL_TOP).map(([id, n]) => ({
		cardId: id,
		value: (cameOut.get(id) ?? 0) === 0 ? "never" : `${cameOut.get(id)} of ${n}`,
		detail: `In a deck for ${plural(n, "game")}`
	})));
	return {
		identityCardId: "",
		name: "Every hero",
		games: plural(used.length, "game"),
		aspects: [],
		groups,
		note: null
	};
}
/** How many cards a deck's strip shows. */
var DECK_TOP = 8;
/**
* The Decks tab (#756): one entry per deck brought to any seat of any game. A seat is one deck, so a two-hero game
* counts both decks, each with that game's result; a deck's cards come from the games that carry card numbers.
*/
function decksOf(games, names) {
	const heroName = (id) => names.cardName(id) ?? id;
	const byDeck = /* @__PURE__ */ new Map();
	for (const game of games) for (const seat of game.seats) {
		const list = byDeck.get(seat.deckKey);
		if (list) list.push({
			game,
			seat
		});
		else byDeck.set(seat.deckKey, [{
			game,
			seat
		}]);
	}
	return [...byDeck.entries()].map(([id, entries]) => {
		const newest = [...entries].sort((a, b) => b.game.at - a.game.at)[0];
		const identityCardId = newest.seat.identityCardId;
		const hero = heroName(identityCardId);
		const wins = entries.filter((e) => e.game.result === "won").length;
		const aspects = newest.seat.aspects.filter((a) => ASPECTS.has(a));
		const aspectText = aspects.map(aspectLabel).join(" + ");
		const recorded = [...entries].sort((a, b) => b.game.at - a.game.at).map((e) => e.seat.deckName).find((name) => name !== null);
		const name = id.startsWith("starter:") ? names.starterDeckName?.(id.slice(8)) ?? `${hero} (precon)` : recorded ?? (aspectText ? `${hero} · ${aspectText}` : hero);
		const seats = entries.flatMap((e) => e.seat.summary ? [e.seat.summary] : []);
		const plays = countsOf(seats, (s) => s.plays);
		const drawn = countsOf(seats, (s) => s.drawnCards ?? {});
		const cards = [...plays.entries()].filter(([cardId]) => !(names.cardType(cardId) ?? "").includes("identity")).sort(([a, x], [b, y]) => y.total - x.total || y.games - x.games || heroName(a).localeCompare(heroName(b))).slice(0, DECK_TOP).map(([cardId, entry]) => ({
			cardId,
			value: `${entry.total}×`,
			detail: [`In ${entry.games} of ${plural(seats.length, "game")}`, ...drawn.has(cardId) ? [`drawn ${drawn.get(cardId).total}×`] : []].join(" · ")
		}));
		return {
			id,
			name,
			identityCardId,
			heroName: hero,
			aspects,
			games: entries.length,
			wins,
			losses: entries.length - wins,
			detail: [
				hero,
				...aspectText ? [aspectText] : [],
				plural(entries.length, "game"),
				`${percent(wins, entries.length)} won`
			].join(" · "),
			tracked: seats.length,
			cards
		};
	}).sort((a, b) => b.games - a.games || b.wins - a.wins || a.name.localeCompare(b.name));
}
var DIFFICULTY_LABELS = {
	standard: "Standard",
	expert: "Expert",
	extreme: "Extreme"
};
/** Two or more heroes at one table: each pair's record, the best by win rate (2 games or more). */
function pairRowsOf(games, heroName) {
	const pairs = /* @__PURE__ */ new Map();
	for (const game of games) {
		const ids = [...new Set(game.seats.map((s) => s.identityCardId))].sort();
		for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
			const key = `${ids[i]}+${ids[j]}`;
			const entry = pairs.get(key) ?? {
				ids: [ids[i], ids[j]],
				list: []
			};
			entry.list.push(game);
			pairs.set(key, entry);
		}
	}
	const best = [...pairs.values()].filter((entry) => entry.list.length >= 2).sort((a, b) => tallyOf(b.list).wins / b.list.length - tallyOf(a.list).wins / a.list.length || b.list.length - a.list.length || heroName(a.ids[0]).localeCompare(heroName(b.ids[0])))[0];
	if (!best) return [];
	const t = tallyOf(best.list);
	return [stat("hero:pair", "Best hero pair", `${heroName(best.ids[0])} & ${heroName(best.ids[1])}`, `${percent(t.wins, best.list.length)} won · ${record(t.wins, t.losses)}`, { cardId: best.ids[0] })];
}
/** The personal nemesis on each difficulty: the villain with the worst win rate there (3 games or more). */
function nemesisByDifficultyOf(games) {
	const rows = [];
	for (const difficulty of [
		"standard",
		"expert",
		"extreme"
	]) {
		const played = byPlayed(groupBy(games.filter((g) => g.difficulty === difficulty), (g) => [g.villain]), (v) => v).filter(([, list]) => list.length >= MIN_SAMPLE);
		if (played.length < 2) continue;
		const [name, list] = played.sort(([, a], [, b]) => tallyOf(a).wins / a.length - tallyOf(b).wins / b.length || b.length - a.length)[0];
		const t = tallyOf(list);
		rows.push(stat(`villain:nemesis:${difficulty}`, `Nemesis on ${DIFFICULTY_LABELS[difficulty]}`, name, `${percent(t.wins, list.length)} won · ${record(t.wins, t.losses)}`));
	}
	return rows;
}
function aspectSharesOf(games) {
	const tally = /* @__PURE__ */ new Map();
	for (const game of games) for (const aspect of new Set(game.seats.flatMap((seat) => seat.aspects.filter((a) => ASPECTS.has(a))))) {
		const entry = tally.get(aspect) ?? {
			games: 0,
			wins: 0
		};
		entry.games++;
		if (game.result === "won") entry.wins++;
		tally.set(aspect, entry);
	}
	return [...tally.entries()].map(([aspect, t]) => ({
		aspect,
		label: aspectLabel(aspect),
		...t
	})).sort((a, b) => b.games - a.games || a.label.localeCompare(b.label));
}
function aspectsSectionOf(shares) {
	const rows = [];
	const best = shares.filter((s) => s.games >= MIN_SAMPLE).sort((a, b) => b.wins / b.games - a.wins / a.games)[0];
	if (shares[0]) rows.push(stat("aspect:favorite", "Most played", shares[0].label, plural(shares[0].games, "game")));
	if (best && shares.length > 1) rows.push(stat("aspect:best", "Best win rate", best.label, `${percent(best.wins, best.games)} · ${record(best.wins, best.games - best.wins)}`, { highlight: true }));
	for (const share of shares) rows.push(stat(`aspect:${share.aspect}`, share.label, record(share.wins, share.games - share.wins), `${plural(share.games, "game")} · ${percent(share.wins, share.games)} won`));
	return {
		id: "aspects",
		title: "Aspects",
		count: plural(shares.length, "aspect"),
		rows
	};
}
var WEEK_MS = 6048e5;
var DAYS = [
	"Sunday",
	"Monday",
	"Tuesday",
	"Wednesday",
	"Thursday",
	"Friday",
	"Saturday"
];
var MONTHS = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December"
];
/** When you play: games a week since the first, the busiest month, the favorite day (by when each game finished). */
function whenRowsOf(games) {
	const dated = games.filter((g) => g.at > 0xe8d4a51000);
	if (dated.length === 0) return [];
	const first = Math.min(...dated.map((g) => g.at));
	const last = Math.max(...dated.map((g) => g.at));
	const weeks = Math.max(1, (last - first) / WEEK_MS);
	const days = /* @__PURE__ */ new Map();
	const months = /* @__PURE__ */ new Map();
	for (const game of dated) {
		const at = new Date(game.at);
		days.set(at.getDay(), (days.get(at.getDay()) ?? 0) + 1);
		const month = `${at.getFullYear()}-${at.getMonth()}`;
		months.set(month, (months.get(month) ?? 0) + 1);
	}
	const [day, dayN] = [...days.entries()].sort(([a, x], [b, y]) => y - x || a - b)[0];
	const [month, monthN] = [...months.entries()].sort(([a, x], [b, y]) => y - x || b.localeCompare(a))[0];
	const [year, monthIndex] = month.split("-").map(Number);
	return [
		stat("when:week", "Games a week", (dated.length / weeks).toFixed(1), `Since ${MONTHS[new Date(first).getMonth()]} ${new Date(first).getFullYear()}`),
		stat("when:month", "Busiest month", `${MONTHS[monthIndex]} ${year}`, plural(monthN, "game")),
		stat("when:day", "Favorite day", DAYS[day], plural(dayN, "game"))
	];
}
/** Records: the fastest and longest games, the closest win, and (from the summary) the best turns and the final blow. */
function recordsOf(games, names) {
	const rows = [];
	const name = (id) => names.cardName(id) ?? id;
	const wins = games.filter((g) => g.result === "won");
	const fastest = [...wins].sort((a, b) => a.round - b.round || a.at - b.at)[0];
	if (fastest) rows.push(stat("rec:fastest", "Fastest win", `Round ${fastest.round}`, fastest.villain, {
		highlight: true,
		...gameLink(fastest)
	}));
	const longest = [...games].sort((a, b) => b.round - a.round || a.at - b.at)[0];
	if (longest) rows.push(stat("rec:longest", "Longest game", plural(longest.round, "round"), `${longest.villain} · ${longest.result === "won" ? "won" : "lost"}`, gameLink(longest)));
	const closest = wins.flatMap((g) => (g.summary?.winners ?? []).map((w) => ({
		g,
		w
	}))).filter(({ w }) => w.hitPoints !== null && w.hitPoints > 0).sort((a, b) => a.w.hitPoints - b.w.hitPoints || a.g.at - b.g.at)[0];
	if (closest) rows.push(stat("rec:closest", "Closest win", plural(closest.w.hitPoints, "hit point"), `${name(closest.w.identityCardId)} against ${closest.g.villain}`, {
		cardId: closest.w.identityCardId,
		...gameLink(closest.g)
	}));
	const turns = games.flatMap((g) => g.seats.flatMap((s) => s.summary?.bestTurn ? [{
		g,
		id: s.identityCardId,
		turn: s.summary.bestTurn
	}] : []));
	for (const [key, label] of [["damage", "Most damage in a turn"], ["thwart", "Most threat removed in a turn"]]) {
		const best = [...turns].sort((a, b) => b.turn[key] - a.turn[key] || a.g.at - b.g.at)[0];
		if (best && best.turn[key] > 0) rows.push(stat(`rec:turn:${key}`, label, String(best.turn[key]), `${name(best.id)} against ${best.g.villain}`, {
			highlight: true,
			cardId: best.id,
			...gameLink(best.g)
		}));
	}
	const mostDrawn = [...games.flatMap((g) => g.seats.flatMap((s) => s.summary?.drawn !== void 0 ? [{
		g,
		id: s.identityCardId,
		n: s.summary.drawn
	}] : []))].sort((a, b) => b.n - a.n || a.g.at - b.g.at)[0];
	if (mostDrawn && mostDrawn.n > 0) rows.push(stat("rec:drawn", "Most cards drawn in a game", String(mostDrawn.n), `${name(mostDrawn.id)} against ${mostDrawn.g.villain}`, {
		cardId: mostDrawn.id,
		...gameLink(mostDrawn.g)
	}));
	rows.push(...finalBlowRowsOf(games, names));
	rows.push(...whenRowsOf(games));
	const timed = games.filter((g) => g.playedMs !== null);
	if (timed.length > 0) {
		const hours = timed.reduce((sum, g) => sum + g.playedMs, 0) / 36e5;
		const untimed = games.length - timed.length;
		rows.push(stat("fun:hours", "Hours played", hours < 10 ? hours.toFixed(1) : Math.round(hours).toLocaleString("en-US"), untimed > 0 ? `${plural(timed.length, "game")} · ${plural(untimed, "older game")} not counted` : plural(timed.length, "game")));
	}
	const rounds = games.reduce((sum, g) => sum + g.round, 0);
	rows.push(stat("fun:rounds", "Rounds played", rounds.toLocaleString("en-US"), plural(games.length, "game")));
	const seats = games.flatMap((g) => g.seats.flatMap((s) => s.summary ? [s.summary] : []));
	if (seats.length > 0) {
		const damage = seats.reduce((sum, s) => sum + s.damage, 0);
		const thwart = seats.reduce((sum, s) => sum + s.thwart, 0);
		rows.push(stat("fun:damage", "Damage dealt", damage.toLocaleString("en-US"), "Every hero, every game"));
		rows.push(stat("fun:thwart", "Threat removed", thwart.toLocaleString("en-US"), "Every hero, every game"));
		const drawn = seats.filter((s) => s.drawn !== void 0);
		if (drawn.length > 0) rows.push(stat("fun:drawn", "Cards drawn", drawn.reduce((sum, s) => sum + s.drawn, 0).toLocaleString("en-US"), "Every hero, every game"));
		const pools = seats.flatMap((s) => s.resources ? [s.resources] : []);
		if (pools.length > 0) {
			const sum = (key) => pools.reduce((n, pool) => n + pool[key], 0);
			const total = sum("physical") + sum("mental") + sum("energy") + sum("wild");
			rows.push(stat("fun:resources", "Resources made", total.toLocaleString("en-US"), `Physical ${sum("physical")} · Mental ${sum("mental")} · Energy ${sum("energy")} · Wild ${sum("wild")}`));
			const discarded = seats.reduce((n, s) => n + (s.discardedToPay ?? 0), 0);
			rows.push(stat("fun:discarded", "Cards discarded to pay", discarded.toLocaleString("en-US"), "From hand, every game"));
		}
	}
	return {
		id: "records",
		title: "Records",
		count: plural(rows.length, "record"),
		rows
	};
}
/** Modular sets: how often each was in a game, and the one you win least against (3 games or more). */
function encounterOf(games, names) {
	const setName = (id) => names.setName?.(id) ?? id;
	const groups = byPlayed(groupBy(games, (g) => g.modulars), setName);
	const rows = [...encounterCardRowsOf(games, names, (summary) => summary.hurtBy, "enc:hurt", "Hit you hardest", (n, g) => `${n} damage over ${plural(g, "game")}`), ...encounterCardRowsOf(games, names, (summary) => summary.encounterRevealed, "enc:revealed", "Revealed most", (n, g) => `Shown up ${plural(n, "time")} in ${plural(g, "game")}`)];
	if (groups.length === 0) return rows.length > 0 ? {
		id: "encounter",
		title: "Encounter",
		count: "",
		rows
	} : null;
	const [most, mostList] = groups[0];
	rows.push(stat("enc:modular", "Most played modular", setName(most), `Shown up in ${plural(mostList.length, "game")}`, { highlight: true }));
	const worst = groups.filter(([, list]) => list.length >= MIN_SAMPLE).sort(([, a], [, b]) => tallyOf(a).wins / a.length - tallyOf(b).wins / b.length || b.length - a.length)[0];
	if (worst && groups.length > 1) {
		const t = tallyOf(worst[1]);
		rows.push(stat("enc:worst", "Toughest modular", setName(worst[0]), `${percent(t.wins, worst[1].length)} won · ${record(t.wins, t.losses)}`));
	}
	for (const [id, list] of groups) {
		const t = tallyOf(list);
		rows.push(stat(`enc:set:${id}`, setName(id), record(t.wins, t.losses), `${plural(list.length, "game")} · ${percent(t.wins, list.length)} won`, lossesOf(list)));
	}
	return {
		id: "encounter",
		title: "Encounter",
		count: plural(groups.length, "modular set"),
		rows
	};
}
/** Card types a final blow is put down to: the hero, an ally, an event, or anything else (a support, an upgrade…). */
function blowKindOf(cardId, names) {
	const type = names.cardType(cardId);
	if (type === "hero_identity" || type === "alter_ego_identity" || type === "hero" || type === "alter_ego") return "hero";
	if (type === "ally" || type === "event") return type;
	return "other";
}
var BLOW_LABELS = {
	hero: "The hero",
	ally: "An ally",
	event: "An event",
	other: "Another card"
};
/** Who finishes the villain: the hero whose card it was, what kind of card, and the card that did it most. */
function finalBlowRowsOf(games, names) {
	const name = (id) => names.cardName(id) ?? id;
	const wins = games.filter((g) => g.result === "won" && g.summary);
	const rows = [];
	const by = /* @__PURE__ */ new Map();
	const cards = /* @__PURE__ */ new Map();
	const kinds = /* @__PURE__ */ new Map();
	for (const game of wins) {
		const hero = game.summary.finalBlowBy;
		if (hero) by.set(hero, (by.get(hero) ?? 0) + 1);
		const card = game.summary.finalBlowCardId;
		if (card) {
			cards.set(card, (cards.get(card) ?? 0) + 1);
			const kind = blowKindOf(card, names);
			kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
		}
	}
	const top = (map) => [...map.entries()].sort(([a, x], [b, y]) => y - x || name(a).localeCompare(name(b)))[0];
	const hero = top(by);
	if (hero) rows.push(stat("blow:hero", "Finishes the villain most", name(hero[0]), plural(hero[1], "final blow"), { cardId: hero[0] }));
	if (kinds.size > 0) {
		const total = [...kinds.values()].reduce((a, b) => a + b, 0);
		const parts = [
			"hero",
			"ally",
			"event",
			"other"
		].filter((kind) => kinds.has(kind)).map((kind) => `${BLOW_LABELS[kind]} ${percent(kinds.get(kind), total)}`);
		const [most] = [...kinds.entries()].sort(([, x], [, y]) => y - x)[0];
		rows.push(stat("blow:kind", "Final blow by", BLOW_LABELS[most], parts.join(" · ")));
	}
	const card = top(cards);
	if (card) rows.push(stat("blow:card", "Final blow card", name(card[0]), plural(card[1], "time"), { cardId: card[0] }));
	return rows;
}
/** Top encounter cards in `pick` across games, as rows with the card for the hover popover. */
function encounterCardRowsOf(games, names, pick, id, title, detail) {
	const totals = /* @__PURE__ */ new Map();
	for (const game of games) {
		const counts = game.summary ? pick(game.summary) : void 0;
		for (const [cardId, n] of Object.entries(counts ?? {})) {
			const entry = totals.get(cardId) ?? {
				n: 0,
				games: 0
			};
			entry.n += n;
			entry.games++;
			totals.set(cardId, entry);
		}
	}
	const name = (cardId) => names.cardName(cardId) ?? cardId;
	return [...totals.entries()].sort(([a, x], [b, y]) => y.n - x.n || name(a).localeCompare(name(b))).slice(0, TOP).map(([cardId, t], index) => stat(`${id}:${cardId}`, index === 0 ? title : name(cardId), index === 0 ? name(cardId) : String(t.n), detail(t.n, t.games), {
		cardId,
		...index === 0 ? { highlight: true } : {}
	}));
}
/** Flags each hero's own card in a cards view, for the "Hide hero cards" toggle. */
function markSignature(view, names) {
	return {
		...view,
		groups: view.groups.map((group) => ({
			...group,
			cards: group.cards.map((card) => names.cardAspect(card.cardId)?.startsWith("hero:") ? {
				...card,
				signature: true
			} : card)
		}))
	};
}
function playerStatsOf(saves, names, filter = {}) {
	saves = dedupeRoomGames(saves);
	const facts = saves.flatMap((meta) => factsOf(meta, names) ?? []);
	const villainNames = /* @__PURE__ */ new Map();
	for (const game of facts) {
		const known = villainNames.get(game.villainKey);
		if (!known || game.at > known.at) villainNames.set(game.villainKey, {
			at: game.at,
			name: game.villain
		});
	}
	const every = facts.map((game) => ({
		...game,
		villain: villainNames.get(game.villainKey).name
	}));
	const filterOptions = {
		heroes: byPlayed(groupBy(every, (g) => g.seats.map((s) => s.identityCardId)), (id) => names.cardName(id) ?? id).map(([id]) => ({
			id,
			name: names.cardName(id) ?? id
		})),
		villains: byPlayed(groupBy(every, (g) => [g.villain]), (v) => v).map(([name]) => name),
		difficulties: [
			"standard",
			"expert",
			"extreme"
		].filter((d) => every.some((g) => g.difficulty === d))
	};
	const games = every.filter((g) => (filter.hero === void 0 || g.seats.some((s) => s.identityCardId === filter.hero)) && (filter.villain === void 0 || g.villain === filter.villain) && (filter.difficulty === void 0 || g.difficulty === filter.difficulty));
	const concessions = filter.hero !== void 0 || filter.villain !== void 0 || filter.difficulty !== void 0 ? 0 : saves.filter(isConcession).length;
	const older = games.filter((g) => !g.detailed).length;
	const heroes = byPlayed(groupBy(games, (g) => g.seats.map((s) => s.identityCardId)), (id) => names.cardName(id) ?? id).map(([id]) => id);
	const overview = overviewOf(games, concessions, older);
	const header = headerOf(games);
	const sections = [overview];
	if (games.length === 0) return {
		header,
		sections,
		overview: overviewTilesOf(games, header, overview, null, null, null, () => void 0),
		heroCards: [],
		allCards: null,
		aspects: [],
		decks: [],
		matchups: null,
		filter,
		filterOptions
	};
	const heroSection = heroesOf(games, names);
	const villainSection = villainsOf(games);
	const sideSection = sideSchemesOf(games, names);
	const devices = devicesOf(games);
	const aspects = aspectSharesOf(games);
	const encounter = encounterOf(games, names);
	sections.push(heroSection, villainSection, sideSection, ...aspects.length > 0 ? [aspectsSectionOf(aspects)] : [], recordsOf(games, names), ...encounter ? [encounter] : [], ...devices ? [devices] : []);
	const heroCards = [];
	for (const id of heroes) {
		const cards = heroCardsOf(id, games, names);
		sections.push(cards);
		heroCards.push(heroCardsViewOf(cards, id, names.cardName(id) ?? id));
	}
	const villainScenario = (name) => [...games].sort((a, b) => b.at - a.at).find((g) => g.villain === name)?.scenarioId;
	return {
		header,
		sections,
		overview: overviewTilesOf(games, header, overview, heroSection, villainSection, sideSection, villainScenario),
		heroCards: heroCards.map((view) => markSignature(view, names)),
		allCards: (() => {
			const all = allCardsOf(games, names);
			return all ? markSignature(all, names) : null;
		})(),
		aspects,
		decks: decksOf(games, names).map((deck) => ({
			...deck,
			cards: deck.cards.map((card) => names.cardAspect(card.cardId)?.startsWith("hero:") ? {
				...card,
				signature: true
			} : card)
		})),
		matchups: matchupsOf(games.map((g) => ({
			scenarioId: g.scenarioId,
			heroIds: g.seats.map((s) => s.identityCardId),
			modularIds: g.modulars,
			won: g.result === "won",
			tier: g.tier
		})), names.matchupAxes?.() ?? {
			scenarios: [],
			heroes: [],
			modulars: []
		}, {
			scenario: (id) => byDesigner(names.scenarioName(id) ?? id, names.designerOf?.(id)),
			hero: (id) => byDesigner(names.cardName(id) ?? id, names.designerOf?.(id)),
			modular: (id) => byDesigner(names.setName?.(id) ?? id, names.designerOf?.(id))
		}),
		filter,
		filterOptions
	};
}
function statsRowHeightsOf(phone) {
	return phone ? {
		section: 44,
		stat: 74,
		note: 52
	} : {
		section: 46,
		stat: 58,
		note: 40
	};
}
export { statsRowHeightsOf as a, cellLookOf as c, legendOf as d, readoutOf as f, playerStatsOf as i, designerLines as l, tilesOf as m, lossCauseOf as n, MATCHUP_VIEWS as o, shelvesOf as p, lossCauseOfMeta as r, TIER_MARKS as s, LOSS_LABELS as t, flipGrid as u };
