import { t as notifySaveDataChanged } from "./save-data-changed-uh6zJI-g.js";
import { d as newestActive, f as stampedPlayedOn, r as finishedRowOf, u as migrateSaveMeta } from "./game-storage-DtGzLCd2.js";
// src/engine/idb-game-storage.ts
var DB_NAME = "mc-saves";
var DB_VERSION = 1;
/** An `IDBRequest` as a promise. */
function settle(request) {
	return new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error ?? /* @__PURE__ */ new Error("IndexedDB request failed"));
	});
}
/** Resolves when a transaction commits; rejects on error or abort, carrying the cause. */
function committed(transaction) {
	return new Promise((resolve, reject) => {
		transaction.oncomplete = () => resolve();
		transaction.onerror = () => reject(transaction.error ?? /* @__PURE__ */ new Error("IndexedDB transaction failed"));
		transaction.onabort = () => reject(transaction.error ?? /* @__PURE__ */ new Error("IndexedDB transaction aborted"));
	});
}
var IdbGameStorage = class {
	#factory;
	#db = null;
	#playedOn;
	/**
	* `factory` is injectable so a test can hand in a fresh fake database per case. `playedOn` is the platform this
	* device plays on: a game written through this storage (create, append, truncate; not a status change, which can be
	* a retirement) stamps it as the game's `lastPlayedOn` (the engine worker is given it by name,
	* `platform/play-platform.ts`). Left out, writes leave the stamp as it was.
	*/
	constructor(factory = indexedDB, playedOn) {
		this.#factory = factory;
		this.#playedOn = playedOn;
	}
	async create(meta, initialState) {
		const transaction = (await this.#open()).transaction(["games", "baselines"], "readwrite");
		const done = committed(transaction);
		transaction.objectStore("games").put(stampedPlayedOn(meta, this.#playedOn));
		transaction.objectStore("baselines").put({
			gameId: meta.id,
			state: initialState
		});
		await done;
		notifySaveDataChanged("game");
	}
	async importGame(meta, initialState, commands) {
		if (meta.commandCount !== commands.length) throw new Error("the summary row does not match the log's length");
		const transaction = (await this.#open()).transaction([
			"games",
			"baselines",
			"commands"
		], "readwrite");
		const done = committed(transaction);
		const rows = transaction.objectStore("commands");
		commands.forEach((command, seq) => rows.put({
			gameId: meta.id,
			seq,
			command
		}));
		transaction.objectStore("baselines").put({
			gameId: meta.id,
			state: initialState
		});
		transaction.objectStore("games").put(stampedPlayedOn(meta, this.#playedOn));
		await done;
		notifySaveDataChanged("game");
	}
	async append(gameId, seq, command, progress) {
		const transaction = (await this.#open()).transaction(["games", "commands"], "readwrite");
		const done = committed(transaction);
		const games = transaction.objectStore("games");
		const meta = await settle(games.get(gameId));
		if (!meta) {
			transaction.abort();
			await done.catch(() => void 0);
			throw new Error(`no saved game ${gameId}`);
		}
		if (seq !== meta.commandCount) {
			transaction.abort();
			await done.catch(() => void 0);
			throw new Error(`save out of order: expected command ${meta.commandCount}, got ${seq}`);
		}
		transaction.objectStore("commands").put({
			gameId,
			seq,
			command
		});
		games.put(stampedPlayedOn({
			...meta,
			...progress
		}, this.#playedOn));
		await done;
		notifySaveDataChanged("game");
	}
	async truncate(gameId, commandCount, progress) {
		const transaction = (await this.#open()).transaction(["games", "commands"], "readwrite");
		const done = committed(transaction);
		const games = transaction.objectStore("games");
		const meta = await settle(games.get(gameId));
		if (!meta) {
			transaction.abort();
			await done.catch(() => void 0);
			throw new Error(`no saved game ${gameId}`);
		}
		const cursorRequest = transaction.objectStore("commands").openCursor(IDBKeyRange.bound([gameId, commandCount], [gameId, Infinity]));
		await new Promise((resolve, reject) => {
			cursorRequest.onsuccess = () => {
				const cursor = cursorRequest.result;
				if (cursor) {
					cursor.delete();
					cursor.continue();
				} else resolve();
			};
			cursorRequest.onerror = () => reject(cursorRequest.error ?? /* @__PURE__ */ new Error("IndexedDB cursor failed"));
		});
		games.put(stampedPlayedOn({
			...meta,
			...progress
		}, this.#playedOn));
		await done;
		notifySaveDataChanged("game");
	}
	async load(gameId) {
		const transaction = (await this.#open()).transaction([
			"games",
			"baselines",
			"commands"
		], "readonly");
		const done = committed(transaction);
		const [meta, baseline, rows] = await Promise.all([
			settle(transaction.objectStore("games").get(gameId)),
			settle(transaction.objectStore("baselines").get(gameId)),
			settle(transaction.objectStore("commands").getAll(IDBKeyRange.bound([gameId, 0], [gameId, Infinity])))
		]);
		await done;
		if (!meta || !baseline) return null;
		return {
			meta: migrateSaveMeta(meta),
			initialState: baseline.state,
			commands: rows.map((row) => row.command)
		};
	}
	async latestActive() {
		return newestActive(await this.#allGames());
	}
	async list() {
		return (await this.#allGames()).sort((a, b) => b.updatedAt - a.updatedAt);
	}
	async setRoomPlay(gameId, roomPlay, updatedAt) {
		const transaction = (await this.#open()).transaction("games", "readwrite");
		const done = committed(transaction);
		const games = transaction.objectStore("games");
		const meta = await settle(games.get(gameId));
		if (meta) games.put({
			...meta,
			roomPlay,
			updatedAt: Math.max(updatedAt ?? meta.updatedAt, meta.updatedAt)
		});
		await done;
		if (meta) notifySaveDataChanged("game");
	}
	async createFinished(meta, initialState, commands) {
		const row = stampedPlayedOn(finishedRowOf(meta, commands), this.#playedOn);
		const transaction = (await this.#open()).transaction([
			"games",
			"baselines",
			"commands"
		], "readwrite");
		const done = committed(transaction);
		const games = transaction.objectStore("games");
		if (await settle(games.get(meta.id)) !== void 0) {
			transaction.abort();
			await done.catch(() => void 0);
			throw new Error(`game ${meta.id} is already saved`);
		}
		games.put(row);
		transaction.objectStore("baselines").put({
			gameId: meta.id,
			state: initialState
		});
		const rows = transaction.objectStore("commands");
		for (const [seq, command] of commands.entries()) rows.put({
			gameId: meta.id,
			seq,
			command
		});
		await done;
		notifySaveDataChanged("game");
	}
	async replaceFinished(meta, initialState, commands) {
		const row = stampedPlayedOn(finishedRowOf(meta, commands), this.#playedOn);
		const transaction = (await this.#open()).transaction([
			"games",
			"baselines",
			"commands"
		], "readwrite");
		const done = committed(transaction);
		const rows = transaction.objectStore("commands");
		const cursorRequest = rows.openCursor(IDBKeyRange.bound([meta.id, 0], [meta.id, Infinity]));
		await new Promise((resolve, reject) => {
			cursorRequest.onsuccess = () => {
				const cursor = cursorRequest.result;
				if (cursor) {
					cursor.delete();
					cursor.continue();
				} else resolve();
			};
			cursorRequest.onerror = () => reject(cursorRequest.error ?? /* @__PURE__ */ new Error("IndexedDB cursor failed"));
		});
		transaction.objectStore("games").put(row);
		transaction.objectStore("baselines").put({
			gameId: meta.id,
			state: initialState
		});
		for (const [seq, command] of commands.entries()) rows.put({
			gameId: meta.id,
			seq,
			command
		});
		await done;
		notifySaveDataChanged("game");
	}
	async setStatus(gameId, status, updatedAt) {
		const transaction = (await this.#open()).transaction("games", "readwrite");
		const done = committed(transaction);
		const games = transaction.objectStore("games");
		const meta = await settle(games.get(gameId));
		if (meta) games.put({
			...meta,
			status,
			...updatedAt === void 0 ? {} : { updatedAt }
		});
		await done;
		notifySaveDataChanged("game");
	}
	async setSummary(gameId, summary, updatedAt, expectedUpdatedAt) {
		const transaction = (await this.#open()).transaction("games", "readwrite");
		const done = committed(transaction);
		const games = transaction.objectStore("games");
		const meta = await settle(games.get(gameId));
		const current = !!meta && meta.updatedAt === expectedUpdatedAt;
		if (current) games.put({
			...meta,
			summary,
			updatedAt: Math.max(updatedAt, meta.updatedAt)
		});
		await done;
		if (current) notifySaveDataChanged("game");
		return current;
	}
	async #allGames() {
		const transaction = (await this.#open()).transaction("games", "readonly");
		const done = committed(transaction);
		const games = await settle(transaction.objectStore("games").getAll());
		await done;
		return games.map(migrateSaveMeta);
	}
	#open() {
		this.#db ??= new Promise((resolve, reject) => {
			const request = this.#factory.open(DB_NAME, DB_VERSION);
			request.onupgradeneeded = () => {
				const db = request.result;
				if (!db.objectStoreNames.contains("games")) db.createObjectStore("games", { keyPath: "id" });
				if (!db.objectStoreNames.contains("baselines")) db.createObjectStore("baselines", { keyPath: "gameId" });
				if (!db.objectStoreNames.contains("commands")) db.createObjectStore("commands", { keyPath: ["gameId", "seq"] });
			};
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error ?? /* @__PURE__ */ new Error("could not open the saved-games database"));
		});
		return this.#db;
	}
};
export { IdbGameStorage as t };
