import { C as playableStarterDeckSetup, s as cardsOfComposedSets, w as isNotReadyCard } from "./src-DScCXzM6.js";
import { A as packsOwningContent, C as poolViewOfPacks, M as seatsWithPackDecks, V as scenarioWithPacks, c as POOL_STARTER_DECKS, l as POOL_VERSION, u as buildScenario } from "./pool-H7vPnMc2.js";
import { Rc as cardId } from "./src-CjKF1qqL.js";
import { U as cardOf, V as activeVillain, Zt as villainStageOf, c as podOutboundOf, di as sessionApply, fi as startSession, oc as groupId, r as createGame, s as inboundCommand, si as applyCommand, ti as legalActions } from "./setup-DwgtlrGq.js";
import { a as isCompetitiveSave, c as isLessonSave, l as isNewerSchema, m as writtenByOtherBuild, o as isCurrentSchema, p as writtenByNewerApp } from "./game-storage-DtGzLCd2.js";
import { s as civilWarCompetitive } from "./deadly-contraptions-D6uU7icy.js";
import "./src-Bd5ah3Vu.js";
import { n as sealForTable } from "./hidden-reverse-OYP4jsIK.js";
import { m as packPictureCodes, o as artFor } from "./art-source-BkYxbMUr.js";
import { c as playerName, t as cardName } from "./names-Bs13_Idf.js";
import { n as seatResultOf, r as seatResultOfState } from "./team-outcome-ZLUncJd6.js";
import { n as recordEvents, r as actingPlayer, t as emptyRecord } from "./game-record-Ct8Uw8l3.js";
import { t as judgePayment } from "./payment-verdict-B20P-zRR.js";
import "./version-CV8y2rRT.js";
import { r as summarizeGame, s as buildCommit, t as backfillSummaries } from "./summary-backfill-CYIi3Kq0.js";
import { t as isRoomGuestSave } from "./room-play-DUOxtgzl.js";
// src/engine/not-ready-seats.ts
/**
* The new-game backstop for not-ready packs (`NOT_READY_PACK_CODES`): which seat, if any, is led by a hero from one.
* A seat names its hero by `identityCardId` or by a `starterDeckId`; a pack's own deck is resolved through the config's
* packs (`seatsWithPackDecks`), then by `identityOfDeck`, which must resolve every precon the scenario builder can seat
* (the playable starter decks, not-ready packs' included). An id nothing knows is left for `createGame`'s own error.
*/
function notReadySeatIdentity(players, packs, identityOfDeck, cardsById, baseDeckIds) {
	const seats = packs.length > 0 ? seatsWithPackDecks(players, packs, baseDeckIds) : players;
	for (const seat of seats) {
		const identityId = "identityCardId" in seat && seat.identityCardId ? seat.identityCardId : "starterDeckId" in seat ? identityOfDeck(seat.starterDeckId) : void 0;
		const identity = identityId ? cardsById.get(identityId) : void 0;
		if (identity && isNotReadyCard(identity)) return identity;
	}
	return null;
}
// src/engine/previous-game-facts.ts
/** The profile's last finished game as a win or a loss, or null when it has none. */
function lastFinishedResult(saves) {
	let latest = null;
	for (const meta of saves) {
		if (meta.status !== "won" && meta.status !== "lost") continue;
		if (isLessonSave(meta) || isCompetitiveSave(meta)) continue;
		if (!latest || meta.updatedAt > latest.updatedAt) latest = meta;
	}
	return latest ? latest.status : null;
}
/** One entry per seat for the engine's `PlayerSetup.outsideFacts`, or null when the history says nothing. */
function previousGameFacts(saves, seats) {
	const result = lastFinishedResult(saves);
	if (result === null) return null;
	return Array.from({ length: seats }, () => ({ wonPreviousGame: result === "won" }));
}
// src/view/difficulty-label.ts
/** "Standard", "Expert", "Extreme", "Heroic 2", "Expert Heroic 2", "Expert Skirmish": the modes the game was set up with. */
function difficultyLabelOf(config) {
	if (!config) return null;
	const base = config.modes?.expert || config.difficulty === "expert" ? "Expert" : config.difficulty === "extreme" ? "Extreme" : "Standard";
	const heroic = config.modes?.heroic ?? 0;
	const added = [...heroic > 0 ? [`Heroic ${heroic}`] : [], ...config.modes?.skirmish ? ["Skirmish"] : []];
	return added.length === 0 ? base : [...base === "Standard" ? [] : [base], ...added].join(" ");
}
// src/view/discord-presence-game.ts
/**
* The game half of the Discord snapshot (`view/discord-presence.ts`): what the table says about itself, read from the
* engine's own state with the same helpers the board and Game over use, never recomputed here. It runs in the engine
* worker (`engine/engine.worker.ts`): nothing here may touch Phaser or the DOM, nor the campaign story text.
*/
/** A `blob:` URL (a pack picture, were the resolver ever set here) means nothing outside this app: drop it. */
var publicOnly = (url) => url && !url.startsWith("blob:") ? url : null;
var ROMAN = [
	"I",
	"II",
	"III",
	"IV",
	"V"
];
/**
* The picture face of the active villain and of a seated hero's identity: the two public cards presence shows. A
* narrow twin of `board-model`'s `faceOf` for those cases (the villain's side and stage, the identity's form and
* `heroFormIndex`), kept here so the engine worker does not pull in the whole board model.
*/
function villainFaceOf(state) {
	const villain = activeVillain(state);
	const card = cardOf(state, villain.instanceId);
	const sideIndex = card?.type === "villain" ? card.sides.findIndex((side) => side.side === villain.side) : 0;
	return {
		kind: "villainStage",
		sideIndex: Math.max(0, sideIndex),
		stageIndex: villain.stageIndex
	};
}
function identityFaceOf(state, identityId) {
	const seat = state.players.find((player) => player.identity.instanceId === identityId);
	if (!seat) return { kind: "hero" };
	if (seat.identity.form === "alterEgo") return { kind: "alterEgo" };
	const index = seat.identity.heroFormIndex ?? 0;
	return index > 0 ? {
		kind: "heroForm",
		index
	} : { kind: "hero" };
}
/** A custom card's picture codes for `face`, or null for a base-game card (its art has a public address already). */
function packArtCodesOf(card, face) {
	return card && card.id.startsWith("x.") ? packPictureCodes(card, face) : null;
}
function presenceGameOf(state, config) {
	const seats = state.players.filter((seat) => !seat.sittingOut);
	const villain = activeVillain(state);
	const stage = villainStageOf(state, villain.instanceId);
	const outcome = state.outcome;
	const lead = seats[0];
	const villainCard = cardOf(state, villain.instanceId);
	const villainFace = villainFaceOf(state);
	const leadCard = lead ? cardOf(state, lead.identity.instanceId) : void 0;
	const leadFace = lead ? identityFaceOf(state, lead.identity.instanceId) : void 0;
	const phase = state.step.phase === "villain" ? "villain" : state.step.phase === "setup" ? "setup" : "player";
	return {
		kind: config?.campaign ? "campaign" : "oneOff",
		campaignId: config?.campaign?.campaignId ?? null,
		heroes: seats.map((seat) => playerName(state, seat.playerId)),
		form: seats.length === 1 && lead ? lead.identity.form === "hero" ? "hero" : "alterEgo" : null,
		villain: cardName(state, villain.instanceId),
		villainStage: stage.stageLabel ? `Side ${stage.stageLabel}` : `Stage ${ROMAN[villain.stageIndex] ?? villain.stageIndex + 1}`,
		round: state.round,
		phase,
		difficulty: difficultyLabelOf(config),
		result: outcome ? seatResultOf(outcome, state.teams, config?.localSeats) : null,
		villainArt: publicOnly(artFor(villainCard, villainFace)?.url),
		heroArt: leadCard && leadFace ? publicOnly(artFor(leadCard, leadFace)?.url) : null,
		villainArtCodes: packArtCodesOf(villainCard, villainFace),
		heroArtCodes: leadCard && leadFace ? packArtCodesOf(leadCard, leadFace) : null
	};
}
// src/engine/shared-config.ts
/**
* A setup as it may leave this machine (a shared replay file, an issue report): without the seats' `deckName`, which
* a player types and which is only for their own Past games and Decks screens. The `deckId` stays, as before.
* Anything that is not a setup with a `players` list comes back unchanged.
*/
function withoutDeckNames(config) {
	if (typeof config !== "object" || config === null) return config;
	const players = config.players;
	if (!Array.isArray(players)) return config;
	const cleaned = players.map((player) => {
		if (typeof player !== "object" || player === null || !("deckName" in player)) return player;
		const { deckName: _deckName, ...rest } = player;
		return rest;
	});
	return {
		...config,
		players: cleaned
	};
}
// src/live/live-game.ts
function liveGameOf(parts) {
	const { packs, watchable: _watchable, room: _room, roomPlayMode: _roomPlayMode, roomUndo: _roomUndo, roomCheats: _roomCheats, roomTeams: _roomTeams, localSeats: _localSeats, ...rest } = parts.config;
	const refs = (packs ?? []).map(({ id, version }) => ({
		id,
		version
	}));
	return {
		writer: parts.writer,
		config: withoutDeckNames(rest),
		...parts.config.roomCheats || parts.adjusted ? { adjusted: true } : {},
		...refs.length > 0 ? { packs: refs } : {},
		createdAt: parts.createdAt,
		initialState: parts.initialState,
		commands: parts.commands,
		outcome: parts.outcome,
		...parts.checksums ? { checksums: parts.checksums } : {},
		...parts.lobbyRev !== void 0 ? { lobbyRev: parts.lobbyRev } : {}
	};
}
// src/live/proposal-judge.ts
/** Every command type the engine has; a proposal of any other type is refused, and a new type must be listed here. */
var COMMAND_TYPES = {
	changeForm: true,
	playCard: true,
	useAbility: true,
	basicAttack: true,
	basicThwart: true,
	basicRecover: true,
	endTurn: true,
	concede: true,
	adjust: true,
	resolveChoice: true,
	externalEvent: true,
	remotePower: true,
	podRelease: true
};
/** A plain-data copy of a command of a known type made by a player, or null (anything else is not a command). */
var asCommand = (value) => {
	if (typeof value !== "object" || value === null) return null;
	const { type, playerId } = value;
	if (typeof type !== "string" || typeof playerId !== "string" || !Object.hasOwn(COMMAND_TYPES, type)) return null;
	try {
		return JSON.parse(JSON.stringify(value));
	} catch {
		return null;
	}
};
function judgeProposal(check) {
	const { state, count, base, players, strict } = check;
	const command = asCommand(check.command);
	if (!(command?.type === "concede" && check.teamOf !== void 0 && players.includes(command.playerId))) {
		if (base !== count) return {
			ok: false,
			reason: "stale"
		};
		if (check.stamp === void 0 || check.stamp !== check.stampNow()) return {
			ok: false,
			reason: "stale"
		};
	}
	if (!command) return {
		ok: false,
		reason: "illegal"
	};
	if (command.type === "adjust") return {
		ok: false,
		reason: strict ? "strict" : "illegal"
	};
	if (command.type === "concede") return check.teamOf !== void 0 && players.includes(command.playerId) ? {
		ok: true,
		command
	} : {
		ok: false,
		reason: "illegal"
	};
	if (command.type === "externalEvent" || command.type === "podRelease") return {
		ok: false,
		reason: "illegal"
	};
	const acting = actingPlayer(state);
	if (acting === null || players.length === 0) return {
		ok: false,
		reason: "not-your-turn"
	};
	const mine = (id) => players.includes(id);
	if (!mine(command.playerId)) return {
		ok: false,
		reason: mine(acting) ? "illegal" : "not-your-turn"
	};
	if (command.playerId === acting) return {
		ok: true,
		command
	};
	const mineTeam = check.teamOf?.(command.playerId);
	const sameSide = check.teamOf === void 0 || mineTeam !== void 0 && mineTeam === check.teamOf(acting);
	if (!state.pendingChoice && state.step.phase === "player" && state.step.kind === "turn" && sameSide) return {
		ok: true,
		command
	};
	return {
		ok: false,
		reason: "not-your-turn"
	};
}
// src/replay/replay-file.ts
var REPLAY_FORMAT = "mc-replay";
/** The file name's extension: a gzip of JSON, named for the game so a shell can route it back here. */
var REPLAY_EXTENSION = ".mcreplay";
/**
* A digest of a whole state but its card pool (the pool is the build's, not the game's): FNV-1a over the JSON in two
* independent 32-bit lanes, plus the length. JSON follows key order, which a deterministic replay on one build keeps; a
* build that reorders a state's keys reads as different, which only ever errs towards warning.
*/
function replayChecksum(state) {
	const { cardPool: _pool, ...rest } = state;
	const text = JSON.stringify(rest);
	let a = 2166136261;
	let b = 16777619;
	for (let i = 0; i < text.length; i++) {
		const code = text.charCodeAt(i);
		a = Math.imul(a ^ code, 16777619) >>> 0;
		b = Math.imul(b ^ code, 1540483477) >>> 0;
	}
	return `${text.length}:${a.toString(16)}:${b.toString(16)}`;
}
/** Whether `index` commands in is a position the file keeps a checksum for. */
var isChecksumPosition = (index) => index % 10 === 0;
/**
* Checks a replay's checksums as the viewer rebuilds it: hand it each position's state in order (`observe`), then read
* `divergedAt`, the first position whose state is not the one the writer had, or null.
*/
var ChecksumCheck = class {
	#expected;
	#final;
	#divergedAt = null;
	/** `final`: the checksum after the last command, when that is not a multiple of `CHECKSUM_EVERY` in. */
	constructor(expected, final) {
		this.#expected = expected;
		this.#final = final;
	}
	observe(index, state) {
		if (this.#divergedAt !== null) return;
		const expected = isChecksumPosition(index) ? this.#expected[index / 10] : index === this.#final?.at ? this.#final.checksum : void 0;
		if (expected !== void 0 && expected !== replayChecksum(state)) this.#divergedAt = index;
	}
	get divergedAt() {
		return this.#divergedAt;
	}
};
/**
* Checks a live game's checksums, which arrive keyed by command count as the host takes them (every `CHECKSUM_EVERY`
* commands, and on the game's last), against the states a watcher rebuilds (issue #876).
*/
var LiveChecksumCheck = class {
	#expected = /* @__PURE__ */ new Map();
	#divergedAt = null;
	/** Adds the host's checksums (by command count, as strings). */
	add(checksums) {
		for (const [key, value] of Object.entries(checksums ?? {})) {
			const count = Number(key);
			if (Number.isInteger(count) && count >= 0 && typeof value === "string") this.#expected.set(count, value);
		}
	}
	/**
	* Checks one rebuilt position; the first mismatch is kept. A batch's checksums are added before its commands are
	* applied, so every position's checksum is known by the time it is observed.
	*/
	observe(index, state) {
		if (this.#divergedAt !== null) return;
		const expected = this.#expected.get(index);
		if (expected !== void 0 && expected !== replayChecksum(state)) this.#divergedAt = index;
	}
	/** The host cut its log to `to`: checksums and a divergence past it no longer count. */
	truncateTo(to) {
		for (const key of [...this.#expected.keys()]) if (key > to) this.#expected.delete(key);
		if (this.#divergedAt !== null && this.#divergedAt > to) this.#divergedAt = null;
	}
	get divergedAt() {
		return this.#divergedAt;
	}
};
/** Collects the checksums a writer stores (`observe` each position in order). */
var ChecksumWriter = class {
	#values = [];
	#last = null;
	observe(index, state) {
		if (isChecksumPosition(index)) this.#values.push(replayChecksum(state));
		this.#last = {
			index,
			state
		};
	}
	get values() {
		return this.#values;
	}
	/** Forgets every position after `index` (a live game's Undo cut the log there); the last one kept becomes the end. */
	truncateTo(index, state) {
		this.#values.length = Math.min(this.#values.length, Math.floor(index / 10) + 1);
		this.#last = {
			index,
			state
		};
	}
	/** The last position's checksum when the regular ones miss it: so the game's last commands are checked too. */
	get final() {
		const last = this.#last;
		return last && !isChecksumPosition(last.index) ? replayChecksum(last.state) : void 0;
	}
};
/** Whether a replay was written by a build other than `here`: its game may play out differently on this one. */
function writtenElsewhere(writer, here) {
	return writer.appVersion !== here.appVersion || writer.contentVersion !== here.contentVersion || writer.build !== void 0 && here.build !== void 0 && writer.build !== here.build;
}
/** Checks a parsed JSON value is a replay this build can read, and says why not otherwise. */
function parseReplay(value) {
	if (!value || typeof value !== "object") return {
		ok: false,
		error: "notReplay"
	};
	const file = value;
	if (file.format !== "mc-replay") return {
		ok: false,
		error: "notReplay"
	};
	if (typeof file.version !== "number" || file.version > 1) return {
		ok: false,
		error: "newerFormat"
	};
	if (!file.config || typeof file.config !== "object" || !file.initialState || typeof file.initialState !== "object" || !Array.isArray(file.commands) || !Array.isArray(file.checksums) || !file.writer || typeof file.writer.appVersion !== "string" || typeof file.writer.contentVersion !== "string") return {
		ok: false,
		error: "damaged"
	};
	return {
		ok: true,
		file
	};
}
/** A file name for a replay: the scenario and the date it was exported, e.g. `rhino-2026-11-13.mcreplay`. */
function replayFileNameOf(file) {
	const day = new Date(file.exportedAt).toISOString().slice(0, 10);
	return `${file.config.scenarioId.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "game"}-${day}${REPLAY_EXTENSION}`;
}
var GZIP_MAGIC = [31, 139];
/** The first line of a replay file; the gzip, in base64, follows on the next. */
var REPLAY_HEADER = "MCREPLAY1";
var toBase64 = (bytes) => {
	let binary = "";
	for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
	return btoa(binary);
};
var fromBase64 = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
/**
* The most a replay may hold, packed or unpacked. A long four-hero game's log is a few MB of JSON; these leave room
* for that, and stop a small file built to unpack to hundreds of MB (a shared link opens one by itself) from filling
* memory before it is read.
*/
var MAX_REPLAY_FILE_BYTES = 8388608;
var MAX_REPLAY_JSON_BYTES = 25165824;
var TooLarge = class extends Error {};
/** Unpacks gzip, reading it a chunk at a time and giving up past `limit` unpacked bytes. */
async function gunzip(bytes, limit = MAX_REPLAY_JSON_BYTES) {
	const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
	const decoder = new TextDecoder();
	let text = "";
	let total = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		total += value.byteLength;
		if (total > limit) {
			await reader.cancel();
			throw new TooLarge();
		}
		text += decoder.decode(value, { stream: true });
	}
	return text + decoder.decode();
}
/**
* The file's bytes: a header line, then the JSON gzip-compressed and in base64. Text, so every way the game hands a file
* out (the desktop and Android save dialogs take text) carries it unchanged, and it survives being pasted.
*/
async function encodeReplay(file) {
	const gzip = new Blob([JSON.stringify(file)]).stream().pipeThrough(new CompressionStream("gzip"));
	const packed = toBase64(new Uint8Array(await new Response(gzip).arrayBuffer()));
	return new TextEncoder().encode(`${REPLAY_HEADER}\n${packed}\n`);
}
/** Reads a replay file's bytes: as `encodeReplay` writes them, raw gzip, or plain JSON (a replay unpacked to read). */
async function decodeReplay(bytes, limit = MAX_REPLAY_JSON_BYTES) {
	if (bytes.byteLength > 8388608) return {
		ok: false,
		error: "damaged"
	};
	let text;
	try {
		if (bytes[0] === GZIP_MAGIC[0] && bytes[1] === GZIP_MAGIC[1]) text = await gunzip(bytes, limit);
		else {
			text = new TextDecoder().decode(bytes).trim();
			if (text.startsWith("MCREPLAY1")) text = await gunzip(fromBase64(text.slice(9).trim()), limit);
		}
	} catch {
		return {
			ok: false,
			error: "damaged"
		};
	}
	let value;
	try {
		value = JSON.parse(text);
	} catch {
		return {
			ok: false,
			error: "notReplay"
		};
	}
	return parseReplay(value);
}
// src/engine/session-core.ts
/**
* The engine, driven. Both hosts run exactly this — the worker on its own
* thread, the local host in-thread — so a game behaves identically in Vitest
* and in the browser.
*
* It owns the one `GameSession` and its log, and after every state change it
* computes `legalActions` for the player who must act, so highlighting is ready
* before the player looks (PLAN.md Phase 4, "legal moves are computed ahead of
* time"). It never touches the DOM, Phaser, or `postMessage`.
*
* **Persistence.** With a `GameStorage` it also keeps the game on disk, as a
* log: the setup config and baseline when a game starts, then each command as
* it lands. Resuming replays that log through the pure engine, so a game that
* survives a refresh is the same game to the command, and its `GameRecord` is
* folded from the same events it would have produced live. The record is never
* written anywhere — only the log is — so the two can't drift apart.
*
* **Setup failures keep their engine error code.** `createGame` refuses an
* illegal deck with `illegal_deck` and its own per-seat `illegalDecks`
* (PLAN.md Phase 9: "a client can route it to 'fix this deck'"). Throwing a
* plain `Error` here would flatten that down to a message string before the
* client ever saw it, so `start`/`resume` throw `SetupError` instead, which
* keeps `code` and `illegalDecks` alongside the message. `engine.worker.ts`
* forwards those two fields on its `failed` reply so a worker-hosted game
* loses nothing `LocalEngineHost` (same thread, no serialization) keeps for free.
*/
/** Commands a backfill replay runs between yields. */
var BACKFILL_YIELD_EVERY = 40;
/** The most one gap between commands adds to a game's time played (`SaveMeta.playedMs`): longer is time away. */
var PLAY_GAP_CAP_MS = 3e5;
/** Shown when a save is from a newer build (a linked device that updated first). */
var NEWER_SAVE_MESSAGE = "This game was saved by a newer version. Update the game to continue it.";
/** A strict lobby room's game (`SessionConfig.roomPlayMode`) takes no Undo, Back out or Manual adjust. */
/** A rewind worked out for an older table than the game now has (a seat's command landed first). */
var MOVED_REFUSAL = "The table moved on while this was being decided";
var STRICT_REFUSAL = "Strict rules: the host turned this off";
var POD_REFUSAL = "Epic Multiplayer: the pod has already heard what this move did, so it cannot be taken back";
/** A room whose Undo setting is Off (`SessionConfig.roomUndo`) takes no Undo or Back out either. */
var UNDO_OFF_REFUSAL = "The host turned Undo off";
/**
* A setup (`start`/`resume`) refusal, carrying the engine's own `code` and — for
* `illegal_deck` — which seat and why, rather than only a flattened message. A
* plain `{ code, illegalDecks }` payload rides alongside this over the worker
* boundary (`protocol.ts`'s `failed` reply) since a class instance's own fields
* don't reliably survive structured clone; `WorkerEngineHost` reconstructs a
* `SetupError` from those two fields so the main thread sees the same shape
* whether the game runs local or in the worker.
*/
var SetupError = class extends Error {
	code;
	illegalDecks;
	constructor(engineError) {
		super(engineError.message);
		this.name = "SetupError";
		this.code = engineError.code;
		this.illegalDecks = engineError.illegalDecks;
	}
};
/** Splits the card pool off a state; the host re-attaches it on the other side. */
var stripPool = (state) => {
	const { cardPool: _cardPool, ...rest } = state;
	return rest;
};
/** The same for the sealed state a snapshot carries. */
var stripSealedPool = (state) => {
	const { cardPool: _cardPool, ...rest } = state;
	return rest;
};
/**
* The events whose state the villain phase's replay may draw the table from (issue #386): every event of the phase,
* from the step that opens it (its `stepChanged` is emitted with the new step already set).
*/
var inVillainPhase = (_event, state) => state.step.phase === "villain";
/** Whether a command's events begin a villain phase: the step that opens it, `placeThreat` (RRG 1.8 p. 29). */
var beginsVillainPhase = (events) => events.some((event) => event.type === "stepChanged" && event.to.phase === "villain" && event.to.kind === "placeThreat");
/** A villain phase found in a replay, sealed for the table (`VillainPhaseSeedCore`). */
var villainPhaseSeedOf = (phase) => ({
	startCommand: phase.startCommand,
	before: stripSealedPool(sealForTable(phase.before)),
	commands: phase.commands.map((command) => ({
		events: command.events,
		states: sealedEventStates(command.states),
		after: stripSealedPool(sealForTable(command.after))
	}))
});
/**
* The recorded states as the table may read them: sealed like the snapshot's own state, without the pool, and only
* where the state changed since the last one kept (an event that moved nothing adds nothing to send).
*/
function sealedEventStates(states) {
	const kept = [];
	let last = null;
	for (const { at, state } of states) {
		if (state === last) continue;
		last = state;
		kept.push({
			at,
			state: stripSealedPool(sealForTable(state))
		});
	}
	return kept;
}
/**
* The hero a base precon id seats, resolved the way the scenario builder resolves it (`playableStarterDeckSetup`, which
* knows every playable precon, a not-ready pack's included, not only the ones the app offers); undefined for an id it
* doesn't know, which `createGame` then reports.
*/
var identityOfStarterDeck = (starterDeckId) => {
	try {
		return playableStarterDeckSetup(starterDeckId).identityCardId;
	} catch {
		return;
	}
};
/** Base-game precon ids: a pack deck may never take one (`seatsWithPackDecks`). */
var BASE_DECK_IDS = new Set(POOL_STARTER_DECKS.map((deck) => deck.id));
/**
* The one place a `SessionConfig` becomes a `GameSetupConfig` — shared by `start`, `resume` and the read-only
* replay cursor, so none of them can disagree about what a save means.
*
* `modes` (RRG 1.8's mode set) is spread only when the config carries one. That's the backward-compatible read
* path for every save written before the field existed: those configs have `difficulty` alone, the builder
* derives the mode set from it (`@mc/cards`'s `resolveModes`), and the resulting setup is identical to what the
* save originally replayed against.
*
* `campaign` (docs/campaign-mode-design.md §7.1's `CampaignGameInput`) is attached after `buildScenario` runs,
* never threaded through its options: it becomes `GameSetupConfig.campaign` verbatim, exactly as
* `createGame({ ...config, campaign: start.input }, deps)` does in the campaign runner's own tests
* (`@mc/cards`'s `trors.test.ts`). Absent for every standalone game, so its setup is unchanged.
*
* `campaignEncounterSets` (`CampaignGameStart.encounterSets`) is folded in the same way, after `buildScenario`:
* its ids are turned into actual cards (`@mc/cards`'s `cardsOfComposedSets`, against this app's own `POOL_CARDS`,
* the same pool every scenario is built against) and appended to `encounterDeck`/`setAside`, mirroring exactly
* what `mts.qa.test.ts`'s `realGame` and `gmw.qa.test.ts`'s own equivalent do for a "real game" test. Absent for
* every standalone game and for a campaign save written before this field existed, so neither's setup changes.
*/
var scenarioFor = (config) => {
	if (config.competitive) return competitiveScenarioFor(config);
	const view = viewOf(config);
	const built = (usesPackContent(config, view.packs) ? (id, options) => scenarioWithPacks(id, options, view.packs) : buildScenario)(config.scenarioId, {
		difficulty: config.difficulty,
		players: view.packs.length > 0 ? seatsWithPackDecks(config.players, view.packs, BASE_DECK_IDS) : config.players,
		seed: config.seed,
		...config.modes ? { modes: config.modes } : {},
		...config.modularSetIds ? { modularSetIds: config.modularSetIds } : {},
		...config.firstPlayerIndex !== void 0 ? { firstPlayerIndex: config.firstPlayerIndex } : {},
		...config.villainVersions ? { villainVersions: config.villainVersions } : {},
		...config.difficultySets ? { difficultySets: config.difficultySets } : {},
		...config.genePoolThreatPerPlayer ? { genePoolThreatPerPlayer: config.genePoolThreatPerPlayer } : {},
		...config.horsemanSides ? { horsemanSides: config.horsemanSides } : {},
		...config.easierStart ? { easierStart: true } : {},
		...config.villainSetId ? { villainSetId: config.villainSetId } : {},
		...config.villainCardId ? { villainCardId: config.villainCardId } : {},
		...config.mainSchemePicks ? { mainSchemePicks: config.mainSchemePicks } : {},
		...config.setAsideModularSetIds ? { setAsideModularSetIds: config.setAsideModularSetIds } : {},
		...config.extraModularSetIds ? { extraModularSetIds: config.extraModularSetIds } : {},
		...config.houseModularSetIds?.length ? { houseModularSetIds: config.houseModularSetIds } : {},
		...config.setupOptions ? { setupOptions: config.setupOptions } : {},
		...config.mainSchemeStageIds ? { mainSchemeStageIds: config.mainSchemeStageIds } : {},
		...config.gameMode ? { gameMode: config.gameMode } : {},
		...config.stack ? { stack: config.stack } : {}
	});
	const setup = view.packs.length > 0 ? {
		...built,
		cards: view.cards
	} : built;
	const seated = config.outsideFacts ? {
		...setup,
		players: setup.players.map((player, seat) => config.outsideFacts[seat] ? {
			...player,
			outsideFacts: config.outsideFacts[seat]
		} : player)
	} : setup;
	const removed = (config.campaignRemovedCards ?? []).map((id) => cardId(id));
	const withEncounterSets = config.campaignEncounterSets ? {
		...seated,
		encounterDeck: [...seated.encounterDeck, ...cardsOfComposedSets(view.cards, config.campaignEncounterSets.deck, removed)],
		setAside: [...seated.setAside ?? [], ...cardsOfComposedSets(view.cards, config.campaignEncounterSets.setAside, removed)]
	} : seated;
	const withCampaign = config.campaign ? {
		...withEncounterSets,
		campaign: config.campaign
	} : withEncounterSets;
	const withRules = config.tableRules ? {
		...withCampaign,
		tableRules: config.tableRules
	} : withCampaign;
	return config.epic ? withEpicPlacement(withRules, config.epic) : withRules;
};
/**
* A Civil War Competitive game's setup (issue #883): each team's seats and the scenario it sealed for the other,
* through `@mc/cards`' `civilWarCompetitive`, which refuses what MC56 forbids (a team on the wrong side, a team of 0 or
* 3, a 1v2 or 2v1 table). The tie-break option (plan Q9 C) rides into the engine's `competitive` setup.
*/
function competitiveScenarioFor(config) {
	const competitive = config.competitive;
	const [first, second] = competitive.teams;
	const team = (t, players) => ({
		leaderScenarioId: t.leaderScenarioId,
		scenario: {
			...t.modularSetIds.length > 0 ? { modularSetIds: t.modularSetIds } : {},
			...t.mainSchemeStageIds.length > 0 ? { mainSchemeStageIds: t.mainSchemeStageIds } : {},
			...t.extraModularSetIds?.length ? { extraModularSetIds: t.extraModularSetIds } : {}
		},
		players
	});
	let built;
	try {
		built = civilWarCompetitive({
			seed: config.seed,
			...config.difficulty === "expert" ? { difficulty: "expert" } : {},
			teams: [team(first, config.players.slice(0, first.playerCount)), team(second, config.players.slice(first.playerCount))]
		});
	} catch (cause) {
		throw new SetupError({
			code: "invalid_setup",
			command: null,
			message: describeCause(cause)
		});
	}
	const setup = built.competitive ? {
		...built,
		competitive: {
			...built.competitive,
			tieBreaks: competitive.tieBreaks
		}
	} : built;
	return config.tableRules ? {
		...setup,
		tableRules: config.tableRules
	} : setup;
}
/**
* One group of an Epic Multiplayer game (issue #882): `@mc/cards`' `epicGroupScenario`'s last step (the pod record of a
* scenario with neutral cards, made a group of a pod with a coordinator outside this engine), applied to a scenario
* already built here so packs, tables rules and the rest of the setup go through the one `scenarioFor`.
*/
function withEpicPlacement(setup, epic) {
	if (!setup.pod) throw new Error("this scenario has no neutral cards: it has no Epic Multiplayer Mode");
	return {
		...setup,
		pod: {
			...setup.pod,
			groupId: groupId(epic.groupId),
			coordinator: "remote",
			groupsInPod: epic.groupIdsInPod.length,
			groupsInGame: epic.groupsInGame,
			playersInGame: epic.playersInGame,
			groupIdsInPod: epic.groupIdsInPod.map((id) => groupId(id))
		}
	};
}
/** Whether a game's scenario or one of its modular picks belongs to one of its packs. */
var usesPackContent = (config, packs) => packs.length > 0 && packsOwningContent(config.scenarioId, [
	...config.modularSetIds ?? [],
	...config.extraModularSetIds ?? [],
	...config.houseModularSetIds ?? []
], packs).length > 0;
/** The engine deps a game runs with: the base game's, plus its packs' abilities (`SessionConfig.packs`). */
var viewOf = (config) => poolViewOfPacks(config?.packs);
var depsOf = (config) => viewOf(config).deps;
/**
* The save's status. A competitive game counts this device's team's result (`seatResultOf`): won, lost or a tie.
* A concession is a real, finished session that resolved to neither a win nor a loss, which is exactly what `abandoned`
* already means to `view/results-history.ts`: played, but not a result.
*/
var statusOf = (state, config) => {
	const result = seatResultOfState(state, config?.localSeats);
	if (result === null) return "active";
	return result === "win" ? "won" : result === "loss" ? "lost" : result === "tie" ? "tie" : "abandoned";
};
var describeCause = (cause) => cause instanceof Error ? cause.message : String(cause);
/**
* Rebuilds a stored game's replay baseline: the same scenario-construction
* path `resume` uses, so `resume` and a read-only replay (S7, `view/replay-
* cursor.ts`) can never disagree about what a saved log's baseline is. The
* card pool isn't stored (`game-storage.ts`), so this always sets the
* scenario up fresh to get one and attaches it to the *stored* state — the
* stored commands still replay against the stored baseline, never a freshly
* generated one.
*
* Throws `SetupError` if the scenario itself can no longer be set up (a
* config referencing content that no longer exists).
*/
/**
* The baseline a setup builds now, without a stored one: what a replay file's game starts from, since a state inside a
* file is not trusted (`replay/replay-core.ts`). Setup is deterministic from the config, so it is the game's own.
*/
function freshBaseline(config) {
	const fresh = createGame(scenarioFor(config), depsOf(config));
	if (!fresh.ok) throw new SetupError({
		...fresh.error,
		message: `this game can't be set up: ${fresh.error.message}`
	});
	const { cardPool: _pool, ...state } = fresh.state;
	return state;
}
function rebuildBaseline(config, storedInitialState) {
	const fresh = createGame(scenarioFor(config), depsOf(config));
	if (!fresh.ok) throw new SetupError({
		...fresh.error,
		message: `this saved game can no longer be set up: ${fresh.error.message}`
	});
	return {
		initialState: {
			...storedInitialState,
			cardPool: fresh.state.cardPool
		},
		setupEvents: fresh.events
	};
}
var EngineSessionCore = class {
	#session = null;
	/** The command count, which is also the version every update is stamped with. */
	#version = 0;
	#record = emptyRecord();
	#storage;
	#now;
	#newId;
	/** This build's version: a game last written by a newer one is never resumed here. */
	#appVersion;
	/** What this build stamps on a game and compares a game's stamp against. */
	#writer;
	/** The stored game this session writes to; null when there is no storage or its creation failed. */
	#gameId = null;
	/**
	* Every write waits for the one before it, so the stored log is in command
	* order whatever the storage does internally.
	*/
	#writes = Promise.resolve();
	#saveError = null;
	#config = null;
	/** The lobby revision a new room game was built from (`SessionConfig.roomLobbyRev`); none for a resumed game. */
	#lobbyRev;
	/**
	* Time played in this game so far (`SaveMeta.playedMs`), this session's and every earlier one's. Undefined for a game
	* resumed from a save made before the field existed: a part of its time would read as all of it.
	*/
	#playedMs = 0;
	/** When this session last took a command (or started or resumed the game); null with no game. */
	#activeAt = null;
	/** `SaveMeta.adjusted`: a Manual adjust or an Undo past a reveal happened in this game (issue #791). Never cleared. */
	#adjusted = false;
	/** When the current game was created (a resumed game's stored value), for the live stream's header. */
	#createdAt = 0;
	/** The live room's key for this game when no save id exists: the scenario, the seed and when it began. */
	#liveNonce = "";
	constructor(options = {}) {
		this.#storage = options.storage ?? null;
		this.#now = options.now ?? (() => Date.now());
		this.#newId = options.newId ?? (() => crypto.randomUUID());
		this.#appVersion = options.appVersion ?? "1.0.0";
		this.#writer = {
			appVersion: this.#appVersion,
			contentVersion: options.contentVersion ?? POOL_VERSION,
			build: options.build ?? buildCommit()
		};
	}
	/**
	* Stamps the profile's last finished result onto a plain game's config (Git Gud's `wonPreviousGame`, Q48), so it is
	* part of the stored config and the replay baseline. A config that already carries facts keeps them; a guided run
	* (tutorial, Try-it) takes none, so it stays deterministic; no storage or no finished game leaves the config as is.
	*/
	async #withHistoryFacts(config) {
		if (!this.#storage || config.outsideFacts || config.guided) return config;
		let saves;
		try {
			saves = await this.#storage.list();
		} catch {
			return config;
		}
		const facts = previousGameFacts(saves, config.players.length);
		return facts ? {
			...config,
			outsideFacts: facts
		} : config;
	}
	/** Builds the Core scenario and runs RRG setup. Throws `SetupError` with the engine's own code and message. */
	async start(given) {
		const { roomLobbyRev, ...unrevised } = given;
		this.#lobbyRev = roomLobbyRev;
		const config = await this.#withHistoryFacts(unrevised);
		const view = viewOf(config);
		const notReady = notReadySeatIdentity(config.players, view.packs, identityOfStarterDeck, view.cardsById, BASE_DECK_IDS);
		if (notReady) throw new SetupError({
			code: "invalid_setup",
			command: null,
			message: `${notReady.name} is not ready yet`
		});
		const setup = createGame(scenarioFor(config), depsOf(config));
		if (!setup.ok) throw new SetupError({
			...setup.error,
			message: `setup failed: ${setup.error.message}`
		});
		this.#session = startSession(setup.state);
		this.#config = config;
		this.#version = 0;
		this.#record = recordEvents(emptyRecord(), setup.events, setup.state, depsOf(config));
		this.#writes = Promise.resolve();
		this.#saveError = null;
		this.#gameId = null;
		this.#playedMs = 0;
		this.#adjusted = config.roomCheats === true;
		const startedAt = this.#now();
		this.#activeAt = startedAt;
		this.#createdAt = startedAt;
		this.#liveNonce = `${config.scenarioId}:${config.seed}:${startedAt}`;
		if (this.#storage) {
			const id = this.#newId();
			const at = startedAt;
			const meta = {
				id,
				schema: 4,
				config,
				createdAt: at,
				updatedAt: at,
				status: "active",
				round: setup.state.round,
				commandCount: 0,
				outcome: null,
				campaignId: config.campaign?.campaignId ?? null,
				campaignNodeId: config.campaign?.nodeId ?? null,
				playedMs: 0,
				...config.guided ? { guided: config.guided } : {},
				...config.roomCheats ? { adjusted: true } : {}
			};
			try {
				await this.#storage.create(meta, stripPool(setup.state));
				this.#gameId = id;
				if (config.guided) await this.#retireOlderGuided(id, config.guided.kind);
			} catch (cause) {
				this.#saveError = describeCause(cause);
			}
		}
		return {
			cardPool: setup.state.cardPool,
			snapshot: this.#snapshot(setup.events)
		};
	}
	/**
	* A guided run (tutorial, Try-it, lesson) replaces the older one of its kind, so lessons don't pile up now that
	* several games can be in progress (#276). A storage failure here leaves the older run active, which is harmless.
	*/
	async #retireOlderGuided(keepId, kind) {
		const storage = this.#storage;
		if (!storage) return;
		try {
			for (const save of await storage.list()) if (save.id !== keepId && save.status === "active" && save.guided?.kind === kind) await storage.setStatus(save.id, "abandoned");
		} catch {}
	}
	/**
	* Picks a stored game back up by replaying its log.
	*
	* The card pool isn't stored — it reloads from the bundle — so the scenario
	* is set up again to get it, and the *stored* baseline is what the commands
	* replay against. If any command no longer applies (a card changed under an
	* old save), the game is marked `incompatible` and never offered again,
	* rather than resuming into a state the saved commands never produced.
	*/
	async resume(gameId) {
		const storage = this.#storage;
		if (!storage) throw new Error("there is no saved-games storage to resume from");
		const stored = await storage.load(gameId);
		if (!stored) throw new Error("that saved game is no longer there");
		if (isRoomGuestSave(stored.meta)) throw new Error("this is a finished room game kept for your record; it cannot be resumed");
		if (isNewerSchema(stored.meta) || writtenByNewerApp(stored.meta, this.#appVersion)) throw new Error(NEWER_SAVE_MESSAGE);
		if (!isCurrentSchema(stored.meta)) {
			await storage.setStatus(gameId, "incompatible");
			throw new Error(`this saved game was made by an older version of the game (save format ${stored.meta.schema}; this build reads 4) and can't be continued`);
		}
		let baseline;
		try {
			baseline = rebuildBaseline(stored.meta.config, stored.initialState);
		} catch (cause) {
			if (writtenByOtherBuild(stored.meta, this.#writer)) throw new Error(NEWER_SAVE_MESSAGE);
			await storage.setStatus(gameId, "incompatible");
			throw cause;
		}
		const { initialState } = baseline;
		let record = recordEvents(emptyRecord(), baseline.setupEvents, initialState, depsOf(stored.meta.config));
		let state = initialState;
		const history = [...baseline.setupEvents];
		const trail = [];
		let phase = null;
		for (const [index, command] of stored.commands.entries()) {
			const result = applyCommand(state, command, depsOf(stored.meta.config), { recordStates: inVillainPhase });
			if (!result.ok) {
				if (writtenByOtherBuild(stored.meta, this.#writer)) throw new Error(NEWER_SAVE_MESSAGE);
				await storage.setStatus(gameId, "incompatible");
				throw new Error(`this saved game no longer replays (command ${index + 1} of ${stored.commands.length}: ${result.error.message})`);
			}
			trail.push({
				playerId: command.playerId,
				command,
				events: result.events,
				rngDraws: {
					before: state.rng.draws,
					after: result.state.rng.draws
				}
			});
			record = recordEvents(record, result.events, result.state, depsOf(stored.meta.config));
			if (phase?.ended) phase = null;
			if (beginsVillainPhase(result.events)) phase = {
				startCommand: index,
				before: state,
				ended: false,
				commands: []
			};
			if (phase) {
				phase.commands.push({
					events: result.events,
					states: result.states ?? [],
					after: result.state
				});
				if (result.state.step.phase !== "villain") phase.ended = true;
			}
			state = result.state;
			history.push(...result.events);
		}
		this.#session = {
			state,
			log: {
				initialState,
				commands: stored.commands
			}
		};
		this.#config = stored.meta.config;
		this.#lobbyRev = void 0;
		this.#version = stored.commands.length;
		this.#record = record;
		this.#gameId = gameId;
		this.#writes = Promise.resolve();
		this.#saveError = null;
		this.#playedMs = stored.meta.playedMs;
		this.#adjusted = stored.meta.adjusted === true || stored.commands.some((command) => command.type === "adjust");
		this.#activeAt = this.#now();
		this.#createdAt = stored.meta.createdAt;
		return {
			cardPool: initialState.cardPool,
			snapshot: {
				...this.#snapshot([]),
				history,
				trail,
				...phase ? { villainPhase: villainPhaseSeedOf(phase) } : {}
			}
		};
	}
	/**
	* "Back out" (docs/wave4/back-out.md's own doc comment on the client side, `view/back-out.ts`): truncates the
	* command log to its first `commandCount` commands and replays from the stored baseline, as if every command
	* after that had never been dispatched. `commandCount` is a count the *caller* must have picked only from a
	* legality check the client already ran (`view/back-out.ts`'s "no hidden information came to light" rule) —
	* this itself does no such check; it is a pure, unconditional rewind of the log.
	*
	* Rebuilds the baseline the same way `resume` does (a fresh `createGame`, its card pool re-attached to the
	* *stored* initial state) rather than reusing the live session's own pool, so a rewind produces byte-for-byte
	* the same state a save-then-resume at that command count would. Persists the truncated log immediately (when
	* this session has storage), so a reload after backing out does not resurrect the undone commands.
	*/
	async rewindTo(commandCount, options = {}) {
		const session = this.#require();
		const config = this.#config;
		if (!config) throw new Error("no setup config to rewind against");
		if (config.roomPlayMode === "strict") throw new Error(STRICT_REFUSAL);
		if (options.fromVersion !== void 0 && options.fromVersion !== this.#version) throw new Error(MOVED_REFUSAL);
		if (config.roomUndo === "off") throw new Error(UNDO_OFF_REFUSAL);
		if (commandCount < 0 || commandCount > session.log.commands.length) throw new Error(`can't rewind to command ${commandCount} of ${session.log.commands.length}`);
		const truncated = session.log.commands.slice(0, commandCount);
		const baseline = rebuildBaseline(config, stripPool(session.log.initialState));
		let record = recordEvents(emptyRecord(), baseline.setupEvents, baseline.initialState, depsOf(config));
		let state = baseline.initialState;
		for (const command of truncated) {
			const result = applyCommand(state, command, depsOf(config));
			if (!result.ok) throw new Error(`rewind failed to replay: ${result.error.message}`);
			record = recordEvents(record, result.events, result.state, depsOf(config));
			state = result.state;
		}
		const now = session.state.pod;
		if (now?.coordinator === "remote" && (state.pod?.outboundSeq !== now.outboundSeq || state.pod?.inboundSeq !== now.inboundSeq)) throw new Error(POD_REFUSAL);
		this.#session = {
			state,
			log: {
				initialState: baseline.initialState,
				commands: truncated
			}
		};
		this.#version = truncated.length;
		this.#record = record;
		if (options.adjusted) this.#adjusted = true;
		const storage = this.#storage;
		const gameId = this.#gameId;
		if (storage && gameId) {
			const progress = {
				round: state.round,
				commandCount: truncated.length,
				updatedAt: this.#played(),
				...this.#playedField(),
				...this.#adjustedField(),
				status: statusOf(state, config),
				outcome: state.outcome,
				summary: summarizeGame(state, record, depsOf(config), config.players)
			};
			this.#writes = this.#writes.then(() => storage.truncate(gameId, truncated.length, progress)).catch((cause) => {
				this.#saveError ??= describeCause(cause);
			});
			await this.#writes;
		}
		return this.#snapshot([]);
	}
	dispatch(command) {
		const session = this.#require();
		if (command.type === "adjust" && this.#config?.roomPlayMode === "strict") return {
			ok: false,
			error: {
				code: "internal_error",
				message: STRICT_REFUSAL,
				command
			}
		};
		const result = sessionApply(session, command, depsOf(this.#config), { recordStates: inVillainPhase });
		if (!result.ok) return {
			ok: false,
			error: result.error
		};
		this.#session = result.session;
		this.#version += 1;
		if (command.type === "adjust") this.#adjusted = true;
		this.#record = recordEvents(this.#record, result.events, result.session.state, depsOf(this.#config));
		this.#persist(command, this.#version - 1, result.session.state, this.#played());
		const states = sealedEventStates(result.states ?? []);
		return {
			ok: true,
			snapshot: {
				...this.#snapshot(result.events),
				...states.length > 0 ? { states } : {}
			}
		};
	}
	/**
	* A seat holder's proposal in a lobby room's game (issue #881): dispatched only when it is built on the current
	* command count, the table is waiting on a hero the proposer's seats play (`players`), and the command is that
	* hero's; the engine's own validation still has the last word (a rejection is `illegal`). Accepted, it is applied
	* exactly as a host's own command is, so it joins the same log and streams the same way.
	*/
	dispatchProposal(command, base, stamp, players) {
		const session = this.#session;
		const config = this.#config;
		if (!session || !config?.room) return {
			ok: false,
			reason: "stale"
		};
		const verdict = judgeProposal({
			state: session.state,
			count: this.#version,
			base,
			stamp,
			stampNow: () => replayChecksum(session.state),
			players,
			command,
			strict: config.roomPlayMode === "strict",
			...config.roomTeams ? { teamOf: (id) => config.roomTeams?.[id] } : {}
		});
		if (!verdict.ok) return verdict;
		const before = this.#version;
		try {
			const result = this.dispatch(verdict.command);
			return result.ok ? {
				ok: true,
				command: verdict.command,
				snapshot: result.snapshot
			} : {
				ok: false,
				reason: "illegal"
			};
		} catch {
			return this.#version === before ? {
				ok: false,
				reason: "illegal"
			} : {
				ok: true,
				command: verdict.command,
				snapshot: this.#snapshot([])
			};
		}
	}
	legalActions(playerId) {
		return legalActions(this.#require().state, playerId, depsOf(this.#config));
	}
	/**
	* Judges a pay step's picks against the full state (issue #258): the table only holds the sealed one, and this is
	* the costly half of paying, so it runs here, off the main thread, tagged with the version it was judged at.
	*/
	judgePayment(playerId, payment) {
		return {
			version: this.#version,
			verdict: judgePayment(this.#require().state, playerId, payment, depsOf(this.#config))
		};
	}
	/**
	* The stored game to offer as "Continue", or null. A game saved under an older `SAVE_SCHEMA` is retired on the
	* way — marked `incompatible` and skipped — so it is never offered and then fails to replay.
	*/
	async latestSave() {
		const storage = this.#storage;
		if (!storage) return null;
		const active = (await storage.list()).filter((meta) => meta.status === "active" && !isRoomGuestSave(meta));
		for (const meta of active.sort((a, b) => b.updatedAt - a.updatedAt)) {
			if (isNewerSchema(meta) || writtenByNewerApp(meta, this.#appVersion)) continue;
			if (isCurrentSchema(meta)) return meta;
			await storage.setStatus(meta.id, "incompatible");
		}
		return null;
	}
	/**
	* Every game in progress that this build can resume, newest first, for the title's "In-progress games" list
	* (#276). Guided lesson saves (`meta.guided`) are left out: they are teaching runs, not games to come back to.
	* A save under an older `SAVE_SCHEMA` is retired on the way, as `latestSave` does.
	*/
	async activeSaves() {
		const storage = this.#storage;
		if (!storage) return [];
		const found = [];
		for (const meta of await storage.list()) {
			if (meta.status !== "active" || meta.guided || isRoomGuestSave(meta)) continue;
			if (isNewerSchema(meta)) continue;
			if (isCurrentSchema(meta)) found.push(meta);
			else await storage.setStatus(meta.id, "incompatible");
		}
		return found;
	}
	/**
	* Retires a game the player chose to drop: "abandoned", stamped as written now so device sync carries the change.
	* Done here, where the game's appends are, so a retirement and a write can't interleave from two threads.
	*/
	async retireSave(gameId) {
		await this.#storage?.setStatus(gameId, "abandoned", this.#now());
	}
	/**
	* Records how this device played the room game `gameId` (`SaveMeta.roomPlay`). Queued behind the running game's own
	* writes, so it lands after the command appends in flight rather than racing them.
	*/
	async recordRoomPlay(gameId, roomPlay) {
		const storage = this.#storage;
		if (!storage) return;
		const stamp = this.#now();
		const saved = (await storage.list()).find((meta) => meta.id === gameId);
		const saveRoom = gameId === this.#gameId ? this.#config?.room : saved?.config.room;
		if (saveRoom === void 0) throw new Error(`game ${gameId} is not a room game`);
		if (saveRoom !== roomPlay.roomId) throw new Error(`game ${gameId} belongs to room ${saveRoom}, not ${roomPlay.roomId}`);
		const known = saved?.roomPlay;
		if (known?.gid !== void 0 && (known.gid !== roomPlay.gid || known.gameKey !== roomPlay.gameKey)) throw new Error(`game ${gameId} is room game ${known.gameKey}, not ${roomPlay.gameKey}`);
		if (gameId === this.#gameId) {
			const run = this.#writes.then(() => storage.setRoomPlay(gameId, roomPlay, stamp));
			this.#writes = run.catch((cause) => {
				this.#saveError ??= describeCause(cause);
			});
			await run;
			return;
		}
		await storage.setRoomPlay(gameId, roomPlay, stamp);
	}
	/**
	* Every saved game, for `view/results-history.ts` (S4/W9's per-scenario and per-deck records). Unlike
	* `latestSave`, this doesn't retire anything: an old-schema `active` save that's merely *listed* here (not
	* offered as "Continue") stays exactly as `GameStorage.list()` returned it — `latestSave` above is the one place
	* that decides an unresumable active save is `incompatible`, and it runs on its own schedule regardless of
	* whether this was ever called.
	*/
	async listSaves() {
		const storage = this.#storage;
		return storage ? storage.list() : [];
	}
	/**
	* Fills in the card numbers of games finished before the save summary had them (`engine/summary-backfill.ts`), by
	* replaying each one's stored log the way `resume` does. Returns how many games it wrote.
	*/
	async backfillSummaries(ids) {
		const storage = this.#storage;
		if (!storage || this.#session) return -1;
		return backfillSummaries(storage, this.#writer, async (stored) => {
			const baseline = rebuildBaseline(stored.meta.config, stored.initialState);
			let record = recordEvents(emptyRecord(), baseline.setupEvents, baseline.initialState, depsOf(stored.meta.config));
			let state = baseline.initialState;
			for (const [index, command] of stored.commands.entries()) {
				if (index > 0 && index % BACKFILL_YIELD_EVERY === 0) await new Promise((resolve) => setTimeout(resolve, 0));
				const result = applyCommand(state, command, depsOf(stored.meta.config));
				if (!result.ok) return null;
				record = recordEvents(record, result.events, result.state, depsOf(stored.meta.config));
				state = result.state;
			}
			const summary = summarizeGame(state, record, depsOf(stored.meta.config), stored.meta.config.players);
			return summary ? {
				state,
				summary
			} : null;
		}, void 0, ids);
	}
	save() {
		const { log } = this.#require();
		return {
			initialState: log.initialState,
			commands: log.commands
		};
	}
	/** Resolves once every write queued so far has settled. */
	flushed() {
		return this.#writes;
	}
	get version() {
		return this.#version;
	}
	/**
	* Adds the time since this session's last command to the time played, at most `PLAY_GAP_CAP_MS` (a player away from
	* the table is not playing), and returns now.
	*/
	#played() {
		const at = this.#now();
		if (this.#activeAt !== null && this.#playedMs !== void 0) this.#playedMs += Math.min(Math.max(0, at - this.#activeAt), PLAY_GAP_CAP_MS);
		this.#activeAt = at;
		return at;
	}
	/** `playedMs` for a progress write, absent while the game's time is not known. */
	#playedField() {
		return this.#playedMs === void 0 ? {} : { playedMs: this.#playedMs };
	}
	/** `adjusted` for a progress write, absent on a game played by the rules. */
	#adjustedField() {
		return this.#adjusted ? { adjusted: true } : {};
	}
	#persist(command, seq, state, at) {
		const storage = this.#storage;
		const gameId = this.#gameId;
		if (!storage || !gameId || this.#saveError) return;
		const progress = {
			round: state.round,
			commandCount: seq + 1,
			updatedAt: at,
			...this.#playedField(),
			...this.#adjustedField(),
			status: statusOf(state, this.#config),
			outcome: state.outcome,
			summary: summarizeGame(state, this.#record, depsOf(this.#config), this.#config?.players)
		};
		this.#writes = this.#writes.then(() => storage.append(gameId, seq, command, progress)).catch((cause) => {
			this.#saveError ??= describeCause(cause);
		});
	}
	/** The newest table-sealed state and the engine state it was made from. */
	#sealed = null;
	#snapshot(events) {
		const { state } = this.#require();
		const sealed = sealForTable(state);
		this.#sealed = {
			source: state,
			sealed
		};
		const toAct = actingPlayer(state);
		return {
			version: this.#version,
			state: stripSealedPool(sealed),
			events,
			legal: toAct ? {
				playerId: toAct,
				actions: legalActions(state, toAct, depsOf(this.#config))
			} : null,
			record: this.#record,
			saveError: this.#saveError,
			config: this.#config,
			gameId: this.#gameId,
			...this.#adjustedField()
		};
	}
	/**
	* What Discord Rich Presence says about the table (`view/discord-presence-game.ts`), read from the table-sealed state
	* with the pool still on it. Computed here, in the engine worker, so the main thread never copies the state for it.
	*/
	presenceGame() {
		if (!this.#session) return null;
		const cached = this.#sealed;
		const state = cached && cached.source === this.#session.state ? cached.sealed : sealForTable(this.#session.state);
		const config = this.#config;
		return {
			game: presenceGameOf(state, config),
			gameKey: this.#gameId ?? `${config?.scenarioId}:${config?.seed}`
		};
	}
	/**
	* The live room's key for this game, or null when nothing is to be streamed (no game, or it is not `watchable`).
	* Stable across a resume (the save's id), so the same game keeps its room.
	*/
	liveGameKey() {
		if (!this.#session || !this.#config?.watchable) return null;
		return this.#gameId ?? this.#liveNonce;
	}
	/** The game as the live room's header and log (`live/`): null with no game or when it is not `watchable`. */
	liveGame() {
		const session = this.#session;
		const config = this.#config;
		const gameKey = this.liveGameKey();
		if (!session || !config || !gameKey) return null;
		return {
			gameKey,
			...config.room ? { room: config.room } : {},
			game: liveGameOf({
				writer: {
					appVersion: this.#writer.appVersion,
					contentVersion: this.#writer.contentVersion,
					...this.#writer.build ? { build: this.#writer.build } : {}
				},
				config,
				createdAt: this.#createdAt,
				initialState: stripPool(session.log.initialState),
				commands: session.log.commands,
				outcome: session.state.outcome,
				checksums: this.#liveChecksums(session),
				...this.#lobbyRev !== void 0 ? { lobbyRev: this.#lobbyRev } : {},
				...this.#adjusted ? { adjusted: true } : {}
			})
		};
	}
	/** The replay checksums of the log so far (`"0"` the starting state), taken by replaying it from its baseline. */
	#liveChecksums(session) {
		const out = { "0": replayChecksum(session.log.initialState) };
		let state = session.log.initialState;
		for (const [index, command] of session.log.commands.entries()) {
			const result = applyCommand(state, command, depsOf(this.#config));
			if (!result.ok) break;
			state = result.state;
			if (isChecksumPosition(index + 1)) out[String(index + 1)] = replayChecksum(state);
		}
		return out;
	}
	/**
	* Epic Multiplayer: where this group stands for its pod link when the game begins or resumes, or null when the game
	* has no remote coordinator.
	*/
	livePodGame() {
		const session = this.#session;
		const state = session?.state;
		if (!session || state?.pod?.coordinator !== "remote") return null;
		return {
			groupId: state.pod.groupId,
			inboundSeq: state.pod.inboundSeq,
			shared: state.pod.shared,
			players: state.startingPlayerCount,
			outbox: this.#podOutbox(session),
			awaiting: state.pod.awaiting !== void 0
		};
	}
	/**
	* Every outbound pod event the log produced, by replaying it from its baseline: what a reloaded table host re-sends
	* to a coordinator that lacks some (the engine numbered them when they happened and a saved game keeps the log).
	*/
	#podOutbox(session) {
		const out = [];
		let state = session.log.initialState;
		for (const command of session.log.commands) {
			const result = applyCommand(state, command, depsOf(this.#config));
			if (!result.ok) break;
			state = result.state;
			out.push(...podOutboundOf(state, result.events));
		}
		return out;
	}
	/**
	* Epic Multiplayer: what the command that produced `events` told the pod (the group's outbound events, numbered by
	* the engine) and how many inbound events the group has applied now. Null with no remote coordinator.
	*/
	livePod(events) {
		const state = this.#session?.state;
		if (state?.pod?.coordinator !== "remote") return null;
		return {
			outbound: podOutboundOf(state, events),
			inboundSeq: state.pod.inboundSeq,
			awaiting: state.pod.awaiting !== void 0
		};
	}
	/** The `podRelease` command: ends the wait for a coordinator that is gone (recorded under the first player). */
	podReleaseCommand() {
		const state = this.#session?.state;
		return state?.pod?.coordinator === "remote" ? {
			type: "podRelease",
			playerId: state.firstPlayerId
		} : null;
	}
	/** The `externalEvent` command for inbound event `sequence` of the pod coordinator (recorded under the first player). */
	podInboundCommand(sequence, event) {
		const state = this.#session?.state;
		return state?.pod?.coordinator === "remote" ? inboundCommand(state, sequence, event) : null;
	}
	/** `replayChecksum` of the current state: the live stream sends one every `CHECKSUM_EVERY` commands. */
	liveChecksum() {
		return replayChecksum(this.#require().state);
	}
	#require() {
		if (!this.#session) throw new Error("the engine session has not been started");
		return this.#session;
	}
};
export { writtenElsewhere as _, rebuildBaseline as a, ChecksumCheck as c, MAX_REPLAY_FILE_BYTES as d, REPLAY_EXTENSION as f, replayFileNameOf as g, encodeReplay as h, inVillainPhase as i, ChecksumWriter as l, decodeReplay as m, SetupError as n, sealedEventStates as o, REPLAY_FORMAT as p, freshBaseline as r, stripSealedPool as s, EngineSessionCore as t, LiveChecksumCheck as u, withoutDeckNames as v, difficultyLabelOf as y };
