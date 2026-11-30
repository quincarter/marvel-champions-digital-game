import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { a as tPlural, i as t, n as listAnd } from "./translate-7QrPtBxA.js";
// src/save-data/databases.ts
var SAVED_DATABASES = [
	{
		name: "mc-saves",
		version: 1,
		stores: [
			{
				name: "games",
				keyPath: "id"
			},
			{
				name: "baselines",
				keyPath: "gameId"
			},
			{
				name: "commands",
				keyPath: ["gameId", "seq"]
			}
		]
	},
	{
		name: "mc-decks",
		version: 1,
		stores: [{
			name: "decks",
			keyPath: "id"
		}]
	},
	{
		name: "mc-campaigns",
		version: 1,
		stores: [{
			name: "campaigns",
			keyPath: "id"
		}]
	}
];
// src/save-data/save-file.ts
/**
* The save-data file: one JSON document holding everything the client keeps on this device (docs/save-data.md).
*
* It is a snapshot of the stores as they are, not a translation of them: each IndexedDB database's records verbatim,
* by store, plus the `mc-*` `localStorage` entries. That keeps export and import free of per-feature code, and it is
* the shape a later cloud sync can upload and download unchanged. Two versions guard it:
*
*  - `version` is this envelope's own format. A build reads every version up to its own and refuses a newer one.
*  - each database carries the schema version it was exported at. A build refuses a database newer than its own,
*    since it can't know what changed; an older one restores as-is and the storage class's own migrations
*    (`migrateSaveMeta` and friends) upgrade its records on read, as they would for data that never left the device.
*
* Nothing in here touches storage: `save-data.ts` does the reading and writing, so this stays pure and tested.
*/
var SAVE_FILE_FORMAT = "mc-save-data";
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function hasKey(record, keyPath) {
	return (typeof keyPath === "string" ? [keyPath] : keyPath).every((path) => {
		const value = record[path];
		return typeof value === "string" || typeof value === "number";
	});
}
function checkDatabase(spec, raw) {
	if (!isRecord(raw)) return `${spec.name} isn't a database snapshot`;
	const { version, stores } = raw;
	if (typeof version !== "number" || !Number.isInteger(version) || version < 1) return `${spec.name} has no schema version`;
	if (version > spec.version) return `${spec.name} was saved by a newer version of the game`;
	if (!isRecord(stores)) return `${spec.name} has no stores`;
	for (const store of spec.stores) {
		const records = stores[store.name];
		if (records === void 0) continue;
		if (!Array.isArray(records)) return `${spec.name}/${store.name} isn't a list`;
		if (!records.every((record) => isRecord(record) && hasKey(record, store.keyPath))) return `${spec.name}/${store.name} has a record without its key`;
	}
	return null;
}
/**
* Reads a save-data file, checking everything an import is about to write: the envelope, each known database's
* version and record keys, and the `localStorage` entries. Databases this build doesn't know are dropped rather
* than refused, so a file from a build with an extra database still restores what this one can use.
*/
function parseSaveFile(text) {
	let raw;
	try {
		raw = JSON.parse(text);
	} catch {
		return {
			ok: false,
			error: t("saveData.err.notSave")
		};
	}
	if (!isRecord(raw) || raw.format !== "mc-save-data") return {
		ok: false,
		error: t("saveData.err.notSave")
	};
	const { version, exportedAt, appVersion, databases, localStorage } = raw;
	if (typeof version !== "number" || !Number.isInteger(version) || version < 1) return {
		ok: false,
		error: t("saveData.err.noVersion")
	};
	if (version > 1) return {
		ok: false,
		error: t("saveData.err.newer")
	};
	if (!isRecord(databases) || !isRecord(localStorage)) return {
		ok: false,
		error: t("saveData.err.incomplete")
	};
	const known = {};
	for (const spec of SAVED_DATABASES) {
		const entry = databases[spec.name];
		if (entry === void 0) continue;
		const problem = checkDatabase(spec, entry);
		if (problem) return {
			ok: false,
			error: t("saveData.err.damaged", { detail: problem })
		};
		known[spec.name] = entry;
	}
	const entries = {};
	for (const [key, value] of Object.entries(localStorage)) {
		if (!key.startsWith("mc-") || typeof value !== "string") return {
			ok: false,
			error: t("saveData.err.badSetting", { key })
		};
		entries[key] = value;
	}
	return {
		ok: true,
		file: {
			format: SAVE_FILE_FORMAT,
			version,
			exportedAt: typeof exportedAt === "number" ? exportedAt : 0,
			appVersion: typeof appVersion === "string" ? appVersion : "unknown",
			databases: known,
			localStorage: entries
		}
	};
}
function countOf(file, database, store) {
	return file.databases[database]?.stores[store]?.length ?? 0;
}
function saveFileSummaryOf(file) {
	return {
		exportedAt: file.exportedAt,
		appVersion: file.appVersion,
		games: countOf(file, "mc-saves", "games"),
		decks: countOf(file, "mc-decks", "decks"),
		campaigns: countOf(file, "mc-campaigns", "campaigns"),
		unlocks: "mc-unlocks" in file.localStorage,
		settings: "mc-settings" in file.localStorage
	};
}
/** One line for the import confirm: "3 saved games, 1 campaign and unlocks and points, exported 30 Sep 2026". */
function describeSaveFileSummary(summary, locale) {
	const parts = [
		summary.games ? tPlural("saveData.summary.games", summary.games) : null,
		summary.decks ? tPlural("saveData.summary.decks", summary.decks) : null,
		summary.campaigns ? tPlural("saveData.summary.campaigns", summary.campaigns) : null,
		summary.unlocks ? t("saveData.summary.unlocks") : null,
		summary.settings ? t("saveData.summary.settings") : null
	].filter((part) => part !== null);
	const what = parts.length === 0 ? t("saveData.summary.nothing") : parts.length === 1 ? parts[0] : artLanguageNow() === "en" ? `${parts.slice(0, -1).join(", ")}, ${parts.at(-1)}` : listAnd(parts);
	if (!summary.exportedAt) return what;
	const when = new Date(summary.exportedAt).toLocaleDateString(locale ?? (artLanguageNow() === "en" ? void 0 : artLanguageNow()), {
		day: "numeric",
		month: "short",
		year: "numeric"
	});
	return t("saveData.summary.exported", {
		what,
		when
	});
}
/** `marvel-champions-save-2026-09-30.json`, dated by local time. */
function saveFileNameOf(exportedAt) {
	const date = new Date(exportedAt);
	const pad = (n) => String(n).padStart(2, "0");
	return `marvel-champions-save-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}
export { saveFileSummaryOf as a, saveFileNameOf as i, describeSaveFileSummary as n, SAVED_DATABASES as o, parseSaveFile as r, SAVE_FILE_FORMAT as t };
