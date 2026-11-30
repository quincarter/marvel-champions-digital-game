import { h as lobbyUndoFor } from "./session-store-Br3D6ePJ.js";
import { t as aspectName } from "./aspect-stamp-CfxuPBrd.js";
import { i as localHeroName, n as deckNameIn } from "./deck-names-D_XtwO2N.js";
import { n as en } from "./es-BWBBODjg.js";
import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
// src/view/room-lobby-model.ts
/**
* What the lobby shows (issue #880, docs/live-game-rooms.md section 8), as plain data worked out from the room's
* `RoomState`. Nothing here decides a rule: whether a seat may be taken, or the game started, is the room's call; this
* only words what the room reports and turns the buttons off, with the reason, where the room would refuse anyway.
*/
/** A reason in the player's language. */
var reasonText = (reason) => typeof reason === "string" ? t(reason) : wordsText(reason);
var PROBLEM_KEYS = {
	"no-name": "room.problem.noName",
	"no-service": "room.problem.noService",
	unavailable: "room.problem.unavailable",
	"rate-limited": "room.problem.rateLimited",
	disabled: "room.problem.disabled",
	"not-found": "room.problem.notFound",
	full: "room.problem.full",
	gone: "room.problem.gone",
	replaced: "room.problem.replaced",
	"closed-ended": "room.problem.closedEnded",
	"closed-idle": "room.problem.closedIdle",
	"closed-disabled": "room.problem.closedDisabled",
	"closed-host": "room.problem.closedHost"
};
/** The one line about the connection, or null while it is up. */
function connectionWords(state) {
	if (state.connection === "connecting") return { key: "room.state.connecting" };
	if (state.connection === "reconnecting") return { key: "room.state.reconnecting" };
	if (state.connection === "ended") return { key: PROBLEM_KEYS[state.problem ?? "unavailable"] };
	return null;
}
/**
* The room was closed under the player (the host closed it, it sat idle, or rooms were switched off): the lobby sends
* them back to Play online with a notice saying so. A finished game ("closed-ended") is not one of these: its room
* closing is the normal end, and the lobby keeps its own "game is over" line and Back to the title button.
*/
var closedUnderPlayer = (problem) => problem === "closed-host" || problem === "closed-idle" || problem === "closed-disabled";
/** Words for a problem that kept a room from opening (the Play online screen's own line). */
var problemWords = (problem) => ({ key: PROBLEM_KEYS[problem] });
var REFUSAL_KEYS = {
	"build-mismatch": "room.refusal.buildMismatch",
	"multi-seat": "room.refusal.multiSeat",
	"seat-taken": "room.refusal.seatTaken",
	"rate-limited": "room.refusal.rateLimited",
	"name-required": "room.refusal.nameRequired",
	full: "room.refusal.full",
	"not-allowed": "room.refusal.notAllowed",
	"no-such-seat": "room.refusal.noSuchSeat",
	"no-such-participant": "room.refusal.noSuchParticipant",
	"bad-message": "room.refusal.generic",
	"too-large": "room.refusal.generic",
	"out-of-order": "room.refusal.generic",
	"not-away": "room.refusal.notAway",
	"not-seated": "room.refusal.notSeated",
	strict: "room.refusal.strict",
	"handover-off": "room.refusal.handoverOff",
	"other-table": "room.refusal.generic",
	"bad-table-host": "room.refusal.generic",
	"no-such-table": "room.refusal.generic",
	"team-size": "room.refusal.generic",
	"not-ready": "room.refusal.generic",
	"other-team": "room.refusal.generic",
	"lobby-changed": "room.startResult.lobbyChanged",
	"not-saved": "room.refusal.notSaved"
};
/** What to say about the room's last refusal, in plain language. */
function refusalWords(refusal, state) {
	if (!refusal) return null;
	const seat = refusal.seat ? state.seats.find((s) => s.id === refusal.seat) : void 0;
	if (refusal.reason === "not-allowed" && state.role === "host" && seat?.holder != null && seat.deck?.preset !== true && seat.deck) return { key: "room.deck.takeBackFirst" };
	if (refusal.reason === "build-mismatch") {
		if (state.role === "host") return { key: "room.refusal.buildMismatchHost" };
		const mine = state.buildGap ? myBuildReason(state) : "room.refusal.buildMismatch";
		return typeof mine === "string" ? { key: mine } : mine;
	}
	return {
		key: REFUSAL_KEYS[refusal.reason],
		params: { seat: seat ? seatNameOf(seat, state.seats.indexOf(seat)) : "" }
	};
}
/** A seat's name: the host's label when it set one, else "Seat 2" (the hero is the deck's, shown beside it). */
function seatNameOf(seat, index) {
	const label = seat.label.trim();
	if (label !== "") return label;
	const number = index >= 0 ? index + 1 : Number(seat.id.replace(/\D/g, "")) || 0;
	return t("room.seat.number", { n: number });
}
/** A device in words, never an icon alone: "Windows · desktop", "Android · phone". */
function deviceText(device) {
	if (!device) return null;
	return t("room.device", {
		platform: t(`room.device.${device.platform}`),
		form: t(`room.device.form.${device.form}`)
	});
}
function participantRows(state) {
	return state.participants.map((p) => {
		const role = p.role === "host" ? "host" : p.seats.length > 0 ? "player" : "watcher";
		return {
			id: p.id,
			device: deviceText(p.device),
			platform: p.device?.platform ?? null,
			name: p.name,
			me: p.me,
			role,
			roleKey: role === "host" ? "room.role.host" : role === "player" ? "room.role.player" : "room.role.watcher",
			seats: p.seats.map((id) => {
				const index = state.seats.findIndex((s) => s.id === id);
				const seat = state.seats[index];
				return seat ? seatNameOf(seat, index) : id;
			}),
			differentVersion: !p.buildMatches,
			buildBadge: p.buildGap === "rules" ? "room.differentBuild" : "room.differentVersion"
		};
	});
}
/** Mods the host allows that this device does not have installed at the same version. */
function missingMods(allowed, installed) {
	return allowed.filter((mod) => !installed.some((have) => have.id === mod.id && have.version === mod.version));
}
var PROBLEM_KEYS_BY_CODE = {
	"no-deck": "room.deckProblem.noDeck",
	illegal: "room.deckProblem.illegal",
	"unknown-card": "room.deckProblem.unknownCard",
	"mod-missing": "room.deckProblem.modMissing",
	"mod-version": "room.deckProblem.modVersion",
	"mod-not-allowed": "room.deckProblem.modNotAllowed"
};
/** Words for a refused deck: the code's title and the engine's sentence. */
var problemOf = (code, reason) => ({
	titleKey: PROBLEM_KEYS_BY_CODE[code],
	reason,
	code
});
/** Tells one version of a seat's deck from another, so a refusal about the old one stops showing. */
var deckKeyOf = (deck) => deck ? [
	deck.hero,
	deck.name,
	deck.cards,
	deck.aspects.join("+"),
	deck.mods.map((m) => m.id + m.version).join(",")
].join("|") : "";
function deckViewOf(deck) {
	if (!deck) return null;
	return {
		cardId: deck.hero,
		heroName: localHeroName(deck.hero, deck.heroName),
		aspects: deck.aspects.map((a) => aspectName(a)).join(" + "),
		name: deckNameIn(deck.name, deck.hero, deck.aspects),
		cards: deck.cards,
		preset: deck.preset === true,
		mods: deck.mods
	};
}
/** The words for my own build differing from the host's: who is behind, or that it is the same version on another build. */
function myBuildReason(state) {
	if (state.buildGap === "hostOlder") return "room.seat.hostOlder";
	if (state.buildGap === "rules") {
		const host = state.participants.find((p) => p.role === "host")?.device;
		const me = state.participants.find((p) => p.me)?.device;
		const pair = buildPairOf(host, me);
		const version = state.settings?.appVersion ?? "";
		if (pair === "appHost" && host) return {
			key: "room.seat.buildAppHost",
			params: {
				platform: platformName(host),
				version
			}
		};
		if (pair === "webHost" && me) return {
			key: "room.seat.buildWebHost",
			params: {
				platform: platformName(me),
				version
			}
		};
		return "room.seat.differentBuild";
	}
	if (state.buildGap === "other") return "room.seat.otherVersion";
	return "room.seat.differentVersion";
}
/**
* Which side of a same-version build gap runs the installed app and which the web version: "appHost" (the host is on the
* app, the guest on the web), "webHost" (the reverse), or null when either did not say or both are the same kind.
*/
function buildPairOf(host, guest) {
	if (!host || !guest || host.platform === "web" === (guest.platform === "web")) return null;
	return host.platform === "web" ? "webHost" : "appHost";
}
var platformName = (device) => t(`room.device.${device.platform}`);
/** The same for a guest's build, read by the host. */
function theirBuildReason(who, host) {
	if (who.buildGap === "hostOlder") return "room.seat.theirNewer";
	if (who.buildGap === "rules") {
		const pair = buildPairOf(host, who.device);
		if (pair === "appHost") return "room.seat.theirBuildWeb";
		if (pair === "webHost") return "room.seat.theirBuildApp";
		return "room.seat.theirBuild";
	}
	if (who.buildGap === "other") return "room.seat.theirOther";
	return "room.seat.theirVersion";
}
function deckButton(state, seat) {
	if (state.started) return null;
	const kind = seat.mine ? "choose" : state.role === "host" ? "preset" : null;
	if (!kind) return null;
	const labelKey = kind === "preset" ? "room.deck.set" : seat.deck ? "room.deck.change" : "room.deck.choose";
	let reason;
	if (state.connection !== "connected") reason = "room.seat.notConnected";
	else if (kind === "choose" && (!state.buildMatches || seat.mismatch)) reason = myBuildReason(state);
	else if (kind === "preset" && seat.holder !== null && seat.deck && seat.deck.preset !== true) reason = "room.deck.takeBackFirst";
	return {
		kind,
		labelKey,
		enabled: reason === void 0,
		...reason ? { reason } : {}
	};
}
function problemFor(seat, ctx) {
	if (seat.deckProblem) return problemOf(seat.deckProblem.code, seat.deckProblem.reason);
	const key = deckKeyOf(seat.deck);
	const refused = ctx.refused?.find((r) => r.seat === seat.id && r.deckKey === key);
	return refused ? problemOf(refused.code, refused.reason) : null;
}
function seatAction(state, seat, ctx) {
	const isHost = state.role === "host";
	if (seat.mine) return {
		kind: "leave",
		labelKey: "room.seat.leave",
		enabled: true
	};
	if (seat.requestedByMe) return {
		kind: "withdraw",
		labelKey: "room.seat.withdraw",
		enabled: true
	};
	if (seat.holder !== null) return isHost ? {
		kind: "remove",
		labelKey: "room.seat.takeBack",
		enabled: true,
		participant: seat.holder
	} : null;
	const asks = !isHost && (state.settings?.askToSit === true || state.started);
	const kind = asks ? "ask" : "take";
	const labelKey = asks ? "room.seat.ask" : "room.seat.take";
	const multi = state.settings?.multiSeat ?? false;
	let reason;
	if (state.connection !== "connected") reason = "room.seat.notConnected";
	else if (!state.buildMatches) reason = myBuildReason(state);
	else if (!multi && state.mySeats.length > 0) reason = "room.seat.oneEach";
	else if (state.settings && missingMods(state.settings.mods, ctx.installed).length > 0) reason = "room.seat.needsMods";
	return {
		kind,
		labelKey,
		enabled: reason === void 0,
		...reason ? { reason } : {}
	};
}
/** Who the host could give a seat to: connected people (not the host, who takes seats directly) on the host's build, with no seat yet unless several seats each are allowed. */
function assignCandidates(state) {
	const multi = state.settings?.multiSeat ?? false;
	return state.participants.filter((p) => p.role !== "host" && p.buildMatches && (multi || p.seats.length === 0)).map((p) => ({
		id: p.id,
		name: p.name
	}));
}
/** Hand-offs are on unless the lobby setting says otherwise (read loosely until the settings carry the field). */
var handoverAllowed = (state) => state.settings?.handover !== false;
/** The host's way to keep the game moving for an absent holder: Take over, then Give back once they return. */
function playAction(seat, started, handover) {
	if (!handover && !seat.takenOver) return null;
	if (seat.takenOver) return {
		kind: "giveBack",
		labelKey: "room.seat.giveBack",
		enabled: true
	};
	if (seat.holder === null && seat.player !== null && started) return {
		kind: "takeOver",
		labelKey: "room.seat.takeOver",
		enabled: true
	};
	if (seat.holder !== null && seat.away) return {
		kind: "takeOver",
		labelKey: "room.seat.takeOver",
		enabled: true
	};
	return null;
}
function seatRows(state, ctx) {
	const isHost = state.role === "host";
	const multi = state.settings?.multiSeat ?? false;
	return state.seats.map((seat, index) => ({
		id: seat.id,
		name: seatNameOf(seat, index),
		deck: deckViewOf(seat.deck),
		problem: problemFor(seat, ctx),
		missingMods: seat.mine && seat.deck ? missingMods(seat.deck.mods, ctx.installed) : [],
		deckButton: deckButton(state, seat),
		candidates: isHost && seat.holder === null && (handoverAllowed(state) || !state.started) ? assignCandidates(state) : [],
		holderName: seat.holder === null ? null : seat.holderName ?? seat.holder,
		holderConnected: seat.holderConnected,
		holderDevice: deviceText(state.participants.find((p) => p.id === seat.holder)?.device),
		mine: seat.mine,
		mismatch: seat.mismatch,
		requestedByMe: seat.requestedByMe,
		takenOver: seat.takenOver,
		play: isHost ? playAction(seat, state.started, handoverAllowed(state)) : null,
		requests: isHost ? seat.requests.map((request) => {
			const who = state.participants.find((p) => p.id === request.participant);
			let reason;
			if (!who) reason = "room.seat.requesterGone";
			else if (!who.buildMatches) reason = theirBuildReason(who, state.participants.find((p) => p.me)?.device);
			else if (seat.holder !== null) reason = "room.seat.alreadyHeld";
			else if (!multi && who.seats.length > 0) reason = "room.seat.theyHoldOne";
			return {
				participant: request.participant,
				name: request.name,
				approvable: reason === void 0,
				...reason ? { reason } : {}
			};
		}) : [],
		action: seatAction(state, seat, ctx)
	}));
}
/** Why Start is off, or null when the host may press it. */
function startBlock(state, ctx) {
	if (state.role !== "host") return { key: "room.start.hostOnly" };
	if (state.connection !== "connected") return { key: "room.start.notConnected" };
	if (state.started) return { key: "room.start.started" };
	if (!ctx.tableReady || state.seats.length === 0) return { key: "room.start.noTable" };
	const open = state.seats.filter((s) => s.holder === null).length;
	if (open > 0) return {
		key: "room.start.openSeats",
		params: { count: open }
	};
	const mismatched = state.seats.find((s) => s.mismatch);
	if (mismatched) {
		const holder = state.participants.find((p) => p.id === mismatched.holder);
		const pair = holder?.buildGap === "rules" ? buildPairOf(state.participants.find((p) => p.me)?.device, holder.device) : null;
		return {
			key: holder?.buildGap === "hostOlder" ? "room.start.holderNewer" : holder?.buildGap === "rules" ? pair === "appHost" ? "room.start.buildWeb" : pair === "webHost" ? "room.start.buildApp" : "room.start.differentBuild" : holder?.buildGap === "other" ? "room.start.otherVersion" : "room.start.versionMismatch",
			params: { name: mismatched.holderName ?? "" }
		};
	}
	const away = state.seats.find((s) => !s.holderConnected);
	if (away) return {
		key: "room.start.holderAway",
		params: { name: away.holderName ?? "" }
	};
	const allowed = state.settings?.mods ?? [];
	const outside = ctx.packsUsed.find((p) => !allowed.some((m) => m.id === p.id && m.version === p.version));
	if (outside) return {
		key: "room.start.modNotAllowed",
		params: { name: outside.id }
	};
	return null;
}
function startResultWords(result, state) {
	if (result.ok) return null;
	const nameOf = (id) => {
		const index = state.seats.findIndex((s) => s.id === id);
		const seat = state.seats[index];
		return seat ? seatNameOf(seat, index) : id;
	};
	switch (result.reason) {
		case "not-host": return {
			headline: { key: "room.start.hostOnly" },
			lines: []
		};
		case "no-seats": return {
			headline: { key: "room.start.noTable" },
			lines: []
		};
		case "no-answer": return {
			headline: { key: "room.startResult.noAnswer" },
			lines: []
		};
		case "lobby-changed": return {
			headline: { key: "room.startResult.lobbyChanged" },
			lines: []
		};
		case "check-failed": return {
			headline: { key: "room.startResult.checkFailed" },
			lines: []
		};
		case "unfilled": return {
			headline: {
				key: "room.startResult.unfilled",
				params: { seats: result.seats.map(nameOf).join(", ") }
			},
			lines: []
		};
		case "start-failed": return {
			headline: {
				key: "room.startResult.startFailed",
				params: { error: result.error }
			},
			lines: []
		};
		case "decks": return {
			headline: {
				key: "room.startResult.decks",
				params: { count: result.refused.length }
			},
			lines: result.refused.map((r) => ({
				seat: nameOf(r.seat),
				holder: state.seats.find((s) => s.id === r.seat)?.holderName ?? "",
				title: t(PROBLEM_KEYS_BY_CODE[r.code]),
				reason: r.reason
			}))
		};
	}
}
/** The whole answer as one block of text for the footer: the headline, then a line per refused seat. */
function startResultText(view) {
	const lines = view.lines.map((line) => t("room.startResult.seatLine", {
		seat: line.seat,
		who: line.holder === "" ? "" : ` (${line.holder})`,
		title: line.title,
		reason: line.reason
	}));
	return [wordsText(view.headline), ...lines].join("\n");
}
function tableRuleRows(settings) {
	return [{
		key: "sameNameHeroAllyConflict",
		titleKey: "room.rule.sameName.title",
		detailKey: "room.rule.sameName.detail",
		on: settings?.tableRules.sameNameHeroAllyConflict === true
	}];
}
function toggleTableRulePatch(settings, key) {
	const rules = { ...settings.tableRules };
	if (rules[key] === true) delete rules[key];
	else rules[key] = true;
	return { tableRules: rules };
}
/** The host's installed packs with whether the room allows each. */
function hostModRows(settings, installed) {
	return installed.map((pack) => ({
		id: pack.id,
		version: pack.version,
		name: pack.name,
		allowed: settings?.mods.some((m) => m.id === pack.id && m.version === pack.version) === true
	}));
}
function toggleModPatch(settings, pack) {
	const has = settings.mods.some((m) => m.id === pack.id && m.version === pack.version);
	const others = settings.mods.filter((m) => m.id !== pack.id);
	return { mods: has ? others : [...others, {
		id: pack.id,
		version: pack.version
	}] };
}
/** A guest's view of the allowed mods: each with whether this device has it at the room's version. */
function guestModRows(settings, installed) {
	return (settings?.mods ?? []).map((mod) => ({
		...mod,
		have: installed.some((p) => p.id === mod.id && p.version === mod.version)
	}));
}
var playModeKeys = {
	strict: {
		title: "room.mode.strict",
		detail: "room.mode.strictDetail"
	},
	host: {
		title: "room.mode.host",
		detail: "room.mode.hostDetail"
	}
};
var villainPacingKeys = {
	host: {
		title: "room.villain.host",
		detail: "room.villain.hostDetail"
	},
	each: {
		title: "room.villain.each",
		detail: "room.villain.eachDetail"
	}
};
var undoKeys = {
	off: {
		title: "room.undo.off",
		detail: "room.undo.offDetail"
	},
	host: {
		title: "room.undo.host",
		detail: "room.undo.hostDetail"
	},
	ask: {
		title: "room.undo.ask",
		detail: "room.undo.askDetail"
	},
	own: {
		title: "room.undo.own",
		detail: "room.undo.ownDetail"
	}
};
/**
* The Undo row's choices. Strict rules force Off, so only Off is offered (and nothing can be pressed); Host control
* offers all four. The host presses them, guests see only the selected one. Unknown settings read as the mode's default.
*/
function undoRows(settings) {
	const mode = settings?.playMode ?? "strict";
	const current = lobbyUndoFor(mode, settings?.undo);
	return (mode === "strict" ? ["off"] : [
		"off",
		"host",
		"ask",
		"own"
	]).map((value) => ({
		value,
		titleKey: undoKeys[value].title,
		detailKey: undoKeys[value].detail,
		selected: value === current
	}));
}
/** The note under the Cheats row, for everyone. */
var CHEATS_NOTE_KEY = "room.cheats.note";
/** The cheats setting as the lobby holds it (off when absent). */
var cheatsOn = (settings) => settings?.cheats === true;
/** Whether chat shows: the room's own setting (on until the lobby says otherwise). */
var chatOn = (state) => state.settings?.chat !== false;
/** The code as shown: `ABC 234`. */
var codeShown = (code) => code ? `${code.slice(0, 3)} ${code.slice(3)}` : "------";
/** `words` in the player's language. */
function wordsText(words) {
	const count = words.params?.count;
	if (typeof count === "number" && !(words.key in en)) return tPlural(words.key, count, words.params);
	return t(words.key, words.params);
}
export { tableRuleRows as C, villainPacingKeys as D, undoRows as E, wordsText as O, startResultWords as S, toggleTableRulePatch as T, refusalWords as _, closedUnderPlayer as a, startBlock as b, deckKeyOf as c, hostModRows as d, myBuildReason as f, reasonText as g, problemWords as h, cheatsOn as i, deviceText as l, playModeKeys as m, assignCandidates as n, codeShown as o, participantRows as p, chatOn as r, connectionWords as s, CHEATS_NOTE_KEY as t, guestModRows as u, seatNameOf as v, toggleModPatch as w, startResultText as x, seatRows as y };
