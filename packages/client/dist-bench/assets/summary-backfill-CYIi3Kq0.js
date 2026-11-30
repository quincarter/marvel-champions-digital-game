import { Ft as remainingHitPoints, Wn as keywordsOf, Z as getInstance, er as cardTypeOf, jt as printedHpNumeral, ot as isMinion, sr as controllerOf, tr as cardsInPlay, xt as maxHitPoints } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { a as isCompetitiveSave, o as isCurrentSchema, p as writtenByNewerApp } from "./game-storage-DtGzLCd2.js";
import { n as featsFold, r as boostsFold, t as togetherFold } from "./record-together-BEyVKPiQ.js";
// src/platform/build-channel.ts
/** This bundle's channel, or "" (a test run, a preview, a local or native build). */
function buildChannel() {
	return "";
}
// src/view/steam-update.ts
/**
* What the update panel (`scenes/steam-update.ts`) says, from the update's output: the Install for Steam script's, or
* the game's own updater's for an install from the release's installers (issue #843, `src-tauri/src/self_update.rs`).
* Both report by printing `MC_UPDATE <state> <version>` lines (scripts/<os>/install-for-steam.*,
* scripts/update/update-game.*), curl prints its progress, and `Error:` opens the line a failure ends on.
*/
/**
* Emitted on the game's event bus when the panel closes. The panel is loaded on first use (`scenes/scene-table.ts`), so a
* screen that opened it can't reach its scene to listen to its own shutdown; it listens for this instead.
*/
var STEAM_UPDATE_CLOSED = "steam-update-closed";
/** The Title footer and bug reports: how this install got here. */
var STEAM_SCRIPT_TAG = "Steam script";
/** Settings' Steam install row, read when drawn so a language switch shows at once. */
var steamInstallRowTitle = () => t("settings.steamInstall.title");
var steamInstallRowDetail = () => t("settings.steamInstall.detail");
var LOG_PATH = "~/.marvel-champions/update.log";
function askView(version) {
	return {
		phase: "ask",
		heading: "Update the game",
		body: `The Install for Steam script installed this game, so it can update it too. It downloads ${version === null ? "the latest version" : `version ${version}`}, then asks you to quit so it can replace the game. Your saves, Steam entry and play time stay as they are.`,
		percent: null
	};
}
function installerAskView(version, msi) {
	return {
		phase: "ask",
		heading: t("update.ask.heading"),
		body: t(msi ? "update.ask.bodyAdmin" : "update.ask.body", { version: version ?? "" }),
		percent: null
	};
}
/** The last thing the script said it had reached, with its version. */
function lastReport(log) {
	const last = [...log.matchAll(/^MC_UPDATE (\w+) (\S+)\s*$/gm)].at(-1);
	return last === void 0 ? null : {
		state: last[1],
		version: last[2]
	};
}
/** curl's progress bar rewrites one line ending in the percent so far. */
function lastPercent(log) {
	const last = [...log.matchAll(/(\d{1,3}(?:\.\d)?)%/g)].at(-1);
	return last === void 0 ? null : Math.min(100, Number(last[1]));
}
function failureOf(log) {
	const line = [...log.matchAll(/^Error: (.+?)\s*$/gm)].at(-1)?.[1];
	return line === void 0 ? "The script stopped before it finished." : `${line[0].toUpperCase()}${line.slice(1)}`;
}
/**
* Where the update stands. `started` is false until the shell has started it, so the log of an earlier run isn't taken
* for this one's (the shell starts a new log each time).
*/
function steamUpdateViewOf(status, started, version, mode = "steam") {
	if (mode === "add-steam") return addSteamViewOf(status, started);
	const installer = mode !== "steam";
	if (!started || status === null) return installer ? installerAskView(version, mode === "installer-admin") : askView(version);
	const report = lastReport(status.log);
	if (report?.state === "ready" && status.running) {
		if (installer) return {
			phase: "ready",
			heading: t("update.ready.heading"),
			body: t("update.ready.body", { version: report.version }),
			percent: null
		};
		return {
			phase: "ready",
			heading: "Ready to install",
			body: `Version ${report.version} is downloaded. Quit the game to install it, then give it a minute before you start the game again. You can keep playing: it installs whenever you quit.`,
			percent: null
		};
	}
	if (report?.state === "current") return {
		phase: "current",
		heading: "Up to date",
		body: `Version ${report.version} is the latest.`,
		percent: null
	};
	if (report?.state === "done") return {
		phase: "done",
		heading: "Updated",
		body: `Version ${report.version} is installed. Quit and start the game again to play it.`,
		percent: null
	};
	if (status.running && installer && version !== null) return {
		phase: "working",
		heading: t("update.working.heading", { version }),
		body: t("update.working.body"),
		percent: lastPercent(status.log)
	};
	if (status.running) return {
		phase: "working",
		heading: version === null ? "Updating" : `Downloading version ${version}`,
		body: "You can close this and keep playing while it downloads. Stay in the game until it's done.",
		percent: lastPercent(status.log)
	};
	return {
		phase: "failed",
		heading: "The update didn't finish",
		body: `${failureOf(status.log)} The game is unchanged. The script's output is in ${LOG_PATH}.`,
		percent: null
	};
}
/**
* The version a finished download is waiting to install, or null: the update is still running and its last report is
* `ready`. The Title's "The game has been updated" banner reads it, so it shows after the panel is closed too.
*/
function readyVersionOf(status) {
	if (status === null || !status.running) return null;
	const report = lastReport(status.log);
	return report?.state === "ready" ? report.version : null;
}
/**
* Whether the last update was downloaded and the game quit for it, but it didn't install: the updater started the old
* game again, ending its log with `MC_UPDATE failed <version>` (scripts/update/update-game.*). That report comes last,
* so it is in the end of the log the shell returns however much an installer printed before it. The Title's update
* banner says so on the next launch, since the game wasn't running to show the panel.
*/
function updateFailedAfterQuit(status) {
	if (status === null || status.running) return false;
	return lastReport(status.log)?.state === "failed";
}
/**
* Add to Steam (issue #844, `platform/steam-add.ts`): the Install for Steam script run on the game as it is. It ends
* with `MC_UPDATE added <version>` (scripts/<os>/install-for-steam.*).
*/
function addSteamViewOf(status, started) {
	if (!started || status === null) return {
		phase: "ask",
		heading: t("steamAdd.row.title"),
		body: t("steamAdd.ask.body"),
		percent: null
	};
	if (lastReport(status.log)?.state === "added") return {
		phase: "done",
		heading: t("steamAdd.done.heading"),
		body: t("steamAdd.done.body"),
		percent: null
	};
	if (status.running) return {
		phase: "working",
		heading: t("steamAdd.working.heading"),
		body: t("steamAdd.working.body"),
		percent: null
	};
	return {
		phase: "failed",
		heading: t("steamAdd.failed.heading"),
		body: t("steamAdd.failed.body", {
			reason: failureOf(status.log),
			log: LOG_PATH
		}),
		percent: null
	};
}
/** The shell's name for the job a panel `mode` runs (`steam_install.rs`'s `*_JOB`). */
function jobOf(mode) {
	if (mode === "steam") return "steam-update";
	if (mode === "add-steam") return "steam-add";
	return "self-update";
}
// src/view/app-version.ts
/**
* The Title footer's version stamp: which build of the client the player is actually running.
*
* A native app (Tauri desktop, Capacitor mobile) is built from a release tag, so it is exactly the release it's
* stamped with. A Netlify preview or a local web build runs whatever its branch holds, ahead of the release PR that
* names it, so there the release version alone would under-state it: the build's commit rides along as semver build
* metadata, `v0.7.0+a1b2c3d` being "0.7.0, plus whatever landed up to a1b2c3d".
*
* The two web channels CI deploys (`buildChannel()`, CONTRIBUTING.md "Deploy channels") say it their own way: the live
* site is built from the release tag, so it is exactly that release (`v1.0.0`); the beta site is main as it stands, and
* carries its commit as a pre-release (`v1.0.0-abc1234`), which is also the version it gives rooms (`roomAppVersion`),
* so a beta player and a release player are told they run different versions rather than different builds of one.
*/
function appVersionText(version, platform, commit, language = "en", steamScript = false, channel = buildChannel()) {
	const release = platform !== "web" || channel === "release" || commit === "" ? `v${version}` : channel === "beta" ? `v${channelVersionOf(version, channel, commit)}` : `v${version}+${commit}`;
	const built = language === "en" ? release : `${release} · ${language.toUpperCase()}`;
	return steamScript ? `${built} · ${STEAM_SCRIPT_TAG}` : built;
}
/** The short commit this bundle was built from, or "" (a test run, or a build with no git to ask). */
function buildCommit() {
	return "8b9b35d";
}
/**
* The version a build is on, as rooms compare it: `<release>-<commit>` on the beta site (main runs ahead of the
* release it still names), else the release itself. Saves and packs keep using the plain release (`CLIENT_VERSION`),
* so a beta build reads the same saves and installs the same packs as the release it grew from.
*/
function channelVersionOf(version, channel, commit) {
	return channel === "beta" && commit !== "" ? `${version}-${commit}` : version;
}
/** `RoomBuild.appVersion` for this bundle (`channelVersionOf`). */
var roomAppVersion = (version) => channelVersionOf(version, buildChannel(), buildCommit());
/** The Title footer's stamp before the version: "Beta" on the beta site, nothing elsewhere. */
var channelBadgeOf = (channel = buildChannel()) => channel === "beta" ? t("title.betaBadge") : null;
/** The rules fingerprint of this bundle (engine, cards, content source), or "" (a test run): `RoomBuild.rules`. */
function rulesFingerprint() {
	return "dcc7441888c9864d";
}
/** The banner's close button: a focus stop and a button id, not a link (it hides the banner for that release). */
var UPDATE_DISMISS_ID = "update-dismiss";
/** The "restart to apply" banner's button (issue #843): quits so the downloaded update installs. */
var UPDATE_RESTART_ID = "update-restart";
/**
* What the update banner offers (`platform/update-check.ts`): the changelog and this install's own installer. When
* the installer isn't known, one button to the release page, which has both. An install the Install for Steam script
* can update gets that instead of a download (`scenes/steam-update.ts`).
*/
function updateActions(update, steamScript = false, selfUpdate = false) {
	if (selfUpdate && !steamScript && update.downloadUrl !== null) return [{
		id: "update-notes",
		label: t("title.updateNotes"),
		url: update.notesUrl
	}, {
		id: "update-install",
		label: t("title.updateInstall"),
		url: null
	}];
	if (steamScript) return [{
		id: "update-notes",
		label: t("title.updateNotes"),
		url: update.notesUrl
	}, {
		id: "update-steam",
		label: t("title.updateInstall"),
		url: null
	}];
	if (update.downloadUrl === null) return [{
		id: "update-notes",
		label: t("title.viewRelease"),
		url: update.notesUrl
	}];
	return [{
		id: "update-notes",
		label: t("title.updateNotes"),
		url: update.notesUrl
	}, {
		id: "update-download",
		label: t("title.updateDownload"),
		url: update.downloadUrl
	}];
}
// src/engine/summary-end-state.ts
/**
* What the final state says about a finished game (#909, `docs/multiplayer-achievements-plan.md` package A4): how the
* heroes stood at the end (full health, over printed hit points, supports in play), what was left in play, and in
* which phase the game was won. Read once in `summarizeGame`, from the engine's final state and the game record;
* kept as `GameSummary.endState`.
*
* Every number is the engine's own reading (`maxHitPoints`, `printedHpNumeral`, `keywordsOf`, `cardsInPlay`,
* `isMinion`, `cardTypeOf`, `controllerOf`, `podOf`), never re-derived here. Plain data, so it stores and
* structured-clones as is. Pure: no storage, no Phaser.
*/
/** A stand-in for another group's card is not this table's card (`CardInstance.remoteOf`). */
var isLocal = (state, id) => !state.instances[id]?.remoteOf;
/**
* Whether a support holds every counter its Uses keywords placed as it entered play, by counter type: `count` plus
* `countPerPlayer` per player (RRG 1.8 "Per Player Icon", p. 32). The engine's own per player reading for a card
* (`perPlayerCountAt`) is not exported; a player card counts the players who started the game, which is what it reads
* for every player card (no printed player support has a per player Uses today).
*/
function usesOf(state, id, deps) {
	const placed = {};
	let any = false;
	for (const keyword of keywordsOf(state, id, deps)) {
		if (keyword.name !== "uses") continue;
		any = true;
		placed[keyword.counterType] = (placed[keyword.counterType] ?? 0) + keyword.count + (keyword.countPerPlayer ?? 0) * state.startingPlayerCount;
	}
	return any ? placed : null;
}
function seatOf(state, playerId, identityCardId, deps) {
	let usesSupports = 0;
	let fullUsesSupports = 0;
	for (const id of cardsInPlay(state)) {
		if (!isLocal(state, id) || cardTypeOf(state, id) !== "support" || controllerOf(state, id) !== playerId) continue;
		const uses = usesOf(state, id, deps);
		if (!uses) continue;
		usesSupports++;
		const counters = state.instances[id].counters;
		if (Object.entries(uses).every(([type, amount]) => (counters[type] ?? 0) >= amount)) fullUsesSupports++;
	}
	return {
		playerId,
		identityCardId,
		usesSupports,
		fullUsesSupports
	};
}
/** The end-state facts of a finished game (`state.outcome` set). */
function endStateOf(state, record, deps) {
	const won = state.outcome?.result === "win";
	const inPlay = cardsInPlay(state).filter((id) => isLocal(state, id));
	const shared = state.pod?.shared ?? null;
	return {
		winners: won ? state.players.filter((player) => !player.eliminated).map((player) => {
			const id = player.identity.instanceId;
			return {
				playerId: player.playerId,
				identityCardId: player.identity.cardId,
				hitPoints: remainingHitPoints(state, id, deps) ?? null,
				maxHitPoints: maxHitPoints(state, id, deps) ?? null,
				printedHitPoints: printedHpNumeral(state, id)
			};
		}) : [],
		seats: state.players.map((player) => seatOf(state, player.playerId, player.identity.cardId, deps)),
		minionsInPlayAtEnd: inPlay.filter((id) => isMinion(state, id)).length,
		sideSchemesInPlayAtEnd: inPlay.filter((id) => cardTypeOf(state, id) === "side_scheme").length,
		victoryDisplayCount: state.victoryDisplay.length,
		endPhase: record.lastPhase ?? (record.turn ? "player" : "villain"),
		groupId: shared && state.pod ? state.pod.groupId : null,
		lokiDefeatedByGroup: shared?.defeatedByGroup ?? null
	};
}
/** The competitive part of a summary, or undefined for a cooperative game. */
function competitiveSummaryOf(state) {
	const outcome = state.outcome;
	if (outcome?.result !== "teams") return void 0;
	const teamOfPlayer = (playerId) => outcome.teams.find((team) => (state.teams ?? []).some((stored) => stored.teamId === team.teamId && stored.playerIds.includes(playerId)));
	return {
		reason: outcome.reason,
		decision: outcome.decision,
		teams: outcome.teams.map((team) => ({
			teamId: team.teamId,
			side: team.side,
			result: team.result,
			conditions: team.conditions,
			playerIds: state.teams?.find((stored) => stored.teamId === team.teamId)?.playerIds ?? []
		})),
		seats: state.players.map((player) => teamOfPlayer(player.playerId)?.result ?? "tie"),
		...outcome.tieBreak ? { tieBreak: {
			applied: outcome.tieBreak.applied,
			decidedBy: outcome.tieBreak.decidedBy ?? null
		} } : {},
		...outcome.concededBy ? { concededBy: outcome.concededBy } : {}
	};
}
/** The four aspects and 'Pool, as a deck's aspect cards name them (`Aspect`); basic and hero cards are neither. */
var DECK_ASPECTS = /* @__PURE__ */ new Set([
	"aggression",
	"justice",
	"leadership",
	"protection",
	"pool"
]);
var DECK_TYPES = /* @__PURE__ */ new Set([
	"ally",
	"event",
	"support",
	"upgrade",
	"resource",
	"player_side_scheme"
]);
/**
* The cards a seat could play (its deck at the start, `SeatRecord.deck`, else every instance it owns of a player deck
* card type), and the aspects among every card it brought.
*/
function deckOf(state, playerId, atStart) {
	const deck = /* @__PURE__ */ new Set();
	const aspects = /* @__PURE__ */ new Set();
	for (const instance of Object.values(state.instances)) {
		if (instance.ownerId !== playerId) continue;
		const card = state.cardPool[instance.cardId];
		if (!card || !DECK_TYPES.has(card.type)) continue;
		deck.add(instance.cardId);
		if ("aspect" in card && DECK_ASPECTS.has(card.aspect)) aspects.add(card.aspect);
	}
	return {
		deck: atStart ? [...atStart] : [...deck].sort(),
		aspects: [...aspects].sort()
	};
}
/** The deck a seat was set up with, from the game's config (a precon's id, or a saved deck's id and name). */
function deckRefOf(player) {
	if (!player) return {};
	if ("starterDeckId" in player) return { starterDeckId: player.starterDeckId };
	return {
		...player.deckId ? { deckId: player.deckId } : {},
		...player.deckName ? { deckName: player.deckName } : {}
	};
}
function seatSummariesOf(state, record, players) {
	return state.players.map((player, index) => {
		const seat = record.seats.find((s) => s.playerId === player.playerId);
		return {
			identityCardId: player.identity.cardId,
			...deckOf(state, player.playerId, seat?.deck),
			plays: seat?.plays ?? {},
			entered: seat?.entered ?? {},
			activations: seat?.activations ?? {},
			damage: seat?.damage ?? 0,
			thwart: seat?.thwart ?? 0,
			defeated: (seat?.defeatedInRound ?? null) !== null,
			...seat?.satOut ? { satOut: true } : {},
			drawn: seat?.drawn ?? 0,
			resources: seat?.resources ?? {
				physical: 0,
				mental: 0,
				energy: 0,
				wild: 0
			},
			paidWith: seat?.paidWith ?? {},
			discardedToPay: seat?.discardedToPay ?? 0,
			bestTurn: seat?.bestTurn ?? {
				damage: 0,
				thwart: 0
			},
			allyDamage: seat?.allyDamage ?? {},
			allyBlocks: seat?.allyBlocks ?? {},
			allyDiedBlocking: seat?.allyDiedBlocking ?? {},
			drawnCards: seat?.drawnCards ?? {},
			...deckRefOf(players?.[index])
		};
	});
}
/** Every villain the game built, by name: each one's stages count once. */
function villainsOf(state) {
	const names = /* @__PURE__ */ new Set();
	for (const instance of Object.values(state.instances)) {
		const card = state.cardPool[instance.cardId];
		if (card?.type === "villain") names.add(card.name);
	}
	return [...names];
}
var lossReasonOf = (outcome) => {
	if (outcome.result === "win") return null;
	if (outcome.result === "conceded") return "conceded";
	if (outcome.result === "teams") return "competitive";
	if (outcome.result !== "loss") return "other";
	if (outcome.reason === "mainSchemeCompleted") return "schemeCompleted";
	if (outcome.reason === "allPlayersDefeated") return "playersDefeated";
	return "other";
};
function defeatCauseOf(record) {
	const hit = record.lastEliminated?.hit;
	if (hit?.attack && hit.role === "villain") return "villainAttack";
	if (hit?.attack && hit.role === "minion") return "minionAttack";
	return hit?.hurt ? "encounterCard" : "other";
}
function finalBlowIdentityOf(state, record) {
	const source = record.lastVillainDamage?.sourceInstanceId ?? null;
	if (!source) return null;
	const playerId = controllerOf(state, source) ?? getInstance(state, source)?.ownerId ?? null;
	const player = state.players.find((p) => p.playerId === playerId);
	return player ? player.identity.cardId : null;
}
function finalBlowCardOf(state, record) {
	const blow = record.lastVillainDamage;
	if (blow?.sourceCardId) return blow.sourceCardId;
	const source = blow?.sourceInstanceId ?? null;
	return source ? getInstance(state, source)?.cardId ?? null : null;
}
/** The summary of a finished game, or null while the game is still being played. */
function summarizeGame(state, record, deps, players) {
	const outcome = state.outcome;
	if (!outcome) return null;
	const won = outcome.result === "win";
	const competitive = competitiveSummaryOf(state);
	const lossReason = lossReasonOf(outcome);
	const wiped = lossReason === "playersDefeated";
	return {
		lossReason,
		defeatedBy: wiped ? defeatCauseOf(record) : null,
		defeatedByCardId: wiped ? record.lastEliminated?.hit?.sourceCardId ?? null : null,
		heroesDefeated: record.seats.filter((seat) => seat.defeatedInRound !== null).length,
		winners: won ? state.players.filter((player) => !player.eliminated).map((player) => ({
			identityCardId: player.identity.cardId,
			hitPoints: remainingHitPoints(state, player.identity.instanceId, deps) ?? null,
			inHeroForm: player.identity.form === "hero"
		})) : [],
		alliesPlayed: record.seats.reduce((sum, seat) => sum + (seat.alliesPlayed ?? 0), 0),
		finalBlowBy: won ? finalBlowIdentityOf(state, record) : null,
		teamUpsPlayed: record.seats.reduce((sum, seat) => sum + (seat.teamUpsPlayed ?? 0), 0),
		seats: seatSummariesOf(state, record, players),
		villains: villainsOf(state),
		sideSchemes: {
			seen: record.sideSchemesSeen ?? {},
			defeated: record.sideSchemesDefeated ?? {}
		},
		version: 7,
		encounterRevealed: record.encounterRevealed ?? {},
		hurtBy: record.hurtBy ?? {},
		finalBlowCardId: won ? finalBlowCardOf(state, record) : null,
		...competitive ? { competitive } : {},
		together: togetherFold.finish(record.together ?? togetherFold.init()),
		feats: featsFold.finish(record.feats ?? featsFold.init()),
		boosts: boostsFold.finish(record.boosts ?? boostsFold.init()),
		endState: endStateOf(state, record, deps)
	};
}
// src/engine/summary-backfill.ts
/** Whether a saved game needs its card numbers filled in. */
function needsBackfill(meta, writer) {
	if (!(meta.status === "won" || meta.status === "lost" || meta.status === "tie" && isCompetitiveSave(meta))) return false;
	if (meta.guided) return false;
	if (meta.summary?.seats !== void 0 && (meta.summary.version ?? 1) >= 7) return false;
	return isCurrentSchema(meta) && !writtenByNewerApp(meta, writer.appVersion);
}
/** Why a replay is not this game's story: it must end the way the save says, in the same round, for the same reason. */
function sameEnding(meta, state, summary) {
	if (state.outcome?.result === "teams") {
		if (meta.outcome && meta.outcome.result !== "teams") return false;
	} else if (state.outcome?.result === "win" !== (meta.status === "won")) return false;
	if (state.round !== meta.round) return false;
	if (meta.outcome && state.outcome?.reason !== meta.outcome.reason) return false;
	return meta.summary ? summary.lossReason === meta.summary.lossReason : true;
}
/**
* What versions 3 and 4 recount (`SUMMARY_VERSION`): a hand card's resources priced as the engine priced them (3), and
* the cards spent from hand by every payment, prompted and effect-driven ones too (4). A live summary of version 2 or 3
* takes these from a version 4 replay; every other version 2 number stays live, since an achievement may have read it.
*/
var RECOUNTED = [];
var RECOUNTED_SEAT_FIELDS = [
	"resources",
	"paidWith",
	"discardedToPay"
];
/** The first version whose counts of `RECOUNTED_SEAT_FIELDS` stand. */
var RECOUNTED_SINCE = 4;
var withoutFields = (value, fields) => Object.fromEntries(Object.entries(value).filter(([key]) => !fields.includes(key)));
/** The fields that hold a value: a key stored as undefined (IndexedDB keeps those) is a missing field, not a value. */
var definedFieldsOf = (value) => Object.fromEntries(Object.entries(value).filter(([, field]) => field !== void 0));
/**
* The summary to write: the one the game recorded live, with the fields it lacks taken from the replay (the villains,
* the side schemes, everything a later summary version added), so nothing an achievement already read changes. Each
* seat is merged the same way: the replay's seat, with the live seat's numbers over it. A version 2 or 3 summary also takes
* the replay's count of what a later version recounts (`RECOUNTED_SEAT_FIELDS`). A save with no summary at all takes
* the replay's whole.
*/
function filledSummary(given, replayed) {
	if (!given) return replayed;
	const live = (given.version ?? 1) >= 2 && (given.version ?? 1) < RECOUNTED_SINCE && (replayed.version ?? 1) >= RECOUNTED_SINCE ? {
		...withoutFields(given, RECOUNTED),
		...given.seats ? { seats: given.seats.map((seat) => withoutFields(seat, RECOUNTED_SEAT_FIELDS)) } : {}
	} : given;
	const seats = replayed.seats ? replayed.seats.map((seat, index) => {
		const liveSeat = live.seats?.[index];
		return liveSeat && liveSeat.identityCardId === seat.identityCardId ? {
			...seat,
			...definedFieldsOf(liveSeat)
		} : seat;
	}) : live.seats;
	const kept = definedFieldsOf(live);
	return {
		...replayed,
		...kept,
		...seats ? { seats } : {},
		...replayed.version !== void 0 ? { version: replayed.version } : {}
	};
}
/**
* Fills in every finished game that needs it; returns how many were written. `pause` yields between games (the
* worker's other requests run in it); `replay` is the session core's own replay, so the summary is folded exactly as
* a live game's is.
*/
async function backfillSummaries(storage, writer, replay, pause = () => new Promise((resolve) => setTimeout(resolve, 0)), ids) {
	const saves = ids ? [] : await storage.list();
	const targets = ids ?? saves.map((meta) => meta.id);
	let written = 0;
	for (const id of targets) {
		await pause();
		const stored = await storage.load(id);
		const meta = stored?.meta;
		if (!stored || !meta || !needsBackfill(meta, writer)) continue;
		if (stored.commands.length !== meta.commandCount) continue;
		let result;
		try {
			result = await replay(stored);
		} catch {
			result = null;
		}
		if (!result || !sameEnding(meta, result.state, result.summary)) continue;
		if (await storage.setSummary(meta.id, filledSummary(meta.summary, result.summary), meta.updatedAt + 1, meta.updatedAt)) written++;
	}
	return written;
}
export { steamUpdateViewOf as _, UPDATE_RESTART_ID as a, channelBadgeOf as c, updateActions as d, STEAM_UPDATE_CLOSED as f, steamInstallRowTitle as g, steamInstallRowDetail as h, UPDATE_DISMISS_ID as i, roomAppVersion as l, readyVersionOf as m, needsBackfill as n, appVersionText as o, jobOf as p, summarizeGame as r, buildCommit as s, backfillSummaries as t, rulesFingerprint as u, updateFailedAfterQuit as v, buildChannel as y };
