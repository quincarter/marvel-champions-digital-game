import { n as isNewerVersion } from "./app-version-Bfkgcw2n.js";
// src/engine/game-storage.ts
/**
* Bumped when the stored shape changes, so an old save is recognized instead of misread.
*
* - 2 (2026-09-13): the engine state holds several villains and an encounter deck per villain
*   (`villains`/`activeVillainId`, `encounterDecks`, `CardInstance.home`; docs/phase7-wave1.md §3.1–§3.2). Saves
*   from 1 are retired, not migrated (user decision, PLAN.md Phase 7): marked `incompatible`, never offered as
*   Continue.
* - 3 (2026-09-19): separate game areas, scenario decks and set-aside scenario cards, and three-sided identities
*   add required state (docs/phase7-wave2.md §3). Saves from 2 are retired the same way.
* - 4 (2026-09-22): `SaveMeta.campaignId`/`campaignNodeId` (docs/campaign-mode-design.md §10.1), so the campaign
*   browser can link a row to the game it played and the game-over screen knows to return to the campaign. Unlike
*   2 and 3, this changes nothing about `StateWithoutPool` — it is metadata about which save a save *is*, not a
*   new required piece of replayable state — so a save from schema 3 is not retired: `migrateSaveMeta` upgrades it
*   on read, filling both fields `null` (an old save was never part of a campaign), and it resumes exactly as it
*   always did. Anything older than 3 is still retired, as before.
*/
var SAVE_SCHEMA = 4;
/** Whether this build can read a save: only the current schema. Anything older is retired, not migrated. */
var isCurrentSchema = (meta) => meta.schema === 4;
/**
* Whether a save was written by a newer build than this one (another linked device that updated first). It is not
* retired and not written to: the game is fine, this build just can't read it, so it is skipped and left as it is.
*/
var isNewerSchema = (meta) => meta.schema > 4;
/**
* Upgrades a `SaveMeta` written under schema 3 to schema 4 by filling `campaignId`/`campaignNodeId` with `null` —
* the purely-additive migration schema 4 needs (see `SAVE_SCHEMA`'s doc comment). Anything else — already current,
* or older than 3 — passes through untouched; an older schema is still retired by `isCurrentSchema`, not migrated
* here. Applied by both storages on every read path (`load`, `list`, `latestActive`), never on write, so what a
* caller stored is still exactly what a caller stored.
*/
function migrateSaveMeta(meta) {
	if (meta.schema !== 3) return meta;
	return {
		...meta,
		schema: 4,
		campaignId: meta.campaignId ?? null,
		campaignNodeId: meta.campaignNodeId ?? null
	};
}
/**
* Whether a game was last written by a build that is not this one: a newer app, a different card pool or a different
* commit. False for a game with no stamp. Such a game that fails to replay here is the other build's to read, so it is
* left untouched instead of being marked incompatible.
*/
function writtenByOtherBuild(meta, here) {
	const was = meta.lastPlayedOn;
	if (!was) return false;
	return isNewerVersion(was.appVersion, here.appVersion) || was.contentVersion !== void 0 && was.contentVersion !== here.contentVersion || was.build !== void 0 && was.build !== here.build;
}
/** Whether a build running `appVersion` is older than the build that last wrote this game. */
var writtenByNewerApp = (meta, appVersion) => isNewerVersion(meta.lastPlayedOn?.appVersion, appVersion);
/** The row `createFinished` writes: the log's length is the command count, and an active status is refused. */
function finishedRowOf(meta, commands) {
	if (meta.status === "active") throw new Error("a finished game cannot have the status active");
	return {
		...meta,
		commandCount: commands.length
	};
}
/** `meta` marked as written on this device: unchanged when the device's platform is not known. */
function stampedPlayedOn(meta, playedOn) {
	return playedOn ? {
		...meta,
		lastPlayedOn: playedOn
	} : meta;
}
/** The newest active game in a list, or null. Shared so both storages answer the same way. */
function newestActive(metas) {
	return metas.filter((meta) => meta.status === "active").sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null;
}
/**
* The in-memory storage. Values are copied in and out with `structuredClone`,
* exactly as IndexedDB copies them, so a test using this can't pass by accident
* on shared references that the real storage would never have.
*/
var MemoryGameStorage = class {
	#games = /* @__PURE__ */ new Map();
	#baselines = /* @__PURE__ */ new Map();
	#commands = /* @__PURE__ */ new Map();
	#playedOn;
	/** `playedOn`: as `IdbGameStorage`, stamps `lastPlayedOn` on create, append and truncate. */
	constructor(playedOn) {
		this.#playedOn = playedOn;
	}
	async create(meta, initialState) {
		this.#games.set(meta.id, structuredClone(stampedPlayedOn(meta, this.#playedOn)));
		this.#baselines.set(meta.id, structuredClone(initialState));
		this.#commands.set(meta.id, []);
	}
	async importGame(meta, initialState, commands) {
		if (meta.commandCount !== commands.length) throw new Error("the summary row does not match the log's length");
		this.#games.set(meta.id, structuredClone(stampedPlayedOn(meta, this.#playedOn)));
		this.#baselines.set(meta.id, structuredClone(initialState));
		this.#commands.set(meta.id, structuredClone([...commands]));
	}
	async append(gameId, seq, command, progress) {
		const meta = this.#games.get(gameId);
		const commands = this.#commands.get(gameId);
		if (!meta || !commands) throw new Error(`no saved game ${gameId}`);
		if (seq !== commands.length) throw new Error(`save out of order: expected command ${commands.length}, got ${seq}`);
		commands.push(structuredClone(command));
		this.#games.set(gameId, stampedPlayedOn({
			...meta,
			...structuredClone(progress)
		}, this.#playedOn));
	}
	async truncate(gameId, commandCount, progress) {
		const meta = this.#games.get(gameId);
		const commands = this.#commands.get(gameId);
		if (!meta || !commands) throw new Error(`no saved game ${gameId}`);
		commands.length = commandCount;
		this.#games.set(gameId, stampedPlayedOn({
			...meta,
			...structuredClone(progress)
		}, this.#playedOn));
	}
	async load(gameId) {
		const meta = this.#games.get(gameId);
		const initialState = this.#baselines.get(gameId);
		const commands = this.#commands.get(gameId);
		if (!meta || !initialState || !commands) return null;
		return structuredClone({
			meta: migrateSaveMeta(meta),
			initialState,
			commands
		});
	}
	async latestActive() {
		const found = newestActive([...this.#games.values()].map(migrateSaveMeta));
		return found ? structuredClone(found) : null;
	}
	async list() {
		return structuredClone([...this.#games.values()].map(migrateSaveMeta).sort((a, b) => b.updatedAt - a.updatedAt));
	}
	async setRoomPlay(gameId, roomPlay, updatedAt) {
		const meta = this.#games.get(gameId);
		if (!meta) return;
		this.#games.set(gameId, {
			...meta,
			roomPlay: structuredClone(roomPlay),
			updatedAt: Math.max(updatedAt ?? meta.updatedAt, meta.updatedAt)
		});
	}
	async createFinished(meta, initialState, commands) {
		if (this.#games.has(meta.id)) throw new Error(`game ${meta.id} is already saved`);
		const row = finishedRowOf(meta, commands);
		this.#games.set(meta.id, structuredClone(stampedPlayedOn(row, this.#playedOn)));
		this.#baselines.set(meta.id, structuredClone(initialState));
		this.#commands.set(meta.id, structuredClone([...commands]));
	}
	async replaceFinished(meta, initialState, commands) {
		const row = finishedRowOf(meta, commands);
		this.#games.set(meta.id, structuredClone(stampedPlayedOn(row, this.#playedOn)));
		this.#baselines.set(meta.id, structuredClone(initialState));
		this.#commands.set(meta.id, structuredClone([...commands]));
	}
	async setStatus(gameId, status, updatedAt) {
		const meta = this.#games.get(gameId);
		if (meta) this.#games.set(gameId, {
			...meta,
			status,
			...updatedAt === void 0 ? {} : { updatedAt }
		});
	}
	async setSummary(gameId, summary, updatedAt, expectedUpdatedAt) {
		const meta = this.#games.get(gameId);
		if (!meta || meta.updatedAt !== expectedUpdatedAt) return false;
		this.#games.set(gameId, {
			...meta,
			summary: structuredClone(summary),
			updatedAt: Math.max(updatedAt, meta.updatedAt)
		});
		return true;
	}
};
/**
* A save made by a Try-it lesson (an aspect's or a hero mechanic's, `SaveMeta.guided`): a teaching game, not a played
* scenario. Result readers (the previous-game fact Git Gud reads, progression unlocks, Extras progress, the results
* history) leave it out, so finishing or leaving a lesson never counts as a win, a loss or a game played.
*/
/**
* A game played with custom content (a pack's hero, scenario, modular set or campaign: `SessionConfig.packs`). Custom
* content never earns the base game's progression (champion points, Extras, trophies), so every result reader leaves it out.
* A house-rule pack is not custom content (docs/custom-content-packs.md §11.11): it only changes official cards, and a
* game played with one counts like a Balanced campaign does.
*/
var isCustomSave = (meta) => (meta.config?.packs ?? []).some((pack) => typeof pack !== "object" || pack === null || pack.houseRule === void 0);
/**
* A game the players adjusted by hand or undid past a reveal (`SaveMeta.adjusted`, issue #791). Like a lesson, every
* result reader (achievements, progression, Extras, stats, the results history, global stats) leaves it out; the past
* games list still shows it.
*/
var isAdjustedSave = (meta) => meta.adjusted === true;
/**
* A Civil War Competitive game (issue #883): its config carries the two teams (`SessionConfig.competitive`, a room's
* `roomTeams`), or its outcome is per team. It counts as a game played only (the owner, 2026-11-20): never a win or a
* loss for unlocks, achievements, champion points, scenario wins and losses, hero win rates, deck insights, the
* previous-game fact or global stats. Its result is kept apart on the summary (`GameSummary.competitive`) for PvP
* tracking (#909).
*/
var isCompetitiveSave = (meta) => {
	const config = meta.config;
	if (config?.competitive !== void 0 || config?.roomTeams !== void 0) return true;
	return meta.outcome?.result === "teams";
};
var isLessonSave = (meta) => meta.guided?.kind === "aspect" || meta.guided?.kind === "mechanic";
export { isCompetitiveSave as a, isLessonSave as c, newestActive as d, stampedPlayedOn as f, isAdjustedSave as i, isNewerSchema as l, writtenByOtherBuild as m, SAVE_SCHEMA as n, isCurrentSchema as o, writtenByNewerApp as p, finishedRowOf as r, isCustomSave as s, MemoryGameStorage as t, migrateSaveMeta as u };
