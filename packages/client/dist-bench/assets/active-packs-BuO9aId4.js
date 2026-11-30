import { t as IdbPackStore } from "./pack-store-D24Yf28V.js";
import { t as compareVersions } from "./app-version-Bfkgcw2n.js";
import { t as CLIENT_VERSION } from "./version-CV8y2rRT.js";
import { C as parsePackWave, S as parsePackUnlock, T as webpSize, b as parsePackAchievements, c as customCardPrefix, d as isPackCoverPath, f as isPackId, g as packCatalogFieldProblems, i as PACK_PERMISSION_STATUSES, m as packAchievementProblems, n as PACK_HOUSE_RULE_MODES, p as isSafePackPath, r as PACK_KINDS, t as PACK_COVER_MAX_BYTES, u as isLanguageTag, x as parsePackCardImagePath, y as packStagedPictureCodes } from "./packs-Cx7JSjdH.js";
import { _ as isBaseEncounterSetId, a as campaignInstructionsOf, g as customScenarioProblems, i as campaignDefinitionProblems, o as opsOfKind, t as CAMPAIGNS, v as isBaseScenarioId, x as PLAYABLE_DEPS } from "./src-DScCXzM6.js";
import { E as validateDefinition, S as ENGINE_ONLY_DSL_EXAMPLES } from "./setup-B2CYFpGG.js";
import { cc as validateScenario, nc as validateCard, r as PLAYABLE_CARDS, rc as validateEncounterSet, uc as validateStarterDeck } from "./src-CjKF1qqL.js";
import { G as officialCardsByPictureCode, K as officialFaceOfCode, W as houseRuleMayRebuild, c as POOL_STARTER_DECKS } from "./pool-H7vPnMc2.js";
import { r as setLoadedPacks } from "./pack-registry-v1TXLJl5.js";
import { d as setPackArt } from "./pack-art-B4J1_eE9.js";
// src/packs/pack-state.ts
/** `1.4 MB`, `820 KB`, `12 B`. */
function formatBytes(bytes) {
	if (!Number.isFinite(bytes) || bytes < 0) return "";
	if (bytes < 1024) return `${Math.round(bytes)} B`;
	if (bytes < 1048576) return `${Math.round(bytes / 1024)} KB`;
	const mb = bytes / 1048576;
	return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}
function core(version) {
	return version.replace(/^v/, "").split(/[-+]/)[0].split(".").map((n) => Number(n) || 0);
}
/**
* Whether `version` satisfies a range. Supported: comparators `>= > <= < =`, caret `^`, tilde `~`, a bare version (equal),
* `*`, a space after the operator (`>= 0.40.0`), and space-separated ANDs. Not supported: `||`, x-ranges, hyphen ranges.
*/
function satisfiesApp(range, version) {
	const parts = range.trim().replace(/(>=|<=|>|<|=|\^|~)\s+/g, "$1").split(/\s+/).filter(Boolean);
	if (parts.length === 0 || range.trim() === "*") return true;
	return parts.every((part) => {
		const match = /^(>=|<=|>|<|=|\^|~)?(.+)$/.exec(part);
		if (!match) return false;
		const op = match[1] ?? "=";
		const target = match[2];
		const cmp = compareVersions(version, target);
		if (cmp === null) return false;
		switch (op) {
			case ">=": return cmp >= 0;
			case ">": return cmp > 0;
			case "<=": return cmp <= 0;
			case "<": return cmp < 0;
			case "=": return cmp === 0;
			case "^":
			case "~": {
				if (cmp < 0) return false;
				const t = core(target);
				const v = core(version);
				if (op === "~") return v[0] === t[0] && (v[1] ?? 0) === (t[1] ?? 0);
				if ((t[0] ?? 0) > 0) return v[0] === t[0];
				if ((t[1] ?? 0) > 0) return v[0] === 0 && v[1] === t[1];
				return v[0] === 0 && v[1] === 0 && (v[2] ?? 0) === (t[2] ?? 0);
			}
			default: return false;
		}
	});
}
/** Why this client cannot load `version` of a pack, or undefined when it can. */
function unmetRequirement(version, appVersion, supportedDslFeatures) {
	if (!satisfiesApp(version.requires.app, appVersion)) return `Needs app ${version.requires.app}`;
	const missing = (version.requires.dslFeatures ?? []).filter((f) => !supportedDslFeatures.includes(f));
	if (missing.length > 0) return `Needs newer app features: ${missing.join(", ")}`;
}
/**
* The pack kinds this client can put into a game. Scenario and modular packs list their scenarios and sets in the
* scenario and modular pickers; a campaign pack's campaigns are listed under Custom campaigns on the Saga shelf (so is
* any scenario pack that ships campaigns).
*/
var PLAYABLE_PACK_KINDS = [
	"hero",
	"art",
	"scenario",
	"modular",
	"campaign",
	"house-rule"
];
function packStateOf(input) {
	const { entry, installed } = input;
	const latest = entry.versions[entry.latest];
	const sizeBytes = latest?.zipBytes ?? 0;
	const base = {
		version: entry.latest,
		size: formatBytes(sizeBytes),
		sizeBytes
	};
	if (installed) {
		if (entry.withdrawn || installed.withdrawn) return {
			...base,
			state: "withdrawn"
		};
		if (latest && compareVersions(entry.latest, installed.version) === 1) {
			const reason = unmetRequirement(latest, input.appVersion, input.supportedDslFeatures);
			return reason ? {
				...base,
				state: "needs-app-update",
				reason
			} : {
				...base,
				state: "update"
			};
		}
		return {
			...base,
			state: "installed"
		};
	}
	if (entry.withdrawn) return {
		...base,
		state: "withdrawn"
	};
	if (!PLAYABLE_PACK_KINDS.includes(entry.kind)) return {
		...base,
		state: "needs-app-update",
		reason: `This game can't play ${entry.kind} packs yet`
	};
	if (!latest) return {
		...base,
		state: "needs-app-update",
		reason: "No downloadable version"
	};
	const reason = unmetRequirement(latest, input.appVersion, input.supportedDslFeatures);
	return reason ? {
		...base,
		state: "needs-app-update",
		reason
	} : {
		...base,
		state: "install"
	};
}
// ../mod-sdk/src/features.ts
/**
* The DSL features a pack's abilities use (docs/custom-content-packs.md §6, §11.2): a deterministic, sorted list of
* keys read off the plain-data `AbilityDefinition`s, so a client can compare a pack's `requires.dslFeatures` with its
* own `SUPPORTED_DSL_FEATURES` before loading it.
*
* Key naming (`<category>:<name>`; literal values are never recorded, only kinds and field names):
* - `trigger:<kind>`, `trigger-option:<key>` and `trigger-option:<key>.<field>`;
* - `event:<name>`: an event kind an interrupt/response pattern listens for;
* - `effect:<kind>` and `effect:<kind>.<field>`: an effect, found only in an effect slot (the ability's `effects`, an
*   `if`'s `then`/`otherwise`, a `chooseOne` option's `effects`, a `sentence`/`forEachCard`/... `effects`, a
*   `replaceTriggeringEvent`'s `with`, an `enemyScheme`'s `wouldPlaceThreat`);
* - `cost:<key>` and `cost:<key>.<field>`, recursing into `either` and `conditional` branches;
* - `rule:<kind>` and `rule:<kind>.<field>`: a rule a constant ability installs;
* - `expr:<kind>` and `expr:<kind>.<field>`: any other discriminated object (a value, predicate, selector, amount);
* - `query:<field>`: a field of a `TargetQuery` (an object with no `kind` that holds a query field such as `categories`,
*   `hasCounter` or `hasTaggedAbility`), wherever the query sits;
* - `ability:<key>` and `ability:<key>.<field>`: a top-level field of the definition other than trigger, cost and
*   effects (`ability:limit`, `ability:label`, `ability:generates`, `ability:minX`, `ability:unlabeledAttack`).
*
* - A pack campaign's definitions add `campaign-graph:<kind>`, `campaign-field:<kind>`, `campaign-window:<window>`,
*   `campaign:<kind>` and `campaign:<kind>.<field>` (every op, value, predicate, record write and policy object a step
*   or policy holds); an in-game step's effects and a node's `scenarioRuleSpecs` are read like an ability's
*   (`effect:*`, `rule:*`).
*
* The `.<field>` keys make a field a client has never read (a new option on a known effect) a feature of its own,
* so an old client refuses the pack instead of silently ignoring it.
*/
function dslFeatures(registry, campaigns = []) {
	const found = /* @__PURE__ */ new Set();
	for (const definition of Object.values(registry ?? {})) if (isRecord(definition)) collectDefinition(definition, found);
	for (const definition of campaigns) if (isRecord(definition)) collectCampaign(definition, found);
	return [...found].sort();
}
/** The definitions a pack's `campaigns/*.json` entries carry (`{ definition, ... }`); anything else is skipped. */
function campaignDefinitionsOf(campaigns) {
	return (campaigns ?? []).flatMap((entry) => isRecord(entry) && isRecord(entry.definition) ? [entry.definition] : []);
}
/** `campaign:<kind>` and `campaign:<kind>.<field>` for every discriminated object in a campaign step or policy. */
function collectCampaignExprs(value, found) {
	if (Array.isArray(value)) {
		for (const item of value) collectCampaignExprs(item, found);
		return;
	}
	if (!isRecord(value)) return;
	if (typeof value.kind === "string") {
		found.add(`campaign:${value.kind}`);
		recordFields(`campaign:${value.kind}`, value, found);
	}
	for (const child of Object.values(value)) collectCampaignExprs(child, found);
}
function collectCampaign(definition, found) {
	const graph = definition.graph;
	if (isRecord(graph) && typeof graph.kind === "string") found.add(`campaign-graph:${graph.kind}`);
	for (const field of Array.isArray(definition.logFields) ? definition.logFields : []) if (isRecord(field) && isRecord(field.type) && typeof field.type.kind === "string") found.add(`campaign-field:${field.type.kind}`);
	let instructions = [];
	try {
		instructions = campaignInstructionsOf(definition);
	} catch {}
	for (const instruction of instructions) {
		if (!isRecord(instruction)) continue;
		collectCampaignExprs([instruction.when, instruction.whenModes], found);
		const step = instruction.step;
		if (!isRecord(step)) continue;
		if (step.kind === "inGame") {
			if (typeof step.window === "string") found.add(`campaign-window:${step.window}`);
			visit(step.effects, "effect", found);
		} else collectCampaignExprs(step, found);
	}
	const nodes = isRecord(graph) && Array.isArray(graph.nodes) ? graph.nodes : [];
	for (const node of nodes) if (isRecord(node) && node.scenarioRuleSpecs !== void 0) visit(node.scenarioRuleSpecs, "rule", found);
	collectCampaignExprs([definition.elimination, definition.loss], found);
}
var isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var isStringArray = (value) => Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === "string");
/** The effect kinds that hold effect lists under keys other than `effects` (`nestedLists` in the DSL's validator). */
var EFFECT_SLOTS = {
	if: ["then", "otherwise"],
	replaceTriggeringEvent: ["with"],
	enemyScheme: ["wouldPlaceThreat"]
};
/** What a child under `key` of a node of `kind` (in slot `slot`) is: an effect, a rule or any other expression. */
function slotFor(kind, slot, key) {
	if (key === "effects") return "effect";
	if (key === "rules") return "rule";
	if (slot === "effect" && kind !== void 0 && EFFECT_SLOTS[kind]?.includes(key)) return "effect";
	return "expr";
}
function collectDefinition(definition, found) {
	for (const [key, value] of Object.entries(definition)) {
		if (value === void 0) continue;
		if (key === "trigger") collectTrigger(value, found);
		else if (key === "cost") collectCost(value, found);
		else if (key === "effects") visit(value, "effect", found);
		else {
			found.add(`ability:${key}`);
			recordFields(`ability:${key}`, value, found);
			visit(value, slotFor(void 0, "expr", key), found);
		}
	}
}
/** `<prefix>.<field>` for each field of a plain-object value. */
function recordFields(prefix, value, found, skip = "kind") {
	if (!isRecord(value)) return;
	for (const [field, child] of Object.entries(value)) if (field !== skip && child !== void 0) found.add(`${prefix}.${field}`);
}
function collectTrigger(trigger, found) {
	if (!isRecord(trigger)) return;
	if (typeof trigger.kind === "string") found.add(`trigger:${trigger.kind}`);
	for (const [key, value] of Object.entries(trigger)) {
		if (key === "kind" || value === void 0) continue;
		if (key === "on") {
			visit(value, "expr", found, true);
			continue;
		}
		found.add(`trigger-option:${key}`);
		recordFields(`trigger-option:${key}`, value, found);
		visit(value, slotFor(void 0, "expr", key), found);
	}
}
function collectCost(cost, found) {
	if (!isRecord(cost)) return;
	for (const [key, value] of Object.entries(cost)) {
		if (value === void 0) continue;
		found.add(`cost:${key}`);
		if (key === "either" && Array.isArray(value)) for (const branch of value) collectCost(branch, found);
		else if (key === "conditional" && isRecord(value)) {
			collectCost(value.then, found);
			collectCost(value.else, found);
			const { then: _then, else: _else, ...rest } = value;
			recordFields("cost:conditional", rest, found);
			visit(rest, "expr", found);
		} else {
			recordFields(`cost:${key}`, value, found);
			visit(value, "expr", found);
		}
	}
}
/**
* Every field of the engine's `TargetQuery` (`packages/engine/src/spec.ts`; `features.test.ts` checks this list against the
* interface). A query has no `kind`, so the walk recognizes one by its fields and records `query:<field>` for each.
*/
var TARGET_QUERY_FIELDS = [
	"categories",
	"inScenarioPlayArea",
	"anyGameArea",
	"controller",
	"engagedWith",
	"trait",
	"withoutTrait",
	"anyTrait",
	"withKeyword",
	"withoutKeyword",
	"keywordNotFromSelf",
	"anyOf",
	"not",
	"cardTypeIs",
	"playerSideScheme",
	"accusation",
	"chosenVillain",
	"name",
	"printedId",
	"hostOfSelf",
	"host",
	"hasAttachment",
	"canHaveAttached",
	"canAttachTo",
	"canAttachToCategory",
	"canEnterPlay",
	"canEnterPlayControllerStated",
	"canFlip",
	"facedown",
	"flipped",
	"starIcon",
	"boostCard",
	"printsBoostAbility",
	"unique",
	"printedResource",
	"anyPrintedResource",
	"printedResourceNamed",
	"owner",
	"aspect",
	"anyAspect",
	"exhausted",
	"hasThreat",
	"hasCounter",
	"hasAccelerationToken",
	"damaged",
	"hasStatus",
	"hasAnyStatus",
	"canTakeStatus",
	"self",
	"maxPrintedHp",
	"statCompare",
	"remainingHpCompare",
	"maxPrintedCost",
	"minPrintedCost",
	"attackableBy",
	"canTakeAttackInProgress",
	"canAttackOneOf",
	"excludeSlots",
	"excluding",
	"inSlot",
	"controlledBy",
	"extensionOf",
	"actsFor",
	"engagedWithPlayer",
	"inPlayAreaOf",
	"signatureSideScheme",
	"identitySetOf",
	"nemesisMinionOf",
	"obligationOf",
	"nemesisSideSchemeOf",
	"nemesisSetOf",
	"sharesTraitWith",
	"sharesTraitWithHeroOf",
	"sharesTitleWith",
	"otherFaceOf",
	"encounterSetOf",
	"scenarioSpecific",
	"inEncounterSet",
	"inCampaignLogField",
	"titled",
	"identitySetTitled",
	"sameClassificationAs",
	"classification",
	"printedForm",
	"abilityTiming",
	"printsAbility",
	"hasTaggedAbility"
];
/** Fields other objects use too (a keyword's `name`, a pattern's `anyOf`): they do not make an object a query alone. */
var SHARED_QUERY_FIELDS = /* @__PURE__ */ new Set([
	"name",
	"trait",
	"aspect",
	"self",
	"owner",
	"host",
	"unique",
	"exhausted",
	"facedown",
	"flipped",
	"damaged",
	"controller",
	"not",
	"anyOf",
	"inSlot",
	"excluding",
	"titled",
	"anyTrait",
	"classification",
	"printedForm"
]);
var QUERY_FIELD_SET = new Set(TARGET_QUERY_FIELDS);
/** `query:<field>` for each `TargetQuery` field on a kind-less object that is recognizably a query. */
function recordQueryFields(value, found) {
	if (typeof value.kind === "string") return;
	const own = Object.keys(value).filter((key) => value[key] !== void 0 && QUERY_FIELD_SET.has(key));
	if (!own.some((key) => !SHARED_QUERY_FIELDS.has(key))) return;
	for (const key of own) found.add(`query:${key}`);
}
function visit(value, slot, found, isPattern = false) {
	if (Array.isArray(value)) {
		for (const item of value) visit(item, slot, found, isPattern);
		return;
	}
	if (!isRecord(value)) return;
	const kind = typeof value.kind === "string" ? value.kind : void 0;
	recordQueryFields(value, found);
	if (kind !== void 0) {
		found.add(`${slot}:${kind}`);
		recordFields(`${slot}:${kind}`, value, found);
	}
	const on = value.on;
	const hearsEvents = (isPattern || kind === void 0) && (typeof on === "string" || isStringArray(on));
	if (hearsEvents) for (const event of typeof on === "string" ? [on] : on) found.add(`event:${event}`);
	for (const [childKey, child] of Object.entries(value)) {
		if (hearsEvents && childKey === "on") continue;
		visit(child, slotFor(kind, slot, childKey), found, childKey === "anyOf");
	}
}
/**
* Every feature this build of the game's own scripts use: the walk over the whole playable registry. A pack whose
* `requires.dslFeatures` has a key outside this list is refused as "needs an app update" (§6). The engine's types
* are erased at runtime, so this is what the base game exercises rather than every discriminant the types allow; a
* new primitive a pack needs and no base card uses has to ship with a base card or an example definition in
* `@mc/cards`' `ENGINE_ONLY_DSL_EXAMPLES`, which is walked with the registry.
*/
var SUPPORTED_DSL_FEATURES = dslFeatures({
	...PLAYABLE_DEPS.abilities,
	...ENGINE_ONLY_DSL_EXAMPLES
}, Object.values(CAMPAIGNS));
// ../mod-sdk/src/define.ts
/** A pack ability id: `x.<pack-id>.<card number>.<slug>`, e.g. `x.fan-moon-knight.01a.moonlight-action`. */
var PACK_ABILITY_ID = /^x\.[a-z0-9]+(?:-[a-z0-9]+)*\.\d+[a-z]?\.[a-z0-9-]+$/;
// ../mod-sdk/src/sha256.ts
/**
* A small synchronous SHA-256, so pack verification (`validatePack`) runs the same in Node, a browser and a worker
* without `crypto.subtle`'s async API or `node:crypto`. Pack files are verified one by one on install, so the hashing
* is on the hot path of a download; it is plain 32-bit integer math, a few tens of MB/s, which a few-MB pack never
* notices.
*/
var K = new Uint32Array([
	1116352408,
	1899447441,
	3049323471,
	3921009573,
	961987163,
	1508970993,
	2453635748,
	2870763221,
	3624381080,
	310598401,
	607225278,
	1426881987,
	1925078388,
	2162078206,
	2614888103,
	3248222580,
	3835390401,
	4022224774,
	264347078,
	604807628,
	770255983,
	1249150122,
	1555081692,
	1996064986,
	2554220882,
	2821834349,
	2952996808,
	3210313671,
	3336571891,
	3584528711,
	113926993,
	338241895,
	666307205,
	773529912,
	1294757372,
	1396182291,
	1695183700,
	1986661051,
	2177026350,
	2456956037,
	2730485921,
	2820302411,
	3259730800,
	3345764771,
	3516065817,
	3600352804,
	4094571909,
	275423344,
	430227734,
	506948616,
	659060556,
	883997877,
	958139571,
	1322822218,
	1537002063,
	1747873779,
	1955562222,
	2024104815,
	2227730452,
	2361852424,
	2428436474,
	2756734187,
	3204031479,
	3329325298
]);
var rotr = (x, n) => x >>> n | x << 32 - n;
/** The lowercase hex SHA-256 of `data`. */
function sha256Hex(data) {
	const h = new Uint32Array([
		1779033703,
		3144134277,
		1013904242,
		2773480762,
		1359893119,
		2600822924,
		528734635,
		1541459225
	]);
	const length = data.length;
	const padded = new Uint8Array(length + 9 + 63 >> 6 << 6);
	padded.set(data);
	padded[length] = 128;
	const view = new DataView(padded.buffer);
	view.setUint32(padded.length - 8, Math.floor(length / 536870912), false);
	view.setUint32(padded.length - 4, length << 3 >>> 0, false);
	const w = /* @__PURE__ */ new Uint32Array(64);
	for (let offset = 0; offset < padded.length; offset += 64) {
		for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
		for (let i = 16; i < 64; i++) {
			const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ w[i - 15] >>> 3;
			const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ w[i - 2] >>> 10;
			w[i] = w[i - 16] + s0 + w[i - 7] + s1 | 0;
		}
		let [a, b, c, d, e, f, g, hh] = [
			h[0],
			h[1],
			h[2],
			h[3],
			h[4],
			h[5],
			h[6],
			h[7]
		];
		for (let i = 0; i < 64; i++) {
			const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
			const ch = e & f ^ ~e & g;
			const t1 = hh + s1 + ch + K[i] + w[i] | 0;
			const t2 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + (a & b ^ a & c ^ b & c) | 0;
			hh = g;
			g = f;
			f = e;
			e = d + t1 | 0;
			d = c;
			c = b;
			b = a;
			a = t1 + t2 | 0;
		}
		h[0] = h[0] + a | 0;
		h[1] = h[1] + b | 0;
		h[2] = h[2] + c | 0;
		h[3] = h[3] + d | 0;
		h[4] = h[4] + e | 0;
		h[5] = h[5] + f | 0;
		h[6] = h[6] + g | 0;
		h[7] = h[7] + hh | 0;
	}
	return [...h].map((n) => (n >>> 0).toString(16).padStart(8, "0")).join("");
}
// ../mod-sdk/src/campaigns.ts
/**
* Pack campaigns (docs/custom-content-packs.md §11.10): the record a pack's `campaigns/*.json` holds, and the checks
* `validatePack` runs on it. A campaign is data only: the engine's plain-JSON `CampaignDefinition` plus a display and
* content record, so a pack adds a campaign without touching the engine. Browser-safe (no Node imports).
*/
var isObj$1 = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var text = (value) => typeof value === "string" && value.trim() !== "";
/** Whether a value is plain JSON: no `undefined`, function, NaN, Infinity, class instance, Map or Set anywhere. */
function isPlainJson(value) {
	if (value === null || typeof value === "string" || typeof value === "boolean") return true;
	if (typeof value === "number") return Number.isFinite(value);
	if (Array.isArray(value)) return value.every(isPlainJson);
	if (isObj$1(value)) {
		const proto = Object.getPrototypeOf(value);
		return (proto === Object.prototype || proto === null) && Object.values(value).every(isPlainJson);
	}
	return false;
}
/** Ops and fields the first version of pack campaigns leaves out (a market, roles, composition), by what to say. */
var LIMITED_OPS = {
	spend: "spending a currency (a market or shop) is not available to a pack campaign yet",
	composeVillain: "choosing a villain between games is not available to a pack campaign yet",
	composeEncounterSets: "composing encounter sets between games is not available to a pack campaign yet",
	setAsideCards: "setting cards aside between games is not available to a pack campaign yet"
};
/** Checks a pack's campaigns; every problem goes through `input.add` with the path `campaigns/<id>`. */
function checkPackCampaigns(input) {
	const { add } = input;
	const ids = /* @__PURE__ */ new Set();
	const requiredScenarioIds = new Set(input.required.scenarios.map((scenario) => scenario.id));
	const requiredSetIds = new Set(input.required.encounterSets.map((set) => set.id));
	for (const [index, entry] of input.campaigns.entries()) {
		if (!isObj$1(entry)) {
			add(`campaigns[${index}]`, "must be a campaign object");
			continue;
		}
		const id = typeof entry.id === "string" ? entry.id : "";
		const at = `campaigns/${id || index}`;
		if (input.packId === "" || !id.startsWith(`${input.packId}-`) || id.length === input.packId.length + 1) add(at, `campaign id must be "${input.packId}-<name>"`);
		if (Object.hasOwn(CAMPAIGNS, id)) add(at, "campaign id is a base-game campaign id (the base game always wins)");
		if (ids.has(id)) add(at, "campaign id is used by two campaigns");
		ids.add(id);
		for (const field of ["name", "description"]) if (!text(entry[field])) add(at, `${field} must be a non-empty string`);
		if (entry.tagline !== void 0 && !text(entry.tagline)) add(at, "tagline must be a non-empty string");
		if (!text(entry.version)) add(at, "version must be a non-empty string");
		const definition = entry.definition;
		if (!isObj$1(definition)) {
			add(at, "definition must be a campaign definition object");
			continue;
		}
		if (!isPlainJson(definition)) add(at, "definition must be plain JSON (no undefined, functions or NaN)");
		if (definition.campaignId !== id) add(at, `definition.campaignId must equal the campaign's id "${id}"`);
		if (definition.version !== entry.version) add(at, "definition.version must equal the campaign's version");
		const problems = campaignDefinitionProblems(definition, {
			isCardId: input.isCardId,
			isScenarioId: (scenarioId) => input.packScenarioIds.has(scenarioId) || isBaseScenarioId(scenarioId) || requiredScenarioIds.has(scenarioId)
		});
		for (const problem of problems) add(at, problem);
		if (!isReadable(definition)) continue;
		const readable = definition;
		try {
			checkLimits(at, readable, add);
			checkRecord(at, entry, readable, input, requiredSetIds);
			checkStory(at, entry, readable, add);
		} catch (error) {
			add(at, `could not be checked: ${error instanceof Error ? error.message : String(error)}`);
		}
		if (entry.art !== void 0) {
			const cover = isObj$1(entry.art) ? entry.art.cover : void 0;
			if (!isObj$1(entry.art) || cover !== void 0 && (typeof cover !== "string" || !isSafePackPath(cover))) add(at, "art must be { cover?: a pack file path }");
			else if (typeof cover === "string" && !input.listedFiles.has(cover)) add(at, `art.cover "${cover}" is not a listed file`);
		}
	}
}
/**
* Whether the definition has the shape the checks below read: a graph of node objects with list setup and victory, and a
* list of log field objects. The generic check has already said what is wrong with one that does not.
*/
function isReadable(definition) {
	const graph = definition.graph;
	const listOfObjects = (value) => Array.isArray(value) && value.every(isObj$1);
	return isObj$1(graph) && listOfObjects(graph.nodes) && graph.nodes.every((node) => Array.isArray(node.setup) && Array.isArray(node.victory)) && listOfObjects(definition.logFields);
}
/** The first version's limits (§11.10), each as a sentence naming what to change. */
function checkLimits(at, definition, add) {
	const graph = definition.graph;
	if (graph.kind !== "linear") add(at, `the graph must be "linear" (a "${String(graph.kind)}" graph is not available yet)`);
	for (const node of graph.nodes) {
		const name = `node "${String(node.id)}"`;
		if (node.scenario?.kind !== "fixed") add(at, `${name}: the scenario must be "fixed" (a named scenario record)`);
		if (node.composition !== void 0 && node.composition.length > 0) add(at, `${name}: composition (choosing a villain or sets between games) is not available yet`);
		if (node.requiredModularSetIds !== void 0 && node.requiredModularSetIds.length > 0) add(at, `${name}: requiredModularSetIds is not available yet`);
	}
	if (definition.elimination !== void 0) add(at, "an elimination policy is not available yet (it is part of an expert campaign)");
	const everything = [
		definition.everyNodeSetup,
		definition.everyNodeVictory,
		definition.conditionalInstructions,
		definition.logUpgrades,
		definition.loss,
		graph.nodes
	];
	for (const [kind, message] of Object.entries(LIMITED_OPS)) if (opsOfKind(everything, kind).length > 0) add(at, message);
	if (opsOfKind(everything, "perSeatSet").length > 0) add(at, "a per-seat set (an expert campaign's numbered sets) is not available yet");
	if (JSON.stringify(everything).includes("\"unitCostExactly\"")) add(at, "a Unit Cost filter (a market) is not available yet");
	if (JSON.stringify(everything).includes("\"expertCampaign\"")) add(at, "an instruction gated by expertCampaign is not available yet (no expert campaign rules)");
	if (definition.logFields.some((field) => field.whenModes !== void 0)) add(at, "a log field gated by modes (whenModes) is not available yet");
}
/** The content record: the scenarios it lists are the nodes' in order, and its campaign sets are real and not base. */
function checkRecord(at, entry, definition, input, requiredSetIds) {
	const { add } = input;
	const record = entry.record;
	if (!isObj$1(record)) {
		add(at, "record must be { scenarioIds, campaignSetIds }");
		return;
	}
	const nodeScenarios = definition.graph.nodes.flatMap((node) => node.scenario?.kind === "fixed" ? [String(node.scenario.scenarioId)] : []);
	const listed = record.scenarioIds;
	if (!Array.isArray(listed) || listed.some((scenarioId) => typeof scenarioId !== "string")) add(at, "record.scenarioIds must be a list of scenario ids");
	else if (listed.join("\n") !== nodeScenarios.join("\n")) add(at, `record.scenarioIds must list the nodes' scenarios in order: ${nodeScenarios.join(", ")}`);
	const sets = record.campaignSetIds;
	if (!Array.isArray(sets) || sets.some((setId) => typeof setId !== "string")) add(at, "record.campaignSetIds must be a list of encounter set ids (empty is fine)");
	else {
		for (const setId of sets) if (isBaseEncounterSetId(setId)) add(at, `record.campaignSetIds: "${setId}" is a base-game set`);
		else if (!input.packSetIds.has(setId) && !requiredSetIds.has(setId)) add(at, `record.campaignSetIds: "${setId}" is not an encounter set of this pack or a required pack`);
		const own = new Set(sets);
		for (const source of opsOfKind([
			definition.everyNodeSetup,
			definition.everyNodeVictory,
			definition.conditionalInstructions,
			definition.logUpgrades,
			definition.graph
		], "campaignSet")) if (!own.has(String(source.encounterSetId))) add(at, `draws from "${String(source.encounterSetId)}", which is not in record.campaignSetIds`);
	}
	if (record.prohibited !== void 0 && !isObj$1(record.prohibited)) add(at, "record.prohibited must be an object");
}
var SPEAKERS = [
	"narrator",
	"villain",
	"npc"
];
/** The optional story: node ids that exist, non-empty text, and only the speakers the client knows. */
function checkStory(at, entry, definition, add) {
	const story = entry.story;
	if (story === void 0) return;
	if (!isObj$1(story)) {
		add(at, "story must be an object");
		return;
	}
	if (!text(story.blurb)) add(at, "story.blurb must be a non-empty string");
	if (story.rosterBanner !== void 0 && !text(story.rosterBanner)) add(at, "story.rosterBanner must be text");
	const nodeIds = new Set(definition.graph.nodes.map((node) => String(node.id)));
	const line = (where, value) => {
		if (!isObj$1(value) || !text(value.text) || !isObj$1(value.speaker) || !SPEAKERS.includes(String(value.speaker.kind))) add(at, `${where} must be { speaker: narrator | villain | npc, text }`);
		else if (value.speaker.kind === "npc" && !text(value.speaker.name)) add(at, `${where}: an npc speaker needs a name`);
	};
	if (story.issues !== void 0) {
		if (!Array.isArray(story.issues)) add(at, "story.issues must be a list");
		const seen = /* @__PURE__ */ new Set();
		for (const issue of Array.isArray(story.issues) ? story.issues : []) {
			if (!isObj$1(issue)) {
				add(at, "every story issue must be an object");
				continue;
			}
			const nodeId = String(issue.nodeId);
			if (!nodeIds.has(nodeId)) add(at, `story issue names node "${nodeId}", which the campaign does not have`);
			if (seen.has(nodeId)) add(at, `story has two issues for node "${nodeId}"`);
			seen.add(nodeId);
			for (const field of ["title", "villain"]) if (!text(issue[field])) add(at, `story issue "${nodeId}": ${field} must be text`);
			for (const field of ["blurb", "rewindTaunt"]) if (issue[field] !== void 0 && !text(issue[field])) add(at, `story issue "${nodeId}": ${field} must be text`);
			for (const field of ["briefing", "aftermath"]) if (issue[field] !== void 0) line(`story issue "${nodeId}": ${field}`, issue[field]);
		}
	}
	const finale = story.finale;
	if (finale !== void 0) {
		if (!isObj$1(finale) || !text(finale.caption) || !text(finale.headline) || !text(finale.villainLine) || !Array.isArray(finale.heroLines) || finale.heroLines.length === 0 || finale.heroLines.some((heroLine) => !text(heroLine))) add(at, "story.finale must be { caption, headline, villainLine, heroLines: [text, ...] }");
	}
}
/** The campaign records of an input's `campaigns` list that are well formed enough to list; `validatePack` says the rest. */
function packCampaignsOf(campaigns) {
	return (campaigns ?? []).filter((entry) => isObj$1(entry) && typeof entry.id === "string" && isObj$1(entry.definition) && isObj$1(entry.record));
}
// ../mod-sdk/src/validate.ts
var REQUIRED_PACK_FILES = ["CREDITS.md", "PERMISSION.md"];
var SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
var CARD_NUMBER = /^\d+[a-z]?$/;
var SHA256 = /^[0-9a-f]{64}$/;
var defaultBaseCodes;
var baseCodes = () => defaultBaseCodes ??= new Set(PLAYABLE_CARDS.map((card) => card.id));
var defaultBaseCards;
var baseCardsById = (cards) => cards ? new Map(cards.map((card) => [card.id, card])) : defaultBaseCards ??= new Map(PLAYABLE_CARDS.map((card) => [card.id, card]));
var isObj = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var has = (record, key) => Object.hasOwn(record, key);
var errorText = (error) => error instanceof Error ? error.message : String(error);
/**
* Checks a pack against docs/custom-content-packs.md §11.2. An empty list means the pack is valid. The input is
* untrusted (a downloaded pack): it never throws on a malformed one, it reports it.
*/
function validatePack(input, options = {}) {
	const issues = [];
	const add = (path, message, category) => void issues.push(category ? {
		path,
		message,
		category
	} : {
		path,
		message
	});
	try {
		validateInto(input, options, add);
	} catch (error) {
		add("pack", `could not be checked: ${errorText(error)}`);
	}
	return issues;
}
function validateInto(input, options, add) {
	if (!isObj(input) || !isObj(input.manifest)) {
		add("pack.json", "must be a JSON object");
		return;
	}
	const baseAbilities = options.baseAbilities ?? PLAYABLE_DEPS.abilities;
	const baseCardCodes = options.baseCardCodes ?? baseCodes();
	const supported = new Set(options.supportedFeatures ?? SUPPORTED_DSL_FEATURES);
	const { manifest } = input;
	checkManifestFields(manifest, add);
	const packId = typeof manifest.id === "string" ? manifest.id : "";
	const prefix = customCardPrefix(packId);
	const cards = [];
	if (!Array.isArray(input.cards)) add("data/cards.json", "must be a list of cards");
	else input.cards.forEach((card, index) => {
		if (isObj(card)) cards.push(card);
		else add(`cards[${index}]`, "must be a card object");
	});
	const packCodes = /* @__PURE__ */ new Set();
	for (const card of cards) {
		const code = typeof card.id === "string" ? card.id : "";
		const at = `cards/${code || "?"}`;
		if (code === "") add(at, "card needs an id");
		else if (!code.startsWith(prefix)) add(at, `card code must start with "${prefix}"`);
		else if (!CARD_NUMBER.test(code.slice(prefix.length))) add(at, `card code must be "${prefix}<number>" with an optional face letter, e.g. "${prefix}01a"`);
		if (packCodes.has(code)) add(at, "card code is used by two cards");
		packCodes.add(code);
		runContentCheck(at, () => validateCard(card), add);
	}
	const knownCard = (code) => packCodes.has(code) || baseCardCodes.has(code) || (options.requiredPackCards?.has(code) ?? false);
	for (const card of cards) {
		const at = `cards/${String(card.id)}`;
		if (card.type === "hero_identity" && !knownCard(String(card.obligationCardId))) add(at, `obligationCardId "${String(card.obligationCardId)}" is in neither the pack nor the base game`);
		if (card.otherFaceId !== void 0 && !knownCard(String(card.otherFaceId))) add(at, `otherFaceId "${String(card.otherFaceId)}" is in neither the pack nor the base game`);
	}
	const cardNumbers = new Set([...packCodes].map((code) => digitsOf(code.slice(prefix.length))));
	const abilities = isObj(input.abilities) ? input.abilities : {};
	if (input.abilities !== void 0 && !isObj(input.abilities)) add("data/abilities.json", "must be a JSON object");
	for (const [id, definition] of Object.entries(abilities)) {
		const at = `abilities/${id}`;
		if (!PACK_ABILITY_ID.test(id) || !id.startsWith(prefix)) add(at, `ability id must be "${prefix}<card number>.<slug>"`);
		else if (!cardNumbers.has(digitsOf(id.slice(prefix.length).split(".")[0]))) add(at, "ability id names a card number the pack has no card for");
		if (has(baseAbilities, id)) add(at, "ability id is already defined by the base game");
		if (!isObj(definition)) {
			add(at, "must be an ability definition object");
			continue;
		}
		try {
			for (const problem of validateDefinition(definition)) add(at, problem);
			for (const path of bareKeywordsIn(definition)) add(at, `${path}: a keyword is an object such as { "name": "villainous" }, not a bare string`);
		} catch (error) {
			add(at, `could not be checked: ${errorText(error)}`);
		}
	}
	for (const card of cards) for (const ref of abilityRefsOf(card)) if (!has(abilities, ref) && !has(baseAbilities, ref)) add(`cards/${String(card.id)}`, `ability "${ref}" is defined by neither the pack nor the base game (not scripted yet)`, "unscripted-ability");
	const features = dslFeatures(abilities, campaignDefinitionsOf(Array.isArray(input.campaigns) ? input.campaigns : void 0));
	for (const feature of features) if (!supported.has(feature)) add("abilities", `uses DSL feature "${feature}", which this game version lacks`);
	const declared = manifest.requires?.dslFeatures;
	if (Array.isArray(declared) && declared.join("\n") !== features.join("\n")) add("pack.json requires.dslFeatures", `must list exactly the features the abilities use: ${features.join(", ")}`);
	checkFiles(input, add);
	checkCover(input, add);
	const isPackFace = (code) => code.startsWith(prefix) && CARD_NUMBER.test(code.slice(prefix.length)) && cardNumbers.has(digitsOf(code.slice(prefix.length)));
	const officialById = baseCardsById(options.baseCards);
	const officialPictures = officialCardsByPictureCode(options.baseCards ?? PLAYABLE_CARDS);
	const ruleBlock = manifest.houseRule;
	const isRuleFace = (code) => manifest.kind === "house-rule" && officialPictures.has(code) && isObj(ruleBlock) && houseRuleMayRebuild(ruleBlock, code);
	checkLanguagesAndArt(input, (code) => knownCard(code) || isPackFace(code), (code) => isPackFace(code) || isRuleFace(code), add);
	checkHouseRule(input, officialById, add);
	checkStagePictures(input, cards, add);
	const deckIds = /* @__PURE__ */ new Set();
	const decks = input.decks;
	if (decks !== void 0 && !Array.isArray(decks)) add("data/decks.json", "must be a list of decks");
	for (const [index, deck] of (Array.isArray(decks) ? decks : []).entries()) {
		if (!isObj(deck)) {
			add(`decks[${index}]`, "must be a deck object");
			continue;
		}
		const id = typeof deck.id === "string" ? deck.id : "";
		const at = `decks/${id || index}`;
		if (!id.startsWith(`${packId}-`) || packId === "") add(at, `deck id must start with "${packId}-"`);
		if (deckIds.has(id)) add(at, "deck id is used by two decks");
		deckIds.add(id);
		runContentCheck(at, () => validateStarterDeck(deck), add);
		if (!knownCard(String(deck.identityCardId))) add(at, `identity "${String(deck.identityCardId)}" is in neither the pack nor the base game`);
		for (const entry of Array.isArray(deck.cards) ? deck.cards : []) {
			if (!isObj(entry)) {
				add(at, "every deck line must be an object");
				continue;
			}
			if (!knownCard(String(entry.cardId))) add(at, `card "${String(entry.cardId)}" is in neither the pack nor the base game`);
			if (typeof entry.quantity !== "number" || !Number.isInteger(entry.quantity) || entry.quantity < 1) add(at, `card "${String(entry.cardId)}" needs a whole quantity of at least 1`);
		}
	}
	checkEncounterSets(input, cards, packId, options, add);
	checkScenarios(input, cards, packId, options, add);
	const campaigns = input.campaigns;
	if (campaigns !== void 0 && !Array.isArray(campaigns)) add("data/campaigns.json", "must be a list of campaigns");
	else if (campaigns !== void 0) {
		const required = options.requiredPackContent;
		const requiredCards = new Set((required?.cards ?? []).map((card) => card.id));
		checkPackCampaigns({
			packId,
			campaigns,
			packScenarioIds: new Set((Array.isArray(input.scenarios) ? input.scenarios : []).flatMap((scenario) => isObj(scenario) && typeof scenario.id === "string" ? [scenario.id] : [])),
			packSetIds: new Set((Array.isArray(input.encounterSets) ? input.encounterSets : []).flatMap((set) => isObj(set) && typeof set.id === "string" ? [set.id] : [])),
			isCardId: (code) => knownCard(code) || requiredCards.has(code),
			required: {
				scenarios: required?.scenarios ?? [],
				encounterSets: required?.encounterSets ?? []
			},
			listedFiles: new Set(Array.isArray(manifest.files) ? manifest.files.flatMap((f) => isObj(f) && typeof f.path === "string" ? [f.path] : []) : []),
			add
		});
	}
	checkAchievements(input, cards, packId, add);
	for (const message of packCatalogFieldProblems(input.manifest)) add("pack.json", message);
}
/**
* The pack's achievements (docs/custom-content-packs.md §11.12): shape, limits, unique ids, and conditions that name only
* this pack's own heroes, scenarios, campaigns and (for a house rule) own toggle.
*/
function checkAchievements(input, cards, packId, add) {
	const { manifest } = input;
	const idsOf = (list) => new Set((Array.isArray(list) ? list : []).flatMap((one) => isObj(one) && typeof one.id === "string" ? [one.id] : []));
	const rule = manifest.houseRule;
	const toggle = manifest.kind === "house-rule" && isObj(rule) && Array.isArray(rule.traitAdditions) && rule.traitAdditions.length > 0 && rule.enablesMode === void 0;
	const problems = packAchievementProblems(manifest.achievements, {
		packId,
		heroIds: new Set(cards.filter((card) => card.type === "hero_identity").map((card) => String(card.id))),
		scenarioIds: idsOf(input.scenarios),
		campaignIds: idsOf(input.campaigns),
		houseRuleToggle: toggle
	});
	for (const message of problems) add("pack.json achievements", message);
}
/**
* The pack's encounter sets (docs/custom-content-packs.md section 5.1): ids under the pack's id, none twice, each
* passing the content schema's checks and carrying no feature a pack set cannot use yet. Every encounter set id a card
* of the pack names under the pack's id, and every identity's nemesis set, must be one of these.
*/
function checkEncounterSets(input, cards, packId, options, add) {
	const sets = input.encounterSets;
	if (sets !== void 0 && !Array.isArray(sets)) add("data/encounter-sets.json", "must be a list of encounter sets");
	const ids = /* @__PURE__ */ new Set();
	for (const [index, set] of (Array.isArray(sets) ? sets : []).entries()) {
		if (!isObj(set)) {
			add(`encounterSets[${index}]`, "must be an encounter set object");
			continue;
		}
		const id = typeof set.id === "string" ? set.id : "";
		const at = `encounterSets/${id || index}`;
		if (!id.startsWith(`${packId}-`) || packId === "") add(at, `encounter set id must start with "${packId}-"`);
		if (ids.has(id)) add(at, "encounter set id is used by two sets");
		if (isBaseEncounterSetId(id)) add(at, "encounter set id is a base-game set id (the base game always wins)");
		ids.add(id);
		runContentCheck(at, () => validateEncounterSet(set), add);
		if (!Array.isArray(set.packCodes)) add(at, "packCodes must be a list");
		for (const field of UNSUPPORTED_SET_FIELDS) if (set[field] !== void 0) add(at, `"${field}" is not available to a pack's encounter set yet`);
		const nemesisOf = cards.find((card) => card.type === "hero_identity" && card.nemesisEncounterSetId === id);
		if (set.nemesisOfIdentityId !== void 0) {
			const owner = cards.find((card) => card.id === set.nemesisOfIdentityId);
			if (!owner || owner.type !== "hero_identity") add(at, `nemesisOfIdentityId "${String(set.nemesisOfIdentityId)}" is not a hero identity of this pack`);
			else if (owner.nemesisEncounterSetId !== id) add(at, `the identity names "${String(owner.nemesisEncounterSetId)}" as its nemesis set, not this one`);
		} else if (nemesisOf) add(at, `is ${String(nemesisOf.id)}'s nemesis set, so it needs nemesisOfIdentityId (or it is offered as a modular set)`);
	}
	const required = new Set((options.requiredPackContent?.encounterSets ?? []).map((set) => set.id));
	const belongsToPack = (id) => id === packId || id.startsWith(`${packId}-`);
	for (const card of cards) {
		const at = `cards/${String(card.id)}`;
		for (const id of Array.isArray(card.encounterSetIds) ? card.encounterSetIds : []) {
			if (typeof id !== "string") continue;
			if (belongsToPack(id)) {
				if (!ids.has(id)) add(at, `encounter set "${id}" has no record in the pack's encounter sets`);
			} else if (!required.has(id)) add(at, `encounter set "${id}" is not this pack's: a card may not join a base-game set (RRG 1.8 p. 29)`);
		}
		const nemesis = card.type === "hero_identity" ? card.nemesisEncounterSetId : void 0;
		if (typeof nemesis === "string" && belongsToPack(nemesis) && !ids.has(nemesis)) add(at, `nemesis set "${nemesis}" has no record in the pack's encounter sets`);
	}
}
/**
* A `house-rule` pack (docs/custom-content-packs.md §11.11): its `houseRule` block, and nothing a house rule may not
* carry. It adds no scenario, encounter set or campaign; each trait addition names an official card face
* (`officialFaceOfCode`) once and only adds traits; and the rule does something (adds traits, enables a mode, or adds
* cards). Any other kind of pack may not carry a `houseRule`.
*
* Its cards (#890 item 13): only identity-specific cards for an official hero that no deck must hold
* (`PlayerCard.optionalForIdentity`, aspect `hero:<official identity id>`), such as "Don't Make Me Angry!" for Hulk
* (`hulk-angry-bf`, "Permanent. Setup."), with their abilities and the starter decks that use them. Official decks
* stay legal without them, and a deck takes them only by listing them.
*/
function checkHouseRule(input, officialById, add) {
	const { manifest } = input;
	const at = (field) => `pack.json ${field}`;
	const rule = manifest.houseRule;
	if (manifest.kind !== "house-rule") {
		if (rule !== void 0) add(at("houseRule"), "only a \"house-rule\" pack may carry a house rule");
		return;
	}
	if (!isObj(rule)) {
		add(at("houseRule"), "a house-rule pack needs its houseRule: { traitAdditions?, enablesMode? }");
		return;
	}
	for (const key of Object.keys(rule)) if (key !== "traitAdditions" && key !== "enablesMode") add(at(`houseRule.${key}`), "is not a house rule field");
	const lengthOf = (value) => Array.isArray(value) ? value.length : 0;
	const cards = Array.isArray(input.cards) ? input.cards : [];
	for (const [index, card] of cards.entries()) {
		const aspect = isObj(card) && typeof card.aspect === "string" ? card.aspect : "";
		const identityId = aspect.startsWith("hero:") ? aspect.slice(5) : "";
		const official = officialById.get(identityId);
		if (!isObj(card) || card.optionalForIdentity !== true || official?.type !== "hero_identity") add(`data/cards.json[${index}]`, "a house-rule pack adds only cards for an official hero that no deck must hold (optionalForIdentity, aspect hero:<official identity id>): it changes official ones otherwise");
	}
	if (cards.length === 0 && Object.keys(isObj(input.abilities) ? input.abilities : {}).length > 0) add("data/abilities.json", "a house-rule pack carries no abilities (its rules are data, or the game's own)");
	if (cards.length === 0 && lengthOf(input.decks) > 0) add("data/decks.json", "a house-rule pack carries none");
	for (const [field, path] of [
		["scenarios", "data/scenarios.json"],
		["encounterSets", "data/encounter-sets.json"],
		["campaigns", "data/campaigns.json"]
	]) if (lengthOf(input[field]) > 0) add(path, "a house-rule pack carries none");
	if (manifest.altArt !== void 0) add(at("altArt"), "a house rule's faces are its cards/<lang>/<code>.webp pictures, not altArt");
	const mode = rule.enablesMode;
	if (mode !== void 0 && !PACK_HOUSE_RULE_MODES.includes(mode)) add(at("houseRule.enablesMode"), `must be one of ${PACK_HOUSE_RULE_MODES.join(", ")}`);
	const additions = rule.traitAdditions;
	if (mode !== void 0 && lengthOf(additions) > 0) add(at("houseRule"), "enablesMode and traitAdditions cannot be combined: make two packs");
	if (additions !== void 0 && !Array.isArray(additions)) {
		add(at("houseRule.traitAdditions"), "must be a list of { code, traits }");
		return;
	}
	if (mode === void 0 && lengthOf(additions) === 0 && cards.length === 0) add(at("houseRule"), "does nothing: give it traitAdditions, enablesMode or a card for an official hero");
	const seen = /* @__PURE__ */ new Set();
	for (const [index, addition] of (Array.isArray(additions) ? additions : []).entries()) {
		const where = at(`houseRule.traitAdditions[${index}]`);
		if (!isObj(addition)) {
			add(where, "must be { code, traits }");
			continue;
		}
		for (const key of Object.keys(addition)) if (key !== "code" && key !== "traits") add(`${where}.${key}`, "is not a trait addition field (traits are only added)");
		const code = typeof addition.code === "string" ? addition.code : "";
		if (code === "" || officialFaceOfCode(code, officialById) === void 0) add(where, `code "${code}" is not a face of an official card (a card code, or a hero identity's alter-ego "b")`);
		if (seen.has(code)) add(where, `code "${code}" is listed twice`);
		seen.add(code);
		const traits = addition.traits;
		if (!Array.isArray(traits) || traits.length === 0 || traits.some((name) => typeof name !== "string" || name.trim() === "" || name.length > 40)) add(where, "traits must list at least one trait name");
	}
}
/** `EncounterSet` fields the generic pack path does not build yet. */
var UNSUPPORTED_SET_FIELDS = [
	"campaignSpecific",
	"competitiveOnly",
	"side",
	"separateDecks",
	"singleVillainOnly",
	"extraModular",
	"autoIncluded"
];
/**
* The pack's scenarios: the content schema's own checks, ids under the pack's id, and the villain, main scheme and
* sets resolving to the pack or the base game, with only the fields a pack scenario may carry
* (`customScenarioProblems`, the same check the game builds from).
*/
function checkScenarios(input, cards, packId, options, add) {
	const scenarios = input.scenarios;
	if (scenarios !== void 0 && !Array.isArray(scenarios)) add("data/scenarios.json", "must be a list of scenarios");
	const ids = /* @__PURE__ */ new Set();
	const checked = [];
	for (const [index, scenario] of (Array.isArray(scenarios) ? scenarios : []).entries()) {
		if (!isObj(scenario)) {
			add(`scenarios[${index}]`, "must be a scenario object");
			continue;
		}
		const id = typeof scenario.id === "string" ? scenario.id : "";
		const at = `scenarios/${id || index}`;
		if (!id.startsWith(`${packId}-`) || packId === "") add(at, `scenario id must start with "${packId}-"`);
		if (ids.has(id)) add(at, "scenario id is used by two scenarios");
		if (isBaseScenarioId(id)) add(at, "scenario id is a base-game scenario id (the base game always wins)");
		ids.add(id);
		if (typeof scenario.packCode === "string" && scenario.packCode !== packId) add(at, `packCode must be the pack's id "${packId}"`);
		let problems = 0;
		runContentCheck(at, () => {
			const result = validateScenario(scenario);
			problems = result.errors.length;
			return result;
		}, add);
		if (problems === 0) checked.push(scenario);
	}
	const custom = {
		cards: [...cards, ...options.requiredPackContent?.cards ?? []],
		encounterSets: [...(Array.isArray(input.encounterSets) ? input.encounterSets : []).filter(isObj), ...options.requiredPackContent?.encounterSets ?? []],
		scenarios: checked
	};
	for (const scenario of checked) try {
		for (const problem of customScenarioProblems(scenario, custom)) add(`scenarios/${String(scenario.id)}`, problem);
	} catch (error) {
		add(`scenarios/${String(scenario.id)}`, `could not be checked: ${errorText(error)}`);
	}
}
var digitsOf = (cardNumber) => cardNumber.replace(/[a-z]$/, "");
/** Runs one of `@mc/content`'s validators and reports what it finds; a validator that throws on bad shape is an issue. */
function runContentCheck(path, check, add) {
	try {
		for (const message of check().errors) add(path, message);
	} catch (error) {
		add(path, `could not be checked: ${errorText(error)}`);
	}
}
function checkManifestFields(manifest, add) {
	const at = (field) => `pack.json ${field}`;
	if (manifest.schema !== 1) add(at("schema"), `must be 1`);
	if (typeof manifest.id !== "string" || !isPackId(manifest.id)) add(at("id"), "must be lowercase letters, digits and single dashes, at most 64 characters");
	if (typeof manifest.version !== "string" || !SEMVER.test(manifest.version)) add(at("version"), "must be semver");
	if (!PACK_KINDS.includes(manifest.kind)) add(at("kind"), `must be one of ${PACK_KINDS.join(", ")}`);
	for (const field of [
		"name",
		"description",
		"license"
	]) if (typeof manifest[field] !== "string" || manifest[field].trim() === "") add(at(field), "must be a non-empty string");
	if (!Array.isArray(manifest.authors) || manifest.authors.length === 0 || manifest.authors.some((a) => typeof a !== "string" || a.trim() === "")) add(at("authors"), "must list at least one author");
	const requires = manifest.requires;
	if (!isObj(requires)) add(at("requires"), "is required");
	else {
		if (typeof requires.app !== "string" || requires.app.trim() === "") add(at("requires.app"), "must be a semver range");
		if (!Array.isArray(requires.dslFeatures)) add(at("requires.dslFeatures"), "must be a list");
		if (!Array.isArray(requires.packs) || requires.packs.some((p) => typeof p !== "string" || !isPackId(p))) add(at("requires.packs"), "must be a list of pack ids");
		else if (requires.packs.includes(manifest.id)) add(at("requires.packs"), "a pack cannot require itself");
	}
	const contents = manifest.contents;
	if (!isObj(contents) || typeof contents.cards !== "string") add(at("contents.cards"), "must name the cards file");
	if (!Array.isArray(manifest.files)) add(at("files"), "must be a list");
	if (typeof manifest.totalBytes !== "number" || !Number.isInteger(manifest.totalBytes) || manifest.totalBytes < 0) add(at("totalBytes"), "must be a whole number");
	if (manifest.pictures !== void 0 && !isObj(manifest.pictures)) add(at("pictures"), "must be an object");
	checkCredits(manifest, add);
}
var ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
/** The optional credit fields: permission, template credit and translators. */
function checkCredits(manifest, add) {
	const at = (field) => `pack.json ${field}`;
	const text = (value) => typeof value === "string" && value.trim() !== "";
	const permission = manifest.permission;
	if (permission !== void 0) {
		if (!isObj(permission)) add(at("permission"), "must be an object");
		else {
			if (!text(permission.by)) add(at("permission.by"), "must say who gave permission");
			if (permission.date !== void 0 && (typeof permission.date !== "string" || !ISO_DATE.test(permission.date))) add(at("permission.date"), "must be YYYY-MM-DD");
			for (const field of [
				"evidence",
				"scope",
				"note"
			]) if (permission[field] !== void 0 && !text(permission[field])) add(at(`permission.${field}`), "must be text");
			const status = permission.status;
			if (status !== void 0 && !PACK_PERMISSION_STATUSES.includes(status)) add(at("permission.status"), `must be one of ${PACK_PERMISSION_STATUSES.join(", ")}`);
			const languages = permission.languages;
			if (languages !== void 0 && (!Array.isArray(languages) || languages.some((lang) => typeof lang !== "string" || !isLanguageTag(lang)))) add(at("permission.languages"), "must be a list of language tags");
			if (status === "granted") {
				for (const field of [
					"date",
					"evidence",
					"scope"
				]) if (permission[field] === void 0) add(at(`permission.${field}`), "is required when the status is granted");
				if (languages === void 0) add(at("permission.languages"), "is required when the status is granted");
			}
		}
	}
	if (manifest.templateCredit !== void 0 && !text(manifest.templateCredit)) add(at("templateCredit"), "must be text");
	const translators = manifest.translators;
	if (translators !== void 0) {
		if (!isObj(translators)) add(at("translators"), "must map language tags to names");
		else for (const [lang, name] of Object.entries(translators)) if (!isLanguageTag(lang) || !text(name)) add(at(`translators.${lang}`), "needs a language tag and a name");
	}
}
/**
* `languages`, the per-language pictures under `cards/<lang>/<code>.webp` and `altArt`
* (docs/custom-content-packs.md section 5.1): tags are legal, `base` is one of `available`, every picture is of one
* of the pack's cards in an available language, and every alternate art names a card the game knows and a listed file.
*/
function checkLanguagesAndArt(input, knownCard, isPackFace, add) {
	const { manifest } = input;
	const at = (field) => `pack.json ${field}`;
	const languages = manifest.languages;
	let available;
	if (languages !== void 0) {
		if (!isObj(languages)) add(at("languages"), "must be { base, available }");
		else {
			const list = languages.available;
			if (!Array.isArray(list) || list.length === 0 || list.some((l) => typeof l !== "string" || !isLanguageTag(l))) add(at("languages.available"), "must list language tags such as \"en\"");
			else {
				available = new Set(list);
				if (available.size !== list.length) add(at("languages.available"), "lists a language twice");
				if (typeof languages.base !== "string" || !available.has(languages.base)) add(at("languages.base"), "must be one of the available languages");
			}
			if (languages.text !== void 0 && (typeof languages.text !== "string" || !isLanguageTag(languages.text))) add(at("languages.text"), "must be a language tag");
		}
	}
	const listed = new Set(Array.isArray(manifest.files) ? manifest.files.flatMap((f) => isObj(f) && typeof f.path === "string" ? [f.path] : []) : []);
	for (const path of listed) {
		const picture = parsePackCardImagePath(path);
		if (!picture) continue;
		if (!available) add(path, "card pictures need \"languages\" in pack.json");
		else if (!available.has(picture.lang)) add(path, `language "${picture.lang}" is not in languages.available`);
		if (!isPackFace(picture.code)) add(path, `"${picture.code}" is not a card of this pack` + (manifest.kind === "house-rule" ? " (a house rule rebuilds only its trait additions' faces, or the Balanced cards for enablesMode balanced)" : ""));
	}
	const altArt = manifest.altArt;
	if (altArt === void 0) return;
	if (!isObj(altArt)) {
		add(at("altArt"), "must map languages to card codes to file paths");
		return;
	}
	for (const [lang, byCode] of Object.entries(altArt)) {
		if (!isObj(byCode)) {
			add(at(`altArt.${lang}`), "must map card codes to file paths");
			continue;
		}
		if (!isLanguageTag(lang) || available && !available.has(lang)) add(at(`altArt.${lang}`), "language is not in languages.available");
		for (const [code, path] of Object.entries(byCode)) {
			if (!knownCard(code)) add(at(`altArt.${lang}.${code}`), "is a card neither the pack nor the base game has");
			if (typeof path !== "string" || !listed.has(path)) add(at(`altArt.${lang}.${code}`), `"${String(path)}" is not a listed file`);
		}
	}
}
/**
* A villain stage and a main scheme stage and side each have a lettered picture (`packStagedPictureCodes`: `01`, `01b`,
* `01c`; `02a` ... `02f`). A pack that ships pictures for such a card (any picture of its number, in the base language)
* ships every one of them, so no stage silently draws another stage's picture. A pack with none at all is fine: the
* card draws its generated frame.
*/
function checkStagePictures(input, cards, add) {
	const languages = input.manifest.languages;
	const base = isObj(languages) && typeof languages.base === "string" ? languages.base : void 0;
	if (!base || !Array.isArray(input.manifest.files)) return;
	const shipped = /* @__PURE__ */ new Set();
	for (const f of input.manifest.files) {
		const picture = isObj(f) && typeof f.path === "string" ? parsePackCardImagePath(f.path) : void 0;
		if (picture?.lang === base) shipped.add(picture.code);
	}
	for (const card of cards) {
		const id = String(card.id);
		const wanted = packStagedPictureCodes(card);
		if (wanted.length < 2) continue;
		const number = digitsOf(id);
		if (![...shipped].some((code) => digitsOf(code) === number)) continue;
		for (const code of wanted) if (!shipped.has(code)) add(`cards/${id}`, `stage picture "cards/${base}/${code}.webp" is not a listed file`);
	}
}
/** The narrowest and widest a cover may be, as width over height: portrait box art (600x984 is 0.61, a card 0.71). */
var COVER_ASPECT = {
	min: .5,
	max: .8
};
/** The smallest and largest a cover may be on its long side, in pixels. */
var COVER_HEIGHT = {
	min: 300,
	max: 4096
};
/**
* The store cover (`pack.json` `cover`): a listed `.webp` file of the pack, a real WebP under `PACK_COVER_MAX_BYTES`,
* in portrait (`COVER_ASPECT`) and of a sane size (`COVER_HEIGHT`). It becomes the catalog's thumbnail (`preview.ts`).
*/
function checkCover(input, add) {
	const cover = input.manifest.cover;
	if (cover === void 0) return;
	const at = "pack.json cover";
	if (typeof cover !== "string" || !isPackCoverPath(cover)) {
		add(at, "must be the path of a .webp file in the pack, such as \"cover.webp\"");
		return;
	}
	const bytes = input.files instanceof Map ? input.files.get(cover) : void 0;
	if (!(bytes instanceof Uint8Array)) {
		add(at, `"${cover}" is not a file of the pack`);
		return;
	}
	if (bytes.length > 1e6) add(at, `"${cover}" is ${bytes.length} bytes, more than a cover's ${PACK_COVER_MAX_BYTES}`);
	const size = webpSize(bytes);
	if (!size) {
		add(at, `"${cover}" is not a WebP picture`);
		return;
	}
	const { width, height } = size;
	const aspect = width / height;
	if (aspect < COVER_ASPECT.min || aspect > COVER_ASPECT.max) add(at, `"${cover}" is ${width}x${height}: a cover is portrait, about 600x984 (width/height 0.5 to 0.8)`);
	if (height < COVER_HEIGHT.min || height > COVER_HEIGHT.max) add(at, `"${cover}" is ${width}x${height}: its height must be ${COVER_HEIGHT.min} to ${COVER_HEIGHT.max} pixels`);
}
function checkFiles(input, add) {
	const { manifest, files } = input;
	if (!(files instanceof Map)) {
		add("files", "the pack's files must be a Map of path to bytes");
		return;
	}
	for (const [path, bytes] of files) if (!(bytes instanceof Uint8Array)) add(String(path), "file content must be bytes");
	if (!Array.isArray(manifest.files)) return;
	const listed = /* @__PURE__ */ new Set();
	let total = 0;
	for (const entry of manifest.files) {
		if (!isObj(entry) || typeof entry.path !== "string") {
			add("pack.json files", "every entry needs a string path");
			continue;
		}
		const path = entry.path;
		if (!isSafePackPath(path)) {
			add(path, "unsafe file path (must be relative, with / separators and no .. or empty parts)");
			continue;
		}
		if (path === "pack.json") add(path, "pack.json does not list itself");
		if (listed.has(path)) add(path, "listed twice");
		listed.add(path);
		if (typeof entry.sha256 !== "string" || !SHA256.test(entry.sha256)) {
			add(path, "sha256 must be 64 lowercase hex characters");
			continue;
		}
		if (typeof entry.bytes !== "number" || !Number.isInteger(entry.bytes) || entry.bytes < 0) {
			add(path, "bytes must be a whole number");
			continue;
		}
		const bytes = files.get(path);
		if (!(bytes instanceof Uint8Array)) {
			add(path, "listed in pack.json but missing from the pack");
			continue;
		}
		total += entry.bytes;
		if (bytes.length !== entry.bytes) add(path, `size is ${bytes.length} bytes, pack.json says ${entry.bytes}`);
		else if (sha256Hex(bytes) !== entry.sha256) add(path, "sha256 does not match pack.json");
	}
	for (const path of files.keys()) if (!listed.has(path)) add(path, "in the pack but not listed in pack.json");
	if (Number.isInteger(manifest.totalBytes) && manifest.totalBytes !== total) add("pack.json totalBytes", `is ${manifest.totalBytes}, the listed files add up to ${total}`);
	for (const required of REQUIRED_PACK_FILES) {
		const bytes = files.get(required);
		if (!(bytes instanceof Uint8Array)) add(required, "required file is missing");
		else if (bytes.length === 0) add(required, "required file is empty");
	}
	if (isObj(manifest.contents)) {
		for (const [role, path] of Object.entries(manifest.contents)) if (typeof path === "string" && !listed.has(path)) add(`pack.json contents.${role}`, `"${path}" is not a listed file`);
	}
	if (isObj(manifest.pictures)) for (const [role, byCard] of Object.entries(manifest.pictures)) {
		if (!isObj(byCard)) {
			add(`pack.json pictures.${role}`, "must map card codes to file paths");
			continue;
		}
		for (const [code, path] of Object.entries(byCard)) if (typeof path !== "string" || !listed.has(path)) add(`pack.json pictures.${role}.${code}`, `"${String(path)}" is not a listed file`);
	}
}
/**
* Where an ability gives or names a keyword as a bare string (`"keyword": "villainous"`) instead of a keyword object
* (`{ "name": "villainous" }`): the engine reads `keyword.name`, so the grant was ignored without a word (issue #1012,
* a community pack's Twisted Allegiance). Every `keyword` field an ability definition holds is a keyword object.
*/
function bareKeywordsIn(value, path = "") {
	if (Array.isArray(value)) return value.flatMap((item, i) => bareKeywordsIn(item, `${path}[${i}]`));
	if (!isObj(value)) return [];
	return Object.entries(value).flatMap(([key, child]) => {
		const at = path ? `${path}.${key}` : key;
		return key === "keyword" && typeof child === "string" ? [at] : bareKeywordsIn(child, at);
	});
}
/** Every ability id a card record names, on any face. */
function abilityRefsOf(value) {
	const refs = [];
	const visit = (node, key) => {
		if (Array.isArray(node)) for (const item of node) visit(item, key);
		else if (isObj(node)) {
			if (key === "abilities" && typeof node.id === "string") refs.push(node.id);
			for (const [childKey, child] of Object.entries(node)) visit(child, childKey);
		}
	};
	visit(value, "");
	return refs;
}
var decoder = new TextDecoder();
/**
* Builds a `PackInput` from what a client holds after unzipping: `pack.json` parsed, and the files by path. Parses the
* data files `contents` names. A file that is missing or not JSON is thrown as an `Error` naming it, so a caller can
* show "this pack is damaged"; everything else is left to `validatePack`.
*/
function readPackInput(manifest, files) {
	const parse = (path) => {
		if (path === void 0) return void 0;
		const bytes = files.get(path);
		if (!bytes) throw new Error(`${path}: missing from the pack`);
		try {
			return JSON.parse(decoder.decode(bytes));
		} catch {
			throw new Error(`${path}: not valid JSON`);
		}
	};
	const list = (path) => {
		const parsed = parse(path);
		if (parsed === void 0) return void 0;
		if (!Array.isArray(parsed)) throw new Error(`${path}: must be a JSON array`);
		return parsed;
	};
	const abilities = parse(manifest.contents.abilities) ?? {};
	if (typeof abilities !== "object" || abilities === null || Array.isArray(abilities)) throw new Error(`${manifest.contents.abilities}: must be a JSON object`);
	const decks = list(manifest.contents.decks);
	const scenarios = list(manifest.contents.scenarios);
	const encounterSets = list(manifest.contents.encounterSets);
	const campaigns = list(manifest.contents.campaigns);
	return {
		manifest,
		files,
		cards: list(manifest.contents.cards) ?? [],
		abilities,
		...decks ? { decks } : {},
		...scenarios ? { scenarios } : {},
		...encounterSets ? { encounterSets } : {},
		...campaigns ? { campaigns } : {}
	};
}
// src/packs/pack-load.ts
/**
* Reading and validating one installed pack's files into a `PackRuntime` (docs/custom-content-packs.md §7.4). Plain and
* synchronous: `pack-load.worker.ts` runs it off the main thread, and `load-client.ts` runs it here when it has no worker.
*/
/** The most issues a skip reason spells out; the rest are counted. */
var REASON_ISSUES = 3;
var NO_REQUIRED_CONTENT = {
	cards: [],
	encounterSets: [],
	scenarios: []
};
/**
* Reads and validates one installed pack's files. `required` is the content of the loaded packs its manifest
* `requires.packs` lists, so its scenarios and campaigns may name a required pack's villain, sets and scenarios. Never throws: a pack that cannot be read, fails `validatePack` or needs a feature this client
* lacks comes back as a reason the store screen can show.
*/
function loadPackRuntime(manifest, files, required = NO_REQUIRED_CONTENT) {
	try {
		const range = manifest.requires?.app;
		if (range && !satisfiesApp(range, "1.0.0")) return {
			ok: false,
			reason: `Needs app ${range} (this is ${CLIENT_VERSION})`
		};
		const missing = (manifest.requires?.dslFeatures ?? []).filter((feature) => !SUPPORTED_DSL_FEATURES.includes(feature));
		if (missing.length > 0) return {
			ok: false,
			reason: `Needs newer app features: ${missing.join(", ")}`
		};
		if (!PLAYABLE_PACK_KINDS.includes(manifest.kind)) return {
			ok: false,
			reason: `This game can't play ${manifest.kind} packs yet`
		};
		const input = readPackInput(manifest, files);
		const issues = validatePack(input, {
			requiredPackCards: new Set(required.cards.map((card) => card.id)),
			requiredPackContent: required
		});
		if (issues.length > 0) {
			const shown = issues.slice(0, REASON_ISSUES).map((issue) => `${issue.path}: ${issue.message}`);
			const more = issues.length - shown.length;
			return {
				ok: false,
				reason: `Failed validation: ${shown.join("; ")}${more > 0 ? ` (and ${more} more)` : ""}`
			};
		}
		return {
			ok: true,
			runtime: {
				id: manifest.id,
				version: manifest.version,
				name: manifest.name,
				...(manifest.authors?.length ?? 0) > 0 ? { authors: manifest.authors } : {},
				requires: manifest.requires?.packs ?? [],
				cards: input.cards,
				abilities: input.abilities,
				decks: input.decks ?? [],
				...(input.scenarios?.length ?? 0) > 0 ? { scenarios: input.scenarios } : {},
				...(input.encounterSets?.length ?? 0) > 0 ? { encounterSets: input.encounterSets } : {},
				...packCampaignsOf(input.campaigns).length > 0 ? { campaigns: packCampaignsOf(input.campaigns) } : {},
				...parsePackAchievements(manifest.achievements).length > 0 ? { achievements: parsePackAchievements(manifest.achievements) } : {},
				...manifest.houseRule ? { houseRule: {
					...manifest.houseRule,
					description: manifest.description
				} } : {},
				...parsePackWave(manifest.wave) ? { wave: parsePackWave(manifest.wave) } : {},
				...parsePackUnlock(manifest.unlock) !== "open" ? { unlock: parsePackUnlock(manifest.unlock) } : {}
			}
		};
	} catch (error) {
		return {
			ok: false,
			reason: `Could not be loaded: ${error instanceof Error ? error.message : String(error)}`
		};
	}
}
// src/packs/load-client.ts
var spawnLoadWorker = () => {
	if (typeof Worker === "undefined") return null;
	try {
		return new Worker(new URL(
			/* @vite-ignore */
			"/assets/pack-load.worker-Bq1XH1Oj.js",
			"" + import.meta.url
		), {
			type: "module",
			name: "mc-pack-load"
		});
	} catch {
		return null;
	}
};
/** How long the worker may take before the load runs here instead. */
var LOAD_IDLE_MS = 6e4;
function loadInWorker(manifest, files, required, factory = spawnLoadWorker, idleMs = LOAD_IDLE_MS, reread) {
	const here = () => loadPackRuntime(manifest, files, required);
	const worker = factory();
	if (!worker) return Promise.resolve(here());
	return new Promise((resolve) => {
		let settled = false;
		let posted = false;
		let timer;
		const end = () => {
			settled = true;
			clearTimeout(timer);
			worker.onmessage = null;
			worker.onerror = null;
			worker.onmessageerror = null;
			worker.terminate();
		};
		const fallback = () => {
			if (settled) return;
			end();
			if (!posted) return resolve(here());
			const stopped = {
				ok: false,
				reason: "The pack loader stopped before it finished"
			};
			if (!reread) return resolve(stopped);
			reread().then((again) => resolve(typeof again === "string" ? {
				ok: false,
				reason: `Damaged: ${again}`
			} : loadPackRuntime(manifest, again, required)), () => resolve(stopped));
		};
		worker.onmessage = (event) => {
			if (settled) return;
			end();
			resolve(event.data);
		};
		worker.onerror = fallback;
		worker.onmessageerror = fallback;
		timer = setTimeout(fallback, idleMs);
		try {
			const transfer = [...new Set([...files.values()].map((bytes) => bytes.buffer))];
			worker.postMessage({
				manifest,
				files,
				required
			}, transfer);
			posted = true;
		} catch {
			fallback();
		}
	});
}
// src/packs/active-packs.ts
var defaultLoader = (manifest, files, required, reread) => loadInWorker(manifest, files, required, spawnLoadWorker, LOAD_IDLE_MS, reread);
var statuses = [];
var listeners = /* @__PURE__ */ new Set();
var generation = 0;
var sharedStore;
/** The app's one pack store: the Mod Store installs and removes through it, so its cached blob URLs are revoked on the same instance the art reads from. */
function sharedPackStore() {
	sharedStore ??= new IdbPackStore();
	return sharedStore;
}
/** The outcome of the last load, one entry per installed pack. */
function activePackStatuses() {
	return statuses;
}
/** Calls `listener` after each load finishes; returns the unsubscribe. */
function onActivePackStatuses(listener) {
	listeners.add(listener);
	return () => void listeners.delete(listener);
}
async function readFiles(store, pack) {
	const files = /* @__PURE__ */ new Map();
	for (const entry of pack.manifest.files) try {
		const blob = await store.fileBlob(pack.id, entry.path);
		if (!blob) return `${entry.path} is missing from the store`;
		files.set(entry.path, new Uint8Array(await blob.arrayBuffer()));
	} catch (error) {
		return `${entry.path} could not be read (${error instanceof Error ? error.message : String(error)})`;
	}
	return files;
}
/**
* Loads every installed pack from `store` and replaces the app's loaded set with the ones that pass. Packs are tried in
* install order, and a pack that lists `requires.packs` is retried after the others, so it loads after what it needs.
* Resolves to the status of each pack. A newer call supersedes an older one still running: only the newest call's
* result is applied.
*/
async function loadActivePacks(store, load = defaultLoader) {
	const mine = ++generation;
	let installed;
	try {
		installed = (await store.list()).sort((a, b) => a.installedAt.localeCompare(b.installedAt));
	} catch {
		installed = [];
	}
	const loaded = /* @__PURE__ */ new Map();
	const skipped = /* @__PURE__ */ new Map();
	const notes = /* @__PURE__ */ new Map();
	const baseDeckIds = new Set(POOL_STARTER_DECKS.map((deck) => deck.id));
	const deckOwner = /* @__PURE__ */ new Map();
	const scenarioOwner = /* @__PURE__ */ new Map();
	const setOwner = /* @__PURE__ */ new Map();
	let pending = installed;
	for (let progress = true; progress && pending.length > 0;) {
		progress = false;
		const waiting = [];
		for (const pack of pending) {
			const needs = pack.manifest.requires?.packs ?? [];
			const absent = needs.filter((id) => !loaded.has(id));
			if (absent.length > 0) {
				skipped.set(pack.id, `Needs ${absent.join(", ")} to be installed and working`);
				waiting.push(pack);
				continue;
			}
			const files = await readFiles(store, pack);
			const result = typeof files === "string" ? {
				ok: false,
				reason: `Damaged: ${files}`
			} : await load(pack.manifest, files, {
				cards: needs.flatMap((id) => loaded.get(id).cards),
				encounterSets: needs.flatMap((id) => loaded.get(id).encounterSets ?? []),
				scenarios: needs.flatMap((id) => loaded.get(id).scenarios ?? [])
			}, () => readFiles(store, pack));
			const clash = result.ok ? result.runtime.decks.find((deck) => deckOwner.has(deck.id)) : void 0;
			const scenarioClash = result.ok ? result.runtime.scenarios?.find((scenario) => scenarioOwner.has(scenario.id)) : void 0;
			const setClash = result.ok ? result.runtime.encounterSets?.find((set) => setOwner.has(set.id)) : void 0;
			if (result.ok && clash) skipped.set(pack.id, `Deck ${clash.id} is already used by ${deckOwner.get(clash.id)}`);
			else if (scenarioClash) skipped.set(pack.id, `Scenario ${scenarioClash.id} is already used by ${scenarioOwner.get(scenarioClash.id)}`);
			else if (setClash) skipped.set(pack.id, `Encounter set ${setClash.id} is already used by ${setOwner.get(setClash.id)}`);
			else if (result.ok) {
				const shadowing = result.runtime.decks.filter((deck) => baseDeckIds.has(deck.id));
				const runtime = shadowing.length === 0 ? result.runtime : {
					...result.runtime,
					decks: result.runtime.decks.filter((deck) => !baseDeckIds.has(deck.id))
				};
				if (shadowing.length > 0) notes.set(pack.id, shadowing.map((deck) => `Deck ${deck.id} ignored: that id belongs to a base game deck`));
				for (const deck of runtime.decks) deckOwner.set(deck.id, pack.id);
				for (const scenario of runtime.scenarios ?? []) scenarioOwner.set(scenario.id, pack.id);
				for (const set of runtime.encounterSets ?? []) setOwner.set(set.id, pack.id);
				loaded.set(pack.id, runtime);
				skipped.delete(pack.id);
				progress = true;
			} else skipped.set(pack.id, result.reason);
		}
		pending = waiting;
	}
	const result = installed.map((pack) => {
		const base = {
			id: pack.id,
			version: pack.version,
			name: pack.manifest.name
		};
		return loaded.has(pack.id) ? {
			...base,
			loaded: true,
			...notes.has(pack.id) ? { notes: notes.get(pack.id) } : {}
		} : {
			...base,
			loaded: false,
			reason: skipped.get(pack.id) ?? "Not loaded"
		};
	});
	if (mine !== generation) return result;
	statuses = result;
	setLoadedPacks(installed.flatMap((pack) => loaded.get(pack.id) ?? []));
	setPackArt(installed.filter((pack) => loaded.has(pack.id)).map((pack) => pack.manifest), store, installed.filter((pack) => !loaded.has(pack.id)).map((pack) => pack.manifest), new Map(installed.map((pack) => [pack.id, pack.source?.zipSha256])));
	for (const listener of [...listeners]) listener(result);
	return result;
}
/**
* Loads from the app's own IndexedDB store. Safe to call without awaiting (boot) and never rejects: a store that cannot
* open leaves the base game as it was.
*/
async function refreshActivePacks(store) {
	try {
		if (store) return await loadActivePacks(store);
		return await loadActivePacks(sharedPackStore());
	} catch {
		return statuses;
	}
}
export { sharedPackStore as a, packStateOf as c, refreshActivePacks as i, loadActivePacks as n, SUPPORTED_DSL_FEATURES as o, onActivePackStatuses as r, formatBytes as s, activePackStatuses as t };
