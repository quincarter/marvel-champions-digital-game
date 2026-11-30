// ../content/src/schema/packs.ts
var PACK_KINDS = [
	"hero",
	"scenario",
	"modular",
	"campaign",
	"art",
	"house-rule"
];
var PACK_HOUSE_RULE_MODES = ["balanced"];
/** Every `PackPermissionStatus`. */
var PACK_PERMISSION_STATUSES = ["granted", "pending"];
var PACK_ACHIEVEMENT_COUNT_MAX = 1e3;
var PACK_ACHIEVEMENT_MEASURES = [
	"win",
	"play",
	"gamesWon",
	"gamesPlayed",
	"campaignWon"
];
var PACK_ACHIEVEMENT_FILTERS = [
	"hero",
	"villain",
	"expert",
	"houseRule"
];
var isRecordValue = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var ACHIEVEMENT_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
var isCount = (v) => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= PACK_ACHIEVEMENT_COUNT_MAX;
/** The problems with one achievement's own shape (no look at the pack's content). Messages start with the field. */
function achievementShapeProblems(entry) {
	if (!isRecordValue(entry)) return ["must be an object { id, name, description, when }"];
	const problems = [];
	for (const key of Object.keys(entry)) if (![
		"id",
		"name",
		"description",
		"when"
	].includes(key)) problems.push(`${key} is not an achievement field`);
	if (typeof entry.id !== "string" || !ACHIEVEMENT_ID.test(entry.id) || entry.id.length > 48) problems.push("id must be lowercase letters, digits and single dashes, at most 48 characters");
	for (const [field, max] of [["name", 48], ["description", 160]]) {
		const value = entry[field];
		if (typeof value !== "string" || value.trim() === "") problems.push(`${field} must be non-empty text`);
		else if (value.length > max) problems.push(`${field} is ${value.length} characters, over the ${max} limit`);
	}
	const when = entry.when;
	if (!isRecordValue(when)) {
		problems.push("when must be a condition object, such as { win: true }");
		return problems;
	}
	const known = [...PACK_ACHIEVEMENT_MEASURES, ...PACK_ACHIEVEMENT_FILTERS];
	for (const key of Object.keys(when)) if (!known.includes(key)) problems.push(`when.${key} is not a condition`);
	const measures = PACK_ACHIEVEMENT_MEASURES.filter((key) => when[key] !== void 0);
	if (measures.length !== 1) problems.push(`when needs exactly one of ${PACK_ACHIEVEMENT_MEASURES.join(", ")} (it has ${measures.length})`);
	for (const key of [
		"win",
		"play",
		"expert"
	]) if (when[key] !== void 0 && when[key] !== true) problems.push(`when.${key} must be true`);
	for (const key of ["gamesWon", "gamesPlayed"]) if (when[key] !== void 0 && !isCount(when[key])) problems.push(`when.${key} must be a whole number from 1 to ${PACK_ACHIEVEMENT_COUNT_MAX}`);
	for (const key of [
		"campaignWon",
		"hero",
		"villain",
		"houseRule"
	]) if (when[key] !== void 0 && (typeof when[key] !== "string" || when[key].length > 96)) problems.push(`when.${key} must be an id (text up to 96 characters)`);
	if (when.campaignWon !== void 0 && PACK_ACHIEVEMENT_FILTERS.some((key) => when[key] !== void 0)) problems.push("when.campaignWon takes no filters (hero, villain, expert, houseRule)");
	return problems;
}
/**
* Everything wrong with a pack's `achievements`, as messages (each starts with its entry, `[0] ...`; the caller adds the
* `pack.json achievements` path): the list's shape and size, each entry's shape, ids unique, and every `hero`,
* `villain`, `campaignWon` and `houseRule` naming the pack's OWN content (`context`).
*/
function packAchievementProblems(achievements, context) {
	if (achievements === void 0) return [];
	if (!Array.isArray(achievements)) return ["must be a list of { id, name, description, when }"];
	const problems = [];
	if (achievements.length > 24) problems.push(`has ${achievements.length} achievements, over the 24 limit`);
	const seen = /* @__PURE__ */ new Set();
	achievements.forEach((entry, index) => {
		const at = `[${index}]`;
		for (const problem of achievementShapeProblems(entry)) problems.push(`${at} ${problem}`);
		if (!isRecordValue(entry)) return;
		if (typeof entry.id === "string") {
			if (seen.has(entry.id)) problems.push(`${at} id "${entry.id}" is used by two achievements`);
			seen.add(entry.id);
		}
		const when = entry.when;
		if (!isRecordValue(when)) return;
		if (typeof when.hero === "string" && !context.heroIds.has(when.hero)) problems.push(`${at} when.hero "${when.hero}" is not one of this pack's heroes (an identity card id)`);
		if (typeof when.villain === "string" && !context.scenarioIds.has(when.villain)) problems.push(`${at} when.villain "${when.villain}" is not one of this pack's scenarios`);
		if (typeof when.campaignWon === "string" && !context.campaignIds.has(when.campaignWon)) problems.push(`${at} when.campaignWon "${when.campaignWon}" is not one of this pack's campaigns`);
		if (typeof when.houseRule === "string") {
			if (when.houseRule !== context.packId) problems.push(`${at} when.houseRule must be this pack's own id "${context.packId}"`);
			else if (!context.houseRuleToggle) problems.push(`${at} when.houseRule needs a house-rule pack whose trait additions are switched on per game`);
		}
	});
	return problems;
}
/**
* The well-formed achievements of untrusted data (a `preview.json`, a manifest from a store): each entry that passes the
* shape check, ids unique, at most `PACK_ACHIEVEMENTS_MAX`. The rest are dropped, never thrown on.
*/
function parsePackAchievements(data) {
	if (!Array.isArray(data)) return [];
	const out = [];
	const seen = /* @__PURE__ */ new Set();
	for (const entry of data) {
		if (out.length >= 24) break;
		if (achievementShapeProblems(entry).length > 0) continue;
		const one = entry;
		if (seen.has(one.id)) continue;
		seen.add(one.id);
		out.push({
			id: one.id,
			name: one.name,
			description: one.description,
			when: { ...one.when }
		});
	}
	return out;
}
/**
* The release waves (`Cycle.id`s) a pack may sit beside, in release order: the same ids as the client's unlock path
* (`UNLOCK_WAVES` in the client's `progression/unlocks.ts`) and the `cycleId` of every official hero and scenario pack.
* `core` is the Core Set, `wave1` the first hero packs, `cycle1` The Rise of Red Skull, then `cycle3` to `cycle11`.
*/
var PACK_WAVE_IDS = [
	"core",
	"wave1",
	"cycle1",
	"cycle3",
	"cycle4",
	"cycle5",
	"cycle6",
	"cycle7",
	"cycle8",
	"cycle9",
	"cycle10",
	"cycle11"
];
/** The wave of untrusted data: a known `PACK_WAVE_IDS` entry, else `undefined`. */
function parsePackWave(data) {
	return typeof data === "string" && PACK_WAVE_IDS.includes(data) ? data : void 0;
}
var PACK_UNLOCK_MODES = [
	"open",
	"points",
	"wins"
];
/** The unlock mode of untrusted data: a known mode, else `"open"`. */
function parsePackUnlock(data) {
	return PACK_UNLOCK_MODES.find((mode) => mode === data) ?? "open";
}
/**
* Everything wrong with a pack's `tags`, `wave` and `unlock`, as messages starting with the field name (the caller adds
* the `pack.json` path). Each field is optional.
*/
function packCatalogFieldProblems(manifest) {
	const problems = [];
	const { tags, wave, unlock } = manifest;
	if (tags !== void 0) {
		if (!Array.isArray(tags)) problems.push("tags must be a list of text");
		else {
			if (tags.length > 8) problems.push(`tags has ${tags.length} entries, over the 8 limit`);
			const seen = /* @__PURE__ */ new Map();
			tags.forEach((tag, index) => {
				if (typeof tag !== "string") return void problems.push(`tags[${index}] must be text`);
				const trimmed = tag.trim();
				if (trimmed.length < 1) return void problems.push(`tags[${index}] must not be empty`);
				if (trimmed.length > 24) problems.push(`tags[${index}] "${trimmed}" is ${trimmed.length} characters, over the 24 limit`);
				const key = trimmed.toLowerCase();
				const first = seen.get(key);
				if (first !== void 0) problems.push(`tags[${index}] "${trimmed}" repeats "${first}" (tags ignore case)`);
				else seen.set(key, trimmed);
			});
		}
	}
	if (wave !== void 0 && parsePackWave(wave) === void 0) problems.push(`wave "${String(wave)}" is not a known wave; use one of ${PACK_WAVE_IDS.join(", ")}`);
	if (unlock !== void 0 && !PACK_UNLOCK_MODES.some((mode) => mode === unlock)) problems.push(`unlock "${String(unlock)}" is not a known mode; use one of ${PACK_UNLOCK_MODES.join(", ")}`);
	return problems;
}
/** The most bytes of `preview.json` a client reads: it is fetched before the pack is trusted (it is untrusted data). */
var PACK_PREVIEW_MAX_BYTES = 1048576;
var PACK_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Whether `id` is a legal pack id. */
function isPackId(id) {
	return id.length > 0 && id.length <= 64 && PACK_ID.test(id);
}
/** The prefix every card code in pack `packId` starts with: `x.<pack-id>.` (§3). */
function customCardPrefix(packId) {
	return `x.${packId}.`;
}
/** Whether `code` is a custom card code (`x.<pack-id>.<rest>`), which can never collide with a MarvelCDB code. */
function isCustomCardCode(code) {
	return code.startsWith("x.");
}
/** The pack id a custom card code belongs to, or `undefined` for a base-game code. */
function packIdOfCardCode(code) {
	if (!isCustomCardCode(code)) return void 0;
	const end = code.indexOf(".", 2);
	return end > 2 ? code.slice(2, end) : void 0;
}
/** Whether a pack file path is safe to store and serve: relative, `/`-separated, no `..`, no empty segment. */
function isSafePackPath(path) {
	if (path.length === 0 || path.startsWith("/") || path.includes("\\")) return false;
	return path.split("/").every((part) => part.length > 0 && part !== "." && part !== "..");
}
/** The most bytes a pack's cover may have (`PackManifest.cover`): a store thumbnail, a few hundred KB at most. */
var PACK_COVER_MAX_BYTES = 1e6;
/** Whether `path` can name a pack's cover: a safe pack path to a `.webp` file. */
function isPackCoverPath(path) {
	return isSafePackPath(path) && path.endsWith(".webp");
}
/**
* A WebP file's pixel size, read from its header (lossy `VP8 `, lossless `VP8L` or extended `VP8X`), or undefined when
* the bytes are not a WebP file.
*/
function webpSize(bytes) {
	const ascii = (at, length) => String.fromCharCode(...bytes.subarray(at, at + length));
	if (bytes.length < 30 || ascii(0, 4) !== "RIFF" || ascii(8, 4) !== "WEBP") return void 0;
	if (((bytes[4] | bytes[5] << 8 | bytes[6] << 16 | bytes[7] << 24) >>> 0) + 8 > bytes.length) return void 0;
	const u16 = (at) => bytes[at] | bytes[at + 1] << 8;
	const u24 = (at) => u16(at) | bytes[at + 2] << 16;
	const chunk = ascii(12, 4);
	if (chunk === "VP8X") return {
		width: u24(24) + 1,
		height: u24(27) + 1
	};
	if (chunk === "VP8 ") {
		if (bytes[23] !== 157 || bytes[24] !== 1 || bytes[25] !== 42) return void 0;
		return {
			width: u16(26) & 16383,
			height: u16(28) & 16383
		};
	}
	if (chunk === "VP8L") {
		if (bytes[20] !== 47) return void 0;
		const bits = (u24(21) | bytes[24] << 24) >>> 0;
		return {
			width: (bits & 16383) + 1,
			height: (bits >>> 14 & 16383) + 1
		};
	}
}
/** A language tag as a pack folder uses it: `en`, `es`, `pt-BR`. */
var LANGUAGE_TAG = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;
/** Whether `tag` is a legal language tag for a pack's picture folder. */
function isLanguageTag(tag) {
	return tag.length <= 16 && LANGUAGE_TAG.test(tag);
}
/** Where a pack ships its picture of card `code` in language `lang`: `cards/<lang>/<code>.webp`. */
function packCardImagePath(lang, code) {
	return `cards/${lang}/${code}.webp`;
}
/** The language and card code a pack picture path names, or `undefined` for any other path. */
function parsePackCardImagePath(path) {
	const match = /^cards\/([^/]+)\/([^/]+)\.webp$/.exec(path);
	return match ? {
		lang: match[1],
		code: match[2]
	} : void 0;
}
/**
* The pack picture code of the `index`th (0-based) picture of a multi-picture card, by the naming convention in
* docs/custom-content-packs.md section 5.1: pictures are lettered in order from the card's own code. A code ending in
* a letter (`02a`) is the first picture and the letters run on from it (`02a`, `02b`, `02c`...); a code without one
* (`01`) is its own first picture and the rest are `01b`, `01c`...
*/
function packSequentialPictureCode(code, index) {
	const lettered = /[a-z]$/.test(code);
	if (index === 0 && !lettered) return code;
	return `${lettered ? code.slice(0, -1) : code}${String.fromCharCode(97 + index)}`;
}
/**
* The picture codes a villain or main scheme record needs, in picture order: a villain's stages (every side, in order),
* a main scheme's stages with side A then side B each. Empty for any other card.
*/
function packStagedPictureCodes(card) {
	let count = 0;
	if (card.type === "villain") count = (card.sides ?? []).reduce((n, side) => n + (side.stages?.length ?? 0), 0);
	else if (card.type === "main_scheme") count = (card.stages?.length ?? 0) * 2;
	return Array.from({ length: count }, (_, i) => packSequentialPictureCode(card.id, i));
}
/**
* The picture to show for card `code` when the player's language is `wanted`: that language's picture where the pack
* has it, else the base language's, else `undefined` (the card has no picture, and the client draws its text face).
* `has` says whether a pack path exists, so this works on a zip's file list or an unzipped folder alike.
*/
function resolvePackCardImage(languages, code, wanted, has) {
	if (!languages) return void 0;
	for (const lang of wanted === languages.base ? [wanted] : [wanted, languages.base]) {
		const path = packCardImagePath(lang, code);
		if (languages.available.includes(lang) && has(path)) return path;
	}
}
export { parsePackWave as C, parsePackUnlock as S, webpSize as T, packIdOfCardCode as _, PACK_PREVIEW_MAX_BYTES as a, parsePackAchievements as b, customCardPrefix as c, isPackCoverPath as d, isPackId as f, packCatalogFieldProblems as g, packCardImagePath as h, PACK_PERMISSION_STATUSES as i, isCustomCardCode as l, packAchievementProblems as m, PACK_HOUSE_RULE_MODES as n, PACK_UNLOCK_MODES as o, isSafePackPath as p, PACK_KINDS as r, PACK_WAVE_IDS as s, PACK_COVER_MAX_BYTES as t, isLanguageTag as u, packSequentialPictureCode as v, resolvePackCardImage as w, parsePackCardImagePath as x, packStagedPictureCodes as y };
