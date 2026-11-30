import { h as lobbyUndoFor, p as ROOM_ID_PATTERN, u as askAllowedOf } from "./session-store-Br3D6ePJ.js";
import { r as isPopoutToken } from "./chat-popout-protocol-DevHZq_g.js";
import { a as paramOf, i as clearPlaceParam, n as parseWatchTarget, s as setPlaceParam } from "./watch-link-CF0-_aDw.js";
import { a as syncGameAddress } from "./game-address-cNskcKla.js";
import { f as roomDraft, g as setRoomDraftListener } from "./room-table-setup-C-U6VIJJ.js";
import { a as villainArtFor, t as ART_CATALOG } from "./scenario-art-C13ueZXn.js";
import { n as CARD_BACKS, o as artFor } from "./art-source-BkYxbMUr.js";
import { a as setFacesOf, t as cardsBySet } from "./civil-war-builder-art-D7F8ERpz.js";
import { a as randomVillainLabel, i as hasRandomVillain, r as hasRandomChosenVillain, t as foeWord } from "./foe-words-1gIsln3S.js";
import { at as pooledModularShortSummary, ot as pooledModularSummary } from "./setup-draft-DtQ6zPy2.js";
import { i as t } from "./translate-7QrPtBxA.js";
import "./scaling-text-Dn211_rV.js";
import { P as withRequiredPacks, f as currentCardsById, s as POOL_SCENARIOS, v as currentScenarios } from "./pool-H7vPnMc2.js";
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
import { a as ReplayOpenError, n as ReplayHost, r as WorkerReplayBackend } from "./replay-host-Blb0ZhWZ.js";
import { t as syncServiceUrl } from "./transfer-config-C9eU-U5f.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { B as cleanOnlineName } from "./input-shortcuts-BDd0Axu9.js";
import { o as replayErrorKey } from "./replay-files-DVXnqWkd.js";
import { n as seatOfPlayerIn, t as NO_ROOM } from "./room-state-DjyPSKJY.js";
import { t as observeSeatedGame } from "./watch-history-Jv1zIOcC.js";
import "./src-DScCXzM6.js";
import "./src-CjKF1qqL.js";
import "./src-Bd5ah3Vu.js";
import { a as postRoomCommand, c as setRoomResumeGameListener, d as setSealedListener, o as setChatPopoutListener, s as setRoomDecksListener, u as setRoomStateListener } from "./live-watch-D67-b6K5.js";
import { a as roomTeamsOf, i as localPlayersOf, n as competitiveSeatOrder, r as leaderClashRefusals, t as buildCompetitiveConfig } from "./competitive-start-DreeeSWg.js";
import { r as setSeatContextSource } from "./seat-context-C_y0C3I0.js";
import { a as closedUnderPlayer } from "./room-lobby-model-DSnFThL2.js";
// src/packs/startup-packs.ts
/**
* The installed packs' first load at startup (`main.ts` starts it, not awaited). A shared replay's link waits on it
* before opening the file (#858): a replay that uses a pack installed on this device would otherwise be refused as
* missing that pack when the download beats the pack's validation. No timeout: the registry is only complete once the
* load has settled, and a slow device still gets there (the loading screen stays up with Cancel meanwhile).
*/
var firstLoad = Promise.resolve();
var settled = true;
/** `main.ts`: the first `refreshActivePacks()`. */
function setStartupPacksLoad(load) {
	settled = false;
	firstLoad = load.catch(() => void 0).finally(() => {
		settled = true;
	});
}
/** True while the first load is still running. */
function startupPacksPending() {
	return !settled;
}
/** Settles once the installed packs have loaded, or failed to. */
function startupPacksLoaded() {
	return firstLoad.then(() => void 0);
}
// src/platform/recent-rooms.ts
/**
* The rooms this device hosted or joined lately (issue #880), for Play online's "Live now" panel: a short list in local
* storage, newest first, forgotten once older than a room lives or once the room is known to be over. Only guest
* rooms are kept: a host leaving closes its room, and there is no way to resume one as host. Only the code and what
* the device did; no names, tokens or links.
*/
var KEY$1 = "mc-recent-rooms";
/** Problems that say the room is over: a remembered code for it is no use any more. */
var ROOM_OVER = /* @__PURE__ */ new Set([
	"not-found",
	"gone",
	"closed-ended",
	"closed-idle",
	"closed-disabled",
	"closed-host"
]);
var roomIsOver = (problem) => problem !== null && ROOM_OVER.has(problem);
function recentRoomsFrom(raw, now) {
	if (!raw) return [];
	try {
		const list = JSON.parse(raw);
		if (!Array.isArray(list)) return [];
		return list.filter((r) => typeof r === "object" && r !== null && typeof r.code === "string" && r.role === "guest" && typeof r.at === "number" && now - r.at < 432e5).slice(0, 6);
	} catch {
		return [];
	}
}
function withRecentRoom(list, room) {
	return [room, ...list.filter((r) => r.code !== room.code)].slice(0, 6);
}
function recentRooms(now = Date.now()) {
	try {
		return recentRoomsFrom(globalThis.localStorage?.getItem(KEY$1) ?? null, now);
	} catch {
		return [];
	}
}
function rememberRoom(code, role, now = Date.now()) {
	if (role !== "guest") return;
	try {
		globalThis.localStorage?.setItem(KEY$1, JSON.stringify(withRecentRoom(recentRooms(now), {
			code,
			role,
			at: now
		})));
	} catch {}
}
/** Forgets a room (it closed, or no longer exists). */
function forgetRoom(code, now = Date.now()) {
	try {
		const kept = recentRooms(now).filter((r) => r.code !== code);
		globalThis.localStorage?.setItem(KEY$1, JSON.stringify(kept));
	} catch {}
}
// src/platform/chat-popout-token.ts
/**
* The owning tab's pop-out token across a reload (`live/chat-popout-protocol.ts`). The token only ever lived in the room
* worker, so a reload of the main tab left an open pop-out window beating at a channel nobody listened to. It is kept in
* `sessionStorage` (one per tab, so another tab of the same browser never sees it and isolation holds), keyed by room id,
* and handed back to the new worker once the same room is joined again. It is dropped when the pop-out is brought back or
* closes, and when the room is left or over.
*/
var KEY = "mc-chat-popout";
var tabStorage = () => {
	try {
		return globalThis.sessionStorage ?? null;
	} catch {
		return null;
	}
};
/** Remembers `token` as this tab's pop-out for `roomId`. */
function savePopoutToken(roomId, token, storage = tabStorage()) {
	try {
		storage?.setItem(KEY, JSON.stringify({
			roomId,
			token
		}));
	} catch {}
}
/** This tab's saved token for `roomId`, or null (none, another room's, or malformed). */
function loadPopoutToken(roomId, storage = tabStorage()) {
	try {
		const raw = storage?.getItem(KEY);
		if (!raw) return null;
		const saved = JSON.parse(raw);
		if (typeof saved !== "object" || saved === null) return null;
		const { roomId: savedRoom, token } = saved;
		return savedRoom === roomId && isPopoutToken(token) ? token : null;
	} catch {
		return null;
	}
}
function clearPopoutToken(storage = tabStorage()) {
	try {
		storage?.removeItem(KEY);
	} catch {}
}
/**
* Hands the saved token back to the room worker, once per room per page load: on the first state of a room it is in.
* A state with no room (left) or an ended one drops the saved token.
*/
var PopoutRearm = class {
	arm;
	storage;
	#armedFor = null;
	constructor(arm, storage = tabStorage()) {
		this.arm = arm;
		this.storage = storage;
	}
	onState(state) {
		if (state.role === "none" || state.connection === "ended" || state.connection === "idle" || !state.roomId) {
			if (state.role === "none" || state.connection === "ended") {
				this.#armedFor = null;
				clearPopoutToken(this.storage);
			}
			return;
		}
		if (this.#armedFor === state.roomId) return;
		this.#armedFor = state.roomId;
		const token = loadPopoutToken(state.roomId, this.storage);
		if (token) this.arm(token);
	}
};
// src/live/room-socket.ts
/**
* A WebSocket client for one game room on the sync Worker (docs/live-game-rooms.md, `room-protocol.ts`), and the
* `POST /room` call that makes a room. Plain TypeScript with the WebSocket constructor, timers and random source
* injected, so it runs in a worker (the host's `live-room.worker.ts`), in a future watcher, and in tests.
*
* The socket says hello as soon as it opens and reports "connected" once the room's `welcome` arrives (only then may
* game messages go out). A dropped socket reconnects with capped exponential backoff and jitter, until `close()` or
* until the room says it is `closed`. A message of a channel or kind this build does not know is ignored.
*/
/** A code is 6 characters of the transfer alphabet (the server's `CODE_ALPHABET`: no 0, 1, I, L or O). */
var ROOM_CODE_PATTERN = /^[2-9A-HJKMNP-Z]{6}$/;
/** A room code typed or pasted: case, dashes and spaces ignored. Null when it is not shaped like one. */
function normalizeRoomCode(text) {
	const code = text.replace(/[\s-]+/g, "").toUpperCase();
	return ROOM_CODE_PATTERN.test(code) ? code : null;
}
/** What a join names: a room code (to look up) or a room id (a link's own), null when it is neither. */
function parseJoinTarget(text) {
	const trimmed = text.trim();
	if (ROOM_ID_PATTERN.test(trimmed)) return { roomId: trimmed };
	const code = normalizeRoomCode(trimmed);
	return code ? { code } : null;
}
// src/platform/room-address.ts
/** The room code the address names, or null (no `?room=`, or one that is not a room code). Does not clear it. */
function roomLinkOf(location = globalThis.location) {
	const raw = paramOf("room", location);
	if (raw === null) return null;
	const target = parseJoinTarget(raw);
	return target && "code" in target ? target.code : null;
}
/** Puts `?room=<code>` in the address (no new history entry). */
function writeRoomAddress(code, location = globalThis.location, history = globalThis.history) {
	setPlaceParam("room", code, location, history);
}
/** Takes `?room=` out of the address (no new history entry); everything else stays. */
function clearRoomAddress(location = globalThis.location, history = globalThis.history) {
	clearPlaceParam("room", location, history);
}
/**
* Keeps the address in step with the room's state: the code while this device is in a room (connecting, connected or
* reconnecting, once the room has a code), nothing once it is left or over. A room that has no code yet leaves the
* address as it is, so a reload that is still rejoining keeps its `?room=` until the room answers.
*/
function syncRoomAddress(state, location = globalThis.location, history = globalThis.history) {
	if (state.role === "none" || state.connection === "ended" || state.connection === "idle") clearRoomAddress(location, history);
	else if (state.code) writeRoomAddress(state.code, location, history);
}
// src/view/scenario-detail.ts
function setName(id, sets) {
	return sets.get(id)?.name ?? id;
}
/**
* `cardsById`/`encounterSets` are the app's own pool lookups
* (`content/pool.ts`'s `CARDS_BY_ID`/`POOL_ENCOUNTER_SETS`) — this module
* reads them rather than importing `@mc/content`'s raw data itself, so a test
* can hand it a small fixture pool.
*/
function scenarioDetailOf(scenario, cardsById, encounterSets, lang = "en") {
	const sets = new Map(encounterSets.map((set) => [set.id, set]));
	const villain = cardsById.get(scenario.villainCardId);
	if (!villain || villain.type !== "villain") throw new Error(`scenario ${scenario.id} villain ${scenario.villainCardId} not found`);
	const side = villain.sides.find((s) => s.side === (villain.startingSide ?? "A")) ?? villain.sides[0];
	const stages = side.stages.map((stage) => ({
		stageNumber: stage.stageNumber,
		stageLabel: stage.stageLabel ?? null,
		hp: stage.hp,
		atk: stage.atk,
		sch: stage.sch
	}));
	const mainScheme = cardsById.get(scenario.mainSchemeCardId);
	if (!mainScheme || mainScheme.type !== "main_scheme") throw new Error(`scenario ${scenario.id} main scheme ${scenario.mainSchemeCardId} not found`);
	const firstStage = mainScheme.stages[0];
	const otherVillainNames = (scenario.multipleVillains?.villains ?? []).map((v) => v.villainCardId).filter((id) => id !== scenario.villainCardId).map((id) => cardsById.get(id)?.name ?? id);
	const setNames = new Map(encounterSets.map((set) => [set.id, set.name]));
	const randomLabel = randomVillainLabel(scenario, cardsById, setNames, lang);
	const villainIsRandom = hasRandomVillain(scenario);
	const villainName = randomLabel ?? side.name;
	const displayName = villainIsRandom ? villainName : otherVillainNames.length === 1 ? `${side.name} / ${otherVillainNames[0]}` : otherVillainNames.length > 1 ? scenario.name : side.name;
	const norm = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
	const byCard = scenario.villainOptions?.keyedBy === "card";
	const sameName = norm(scenario.name).includes(norm(side.name)) || norm(side.name).includes(norm(scenario.name));
	const titledByScenario = otherVillainNames.length === 0 && (villainIsRandom || !sameName);
	return {
		scenarioName: scenario.name,
		packCode: scenario.packCode,
		villainName,
		foeWord: foeWord(scenario, {
			cardsById,
			lang
		}),
		villainIsRandom,
		displayName,
		tileTitle: titledByScenario ? scenario.name : displayName,
		titledByScenario,
		villainCardId: scenario.villainCardId,
		villainChoices: byCard ? [] : (scenario.villainOptions?.options ?? []).map((o) => setName(o.villainSetId, sets)),
		villainPool: byCard && scenario.villainOptions ? {
			name: setName(scenario.villainOptions.defaultSetId, sets),
			count: scenario.villainOptions.options.length,
			setAside: scenario.villainOptions.chosenVillain === "setAside"
		} : null,
		otherVillainNames,
		mainSchemeName: mainScheme.name,
		startingThreat: firstStage.startingThreat,
		startingAcceleration: firstStage.acceleration,
		stages,
		fixedEncounterSetNames: scenario.encounterSetIds.filter((id) => id !== scenario.villainOptions?.defaultSetId).map((id) => setName(id, sets)),
		recommendedModularSetNames: scenario.recommendedModularSetIds.map((id) => setName(id, sets)),
		modularSummary: pooledModularSummary(scenario),
		modularShortSummary: pooledModularShortSummary(scenario),
		modularSetCount: scenario.modularSetCount ?? 1,
		villainStagesStandard: scenario.villainStages.standard,
		villainStagesExpert: scenario.villainStages.expert
	};
}
/** Scenario select's "Encounter sets" stat cell: the villain's set and the modular sets, short enough for one line. */
function encounterSetsCellText(detail) {
	const modular = detail.modularShortSummary ?? detail.modularSummary ?? detail.recommendedModularSetNames[0] ?? "";
	return `${detail.villainChoices.length > 0 ? t("scenario.yourVillainsSet") : detail.displayName} · ${modular}`.toUpperCase();
}
var SHELF_ROMAN = [
	"",
	"I",
	"II",
	"III",
	"IV",
	"V",
	"VI"
];
var shelfRoman = (n) => SHELF_ROMAN[n] ?? String(n);
/**
* The scenario shelf card's second line under its title: "Stages I–III · Masters of Evil", or "Stage I · …" for a
* one-stage villain. A tile titled with the scenario's name (`ScenarioDetail.tileTitle`) leads with the villain
* instead: "Avalanche · Stage I · Mystique".
*/
function shelfSubtitleOf(detail) {
	const first = detail.stages[0]?.stageNumber ?? 1;
	const last = detail.stages[detail.stages.length - 1]?.stageNumber ?? first;
	const stages = last > first ? t("scenario.stagesRange", {
		first: shelfRoman(first),
		last: shelfRoman(last)
	}) : t("scenario.stageOne", { first: shelfRoman(first) });
	const setName = detail.modularSummary ? detail.fixedEncounterSetNames[0] ?? "" : detail.recommendedModularSetNames[0] ?? detail.fixedEncounterSetNames[0] ?? "";
	const line = setName ? `${stages} · ${setName}` : stages;
	if (detail.villainIsRandom) return t("scenario.villainRandom", { villain: detail.villainName });
	if (detail.villainChoices.length > 0) return t("scenario.choiceOf", {
		count: detail.villainChoices.length,
		line
	});
	return detail.titledByScenario ? `${detail.villainName} · ${line}` : line;
}
/**
* A locked scenario tile's caption: the gate in few words (`Unlocks.scenarioLockShort`: "Finish Age of Apocalypse"),
* then the champion-point way in: "Finish Age of Apocalypse · or 100 pts". It wraps on the tile, never cut.
*/
function lockCaptionOf(short, cost) {
	return t("unlock.captionOrPts", {
		short,
		cost
	});
}
// src/view/room-table-plan.ts
/**
* The table plan a room host publishes so everyone in the lobby sees what they are up against: the kept setup draft as
* ids only (each client names and draws them from its own content). `modularSetIds` is the resolved list: a draft that
* leaves it `null` means the scenario's recommended sets. A client that cannot resolve an id shows the id.
*/
function tablePlanOf(draft, scenario) {
	const sets = (draft.modularSetIds ?? scenario?.recommendedModularSetIds ?? []).map((id) => id);
	return {
		scenarioId: draft.scenarioId,
		modularSetIds: sets.filter((id) => id.length > 0 && id.length <= 64).slice(0, 8),
		difficulty: draft.difficulty,
		...draft.heroicLevel ? { heroicLevel: draft.heroicLevel } : {},
		...draft.skirmish ? { skirmish: true } : {}
	};
}
var cached = null;
/** `planPictures`, remembered for the last plan and content: the lobby redraws often and the plan seldom changes. */
function planPicturesCached(plan, content) {
	const key = JSON.stringify(plan);
	if (cached && cached.key === key && cached.content.cards === content.cards && cached.content.scenarios === content.scenarios && cached.content.encounterSets === content.encounterSets) return cached.value;
	const value = planPictures(plan, content);
	cached = {
		key,
		content,
		value
	};
	return value;
}
/** The pictures and names for a plan, from this client's own content. Unknown ids fall back to the id and no picture. */
function planPictures(plan, content) {
	const scenario = content.scenarios.find((s) => s.id === plan.scenarioId);
	let villain = {
		key: "villain",
		name: plan.scenarioId,
		artUrl: null,
		cardId: null
	};
	if (scenario) {
		const name = scenarioDetailOf(scenario, content.cards, content.encounterSets).displayName;
		const villainId = scenario.villainCardId;
		const unknown = hasRandomChosenVillain(scenario);
		villain = {
			key: "villain",
			name,
			artUrl: unknown ? CARD_BACKS.encounter.url : villainArtFor(ART_CATALOG, plan.scenarioId, () => 0)?.url ?? artFor(content.cards.get(villainId), {
				kind: "villainStage",
				sideIndex: 0,
				stageIndex: 0
			})?.url ?? null,
			cardId: unknown ? null : villainId
		};
	}
	const bySet = cardsBySet(content.cards);
	const sets = plan.modularSetIds.map((id) => {
		const name = content.encounterSets.find((set) => set.id === id)?.name ?? id;
		const face = setFacesOf(bySet.get(id) ?? [], 1)[0];
		if (!face) return {
			key: `set:${id}`,
			name,
			artUrl: null,
			cardId: null
		};
		return {
			key: `set:${id}`,
			name,
			artUrl: artFor(content.cards.get(face.cardId), face.face)?.url ?? null,
			cardId: face.cardId,
			face: face.face
		};
	});
	return {
		villain,
		sets
	};
}
// src/view/undo.ts
/** The commands that start a move of the hero's own; `resolveChoice`s after one belong to it. */
var MOVE_COMMAND_TYPES = /* @__PURE__ */ new Set([
	"playCard",
	"useAbility",
	"basicAttack",
	"basicThwart",
	"basicRecover",
	"changeForm"
]);
/** Events that mark a turn, step or round boundary: a move that carries one belongs to no single turn. */
var BOUNDARY_EVENT_TYPES = /* @__PURE__ */ new Set([
	"turnStarted",
	"turnEnded",
	"stepChanged",
	"roundStarted"
]);
var ALLOWED = "allowed";
var STOPS = "stops";
/** Allowed or stopping by the event's own payload: `eventStopsUndo` reads it. */
var CHECKED = "checked";
/**
* Every engine event type, classified. `allowed`: reveals nothing a table didn't already see and spends no
* randomness. `stops`: draws, reveals, looks at, deals or shuffles, belongs to another seat, the encounter or the
* villain phase, or is setup/campaign/scenario bookkeeping a hero's move has no business producing. `checked`: see
* `eventStopsUndo`. Typed over the whole union, so a new event type fails the typecheck here; `undo.events.test.ts`
* also fails on it, for a run without the typecheck. When unsure, `stops`.
*/
var UNDO_EVENT_VERDICTS = {
	abilityIgnored: [ALLOWED, "rules bookkeeping, nothing hidden"],
	abilityNotOffered: [ALLOWED, "rules bookkeeping, nothing hidden"],
	abilityResolved: [ALLOWED, "rules bookkeeping, nothing hidden"],
	abilityUseRecorded: [ALLOWED, "rules bookkeeping, nothing hidden"],
	accelerationTokenAdded: [ALLOWED, "counters, face up"],
	accelerationTokenRedirected: [ALLOWED, "counters, face up"],
	accusationMade: [STOPS, "a hidden accusation"],
	activationAwaitsAbility: [ALLOWED, "combat, all face up"],
	activationCancelled: [STOPS, "boost cards are the encounter's"],
	activationBlocked: [ALLOWED, "rules bookkeeping, nothing hidden"],
	activationSkipped: [ALLOWED, "rules bookkeeping, nothing hidden"],
	activeVillainChanged: [ALLOWED, "table state, face up"],
	activeTeamChanged: [STOPS, "a team phase boundary"],
	additionalAttackCostNotPaid: [ALLOWED, "cost bookkeeping"],
	additionalAttackCostPaid: [ALLOWED, "cost bookkeeping"],
	additionalFormChanged: [ALLOWED, "cost bookkeeping"],
	additionalMulligansGranted: [STOPS, "setup"],
	additionalPowerCostAsked: [ALLOWED, "cost bookkeeping"],
	additionalPowerCostNotPaid: [ALLOWED, "cost bookkeeping"],
	additionalPowerCostPaid: [ALLOWED, "cost bookkeeping"],
	attackAwaitsAbility: [ALLOWED, "combat, all face up"],
	attackResolved: [ALLOWED, "combat, all face up"],
	attackResumed: [ALLOWED, "combat, all face up"],
	attackRetargeted: [ALLOWED, "combat, all face up"],
	attackTargetSkipped: [ALLOWED, "combat, all face up"],
	basicPowerInstructed: [ALLOWED, "combat, all face up"],
	basicPowerNotMade: [ALLOWED, "combat, all face up"],
	boostCancelled: [STOPS, "boost cards are the encounter's"],
	boostCardDealt: [STOPS, "a boost card dealt"],
	boostCardFlipped: [STOPS, "a boost card turned up"],
	characterBoostCardFlipped: [STOPS, "a boost card turned up"],
	boostCardMoved: [STOPS, "boost cards are the encounter's"],
	boostIgnored: [STOPS, "boost cards are the encounter's"],
	boostIconsMultiplied: [STOPS, "boost cards are the encounter's"],
	boostIconsCounted: [STOPS, "a card the encounter deck just gave up"],
	boostWithheld: [STOPS, "boost cards are the encounter's"],
	campaignCardRemoved: [STOPS, "campaign bookkeeping"],
	campaignInstructionResolved: [STOPS, "campaign bookkeeping"],
	campaignLogRead: [STOPS, "campaign bookkeeping"],
	campaignLogWritten: [STOPS, "campaign bookkeeping"],
	cardAddedFromCollection: [STOPS, "a card from outside the game"],
	cardDetached: [ALLOWED, "the hero's own visible play"],
	cardDiscardedFromDeck: [STOPS, "a card off a deck is now known"],
	cardDiscardedFromEncounterDeck: [STOPS, "a card off the encounter deck is now known"],
	cardDiscardedFromHand: [CHECKED, "the mover's own hand only"],
	cardDiscardedFromPlay: [ALLOWED, "the hero's own visible play"],
	cardDrawn: [STOPS, "a draw"],
	cardExhausted: [ALLOWED, "the hero's own visible play"],
	cardEnteredOnOtherFace: [STOPS, "turns a hidden face up"],
	cardFlipped: [STOPS, "turns a hidden face up"],
	cardFlippedToOtherFace: [STOPS, "turns a hidden face up"],
	cardFound: [STOPS, "the result of a search"],
	cardMoved: [CHECKED, "stops when the card came from a hidden zone"],
	cardNotTucked: [ALLOWED, "the hero's own visible play"],
	cardPlayed: [ALLOWED, "the hero's own visible play"],
	cardPutIntoPlayFacedown: [STOPS, "a facedown card"],
	cardReadied: [ALLOWED, "the hero's own visible play"],
	cardTurnedFacedown: [STOPS, "turns a card facedown"],
	cardTurnedFaceup: [STOPS, "a card turned up"],
	cardTypeChosen: [ALLOWED, "the hero's own visible play"],
	cardsLookedAt: [STOPS, "cards were looked at"],
	cardsPaired: [ALLOWED, "table state, face up"],
	cardsRearranged: [STOPS, "a deck was reordered after a look"],
	cardsSetAside: [STOPS, "cards leave for out of play"],
	setAsideRedirected: [STOPS, "a set-aside card goes to a scenario area instead, out of play"],
	cardsSwapped: [STOPS, "cards swapped after a look or reveal"],
	characterDefeated: [ALLOWED, "combat, all face up"],
	choiceFoundNothing: [CHECKED, "a target in play found none; a card choice may have read a hand"],
	choiceRequested: [CHECKED, "stops when the prompt looks through a deck"],
	choiceResolved: [ALLOWED, "a choice among public options"],
	consequentialDamageModified: [ALLOWED, "damage and healing, face up"],
	controlReleased: [ALLOWED, "the hero's own visible play"],
	controllerChanged: [ALLOWED, "the hero's own visible play"],
	costDamageSettled: [ALLOWED, "damage and healing, face up"],
	costPartPaidBy: [STOPS, "another seat pays part of the cost"],
	counterAdded: [ALLOWED, "counters, face up"],
	counterRemoved: [ALLOWED, "counters, face up"],
	countersMoved: [ALLOWED, "counters, face up"],
	countersNotPlaced: [ALLOWED, "counters, face up"],
	damageAboveCapRemoved: [ALLOWED, "damage and healing, face up"],
	damageBeyondZeroLost: [ALLOWED, "damage and healing, face up"],
	damageCapped: [ALLOWED, "damage and healing, face up"],
	damageNotDealt: [ALLOWED, "damage and healing, face up"],
	damageDealt: [ALLOWED, "damage and healing, face up"],
	damageDoubled: [ALLOWED, "damage and healing, face up"],
	damageHealed: [ALLOWED, "damage and healing, face up"],
	tokensDiscarded: [ALLOWED, "damage and threat tokens discarded, face up"],
	damageIncreased: [ALLOWED, "damage and healing, face up"],
	damageReduced: [ALLOWED, "damage and healing, face up"],
	damagePlaced: [ALLOWED, "damage and healing, face up"],
	damagePoolResolved: [ALLOWED, "damage and healing, face up"],
	damagePrevented: [ALLOWED, "damage and healing, face up"],
	deckDiscardCostSettled: [STOPS, "a deck's top card was discarded"],
	deckDiscardNotCounted: [STOPS, "a deck's top card was discarded"],
	deckDiscardStillCounted: [STOPS, "a deck's top card was discarded"],
	deckShuffled: [STOPS, "a shuffle spends the RNG"],
	deckStacked: [STOPS, "setup stacking"],
	deckTopHidden: [STOPS, "a deck top shown, then hidden"],
	deckTopShown: [STOPS, "a deck top shown"],
	defeatProtectionEnded: [ALLOWED, "rules bookkeeping, nothing hidden"],
	defenderDeclared: [ALLOWED, "combat, all face up"],
	defenderLeftPlay: [ALLOWED, "combat, all face up"],
	defenseDeclined: [ALLOWED, "combat, all face up"],
	discardRefused: [ALLOWED, "rules bookkeeping, nothing hidden"],
	drawnObligationPlaced: [STOPS, "an obligation dealt from the deck"],
	encounterCardDealt: [ALLOWED, "names why: the cardMoved beside it is the deal"],
	encounterCardPassed: [STOPS, "an encounter card dealt to a player"],
	encounterCardRevealed: [STOPS, "an encounter card revealed"],
	encounterDiscardCostSettled: [STOPS, "encounter deck cards discarded"],
	encounterLookCostSettled: [STOPS, "the encounter deck was looked at"],
	encounterSetAutoIncluded: [STOPS, "setup"],
	encounterTopHidden: [STOPS, "the encounter top shown, then hidden"],
	encounterTopShown: [STOPS, "the encounter top shown"],
	enemyActivated: [STOPS, "the villain side acts"],
	enemyAttackCostSettled: [ALLOWED, "combat, all face up"],
	enemyAttackedEnemy: [ALLOWED, "combat, all face up"],
	engagementRotated: [ALLOWED, "table state, face up"],
	excessDamageAsThreat: [ALLOWED, "damage and healing, face up"],
	factReported: [ALLOWED, "table state, face up"],
	firstPlayerChanged: [ALLOWED, "table state, face up"],
	flipBlocked: [ALLOWED, "rules bookkeeping, nothing hidden"],
	forcedActionsRequired: [ALLOWED, "rules bookkeeping, nothing hidden"],
	formChangeCostAsked: [ALLOWED, "cost bookkeeping"],
	formChangeCostSettled: [ALLOWED, "cost bookkeeping"],
	formChanged: [ALLOWED, "cost bookkeeping"],
	framePopped: [ALLOWED, "rules bookkeeping, nothing hidden"],
	framePushed: [ALLOWED, "rules bookkeeping, nothing hidden"],
	gameAreaCreated: [STOPS, "setup"],
	gameAreaJoined: [STOPS, "setup"],
	gameCreated: [STOPS, "setup"],
	gameEnded: [STOPS, "the game ended"],
	groupChosen: [ALLOWED, "a choice among public options"],
	handRefilled: [ALLOWED, "rules bookkeeping, nothing hidden"],
	healBlocked: [ALLOWED, "damage and healing, face up"],
	hiddenPileCardsGained: [STOPS, "a hidden pile changed"],
	hiddenPileRevealed: [STOPS, "a hidden pile revealed"],
	hiddenPilesDealt: [STOPS, "hidden piles dealt"],
	hitPointsFell: [ALLOWED, "damage and healing, face up"],
	hitPointsSet: [ALLOWED, "damage and healing, face up"],
	identitySwapped: [ALLOWED, "a form change, face up"],
	interruptConditionLapsed: [ALLOWED, "rules bookkeeping, nothing hidden"],
	interruptsPreempted: [ALLOWED, "rules bookkeeping, nothing hidden"],
	keywordResolved: [ALLOWED, "rules bookkeeping, nothing hidden"],
	lastingEffectAdded: [ALLOWED, "rules bookkeeping, nothing hidden"],
	lastingEffectEnded: [ALLOWED, "rules bookkeeping, nothing hidden"],
	lastingEffectRetimed: [ALLOWED, "rules bookkeeping, nothing hidden"],
	leavePlayBlocked: [ALLOWED, "rules bookkeeping, nothing hidden"],
	linkedCardsSetAside: [STOPS, "cards leave for out of play"],
	mainSchemeAdvanced: [STOPS, "the villain phase"],
	manualAdjustment: [STOPS, "a manual adjustment (Pause ▸ Manual adjust, issue #791)"],
	mainSchemeCompleted: [STOPS, "the scheme ended the game"],
	mainSchemeFlippedToOtherFace: [STOPS, "turns a hidden face up"],
	mainSchemeStageRemoved: [STOPS, "scheme stages changed"],
	mainSchemeSwapped: [STOPS, "a main scheme changed"],
	mainSchemeStageRevealed: [STOPS, "a stage revealed"],
	mainSchemeStageToVictoryDisplay: [STOPS, "scheme stages changed"],
	mainSchemeStagesChosen: [STOPS, "scheme stages changed"],
	mainSchemesChosen: [STOPS, "a random pick spends the RNG"],
	mainSchemeStagesShuffled: [STOPS, "a shuffle spends the RNG"],
	minionHeld: [ALLOWED, "table state, face up"],
	moleIdentified: [STOPS, "a hidden identity revealed"],
	momentRaised: [ALLOWED, "table state, face up"],
	numberChosen: [ALLOWED, "a choice among public options"],
	optionChosen: [ALLOWED, "a choice among public options"],
	overkillSpilled: [ALLOWED, "combat, all face up"],
	ownershipChanged: [ALLOWED, "the hero's own visible play"],
	paidResourcesChosen: [ALLOWED, "cost bookkeeping"],
	paymentCommitted: [ALLOWED, "cost bookkeeping: each card spent logs its own discard, which is checked"],
	spentCardDoubled: [ALLOWED, "cost bookkeeping, the doubled card is spent faceup"],
	permanentAttachmentRehosted: [ALLOWED, "the hero's own visible play"],
	playCostReduced: [ALLOWED, "cost bookkeeping"],
	playDestinationSet: [ALLOWED, "the hero's own visible play"],
	playNoted: [ALLOWED, "the hero's own visible play"],
	playedEventReturned: [ALLOWED, "the hero's own visible play"],
	playedUpgradeHasNoHost: [ALLOWED, "the hero's own visible play"],
	playerAttackEnded: [ALLOWED, "combat, all face up"],
	playerAttackRetargeted: [ALLOWED, "combat, all face up"],
	playerDeckReset: [STOPS, "a deck reset shuffles"],
	playerEliminated: [STOPS, "a seat is out"],
	playerSatOut: [STOPS, "a seat is out"],
	playerSideSchemeLimitDiscard: [STOPS, "the encounter's rule"],
	playerThwartEnded: [ALLOWED, "the hero's own visible play"],
	podEffectRequested: [ALLOWED, "rules bookkeeping, nothing hidden"],
	preThenUnresolved: [ALLOWED, "rules bookkeeping, nothing hidden"],
	putIntoPlayRefused: [ALLOWED, "the hero's own visible play"],
	readyCardsCostSettled: [ALLOWED, "cost bookkeeping"],
	readyCostAsked: [ALLOWED, "cost bookkeeping"],
	resolveAbilityCostSettled: [ALLOWED, "cost bookkeeping"],
	resourceAbilityEffects: [ALLOWED, "resources, face up"],
	resourcesGenerated: [ALLOWED, "resources, face up"],
	retaliateIgnoredByRanged: [ALLOWED, "rules bookkeeping, nothing hidden"],
	returnedToSeparateDeck: [STOPS, "a deck changed"],
	revealCancelled: [STOPS, "a reveal happened"],
	revealReplaced: [STOPS, "a reveal happened"],
	revealedCardDiscarded: [STOPS, "a revealed card discarded"],
	revealedInPlay: [STOPS, "a revealed card in play"],
	reversesHidden: [STOPS, "hidden reverses shuffled"],
	roundStarted: [STOPS, "a round boundary"],
	teamsFormed: [STOPS, "setup"],
	teamResultRecorded: [STOPS, "a competitive result is in"],
	scenarioDeckClosed: [STOPS, "a scenario deck changed"],
	scenarioDeckReset: [STOPS, "a scenario deck shuffled"],
	scenarioDeckTopEnteredPlay: [STOPS, "a scenario deck top revealed"],
	scenarioDeckTopLeft: [STOPS, "a scenario deck changed"],
	scenarioPlayAreaCreated: [STOPS, "setup"],
	scenarioPlayAreaEntered: [STOPS, "a scenario area entered"],
	scenarioSetupInstructionResolved: [STOPS, "setup"],
	schemeDefeated: [ALLOWED, "threat changes, face up"],
	schemeResolved: [STOPS, "the villain phase"],
	searchFoundNothing: [STOPS, "a search looked through a deck"],
	separateDeckReset: [STOPS, "a deck reset shuffles"],
	separatedCardFlipped: [STOPS, "turns a hidden face up"],
	setAsideModularSetShuffledIn: [STOPS, "a shuffle spends the RNG"],
	setupOptionApplied: [STOPS, "setup"],
	sharedEventEmitted: [STOPS, "another group's table"],
	sharedResultApplied: [STOPS, "another group's table"],
	podEventEmitted: [STOPS, "a word sent to another group's table"],
	podInboundReceived: [STOPS, "another group's table"],
	podInboundApplied: [STOPS, "another group's table"],
	remoteStandIn: [STOPS, "a power made on another group's card"],
	remotePowerSettled: [STOPS, "another group's table"],
	podWaitReleased: [STOPS, "a wait for another group's table"],
	sharedStateChanged: [STOPS, "another group's table"],
	startingHandCreditApplied: [STOPS, "setup"],
	startingHandCredited: [STOPS, "setup"],
	statusGiven: [ALLOWED, "rules bookkeeping, nothing hidden"],
	statusRemoved: [ALLOWED, "rules bookkeeping, nothing hidden"],
	stepChanged: [STOPS, "a step boundary"],
	surgeGranted: [STOPS, "encounter surge"],
	surgeTriggered: [STOPS, "encounter surge"],
	swapRefused: [ALLOWED, "a form change, face up"],
	targetChosen: [ALLOWED, "a choice among public options"],
	thenSkipped: [ALLOWED, "rules bookkeeping, nothing hidden"],
	threatCostSettled: [ALLOWED, "threat changes, face up"],
	threatPlaced: [ALLOWED, "threat changes, face up"],
	threatPrevented: [ALLOWED, "threat changes, face up"],
	threatRemovalBlocked: [ALLOWED, "threat changes, face up"],
	threatRemoved: [ALLOWED, "threat changes, face up"],
	thwartCostAsked: [ALLOWED, "threat changes, face up"],
	thwartCostSettled: [ALLOWED, "threat changes, face up"],
	thwartModified: [ALLOWED, "threat changes, face up"],
	treatedAsChanged: [ALLOWED, "the hero's own visible play"],
	triggerEvent: [ALLOWED, "rules bookkeeping, nothing hidden"],
	tuckedCardSpent: [ALLOWED, "the hero's own visible play"],
	turnEnded: [STOPS, "a turn boundary"],
	turnStarted: [STOPS, "a turn boundary"],
	uniqueEntryBlocked: [ALLOWED, "the hero's own visible play"],
	villainAdded: [STOPS, "the villain changed"],
	villainFlipped: [STOPS, "the villain flipped"],
	villainSideSet: [STOPS, "a random pick spends the RNG"],
	villainPhaseSkipped: [STOPS, "a round boundary"],
	villainRemoved: [STOPS, "the villain changed"],
	villainReplaced: [STOPS, "the villain changed"],
	villainRowSet: [STOPS, "the villain changed"],
	villainSetAside: [STOPS, "the villain changed"],
	villainStageAdvanced: [STOPS, "the villain changed"],
	villainStageRevealed: [STOPS, "a stage revealed"],
	vulnerableDiscarded: [ALLOWED, "visible, deterministic bookkeeping"],
	wildTypesDeclared: [ALLOWED, "a choice among public options"],
	windowOpened: [ALLOWED, "rules bookkeeping, nothing hidden"]
};
/** Where a card can come from without anyone learning something by seeing it move (its own hand aside). */
var OPEN_ZONE_KINDS = /* @__PURE__ */ new Set([
	"playArea",
	"discard",
	"resolving",
	"identity",
	"tucked",
	"encounterDiscard",
	"separateDiscard",
	"scenarioDiscard",
	"scenarioPlayArea",
	"villainArea",
	"attachment",
	"victoryDisplay"
]);
/** `PendingChoice.prompt.kind`s that exist to look at or search through a deck's hidden order. */
var DECK_LOOKING_PROMPT_KINDS = /* @__PURE__ */ new Set([
	"chooseCards",
	"lookAt",
	"chooseBottomCards",
	"orderCards"
]);
/** Whether `event`, in a move made by `mover`, stops Undo. */
function eventStopsUndo(event, mover) {
	const verdict = UNDO_EVENT_VERDICTS[event.type]?.[0];
	if (verdict === ALLOWED) return false;
	if (verdict !== CHECKED) return true;
	switch (event.type) {
		case "cardMoved": return !(OPEN_ZONE_KINDS.has(event.from.kind) || event.from.kind === "hand" && event.from.playerId === mover);
		case "choiceRequested":
			if (event.choice.prompt.kind === "chooseCards" && event.choice.prompt.ownHand === true) return event.choice.playerId !== mover;
			return event.choice.playerId !== mover || DECK_LOOKING_PROMPT_KINDS.has(event.choice.prompt.kind);
		case "choiceFoundNothing": return event.choice !== "chooseTarget";
		case "cardDiscardedFromHand": return event.playerId !== mover;
		default: return true;
	}
}
/** Whether the engine's random number generator was used by this command. Unknown (no count recorded) is not. */
function usedRandomness(entry) {
	return entry.rngDraws !== void 0 && entry.rngDraws.after !== entry.rngDraws.before;
}
/**
* The one gate for rewinding a span of trail entries, shared by Undo (`undoOf`) and Back out (`backOutTargetOf`):
* safe only if the generator was not used by any entry and every event of every entry passes `eventStopsUndo` for
* `mover`. Keeping one rule means a reveal or random pick can't be escaped through whichever button is looser.
*/
function isSafeToRewind(span, mover) {
	return !span.some((entry) => usedRandomness(entry) || entry.events.some((event) => eventStopsUndo(event, mover)));
}
/** Says why nothing earlier can be undone, the reason the disabled Undo button shows. */
var UNDO_REASONS = {
	nothing: "Nothing to undo this turn",
	revealed: "Can't undo: something was drawn, revealed or random",
	otherPlayer: "Can't undo another player's move",
	boundary: "Can't undo past the start of the turn",
	/** A payment, a choice of cost or target, a sheet: Escape / Cancel closes it, Undo waits. */
	selecting: "Finish or cancel what you're doing first"
};
/**
* Whether Undo applies right now for `perspectiveId`, and what it would rewind to. Null when the button has no
* business being offered at all: it isn't that player's turn, a choice is open (the choice sheet's own Back out
* covers that), or the game is over.
*/
function undoOf(trail, game, perspectiveId, rules = {}) {
	if (game.outcome || game.pendingChoice) return null;
	const { step } = game;
	if (step.phase !== "player" || step.kind !== "turn" || step.ended || step.activePlayerId !== perspectiveId) return null;
	let cursor = trail.length;
	if (cursor === 0) return {
		kind: "unavailable",
		reason: UNDO_REASONS.nothing
	};
	while (cursor > 0 && trail[cursor - 1].command.type === "resolveChoice") cursor -= 1;
	const start = cursor - 1;
	const opening = trail[start];
	const strict = (() => {
		if (!opening || !MOVE_COMMAND_TYPES.has(opening.command.type)) return {
			kind: "unavailable",
			reason: UNDO_REASONS.nothing
		};
		const move = trail.slice(start);
		if (move.some((entry) => entry.playerId !== perspectiveId)) return {
			kind: "unavailable",
			reason: UNDO_REASONS.otherPlayer
		};
		if (move.some((entry) => entry.events.some((event) => BOUNDARY_EVENT_TYPES.has(event.type)))) return {
			kind: "unavailable",
			reason: UNDO_REASONS.boundary
		};
		if (!isSafeToRewind(move, perspectiveId)) return {
			kind: "unavailable",
			reason: UNDO_REASONS.revealed
		};
		return {
			kind: "available",
			target: start,
			command: opening.command
		};
	})();
	if (strict.kind === "available" || !rules.pastReveals) return strict;
	let back = trail.length - 1;
	while (back >= 0 && !PAST_REVEALS_OPENINGS.has(trail[back].command.type)) back -= 1;
	const reached = trail[back];
	if (!reached) return strict;
	return {
		kind: "available",
		target: back,
		command: reached.command,
		revealed: true
	};
}
/** The commands that begin a move Undo past reveals can take back (`undoOf`). */
var PAST_REVEALS_OPENINGS = /* @__PURE__ */ new Set([
	...MOVE_COMMAND_TYPES,
	"endTurn",
	"adjust"
]);
/** What an undo took back, for the notice that follows it: "played Backflip", "attack", "change of form". */
function undoneSummary(command, cardName) {
	switch (command.type) {
		case "playCard":
		case "useAbility": return `${command.type === "playCard" ? "played" : "used"} ${cardName(command.cardInstanceId)}`;
		case "basicAttack": return "attack";
		case "basicThwart": return "thwart";
		case "basicRecover": return "recover";
		case "changeForm": return "change of form";
		case "endTurn": return "end turn";
		default: return "last move";
	}
}
/**
* Every point Undo could rewind to by pressing it again and again, newest first: the command count before each move
* `undoOf` would take back in turn, stopping where it would stop. The Pause log's "Jump to a moment" offers exactly
* these, so jumping back is pressing Undo several times at once and reaches nothing Undo couldn't.
*/
function undoTargetsOf(trail, game, perspectiveId, rules = {}) {
	return undoStepsOf(trail, game, perspectiveId, rules).map((step) => step.target);
}
/** `undoTargetsOf` with whether each step takes back a draw, reveal or random pick (`UndoOffer.revealed`). */
function undoStepsOf(trail, game, perspectiveId, rules = {}) {
	const steps = [];
	let rest = trail;
	for (;;) {
		const offer = undoOf(rest, game, perspectiveId, rules);
		if (offer?.kind !== "available") return steps;
		steps.push({
			target: offer.target,
			revealed: offer.revealed === true
		});
		rest = rest.slice(0, offer.target);
	}
}
// src/live/watch-open.ts
var defaultDeps = {
	syncUrl: syncServiceUrl(),
	open: async (roomId, syncUrl, table) => {
		const host = new ReplayHost(new WorkerReplayBackend());
		try {
			const name = appSession().settings.onlineName.trim();
			await host.watch(roomId, syncUrl, loadedPacks(), void 0, false, void 0, {
				...name ? { name } : {},
				...table ? { table } : {}
			});
			return host;
		} catch (cause) {
			host.dispose();
			throw cause;
		}
	},
	packsPending: startupPacksPending,
	packsLoaded: startupPacksLoaded
};
/** What to tell the player when a live game could not be opened. */
function watchFailureKey(cause) {
	if (cause instanceof ReplayOpenError && cause.code === "missing") return "watch.link.gone";
	if (cause instanceof ReplayOpenError && cause.code === "full") return "watch.link.full";
	return replayErrorKey(cause);
}
/**
* Joins room `id` (`"invalid"`: the link named none; `<roomId>.<table>` names an Epic room's table) and opens its game. Never throws. The game's packs are the
* viewer's installed ones, so the installed packs are waited for first (`onLoadingMods` says the screen is waiting).
*/
async function loadLiveWatch(id, deps = defaultDeps, onLoadingMods = () => void 0) {
	const target = id === "invalid" ? null : parseWatchTarget(id);
	if (!target) return {
		ok: false,
		message: "replay.link.invalid"
	};
	if (!deps.syncUrl) return {
		ok: false,
		message: "replay.link.offline"
	};
	if (deps.packsPending()) {
		onLoadingMods();
		await deps.packsLoaded();
	}
	try {
		const table = target.table === "t1" ? void 0 : target.table;
		return {
			ok: true,
			host: await deps.open(target.roomId, deps.syncUrl, table)
		};
	} catch (cause) {
		return {
			ok: false,
			message: watchFailureKey(cause)
		};
	}
}
// src/platform/room-play-binding.ts
var RoomPlayBindings = class {
	#current = null;
	get current() {
		return this.#current;
	}
	/**
	* Called with the tracker before and after each room state. Another game (another room or table, or a confirmed game
	* key that changed) drops the binding, so the next game binds to its own save; the same game, a provisional key
	* promoted to its confirmed one included, keeps it. A finished game (no tracker after) keeps it for its last write,
	* until `release`.
	*/
	advance(previous, next) {
		if (next === null) return;
		if (previous === null || previous.roomId !== next.roomId || previous.table !== next.table || previous.confirmed && previous.gameKey !== next.gameKey) this.#current = null;
	}
	/** The binding for a record of room `roomId`, made from `sample` (the session as it is now) when none is held yet. */
	resolve(roomId, table, sample, gid = null) {
		const held = this.#current;
		if (held) {
			if (held.roomId !== roomId || held.table !== table) return null;
			if (held.gid !== null && gid !== held.gid) return null;
			if (held.gid === null && gid !== null) this.#current = {
				...held,
				gid
			};
			return this.#current;
		}
		const now = sample();
		if (now.gameId === null) return null;
		this.#current = {
			roomId,
			table,
			gameId: now.gameId,
			owner: now.owner,
			gid
		};
		return this.#current;
	}
	release() {
		this.#current = null;
	}
};
// src/live/room-play-tracker.ts
var NOTHING = {
	tracker: null,
	progress: null,
	finished: null
};
/** Seats of the table this device plays at (all of them outside Epic Multiplayer). */
function seatsOfMyTable(state) {
	const table = state.epic?.tables.find((t) => t.id === state.epic?.myTable);
	if (!table) return state.seats;
	return state.seats.filter((s) => table.seats.includes(s.id));
}
var isGone = (seat) => seat.holder !== null && (seat.away || !seat.holderConnected);
function seenOf(seats) {
	const seen = {};
	for (const seat of seats) if (seat.player !== null) seen[seat.player] = {
		holder: seat.holder,
		gone: isGone(seat)
	};
	return seen;
}
/**
* Does this device run the game in its own session? The room host of a standard or competitive game, and in Epic
* Multiplayer each table host (a guest of the room, but it runs its table's game, #909).
*/
var runsGame = (state) => state.role === "host" || state.role === "guest" && (state.epic?.hostsTable ?? null) !== null;
/** Does this device act for the seat's player (it holds it, or it runs the game and has taken it over)? */
var isMine = (state, seat) => seat.player !== null && (seat.mine || runsGame(state) && seat.takenOver);
/**
* The game's identity: room, table and the table's persisted admission id (`gid`), which a lobby change (a seat
* handover) or a late join does not move and a rematch does. Until the room has told the gid, the lobby revision stands
* in (`current`, a key already made, is kept so it does not drift with the revision).
*/
function gameKeyOf(state, current) {
	if (state.gid !== null) return `${state.roomId}:${state.tableId ?? "main"}:${state.gid}`;
	return current ?? `${state.roomId}:${state.rev}`;
}
/**
* Folds what an earlier run of this same game persisted (`base`, same `gameKey`) into a record made after a reload:
* takeovers (and the seats they gave), friends, chat and the strict and cheats flags are kept, never dropped. Seats
* held at the end stay what this run saw; a base of another game (a rematch) is ignored.
*/
function mergeRoomPlay(base, record) {
	if (!base || base.gameKey !== record.gameKey || base.roomId !== record.roomId) return record;
	const tookOver = [...record.tookOver];
	for (const t of base.tookOver) if (!tookOver.some((x) => x.player === t.player)) tookOver.push(t);
	const mySeats = [.../* @__PURE__ */ new Set([...record.mySeats, ...base.tookOver.map((t) => t.player)])].sort();
	return {
		...record,
		mySeats,
		friends: [.../* @__PURE__ */ new Set([...base.friends, ...record.friends])],
		tookOver,
		chatSent: Math.max(base.chatSent, record.chatSent),
		strict: base.strict || record.strict,
		cheats: base.cheats || record.cheats
	};
}
function begin(state) {
	if (state.role !== "host" && state.role !== "guest") return null;
	if (state.roomId === null) return null;
	return refresh({
		role: runsGame(state) ? "host" : "guest",
		roomId: state.roomId,
		gameKey: gameKeyOf(state, null),
		confirmed: state.gid !== null,
		gid: state.gid,
		table: state.tableId ?? "main",
		mode: state.mode,
		held: [],
		taken: [],
		friends: [],
		tookOver: [],
		chatSent: 0,
		strict: false,
		cheats: false,
		seen: {}
	}, state, true);
}
function refresh(tracker, state, first = false) {
	const seats = seatsOfMyTable(state);
	const meId = state.me?.id ?? null;
	const held = [];
	const taken = [...tracker.taken];
	const tookOver = [...tracker.tookOver];
	const friends = [...tracker.friends];
	for (const seat of seats) {
		const player = seat.player;
		if (player === null) continue;
		const mine = isMine(state, seat);
		if (mine) held.push(player);
		const before = tracker.seen[player];
		if (mine && !first && before && !tracker.held.includes(player) && !taken.includes(player)) {
			const reason = before.holder === null ? "left" : before.gone ? "away" : null;
			if (reason) {
				taken.push(player);
				tookOver.push({
					player,
					reason
				});
			}
		}
		if (mine && first && seat.takenOver && runsGame(state) && !taken.includes(player)) {
			taken.push(player);
			tookOver.push({
				player,
				reason: "away"
			});
		}
		if (seat.holder !== null && seat.holder !== meId && seat.holderName && !friends.includes(seat.holderName)) friends.push(seat.holderName);
	}
	const epicTables = state.epic?.tables ?? [];
	const myTable = epicTables.find((t) => t.id === state.epic?.myTable);
	const pod = myTable ? state.epic?.pods.find((p) => p.id === myTable.pod) : void 0;
	const team = state.competitive?.myTeam ?? null;
	return {
		...tracker,
		gameKey: gameKeyOf(state, tracker.gameKey),
		confirmed: tracker.confirmed || state.gid !== null,
		gid: tracker.gid ?? state.gid,
		held,
		taken,
		friends,
		tookOver,
		strict: tracker.strict || state.settings?.playMode === "strict",
		cheats: tracker.cheats || state.settings?.cheats === true,
		...myTable ? { epic: {
			groupId: myTable.id,
			tables: pod?.tables.length ?? epicTables.length
		} } : {},
		...team !== null ? { competitive: {
			team,
			side: team
		} } : {},
		seen: seenOf(seats)
	};
}
/** The record of a tracked game, or null for a guest who held no seat (a watcher). A host with no seat still has one. */
function recordOf(tracker) {
	const mySeats = [.../* @__PURE__ */ new Set([...tracker.held, ...tracker.taken])].sort();
	if (mySeats.length === 0 && tracker.role !== "host") return null;
	return {
		role: tracker.role,
		roomId: tracker.roomId,
		gameKey: tracker.gameKey,
		...tracker.gid !== null ? { gid: tracker.gid } : {},
		mode: tracker.mode,
		mySeats,
		friends: tracker.friends,
		tookOver: tracker.tookOver,
		chatSent: tracker.chatSent,
		strict: tracker.strict,
		cheats: tracker.cheats,
		...tracker.epic ? { epic: tracker.epic } : {},
		...tracker.competitive ? { competitive: tracker.competitive } : {}
	};
}
/** Feeds the tracker a room state (each one `platform/room.ts` publishes). */
function trackRoomState(tracker, state) {
	if (!tracker) {
		if (!(state.started && !state.gameOver && (state.role === "host" || state.role === "guest"))) return NOTHING;
		const begun = begin(state);
		return {
			tracker: begun,
			progress: begun ? progressOf(begun) : null,
			finished: null
		};
	}
	if (state.role === "none" || state.roomId !== tracker.roomId || !state.started) return NOTHING;
	const table = state.tableId ?? "main";
	if (tracker.confirmed && (table !== tracker.table || state.gid !== null && gameKeyOf(state, null) !== tracker.gameKey)) {
		if (state.gameOver) return NOTHING;
		const begun = begin(state);
		return {
			tracker: begun,
			progress: begun ? progressOf(begun) : null,
			finished: null
		};
	}
	const next = refresh(tracker, state);
	if (state.gameOver) return {
		tracker: null,
		progress: null,
		finished: recordOf(next)
	};
	return {
		tracker: next,
		progress: progressOf(next),
		finished: null
	};
}
/** The record so far, only for a device that runs the game: a guest's finished row is written once, at the end. */
function progressOf(tracker) {
	return tracker.role === "host" ? recordOf(tracker) : null;
}
/** This device sent a chat line: counted while a game is being tracked. */
function trackChatSent(tracker) {
	return tracker ? {
		...tracker,
		chatSent: tracker.chatSent + 1
	} : tracker;
}
var BASE_DELAY_MS = 500;
var RoomPlayWriter = class {
	#deps;
	/** Games with a record not yet confirmed written, by game id; independent of each other. */
	#dirty = /* @__PURE__ */ new Map();
	/** What was last confirmed per game, kept after the job is clean so an identical state is not written again. */
	#settled = /* @__PURE__ */ new Map();
	constructor(deps) {
		this.#deps = deps;
	}
	/** True while any record has not been confirmed written. */
	get dirty() {
		return this.#dirty.size > 0;
	}
	/**
	* The latest record for `gameId` (only the same game's updates coalesce): written when confirmed, else retried.
	* False when refused for naming another host than the one that owns the game's pending record.
	*/
	submit(gameId, record, target) {
		let job = this.#dirty.get(gameId);
		if (job && target !== void 0 && job.target !== void 0 && target !== job.target) {
			console.warn(`room play of game ${gameId} refused: it is owned by another engine host`);
			return false;
		}
		if (!job) {
			const settled = this.#settled.get(gameId);
			job = {
				gameId,
				record,
				target,
				lastWritten: settled?.lastWritten ?? null,
				base: settled ? { record: settled.base } : null,
				inFlight: false,
				attempts: 0,
				timer: null,
				version: 0
			};
			this.#dirty.set(gameId, job);
		}
		job.record = record;
		if (job.target === void 0 && target !== void 0) job.target = target;
		job.version++;
		this.#cancelTimer(job);
		this.#pump(job);
		return true;
	}
	#cancelTimer(job) {
		if (job.timer === null) return;
		(this.#deps.clearTimer ?? ((h) => clearTimeout(h)))(job.timer);
		job.timer = null;
	}
	async #pump(job) {
		if (job.inFlight) return;
		job.inFlight = true;
		const version = job.version;
		const record = job.record;
		try {
			if (!job.base) job.base = { record: await this.#deps.load(job.gameId, job.target) };
			const merged = mergeRoomPlay(job.base.record, record);
			const key = JSON.stringify(merged);
			if (key !== job.lastWritten) {
				await this.#deps.write(job.gameId, merged, job.target);
				job.lastWritten = key;
				job.base = { record: merged };
			}
			this.#settled.set(job.gameId, {
				lastWritten: key,
				base: job.base.record
			});
			job.attempts = 0;
			if (job.version === version) {
				this.#cancelTimer(job);
				this.#dirty.delete(job.gameId);
			}
		} catch {
			this.#scheduleRetry(job);
		} finally {
			job.inFlight = false;
		}
		if (this.#dirty.get(job.gameId) === job && job.version !== version) this.#pump(job);
	}
	#scheduleRetry(job) {
		if (job.attempts >= 5 || job.timer !== null) return;
		const delay = BASE_DELAY_MS * 2 ** job.attempts;
		job.attempts++;
		job.timer = (this.#deps.setTimer ?? ((run, ms) => setTimeout(run, ms)))(() => {
			job.timer = null;
			this.#pump(job);
		}, delay);
	}
};
// src/live/epic-start.ts
/** The key of `LobbySettings.tableRules` that holds the optional time limit in minutes (display only, plan Q-D). */
var EPIC_TIME_LIMIT_KEY = "epicTimeLimitMinutes";
/** `tableRules` with the time limit set (every other rule kept); `null` clears it. */
function withEpicTimeLimit(tableRules, minutes) {
	const { [EPIC_TIME_LIMIT_KEY]: _old, ...rest } = { ...tableRules };
	return minutes === null ? rest : {
		...rest,
		[EPIC_TIME_LIMIT_KEY]: minutes
	};
}
/** FNV-1a over the table's id, mixed with the shared seed: the table's own seed, an unsigned 32-bit integer. */
function tableSeedOf(seed, table) {
	let hash = 2166136261 ^ seed >>> 0;
	for (let i = 0; i < table.length; i++) {
		hash ^= table.charCodeAt(i);
		hash = Math.imul(hash, 16777619) >>> 0;
	}
	return hash >>> 0;
}
/**
* Where `table` sits in the game: its pod's tables in the organizer's order (a table's id is its group's id), the number
* of groups and the number of players in the whole game (each lobby seat is one player). Null when the table or its pod
* is not in the lobby.
*/
function epicPlacementOf(state, table) {
	const mine = state.tables.find((t) => t.id === table);
	const pod = mine && state.pods.find((p) => p.id === mine.pod);
	if (!mine || !pod) return null;
	return {
		groupId: table,
		groupIdsInPod: pod.tables,
		groupsInGame: state.tables.length,
		playersInGame: state.tables.reduce((sum, t) => sum + t.seats.length, 0)
	};
}
/**
* The game this device starts for its table once the organizer has started the game: `config` (the table's heroes,
* decks and scenario, built as for a standard room) with this table's seed, its group's place in the pod and the room
* fields. Throws, in words, when the device cannot start a table now: it hosts none, the organizer has not started, or
* the heroes do not match the table's seats.
*/
function epicTableConfig(config, epic, room) {
	if (!epic?.hostsTable) throw new Error("this device hosts no table of the game");
	if (!epic.start) throw new Error("the organizer has not started the game");
	if (!room.roomId) throw new Error("not in a room");
	const table = epic.tables.find((t) => t.id === epic.hostsTable);
	if (!table) throw new Error("the table is not in the lobby");
	if (config.players.length !== table.seats.length) throw new Error(`the table has ${table.seats.length} seats but ${config.players.length} heroes were chosen`);
	const epicPlacement = epicPlacementOf(epic, table.id);
	if (!epicPlacement) throw new Error("the table's pod is not in the lobby");
	return {
		...config,
		seed: tableSeedOf(epic.start.seed, table.id),
		epic: epicPlacement,
		watchable: true,
		room: room.roomId,
		...room.playMode ? { roomPlayMode: room.playMode } : {},
		...room.cheats === true ? { roomCheats: true } : {}
	};
}
// src/live/room-deck-check-client.ts
/** The app's worker, or null where workers are unavailable. */
var spawnRoomDeckCheckWorker = () => {
	if (typeof Worker === "undefined") return null;
	try {
		return new Worker(new URL(
			/* @vite-ignore */
			"/assets/room-deck-check.worker-Ba2cdnvu.js",
			"" + import.meta.url
		), {
			type: "module",
			name: "mc-room-deck-check"
		});
	} catch {
		return null;
	}
};
/** How long the worker lives after its last answer. */
var ROOM_DECK_WORKER_IDLE_MS = 6e4;
/** How long one request may go unanswered before the worker is taken to be hung (big custom packs validate slowly). */
var ROOM_DECK_REQUEST_TIMEOUT_MS = 3e4;
var keyOf = (pack) => `${pack.id}@${pack.version}`;
var RoomDeckWorker = class {
	#factory;
	#idleMs;
	#requestMs;
	#timers = /* @__PURE__ */ new Map();
	#worker = null;
	/** Packs the live worker already holds. */
	#sent = /* @__PURE__ */ new Set();
	#pending = /* @__PURE__ */ new Map();
	#nextId = 0;
	#idle = null;
	constructor(factory = spawnRoomDeckCheckWorker, idleMs = ROOM_DECK_WORKER_IDLE_MS, requestMs = ROOM_DECK_REQUEST_TIMEOUT_MS) {
		this.#factory = factory;
		this.#idleMs = idleMs;
		this.#requestMs = requestMs;
	}
	#start() {
		if (this.#worker) return this.#worker;
		const worker = this.#factory();
		if (!worker) return null;
		worker.onmessage = (event) => {
			if (this.#worker !== worker) return;
			this.#settle(event.data.id);
			this.#pending.get(event.data.id)?.(event.data);
			this.#pending.delete(event.data.id);
			this.#armIdle();
		};
		worker.onerror = () => {
			if (this.#worker === worker) this.#fail();
		};
		this.#worker = worker;
		return worker;
	}
	#settle(id) {
		const timer = this.#timers.get(id);
		if (timer !== void 0) clearTimeout(timer);
		this.#timers.delete(id);
	}
	#fail() {
		for (const timer of this.#timers.values()) clearTimeout(timer);
		this.#timers.clear();
		const waiting = [...this.#pending.values()];
		this.#pending.clear();
		this.#end();
		for (const done of waiting) done(null);
	}
	#end() {
		if (this.#idle !== null) clearTimeout(this.#idle);
		this.#idle = null;
		this.#worker?.terminate();
		this.#worker = null;
		this.#sent = /* @__PURE__ */ new Set();
	}
	#armIdle() {
		if (this.#idle !== null) clearTimeout(this.#idle);
		this.#idle = setTimeout(() => {
			this.#idle = null;
			if (this.#pending.size === 0) this.#end();
		}, this.#idleMs);
	}
	/** Posts the packs the worker lacks (each crosses once). */
	#sync(worker, packs) {
		const fresh = packs.filter((pack) => !this.#sent.has(keyOf(pack)));
		if (fresh.length === 0) return;
		worker.postMessage({
			id: ++this.#nextId,
			op: "packs",
			packs: fresh
		});
		for (const pack of fresh) this.#sent.add(keyOf(pack));
	}
	#ask(worker, build) {
		if (this.#idle !== null) clearTimeout(this.#idle);
		this.#idle = null;
		return new Promise((resolve) => {
			const id = ++this.#nextId;
			this.#pending.set(id, resolve);
			this.#timers.set(id, setTimeout(() => this.#fail(), this.#requestMs));
			worker.postMessage(build(id));
		});
	}
	/**
	* A deck as the room carries it, built in the worker. `packs` are the loaded packs: only those the worker lacks are
	* sent. `too-large` is over the room's size cap, `failed` is no worker or a worker that failed.
	*/
	async deck(deck, heroName, packs) {
		const worker = this.#start();
		if (!worker) return {
			ok: false,
			reason: "failed"
		};
		this.#sync(worker, packs);
		const loaded = packs.map((pack) => ({
			id: pack.id,
			version: pack.version
		}));
		const answer = await this.#ask(worker, (id) => ({
			id,
			op: "deck",
			deck,
			heroName,
			loaded
		}));
		if (!answer || answer.op !== "deck" || answer.failed) return {
			ok: false,
			reason: "failed"
		};
		return answer.deck ? {
			ok: true,
			deck: answer.deck
		} : {
			ok: false,
			reason: "too-large"
		};
	}
	/**
	* Judges the decks in the worker; null when there is no worker or it failed. `loaded` are every pack on this device
	* (they take part by id and version); only `needed` (the allowed ones and what they require) are sent whole.
	*/
	async check(input, loaded, needed) {
		const worker = this.#start();
		if (!worker) return null;
		this.#sync(worker, needed);
		const keys = loaded.map((pack) => ({
			id: pack.id,
			version: pack.version
		}));
		const answer = await this.#ask(worker, (id) => ({
			id,
			op: "check",
			input,
			loaded: keys
		}));
		return answer && answer.op === "check" ? answer.verdicts : null;
	}
	/**
	* Starts the worker and sends it the packs ahead of a deck, so the first Pick does not wait for the worker to boot
	* (a phone takes seconds) or for the packs to cross. Nothing to answer; an idle worker still ends after its quiet minute.
	*/
	warm(packs) {
		const worker = this.#start();
		if (!worker) return;
		this.#sync(worker, packs);
		this.#armIdle();
	}
	/** The room is left: ends the worker now. */
	destroy() {
		this.#fail();
	}
};
// src/live/room-deck.ts
/** A room deck as a seat of the host's game: the same explicit list a saved deck becomes (`corePlayerFromDeck`). */
function playerOfRoomDeck(deck) {
	return {
		identityCardId: deck.hero,
		deck: deck.cards.flatMap(({ cardId, quantity }) => Array.from({ length: quantity }, () => cardId)),
		aspects: deck.aspects,
		deckName: deck.name,
		...deck.deckId ? { deckId: deck.deckId } : {}
	};
}
// src/live/room-start.ts
async function startRoomGame$1(base, deps) {
	const room = deps.state();
	if (room.role !== "host" && deps.seatIds === void 0) return {
		ok: false,
		reason: "not-host"
	};
	const state = deps.seatIds ? {
		...room,
		seats: deps.seatIds.flatMap((id) => room.seats.filter((seat) => seat.id === id))
	} : room;
	if (state.seats.length === 0) return {
		ok: false,
		reason: "no-seats"
	};
	const empty = state.seats.filter((seat) => seat.holder === null).map((seat) => seat.id);
	if (empty.length > 0) return {
		ok: false,
		reason: "unfilled",
		seats: empty
	};
	const rev = state.rev;
	const entries = await deps.requestDecks();
	if (!entries) return {
		ok: false,
		reason: "no-answer"
	};
	if (deps.state().rev !== rev) return {
		ok: false,
		reason: "lobby-changed"
	};
	const byseat = new Map(entries.map((entry) => [entry.seat, entry.deck]));
	const allowed = state.settings?.mods ?? [];
	const verdicts = await deps.check({
		seats: state.seats.map((seat) => ({
			seat: seat.id,
			deck: byseat.get(seat.id) ?? null
		})),
		allowed
	});
	const judged = verdicts !== null && verdicts.length === state.seats.length && state.seats.every((seat) => verdicts.filter((v) => v.seat === seat.id).length === 1);
	if (!verdicts || !judged) return {
		ok: false,
		reason: "check-failed"
	};
	if (deps.state().rev !== rev) return {
		ok: false,
		reason: "lobby-changed"
	};
	const refused = [];
	for (const verdict of verdicts) if (!verdict.ok) refused.push({
		seat: verdict.seat,
		code: verdict.code,
		reason: verdict.reason
	});
	if (refused.length === 0 && deps.extraCheck) {
		const decks = /* @__PURE__ */ new Map();
		for (const [seat, deck] of byseat) decks.set(seat, deck);
		refused.push(...deps.extraCheck(decks));
	}
	if (refused.length > 0) {
		for (const refusal of refused) deps.refuse(refusal);
		return {
			ok: false,
			reason: "decks",
			refused
		};
	}
	const players = [];
	for (const seat of state.seats) {
		const deck = byseat.get(seat.id);
		if (!deck) return {
			ok: false,
			reason: "check-failed"
		};
		players.push(playerOfRoomDeck(deck));
	}
	const startRev = deps.mapSeats ? await deps.mapSeats(rev) : rev;
	if (startRev === null) return {
		ok: false,
		reason: "lobby-changed"
	};
	const error = await deps.start({
		...base,
		players,
		roomLobbyRev: startRev
	});
	return error === null ? { ok: true } : {
		ok: false,
		reason: "start-failed",
		error
	};
}
// src/view/villain-pacing.ts
/** The lobby's pacing as it reads: absent (a room from before the setting) leads with the host. */
var pacingOf = (settings) => settings?.villainPacing === "each" ? "each" : "host";
/** The phase a cursor is about: its round, which both screens read off the same events. */
var phaseKeyOf = (round) => String(round);
/** Whether this device's villain phase screen follows the host's: a seated guest, in a room where the host leads. */
function followsHost(room) {
	return room !== null && room.seatGame && pacingOf(room.room.settings) === "host";
}
/** The host's cursor, if it is about this phase: a cursor left from another phase is stale and ignored. */
var cursorFor = (cursor, key) => cursor !== null && cursor.key === key ? cursor : null;
/**
* What a following guest's screen does now. `total` is the beats this device knows of; `choiceDue` is true when a
* decision for this device's own seat is open and every beat before it is already known (the walkthrough is parked on
* it): then the guest sees everything up to it and is not made to wait on the host.
*/
function followPlan(args) {
	const { cursor, total, choiceDue } = args;
	if (cursor?.state === "closed") return {
		waiting: false,
		reveal: total,
		closed: true
	};
	if (choiceDue) return {
		waiting: false,
		reveal: total,
		closed: false
	};
	if (cursor === null || cursor.state === "gate") return {
		waiting: true,
		reveal: 0,
		closed: false
	};
	return {
		waiting: false,
		reveal: Math.max(0, Math.min(cursor.at, total)),
		closed: false
	};
}
/** What the host's screen reports: on the Start gate, showing `revealed` beats, or closed. */
function hostCursorOf(args) {
	if (args.closed) return {
		key: args.key,
		at: args.revealed,
		state: "closed"
	};
	if (args.waitingToStart) return {
		key: args.key,
		at: 0,
		state: "gate"
	};
	return {
		key: args.key,
		at: args.revealed,
		state: "playing"
	};
}
/** The cursor to send next: null when it says nothing new (the room spends a limit on every message). */
var cursorToSend = (last, next) => last !== null && last.key === next.key && last.at === next.at && last.state === next.state ? null : next;
/**
* A seated player joined the room, or came back on a new connection (a reconnect is a new participant id), since
* `before`: the host tells the room its screen's cursor again (#1017). Watchers are left out, so a stream of them does
* not spend the room's limit on cursors. The room keeps the cursor in memory only, and a Durable
* Object that went idle forgets it, so a guest that reconnected after the host's screen closed heard nothing, and its
* screen, which only the host's closes, stayed open until Skip.
*/
function someoneArrived(before, after) {
	const known = new Set(before.filter((p) => p.seats.length > 0).map((p) => p.id));
	return after.some((p) => p.seats.length > 0 && !known.has(p.id));
}
/**
* Whether a guest's screen still waits on the host's (#1017). It follows the host while the lobby says the host leads,
* except when it has nothing of the host's to follow (no cursor for this phase: the guest reconnected, the room forgot
* it) after the phase is over in this device's own game and every step of it is known here. Then nothing would ever
* move or close it but Skip, so it plays the rest at this player's own pace, with its own controls. A cursor that
* arrives again takes the screen back.
*/
function followsHostNow(args) {
	if (!args.followsRoom) return false;
	return !(args.cursor === null && args.phaseOver && args.complete);
}
// src/view/room-notices.ts
/**
* Who came or went between two room states. Nothing is reported for my own arrival (the first roster), for a new
* socket of mine (a reconnect gets a new id and a fresh roster: those who came meanwhile are not news) or for me.
*/
function participantChanges(prev, next) {
	if (!prev.me || !next.me || prev.me.id !== next.me.id) return [];
	if (next.connection !== "connected" || prev.connection !== "connected") return [];
	const before = new Map(prev.participants.map((p) => [p.id, p]));
	const after = new Map(next.participants.map((p) => [p.id, p]));
	const changes = [];
	for (const p of next.participants) if (!p.me && !before.has(p.id)) changes.push({
		kind: "joined",
		id: p.id,
		name: p.name,
		device: p.device
	});
	for (const p of prev.participants) if (!p.me && !after.has(p.id)) changes.push({
		kind: "left",
		id: p.id,
		name: p.name,
		device: p.device
	});
	return changes;
}
/** The chat lines that arrived live between two states and are not mine (the backlog on joining is history). */
function newChatFromOthers(prev, next) {
	const fresh = next.chatLive - prev.chatLive;
	if (fresh <= 0 || prev.roomId !== next.roomId) return [];
	return next.chat.slice(-fresh).filter((line) => !line.mine);
}
/**
* Requests that reached the host since `prev` (a guest asking for an Undo or a change): they sound, focused window or
* not, because a host who missed the prompt kept the asker waiting (GarethMagis, 2026-11-25).
*/
function newRequestsForHost(prev, next) {
	if (next.role !== "host" || prev.roomId !== next.roomId) return [];
	const known = new Set((prev.requests ?? []).map((request) => request.id));
	return (next.requests ?? []).filter((request) => !known.has(request.id));
}
/**
* The new requests the host's device answers by itself: a guest's Undo when the room lets each player take back their
* own moves (`LobbyUndo` `own`). The host's usual Undo for that guest's hero does it, within single player's limits, and
* nothing is asked of the host (or sounded).
*/
function selfAnsweredRequests(prev, next) {
	return newRequestsForHost(prev, next).filter((request) => selfAnswered(next, request));
}
/**
* Whether the host's device answers `request` by itself: an Undo while the room lets each player take back their own
* moves, and bound to the table the guest saw (`RoomRequest.base` / `target`).
*/
function selfAnswered(room, request) {
	const settings = room.settings;
	return room.role === "host" && request.what === "undo" && request.base !== void 0 && request.target !== void 0 && request.moves !== void 0 && !!settings && lobbyUndoFor(settings.playMode, settings.undo) === "own";
}
/** The new requests the host is asked to answer, and hears: every one it does not answer by itself. */
function requestsForHostToAnswer(prev, next) {
	const self = new Set(selfAnsweredRequests(prev, next).map((request) => request.id));
	return newRequestsForHost(prev, next).filter((request) => !self.has(request.id));
}
/** The throttle for the chat sound: one per `CHAT_SOUND_GAP_MS`, never while the window has focus. */
var ChatSoundGate = class {
	#last = Number.NEGATIVE_INFINITY;
	/** True when a line from someone else should sound now; records it when it does. */
	take(now, windowFocused) {
		if (windowFocused || now - this.#last < 3e3) return false;
		this.#last = now;
		return true;
	}
};
/** The scenes of a game in progress, whose player is taken out when the room is closed under them. */
var IN_GAME_SCENES = /* @__PURE__ */ new Set([
	"SetupDeal",
	"ScenarioIntro",
	"ReplayVersus",
	"Board",
	"VillainPhaseOverlay"
]);
/**
* The room just closed under a player who is in a game (the host closed it, it sat idle, or rooms were switched off):
* the problem to show on Play online, else null. The lobby, Play online and the deck picker deal with their own
* endings, and a game that is over (Game Over up) keeps its own end-of-game screen, so this fires only while a game
* scene is up and no Game Over is. Only the moment of ending counts (not each later state of an ended room).
*/
function roomClosedInGame(before, next, activeScenes) {
	if (before.connection === "ended" || next.connection !== "ended" || !closedUnderPlayer(next.problem ?? null)) return null;
	if (activeScenes.includes("GameOver")) return null;
	return activeScenes.some((key) => IN_GAME_SCENES.has(key)) ? next.problem ?? null : null;
}
/** Whether this window is in front of the player: focused and visible. Read from the document, never from Phaser. */
function windowFocused(doc) {
	if (!doc) return true;
	return doc.visibilityState !== "hidden" && doc.hasFocus();
}
/**
* Chat lines from others since the player last looked at the Chat tab: `seenLive` is `chatLive` at that moment.
* Lines I said myself never count, and a count past the kept lines is cut to what is kept.
*/
function unreadChatCount(state, seenLive) {
	const fresh = Math.min(Math.max(0, state.chatLive - seenLive), state.chat.length);
	if (fresh === 0) return 0;
	return state.chat.slice(-fresh).filter((line) => !line.mine).length;
}
/** What the lobby has seen of the chat: kept across screens for one room, so leaving and returning keeps the count. */
var ChatSeen = class {
	#roomId = null;
	#seenLive = 0;
	/** The `chatLive` count the player has seen in this room: a new room starts at none (the backlog never counts). */
	seenFor(roomId) {
		if (roomId !== this.#roomId) {
			this.#roomId = roomId;
			this.#seenLive = 0;
		}
		return this.#seenLive;
	}
	/** The player looked at the chat: everything so far is read. */
	markSeen(roomId, chatLive) {
		this.#roomId = roomId;
		this.#seenLive = chatLive;
	}
};
// src/view/undo-binding.ts
/** Plain data in a fixed key order, so two devices that built the same command write the same text. */
function canonical(value) {
	if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
	if (value !== null && typeof value === "object") return `{${Object.entries(value).filter(([, v]) => v !== void 0).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
	return JSON.stringify(value) ?? "null";
}
/** A short fingerprint of a run of moves (FNV-1a over their canonical text, twice, as 16 hex digits). */
function movesFingerprint(commands) {
	const text = canonical(commands);
	let a = 2166136261;
	let b = 16777619 ^ text.length;
	for (let i = 0; i < text.length; i++) {
		const c = text.charCodeAt(i);
		a = Math.imul(a ^ c, 16777619) >>> 0;
		b = Math.imul(b ^ c, 16777629) >>> 0;
	}
	return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}
/** The binding for an Undo back to `target` on a table at `base`, from that table's command trail. */
function bindUndo(trail, base, target) {
	if (target < 0 || target > base || trail.length !== base) return null;
	return {
		base,
		target,
		moves: movesFingerprint(trail.slice(0, base).map((entry) => entry.command))
	};
}
/**
* Whether the host's table still holds the history a bound Undo was asked on: its count is `base`, its own Undo for
* that hero goes back to `target`, and every move up to `base` is the one the guest saw.
*/
function boundUndoMatches(trail, version, offerTarget, bound) {
	if (version !== bound.base || offerTarget !== bound.target) return false;
	return bindUndo(trail, version, offerTarget)?.moves === bound.moves;
}
// src/view/host-settings-memory.ts
var HOST_SETTINGS_KEY = "mc-room-host-settings";
/**
* Not kept: `listed` (a room shown on the public "Live now" list) and `cheats` (a game that counts for nobody) are
* chosen afresh for each room, so a host never opens a public room, or one that earns nothing, without choosing to.
*/
var KEPT_KEYS = [
	"playMode",
	"undo",
	"multiSeat",
	"handover",
	"tieBreaks",
	"hostSeesHands",
	"openHands",
	"villainPacing",
	"askToSit",
	"chat"
];
/** The part of a settings change that is kept. */
function keptPartOf(patch) {
	const out = {};
	for (const key of KEPT_KEYS) if (patch[key] !== void 0) out[key] = patch[key];
	return out;
}
function defaultStorage() {
	try {
		return typeof localStorage !== "undefined" ? localStorage : null;
	} catch {
		return null;
	}
}
/** What this device keeps, or nothing kept (also for anything unreadable). */
function readHostSettings(storage = defaultStorage()) {
	try {
		const raw = storage?.getItem(HOST_SETTINGS_KEY);
		if (!raw) return { settings: {} };
		const parsed = JSON.parse(raw);
		const settings = typeof parsed.settings === "object" && parsed.settings !== null ? keptPartOf(parsed.settings) : {};
		const seats = typeof parsed.seats === "number" && Number.isInteger(parsed.seats) && parsed.seats > 0 ? parsed.seats : void 0;
		return seats === void 0 ? { settings } : {
			settings,
			seats
		};
	} catch {
		return { settings: {} };
	}
}
/** Folds a host's change into what is kept. Never throws: a device that cannot keep it just starts from the defaults. */
function keepHostSettings(change, storage = defaultStorage()) {
	const kept = readHostSettings(storage);
	const next = {
		settings: {
			...kept.settings,
			...keptPartOf(change.settings ?? {})
		},
		...(change.seats ?? kept.seats) !== void 0 ? { seats: change.seats ?? kept.seats } : {}
	};
	try {
		storage?.setItem(HOST_SETTINGS_KEY, JSON.stringify(next));
	} catch {}
}
/** Whether anything is kept to apply to a new lobby. */
var hasKeptSettings = (kept) => Object.keys(kept.settings).length > 0;
/**
* What to keep after a room state change, or null: only once the host itself has changed something in this room, and
* then the room's own settings as it holds them (a mode switch normalizes Undo, a refused change never lands), never the
* change as it was sent (#1019 review).
*/
function keptFromRoom(prev, next, hostEdited) {
	if (!hostEdited || !next.settings) return null;
	const seats = next.seats?.length ?? 0;
	if (next.settings === prev.settings && seats === (prev.seats?.length ?? 0)) return null;
	return {
		settings: keptPartOf(next.settings),
		...seats > 0 ? { seats } : {}
	};
}
// src/platform/room.ts
/**
* Rooms and the lobby (issue #880, docs/live-game-rooms.md section 8): the main thread's whole part, and the API the
* screens call. One room connection per device, owned by the live-room worker; this module only posts events to it and
* keeps the last `RoomState` it posts back. The host's game streams over the same socket as its lobby.
*
* Every call is fire-and-forget: its effect arrives as a new `RoomState` through `onRoomState`. A refusal by the room
* (seat taken, build mismatch, ...) shows as `state.refusal`.
*/
var state = NO_ROOM;
var listeners = /* @__PURE__ */ new Set();
/** The room game this device is playing (#909), gathered from the states below; null outside a game. */
var playTracker = null;
var playFinished = /* @__PURE__ */ new Set();
/**
* Calls `listener` with how this device played each room game, when the game ends (a seat holder only: a guest with no
* seat makes none). The host's record is also written to its own save by this module; a guest's is for its own finished
* row (#909 R3). Returns the unsubscribe.
*/
function onRoomPlayFinished(listener) {
	playFinished.add(listener);
	return () => playFinished.delete(listener);
}
/**
* Writes the running game's room play to its save, confirmed and retried (`room-play-writer.ts`): a record is not
* counted as written before the write resolved, so a failed one is tried again with the next state or a backoff.
*/
var playWriter = new RoomPlayWriter({
	write: (gameId, record, host) => {
		if (!host.recordRoomPlay) return Promise.reject(/* @__PURE__ */ new Error("this host cannot record room play"));
		return host.recordRoomPlay(gameId, record);
	},
	load: async (gameId, host) => (await host.listSaves()).find((save) => save.id === gameId)?.roomPlay ?? null
});
/** Which save and host each tracked room game writes to, fixed when it starts (`room-play-binding.ts`). */
var playBindings = new RoomPlayBindings();
/**
* Writes a room game's record to the save it was bound to when it started, through the host that ran it: a late update
* of room game A after the app moved to a local game B goes to A's save, never B's. `table` is the game's table.
*/
function writeRoomPlay(record, table) {
	const bound = playBindings.resolve(record.roomId, table, () => ({
		gameId: appSession().store.state.gameId,
		owner: appSession().host
	}), record.gid ?? null);
	if (!bound) return;
	playWriter.submit(bound.gameId, record, bound.owner);
}
function trackPlay(next) {
	observeSeatedGame({
		roomId: next.roomId,
		tableId: next.tableId,
		gid: next.gid,
		started: next.started && !next.gameOver,
		seated: next.seats.some((s) => s.mine || next.role === "host" && s.takenOver)
	});
	const previous = playTracker;
	const step = trackRoomState(previous, next);
	playTracker = step.tracker;
	playBindings.advance(previous, step.tracker);
	const table = (step.tracker ?? previous)?.table ?? next.tableId ?? "main";
	if (step.progress) writeRoomPlay(step.progress, table);
	const record = step.finished;
	if (!record) {
		if (!step.tracker) playBindings.release();
		return;
	}
	if (record.role === "host") writeRoomPlay(record, table);
	playBindings.release();
	for (const listener of [...playFinished]) listener(record);
}
/** The last host activity sent to the room (step and scenario), forgotten on leaving it. */
var lastActivity = null;
/** A dropped socket cleared the room's copy of it: it is sent again once the room is back. */
var resendActivity = false;
/** The last villain phase cursor sent to the room (host only), forgotten on leaving it, and sent again after a drop. */
var lastCursor = null;
/** The table plan the host last published (null when none), sent again when the room socket comes back. */
var lastPlan = null;
/**
* The host changed this room's settings or seats itself: the room's own answer is kept for the next room
* (`view/host-settings-memory.ts`), never the change as sent (the room may normalize or refuse it).
*/
var hostEdited = false;
/** Guests' Undo requests this host's device already answered by itself (`selfAnswered`). */
var selfAnsweredIds = /* @__PURE__ */ new Set();
var resendPlan = false;
function publish(next) {
	const prev = state;
	state = next;
	trackPlay(next);
	if (next.role === "host" && next.connection === "connected" && lastPlan) {
		if (prev.tablePlan && !next.tablePlan) lastPlan = null;
		else if (next.refusal?.reason === "rate-limited" && next.refusal.seq !== prev.refusal?.seq) {
			lastPlan = null;
			setTimeout(resyncTablePlan, PLAN_RETRY_MS);
		}
	}
	if (next.role === "none" || next.connection === "idle" || next.connection === "connecting" || next.connection === "ended") {
		lastActivity = null;
		resendActivity = false;
		lastCursor = null;
		lastPlan = null;
		resendPlan = false;
	} else if (next.connection === "reconnecting") {
		resendActivity = true;
		resendPlan = true;
	} else if (next.connection === "connected" && resendPlan) {
		resendPlan = false;
		if (next.role === "host" && lastPlan) postRoomCommand({
			kind: "room-table-plan",
			plan: lastPlan
		});
	}
	if (next.connection === "connected" && resendActivity) {
		resendActivity = false;
		if (next.role === "host" && lastActivity) {
			const { step, scenario } = lastActivity;
			postRoomCommand({
				kind: "room-activity",
				step,
				...scenario ? { scenario } : {}
			});
		}
		if (next.role === "host" && lastCursor) postRoomCommand({
			kind: "room-villain-cursor",
			...lastCursor
		});
	} else if (next.role === "host" && next.connection === "connected" && lastCursor && someoneArrived(prev.participants, next.participants)) postRoomCommand({
		kind: "room-villain-cursor",
		...lastCursor
	});
	if (next.connection === "ended" && next.code && roomIsOver(next.problem)) forgetRoom(next.code);
	syncRoomAddress(next);
	popoutRearm.onState(next);
	if (next.connection === "ended" && prev.role === "host" && prev.started) {
		const session = appSession();
		const store = session?.store;
		if (store) syncGameAddress(store.state, session.guidedRun);
	}
	if (next.role !== "host" || prev.roomId !== next.roomId) hostEdited = false;
	else {
		const kept = keptFromRoom(prev, next, hostEdited);
		if (kept) keepHostSettings(kept);
	}
	for (const request of next.requests ?? []) {
		if (!selfAnswered(next, request) || selfAnsweredIds.has(request.id)) continue;
		selfAnsweredIds.add(request.id);
		answerRequest(request.id, true);
	}
	if (next.role !== "host") selfAnsweredIds.clear();
	for (const listener of [...listeners]) listener(state);
}
setRoomStateListener(publish);
var popoutRearm = new PopoutRearm((token) => void postRoomCommand({
	kind: "chat-popout-arm",
	token
}));
var chatPopout = false;
var popoutListeners = /* @__PURE__ */ new Set();
setChatPopoutListener((open) => {
	if (chatPopout && !open) clearPopoutToken();
	chatPopout = open;
	for (const listener of [...popoutListeners]) listener(open);
});
/** Whether the chat is open in its own window (`live/chat-popout-protocol.ts`). */
var chatPopoutOpen = () => chatPopout;
/** Calls `listener` with the pop-out's state at once, then whenever its window opens or goes away. Returns the unsubscribe. */
function onChatPopout(listener) {
	popoutListeners.add(listener);
	listener(chatPopout);
	return () => popoutListeners.delete(listener);
}
/** Arms this tab's room worker for a pop-out window that carries `token` (call before opening the window). */
function armChatPopout(token) {
	if (state.roomId) savePopoutToken(state.roomId, token);
	postRoomCommand({
		kind: "chat-popout-arm",
		token
	});
}
/** Brings the chat back from its window: the window closes and the lobby shows the chat again. */
function recallChatPopout() {
	clearPopoutToken();
	postRoomCommand({ kind: "chat-popout-recall" });
}
/**
* Host only: publishes the table the host picked (null clears it) so the lobby shows it to everyone. Memory only in the
* room; a dropped socket makes `publish` send the last plan again.
*/
function reportTablePlan(plan) {
	if (state.role !== "host" || state.connection === "idle") return;
	if (JSON.stringify(plan) === JSON.stringify(lastPlan)) return;
	if (postRoomCommand({
		kind: "room-table-plan",
		plan
	})) lastPlan = plan;
}
/** The room's plan limit refills one send every two seconds. */
var PLAN_RETRY_MS = 2500;
var planOfDraft = (draft) => {
	if (!draft) return null;
	return tablePlanOf(draft, currentScenarios().find((s) => s.id === draft.scenarioId));
};
setRoomDraftListener((draft) => reportTablePlan(planOfDraft(draft)));
/**
* Host only: sends the kept draft's plan when the room is not showing it (a rematch's lobby after the room cleared it at
* game start, or a send the room refused). Does nothing when there is no kept draft or the room already has the plan.
*/
function resyncTablePlan() {
	if (state.role !== "host" || state.connection !== "connected" || lastPlan !== null) return;
	const plan = planOfDraft(roomDraft());
	if (plan && JSON.stringify(plan) !== JSON.stringify(state.tablePlan)) reportTablePlan(plan);
}
/** Answers to the host's requests for the seats' full decks, by request id (the room worker posts them back). */
var deckRequests = /* @__PURE__ */ new Map();
var nextDeckRequest = 0;
setRoomDecksListener((id, decks) => {
	const answer = deckRequests.get(id);
	deckRequests.delete(id);
	answer?.(decks);
});
/** The room worker answers in 8 seconds at most; this is for the worker itself being gone. */
var DECKS_WAIT_MS = 12e3;
function requestSeatDecks() {
	return new Promise((resolve) => {
		const id = ++nextDeckRequest;
		const timer = setTimeout(() => {
			deckRequests.delete(id);
			resolve(null);
		}, DECKS_WAIT_MS);
		deckRequests.set(id, (decks) => {
			clearTimeout(timer);
			resolve(decks);
		});
		if (!postRoomCommand({
			kind: "room-decks-request",
			id
		})) {
			deckRequests.delete(id);
			clearTimeout(timer);
			resolve(null);
		}
	});
}
var roomState = () => state;
/** Dev only (`scenes/boot-dev-jump.ts`): shows a made-up room to the screens, as if the room worker had sent it. */
function previewRoomState(next) {
	publish(next);
}
setSeatContextSource(() => state);
/** Calls `listener` with the current state at once, then on every change. Returns the unsubscribe. */
function onRoomState(listener) {
	listeners.add(listener);
	listener(state);
	return () => listeners.delete(listener);
}
/** The engine players behind the seats a participant holds. */
function playersOfParticipant(participantId) {
	return state.seats.filter((s) => s.holder === participantId && s.player !== null).map((s) => s.player);
}
/**
* The board's Undo (`view/undo.ts`) for the asker's own hero: takes back the last move of one of the heroes the asker
* holds, when it is that hero's turn and the move can be taken back without a reveal. Past a reveal (a draw, a shuffle)
* Undo needs the host's own acknowledgement at the board, so such a request is declined here. True when a move was taken
* back. The rewind carries the version the target was worked out from, so a command that landed meanwhile refuses it.
*/
async function undoMoveOf(participantId, bound = {}) {
	const { store } = appSession();
	const { game, commandTrail, version } = store.state;
	if (!game) return false;
	if (bound.base !== void 0 && bound.base !== version) return false;
	for (const player of playersOfParticipant(participantId)) {
		const offer = undoOf(commandTrail, game, player, { pastReveals: false });
		if (offer?.kind !== "available" || offer.revealed === true) continue;
		if (bound.base !== void 0 && bound.target !== void 0 && bound.moves !== void 0) {
			const asked = {
				base: bound.base,
				target: bound.target,
				moves: bound.moves
			};
			if (!boundUndoMatches(commandTrail, version, offer.target, asked)) continue;
		} else if (bound.target !== void 0 && offer.target !== bound.target) continue;
		try {
			return await store.rewindTo(offer.target, { fromVersion: version });
		} catch {
			return false;
		}
	}
	return false;
}
/** The "Online name" setting: empty until the player has been asked. */
function onlineName() {
	return appSession().settings.onlineName;
}
/** Saves the "Online name" setting (trimmed, at most 24 characters) and returns what was kept. */
function setOnlineName(name) {
	const kept = cleanOnlineName(name);
	const session = appSession();
	if (session.settings.onlineName !== kept) session.settings = {
		...session.settings,
		onlineName: kept
	};
	return kept;
}
/** The name a call uses: the one given (saved as the setting) or the saved one. */
function nameFor(name) {
	return name === void 0 ? onlineName() : setOnlineName(name);
}
/** The worker could not start (no engine worker host here): the room is unavailable. */
function unavailable(role) {
	publish({
		...NO_ROOM,
		role,
		connection: "ended",
		problem: "unavailable"
	});
}
/** Makes a lobby room and connects as its host. `name` (when given) is saved as the online name; empty: `problem: "no-name"`. */
async function hostRoom(name) {
	publish({
		...NO_ROOM,
		role: "host",
		connection: "connecting"
	});
	if (!postRoomCommand({
		kind: "room-host",
		name: nameFor(name)
	})) unavailable("host");
}
/**
* Joins a room by its 6-character code (any case, dashes and spaces ignored) or by room id (from a `#join=` link).
* `name` (when given) is saved as the online name; empty: `problem: "no-name"`.
*/
async function joinRoom(codeOrId, name) {
	publish({
		...NO_ROOM,
		role: "guest",
		connection: "connecting"
	});
	if (!postRoomCommand({
		kind: "room-join",
		target: codeOrId,
		name: nameFor(name)
	})) unavailable("guest");
}
/**
* Back into the room the address names (`?room=<CODE>`, see `room-address.ts`) after a reload: the host with its saved
* host token, otherwise a guest with its seat tokens. `name` as for `joinRoom`; empty: `problem: "no-name"`.
*/
async function rejoinRoom(code, name) {
	publish({
		...NO_ROOM,
		role: "guest",
		connection: "connecting"
	});
	if (!postRoomCommand({
		kind: "room-rejoin",
		code,
		name: nameFor(name)
	})) unavailable("guest");
}
/**
* Host, after `rejoinRoom`: calls `listener` with the local save id of the game that was in progress in the room, as soon as
* the worker has found it (before the room answers). The screen resumes that save, which reattaches to the same room.
* Returns the unsubscribe.
*/
function onRejoinGame(listener) {
	setRoomResumeGameListener(listener);
	return () => setRoomResumeGameListener(null);
}
/** Leaves the room (a host closes its lobby for everyone). Seat tokens are kept, so joining again restores the seats. */
function leaveRoom(options = {}) {
	lastActivity = null;
	if (state.role === "none") return;
	postRoomCommand({
		kind: "room-leave",
		...options.closeRoom ? { closeRoom: true } : {}
	});
	deckWorker.destroy();
	publish(NO_ROOM);
}
/** Host only: changes the room's settings and/or replaces the seat list (a kept seat id keeps its holder). */
function setLobby(change) {
	const { keep, ...sent } = change;
	postRoomCommand({
		kind: "room-lobby",
		...sent
	});
	if (state.role === "host" && keep !== false) hostEdited = true;
}
/** Asks for a seat (the host's own request is granted at once). */
function requestSeat(seat) {
	postRoomCommand({
		kind: "room-seat",
		op: "request",
		seat
	});
}
/** Gives up a seat I hold, or withdraws my request for it. */
function releaseSeat(seat) {
	postRoomCommand({
		kind: "room-seat",
		op: "release",
		seat
	});
}
/** Host only: gives a seat to a connected participant. */
function assignSeat(seat, participant) {
	postRoomCommand({
		kind: "room-seat",
		op: "assign",
		seat,
		participant
	});
}
/** Host only: turns down a request for a seat, or takes it from its holder. */
function denySeat(seat, participant) {
	postRoomCommand({
		kind: "room-seat",
		op: "deny",
		seat,
		participant
	});
}
/**
* Host only: answers a seat holder's request (`RoomState.requests`). Accepted `undo`: the host performs its usual Undo,
* then answers; accepted `adjust`: answers yes and the host uses Manual adjust itself; declined: answers no.
* (Stub in the API commit: the behavior follows.)
*/
async function answerRequest(id, accepted) {
	const request = state.requests.find((r) => r.id === id);
	if (state.role !== "host" || !request) return;
	let answer = accepted;
	if (!askAllowedOf(request.what, state.settings)) answer = false;
	if (answer && request.what === "undo") answer = await undoMoveOf(request.from, request);
	postRoomCommand({
		kind: "room-answer",
		id,
		accepted: answer
	});
}
/** Guest only (Host control rooms): asks the host to undo, or to change something, with a short note (at most 140 characters). */
function askHost(what, note = "", bind) {
	postRoomCommand({
		kind: "room-ask",
		what,
		note: note.trim().slice(0, 140),
		...bind ? { bind } : {}
	});
}
/** Guest only: dismisses the host's answer to my last request. */
function dismissAsk() {
	postRoomCommand({ kind: "room-ask-clear" });
}
/** Host only: acts for a held seat whose holder is away (`RoomSeat.away`), until `giveBackSeat`. */
function takeOverSeat(seat) {
	postRoomCommand({
		kind: "room-seat",
		op: "take-over",
		seat
	});
}
/** Host only: hands a taken-over seat back to its holder. */
function giveBackSeat(seat) {
	postRoomCommand({
		kind: "room-seat",
		op: "give-back",
		seat
	});
}
/** Shows (`on`) or hides a seat's hand to the table, for a seat this device holds (the host: also one it runs). */
function setSeatShowsHand(seat, on) {
	postRoomCommand({
		kind: "room-show-hand",
		seat,
		on
	});
}
/** The seat that plays this engine player (`p1`..), who holds it and whether this device acts for it; null with no seat. */
function seatOfPlayer(playerId) {
	return seatOfPlayerIn(state, playerId);
}
/** Builds decks and judges them off the main thread; lives while the room is used and ends after a quiet minute. */
var deckWorker = new RoomDeckWorker();
/** Gets the deck worker ready (booted, packs sent) while a player is still choosing a deck. */
function warmDeckWorker() {
	deckWorker.warm(loadedPacks());
}
async function sendDeck(seat, option, preset) {
	const mine = state.seats.find((s) => s.id === seat);
	if (!mine) return {
		ok: false,
		reason: "no-seat"
	};
	if (preset ? state.role !== "host" : !mine.mine) return {
		ok: false,
		reason: "not-allowed"
	};
	if (!option.seatable) return {
		ok: false,
		reason: "not-seatable"
	};
	const built = await deckWorker.deck(option.deck, option.identityName ?? option.deck.identityCardId, loadedPacks());
	if (!built.ok) return {
		ok: false,
		reason: built.reason === "too-large" ? "too-large" : "no-worker"
	};
	postRoomCommand({
		kind: "room-deck",
		seat,
		deck: built.deck
	});
	return { ok: true };
}
/**
* Puts my deck in a seat I hold: a saved, imported or precon deck from this device's own list (`DeckOption`s, the way the
* Decks screen and Table setup list them). Everyone sees only a summary (hero, aspect, name, card count, mods); the full
* list goes to the host alone. The room rate limits it; a refusal shows as `state.refusal`.
*/
function chooseDeck(seat, option) {
	return sendDeck(seat, option, false);
}
/** Host only: presets a deck for any seat; the holder may replace it with their own, and it stays through a change of holder. */
function presetDeck(seat, option) {
	return sendDeck(seat, option, true);
}
/**
* Host only: tells the room which setup step this device is in (picking a scenario, setting the table, ...), so the
* lobby can say so to everyone. Does nothing unless this device hosts a room; `idle` clears it. The room keeps it in
* memory only, so this is cheap and never touches the lobby.
*/
function reportHostActivity(step, scenario) {
	if (state.role !== "host" || state.connection === "idle") return;
	if (lastActivity && lastActivity.step === step && lastActivity.scenario === scenario) return;
	if (postRoomCommand({
		kind: "room-activity",
		step,
		...scenario ? { scenario } : {}
	})) lastActivity = {
		step,
		...scenario ? { scenario } : {}
	};
}
/**
* Host only: where this device's villain phase screen is (`key` names the phase, `at` the beats shown), so the guests'
* screens can follow it when the lobby says the host leads. Does nothing unless this device hosts a room. The room keeps
* it in memory only and rate limits it; the same cursor as the last one sent is not sent again, unless `again` (a
* heartbeat, for a room that woke and forgot).
*/
function reportVillainCursor(key, at, phase, again = false) {
	if (state.role !== "host" || state.connection === "idle") return;
	if (!again && cursorToSend(lastCursor, {
		key,
		at,
		state: phase
	}) === null) return;
	if (postRoomCommand({
		kind: "room-villain-cursor",
		key,
		at,
		state: phase
	})) lastCursor = {
		key,
		at,
		state: phase
	};
}
/** A scenario's printed name for the status line, or undefined when it is not in the pool. */
function scenarioName(id) {
	return id ? currentScenarios().find((s) => s.id === id)?.name : void 0;
}
/**
* Posts a chat line to the room worker (the room trims, caps and rate limits it). True means the worker took the command:
* local acceptance only. Whether the socket then delivered it is not reported, so callers guard on the connection first
* (`view/room-chat-send.ts`) and do not claim delivery.
*/
function say(text) {
	const posted = postRoomCommand({
		kind: "room-say",
		text
	});
	if (posted && text.trim() !== "") playTracker = trackChatSent(playTracker);
	return posted;
}
/**
* Host only: Start for a room where each player brought their own hero and deck. `base` is the host's game without its
* players (scenario, difficulty, rules, modular sets, ...). Fetches every seat's deck from the room, judges all of them
* in a worker (`live/room-deck.ts`), tells only each failing seat's holder why through `deck-refused`, and otherwise
* starts the game from the seats' decks (in seat order). Nothing starts unless every seat is held and every deck passes.
* The result says what stopped it, for the host's own words; a deck refused for a seat the host holds is in
* `refused` but not sent to the room (the host reads it there).
*/
async function startRoomGame(base) {
	return withHostActivity(base, () => startRoomGame$1(base, roomStartDeps(async (config) => startGame(config), base)));
}
/**
* Epic table host only, once `RoomState.epic.start` is set: the same deck path as `startRoomGame` for this table's seats
* (their decks fetched from the room, judged in a worker, refusals told to each holder), then `startEpicTable`.
*/
function startEpicTableRoomGame(base, seatIds) {
	return withHostActivity(base, () => startRoomGame$1(base, {
		...roomStartDeps(startEpicTable, base),
		seatIds
	}));
}
/** A start that did not deal the game leaves the host in the lobby: the status line is over (a game that started
* already cleared it in the room). */
async function withHostActivity(base, run) {
	const result = await run();
	if (!result.ok) reportHostActivity("idle");
	return result;
}
function roomStartDeps(begin, base) {
	const scenario = base.scenarioId;
	return {
		state: roomState,
		requestDecks: requestSeatDecks,
		refuse: (refusal) => {
			postRoomCommand({
				kind: "room-deck-refuse",
				...refusal
			});
		},
		check: (input) => {
			reportHostActivity("decks", scenarioName(scenario));
			const loaded = loadedPacks();
			const allowedPacks = loaded.filter((p) => input.allowed.some((m) => m.id === p.id && m.version === p.version));
			return deckWorker.check(input, loaded, withRequiredPacks(allowedPacks, loaded));
		},
		mapSeats: seatMappingAt,
		start: async (config) => {
			reportHostActivity("starting", scenarioName(scenario));
			try {
				await begin(config);
			} catch (cause) {
				return cause instanceof Error ? cause.message : String(cause);
			}
			const { store } = appSession();
			return store.state.status === "failed" ? store.state.error ?? "failed" : null;
		}
	};
}
/** Seat n plays engine player p<n> (setup's player order is the lobby's seat order). */
var seatMappingOf = (now) => now.seats.map((s, index) => ({
	id: s.id,
	label: s.label,
	player: `p${index + 1}`
}));
var seatsMapped = (now) => now.seats.every((s, index) => s.player === `p${index + 1}`);
/** How long the host waits for the room to accept the seat to player mapping. */
var MAPPING_TIMEOUT_MS = 5e3;
/** Resolves true once `done(state)` holds (now, or on a later room state), false after `ms`. */
function waitForRoomState(done, ms) {
	if (done(state)) return Promise.resolve(true);
	return new Promise((resolve) => {
		const finish = (ok) => {
			clearTimeout(timer);
			listeners.delete(listener);
			resolve(ok);
		};
		const listener = (next) => {
			if (done(next)) finish(true);
		};
		const timer = setTimeout(() => finish(false), ms);
		listeners.add(listener);
	});
}
/**
* The lobby revision to start a game at, once the room's seats show the seat to player mapping the decks were judged
* against (`judgedRev`); null when the lobby moved on instead. Mapped already: no write, the same revision. Otherwise a
* compare and swap on `judgedRev` (the room applies it only to that very lobby, so success is exactly one higher; a
* refusal or a higher revision is another change this start never judged), awaited for its acknowledgement.
*/
async function seatMappingAt(judgedRev) {
	if (state.rev !== judgedRev) return null;
	if (seatsMapped(state)) return judgedRev;
	const refusals = state.refusal?.seq ?? 0;
	setLobby({
		ifRev: judgedRev,
		seats: seatMappingOf(state),
		keep: false
	});
	const settled = (now) => seatsMapped(now) && now.rev === judgedRev + 1 || now.rev > judgedRev + 1 || now.refusal !== null && now.refusal.seq > refusals && now.refusal.reason === "lobby-changed";
	if (!await waitForRoomState(settled, MAPPING_TIMEOUT_MS)) return null;
	return seatsMapped(state) && state.rev === judgedRev + 1 ? judgedRev + 1 : null;
}
/**
* Host only: starts the game on this device, watchable, and streams it into the room over the lobby's own socket. The
* returned promise is the engine's `start` (the UI then moves to the board as for any new game).
*/
async function startGame(config) {
	const playMode = state.settings?.playMode;
	if (config.roomLobbyRev === void 0 && state.role === "host" && state.seats.length > 0 && (!state.started || state.gameOver) && !seatsMapped(state)) setLobby({
		seats: seatMappingOf(state),
		keep: false
	});
	await appSession().store.start({
		...config,
		watchable: true,
		...state.roomId ? { room: state.roomId } : {},
		...playMode ? { roomPlayMode: playMode } : {},
		...playMode ? { roomUndo: lobbyUndoFor(playMode, state.settings?.undo) } : {},
		...state.settings?.cheats === true ? { roomCheats: true } : {},
		...state.settings?.openHands === true ? {} : { roomHandsHidden: true }
	});
}
/** Names each watch feed, so closing an old one never closes the feed that replaced it. */
var lastFeedId = 0;
var followDeps = {
	syncUrl: syncServiceUrl(),
	packsPending: startupPacksPending,
	packsLoaded: startupPacksLoaded,
	open: async (roomId, syncUrl) => {
		const host = new ReplayHost(new WorkerReplayBackend());
		const channel = new MessageChannel();
		const feedId = ++lastFeedId;
		if (!postRoomCommand({
			kind: "room-follow",
			port: channel.port1,
			feedId
		}, [channel.port1])) {
			host.dispose();
			throw new Error("no room worker");
		}
		try {
			await host.watch(roomId, syncUrl, loadedPacks(), channel.port2, false, () => ({
				tableId: state.tableId,
				gid: state.gid
			}));
			const dispose = host.dispose.bind(host);
			host.dispose = () => {
				postRoomCommand({
					kind: "room-unfollow",
					feedId
				});
				dispose();
			};
			return host;
		} catch (cause) {
			host.dispose();
			postRoomCommand({
				kind: "room-unfollow",
				feedId
			});
			throw cause;
		}
	}
};
/**
* Guest only, once `state.started`: opens the room's game as a live watch (a `ReplayHost` following the room), fed by
* the room worker rather than a socket of its own. `ok: false` carries the message key to show.
*/
async function watchRoomGame() {
	const id = state.roomId;
	if (!(state.role === "guest" || state.role === "host" && state.epic !== null && !state.epic.hostsTable) || !id) return {
		ok: false,
		message: "watch.link.gone"
	};
	return loadLiveWatch(id, followDeps);
}
/**
* Epic: swaps the watched table in place, without leaving the room. Follows only `table`, then opens its game as a live
* watch the way `watchRoomGame` does; the caller swaps the returned host into its watch view and disposes the old one
* (closing it does not close this feed). `ok: false` for a seat holder or table host (they watch their own table), an
* unknown table, or a room that is not Epic. An organizer who hosts no table may watch any table this way.
*/
async function watchTable(table) {
	const epic = state.epic;
	if (!epic || epic.hostsTable || epic.myTable || !epic.tables.some((t) => t.id === table)) return {
		ok: false,
		message: "watch.link.gone"
	};
	postRoomCommand({
		kind: "room-watch-table",
		table
	});
	return watchRoomGame();
}
/**
* Organizer only: turns the lobby into an Epic one with these tables (2 to 8, including `t1`; each names its pod and
* may name its host), pods and seats (each naming its table; at most 4 per table). Seat n of a table plays that table's
* engine player p<n>, as in a standard room. Locked once any table has a game.
*/
function setEpic(tables, pods, seats) {
	postRoomCommand({
		kind: "room-epic",
		tables,
		pods,
		seats
	});
}
/** Organizer only: makes a connected participant (a seat holder of that table, or the organizer) the host of `table`; `null` takes the host away. */
function assignTableHost(table, participant) {
	postRoomCommand({
		kind: "room-table-host",
		table,
		participant
	});
}
/** Chooses which tables' logs this device receives: `"all"` or a list. A table I hold a seat at is always received. */
function followTables(tables) {
	postRoomCommand({
		kind: "room-follow-tables",
		tables
	});
}
/**
* Organizer only: starts the game. Sets `RoomState.epic.start`; each table host then starts its own group's game with
* `startEpicTable` (the organizer too, if it hosts a table).
*/
function startEpicGame() {
	postRoomCommand({ kind: "room-epic-start" });
}
/**
* Table host only, once `RoomState.epic.start` is set: starts this device's table. `config` is the table's game as a
* standard room's (its seats' heroes and decks, the scenario `god-of-lies`, the table's difficulty); this fills in the
* seed (made from the start's seed and the table id, so the start is deterministic), the group's place in the pod
* (its id is the table id) and the room fields, then starts the engine. Resolves with the engine's `start`.
*/
async function startEpicTable(config) {
	const playMode = state.settings?.playMode;
	await appSession().store.start(epicTableConfig(config, state.epic, {
		roomId: state.roomId,
		...playMode ? { playMode } : {},
		...state.settings?.cheats === true ? { cheats: true } : {}
	}));
}
/**
* Organizer only: marks a table dropped (its host did not return; plan Q-C (b)): the game goes on without it and it no
* longer holds up the stop rule. Ask the organizer to confirm first; this cannot be undone.
*/
function dropTable(table) {
	postRoomCommand({
		kind: "room-epic-drop",
		table
	});
}
/**
* Table host only, when `RoomState.epic.podStuck` is true: gives up waiting for the pod coordinator. The engine refuses
* unless the group is waiting for a `sharedAck`; its unanswered shared event keeps its number and is re-sent when a
* coordinator returns, whose late answer changes nothing.
*/
function releasePod() {
	postRoomCommand({ kind: "room-pod-release" });
}
/** What I may attack or thwart in other tables of my pod right now (`RoomState.epic.remoteTargets`). */
function reachableRemoteTargets() {
	return state.epic?.remoteTargets ?? [];
}
/** Host only: Competitive mode with these seats (each naming its `team`) and, optionally, the tie-break option. */
function setCompetitive(seats, tieBreaks) {
	postRoomCommand({
		kind: "room-competitive",
		seats,
		...tieBreaks === void 0 ? {} : { tieBreaks }
	});
}
/** Puts a seat on a team: the host may for any seat, a participant for a seat they hold. Locked once the game runs. */
function setTeam(seat, team) {
	postRoomCommand({
		kind: "room-team",
		seat,
		team
	});
}
/**
* Seals the scenario my team built for the other team in the room (`team` defaults to my team; a host who holds no
* seat names it). The scenario goes to the room worker and the room's private storage and is never put in
* `RoomState`, echoed to any other device, or kept on the main thread: only the host's `startCompetitive` ever receives
* both, at Start. A new submission takes the team's ready back.
*/
function submitScenario(submission, team = state.competitive?.myTeam ?? void 0) {
	if (team === void 0) return;
	postRoomCommand({
		kind: "room-scenario",
		team,
		scenario: submission
	});
}
/** A team says it is ready (it needs a sealed scenario) or takes it back; `team` defaults to mine. */
function setTeamReady(ready, team = state.competitive?.myTeam ?? void 0) {
	if (team === void 0) return;
	postRoomCommand({
		kind: "room-team-ready",
		team,
		ready
	});
}
/** Host only: the tie-break option (default on, plan Q9 C): when both teams win in the window, apply the printed order, or call a tie. */
function setTieBreaks(on) {
	postRoomCommand({
		kind: "room-tiebreaks",
		on
	});
}
/** How long the host waits for the room to answer a reveal. */
var REVEAL_TIMEOUT_MS = 1e4;
/** A reveal waiting for the room's answer: a second call shares it rather than replacing the listener. */
var revealing = null;
/** Asks the room for both sealed scenarios, once; the room answers the host's worker, which posts them here. */
function revealSealed() {
	revealing ??= askForSealed().finally(() => {
		revealing = null;
	});
	return revealing;
}
function askForSealed() {
	return new Promise((resolve) => {
		const timer = setTimeout(() => {
			setSealedListener(null);
			resolve(null);
		}, REVEAL_TIMEOUT_MS);
		setSealedListener(({ rev, ...sealed }) => {
			clearTimeout(timer);
			setSealedListener(null);
			resolve({
				sealed,
				rev
			});
		});
		if (!postRoomCommand({ kind: "room-reveal" })) {
			clearTimeout(timer);
			setSealedListener(null);
			resolve(null);
		}
	});
}
/**
* Host only: starts the two-team game once both teams are ready (`RoomState.competitive.canStart`). The room checks the
* team sizes and readiness again and hands this device both sealed scenarios, which only now leave the room. Each
* seat's own deck then goes through the same path as any room (`startRoomGame`: fetched from the room, judged in a
* worker, a refusal told to that seat's holder alone), plus the Competitive rule that a hero may not share a title with
* its own team's leader (MC56 pp. 14, 16), and the decks become the two-team `SessionConfig`
* (`live/competitive-start.ts`); every other seat proposes to this engine, as in a standard room.
*/
async function startCompetitive(options) {
	const competitive = state.competitive;
	if (state.role !== "host") return {
		ok: false,
		reason: "not-host"
	};
	if (!competitive?.canStart) return {
		ok: false,
		reason: "not-ready"
	};
	const revealed = await revealSealed();
	if (!revealed) return {
		ok: false,
		reason: "unavailable"
	};
	const { sealed } = revealed;
	const stale = () => {
		const now = state.competitive;
		return !now?.canStart || now.rev !== revealed.rev || revealed.rev !== competitive.rev;
	};
	if (stale()) return {
		ok: false,
		reason: "not-ready"
	};
	const order = competitiveSeatOrder(state);
	const teams = {
		registration: competitive.teams.registration.seats,
		resistance: competitive.teams.resistance.seats
	};
	const begin = async (config) => {
		if (stale()) throw new Error("the teams or scenarios changed while the game was starting");
		if (config.roomLobbyRev !== void 0 && state.rev !== config.roomLobbyRev) throw new Error("the room changed while the game was starting");
		const built = buildCompetitiveConfig({
			setup: {
				seed: options.seed,
				...options.expert ? { expert: true } : {},
				seats: order.map((seat, index) => ({
					seat,
					player: config.players[index]
				}))
			},
			sealed,
			teams,
			tieBreaks: competitive.tieBreaks
		});
		if (!built) throw new Error("a sealed scenario does not read, or a team has no player for a seat");
		const mapped = (now) => now.seats.every((s) => (s.player ?? void 0) === (order.includes(s.id) ? `p${order.indexOf(s.id) + 1}` : void 0));
		let startRev = state.rev;
		if (!mapped(state)) {
			const judgedRev = state.rev;
			const refusals = state.refusal?.seq ?? 0;
			setLobby({
				ifRev: judgedRev,
				seats: state.seats.map((s) => ({
					id: s.id,
					label: s.label,
					...order.includes(s.id) ? { player: `p${order.indexOf(s.id) + 1}` } : {}
				})),
				keep: false
			});
			const settled = (now) => mapped(now) && now.rev === judgedRev + 1 || now.rev > judgedRev + 1 || now.refusal !== null && now.refusal.seq > refusals && now.refusal.reason === "lobby-changed";
			if (!await waitForRoomState(settled, MAPPING_TIMEOUT_MS)) throw new Error("the room did not accept the seat order");
			if (!mapped(state) || state.rev !== judgedRev + 1) throw new Error("the lobby changed while the game was starting");
			startRev = judgedRev + 1;
		}
		if (stale()) throw new Error("the teams or scenarios changed while the game was starting");
		const playMode = state.settings?.playMode;
		await appSession().store.start({
			...built,
			roomLobbyRev: startRev,
			watchable: true,
			...state.roomId ? { room: state.roomId } : {},
			...playMode ? { roomPlayMode: playMode } : {},
			roomTeams: roomTeamsOf(state),
			localSeats: localPlayersOf(state)
		});
	};
	const cards = currentCardsById();
	const competitiveBase = {
		scenarioId: "",
		difficulty: "standard",
		seed: options.seed
	};
	const result = await startRoomGame$1(competitiveBase, {
		...roomStartDeps(begin, competitiveBase),
		seatIds: order,
		extraCheck: (decks) => leaderClashRefusals({
			teams,
			heroes: new Map([...decks].map(([seat, deck]) => [seat, deck.hero])),
			sealed,
			leaderName: (id) => {
				const villain = POOL_SCENARIOS.find((s) => s.id === id)?.villainCardId;
				return villain === void 0 ? void 0 : cards.get(villain)?.name;
			},
			card: (id) => cards.get(id)
		})
	});
	return result.ok ? { ok: true } : {
		ok: false,
		reason: "room",
		result
	};
}
export { warmDeckWorker as $, reportVillainCursor as A, undoStepsOf as At, setOnlineName as B, roomLinkOf as Bt, reachableRemoteTargets as C, gameKeyOf as Ct, releaseSeat as D, eventStopsUndo as Dt, releasePod as E, UNDO_REASONS as Et, seatMappingAt as F, encounterSetsCellText as Ft, startCompetitive as G, roomIsOver as Gt, setTeam as H, forgetRoom as Ht, seatOfPlayer as I, lockCaptionOf as It, startEpicTableRoomGame as J, startupPacksPending as Jt, startEpicGame as K, setStartupPacksLoad as Kt, setCompetitive as L, scenarioDetailOf as Lt, resyncTablePlan as M, undoneSummary as Mt, roomState as N, usedRandomness as Nt, reportHostActivity as O, isSafeToRewind as Ot, say as P, planPicturesCached as Pt, takeOverSeat as Q, setEpic as R, shelfSubtitleOf as Rt, previewRoomState as S, withEpicTimeLimit as St, rejoinRoom as T, watchFailureKey as Tt, setTeamReady as U, recentRooms as Ut, setSeatShowsHand as V, parseJoinTarget as Vt, setTieBreaks as W, rememberRoom as Wt, startRoomGame as X, startGame as Y, submitScenario as Z, onRejoinGame as _, followsHost as _t, assignTableHost as a, ChatSeen as at, onlineName as b, pacingOf as bt, denySeat as c, newChatFromOthers as ct, followTables as d, roomClosedInGame as dt, watchRoomGame as et, giveBackSeat as f, selfAnswered as ft, onChatPopout as g, followPlan as gt, leaveRoom as h, cursorFor as ht, assignSeat as i, bindUndo as it, requestSeat as j, undoTargetsOf as jt, reportTablePlan as k, undoOf as kt, dismissAsk as l, participantChanges as lt, joinRoom as m, windowFocused as mt, armChatPopout as n, hasKeptSettings as nt, chatPopoutOpen as o, ChatSoundGate as ot, hostRoom as p, unreadChatCount as pt, startEpicTable as q, startupPacksLoaded as qt, askHost as r, readHostSettings as rt, chooseDeck as s, IN_GAME_SCENES as st, answerRequest as t, watchTable as tt, dropTable as u, requestsForHostToAnswer as ut, onRoomPlayFinished as v, followsHostNow as vt, recallChatPopout as w, loadLiveWatch as wt, presetDeck as x, phaseKeyOf as xt, onRoomState as y, hostCursorOf as yt, setLobby as z, clearRoomAddress as zt };
