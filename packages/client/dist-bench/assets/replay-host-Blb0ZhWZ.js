import { r as currentRoomDevice } from "./live-publisher-BJ-fze4Q.js";
import { Ft as remainingHitPoints, Rt as scaleIn, U as cardOf, Ut as sharedScheme, V as activeVillain, Wt as sharedVillain, Z as getInstance, gt as mainSchemeStageOf, pt as mainSchemeStage, si as applyCommand, sr as controllerOf, xt as maxHitPoints } from "./setup-DwgtlrGq.js";
import { n as recordWatchedGame, r as wasSeatedInGame } from "./watch-history-Jv1zIOcC.js";
import { _ as writtenElsewhere, a as rebuildBaseline, c as ChecksumCheck, g as replayFileNameOf, h as encodeReplay, i as inVillainPhase, l as ChecksumWriter, m as decodeReplay, o as sealedEventStates, p as REPLAY_FORMAT, r as freshBaseline, s as stripSealedPool, u as LiveChecksumCheck, v as withoutDeckNames, y as difficultyLabelOf } from "./session-core-nZsStAzY.js";
import "./src-Bd5ah3Vu.js";
import { C as poolViewOfPacks } from "./pool-H7vPnMc2.js";
import { n as recordEvents, t as emptyRecord } from "./game-record-Ct8Uw8l3.js";
import { n as sealForTable } from "./hidden-reverse-OYP4jsIK.js";
import { i as describeCivilWar, n as gameLabelOf } from "./continue-label-Wy4wmbIM.js";
import { t as GAME_LABEL_NAMES } from "./game-label-names-Q7auDcyv.js";
import { t as foeWord } from "./foe-words-1gIsln3S.js";
import { $ as hpFraction, et as hpNumber } from "./board-model-BGIy28j4.js";
import { n as inspectModel } from "./inspect-model-x0RNV9Ub.js";
import { n as seatResultOf } from "./team-outcome-ZLUncJd6.js";
import { c as playerName, t as cardName } from "./names-Bs13_Idf.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as competitiveOverOf } from "./competitive-over-DrIYE7Mp.js";
import { o as plainLogLine, r as emptyLog, t as appendEvents } from "./log-lines-BpMwm75_.js";
import { n as gameDeps } from "./game-deps-B_0NJ16s.js";
// src/live/watch-events.ts
var INITIAL_LIVE_STATE = {
	hostConnected: false,
	watchers: 0,
	over: false,
	failed: false
};
// src/live/watch-follow.ts
/** Whether a viewer at `target` is following the newest position of a log `length` long. */
var isFollowing = (target, length) => target >= length;
function followPlan(input) {
	const { change, target, oldLength, newLength, added } = input;
	const following = isFollowing(target, oldLength);
	switch (change) {
		case "append":
			if (!following || added <= 0) return { kind: "none" };
			return added === 1 ? { kind: "step" } : {
				kind: "seek",
				to: newLength
			};
		case "rewind": return target > newLength ? {
			kind: "seek",
			to: newLength
		} : { kind: "none" };
		case "reset":
			if (following) return {
				kind: "seek",
				to: newLength
			};
			return {
				kind: "seek",
				to: Math.min(target, newLength)
			};
		case "end": return { kind: "none" };
	}
}
// src/live/watch-header.ts
/**
* Reading a live table's header (docs/live-game-rooms.md, `live-publisher.ts`'s `LiveTableHeader`) on the watcher's
* side. The room carries it as opaque JSON from the host, so nothing in it is trusted until it has the right shape.
*/
/** The header as a `LiveTableHeader`, or null when it is not one this build can read (damaged, or a newer version). */
function parseLiveHeader(value) {
	if (typeof value !== "object" || value === null) return null;
	const h = value;
	if (h.format !== "mc-live" || typeof h.version !== "number" || h.version > 1) return null;
	if (typeof h.config !== "object" || h.config === null) return null;
	if (typeof h.initialState !== "object" || h.initialState === null) return null;
	if (typeof h.createdAt !== "number") return null;
	const writer = h.writer;
	if (!writer || typeof writer.appVersion !== "string" || typeof writer.contentVersion !== "string") return null;
	if (h.packs !== void 0 && !Array.isArray(h.packs)) return null;
	return h;
}
// src/view/competitive-game-over.ts
var RESULT_WORD = {
	win: "comp.over.win",
	loss: "comp.over.loss",
	tie: "comp.over.tie",
	conceded: "comp.over.conceded.label"
};
var HEADLINE = {
	win: "comp.over.h.win",
	loss: "comp.over.h.loss",
	tie: "comp.over.h.tie",
	conceded: "comp.over.h.conceded"
};
/** The competitive result for a finished two-team game, or null for any other game or while it runs. */
function competitiveGameOverOf(state, config, viewer) {
	const over = competitiveOverOf(state, viewer);
	const stateTeams = state.teams;
	if (!over || !stateTeams) return null;
	const leaderOf = (ofSide) => {
		const other = stateTeams.find((team) => team.side !== ofSide);
		const area = state.gameAreas.find((candidate) => candidate.areaId === other?.areaId);
		return area?.activeVillainId ?? area?.villainIds[0] ?? null;
	};
	const scenarioOf = (ofSide) => config?.competitive?.teams[ofSide === "registration" ? 0 : 1]?.leaderScenarioId ?? null;
	const card = (id) => ({
		instanceId: id,
		name: cardName(state, id)
	});
	const tags = (row) => [...row.result === "win" ? [t("comp.over.tag.winner")] : [], ...row.mine ? [t("comp.over.tag.you")] : []];
	const teams = over.rows.map((row) => {
		const stateTeam = stateTeams.find((team) => team.side === row.side);
		const leaderId = leaderOf(row.side);
		return {
			side: row.side,
			sideLabel: row.sideLabel,
			result: row.result,
			resultLabel: t(RESULT_WORD[row.result]),
			winner: row.result === "win",
			mine: row.mine,
			tags: tags(row),
			leader: leaderId ? card(leaderId) : null,
			leaderScenarioId: scenarioOf(row.side),
			heroes: (stateTeam?.playerIds ?? []).flatMap((id) => {
				const player = state.players.find((candidate) => candidate.playerId === id);
				return player ? [card(player.identity.instanceId)] : [];
			}),
			conditions: row.conditions
		};
	});
	const mine = teams.filter((team) => team.mine);
	const winners = teams.filter((team) => team.winner);
	const headlineTeam = mine.length === 1 ? mine[0] : winners.length === 1 ? winners[0] : null;
	const headline = headlineTeam ? t(HEADLINE[headlineTeam.result], { side: headlineTeam.sideLabel }) : over.reason && over.rows.some((row) => row.result === "conceded") ? t("comp.over.h.noside.conceded") : t(over.reason ? "comp.over.h.noside.loss" : "comp.over.h.noside.tie");
	const winner = winners[0] ?? null;
	const summary = winner ? [winner.conditions.length > 0 ? t("comp.over.how", {
		side: winner.sideLabel,
		how: winner.conditions.join("; ")
	}) : "", over.tieBreak?.summary ?? ""].filter((part) => part !== "").join(" ") : over.tieBreak?.summary ?? over.reason ?? "";
	const panel = over.tieBreak ? {
		heading: t("comp.over.title"),
		lines: over.tieBreak.measures.length > 0 ? over.tieBreak.measures.map((measure) => ({
			text: `${measure.decided ? "★ " : ""}${measure.label}`,
			detail: measure.values.map((v) => `${v.sideLabel} ${v.value}`).join("   ·   "),
			decided: measure.decided
		})) : [{
			text: over.tieBreak.summary,
			detail: null,
			decided: false
		}]
	} : {
		heading: t("comp.over.how.title"),
		lines: [...over.reason ? [{
			text: over.reason,
			detail: null,
			decided: false
		}] : [], ...teams.flatMap((team) => team.conditions.map((text) => ({
			text: `${team.sideLabel}: ${text}`,
			detail: null,
			decided: false
		})))]
	};
	return {
		headline,
		kicker: t("comp.heading"),
		summary,
		teams,
		facedScenarioId: (mine.length === 1 ? scenarioOf(mine[0].side === "registration" ? "resistance" : "registration") : null) ?? config?.scenarioId ?? null,
		panel,
		over
	};
}
// src/view/game-over-model.ts
/**
* What the game-over screen says, derived from the game.
*
* The design canvases (Screens - Desktop #12, Phone P11 / P17) put a story on
* this screen — the final blow, the villain's standing, the rounds where it
* turned — and note beside it "derived from the game log, no hidden information
* used". This module is that derivation, and nothing on the screen is written
* anywhere else: every sentence is built from the `GameRecord` the host folded
* from the game's events, plus the final state. Where the record doesn't know
* something (who a villain-phase threat step was "against", say), the sentence
* says less rather than guessing.
*
* Plain data, no Phaser, so it is tested against real games.
*/
var ROMAN = [
	"I",
	"II",
	"III",
	"IV",
	"V"
];
var numeral = (index) => ROMAN[index] ?? String(index + 1);
var plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
var sentenceCase = (text) => text ? text[0].toUpperCase() + text.slice(1) : text;
/** The seat a card counts toward: its controller, or else its owner. Encounter cards count toward nobody. */
var seatOf = (state, id) => id ? controllerOf(state, id) ?? getInstance(state, id)?.ownerId ?? null : null;
/** The sentence of a card's current text that says the players lose ("…MaGog wins again and the players lose the game."). */
function losingSentenceOf(state, id, deps) {
	const seat = state.players[0]?.playerId;
	if (!seat) return null;
	return inspectModel(state, id, null, seat, deps).rulesText.split(/(?<=[.!?])\s+/).find((sentence) => /\blose the game\b/i.test(sentence))?.trim() ?? null;
}
/**
* A card's name as the table shows it. A main scheme is one instance walking its stage cards, so it is named by the
* stage that is up ("The Injured Senator"), not by its first card.
*/
function shownName(state, id) {
	if (id === state.mainScheme.instanceId) return mainSchemeStage(state).name ?? cardName(state, id);
	return cardName(state, id);
}
/**
* What the losing sentence counts, as it stands on the card now: "4 facedown cards under it", "10 ratings counters on
* it", "12 threat on it". Read from the card's own state and offered only when the sentence names that very thing, so
* the screen says the number the card reached rather than a threshold it would have to work out ("X is 3 more than the
* number of players"). Null when the sentence counts something that is not on the card (two environments in play).
*/
function reachedOn(state, id, sentence) {
	const instance = getInstance(state, id);
	if (!instance) return null;
	if (/\bfacedown cards? under\b/i.test(sentence)) {
		const facedown = instance.tucked.filter((tucked) => getInstance(state, tucked)?.faceup === false).length;
		if (facedown > 0) return `${plural(facedown, "facedown card")} under it`;
	}
	for (const [name, count] of Object.entries(instance.counters)) if (count > 0 && sentence.toLowerCase().includes(`${name.toLowerCase()} counter`)) return `${plural(count, `${name} counter`)} on it`;
	if (/\bthreat\b/i.test(sentence) && instance.threat > 0) return `${instance.threat} threat on it`;
	return null;
}
/** What the losing sentence says happens, without its condition: "MaGog wins again and the players lose the game." */
function consequenceOf(sentence) {
	const clause = sentence.slice(sentence.lastIndexOf(", ") + 1).trim();
	return /\blose the game\b/i.test(clause) ? sentenceCase(clause) : "The players lose the game.";
}
/**
* The scheme a main scheme in play directly replaced, when a swap brought it in (`mainSchemeSwapped`), and the round of
* that swap. Only the direct predecessor: a swapped-out card keeps its instance and can be swapped back in, so walking
* further back could name the winner itself. A swapped-out card is titled by its first stage, the side it is set aside
* on (`resolve/swap-main-scheme.ts`).
*/
function swapOrigin(state, record, schemeId) {
	const swap = [...record.schemeSwaps ?? []].reverse().find((entry) => entry.incoming === schemeId);
	if (!swap) return null;
	const card = state.cardPool[swap.outgoingCardId];
	const name = (card?.type === "main_scheme" ? card.stages[0] : void 0)?.name ?? card?.name;
	return name ? {
		name,
		round: swap.round
	} : null;
}
function gameOverModel(state, record, config, deps) {
	const outcome = state.outcome;
	/**
	* A conceded game is neither a win nor a defeat — the RRG has no concede rule at all, so calling it a loss would
	* import a meaning the game does not have (see `GameOutcome`). `tone` is the *palette* the scene draws in and it
	* only knows two, so a concession takes the non-win one; every line of copy below says conceded instead of
	* defeated, which is where the distinction actually shows.
	*/
	const concededBy = outcome?.result === "conceded" ? outcome.byPlayerId : null;
	const seatResult = outcome ? seatResultOf(outcome, state.teams, config?.localSeats) : null;
	const tone = seatResult === "win" ? "win" : seatResult === "tie" ? "tie" : "loss";
	const villainState = activeVillain(state);
	const avatar = cardName(state, villainState.instanceId);
	const dial = sharedVillain(state);
	const lokiId = dial?.instanceId ?? null;
	const villain = dial && lokiId ? cardName(state, lokiId) : avatar;
	const stage = numeral(villainState.stageIndex);
	const foe = foeWord(cardOf(state, villainState.instanceId), { lower: true });
	const round = state.round;
	const losingScheme = [state.mainScheme, ...state.extraMainSchemes ?? []].find((entry) => entry.completed) ?? state.mainScheme;
	const scheme = mainSchemeStageOf(state, losingScheme);
	const schemeName = scheme.name ?? cardName(state, losingScheme.instanceId);
	const schemeTarget = scaleIn(state, scheme.targetThreat, losingScheme.instanceId);
	const swappedFrom = swapOrigin(state, record, losingScheme.instanceId);
	const villainHp = hpNumber(dial && lokiId ? dial.remaining : remainingHitPoints(state, villainState.instanceId, deps) ?? 0);
	const standing = dial && lokiId ? `${villain} at ${hpNumber(dial.remaining)} of ${hpNumber(dial.hp)} hit points left` : `${villain} at stage ${stage} and ${villainHp} hit points left`;
	const scenarioWin = outcome?.result === "win" && outcome.reason === "villainDefeated" && !dial?.defeated && (remainingHitPoints(state, villainState.instanceId, deps) ?? 0) > 0;
	const heroesDown = record.seats.filter((seat) => seat.defeatedInRound !== null);
	const firstDown = [...heroesDown].sort((a, b) => (a.defeatedInRound ?? 0) - (b.defeatedInRound ?? 0))[0];
	const difficulty = difficultyLabelOf(config ?? null);
	const meta = [
		`Round ${round}`,
		difficulty,
		plural(state.startingPlayerCount, "hero", "heroes")
	].filter(Boolean).join(" · ");
	let kicker;
	let headline;
	let summary;
	let finalBlow = null;
	let cause = null;
	switch (outcome?.reason) {
		case "villainDefeated":
		case "allVillainsDefeated": {
			if (scenarioWin) {
				kicker = "The scenario is won";
				headline = "The players win";
				summary = `The scenario's own text ended the game in round ${round}, with ${standing}.`;
				break;
			}
			kicker = dial && lokiId ? "The shared villain fell" : `Stage ${stage} cleared`;
			headline = `${villain} defeated`;
			summary = `${villain} went down in round ${round}, with ${dial && lokiId ? dial.damage : record.damageToVillain} damage dealt to the ${foe} across the game.`;
			const blow = record.lastVillainDamage;
			if (dial && lokiId) finalBlow = {
				title: `${villain} reached 0 hit points`,
				body: `The shared dial ran out in round ${round}.`
			};
			else if (blow) {
				const source = blow.sourceInstanceId ? cardName(state, blow.sourceInstanceId) : null;
				const seat = seatOf(state, blow.sourceInstanceId);
				finalBlow = source ? {
					title: `${source} landed the last ${blow.amount}`,
					body: seat ? `${playerName(state, seat)} finished ${villain} in round ${blow.round}.` : `It finished ${villain} in round ${blow.round}.`
				} : {
					title: `${villain} defeated`,
					body: `The last ${blow.amount} damage landed in round ${blow.round}.`
				};
			}
			break;
		}
		case "playerConceded":
			kicker = "Game conceded";
			headline = concededBy ? `${playerName(state, concededBy)} conceded` : "The table conceded";
			summary = `The game was given up in round ${round}, with ${standing}.`;
			break;
		case "allPlayersDefeated": {
			kicker = "Every hero is defeated";
			headline = `${villain} wins this one`;
			summary = `Every hero was down by round ${round}, with ${standing}.`;
			const last = record.lastEliminated;
			if (last) finalBlow = {
				title: `${playerName(state, last.playerId)} was the last to fall`,
				body: `Defeated in round ${last.round}, with ${villain} still at ${dial && lokiId ? `${hpNumber(dial.remaining)} of ${hpNumber(dial.hp)}` : villainHp} hit points.`
			};
			break;
		}
		case "encounterDeckExhausted":
			kicker = "The encounter deck ran dry";
			headline = `${villain} wins this one`;
			summary = `The encounter deck and its discard pile were both empty in round ${round}, with ${standing}.`;
			break;
		case "cardAbility": {
			const lost = outcome?.result === "loss" && outcome.reason === "cardAbility" ? outcome : null;
			const sourceId = lost?.sourceInstanceId;
			const source = sourceId ? shownName(state, sourceId) : null;
			const tripper = lost?.causeInstanceId ? cardName(state, lost.causeInstanceId) : null;
			kicker = "A card ended the game";
			headline = `${villain} wins this one`;
			summary = `${source ?? "A card's own text"} ended the game in round ${round}, with ${standing}.`;
			if (sourceId && source) {
				const line = losingSentenceOf(state, sourceId, deps);
				const reached = line ? reachedOn(state, sourceId, line) : null;
				if (tripper) {
					finalBlow = {
						title: `${tripper} left play`,
						body: `${source} ends the game.`,
						cardInstanceId: sourceId
					};
					cause = `${tripper} left play. ${source} ends the game.`;
				} else if (line && reached) {
					const body = `${sentenceCase(reached)}. ${consequenceOf(line)}`;
					finalBlow = {
						title: `${source} ended the game`,
						body,
						cardInstanceId: sourceId
					};
					cause = `${source}: ${reached}. ${consequenceOf(line)}`;
				} else {
					const body = line ?? `Its own text says the players lose, and its condition was met in round ${round}.`;
					finalBlow = {
						title: `${source} ended the game`,
						body,
						cardInstanceId: sourceId
					};
					cause = `${source}: ${body}`;
				}
				const sharedLoss = sharedScheme(state);
				if (sharedLoss && sharedLoss.instanceId === sourceId) {
					const reached = `${sharedLoss.threat} of ${sharedLoss.target} threat`;
					finalBlow = {
						title: `${source} ended the game`,
						body: `The shared threat reached ${reached}. The players lose the game.`,
						cardInstanceId: sourceId
					};
					cause = `${source}: ${reached}. The players lose the game.`;
				}
			}
			break;
		}
		default: {
			kicker = "The scheme succeeded";
			headline = "The scheme wins";
			summary = `${schemeName} reached ${schemeTarget} threat in round ${round}.`;
			const replaced = swappedFrom ? ` It replaced ${swappedFrom.name} in round ${swappedFrom.round}.` : "";
			summary += replaced;
			const last = record.lastThreat;
			if (last) {
				const source = last.sourceInstanceId ? cardName(state, last.sourceInstanceId) : null;
				const against = last.againstPlayerId ? playerName(state, last.againstPlayerId) : null;
				const body = source && against ? `Placed by ${source} scheming against ${against}.` : source ? `The last ${last.amount} threat came from ${source}.` : `The last ${last.amount} threat went on in round ${last.round}.`;
				finalBlow = {
					title: `${schemeName} hit ${schemeTarget} threat`,
					body: body + replaced
				};
			}
			break;
		}
	}
	const stats = [
		{
			label: villain,
			value: dial && lokiId ? dial.defeated ? "Defeated" : `${hpNumber(dial.remaining)} of ${hpNumber(dial.hp)} HP left` : tone === "win" && !scenarioWin ? `Stage ${stage} cleared` : `Stage ${stage} · ${villainHp} HP left`,
			note: `${dial && lokiId ? dial.damage : record.damageToVillain} damage dealt to ${villain}`
		},
		{
			label: "Threat removed",
			value: `${record.threatRemoved} total`,
			note: `${record.threatPlaced} placed across ${plural(round, "round")}`
		},
		{
			label: "Heroes down",
			value: `${heroesDown.length} of ${state.startingPlayerCount}`,
			note: firstDown ? `${playerName(state, firstDown.playerId)} defeated in round ${firstDown.defeatedInRound}` : "Every hero stood to the end"
		}
	];
	const quickStats = tone === "win" ? [
		{
			label: "Rounds",
			value: String(round)
		},
		{
			label: "Dmg dealt",
			value: String(record.damageToEnemies)
		},
		{
			label: "Hero KOs",
			value: String(heroesDown.length)
		}
	] : [
		{
			label: "Rounds",
			value: String(round)
		},
		{
			label: "Dmg dealt",
			value: String(record.damageToEnemies)
		},
		{
			label: "Thwart",
			value: String(record.threatRemoved)
		}
	];
	const seats = record.seats.map((seat) => {
		const player = state.players.find((candidate) => candidate.playerId === seat.playerId);
		const played = plural(seat.cardsPlayed, "card") + " played";
		if (seat.satOut || player?.sittingOut) return {
			name: playerName(state, seat.playerId),
			detail: "Sat out",
			defeated: false,
			satOut: true
		};
		if (seat.defeatedInRound !== null || !player) return {
			name: playerName(state, seat.playerId),
			detail: `Defeated R${seat.defeatedInRound ?? round} · ${played}`,
			defeated: true,
			satOut: false
		};
		const id = player.identity.instanceId;
		const hp = remainingHitPoints(state, id, deps);
		const max = maxHitPoints(state, id, deps);
		const health = hp !== void 0 && max !== void 0 ? `${hpFraction(hp, max)} HP · ` : "";
		return {
			name: playerName(state, seat.playerId),
			detail: `${health}${played}`,
			defeated: false,
			satOut: false
		};
	});
	const topDamage = [...record.seats].sort((a, b) => b.damage - a.damage)[0];
	const mvp = tone === "win" && topDamage && topDamage.damage > 0 ? {
		name: playerName(state, topDamage.playerId),
		detail: `${topDamage.damage} damage`
	} : null;
	const competitive = competitiveGameOverOf(state, config, config?.localSeats);
	const base = {
		tone,
		kicker,
		headline,
		meta,
		summary,
		finalBlow,
		cause,
		stats,
		quickStats,
		beatsHeading: concededBy || tone === "tie" ? "How it went" : tone === "win" ? "How it was won" : "Where it went wrong",
		beats: turningPoints(state, record, tone, avatar, outcome?.reason ?? null, lossLine(state, record, cause, finalBlow)),
		seats,
		mvp,
		villainInstanceId: lokiId ?? villainState.instanceId
	};
	return competitive ? {
		...base,
		kicker: competitive.kicker,
		headline: competitive.headline,
		summary: competitive.summary,
		finalBlow: null,
		cause: null,
		mvp: null,
		beatsHeading: competitive.panel.heading,
		beats: [],
		competitive
	} : base;
}
/**
* What ended a lost game, as the last line under "Where it went wrong": the card's own cause for a card-caused loss,
* the last hero to fall, the empty encounter deck. Null for a win, a concession and a scheme loss (the final blow and
* the heaviest round already say it) and for a game saved before the engine recorded a cause.
*/
function lossLine(state, record, cause, finalBlow) {
	switch (state.outcome?.reason) {
		case "cardAbility": return cause ?? (finalBlow ? `${finalBlow.title}. ${finalBlow.body}` : null);
		case "allPlayersDefeated": return record.lastEliminated ? `${playerName(state, record.lastEliminated.playerId)} was the last to fall.` : null;
		case "encounterDeckExhausted": return "The encounter deck and its discard pile both ran out.";
		default: return null;
	}
}
/**
* The rounds worth a line, each one a count the record actually holds: Crisis
* blocking removals, a hero falling, the villain advancing a stage, and the
* single heaviest round for threat. Nothing is inferred beyond those counts.
*/
function turningPoints(state, record, tone, villain, reason = null, lead = null) {
	const beats = [];
	for (const entry of record.rounds) {
		if (entry.crisisBlocks > 0) beats.push({
			round: entry.round,
			text: `Crisis blocked ${plural(entry.crisisBlocks, "threat removal")} from the main scheme.`
		});
		for (const playerId of entry.heroesDefeated) beats.push({
			round: entry.round,
			text: `${playerName(state, playerId)} was defeated.`
		});
		if (tone === "win" && entry.villainStageAdvanced) beats.push({
			round: entry.round,
			text: `${villain} was pushed to the next stage.`
		});
		else if (tone === "win" && entry.villainStageRevealed) beats.push({
			round: entry.round,
			text: `${villain} moved to the next stage.`
		});
	}
	const heaviest = [...record.rounds].sort((a, b) => b.threatPlaced - a.threatPlaced)[0];
	const schemeLoss = tone === "loss" && (reason === null || reason === "mainSchemeCompleted");
	if (heaviest && heaviest.threatPlaced > 0 && (tone === "win" || schemeLoss)) beats.push({
		round: heaviest.round,
		text: `The heaviest round for threat: ${heaviest.threatPlaced} placed, ${heaviest.threatRemoved} removed.`
	});
	const rest = beats.sort((a, b) => a.round - b.round);
	if (tone === "loss" && lead) return [...rest.slice(0, 3), {
		round: state.round,
		text: lead
	}];
	return rest.slice(0, 4);
}
/** The news ribbon's phrases, in order: points earned, what a win opened, what is new in Extras. Empty when there is none. */
function newsParts(news, extrasNews) {
	return [
		news && news.points > 0 ? `+${news.points} champion points` : null,
		news && news.unlocked.length > 0 ? `Unlocked: ${news.unlocked.join(", ")}` : null,
		extrasNews > 0 ? `${extrasNews} new in Extras` : null
	].filter((part) => part !== null);
}
/**
* The rematch buttons for a standalone game. A Civil War game with its own picks (custom or random, blind or not) is
* played again with the same picks: the stored config already holds the leader, stages, sets and the blind flag, so
* "Play again" is that config with a new seed (docs/phase7-wave10-client.md section 9, owner answers 24A and 26A).
* "New random scenario" is offered only when the game began as Random.
*/
function rematchActionsOf(config) {
	const actions = [{
		kind: "fresh",
		label: config !== null && config.mainSchemeStageIds !== void 0 && describeCivilWar(config) !== null ? "Play again" : "Run it back",
		primary: true
	}, {
		kind: "sameSeed",
		label: "Same seed, same hands",
		primary: false
	}];
	if (config?.randomScenario) actions.splice(1, 0, {
		kind: "newRandom",
		label: "New random scenario",
		primary: false
	});
	return actions;
}
/**
* The config a rematch starts. "fresh" and "sameSeed" keep every pick; "newRandom" rolls a new leader, stage pair and
* sets (the same number of sets, the same blind choice) and deals them with the following seed, as the builder does.
* Falls back to the plain fresh shuffle if the roll is refused.
*/
function rematchConfigOf(config, kind, seed, randomizer) {
	if (kind === "sameSeed") return config;
	if (kind === "fresh") return {
		...config,
		seed
	};
	try {
		const picks = randomizer({
			seed,
			modularCount: config.modularSetIds?.length ?? 4
		});
		return {
			...config,
			scenarioId: picks.leaderId,
			mainSchemeStageIds: picks.stageIds,
			modularSetIds: picks.modularSetIds,
			seed: seed + 1,
			randomScenario: true
		};
	} catch {
		return {
			...config,
			seed
		};
	}
}
// src/view/log-export.ts
/** What an exported log or an issue report says about an adjusted game (issue #791). */
var ADJUSTED_LOG_LINE = "Adjusted: yes. This game was changed by hand (Manual adjust) or undone past a draw, reveal or random pick, so it is not the game as the rules played it, and it doesn't count toward stats or achievements.";
/** Every log line of a game: its history folded in one pass with no cap, names read from `state`'s card pool. */
function fullLogLines(history, state, deps) {
	return appendEvents(emptyLog(), history, state, null, deps, Number.POSITIVE_INFINITY).lines;
}
/** The file's text: the heading, a blank line, then one line per beat as `R3.5  text`. */
function logText(heading, lines) {
	const head = [
		`Marvel Champions: ${heading.game}${heading.difficulty ? ` (${heading.difficulty})` : ""}`,
		...heading.result ? [`Result: ${heading.result}`] : [],
		...heading.adjusted ? [ADJUSTED_LOG_LINE] : [],
		`Played: ${new Date(heading.playedAt).toISOString().slice(0, 10)}`
	];
	const width = Math.max(0, ...lines.map((line) => line.ref.length));
	const body = lines.map((line) => `${line.ref.padEnd(width)}  ${plainLogLine(line).text}`);
	return `${[
		...head,
		"",
		...body
	].join("\n")}\n`;
}
// src/view/replay-cursor.ts
/**
* A read-only cursor over a saved game's log: the `GameState` (and the
* events that produced it) after any command count 0..length, without ever
* touching the live session.
*
* S7 (docs/phase4-screen-gaps.md §2, "Log jump" — the shared prerequisite for
* W4's "Jump to a moment" and W8's "Watch the replay"). Built on the exact
* scenario-construction path `EngineSessionCore#resume` uses
* (`../engine/session-core.js`'s `rebuildBaseline`), so a replayed state is
* exactly what resuming that save would produce — this is not a second way
* to build a game, and it never calls into `EngineSessionCore`, the session
* store, or any live `EngineHost`.
*
* **Never touches the live session.** A cursor is built from a defensive
* `structuredClone` of whatever baseline/commands it's handed and holds no
* reference back into the caller's objects, so nothing it does — construction,
* stepping, jumping — can reach the game actually being played
* (`replay-cursor.test.ts`'s "leaves the live session untouched" proves this
* with the live session's own state/log, before and after).
*
* **Stepping-back cost.** Moments (below) already require one full forward
* pass over the log to find every round/phase boundary, so this class does
* that pass once, at construction, and keeps a state checkpoint every
* `CHECKPOINT_INTERVAL` commands along the way — free, since it was already
* computing every intermediate state to look for boundary events. A later
* jump to any index then replays at most `CHECKPOINT_INTERVAL` commands
* forward from the nearest checkpoint, rather than the whole log from 0, and
* memoizes the result so revisiting the same index is free. This is the
* "keep checkpoints" side of the choice the task called out, not "always
* re-replay from 0": measured against this app's own longest recorded game
* (the Core e2e suite's 4-player Ultron game, 214 commands — see
* `packages/cards/src/e2e.test.ts`), a full 214-command forward replay took
* low single-digit milliseconds in Vitest, so re-replaying from 0 on every
* jump would already have been acceptable for a click-through jump list; the
* checkpoint scheme exists for the case that matters more, a slider dragged
* pixel-by-pixel across the whole log, where re-replaying from 0 per pixel
* would turn into the O(N²) the task warned about. `CHECKPOINT_INTERVAL = 20`
* bounds a *fresh* jump to at most 20 engine calls; `#resolve` also caches
* every index it walks through on the way, not only its destination, so a
* scrub that visits a whole stretch one command at a time (stepping back
* through a phase, say) pays for that stretch once rather than once per step
* — a full one-command-at-a-time walk of the entire log costs roughly
* `length` engine calls in total, not `length * CHECKPOINT_INTERVAL`
* (`replay-cursor.test.ts` measures this on a 150+ command log rather than
* asserting it from the algorithm alone). Memory cost is bounded by however
* many distinct indices a session actually visits, which for a UI a person is
* looking at is always far below the log length.
*/
/** How many commands apart the eager checkpoints are kept. */
var CHECKPOINT_INTERVAL = 20;
/** The moments a command that took the game from `before` to `after` (at `index` commands) made: round and phase changes. */
function momentsOf(before, after, index) {
	const moments = [];
	if (after.round !== before.round) moments.push({
		commandIndex: index,
		round: after.round,
		label: `Round ${after.round} begins`,
		kind: "round"
	});
	if (after.step.phase !== before.step.phase) {
		if (after.step.phase === "villain") moments.push({
			commandIndex: index,
			round: after.round,
			label: "Villain Phase",
			kind: "villainPhase"
		});
		else if (after.step.phase === "player") moments.push({
			commandIndex: index,
			round: after.round,
			label: "Player Phase",
			kind: "playerPhase"
		});
	}
	return moments;
}
var ReplayCursor = class ReplayCursor {
	#commands;
	#deps;
	#checkpoints;
	#moments;
	/** Setup's own events, then each command's, in order: what the log shows up to any position (`historyTo`). */
	#setupEvents;
	#events;
	#failure;
	#index = 0;
	/**
	* Test-only diagnostic: how many times this cursor has actually asked the
	* engine to apply a command, across its whole lifetime. Used only to prove
	* the checkpoint scheme bounds stepping cost — nothing in the class reads it.
	*/
	applyCount = 0;
	constructor(commands, checkpoints, moments, deps, history, failure) {
		this.#commands = commands;
		this.#checkpoints = checkpoints;
		this.#moments = moments;
		this.#deps = deps;
		this.#setupEvents = history.setup;
		this.#events = history.perCommand;
		this.#failure = failure;
	}
	/**
	* Builds a cursor over a stored game: a `SessionConfig` plus the stored
	* baseline (without its card pool, per `game-storage.ts`) and its commands
	* — exactly `StoredGame`'s own shape, minus `meta`. Throws if the scenario
	* itself can no longer be set up (the same case `resume` throws for).
	*/
	static fromStoredGame(config, storedInitialState, commands, deps = poolViewOfPacks(config.packs).deps, options = {}) {
		const baseline = rebuildBaseline(config, storedInitialState);
		return ReplayCursor.#build(baseline.initialState, baseline.setupEvents, commands, deps, options);
	}
	/**
	* Builds a cursor directly over a log that already carries its own card
	* pool — a live session's own `GameLog`/`SavedGame` (`session.save()`).
	* No scenario rebuild is needed or attempted; the caller's `initialState`
	* is trusted as-is (still defensively cloned, so the cursor never aliases it).
	*/
	static fromLog(initialState, commands, deps = gameDeps(), options = {}) {
		return ReplayCursor.#build(initialState, [], commands, deps, options);
	}
	static #build(initialState, setupEvents, commands, deps, options) {
		const clonedInitial = structuredClone(initialState);
		const clonedCommands = structuredClone(commands);
		const clonedSetupEvents = structuredClone(setupEvents);
		const checkpoints = /* @__PURE__ */ new Map();
		checkpoints.set(0, {
			state: clonedInitial,
			events: clonedSetupEvents
		});
		const moments = [];
		let phase = clonedInitial.step.phase;
		let round = clonedInitial.round;
		moments.push({
			commandIndex: 0,
			round,
			label: "Game start",
			kind: "start"
		});
		if (phase === "player") moments.push({
			commandIndex: 0,
			round,
			label: "Player Phase",
			kind: "playerPhase"
		});
		if (phase === "villain") moments.push({
			commandIndex: 0,
			round,
			label: "Villain Phase",
			kind: "villainPhase"
		});
		let state = clonedInitial;
		options.observe?.(0, state, clonedSetupEvents);
		const perCommand = [];
		let failure = null;
		for (let i = 0; i < clonedCommands.length; i++) {
			const result = applyCommand(state, clonedCommands[i], deps);
			if (!result.ok) {
				if (options.lenient) {
					failure = {
						commandIndex: i,
						message: result.error.message
					};
					clonedCommands.length = i;
					checkpoints.set(i, {
						state,
						events: perCommand[i - 1] ?? clonedSetupEvents
					});
					break;
				}
				throw new Error(`replay diverges at command ${i + 1} of ${clonedCommands.length}: ${result.error.message}`);
			}
			state = result.state;
			perCommand.push(result.events);
			const index = i + 1;
			options.observe?.(index, state, result.events);
			/**
			* Moments are keyed off the *resting* state after the whole command,
			* not off intermediate events within it — a single command can run an
			* entire villain phase and roll into the next round in one step
			* (`view/villain-walkthrough.ts`'s own comment on this), and a
			* command-granularity cursor can only ever jump to where a command
			* actually landed. So a round or phase boundary crossed and then left
			* again inside one command produces no moment (there is no index a
			* jump could land on to see it); only where the command actually ends
			* up does.
			*/
			if (state.round !== round) {
				round = state.round;
				moments.push({
					commandIndex: index,
					round,
					label: `Round ${round} begins`,
					kind: "round"
				});
			}
			if (state.step.phase !== phase) {
				phase = state.step.phase;
				if (phase === "villain") moments.push({
					commandIndex: index,
					round,
					label: "Villain Phase",
					kind: "villainPhase"
				});
				else if (phase === "player") moments.push({
					commandIndex: index,
					round,
					label: "Player Phase",
					kind: "playerPhase"
				});
			}
			if (index % CHECKPOINT_INTERVAL === 0 || index === clonedCommands.length) checkpoints.set(index, {
				state,
				events: result.events
			});
		}
		return new ReplayCursor(clonedCommands, checkpoints, moments, deps, {
			setup: clonedSetupEvents,
			perCommand
		}, failure);
	}
	/** Total commands in the log. Valid indices are 0..length inclusive. */
	get length() {
		return this.#commands.length;
	}
	/** Where a lenient build stopped short of the whole log, or null when every command applied. */
	get failure() {
		return this.#failure;
	}
	/** Every event from setup up to the position after `n` commands (clamped), oldest first: the log at that point. */
	historyTo(n) {
		const target = Math.max(0, Math.min(n, this.#commands.length));
		return [...this.#setupEvents, ...this.#events.slice(0, target).flat()];
	}
	/** The events command `n` (0-based) produced. */
	eventsOf(n) {
		return this.#events[n] ?? [];
	}
	/**
	* Live watching (issue #876): continues the log with `commands`, applying each on the end state. Stops at the first
	* one that no longer applies (the cursor then carries a `failure`, as a lenient build does). Answers how many were
	* applied. `observe` sees each new position as the build's does.
	*/
	append(commands, observe) {
		if (this.#failure) return 0;
		let state = this.#resolve(this.#commands.length).state;
		let applied = 0;
		for (const command of structuredClone(commands)) {
			const result = applyCommand(state, command, this.#deps);
			if (!result.ok) {
				this.#failure = {
					commandIndex: this.#commands.length,
					message: result.error.message
				};
				break;
			}
			const index = this.#commands.length + 1;
			this.#commands.push(command);
			this.#events.push(result.events);
			const moments = momentsOf(state, result.state, index);
			if (moments.length > 0) this.#moments = [...this.#moments, ...moments];
			state = result.state;
			this.#checkpoints.set(index, {
				state,
				events: result.events
			});
			if ((index - 1) % CHECKPOINT_INTERVAL !== 0) this.#checkpoints.delete(index - 1);
			applied += 1;
			observe?.(index, state, result.events);
		}
		return applied;
	}
	/**
	* Live watching: the host cut its log to the first `to` commands (an Undo). A `to` past the end does nothing, but a
	* cut to the command that failed to apply, or before it, clears the failure: what the host plays next replaces it.
	*/
	truncate(to) {
		const target = Math.max(0, Math.floor(to));
		if (this.#failure && target <= this.#failure.commandIndex) this.#failure = null;
		if (target >= this.#commands.length) return;
		this.#commands.length = target;
		this.#events.length = Math.min(this.#events.length, target);
		for (const key of [...this.#checkpoints.keys()]) if (key > target) this.#checkpoints.delete(key);
		this.#moments = this.#moments.filter((moment) => moment.commandIndex <= target);
		this.#index = Math.min(this.#index, target);
	}
	/** The index the cursor currently sits at. */
	get index() {
		return this.#index;
	}
	/** Every round/phase boundary the log passes through, in order, for a jump list. */
	get moments() {
		return this.#moments;
	}
	/** The cursor's current position. Never mutates anything. */
	current() {
		return this.at(this.#index);
	}
	/**
	* The state (and producing events) after exactly `n` commands, without
	* moving the cursor. `n` is clamped to `[0, length]`.
	*/
	at(n) {
		const target = Math.max(0, Math.min(n, this.#commands.length));
		const checkpoint = this.#resolve(target);
		return {
			commandIndex: target,
			length: this.#commands.length,
			state: checkpoint.state,
			events: checkpoint.events
		};
	}
	/** Moves the cursor to `n` (clamped) and returns the resulting position. */
	jumpTo(n) {
		const position = this.at(n);
		this.#index = position.commandIndex;
		return position;
	}
	stepForward() {
		return this.jumpTo(this.#index + 1);
	}
	stepBack() {
		return this.jumpTo(this.#index - 1);
	}
	toStart() {
		return this.jumpTo(0);
	}
	toEnd() {
		return this.jumpTo(this.#commands.length);
	}
	/** Finds or builds the checkpoint at exactly `n`, replaying at most `CHECKPOINT_INTERVAL` commands to get there. */
	#resolve(n) {
		const cached = this.#checkpoints.get(n);
		if (cached) return cached;
		let from = 0;
		for (const key of this.#checkpoints.keys()) if (key <= n && key > from) from = key;
		let { state } = this.#checkpoints.get(from);
		for (let i = from; i < n; i++) {
			const result = applyCommand(state, this.#commands[i], this.#deps);
			this.applyCount += 1;
			if (!result.ok) throw new Error(`replay diverges at command ${i + 1} of ${this.#commands.length}: ${result.error.message}`);
			state = result.state;
			this.#checkpoints.set(i + 1, {
				state,
				events: result.events
			});
		}
		return this.#checkpoints.get(n);
	}
};
// src/replay/replay-session.ts
/**
* A game being watched back (issue #693): the replay worker's whole job, kept here as plain code the tests call.
*
* It rebuilds a game from its log once, through `ReplayCursor` (the same baseline `resume` uses, a checkpoint every 20
* commands so a seek replays at most 20), and answers "the table after `n` commands" as the `Snapshot` the board
* already draws. Nothing here can reach a live game: it holds its own copy of the log and has no storage to write.
*
* A replay from another build is checked against the checksums its writer took (`replay-file.ts`), and is played only
* as far as its commands still apply (`ReplayCursor`'s lenient build): `info` says where it first differs and where it
* stops, for the screen to say so.
*/
/** A setup without its packs' data, which a replay file never carries (`ReplayFile.config`). */
function withoutPacks(config) {
	if (config.packs === void 0 && config.watchable === void 0 && config.room === void 0 && config.roomPlayMode === void 0 && config.roomUndo === void 0 && config.roomCheats === void 0 && config.roomTeams === void 0 && config.localSeats === void 0 && config.roomHandsHidden === void 0) return config;
	const { packs: _packs, watchable: _watchable, room: _room, roomPlayMode: _roomPlayMode, roomUndo: _roomUndo, roomCheats: _roomCheats, roomTeams: _roomTeams, localSeats: _localSeats, roomHandsHidden: _roomHandsHidden, ...rest } = config;
	return rest;
}
var ReplaySession = class ReplaySession {
	#cursor;
	#source;
	#writer;
	#checksums;
	#records;
	#deps;
	#info;
	/** Set for a live source: what appends and rewinds check and write into (issue #876). */
	#live;
	constructor(cursor, source, writer, checksums, records, info, deps, live) {
		this.#cursor = cursor;
		this.#source = source;
		this.#writer = writer;
		this.#checksums = checksums;
		this.#records = records;
		this.#info = info;
		this.#deps = deps;
		this.#live = live;
	}
	get info() {
		return this.#info;
	}
	/**
	* Rebuilds the game. Throws (a `SetupError`) only when its scenario can no longer be set up at all; a log whose
	* commands stop applying part way is opened up to there.
	*/
	static open(source, here, given) {
		const log = source.kind === "file" ? source.file : source.log;
		const deps = given ?? poolViewOfPacks(log.config.packs).deps;
		const writer = source.kind === "file" ? source.file.writer : source.kind === "live" ? source.log.playedOn ?? here : here;
		const finalChecksum = source.kind === "file" ? source.file.finalChecksum : void 0;
		const liveCheck = source.kind === "live" ? new LiveChecksumCheck() : null;
		if (source.kind === "live") liveCheck?.add(source.checksums);
		const check = source.kind === "file" ? new ChecksumCheck(source.file.checksums, finalChecksum === void 0 ? void 0 : {
			at: log.commands.length,
			checksum: finalChecksum
		}) : null;
		const written = source.kind !== "file" ? new ChecksumWriter() : null;
		const records = /* @__PURE__ */ new Map();
		let record = emptyRecord();
		let last = 0;
		const cursor = ReplayCursor.fromStoredGame(log.config, log.initialState, log.commands, deps, {
			lenient: true,
			observe: (_index, state, events) => {
				check?.observe(_index, state);
				liveCheck?.observe(_index, state);
				written?.observe(_index, state);
				record = recordEvents(record, events, state, deps);
				if (_index % 20 === 0) records.set(_index, record);
				last = _index;
			}
		});
		records.set(last, record);
		const info = {
			length: cursor.length,
			total: log.commands.length,
			moments: cursor.moments,
			divergedAt: check?.divergedAt ?? liveCheck?.divergedAt ?? null,
			failure: cursor.failure,
			otherBuild: writtenElsewhere(source.kind === "file" ? writer : source.log.playedOn ?? here, here),
			writer,
			config: log.config,
			createdAt: log.createdAt,
			outcome: log.outcome,
			round: log.round,
			adjusted: log.adjusted === true || log.commands.some((command) => command.type === "adjust")
		};
		const checksums = source.kind === "file" ? source.file.checksums : written?.values ?? [];
		const final = source.kind === "file" ? finalChecksum : written?.final;
		const tracking = liveCheck && written ? {
			check: liveCheck,
			written,
			record,
			commands: log.commands.slice(0, cursor.length),
			round: info.round
		} : null;
		const own = tracking ? {
			...log,
			commands: tracking.commands
		} : log;
		return new ReplaySession(cursor, own, writer, {
			regular: checksums,
			final
		}, records, info, deps, tracking);
	}
	/**
	* Live watching (issue #876): the host's next commands, with the checksums it took. Applied on the end state, folded
	* into the records and checked. Answers how many applied (fewer than given when one no longer applies here).
	*/
	liveAppend(commands, checksums) {
		const live = this.#requireLive();
		live.check.add(checksums);
		const total = this.#info.total + commands.length;
		const applied = this.#cursor.append(commands, (index, state, events) => {
			live.check.observe(index, state);
			live.written.observe(index, state);
			live.record = recordEvents(live.record, events, state, this.#deps);
			if ((index - 1) % 20 !== 0) this.#records.delete(index - 1);
			this.#records.set(index, live.record);
			live.round = state.round;
		});
		const taken = commands.slice(0, applied);
		live.commands.push(...taken);
		if (taken.some((command) => command.type === "adjust")) this.#info = {
			...this.#info,
			adjusted: true
		};
		this.#refresh(total);
		return applied;
	}
	/** The host cut its log to the first `to` commands (an Undo or Back out). */
	liveRewind(to, adjusted = false) {
		const live = this.#requireLive();
		const target = Math.max(0, Math.min(Math.floor(to), this.#cursor.length));
		this.#cursor.truncate(target);
		live.commands.length = target;
		live.check.truncateTo(target);
		for (const key of [...this.#records.keys()]) if (key > target) this.#records.delete(key);
		live.record = this.#recordAt(target);
		this.#records.set(target, live.record);
		const { state } = this.#cursor.at(target);
		live.written.truncateTo(target, state);
		live.round = state.round;
		this.#info = {
			...this.#info,
			outcome: null,
			...adjusted ? { adjusted: true } : {}
		};
		this.#refresh(target);
	}
	/** The game ended: from here the replay is an ordinary one. */
	liveEnd(outcome, adjusted = false) {
		this.#requireLive();
		this.#info = {
			...this.#info,
			outcome,
			...adjusted ? { adjusted: true } : {}
		};
	}
	#requireLive() {
		if (!this.#live) throw new Error("this replay is not a live game");
		return this.#live;
	}
	/** Rebuilds `info`'s moving parts after the log changed. `total`: commands the host has, which may exceed what applied. */
	#refresh(total) {
		const live = this.#live;
		this.#info = {
			...this.#info,
			length: this.#cursor.length,
			total: Math.max(total, this.#cursor.length),
			moments: this.#cursor.moments,
			divergedAt: live?.check.divergedAt ?? this.#info.divergedAt,
			failure: this.#cursor.failure,
			round: live?.round ?? this.#info.round
		};
	}
	/**
	* The table after `n` commands (clamped to `0..length`), as the board draws it: sealed, without the card pool.
	*
	* `played` is for stepping forward one command: the snapshot then carries that command's events and its villain-phase
	* states, so the board animates the step as it did in the game. Otherwise (a seek) it carries the whole history up to
	* there instead, which the board rebuilds its log from, and no events to animate.
	*/
	snapshotAt(n, played) {
		const position = this.#cursor.at(n);
		const index = position.commandIndex;
		const base = {
			version: index,
			state: stripSealedPool(sealForTable(position.state)),
			legal: null,
			record: this.#recordAt(index),
			config: this.info.config,
			saveError: null,
			gameId: null
		};
		if (played && index > 0) {
			const before = this.#cursor.at(index - 1).state;
			const command = this.#source.commands[index - 1];
			const result = command ? applyCommand(before, command, this.#deps, { recordStates: inVillainPhase }) : null;
			const states = result?.ok ? sealedEventStates(result.states ?? []) : [];
			return {
				...base,
				events: position.events,
				...states.length > 0 ? { states } : {}
			};
		}
		return {
			...base,
			events: [],
			history: this.#cursor.historyTo(index)
		};
	}
	/** The game's whole log as text (`view/log-export.ts`), as far as it replays here. */
	logText() {
		const { state } = this.#cursor.at(this.info.length);
		const config = this.info.config;
		const record = this.#recordAt(this.info.length);
		return logText({
			game: gameLabelOf(config, GAME_LABEL_NAMES),
			difficulty: difficultyLabelOf(config),
			result: state.outcome ? gameOverModel(state, record, config, this.#deps).headline : null,
			playedAt: this.info.createdAt,
			adjusted: this.info.adjusted
		}, fullLogLines(this.#cursor.historyTo(this.info.length), state, this.#deps));
	}
	/** The record after `n` commands: the nearest kept one at or before it, with the commands between folded on. */
	#recordAt(n) {
		const kept = this.#records.get(n);
		if (kept) return kept;
		const from = Math.floor(n / 20) * 20;
		let record = this.#records.get(from) ?? emptyRecord();
		for (let i = from + 1; i <= n; i++) record = recordEvents(record, this.#cursor.eventsOf(i - 1), this.#cursor.at(i).state, this.#deps);
		return record;
	}
	/** The number of records kept, for the tests: bounded by the game's length over `RECORD_EVERY`. */
	get keptRecords() {
		return this.#records.size;
	}
	/** The printed cards the game was rebuilt with: what the table re-attaches to every snapshot. */
	get cardPool() {
		return this.#cursor.at(0).state.cardPool;
	}
	/** The replay as a file: the one it was opened from, or a new one stamped by this build. */
	toFile(exportedAt) {
		const log = this.#source;
		const final = this.#live ? this.#live.written.final : this.#checksums.final;
		return {
			format: REPLAY_FORMAT,
			version: 1,
			exportedAt,
			writer: this.#writer,
			config: withoutDeckNames(withoutPacks(log.config)),
			...log.config.packs?.length ? { packs: log.config.packs.map(({ id, version }) => ({
				id,
				version
			})) } : {},
			createdAt: log.createdAt,
			outcome: this.info.outcome,
			round: this.info.round,
			...this.info.adjusted ? { adjusted: true } : {},
			initialState: log.initialState,
			commands: log.commands,
			checksums: this.#live ? this.#live.written.values : this.#checksums.regular,
			...final === void 0 ? {} : { finalChecksum: final }
		};
	}
};
// src/replay/replay-core.ts
var ReplayOpenError = class extends Error {
	code;
	constructor(code, message = code) {
		super(message);
		this.code = code;
	}
};
/** A save's writer stamp as a replay writer, when it has the versions (a save from before the stamp has none). */
function playedOnOf(stamp) {
	if (!stamp?.appVersion || !stamp.contentVersion) return {};
	return { playedOn: {
		appVersion: stamp.appVersion,
		contentVersion: stamp.contentVersion,
		...stamp.build ? { build: stamp.build } : {}
	} };
}
/**
* Whether a file's setup is one the game could have been started with: one to four seats, a custom deck of a deck's
* size, a heroic level the picker offers. A file is untrusted, and the engine runs some of these numbers as loop bounds.
*/
function plausibleSetup(file) {
	const { config } = file;
	const players = Array.isArray(config.players) ? config.players : [];
	const heroic = config.modes?.heroic;
	const genePool = config.genePoolThreatPerPlayer;
	return players.length >= 1 && players.length <= 4 && players.every((seat) => !("deck" in seat) || Array.isArray(seat.deck) && seat.deck.length <= 200) && (heroic === void 0 || Number.isInteger(heroic) && heroic >= 0 && heroic <= 10) && (genePool === void 0 || Number.isInteger(genePool) && genePool >= 0 && genePool <= 3) && Number.isInteger(config.seed) && file.commands.length <= 2e4;
}
/**
* A file's game as the viewer runs it. Nothing the file holds beyond its setup and commands is trusted: its starting
* state is set up afresh from the config (setup is deterministic, and the file's own first checksum says whether it
* matches), and its packs are the viewer's own installed copies, by id and version, never pack data from the file
* (a precon of a billion cards).
*/
function trustedFile(file, installed) {
	if (!plausibleSetup(file)) throw new ReplayOpenError("damaged");
	let config = withoutPacks(file.config);
	const refs = file.packs ?? [];
	if (refs.length > 0) {
		const packs = refs.map((ref) => installed.find((pack) => pack.id === ref.id && pack.version === ref.version));
		if (packs.some((pack) => pack === void 0)) throw new ReplayOpenError("missingPacks");
		config = {
			...config,
			packs
		};
	}
	let initialState;
	try {
		initialState = freshBaseline(config);
	} catch (cause) {
		throw new ReplayOpenError("setup", cause instanceof Error ? cause.message : String(cause));
	}
	return {
		...file,
		config,
		initialState
	};
}
var ReplayCore = class {
	#here;
	#storage;
	#now;
	#session = null;
	constructor(here, storage, now = Date.now) {
		this.#here = here;
		this.#storage = storage;
		this.#now = now;
	}
	async open(source) {
		if (source.kind !== "live") this.#session = null;
		const resolved = await this.#resolve(source);
		let session;
		try {
			session = ReplaySession.open(resolved, this.#here);
		} catch (cause) {
			throw new ReplayOpenError("setup", cause instanceof Error ? cause.message : String(cause));
		}
		this.#session = session;
		return {
			cardPool: session.cardPool,
			info: session.info
		};
	}
	/** Live watching (issue #876): the host's next commands. Answers the replay's new info. */
	liveAppend(commands, checksums) {
		const session = this.#require();
		if (session.info.total + commands.length > 2e4) throw new ReplayOpenError("damaged");
		session.liveAppend(commands, checksums);
		return session.info;
	}
	/** The host cut its log to the first `to` commands. */
	liveRewind(to, adjusted = false) {
		const session = this.#require();
		session.liveRewind(to, adjusted);
		return session.info;
	}
	/** The game ended. */
	liveEnd(outcome, adjusted = false) {
		const session = this.#require();
		session.liveEnd(outcome, adjusted);
		return session.info;
	}
	snapshot(n, played) {
		return this.#require().snapshotAt(n, played);
	}
	async exportFile() {
		const file = this.#require().toFile(this.#now());
		return {
			bytes: await encodeReplay(file),
			name: replayFileNameOf(file)
		};
	}
	/** The game's log as a text file, named like the replay. */
	exportLog() {
		const session = this.#require();
		const name = replayFileNameOf(session.toFile(this.#now())).replace(/\.mcreplay$/, "-log.txt");
		return {
			text: session.logText(),
			name
		};
	}
	async #resolve(source) {
		switch (source.kind) {
			case "log": return {
				kind: "log",
				log: source.log
			};
			case "file": {
				const parsed = await decodeReplay(source.bytes);
				if (!parsed.ok) throw new ReplayOpenError(parsed.error);
				return {
					kind: "file",
					file: trustedFile(parsed.file, source.packs ?? [])
				};
			}
			case "live": {
				const header = parseLiveHeader(source.header);
				if (!header) throw new ReplayOpenError("damaged");
				const file = trustedFile({
					format: REPLAY_FORMAT,
					version: 1,
					exportedAt: this.#now(),
					writer: header.writer,
					config: header.config,
					...header.packs ? { packs: header.packs } : {},
					createdAt: header.createdAt,
					outcome: source.outcome,
					round: 0,
					initialState: header.initialState,
					commands: source.commands,
					checksums: []
				}, source.packs ?? []);
				return {
					kind: "live",
					checksums: source.checksums,
					log: {
						config: header.config.roomHandsHidden === true ? {
							...file.config,
							roomHandsHidden: true
						} : file.config,
						initialState: file.initialState,
						commands: file.commands,
						createdAt: file.createdAt,
						outcome: source.outcome,
						round: 0,
						playedOn: header.writer,
						...header.adjusted === true ? { adjusted: true } : {}
					}
				};
			}
			case "stored": {
				const stored = this.#storage ? await this.#storage.load(source.gameId) : null;
				if (!stored) throw new ReplayOpenError("missing");
				const { meta } = stored;
				return {
					kind: "log",
					log: {
						config: meta.config,
						initialState: stored.initialState,
						commands: stored.commands,
						createdAt: meta.createdAt,
						outcome: meta.outcome,
						round: meta.round,
						...meta.adjusted ? { adjusted: true } : {},
						...playedOnOf(meta.lastPlayedOn)
					}
				};
			}
		}
	}
	#require() {
		if (!this.#session) throw new Error("no replay is open");
		return this.#session;
	}
};
// src/replay/replay-host.ts
/** The replay rebuilt on the calling thread: the tests' backend, over the same `ReplayCore` the worker runs. */
var LocalReplayBackend = class {
	#core;
	#watch;
	/** `watch`: what a live watch opens with, in tests (the worker's socket is not there). */
	constructor(core, watch = null) {
		this.#core = core;
		this.#watch = watch;
	}
	watch(roomId, syncUrl) {
		if (!this.#watch) return Promise.reject(/* @__PURE__ */ new Error("no live watch here"));
		return this.#watch(roomId, syncUrl);
	}
	open(source) {
		return this.#core.open(source);
	}
	async snapshot(n, played) {
		return this.#core.snapshot(n, played);
	}
	#liveListener = null;
	/** The tests' stand-in for the worker's socket: they hand the host the events a watch would have posted. */
	onLive(listener) {
		this.#liveListener = listener;
	}
	emitLive(event) {
		this.#liveListener?.(event);
	}
	exportFile() {
		return this.#core.exportFile();
	}
	async exportLog() {
		return this.#core.exportLog();
	}
	dispose() {}
};
/** How long the worker may take to rebuild a replay, and to answer anything after: far past a real game's needs. */
var OPEN_DEADLINE_MS = 6e4;
var STEP_DEADLINE_MS = 2e4;
/** The replay worker, started when the replay opens and terminated when it closes. */
var WorkerReplayBackend = class {
	#worker;
	#pending = /* @__PURE__ */ new Map();
	#nextId = 1;
	#liveListener = null;
	constructor(factory = () => new Worker(new URL(
		/* @vite-ignore */
		"/assets/replay.worker-wKwc7Bfe.js",
		"" + import.meta.url
	), {
		type: "module",
		name: "replay"
	})) {
		this.#worker = factory();
		this.#worker.addEventListener("message", (event) => {
			if (event.data.kind === "live") {
				this.#liveListener?.(event.data.event);
				return;
			}
			const pending = this.#pending.get(event.data.id);
			if (!pending) return;
			this.#pending.delete(event.data.id);
			const response = event.data;
			if (response.kind === "failed") pending.reject(response.code ? new ReplayOpenError(response.code, response.message) : new Error(response.message));
			else pending.resolve(response);
		});
		this.#worker.addEventListener("error", (event) => {
			const error = new Error(event.message || "the replay worker failed");
			for (const pending of this.#pending.values()) pending.reject(error);
			this.#pending.clear();
		});
	}
	async open(source) {
		const response = await this.#request({
			kind: "open",
			id: this.#nextId++,
			source
		});
		if (response.kind !== "opened") throw new Error(`unexpected reply ${response.kind}`);
		return {
			cardPool: response.cardPool,
			info: response.info
		};
	}
	async watch(roomId, syncUrl, packs, feed, link) {
		const device = currentRoomDevice();
		const response = await this.#request({
			kind: "watch",
			id: this.#nextId++,
			roomId,
			syncUrl,
			packs,
			...feed ? { feed } : {},
			...device ? { device } : {},
			...link?.name ? { name: link.name } : {},
			...link?.table ? { table: link.table } : {}
		}, feed ? [feed] : []);
		if (response.kind !== "opened") throw new Error(`unexpected reply ${response.kind}`);
		return {
			cardPool: response.cardPool,
			info: response.info
		};
	}
	onLive(listener) {
		this.#liveListener = listener;
	}
	async snapshot(n, played) {
		const response = await this.#request({
			kind: "snapshot",
			id: this.#nextId++,
			n,
			played
		});
		if (response.kind !== "snapshot") throw new Error(`unexpected reply ${response.kind}`);
		return response.snapshot;
	}
	async exportFile() {
		const response = await this.#request({
			kind: "export",
			id: this.#nextId++
		});
		if (response.kind !== "exported") throw new Error(`unexpected reply ${response.kind}`);
		return {
			bytes: response.bytes,
			name: response.name
		};
	}
	async exportLog() {
		const response = await this.#request({
			kind: "exportLog",
			id: this.#nextId++
		});
		if (response.kind !== "exportedLog") throw new Error(`unexpected reply ${response.kind}`);
		return {
			text: response.text,
			name: response.name
		};
	}
	dispose() {
		this.#worker.terminate();
		const error = /* @__PURE__ */ new Error("the replay closed");
		for (const pending of this.#pending.values()) pending.reject(error);
		this.#pending.clear();
	}
	#request(request, transfer = []) {
		return new Promise((resolve, reject) => {
			const deadline = setTimeout(() => {
				this.#worker.terminate();
				const error = new ReplayOpenError("damaged", "the replay took too long to rebuild");
				for (const pending of this.#pending.values()) pending.reject(error);
				this.#pending.clear();
			}, request.kind === "open" || request.kind === "watch" ? OPEN_DEADLINE_MS : STEP_DEADLINE_MS);
			this.#pending.set(request.id, {
				resolve: (response) => {
					clearTimeout(deadline);
					resolve(response);
				},
				reject: (error) => {
					clearTimeout(deadline);
					reject(error);
				}
			});
			this.#worker.postMessage(request, transfer);
		});
	}
};
var REFUSED = "a replay can only be watched";
var ReplayHost = class {
	#backend;
	#listeners = /* @__PURE__ */ new Set();
	#positionListeners = /* @__PURE__ */ new Set();
	#cardPool = null;
	#info = null;
	#position = 0;
	/** Every update this host publishes gets a newer version, whichever way the replay moved: the store drops older ones. */
	#published = 0;
	/** Moves asked for and not yet shown, in order. */
	#queue = [];
	/** Where the replay stands once every queued move has landed: what the next step or step back counts from. */
	#target = 0;
	#busy = null;
	#disposed = false;
	/** Set while a live game is followed (issue #876); null for an ordinary replay. */
	#live = null;
	#liveListeners = /* @__PURE__ */ new Set();
	/** The room being watched, and whether its game's end is a watched game to note (#909). */
	#watchedRoom = null;
	#countsAsWatched = false;
	#identity = null;
	#recordWatched;
	/** `recordWatched` is where a watched game's end is noted (the local watch history); the tests pass their own. */
	constructor(backend, recordWatched = recordWatchedGame) {
		this.#backend = backend;
		this.#recordWatched = recordWatched;
	}
	/** Follows a live game room (issue #876): the replay is the game so far, at its newest position, and keeps up. */
	async watch(roomId, syncUrl, packs, feed, own = false, identity, link) {
		this.#watchedRoom = roomId;
		this.#countsAsWatched = !own;
		this.#identity = identity ?? null;
		const watch = this.#backend.watch;
		if (!watch || !this.#backend.onLive) throw new ReplayOpenError("setup", "this backend cannot follow a live game");
		this.#live = INITIAL_LIVE_STATE;
		this.#backend.onLive((event) => this.#onLive(event));
		const { cardPool, info } = await watch.call(this.#backend, roomId, syncUrl, packs, feed, link);
		this.#cardPool = cardPool;
		this.#info = info;
		this.#position = info.length;
		this.#target = info.length;
		if (info.outcome) this.#live = {
			...this.#live,
			over: true
		};
		return info;
	}
	/** The live game's state, or null when this is an ordinary replay. */
	get live() {
		return this.#live;
	}
	/** Whether the viewer is at the newest position of a live game (a step back leaves it, `goLive` returns). */
	get following() {
		return this.#info !== null && isFollowing(this.#target, this.#info.length);
	}
	/** The transport's feed of the live game's state. Delivers the current state at once. */
	onLiveState(listener) {
		this.#liveListeners.add(listener);
		listener(this.#live);
		return () => this.#liveListeners.delete(listener);
	}
	/** Jumps to the newest position of a live game (the "Live" control), without animating the way there. */
	goLive() {
		return this.seek(this.#require().length);
	}
	#setLive(state) {
		this.#live = state;
		for (const listener of [...this.#liveListeners]) listener(state);
	}
	#onLive(event) {
		if (this.#disposed || !this.#live) return;
		if (event.type === "presence") {
			this.#setLive({
				...this.#live,
				hostConnected: event.hostConnected,
				watchers: event.watchers
			});
			return;
		}
		if (event.type === "closed") {
			this.#setLive({
				...this.#live,
				over: true,
				hostConnected: false
			});
			return;
		}
		if (event.type === "failed") {
			this.#setLive({
				...this.#live,
				over: true,
				failed: true,
				hostConnected: false
			});
			return;
		}
		const old = this.#info;
		if (!old) return;
		this.#info = event.info;
		const identity = this.#identity?.() ?? {
			tableId: null,
			gid: null
		};
		const tableId = identity.tableId ?? "main";
		if (event.change === "end" && this.#countsAsWatched && this.#watchedRoom !== null && !wasSeatedInGame(this.#watchedRoom, tableId, identity.gid) && event.info.outcome !== null && !event.info.adjusted && isFollowing(this.#target, old.length)) this.#recordWatched({
			roomId: this.#watchedRoom,
			tableId,
			gid: identity.gid,
			endedAt: Date.now(),
			outcome: event.info.outcome.result === "win" ? "win" : "loss"
		});
		const plan = followPlan({
			change: event.change,
			target: this.#target,
			oldLength: old.length,
			newLength: event.info.length,
			added: event.added
		});
		if (event.change === "end") this.#setLive({
			...this.#live,
			over: true
		});
		else if (event.change === "rewind") this.#setLive({
			...this.#live,
			over: false
		});
		else if (event.change === "reset") this.#setLive({
			...this.#live,
			over: event.info.outcome !== null
		});
		const info = event.info;
		for (const listener of [...this.#positionListeners]) listener({
			position: this.#position,
			info
		});
		if (plan.kind === "step") this.step().catch(() => void 0);
		else if (plan.kind === "seek") this.seek(plan.to).catch(() => void 0);
	}
	/** Rebuilds the replay. Rejects with a `ReplayOpenError` when it can't be watched at all. */
	async open(source) {
		const { cardPool, info } = await this.#backend.open(source);
		this.#cardPool = cardPool;
		this.#info = info;
		this.#position = 0;
		this.#target = 0;
		return info;
	}
	get info() {
		return this.#info;
	}
	get position() {
		return this.#position;
	}
	/** The transport bar's feed: every move of the replay. Delivers the current position at once when open. */
	onPosition(listener) {
		this.#positionListeners.add(listener);
		if (this.#info) listener({
			position: this.#position,
			info: this.#info
		});
		return () => this.#positionListeners.delete(listener);
	}
	/** Shows the table after `n` commands (clamped), without animating the way there. */
	seek(n) {
		const info = this.#require();
		this.#target = Math.max(0, Math.min(Math.round(n), info.length));
		const last = this.#queue[this.#queue.length - 1];
		if (last && !last.played) this.#queue[this.#queue.length - 1] = {
			n: this.#target,
			played: false
		};
		else this.#queue.push({
			n: this.#target,
			played: false
		});
		return this.#run();
	}
	/**
	* Plays the next command as it was played. False at the end, where nothing moves. Moves are queued in order and
	* counted from where the queued ones leave the replay, so two quick steps play two commands, each once.
	*/
	async step() {
		const info = this.#require();
		if (this.#target >= info.length) return false;
		this.#target += 1;
		this.#queue.push({
			n: this.#target,
			played: true
		});
		await this.#run();
		return true;
	}
	/** Goes back one command. False at the start. */
	async stepBack() {
		if (this.#target <= 0) return false;
		await this.seek(this.#target - 1);
		return true;
	}
	/** The replay as a file's bytes and name: the file it was opened from, or a new one for a game of this device's. */
	exportFile() {
		this.#require();
		return this.#backend.exportFile();
	}
	/** The game's whole log as a text file's contents and name. */
	exportLog() {
		this.#require();
		return this.#backend.exportLog();
	}
	/** Publishes the replay's opening position (the store's `resume` calls this; the id is not read). */
	async resume(_gameId) {
		this.#require();
		this.#target = this.#position;
		return this.#show(this.#position, false);
	}
	async start(_config) {
		throw new Error(REFUSED);
	}
	async dispatch(command) {
		return {
			ok: false,
			error: {
				code: "internal_error",
				message: REFUSED,
				command
			}
		};
	}
	async rewindTo(_commandCount) {
		throw new Error(REFUSED);
	}
	async legalActions(_playerId) {
		return { kind: "gameOver" };
	}
	async judgePayment(_playerId, _payment) {
		throw new Error(REFUSED);
	}
	subscribe(listener) {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	}
	async save() {
		throw new Error(REFUSED);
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
		this.#disposed = true;
		this.#liveListeners.clear();
		this.#listeners.clear();
		this.#positionListeners.clear();
		this.#backend.dispose();
	}
	/** Works through the queued moves in order; resolves once none is left. After `dispose` a failed fetch is dropped. */
	#run() {
		this.#busy ??= this.#drain();
		return this.#busy;
	}
	async #drain() {
		try {
			for (let next = this.#queue.shift(); next && !this.#disposed; next = this.#queue.shift()) await this.#show(next.n, next.played);
		} catch (cause) {
			this.#queue.length = 0;
			this.#target = this.#position;
			if (!this.#disposed) throw cause;
		} finally {
			this.#busy = null;
		}
	}
	async #show(n, played) {
		const snapshot = await this.#backend.snapshot(n, played);
		const update = this.#hydrate(snapshot);
		if (this.#disposed) return update;
		this.#position = snapshot.version;
		for (const listener of [...this.#listeners]) listener(update);
		const info = this.#require();
		for (const listener of [...this.#positionListeners]) listener({
			position: this.#position,
			info
		});
		return update;
	}
	#hydrate(snapshot) {
		const pool = this.#cardPool;
		if (!pool) throw new Error("the replay is not open");
		this.#published += 1;
		return {
			version: this.#published,
			state: {
				...snapshot.state,
				cardPool: pool
			},
			events: snapshot.events,
			legal: null,
			record: snapshot.record,
			saveError: null,
			config: snapshot.config,
			gameId: null,
			...snapshot.history ? { history: snapshot.history } : {},
			...snapshot.states ? { states: snapshot.states.map(({ at, state }) => ({
				at,
				state: {
					...state,
					cardPool: pool
				}
			})) } : {}
		};
	}
	#require() {
		if (!this.#info) throw new Error("the replay is not open");
		return this.#info;
	}
};
export { ReplayOpenError as a, newsParts as c, competitiveGameOverOf as d, parseLiveHeader as f, ReplayCore as i, rematchActionsOf as l, ReplayHost as n, ADJUSTED_LOG_LINE as o, WorkerReplayBackend as r, gameOverModel as s, LocalReplayBackend as t, rematchConfigOf as u };
