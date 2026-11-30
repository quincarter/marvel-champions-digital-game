import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
import { Bn as hasKeyword, Dt as playerCardOwnerOf, Or as resolveValue, Ot as playerOrder, Q as getPlayer, Ta as tuckLimitOf, Ts as inPlayPicksOf, U as cardOf, V as activeVillain, Vn as heldStatusCapacity, X as getCard, Xn as activeAbilityRefs, Z as getInstance, _a as uniqueLabel, kt as printedCostOf, nr as categoriesOf, rs as cardTypeName, sr as controllerOf, st as isOwnedEncounterCard, tr as cardsInPlay, tt as heroFacesOf, wr as matchesQuery, x as inPlayCostCandidates } from "./setup-DwgtlrGq.js";
import "./src-DScCXzM6.js";
import { H as GMW_BALANCED_TOGGLES } from "./campaign-BkCTHFs4.js";
import "./src-Bd5ah3Vu.js";
import { T as BALANCED_SCANS, l as balancedScanOf, s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { n as announceLanguageChange } from "./language-change-FOdj55m0.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { r as gameEncounterSetName } from "./game-deps-B_0NJ16s.js";
import { r as heroFaceNameAt } from "./hero-names-Ca-JpI-O.js";
import { a as identityNameOf, c as playerName, d as seatName, g as facedownUntilLater, h as facedownRoleName, m as faceVisible, n as faceUpName, r as formWords, s as optionLabelOf, t as cardName$1 } from "./names-Bs13_Idf.js";
import { c as abilityShortLabelOf, t as foeWord } from "./foe-words-1gIsln3S.js";
// src/view/per-player-cost.ts
/**
* A cost printed with the per player icon (Team Investigation 40053, Break Time 44046), as Inspect words it
* (design frames 08B, L06B, 14B): the scaled price leads and the printed rate explains it. The multiplication is the
* engine's (`printedCostOf`, RRG 1.8 "Per Player Icon", p. 32); this module only words what the engine already worked out.
*/
function perPlayerCostOf(state, card) {
	if (!card || !("cost" in card) || typeof card.cost !== "number" || !card.costPerPlayer) return null;
	const rate = card.cost;
	const rateLabel = `${rate} per player`;
	if (!state) return {
		rate,
		players: null,
		scaled: null,
		rateLabel,
		countLabel: null,
		line: rateLabel
	};
	const players = state.startingPlayerCount;
	const countLabel = `× ${players} player${players === 1 ? "" : "s"}`;
	return {
		rate,
		players,
		scaled: printedCostOf(state, card),
		rateLabel,
		countLabel,
		line: `${rateLabel} ${countLabel}`
	};
}
// src/platform/play-platform.ts
var PLAY_PLATFORMS = [
	"web",
	"windows",
	"macos",
	"linux",
	"android",
	"ios"
];
var isPlayPlatform = (value) => typeof value === "string" && PLAY_PLATFORMS.includes(value);
/**
* `shell` is `detectPlatform()`; `osHint` is `navigator.userAgentData?.platform` when there is one, and the user agent
* covers the rest. Null when a native desktop shell's OS can't be told (nothing is recorded rather than a guess).
*/
function playPlatformOf(shell, userAgent, osHint = "") {
	if (shell === "web") return "web";
	if (shell === "capacitor") return /android/i.test(userAgent) || /android/i.test(osHint) ? "android" : "ios";
	const text = `${osHint} ${userAgent}`;
	if (/android/i.test(text)) return "android";
	if (/iphone|ipad|ipod/i.test(text)) return "ios";
	if (/^win/i.test(osHint) || osHint === "" && /windows/i.test(userAgent)) return "windows";
	if (/mac/i.test(osHint) || osHint === "" && /macintosh|mac os x/i.test(userAgent)) return "macos";
	if (/linux|x11|cros/i.test(text)) return "linux";
	return null;
}
var WORKER_NAME = "mc-engine";
/** The engine worker's `name`: "mc-engine", with ":<platform>" when this device's platform is known. */
var engineWorkerName = (platform) => platform === null ? WORKER_NAME : `${WORKER_NAME}:${platform}`;
/** This device's platform, read where the shell globals are visible (the main thread). */
function currentPlayPlatform(shell, nav = globalThis.navigator) {
	return playPlatformOf(shell, nav?.userAgent ?? "", nav?.userAgentData?.platform ?? "");
}
// src/view/card-text.ts
/**
* FNV-1a over the text's letters and digits, lowercased, in base 36: the generator's `fingerprint`
* (`packages/content/scripts/card-text-es.ts`), which a test pins to the same value.
*/
function textFingerprint(text) {
	let hash = 2166136261;
	for (const char of text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")) {
		hash ^= char.codePointAt(0);
		hash = Math.imul(hash, 16777619) >>> 0;
	}
	return hash.toString(36);
}
var loaded = /* @__PURE__ */ new Map();
var loading = /* @__PURE__ */ new Map();
/** Whether `localizedFaceOf` can answer for `lang` now (English needs nothing). */
var cardTextReady = (lang) => lang === "en" || loaded.has(lang);
var importText = (lang) => lang === "es" ? __vitePreload(() => import("./card-text-es-CaHk3wUC.js").then((m) => m.CARD_TEXT_ES), []) : Promise.resolve({});
/**
* Loads the language's text table. Resolves true once it is loaded (at once for English and for a table already
* loaded) and false when the import failed: a failure is not cached, so the next call retries.
*/
function loadCardText(lang, importer = importText) {
	if (cardTextReady(lang)) return Promise.resolve(true);
	let pending = loading.get(lang);
	if (!pending) {
		pending = importer(lang).then((table) => {
			loaded.set(lang, table);
			loading.delete(lang);
			return true;
		}, () => {
			loading.delete(lang);
			return false;
		});
		loading.set(lang, pending);
	}
	return pending;
}
/** How long `bringInCardText` waits before each retry of a failed load. */
var RETRY_DELAYS_MS = [
	2e3,
	1e4,
	3e4,
	6e4
];
/**
* Loads the language's text in the background and, once it is in, announces a language change so every screen built
* meanwhile with the English fallback (an open Inspect sheet, a deck list) redraws in the language. A failed load retries
* on its own, after each of `RETRY_DELAYS_MS`. The session calls this at boot and on every change of card language.
*/
function bringInCardText(lang, opts = {}) {
	if (cardTextReady(lang)) return;
	const announce = opts.announce ?? announceLanguageChange;
	const schedule = opts.schedule ?? ((retry, ms) => void setTimeout(retry, ms));
	const attempt = (tries) => {
		loadCardText(lang, opts.importer).then((ok) => {
			if (ok) announce();
			else if (tries < RETRY_DELAYS_MS.length) schedule(() => attempt(tries + 1), RETRY_DELAYS_MS[tries]);
		});
	};
	attempt(0);
}
/** The printed face's text in `lang` (by its MarvelCDB code) when the table is loaded and has it, else null. */
function localizedFaceOf(code, lang) {
	if (code === null || lang === "en") return null;
	return loaded.get(lang)?.[code] ?? null;
}
/**
* A card's list label (`uniqueLabel`, "Black Panther (T'Challa)") with its title in `lang` where the text table has it:
* the deck builder's and the deck list's rows, beside a Spanish scan. The qualifier stays as printed.
*/
function localizedLabelOf(card, lang) {
	const label = uniqueLabel(card);
	const name = localizedFaceOf(card.id, lang)?.n;
	return name !== void 0 && label.startsWith(card.name) ? name + label.slice(card.name.length) : label;
}
// src/art/balanced-art.ts
/**
* Which Balanced scans a game shows, and the written text that matches them (issue #609). Pure: the session applies the
* answer to `art-source.ts` when a game starts or resumes and clears it when the game ends.
*/
var flagOn = (value) => value?.kind === "flag" && value.value === true;
/**
* The normal scans a game shows an edited version of: none for a Normal run or another campaign; in a Balanced Galaxy's
* Most Wanted run, each always-on scan, and a toggle's scans only with that toggle on (the game's frozen log view holds
* the toggles: `CampaignGameInput.log`).
*/
function balancedScansOf(config) {
	const campaign = config?.modes?.campaign;
	if (!campaign || campaign.campaignId !== "gmw" || campaign.balanced !== true) return /* @__PURE__ */ new Set();
	const log = config?.campaign?.log;
	const toggleOn = (id) => {
		const field = GMW_BALANCED_TOGGLES.find((toggle) => toggle.id === id)?.field;
		return field !== void 0 && (flagOn(log?.hidden?.[field]) || flagOn(log?.shared[field]));
	};
	return new Set(BALANCED_SCANS.filter((entry) => entry.gate === "always" || ("toggle" in entry.gate ? toggleOn(entry.gate.toggle) : !toggleOn(entry.gate.toggleOff))).map((entry) => entry.id));
}
/**
* The written text of each Balanced scan, read from the scans (English). Inspect shows it in place of the card's printed
* text while the scan is the one on screen, so the two always agree. Icons are the data's own tokens
* (`view/card-text-display.ts`). The flavor lines are left out: Inspect shows flavor from the card's own data.
*/
var BALANCED_TEXT = {
	"16070": "Forced Interrupt: When a player card would be placed into a discard pile from play, put it faceup into The Collection instead.",
	"16071": "When Revealed: In player order, each player must choose to either put the top card of their deck faceup into The Collection or take 3 damage.\nForced Interrupt: When a player card would be placed into a discard pile from play, put it faceup into The Collection instead.",
	"16072": "When Revealed: Put the top card of each player's deck faceup into The Collection. Place 1 threat on the main scheme for each card in The Collection.\nForced Interrupt: When a player card would be placed into a discard pile from play, put it faceup into The Collection instead, then place 1 threat on the main scheme.",
	"16073a": "Contents: Collector (I) and Collector (II). (Collector (II) and Collector (III) instead for expert mode.) Infiltrate the Museum, Galactic Artifacts, Space Pirates, and Standard encounter sets. One modular encounter set (Menagerie Medley).\nSetup: Create \"The Collection\" game area (see insert for details). Put the top card of each player's deck faceup into The Collection.",
	"16073b": "Hero Action: Choose to either exhaust your hero or spend 2 resources of any type → discard 1 card from The Collection (to its owner's discard pile). (Limit once per round per player.)\nIf an encounter card would remove a player card from the game, put that card faceup into The Collection instead.\nIf there are at least 5[per_hero] cards in The Collection or if this stage is completed, the players lose the game.",
	"16093": "Forced Interrupt: When the villain phase begins, place 1 evasion counter here.\nForced Response: After Nebula takes 3 or more damage from a single attack, remove 1 evasion counter from here. (Limit once per round.)\nShoot the Thrusters! — First Player Action: Exhaust the Milano and spend up to 2 resources of any type → remove 1 evasion counter from here for each resource spent this way.",
	"16106a": "Contents: Ronan the Accuser (I) and Ronan the Accuser (II). (Ronan the Accuser (II) and Ronan the Accuser (III) instead for expert mode.) Ronan the Accuser, Power Stone, Ship Command, and Standard encounter sets. One modular encounter set (Kree Militants).\nSetup: Put the Milano support into play and attach to it 1 Milano Mod upgrade with Unit Cost 6 and 2 with Unit Cost 4. Attach the Power Stone to the first player. Remove the Kree Command Ship from the game. If there are 2 or more players, shuffle Kree Supremacy into the encounter deck.",
	"16106a-nokree": "Contents: Ronan the Accuser (I) and Ronan the Accuser (II). (Ronan the Accuser (II) and Ronan the Accuser (III) instead for expert mode.) Ronan the Accuser, Power Stone, Ship Command, and Standard encounter sets. One modular encounter set (Kree Militants).\nSetup: Put the Milano support into play and attach to it 1 Milano Mod upgrade with Unit Cost 6 and 2 with Unit Cost 4. Attach the Power Stone to the first player. Remove the Kree Command Ship from the game.",
	"16106b": "First Player Action: Exhaust the Milano → remove 3 threat from this scheme.",
	"16107b": "While the Power Stone is attached to Ronan the Accuser, threat cannot be removed from this scheme.\nIf this stage is completed, the players lose the game.",
	"16142": "Permanent. Setup.\nThe first player controls the Milano.\nPiloting — Resource: Exhaust the Milano → generate a [star] resource for any player.\nUpgrades attached to the Milano are controlled by its controller and cannot be exhausted while the Milano is exhausted."
};
/** The Balanced text for the picture on screen, or null when it is not a Balanced scan (use the card's own text). */
function balancedTextOf(art) {
	const scan = balancedScanOf(art);
	return scan === null ? null : BALANCED_TEXT[scan] ?? null;
}
/**
* Decides when the Balanced scans show: only while a game screen is up (a setup deal or the Board; a hand-off overlaps
* two, so it counts them) and only the scans the current game's config names. The store's config outlives the screen
* (Save & quit leaves it), so the config alone would leave the edited scans on for the card browser, the deck builder
* and the next Normal run. `apply` is called only when the answer changes.
*/
var BalancedArtGate = class {
	apply;
	#screens = 0;
	#config = null;
	#key = "";
	constructor(apply) {
		this.apply = apply;
	}
	/** The current game's config (null with no game): call it on every store update. */
	setConfig(config) {
		this.#config = config;
		this.#refresh();
	}
	/** A game screen opened. */
	enter() {
		this.#screens += 1;
		this.#refresh();
	}
	/** A game screen closed. */
	leave() {
		this.#screens = Math.max(0, this.#screens - 1);
		this.#refresh();
	}
	#refresh() {
		const scans = this.#screens > 0 ? balancedScansOf(this.#config) : /* @__PURE__ */ new Set();
		const key = [...scans].sort().join(",");
		if (key === this.#key) return;
		this.#key = key;
		this.apply(scans);
	}
};
// src/view/trait-names.ts
/**
* Printed traits in Spanish, for the sentences the app words itself ("aliado Vengador"). Keyed by the English trait in
* upper case, as the card data holds it; a trait with no entry here is shown as the English one, never guessed at.
* Only traits whose Spanish print is known are listed; extend this as scans confirm more.
*/
var TRAITS_ES = {
	AVENGER: "Vengador",
	"X-MEN": "X-Men",
	"DORA MILAJE": "Dora Milaje",
	"S.H.I.E.L.D.": "S.H.I.E.L.D.",
	GUARDIAN: "Guardián",
	ELITE: "Élite",
	SPELL: "Hechizo",
	LABOR: "Trabajo",
	GIFT: "Don"
};
/** The trait in `lang` when the catalog has it, else null (the caller keeps the English trait). */
function localizedTraitOf(trait, lang) {
	if (lang === "en") return null;
	return lang === "es" ? TRAITS_ES[trait.trim().toUpperCase()] ?? null : null;
}
// src/view/ability-refusal.ts
/**
* "Why can't I use this?" for an in-play ability the engine refused (docs/phase7-wave10-client.md 5.3: New Labors of
* Hercules "a Labor card is in play", "the Labor deck is empty"). The engine's refusal for a `useAbility` whose `while`
* is not met is one sentence for every such ability ("that ability cannot be triggered: its condition is not met"), so on
* its own it cannot say which part failed. This module asks the engine which: each clause of the ability's own `while`
* is a count the engine's `resolveValue` reads (a query's matches, a separate deck's size), and the first clause whose
* count is not what it needs is worded from its own data. Anything it cannot word keeps the engine's sentence.
*
* What is the client's: the glue (a count of 0 is "none", an "at least k" compares to k) and the wording of the shapes
* the printed conditions use. What is the engine's: every number. A condition shape not listed here is never guessed at.
* (Owed to the engine: exporting `evaluate`, or a per-clause refusal message, would let this glue go.)
*/
/**
* A card's name as this notice shows it: in Spanish when the card language is Spanish and the table's text has the card's
* printed name, and the card reads as that printed name (a facedown card, a flipped side or an identity form keeps the
* name the table shows), else as `cardName` gives it. Display only: nothing matches on it.
*/
function cardName(state, id) {
	const shown = cardName$1(state, id);
	const card = state.instances[id] ? state.cardPool[state.instances[id].cardId] : void 0;
	if (!card || card.name !== shown) return shown;
	return localizedFaceOf(card.id, artLanguageNow())?.n ?? shown;
}
/** A card named in a query, by its English name, as this notice shows it (Spanish when the table has it). */
function namedCard(state, name) {
	const lang = artLanguageNow();
	const card = Object.values(state.cardPool).find((c) => c.name === name);
	return card && localizedFaceOf(card.id, lang)?.n || name;
}
var titleCase = (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
/** The article English puts before a word ("a Labor card", "an Avenger card"); the key suffix picks it (Spanish has one wording for both). */
var articleOf = (word) => /^[AEIOU]/i.test(word) ? "an" : "a";
/** A query's card as the sentences below word it: its displayed name or trait, and the key suffix of its shape. */
function queryCard(state, query) {
	if (query.name) {
		const shown = namedCard(state, query.name);
		return {
			kind: "named",
			shown,
			article: articleOf(shown)
		};
	}
	if (query.trait) {
		const shown = traitWord(query.trait);
		return {
			kind: "trait",
			shown,
			article: articleOf(shown)
		};
	}
	return null;
}
/** A separate deck's name as the sentence shows it ("Labor" is "Trabajos" on the Spanish cards); unlisted ones stay as is. */
var DECK_WORDS = {
	Labor: "refusal.deck.Labor",
	Gift: "refusal.deck.Gift"
};
var deckWord = (deck) => DECK_WORDS[deck] ? t(DECK_WORDS[deck]) : deck;
/** The clauses of a `while`: an `and` is its parts, anything else is one clause. */
function clausesOf(predicate) {
	return predicate.kind === "and" ? predicate.of.flatMap(clausesOf) : [predicate];
}
/** The reason one clause fails, or null when it holds or cannot be worded. */
function failedClause(state, clause, context) {
	const read = (value) => resolveValue(state, value, {
		...context,
		event: null,
		bindings: {}
	}, context.deps);
	if (clause.kind === "not" && clause.of.kind === "exists") {
		const card = queryCard(state, clause.of.query);
		if (!card) return null;
		return read({
			kind: "count",
			query: clause.of.query
		}) > 0 ? t(`refusal.inPlay.${card.kind}.${card.article}`, { shown: card.shown }) : null;
	}
	if (clause.kind === "exists") {
		const card = queryCard(state, clause.query);
		if (!card) return null;
		return read({
			kind: "count",
			query: clause.query
		}) > 0 ? null : t(card.kind === "named" ? "refusal.noneNamed" : "refusal.noneTrait", { shown: card.shown });
	}
	if (clause.kind === "compare" && clause.op === "atLeast" && clause.right.kind === "const") {
		const have = read(clause.left);
		if (have >= clause.right.value) return null;
		const left = clause.left;
		if (left.kind === "deckCount" && left.separateDeck) {
			const deck = deckWord(left.separateDeck);
			return have === 0 ? t("refusal.deckEmpty", { deck }) : t("refusal.deckOnly", {
				have,
				deck
			});
		}
	}
	return null;
}
/**
* Why `abilityId` on `instanceId` was refused, in a few words: the failing clause of its `while` when it can be worded,
* else `fallback` (the engine's own sentence, or `CONDITION_UNMET`).
*/
function abilityRefusalReason(state, instanceId, controllerId, abilityId, deps, fallback) {
	const otherwise = fallback ?? t("refusal.reason.condition");
	const trigger = deps.abilities[abilityId]?.trigger;
	if (!trigger?.while) return otherwise;
	for (const clause of clausesOf(trigger.while)) {
		const reason = failedClause(state, clause, {
			selfInstanceId: instanceId,
			controllerId,
			deps
		});
		if (reason) return reason;
	}
	return otherwise;
}
/** The noun for a query of one category the target wording knows ("ally"); any other query is not worded. */
var TARGET_NOUN = {
	ally: "ally",
	minion: "minion",
	support: "support"
};
/**
* Why a choice of target has nothing to choose, from the query's own data: "you control no ally", or, for a character
* a status card cannot be placed on (`canTakeStatus`), "Jessica Jones is stalwart and cannot be confused" (RRG 1.8
* "Stalwart", p. 40) or, when it holds one, "Jessica Jones is already confused". Null while the query has a match, for any
* other blocker, or for a shape not listed.
*/
function noTargetClause(state, query, context) {
	const engineContext = {
		...context,
		event: null,
		bindings: {}
	};
	const matches = (q) => cardsInPlay(state).filter((id) => matchesQuery(state, id, q, engineContext));
	if (matches(query).length > 0) return null;
	const { canTakeStatus: status, ...rest } = query;
	if (status === "confused" || status === "stunned") {
		const candidates = matches(rest);
		if (candidates.length !== 1) return null;
		const blocked = candidates[0];
		const name = cardName(state, blocked);
		if (hasKeyword(state, blocked, "stalwart", context.deps)) return stalwartWords(name, status);
		if ((state.instances[blocked]?.statuses[status] ?? 0) > 0) return alreadyWords(name, status);
		return null;
	}
	return noMatchClause(query);
}
/** "Jessica Jones is stalwart and cannot be confused" (RRG 1.8 "Stalwart", p. 40). */
var stalwartWords = (name, status) => t("refusal.stalwart", {
	name,
	status: t(`refusal.status.${status}`)
});
/** "Jessica Jones is already confused". */
var alreadyWords = (name, status) => t("refusal.already", {
	name,
	status: t(`refusal.status.${status}`)
});
/** A trait as cards print it in a sentence: "Avenger", "X-Men", and an acronym ("S.H.I.E.L.D.") as it is. */
var traitWord = (trait) => localizedTraitOf(trait, artLanguageNow()) ?? (trait.includes(".") ? trait : trait.replace(/[A-Za-z]+/g, (word, at) => at > 0 && SMALL_WORDS.has(word.toLowerCase()) ? word.toLowerCase() : titleCase(word)));
/** Words a printed trait keeps lower case after its first ("Hero for Hire"). */
var SMALL_WORDS = /* @__PURE__ */ new Set([
	"for",
	"of",
	"the",
	"and"
]);
/**
* The nouns for a query's categories, as a set: an ally, a support, a minion, and a hero or ally ("an X-Men
* character": Serve and Protect `47029`, Stand Together `23034`, Spider-Man `27049`).
*/
function categoryNoun(categories) {
	if (categories.length === 1) return TARGET_NOUN[categories[0]];
	const set = new Set(categories);
	return set.size === 2 && set.has("ally") && (set.has("identity") || set.has("hero")) ? "character" : void 0;
}
/**
* The kind of card a query asks for, when it is one known noun (`categoryNoun`) with at most one trait and at most
* "another" (`not: { self: true }`, `self: false`, `excluding` the ability's own card), of the payer's cards
* (`controller: "you"`, or none for a cost's pick: `payer`, as a cost is paid with the payer's own cards) or anyone's
* (none, or `"any"`); null for any other shape (the card itself, `self: true`; the card it is attached to,
* `hostOfSelf`; a trait shared with someone; …), which is not worded.
*/
function queryNounOf(query, payer = false) {
	const noun = categoryNoun(query.categories ?? []);
	const not = query.not;
	const notSelf = not !== void 0 && not.self === true && Object.keys(not).length === 1;
	const excludingSelf = query.excluding?.kind === "self";
	const other = notSelf || query.self === false || excludingSelf;
	const known = Object.entries(query).every(([key, value]) => value === void 0 || key === "categories" || key === "controller" || key === "trait" || key === "not" && notSelf || key === "self" && value === false || key === "excluding" && excludingSelf);
	const controller = query.controller;
	if (!noun || !known || controller !== void 0 && controller !== "you" && controller !== "any") return null;
	const anyone = controller === "any" || controller === void 0 && !payer;
	const word = t(`refusal.noun.${noun}`);
	return {
		noun: query.trait ? t("refusal.noun.withTrait", {
			trait: traitWord(query.trait),
			noun: word
		}) : word,
		base: word,
		trait: query.trait ? traitWord(query.trait) : null,
		other,
		anyone
	};
}
/**
* "You control no ally", "you control no other Avenger ally", "there is no other Dora Milaje ally in play": what is
* missing, from a query's shape alone (`queryNounOf`); null otherwise.
*/
function noMatchClause(query, pick = null) {
	const kind = queryNounOf(query, pick !== null);
	if (!kind) return null;
	const traitLast = kind.trait !== null && t("refusal.noun.traitLast") === "1";
	let noun = traitLast ? kind.base : kind.noun;
	if (pick?.readiness) noun = t(`refusal.noun.${pick.readiness}`, { noun });
	if (kind.other || pick?.other) noun = t("refusal.noun.other", { noun });
	if (traitLast) noun = t("refusal.noun.withTrait", {
		trait: kind.trait,
		noun
	});
	return t(kind.anyone ? "refusal.noneInPlay" : "refusal.youControlNone", { noun });
}
/**
* The query of the opening target choice among these effects, as the engine judges one (`isRequiredChoice` in its
* target validity: not optional, not "up to", at least one), or null when the effects open with anything else.
*/
function firstTargetQuery(effects) {
	const first = effects[0];
	if (first?.kind !== "chooseTarget" || first.optional || first.upTo) return null;
	if (typeof first.count === "number" && first.count < 1) return null;
	return first.query;
}
/**
* Why `abilityId` on `instanceId` has no valid target, in a few words, or null when it cannot be worded. A "Choose:"
* ability names each option's missing target ("you control no ally, and Jessica Jones is stalwart and cannot be
* confused": Work-Life Balance with Inspiring Pottery on her, #412); any other names its first choice of target. The
* engine decided the refusal; this only reads which target was missing, and words nothing unless every part is worded.
*/
function targetRefusalReason(state, instanceId, controllerId, abilityId, deps) {
	const definition = deps.abilities[abilityId];
	if (!definition) return null;
	const context = {
		selfInstanceId: instanceId,
		controllerId,
		deps
	};
	const effects = definition.effects.slice(definition.costEffects ?? 0);
	const choice = effects.find((effect) => effect.kind === "chooseOne");
	const clauses = (choice?.kind === "chooseOne" ? choice.options.map((option) => firstTargetQuery(option.effects)) : [firstTargetQuery(effects)]).map((query) => query ? noTargetClause(state, query, context) : null);
	if (clauses.length === 0 || clauses.some((clause) => clause === null)) return null;
	return clauses.join(t("refusal.and"));
}
/** The "choose one" option at `index` with this `label`, anywhere in the ability's plain-data tree. */
function optionAt(node, index, label) {
	if (typeof node !== "object" || node === null) return null;
	const effect = node;
	if (effect.kind === "chooseOne" && effect.options?.[index]?.label === label) return effect.options[index];
	for (const child of Object.values(node)) {
		const found = optionAt(child, index, label);
		if (found) return found;
	}
	return null;
}
/**
* An option's own unmet condition, in words, for the shapes printed conditions use; null for any other. "Remove 2 threat
* from a scheme" while no scheme holds threat (Nick Fury `core` 01084) is "no scheme has threat on it".
*/
function conditionClause(state, condition) {
	if (condition?.kind === "compare" && condition.op === "atLeast" && condition.right.kind === "const" && condition.right.value === 1 && condition.left.kind === "count") {
		const counted = condition.left.query;
		if (counted.host?.kind === "self" && Object.keys(counted).every((key) => key === "host" || key === "facedown")) return t("refusal.noAttached");
	}
	if (condition?.kind !== "exists") return null;
	const query = condition.query;
	if (typeof query.name === "string" && Object.keys(query).length === 1) return t("refusal.notInPlay", { name: namedCard(state, query.name) });
	const categories = query.categories ?? [];
	if (categories.length === 1 && categories[0] === "scheme" && query.hasThreat === true && Object.keys(query).length === 2) return t("refusal.noSchemeThreat");
	return null;
}
/** What each engine reason means, when nothing more specific can be said. */
var OPTION_REASON_WORDS = {
	condition: "refusal.reason.condition",
	cannotChoose: "refusal.reason.cannotChoose",
	cannotPay: "refusal.reason.cannotPay",
	noTarget: "refusal.reason.noTarget"
};
/**
* One line per option of a "choose one" that was not offered, and why (#412): "Confuse your identity → discard this card:
* Jessica Jones is stalwart and cannot be confused". The engine names the rule that barred each option; for a missing
* target this names which target, as `targetRefusalReason` does, and otherwise falls back to the rule in words.
*/
function unavailableOptionReasons(state, unavailable, deps) {
	const definition = unavailable.abilityId ? deps.abilities[unavailable.abilityId] : void 0;
	return unavailable.options.map(({ index, label, reason, missing }) => {
		let why = null;
		if (reason === "condition") why = conditionClause(state, definition ? optionAt(definition.effects, index, label)?.condition : void 0);
		if (reason === "noTarget" && missing?.blocked) {
			const { instanceId, status, cause } = missing.blocked;
			const name = cardName(state, instanceId);
			why = cause === "stalwart" ? stalwartWords(name, status) : alreadyWords(name, status);
		} else if (reason === "noTarget" && missing) why = missing.target.canTakeStatus === void 0 ? noMatchClause(missing.target) : null;
		return {
			index,
			label,
			why: why ?? t(OPTION_REASON_WORDS[reason])
		};
	});
}
/** `unavailableOptionReasons` as one "label: why" line each, for the log. */
var unavailableOptionLines = (state, unavailable, deps) => unavailableOptionReasons(state, unavailable, deps).map(({ label, why }) => `${label}: ${why}`);
/** How each kind of in-play cost pick words the card it needs ("no other ready Avenger ally"). */
var PICK_WORD = {
	exhaust: "ready",
	ready: "exhausted",
	return: "",
	discard: ""
};
/**
* The cost's picks of cards in play this wording knows: "exhaust another Avenger ally you control →" (Iron Lad `cw`
* 56052, #431), and likewise a ready, return or discard of the payer's cards of one noun with at most a trait
* (`yourNounOf`). The picks never take the ability's own card (`AbilityCost.exhaustCards`), hence "other".
*/
function wordedPicks(cost, state, instanceId, deps) {
	const context = {
		selfInstanceId: instanceId,
		controllerId: controllerOf(state, instanceId),
		deps,
		event: null,
		bindings: {}
	};
	return inPlayPicksOf(cost).flatMap(({ mode, pick }) => {
		const readiness = PICK_WORD[mode];
		if (readiness === void 0 || pick.min < 1) return [];
		const other = cardsInPlay(state).includes(instanceId) && matchesQuery(state, instanceId, pick.query, context);
		const clause = noMatchClause(pick.query, {
			other,
			readiness
		});
		return clause ? [{
			mode,
			pick,
			clause
		}] : [];
	});
}
/** "You control no other ready Avenger ally" for a cost of one worded pick (`wordedPicks`); null for any other cost. */
function exhaustCostClause(cost, state, instanceId, deps) {
	const picks = wordedPicks(cost, state, instanceId, deps);
	return picks.length === 1 && inPlayPicksOf(cost).length === 1 ? picks[0].clause : null;
}
/**
* Inspect's "Right now" for a card in play whose own optional interrupt or response needs a card of a kind that is not
* on the table: one to pay with ("exhaust another Avenger ally you control →", Iron Lad `cw` 56052, #431: "Interrupt
* can't be used right now: you control no other ready Avenger ally"; any trait, and a ready, return or discard cost
* too, `wordedPicks`) or one to choose ("choose an Avenger ally": "you control no Avenger ally"). Read from the
* ability's shape and the cards in play before anything triggers it, for whoever controls the card; the cards that
* could pay are the engine's own (`inPlayCostCandidates`).
*/
function idleTriggerNotes(state, instanceId, deps) {
	const controllerId = controllerOf(state, instanceId);
	if (controllerId === null || !cardsInPlay(state).includes(instanceId)) return [];
	const context = {
		selfInstanceId: instanceId,
		controllerId,
		deps,
		event: null,
		bindings: {}
	};
	return activeAbilityRefs(state, instanceId, deps).flatMap((ref) => {
		const definition = deps.abilities[ref.id];
		const trigger = definition?.trigger;
		if (!trigger || trigger.kind !== "interrupt" && trigger.kind !== "response" || trigger.forced) return [];
		const inPlay = cardsInPlay(state);
		const short = wordedPicks(definition.cost, state, instanceId, deps).filter(({ mode, pick }) => inPlayCostCandidates(state, deps, instanceId, controllerId, mode, pick).length < pick.min);
		const target = firstTargetQuery(definition.effects.slice(definition.costEffects ?? 0));
		const missing = target ? noMatchClause(target) : null;
		const targetless = ![trigger.on.on ?? []].flat().some((kind) => ENTERING.has(kind)) && target && missing && !inPlay.some((id) => matchesQuery(state, id, target, context)) ? [missing] : [];
		const clauses = [...short.map(({ clause }) => clause), ...targetless];
		return clauses.length > 0 ? [t("refusal.idle", {
			kind: t(`notice.timingCap.${trigger.kind}`),
			why: clauses.join(t("refusal.and"))
		})] : [];
	});
}
/** The events whose card arrives on the table: a target an ability answering one needs can be that card. */
var ENTERING = /* @__PURE__ */ new Set([
	"cardEntersPlay",
	"cardPlayed",
	"cardBeingPlayed"
]);
/** What each `abilityNotOffered` reason means, when nothing more specific can be said. */
var UNOFFERED_WORDS = {
	noTarget: "refusal.reason.noTarget",
	period: "refusal.reason.period",
	cannotPay: "refusal.reason.cannotPay"
};
/**
* Why an optional interrupt or response that answered what just happened was not offered (`abilityNotOffered`, #431),
* in a few words: which target is missing (`targetRefusalReason`) or which part of the cost cannot be paid, else the
* engine's reason in words. The engine decided; this only words it, from the ability's own data.
*/
function unofferedReason(state, instanceId, controllerId, abilityId, reason, deps) {
	return (reason === "noTarget" ? targetRefusalReason(state, instanceId, controllerId, abilityId, deps) : reason === "cannotPay" ? exhaustCostClause(deps.abilities[abilityId]?.cost, state, instanceId, deps) : null) ?? t(UNOFFERED_WORDS[reason]);
}
/** The ability's printed name ("New Labors of Hercules"), or "This ability" when the card does not print one. */
function abilityNameOf(state, instanceId, abilityId) {
	return printedAbilityLabel(state, instanceId, abilityId) ?? t("refusal.thisAbility");
}
/** The ability's printed name, or null when the card prints none (the model keeps the absence; display words it). */
function printedAbilityLabel(state, instanceId, abilityId) {
	return activeAbilityRefs(state, instanceId).find((ref) => ref.id === abilityId)?.label ?? null;
}
/**
* One refused ability, as the card's strip words it. A card's strip is a narrow column, so the line is "Can't use: a Labor
* card is in play"; a card with several refused abilities names each ("New Labors of Hercules: a Labor card is in play").
*/
function refusedAbilityLine(state, instanceId, controllerId, abilityId, deps, named = false) {
	const reason = abilityRefusalReason(state, instanceId, controllerId, abilityId, deps);
	return named ? `${abilityNameOf(state, instanceId, abilityId)}: ${reason}` : t("refusal.cantUse", { why: reason });
}
// src/view/manual-adjust-model.ts
/**
* "Manual adjust" (issue #791): what the Pause menu's screen offers, read off the live game. A player fixes the table by
* hand after a bug or a misclick, so the screen lists the things on it (your hero, the villain, schemes, allies, cards
* in hand) and, for each, the corrections that make sense for that kind of card.
*
* It decides nothing about legality. Every pick is a `Command adjust` the engine judges (`engine/src/adjust.ts` has the
* policy and the refusals); the only state read here is what a card visibly has (damage on it, a status card, counters),
* so the screen does not offer to remove what is not there. A refusal comes back as the engine's own text.
*/
var FINISH_CHOICE_FIRST = "Finish the open choice first.";
var GAME_IS_OVER = "The game is over.";
var STATUSES = [
	{
		status: "stunned",
		word: "Stunned"
	},
	{
		status: "confused",
		word: "Confused"
	},
	{
		status: "tough",
		word: "Tough"
	}
];
/** Why a manual adjustment cannot be made now, or null: a game that is over, a choice still open, a seat that is out. */
function adjustUnavailableReason(game, seat) {
	if (game.outcome) return GAME_IS_OVER;
	if (game.pendingChoice) return FINISH_CHOICE_FIRST;
	const player = seat ? getPlayer(game, seat) : void 0;
	if (!player || player.eliminated) return "No seat is able to act.";
	return null;
}
var signed = (amount) => amount > 0 ? `+${amount}` : `${amount}`;
/**
* The correction in words for the game log and the screen's own confirmation ("+1 damage on Rhino"). `name` words a
* card, as the log's own card names do.
*/
function adjustmentText(adjustment, name, seatName) {
	switch (adjustment.kind) {
		case "draw": return `draw ${adjustment.count} card${adjustment.count === 1 ? "" : "s"} for ${seatName(adjustment.playerId)}`;
		case "discardFromHand": return `discard ${name(adjustment.instanceId)} from hand`;
		case "discardFromPlay": return `discard ${name(adjustment.instanceId)} from play`;
		case "damage": return `${signed(adjustment.amount)} damage on ${name(adjustment.instanceId)}`;
		case "threat": return `${signed(adjustment.amount)} threat on ${name(adjustment.instanceId)}`;
		case "counters": return `${signed(adjustment.amount)} ${adjustment.counterType} counter on ${name(adjustment.instanceId)}`;
		case "status": return adjustment.present ? `give ${name(adjustment.instanceId)} a ${adjustment.status} status card` : `remove the ${adjustment.status} status card from ${name(adjustment.instanceId)}`;
		case "exhaust": return `exhaust ${name(adjustment.instanceId)}`;
		case "ready": return `ready ${name(adjustment.instanceId)}`;
		case "changeForm": return `change form for ${seatName(adjustment.playerId)}`;
	}
}
/** The button label for an adjustment on the screen: short, the target is already named above it. */
function shortLabel(adjustment) {
	switch (adjustment.kind) {
		case "damage": return `${signed(adjustment.amount)} damage`;
		case "threat": return `${signed(adjustment.amount)} threat`;
		case "counters": return `${signed(adjustment.amount)} ${adjustment.counterType}`;
		case "status": return `${adjustment.present ? "Give" : "Remove"} ${adjustment.status}`;
		case "exhaust": return "Exhaust";
		case "ready": return "Ready";
		case "discardFromHand": return "Discard from hand";
		case "discardFromPlay": return "Discard from play";
		case "draw": return `Draw ${adjustment.count}`;
		case "changeForm": return "Change form";
	}
}
var choice = (seat, adjustment, label = shortLabel(adjustment)) => ({
	id: JSON.stringify(adjustment),
	label,
	command: {
		type: "adjust",
		playerId: seat,
		adjustment
	}
});
/** The counter kinds a card holds or defines, the ones a player might correct. */
function counterKinds(game, id) {
	const held = getInstance(game, id)?.counters ?? {};
	return [.../* @__PURE__ */ new Set([...cardOf(game, id)?.definedCounterTypes ?? [], ...Object.keys(held)])];
}
/** What is on a card now, for its row. */
function detailOf(game, id) {
	const instance = getInstance(game, id);
	if (!instance) return "";
	const categories = categoriesOf(game, id);
	const parts = [];
	if (categories.includes("character") && instance.damage > 0) parts.push(`${instance.damage} damage`);
	if (categories.includes("scheme")) parts.push(`${instance.threat} threat`);
	for (const { status, word } of STATUSES) if (instance.statuses[status] > 0) parts.push(word);
	for (const kind of Object.keys(instance.counters).sort()) if (instance.counters[kind] > 0) parts.push(`${instance.counters[kind]} ${kind}`);
	if (instance.exhausted) parts.push("Exhausted");
	return parts.join(" · ");
}
/** The corrections for one card in play. */
function playChoices(game, seat, id) {
	const instance = getInstance(game, id);
	const categories = categoriesOf(game, id);
	const out = [];
	if (categories.includes("character")) {
		out.push(choice(seat, {
			kind: "damage",
			instanceId: id,
			amount: 1
		}));
		if (instance.damage > 0) out.push(choice(seat, {
			kind: "damage",
			instanceId: id,
			amount: -1
		}));
	}
	if (categories.includes("scheme")) {
		out.push(choice(seat, {
			kind: "threat",
			instanceId: id,
			amount: 1
		}));
		if (instance.threat > 0) out.push(choice(seat, {
			kind: "threat",
			instanceId: id,
			amount: -1
		}));
	}
	if (categories.includes("character")) for (const { status } of STATUSES) {
		const held = instance.statuses[status];
		if (held < heldStatusCapacity(game, id, status)) out.push(choice(seat, {
			kind: "status",
			instanceId: id,
			status,
			present: true
		}));
		if (held > 0) out.push(choice(seat, {
			kind: "status",
			instanceId: id,
			status,
			present: false
		}));
	}
	for (const counterType of counterKinds(game, id)) {
		out.push(choice(seat, {
			kind: "counters",
			instanceId: id,
			counterType,
			amount: 1
		}));
		if ((instance.counters[counterType] ?? 0) > 0) out.push(choice(seat, {
			kind: "counters",
			instanceId: id,
			counterType,
			amount: -1
		}));
	}
	if (categories.includes("identity") || categories.includes("ally") || categories.includes("support") || categories.includes("upgrade")) out.push(choice(seat, {
		kind: instance.exhausted ? "ready" : "exhaust",
		instanceId: id
	}));
	return out;
}
/** A seat's own corrections: it draws a card, its identity changes form. */
function seatChoices(game, seat, playerId) {
	const player = getPlayer(game, playerId);
	const card = cardOf(game, player.identity.instanceId);
	const out = [choice(seat, {
		kind: "draw",
		playerId,
		count: 1
	})];
	if (card?.type !== "hero_identity") return out;
	if (player.identity.form === "hero") {
		out.push(choice(seat, {
			kind: "changeForm",
			playerId,
			to: "alterEgo"
		}, "Change to alter-ego"));
		return out;
	}
	const faces = heroFacesOf(card);
	if (faces.length > 1) faces.forEach((face, heroForm) => out.push(choice(seat, {
		kind: "changeForm",
		playerId,
		to: { heroForm }
	}, `Change to ${face.faceName}`)));
	else out.push(choice(seat, {
		kind: "changeForm",
		playerId
	}, "Change to hero"));
	return out;
}
/**
* Everything on the table that can be corrected, grouped, with `seat`'s own hero first. `seat` issues every command: the
* one who acts now.
*/
function manualAdjustModel(game, seat) {
	const unavailable = adjustUnavailableReason(game, seat);
	if (unavailable || !seat) return {
		unavailable: unavailable ?? "No seat is able to act.",
		groups: []
	};
	const cardTarget = (id, choices, name = cardName$1(game, id)) => ({
		id,
		name,
		detail: detailOf(game, id),
		cardId: faceVisible(game, id) ? getInstance(game, id)?.cardId ?? null : null,
		instanceId: id,
		choices
	});
	const discardFromPlay = (id) => choice(seat, {
		kind: "discardFromPlay",
		instanceId: id
	});
	const groups = [];
	const add = (id, title, targets) => {
		if (targets.length > 0) groups.push({
			id,
			title,
			targets
		});
	};
	const players = [...playerOrder(game)].sort((a, b) => Number(b.playerId === seat) - Number(a.playerId === seat) || a.seatIndex - b.seatIndex);
	const identities = new Set(players.map((player) => player.identity.instanceId));
	const seats = players.filter((player) => !player.eliminated);
	add("heroes", "Heroes", seats.map((player) => {
		const id = player.identity.instanceId;
		const name = identityNameOf(game, id) ?? playerName(game, player.playerId);
		return cardTarget(id, [...playChoices(game, seat, id), ...seatChoices(game, seat, player.playerId)], player.playerId === seat ? `${name} (you)` : name);
	}));
	const buckets = /* @__PURE__ */ new Map();
	const put = (bucket, target) => {
		const list = buckets.get(bucket) ?? [];
		list.push(target);
		buckets.set(bucket, list);
	};
	for (const id of cardsInPlay(game)) {
		if (identities.has(id)) continue;
		const instance = getInstance(game, id);
		if (!instance) continue;
		const categories = categoriesOf(game, id);
		const removable = !categories.includes("villain") && !categories.includes("mainScheme");
		const target = cardTarget(id, [...playChoices(game, seat, id), ...removable ? [discardFromPlay(id)] : []]);
		if (categories.includes("villain")) put("villain", target);
		else if (categories.includes("minion")) put("minions", target);
		else if (categories.includes("mainScheme")) put("mainScheme", target);
		else if (categories.includes("sideScheme")) put("sideSchemes", target);
		else if (instance.attachedTo !== null) put("attachments", target);
		else if (instance.controllerId !== null && getPlayer(game, instance.controllerId)) put(`seat:${instance.controllerId}`, target);
		else put("other", target);
	}
	const take = (bucket) => buckets.get(bucket) ?? [];
	add("villain", "Villain", take("villain"));
	add("minions", "Minions", take("minions"));
	add("mainScheme", "Main scheme", take("mainScheme"));
	add("sideSchemes", "Side schemes", take("sideSchemes"));
	for (const player of players) add(`seat:${player.playerId}`, `In play: ${playerName(game, player.playerId)}`, take(`seat:${player.playerId}`));
	add("attachments", "Attachments", take("attachments"));
	add("other", "Other cards in play", take("other"));
	for (const player of seats) add(`hand:${player.playerId}`, `Hand: ${playerName(game, player.playerId)}`, player.hand.map((id) => ({
		...cardTarget(id, [choice(seat, {
			kind: "discardFromHand",
			instanceId: id
		})]),
		detail: ""
	})));
	return {
		unavailable: null,
		groups
	};
}
/** The target `id` names in a model, or null once it is gone (a card that was discarded). */
function adjustTargetOf(model, id) {
	if (id === null) return null;
	for (const group of model.groups) for (const target of group.targets) if (target.id === id) return target;
	return null;
}
// src/view/log-lines.ts
/**
* The game log, built from the engine's `GameEvent` stream.
*
* The design canvas (Components.dc.html section 05) shows the log as numbered
* beats with status tags inline, and struck through when a status is spent:
*
*     R3.2  You played Stun → STUNNED attached to Klaw.
*     R3.5  Klaw's attack cancelled — STUNNED discarded.
*     R3.5  She-Hulk took 0 damage — TOUGH spent.
*
* Most `GameEvent`s are bookkeeping the player should never read (stack frames,
* timing windows, trigger announcements). `logLine` returns null for those, so
* the log stays a readable account of the table rather than an engine trace.
* The full trace is still in the session log for replay.
*/
/** A line that opens with a card named only as far as the table may see it ("a facedown card") starts with a capital. */
var cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);
/** Whether a deal by `source` is one `DealtBefore` keeps (not step 3's own, not a surge's). */
var keepsDealtBefore = (source) => source !== "surge" && source !== "villainPhase" && source !== "hazard";
var emptyLog = () => ({
	lines: [],
	round: 0,
	beat: 0,
	nextId: 1
});
/** The id of the log's opening "Seed …" line (`withSeedLine`). */
var SEED_LINE_ID = "line-seed";
/**
* The log with its opening line naming the game's seed, for replaying a game exactly and for bug reports. Added once,
* before anything else: a log that already has lines (or the seed line) is returned as it is.
*/
function withSeedLine(log, seed) {
	if (log.lines.length > 0) return log;
	const line = {
		id: SEED_LINE_ID,
		ref: "SEED",
		round: 0,
		text: `Seed ${seed}. The same seed and the same moves replay this game exactly.`,
		tags: [],
		voice: "scenario"
	};
	return {
		...log,
		lines: [line]
	};
}
/**
* Folds a command's events onto the log. `state` is the state *after* the
* command, which is what the client holds; names are resolved from its card
* pool, so a card that left play is still named.
*/
function appendEvents(log, events, state, perspectiveId, deps, limit = 400) {
	let round = log.round;
	let beat = log.beat;
	let nextId = log.nextId;
	const lines = [...log.lines];
	let previous;
	const surgeDealt = [...log.surgeDealt ?? []];
	const dealtBefore = [...log.dealtBefore ?? []];
	const unmark = (id) => {
		const i = surgeDealt.indexOf(id);
		if (i >= 0) surgeDealt.splice(i, 1);
		const j = dealtBefore.findIndex((card) => card.instanceId === id);
		if (j >= 0) dealtBefore.splice(j, 1);
	};
	for (const [at, event] of events.entries()) {
		if (event.type === "encounterCardDealt") {
			unmark(event.instanceId);
			if (event.source === "surge") surgeDealt.push(event.instanceId);
			else if (keepsDealtBefore(event.source)) dealtBefore.push({
				instanceId: event.instanceId,
				playerId: event.playerId,
				source: event.source
			});
		}
		if (event.type === "cardMoved" && (event.to.kind === "encounterDiscard" || event.to.kind === "encounterDeck")) unmark(event.instanceId);
		if (event.type === "roundStarted") {
			round = event.round;
			beat = 0;
		}
		const described = describe(event, state, perspectiveId, deps, event.type === "cardMoved" && event.to.kind === "scenarioArea" && previous?.type === "cardDiscardedFromPlay" && previous.instanceId === event.instanceId, void 0, {
			events,
			at,
			surgeDealt
		});
		previous = event;
		if (event.type === "encounterCardRevealed") unmark(event.instanceId);
		if (!described) continue;
		beat += 1;
		lines.push({
			id: `line-${nextId++}`,
			ref: `R${round}.${beat}`,
			round,
			text: lowerMidSentenceYou(described.text),
			tags: described.tags ?? [],
			voice: described.voice
		});
	}
	return {
		lines: lines.length > limit ? lines.slice(lines.length - limit) : lines,
		round,
		beat,
		nextId,
		surgeDealt: surgeDealt.slice(-40),
		dealtBefore: dealtBefore.slice(-40)
	};
}
/**
* Exposed for tests: one event's line, or null if it isn't player-readable. `redirected` is the one piece of
* context that depends on the event before it in the same burst (`appendEvents`'s own lookback) — see that
* function's comment on `cardMoved`/`discardRedirected`.
*/
function logLine(event, state, perspectiveId, deps, redirected = false, faceNames, burst) {
	const beat = describe(event, state, perspectiveId, deps, redirected, faceNames, burst);
	return beat ? {
		...beat,
		text: lowerMidSentenceYou(beat.text)
	} : beat;
}
/**
* "Wrecker schemes against You." becomes "...against you.": the viewer's seat is named "You", which stays capital
* only at the start of a sentence. A "You" after a lowercase word and a space is mid-sentence.
*/
function lowerMidSentenceYou(text) {
	return text.replace(/(?<=[a-z,;] )You\b/g, "you");
}
/** A beat's text with its status tags written as words, for a surface that draws no chips (the rail, the recap). */
function beatTextWithStatus(beat) {
	const tags = beat.tags ?? [];
	if (tags.length === 0 || /[.!]$/.test(beat.text)) return beat.text;
	return `${beat.text} ${tags.map((tag) => tag.status).join(" and ")}.`;
}
/**
* A line as plain text, for a surface with no status chips (the setup log): the Board's log ends "Unus is" and draws a
* STUNNED chip after it, so a surface without chips must say the word itself.
*/
function plainLogLine(line) {
	if (line.tags.length === 0 || /[.!]$/.test(line.text)) return {
		...line,
		tags: []
	};
	const words = line.tags.map((tag) => tag.status).join(" and ");
	return {
		...line,
		text: `${line.text} ${words}.`,
		tags: []
	};
}
/** True when an ability's effects hold a play the player must make (`playFromHand.mustPay`, owner rulings 62B and 63B). */
var mustPlayCardIn = (definition) => definition !== void 0 && JSON.stringify(definition).includes("\"mustPay\":true");
/** What dealt `instanceId`, from the `encounterCardDealt` that follows its move to the dealt pile (null if none does). */
function dealSourceOf(burst, instanceId) {
	for (let i = burst.at + 1; i < burst.events.length; i++) {
		const next = burst.events[i];
		if (next.type === "encounterCardDealt" && next.instanceId === instanceId) return next.source;
		if (next.type === "cardMoved") return null;
	}
	return null;
}
/** The card is revealed next, before any step change or other move: it was parked, not dealt. */
function revealedAtOnce(burst, instanceId) {
	for (let i = burst.at + 1; i < burst.events.length; i++) {
		const next = burst.events[i];
		if (next.type === "framePushed" || next.type === "framePopped" || next.type === "triggerEvent") continue;
		return next.type === "encounterCardRevealed" && next.instanceId === instanceId;
	}
	return false;
}
/**
* The name a villain went by when `event` happened, when the same command swaps it for another card of its title
* afterward (`villainReplaced`, reason `swap`: God of Lies's Avatars). The log is written from the state after the whole
* command, where the instance already holds the new card, so without this "Loki the Wretch gets 5 shatter counters"
* reads "Loki the Knave gets ..." (the counters were on the Wretch). A reveal is left alone: it names the card now up.
*/
function swappedOutName(state, id, event, burst) {
	if (!burst || event.type === "encounterCardRevealed" || event.type === "villainReplaced") return null;
	for (let i = burst.at + 1; i < burst.events.length; i++) {
		const later = burst.events[i];
		if (later.type === "villainReplaced" && later.instanceId === id && later.reason === "swap") return getCard(state, later.fromCardId)?.name ?? null;
		if (later.type === "cardFlippedToOtherFace" && later.instanceId === id) return faceVisible(state, id) ? getCard(state, later.from)?.name ?? null : null;
	}
	return null;
}
/** A facedown card's role, for a line about it before a later event in the command took it out of play (#291). */
function hiddenThenName(id, burst) {
	const role = burst ? facedownUntilLater(burst.events, burst.at, id) : null;
	return role ? facedownRoleName(role) : null;
}
/**
* The printed name of a card that went back into its owner's separate deck in this command instead of leaving play
* (Daredevil's Sense upgrades): it was faceup in play a moment ago, so the lines about it
* name it, though by the end of the command it sits hidden in the deck ("a facedown card", issue #782's log).
*/
function returnedName(id, event, state, burst) {
	const returned = [event, ...burst?.events ?? []].find((candidate) => candidate.type === "returnedToSeparateDeck" && candidate.instanceId === id && candidate.replaced === true);
	return returned ? getCard(state, returned.cardId)?.name ?? null : null;
}
/** Whether a surge dealt this card and it has not been revealed since: `appendEvents` keeps the list in event order. */
var dealtBySurge = (burst, instanceId) => burst?.surgeDealt?.includes(instanceId) ?? false;
function describe(event, state, viewer, deps, redirected = false, faceNames, burst) {
	const who = (id) => seatName(state, id, viewer);
	/** "You draw" vs "Spider-Man draws": the second person takes no -s. */
	const verb = (id, plural, singular) => id === viewer ? plural : singular;
	/** "Your deck" vs "Spider-Man's deck": "you" possessive isn't "you's". */
	const possessive = (id) => id === viewer ? "Your" : `${who(id)}'s`;
	const card = (id) => faceNames?.get(id) ?? hiddenThenName(id, burst) ?? swappedOutName(state, id, event, burst) ?? returnedName(id, event, state, burst) ?? openThenName(id, state, burst) ?? cardName$1(state, id);
	switch (event.type) {
		case "roundStarted": return {
			text: `Round ${event.round} begins.`,
			voice: "scenario"
		};
		case "teamResultRecorded": {
			const side = state.teams?.find((team) => team.teamId === event.trigger.teamId)?.side;
			return {
				text: `${side ? `The ${side[0].toUpperCase()}${side.slice(1)} team` : "A team"} has met a win condition. The game ends once both sides have played as many phases.`,
				voice: "scenario"
			};
		}
		case "activeTeamChanged": {
			const side = state.teams?.find((team) => team.teamId === event.teamId)?.side;
			return {
				text: `${side ? `The ${side[0].toUpperCase()}${side.slice(1)} team` : "The other team"} ${event.phase === "setup" ? "sets up its side of the table" : `begins its ${event.phase === "player" ? "hero" : "villain"} phase`}.`,
				voice: "scenario"
			};
		}
		/**
		* Most `cardMoved`s are bookkeeping the player watches happen on the board
		* (a card sliding from hand to play). Dealt encounter cards are the
		* exception: RRG "Villain Phase" step 3 moves a card straight into a
		* facedown zone with no other event marking it, so without this case the
		* step produced zero beats and read as broken (the walkthrough showed
		* "Happening now" for every other step but this one).
		*
		* The card is never named here, even though `card()` would resolve to the
		* right name once revealed: this command usually runs step 4 (reveal)
		* right after step 3 in the same burst, so by the *final* state the card
		* may already be faceup in a new zone and `cardName` would say its name —
		* spoiling step 4's own reveal beat by answering it one step early. "A
		* facedown encounter card" is true regardless of what happens later in the
		* same command.
		*/
		case "cardMoved":
			if (event.from.kind === "boost" && event.to.kind === "attachment") return {
				text: `${card(event.instanceId)} attaches to ${card(event.to.hostInstanceId)}.`,
				voice: "villain"
			};
			if (event.to.kind === "dealtEncounter") {
				if (event.from.kind !== "encounterDeck" && event.from.kind !== "dealtEncounter") return null;
				if (burst && revealedAtOnce(burst, event.instanceId)) return null;
				const dealSource = burst ? dealSourceOf(burst, event.instanceId) : null;
				if (dealSource === "surge") return null;
				if (burst && dealSource === "ability" && searchedAndRevealed(burst, event.instanceId)) return null;
				const deckRanOut = dealSource === "deckReset";
				const dealtBy = burst && dealSource === "ability" ? effectDealtBy(burst, card) : null;
				return {
					text: `${who(event.to.playerId)} ${verb(event.to.playerId, "are", "is")} dealt a facedown encounter card${deckRanOut ? ` because ${event.to.playerId === viewer ? "your" : "their"} deck ran out` : ""}${dealtBy ? ` (${dealtBy})` : ""}.`,
					voice: "villain"
				};
			}
			if (event.from.kind === "encounterDiscard" && event.to.kind === "playArea") {
				const engages = cardOf(state, event.instanceId)?.type === "minion";
				return {
					text: `${card(event.instanceId)} is put into play from the encounter discard${engages ? ` and engages ${who(event.to.playerId)}` : ""}.`,
					voice: "villain"
				};
			}
			if (event.from.kind === "deck" && event.to.kind === "discard" && !burst?.events.some((other) => other.type === "deckDiscardCostSettled" && other.discarded.includes(event.instanceId))) return {
				text: `${cardIdName(state, event.cardId)} is discarded from the top of ${event.from.playerId === viewer ? "your" : "their"} deck.`,
				voice: "player"
			};
			if (event.from.kind === "discard" && event.to.kind === "hand") return {
				text: `${cardIdName(state, event.cardId)} goes from ${event.from.playerId === viewer ? "your" : "their"} discard pile to ${event.to.playerId === viewer ? "your" : "their"} hand.`,
				voice: "player"
			};
			if (event.to.kind === "scenarioArea") return redirected ? {
				text: `${card(event.instanceId)} goes into ${event.to.name} instead of a discard pile.`,
				voice: "villain"
			} : {
				text: `${card(event.instanceId)} is put into ${event.to.name}.`,
				voice: "villain"
			};
			if (event.to.kind === "scenarioPlayArea") {
				if (event.from.kind === "scenarioPlayArea") return {
					text: `${card(event.instanceId)} moves from the ${event.from.name} area to the ${event.to.name} area.`,
					voice: "villain"
				};
				if (burst?.events.some((other, at) => other.type === "scenarioPlayAreaEntered" && other.instanceId === event.instanceId && Math.abs(at - burst.at) <= 2)) return null;
				return {
					text: `${card(event.instanceId)} is put into the ${event.to.name} area.`,
					voice: "villain"
				};
			}
			if (event.from.kind === "scenarioPlayArea") return {
				text: `${card(event.instanceId)} leaves the ${event.from.name} area.`,
				voice: "villain"
			};
			if (event.to.kind === "tucked" && burst?.events.some((other) => other.type === "characterDefeated" && other.instanceId === event.instanceId)) return {
				text: `${cardOf(state, event.instanceId)?.name ?? "A card"} was defeated and placed facedown under ${faceUpName(state, event.to.hostInstanceId)}.`,
				voice: "villain"
			};
			if (event.to.kind === "tucked" && event.from.kind !== "tucked" && !burst?.events.some((other) => other.type === "cardNotTucked" && other.instanceId === event.instanceId)) return {
				text: cap(`${card(event.instanceId)} is tucked under ${faceUpName(state, event.to.hostInstanceId)}.`),
				voice: "player"
			};
			if (event.from.kind === "tucked" && event.to.kind === "discard" && !burst?.events.some((other) => other.type === "tuckedCardSpent" && other.instanceId === event.instanceId)) return {
				text: cap(`${card(event.instanceId)} is discarded from under ${faceUpName(state, event.from.hostInstanceId)}.`),
				voice: "player"
			};
			if (event.to.kind === "victoryDisplay" && isOwnedEncounterCard(state, event.instanceId)) return {
				text: cap(`${card(event.instanceId)} goes to the victory display.`),
				voice: "player"
			};
			if (event.from.kind === "attachment" && event.to.kind === "playArea" && cardOf(state, event.instanceId)?.type === "minion" && !burst?.events.some((other) => other.type === "cardDetached" && other.instanceId === event.instanceId)) return {
				text: `${card(event.instanceId)} leaves ${faceUpName(state, event.from.hostInstanceId)} and engages ${who(event.to.playerId)}.`,
				voice: "villain"
			};
			return null;
		case "setAsideModularSetShuffledIn": return {
			text: event.placement === "shuffledOnTop" ? `The set-aside ${setLabel(event.encounterSetId)} set is shuffled and placed on top of the encounter deck.` : `The set-aside ${setLabel(event.encounterSetId)} set is shuffled into the encounter deck.`,
			voice: "scenario"
		};
		case "villainAdded": return {
			text: event.asStatusChange ? `${card(event.instanceId)} is a ${foeWord(cardOf(state, event.instanceId), { lower: true })} again.` : `${card(event.instanceId)} joins the fight as another ${foeWord(cardOf(state, event.instanceId), { lower: true })}.`,
			voice: "villain"
		};
		case "villainRemoved": return {
			text: `${card(event.instanceId)} leaves the game.`,
			voice: "villain"
		};
		case "villainSetAside": return {
			text: `${card(event.instanceId)} is set aside.`,
			voice: "villain"
		};
		case "villainReplaced": return {
			text: event.reason === "swap" ? `${getCard(state, event.fromCardId)?.name ?? `The ${foeWord(getCard(state, event.fromCardId), { lower: true })}`} swaps to ${getCard(state, event.toCardId)?.name ?? "another card"}.` : `${getCard(state, event.toCardId)?.name ?? `Another ${foeWord(getCard(state, event.toCardId), { lower: true })}`} takes the place of ${getCard(state, event.fromCardId)?.name ?? `the defeated ${foeWord(getCard(state, event.fromCardId), { lower: true })}`}.`,
			voice: "villain"
		};
		case "scenarioDeckReset": return {
			text: `${event.name} was empty: its discard pile is shuffled back into it.`,
			voice: "scenario"
		};
		case "separateDeckReset": return {
			text: `${possessive(event.playerId)} ${event.name} deck was empty: its discard pile is shuffled back into it.`,
			voice: "player"
		};
		case "revealedCardDiscarded": return {
			text: cap(`${card(event.instanceId)} had nothing to attach to when ${who(event.playerId)} revealed it, so it is discarded.`),
			voice: "villain"
		};
		case "playedUpgradeHasNoHost": return {
			text: cap(`${card(event.instanceId)} has nothing to attach to, so it is discarded. What was paid stays paid.`),
			voice: "player"
		};
		case "cardNotTucked": {
			const limit = tuckLimitOf(state, deps, event.hostInstanceId);
			return {
				text: cap(`${card(event.instanceId)} is not tucked under ${faceUpName(state, event.hostInstanceId)}: it holds ${limit === null ? "no more" : `at most ${limit}`}.`),
				voice: "player"
			};
		}
		case "interruptConditionLapsed": return {
			text: cap(`${card(event.instanceId)}'s interrupt does not resolve: the damage it was to answer has changed.`),
			voice: "player"
		};
		case "deckDiscardStillCounted": return {
			text: event.takenByInstanceId === null ? cap(`${card(event.instanceId)} was taken from the discard pile and still counts as discarded.`) : cap(`${card(event.instanceId)} was taken by ${card(event.takenByInstanceId)} and still counts as discarded.`),
			voice: "player"
		};
		case "returnedToSeparateDeck": return {
			text: `${card(event.instanceId)} goes back into ${possessive(event.playerId)} ${event.name} deck, facedown, instead of leaving it.`,
			voice: "player"
		};
		case "attackRetargeted": return {
			text: `${card(event.enemyInstanceId)}'s attack now targets ${card(event.targetInstanceId)}.`,
			voice: "villain"
		};
		case "accelerationTokenRedirected": return {
			text: `The acceleration token goes on ${card(event.to)} instead of ${card(event.from)}.`,
			voice: "villain"
		};
		case "turnStarted": return {
			text: `${who(event.playerId)} ${verb(event.playerId, "take", "takes")} a turn.`,
			voice: "player"
		};
		case "formChanged": {
			const seat = state.players.find((player) => player.playerId === event.playerId);
			const identity = seat ? cardOf(state, seat.identity.instanceId) : void 0;
			const face = event.to === "hero" && identity?.type === "hero_identity" && (identity.additionalHeroForms ?? []).length > 0 ? heroFaceNameAt(identity, event.heroFormIndex ?? 0) : null;
			const moved = face !== null && event.fromHeroFormIndex != null ? "changed" : "flipped";
			const done = event.byEffect ? verb(event.playerId, `were ${moved}`, `was ${moved}`) : moved;
			return {
				text: `${who(event.playerId)} ${done} to ${face ?? (event.to === "hero" ? "hero form" : "alter-ego form")}.`,
				voice: "player"
			};
		}
		case "cardPlayed": return {
			text: `${who(event.playerId)} played ${card(event.instanceId)}${event.resourcesPaid > 0 ? ` for ${event.resourcesPaid}` : ""}.`,
			voice: "player"
		};
		case "playCostReduced": return {
			text: `${card(event.instanceId)} reduces the cost of ${card(event.cardInstanceId)} by ${event.amount}.`,
			voice: "player"
		};
		case "damageDealt": {
			if (event.consequentialFrom) {
				const doing = event.consequentialFrom === "attack" ? "attacking" : "thwarting";
				return {
					text: `${card(event.targetInstanceId)} took ${event.amount} consequential damage for ${doing}.`,
					voice: "player"
				};
			}
			const selfDealt = event.sourceInstanceId !== null && event.sourceInstanceId === event.targetInstanceId;
			if (event.retaliate && event.sourceInstanceId) return {
				text: `Retaliate: ${card(event.targetInstanceId)} took ${event.amount} damage from ${card(event.sourceInstanceId)}.`,
				voice: "player"
			};
			return {
				text: `${card(event.targetInstanceId)} took ${event.amount} damage${event.sourceInstanceId ? ` from ${selfDealt ? "itself" : card(event.sourceInstanceId)}` : ""}.`,
				voice: "player"
			};
		}
		case "damagePrevented": return {
			text: `${card(event.targetInstanceId)} took 0 damage${event.reason === "cannotTakeDamage" ? ": it cannot take damage" : ""}.`,
			...event.reason === "tough" ? { tags: [{
				status: "tough",
				spent: true
			}] } : {},
			voice: "player"
		};
		case "damagePlaced":
			if (event.sourceInstanceId === null) return null;
			return {
				text: `${event.amount} damage is placed on ${card(event.targetInstanceId)}${event.sourceInstanceId === event.targetInstanceId ? "" : ` by ${card(event.sourceInstanceId)}`}.`,
				voice: "player"
			};
		case "tokensDiscarded": return {
			text: `${card(event.instanceId)} loses ${[event.damage > 0 ? `${event.damage} damage` : null, event.threat > 0 ? `${event.threat} threat` : null].filter((part) => part !== null).join(" and ") || "its tokens"} (discarded, not healed).`,
			voice: "scenario"
		};
		case "manualAdjustment": return {
			text: `Manual adjust: ${adjustmentText(event.adjustment, card, who)}.`,
			voice: "player"
		};
		case "damageHealed": return {
			text: `${card(event.targetInstanceId)} healed ${event.amount} damage.`,
			voice: "player"
		};
		case "healBlocked": return {
			text: `${card(event.targetInstanceId)} can't be healed${event.sourceInstanceId ? ` by ${card(event.sourceInstanceId)}` : ""}.`,
			voice: "scenario"
		};
		case "damageCapped": return {
			text: `${card(event.targetInstanceId)} can't take more damage — ${event.amount} not taken.`,
			voice: "scenario"
		};
		case "damageReduced": return {
			text: `Damage to ${card(event.targetInstanceId)} reduced by ${event.amount}.`,
			voice: "player"
		};
		case "damageNotDealt": return {
			text: `${card(event.targetInstanceId)} can't be dealt damage — ${event.amount} not dealt.`,
			voice: "scenario"
		};
		case "damageAboveCapRemoved": return {
			text: `${card(event.instanceId)} can't have more than ${event.damage} damage — ${event.amount} removed.`,
			voice: "scenario"
		};
		case "damageDoubled": return {
			text: `Damage to ${card(event.targetInstanceId)} is doubled — ${event.from} becomes ${event.to}.`,
			voice: "scenario"
		};
		case "boostWithheld": return {
			text: `No boost card is dealt for ${card(event.enemyInstanceId)}'s ${event.activation}.`,
			voice: "villain"
		};
		case "activationCancelled": {
			const others = event.discardedBoostCards.filter((id) => id !== event.byInstanceId).length;
			const rest = others === 0 ? "" : ` ${others} other boost card${others === 1 ? " is" : "s are"} discarded.`;
			return {
				text: `${card(event.byInstanceId)} cancels ${card(event.enemyInstanceId)}'s ${event.activation}.${rest}`,
				voice: "villain"
			};
		}
		case "activationBlocked": return {
			text: `${card(event.enemyInstanceId)} can't ${event.activation === "attack" ? "attack" : "scheme"}.`,
			voice: "villain"
		};
		case "consequentialDamageModified": return {
			text: `${card(event.instanceId)}'s consequential damage changes from ${event.from} to ${event.to}.`,
			voice: "player"
		};
		case "mainSchemeStagesShuffled": return {
			text: `The main scheme stages are shuffled.`,
			voice: "scenario"
		};
		case "mainSchemeStageToVictoryDisplay": return {
			text: `${card(event.schemeInstanceId)}'s stage ${event.stageIndex + 1} goes to the victory display.`,
			voice: "player"
		};
		case "numberChosen": return {
			text: `${who(event.playerId)} ${verb(event.playerId, "choose", "chooses")} ${event.amount}.`,
			voice: "player"
		};
		case "cardTypeChosen": return {
			text: `${who(event.playerId)} chose the card type ${cardTypeName(event.cardType)}.`,
			voice: "player"
		};
		case "factReported": {
			const minutes = `${event.amount} ${event.amount === 1 ? "minute" : "minutes"}`;
			return {
				text: event.fact === "minutesAway" ? `${who(event.playerId)} ${verb(event.playerId, "were", "was")} away for ${minutes}.` : `${who(event.playerId)} ${event.amount === 1 ? "talked" : "did not talk"} this phase.`,
				voice: "player"
			};
		}
		case "cardAddedFromCollection": return {
			text: `${who(event.ownerId)} ${verb(event.ownerId, "add", "adds")} a card from ${verb(event.ownerId, "your", "their")} collection.`,
			voice: "player"
		};
		case "scenarioDeckClosed": return {
			text: `${event.name} is closed to player card effects — ${getCard(state, event.sourceCardId)?.name ?? "a card"} has no effect on it.`,
			voice: "scenario"
		};
		case "abilityNotOffered": {
			const why = unofferedReason(state, event.instanceId, event.playerId, event.abilityId, event.reason, deps);
			return {
				text: `${card(event.instanceId)}'s ${event.timing} was not offered: ${why}.`,
				voice: "player"
			};
		}
		case "interruptsPreempted": return {
			text: `Toughness has interrupt priority — no other interrupt fires first.`,
			voice: "scenario"
		};
		case "threatPlaced": {
			const forced = onlyOptionBefore(burst);
			const why = forced === void 0 ? "" : forced === null ? " (the only option left)" : ` (the only option left for ${card(forced)})`;
			return {
				text: `${event.amount} threat placed on ${card(event.schemeInstanceId)}${why}.`,
				voice: "scenario"
			};
		}
		case "threatRemoved": return {
			text: `${event.amount} threat removed from ${card(event.schemeInstanceId)}.`,
			voice: "player"
		};
		case "threatRemovalBlocked": return {
			text: `Threat can't be removed from ${card(event.schemeInstanceId)} — ${event.reason === "crisis" ? "Crisis" : event.reason === "patrol" ? "Patrol" : "a rule"}.`,
			voice: "scenario"
		};
		/**
		* Worth a line for the same reason `threatRemovalBlocked` is: the board
		* shows no change, so without it a card that refused to enter play reads as
		* a bug. RRG 1.8 "Unique Icon" gives the two dispositions — a player card's
		* effect simply has no effect, a non-villain encounter card is discarded.
		*/
		case "uniqueEntryBlocked": {
			const face = getCard(state, event.cardId);
			const flipped = face !== void 0 && getInstance(state, event.instanceId)?.cardId !== event.cardId;
			const blocked = face?.name ?? card(event.instanceId);
			const blockedType = face ? face.type.replace(/_/g, " ") : typeWord(state, event.instanceId);
			const matchedType = typeWord(state, event.matchedInstanceId);
			const inPlay = blockedType === matchedType && blocked === card(event.matchedInstanceId) ? "another is already in play" : `the ${matchedType} ${card(event.matchedInstanceId)} is in play`;
			const subject = /^the /i.test(blocked) ? `${blocked} ${blockedType}` : `The ${blocked} ${blockedType}`;
			if (flipped) {
				const before = card(event.instanceId);
				return {
					text: event.disposition === "discarded" ? `${before} can't flip to ${subject}, so it is discarded: unique, and ${inPlay}.` : `${before} can't flip to ${subject}: unique, and ${inPlay}.`,
					voice: event.disposition === "discarded" ? "scenario" : "player"
				};
			}
			return {
				text: event.disposition === "discarded" ? `${subject} is discarded: unique, and ${inPlay}.` : `${subject} has no effect: unique, and ${inPlay}.`,
				voice: event.disposition === "discarded" ? "scenario" : "player"
			};
		}
		case "putIntoPlayRefused":
			if (event.reason === "cannotEnterPlay") return {
				text: `${card(event.instanceId)} cannot enter play during this game.`,
				voice: "player"
			};
			if (event.reason === "noSuchArea") return {
				text: `${card(event.instanceId)} stays where it was: there is no such area.`,
				voice: "player"
			};
			if (event.reason === "cardType") return {
				text: `${card(event.instanceId)} stays where it was: that kind of card can't go there.`,
				voice: "player"
			};
			if (event.reason === "maxPerPlayer") return {
				text: `${card(event.instanceId)} stays where it was: no one can control another copy (max per player).`,
				voice: "player"
			};
			if (event.reason === "wrongForm") return {
				text: `${card(event.instanceId)} stays where it was: its player is in the wrong form.`,
				voice: "player"
			};
			return {
				text: `${card(event.instanceId)} has nothing to attach to and stays where it was.`,
				voice: "player"
			};
		case "statusGiven": return {
			text: `${card(event.instanceId)} is`,
			tags: [{
				status: event.status,
				spent: false
			}],
			voice: "player"
		};
		case "statusRemoved":
			if (event.reason === "preventedDamage" && event.status === "tough" && toughAlreadyTold(burst, event.instanceId)) return null;
			return {
				text: statusRemovedText(event.reason, card(event.instanceId), event.cancelled ? event.cancelled === "thwart" : isPlayerCharacter(state, event.instanceId)),
				tags: [{
					status: event.status,
					spent: true
				}],
				voice: event.reason === "cancelledAttack" || event.reason === "cancelledSchemeOrThwart" ? "villain" : "player"
			};
		case "triggerEvent": {
			const started = event.event;
			if (event.phase !== "initiated" || started.kind !== "enemyAttack" || !burst) return null;
			const began = attackBegan(burst, started.enemyInstanceId, started.attackedPlayerId);
			if (began === "ownActivation") return null;
			return {
				text: `${card(started.enemyInstanceId)} attacks ${who(started.attackedPlayerId)}${began === "again" ? " again" : ""}.`,
				voice: "villain"
			};
		}
		case "activationSkipped": {
			if (event.reason !== "playerEliminated" || event.activation !== "attack") return null;
			const eliminated = eliminatedTargetOf(burst, event.enemyInstanceId);
			return {
				text: `The attack ends: ${eliminated ? `${who(eliminated)} ${verb(eliminated, "were", "was")}` : "a player was"} eliminated.`,
				voice: "villain"
			};
		}
		case "enemyActivated": return {
			text: `${card(event.enemyInstanceId)} ${event.activation === "attack" ? "attacks" : "schemes against"} ${who(event.playerId)}.`,
			voice: "villain"
		};
		case "boostCardFlipped": return {
			text: `Boost: ${cardOf(state, event.instanceId)?.name ?? card(event.instanceId)}, ${event.boostIcons} icon${event.boostIcons === 1 ? "" : "s"} for ${card(event.enemyInstanceId)}.`,
			voice: "villain"
		};
		case "characterBoostCardFlipped": return {
			text: `Villainous: ${card(event.characterInstanceId)} turns up ${card(event.instanceId)}, ${event.boostIcons} boost icon${event.boostIcons === 1 ? "" : "s"} to ${event.stat.toUpperCase()}.`,
			voice: "scenario"
		};
		case "boostCancelled": return {
			text: event.scope === "ability" ? `${card(event.instanceId)}'s Boost ability is cancelled.` : event.scope === "discarded" ? `${card(event.instanceId)} is discarded instead of being turned faceup.` : `${card(event.instanceId)}'s boost icons are cancelled.`,
			voice: "player"
		};
		case "boostIgnored": return event.abilityOnly ? {
			text: `${card(event.instanceId)}'s Boost ability is ignored; its boost icons still count.`,
			voice: "villain"
		} : null;
		case "boostIconsMultiplied": return {
			text: `${card(event.instanceId)}'s boost icons count ${event.factor === 2 ? "twice" : `${event.factor} times`}: ${event.icons} for ${card(event.enemyInstanceId)} instead of ${event.counted}.`,
			voice: "villain"
		};
		case "defenderDeclared": return {
			text: event.byEffect ? `${card(event.defenderInstanceId)} is declared the defender against ${card(event.attackInstanceId)}.` : `${card(event.defenderInstanceId)} defends${event.withoutExhausting ? " without exhausting" : ""}.`,
			voice: "player"
		};
		case "defenseDeclined": return {
			text: `${state.players.length > 1 ? playerName(state, event.playerId) : who(event.playerId)} did not defend.`,
			voice: "player"
		};
		case "attackResolved":
			if (event.removesThreatFrom !== void 0) {
				const amount = event.threatInstead ?? 0;
				return {
					text: `${card(event.enemyInstanceId)} attacked ${card(event.targetInstanceId)}, but removed ${amount} threat from ${card(event.removesThreatFrom)} instead of dealing damage (ATK ${event.baseAtk} + ${event.boostIcons} boost − ${event.defenseReduction} defense).`,
					voice: "villain"
				};
			}
			return {
				text: `${card(event.enemyInstanceId)} hit ${card(event.damageTo ?? event.targetInstanceId)} for ${event.damageDealt}${event.damageTo ? ` instead of ${card(event.targetInstanceId)}` : ""} (ATK ${event.baseAtk} + ${event.boostIcons} boost − ${event.defenseReduction} defense).`,
				voice: "villain"
			};
		case "enemyAttackedEnemy": return {
			text: event.skipped ? `${card(event.attackerInstanceId)}'s attack on ${card(event.targetInstanceId)} doesn't happen — ${enemyAttackSkipReason(event.skipped)}.` : `${card(event.attackerInstanceId)} attacks ${card(event.targetInstanceId)} for ${event.damageDealt}.`,
			voice: "villain"
		};
		case "playerAttackEnded": return {
			text: `${card(event.attackerInstanceId)}'s attack on ${card(event.targetInstanceId)} ends — ${card(event.reason === "targetLeftPlay" ? event.targetInstanceId : event.attackerInstanceId)} left play first.`,
			voice: "player"
		};
		case "playerThwartEnded": return {
			text: `${card(event.thwarterInstanceId)}'s thwart of ${card(event.schemeInstanceId)} ends — ${card(event.schemeInstanceId)} left play first.`,
			voice: "player"
		};
		case "attackTargetSkipped":
			if (event.reason === "attackCancelled") return {
				text: `${card(event.attackerInstanceId)}'s attack on ${card(event.targetInstanceId)} was canceled, so it takes no damage.`,
				voice: "player"
			};
			if (event.reason === "attackRetargeted") return {
				text: `${card(event.attackerInstanceId)}'s attack moved to another target, so ${card(event.targetInstanceId)} takes no damage.`,
				voice: "player"
			};
			return {
				text: `${card(event.attackerInstanceId)} can't attack ${card(event.targetInstanceId)}, so it takes no damage from that attack.`,
				voice: "player"
			};
		case "attackAwaitsAbility":
		case "activationAwaitsAbility": return null;
		case "attackResumed": return {
			text: `${card(event.attackerInstanceId)} attacks ${card(event.targetInstanceId)} for ${event.amount}${event.keywords.length > 0 ? ` (${event.keywords.join(", ")})` : ""}.`,
			voice: "player"
		};
		case "schemeResolved":
			if (event.diverted) return {
				text: `${card(event.enemyInstanceId)} schemed: ${event.diverted.amount} threat goes on ${card(event.diverted.toInstanceId)}, ${event.threatPlaced} on ${card(event.schemeInstanceId)}.`,
				voice: "villain"
			};
			if (event.removesThreat) {
				const total = Math.max(0, event.baseSch + event.boostIcons + event.threatBonus);
				return {
					text: `${card(event.enemyInstanceId)} schemed, but removed ${total} threat from ${card(event.schemeInstanceId)} instead of placing it.`,
					voice: "player"
				};
			}
			return {
				text: `${card(event.enemyInstanceId)} schemed for ${event.threatPlaced} threat on ${card(event.schemeInstanceId)} (SCH ${event.baseSch} + ${event.boostIcons} boost${event.threatBonus === 0 ? "" : ` ${event.threatBonus < 0 ? "−" : "+"} ${Math.abs(event.threatBonus)} threat`}).`,
				voice: "villain"
			};
		case "characterDefeated": return {
			text: `${card(event.instanceId)} was defeated.`,
			voice: "player"
		};
		case "schemeDefeated": return {
			text: `${card(event.instanceId)} was cleared.`,
			voice: "player"
		};
		case "villainStageAdvanced": return {
			text: `The ${foeWord(cardOf(state, event.instanceId), { lower: true })} advances to stage ${event.stageIndex + 1}.`,
			voice: "villain"
		};
		case "activeVillainChanged": return {
			text: event.reason === "nextInRow" ? `The active counter moves along the row to ${card(event.to)}.` : `The active ${foeWord(cardOf(state, event.to), { lower: true })} is now ${card(event.to)}.`,
			voice: "villain"
		};
		case "villainFlipped":
			if (state.pod?.neutral && event.from === "A" && event.to === "B") return {
				text: "An Avatar of Loki would be defeated: it flips to a Fading Figment.",
				voice: "villain"
			};
			return {
				text: `${card(event.instanceId)} flips${event.hitPointsReset ? ", hit points reset," : ""} to side ${event.to}.`,
				voice: "villain"
			};
		case "villainSideSet": return {
			text: `${card(event.instanceId)} starts on side ${event.to}${event.random ? " (drawn at random)" : ""}.`,
			voice: "villain"
		};
		case "controllerChanged": {
			const host = event.hostInstanceId;
			return {
				text: event.reason === "attachedTo" ? `${who(event.to)} now controls ${card(event.instanceId)}${host ? ` (attached to ${card(host)})` : ""}.` : event.reason === "effect" ? `${who(event.to)} takes control of ${card(event.instanceId)}.` : `${card(event.instanceId)} now follows the first player, ${who(event.to)}.`,
				voice: "scenario"
			};
		}
		case "mainSchemeAdvanced": {
			const scheme = cardOf(state, event.schemeInstanceId ?? state.mainScheme.instanceId);
			return {
				text: `The main scheme advances to stage ${(scheme?.type === "main_scheme" ? scheme.stages[event.stageIndex]?.stageNumber : void 0) ?? event.stageIndex + 1}.`,
				voice: "villain"
			};
		}
		case "mainSchemeCompleted": return {
			text: `The main scheme is complete.`,
			voice: "loss"
		};
		case "mainSchemeStagesChosen": {
			const scheme = cardOf(state, event.schemeInstanceId);
			const stages = scheme?.type === "main_scheme" ? scheme.stages : [];
			return {
				text: `Main scheme stages for this game: ${event.order.map((index) => stages[index]?.name ?? `stage ${stages[index]?.stageNumber ?? index + 1}`).join(", then ")}.`,
				voice: "scenario"
			};
		}
		case "mainSchemesChosen": {
			const picks = event.picks.map((pick) => `${who(pick.playerId)}: ${card(pick.schemeInstanceId)}`);
			return {
				text: `Main schemes for this game${event.picks.some((pick) => pick.random) ? " (drawn at random)" : ""}: ${picks.join("; ")}.`,
				voice: "scenario"
			};
		}
		case "permanentAttachmentRehosted": return {
			text: event.fromInstanceId === null ? `${card(event.instanceId)} is attached to ${faceUpName(state, event.hostInstanceId)}.` : `${card(event.instanceId)} moves from ${faceUpName(state, event.fromInstanceId)} to ${faceUpName(state, event.hostInstanceId)}.`,
			voice: "villain"
		};
		case "boostCardDealt":
			if (!event.outsideActivation) return null;
			return {
				text: burst?.events.some((other) => other.type === "characterDefeated" && other.instanceId === event.instanceId) ? `${cardOf(state, event.instanceId)?.name ?? "A card"} was given to ${faceUpName(state, event.enemyInstanceId)} as a facedown boost card.` : `${faceUpName(state, event.enemyInstanceId)} was dealt a facedown boost card.`,
				voice: "scenario"
			};
		case "encounterCardRevealed": {
			const owned = getInstance(state, event.instanceId);
			if (isOwnedEncounterCard(state, event.instanceId) && owned?.home.kind === "separateDeck" && owned.ownerId) return {
				text: `${who(event.playerId)} revealed ${card(event.instanceId)} from ${owned.ownerId === viewer ? "your" : `${who(owned.ownerId)}'s`} ${owned.home.name} deck.`,
				voice: "villain"
			};
			return {
				text: `${who(event.playerId)} revealed ${card(event.instanceId)}${dealtBySurge(burst, event.instanceId) ? " (from surge)" : ""}.`,
				voice: "villain"
			};
		}
		case "surgeTriggered": return {
			text: `${card(event.instanceId)} surges — ${who(event.playerId)} ${verb(event.playerId, "are", "is")} dealt another encounter card.`,
			voice: "villain"
		};
		case "surgeGranted": return {
			text: `${card(event.instanceId)} gains surge.`,
			voice: "villain"
		};
		case "villainPhaseSkipped":
			if (event.playerPhaseInstead) return {
				text: "Another player phase is played before the villain phase.",
				voice: "villain"
			};
			return {
				text: `The villain phase is skipped this round.`,
				voice: "villain"
			};
		case "accelerationTokenAdded": return {
			text: `Acceleration: ${event.total} token${event.total === 1 ? "" : "s"} on the main scheme.`,
			voice: "villain"
		};
		case "overkillSpilled": return {
			text: `Overkill: ${event.amount} damage spills to ${card(event.toInstanceId)}.`,
			voice: "player"
		};
		case "choiceResolved": {
			if (!event.onBehalfOf) return null;
			const requested = burst?.events.find((other) => other.type === "choiceRequested" && other.choice.choiceId === event.choiceId);
			const options = requested?.type === "choiceRequested" ? requested.choice.options : null;
			if (!options) return {
				text: `The enemy team's choice was decided by ${who(event.playerId)}.`,
				voice: "scenario"
			};
			const chosen = event.selectedOptionIds.map((id) => {
				const option = options.find((o) => o.optionId === id);
				return option ? optionLabelOf(state, option) : id;
			});
			const named = chosen.length === 0 ? "nothing" : chosen.join(chosen.length === 2 ? " and " : ", ");
			return {
				text: `The enemy team (decided by ${who(event.playerId)}) chose ${named}.`,
				voice: "scenario"
			};
		}
		case "firstPlayerChanged": return {
			text: `${who(event.playerId)} ${verb(event.playerId, "are", "is")} the first player.`,
			voice: "scenario"
		};
		case "playerEliminated":
			if (burst?.events.slice(burst.at + 1).some((e) => e.type === "playerSatOut" && e.playerId === event.playerId)) return null;
			return {
				text: `${who(event.playerId)} ${verb(event.playerId, "are", "is")} out of the game.`,
				voice: "loss"
			};
		case "playerSatOut": return {
			text: `${who(event.playerId)} ${verb(event.playerId, "sit", "sits")} this scenario out. Set for ${event.startingPlayerCount} ${event.startingPlayerCount === 1 ? "player" : "players"}.`,
			voice: "scenario"
		};
		case "cardDiscardedFromPlay":
			if (burst?.events.some((e) => e.type === "keywordResolved" && e.keyword === "temporary" && e.instanceId === event.instanceId)) return null;
			return {
				text: `${card(event.instanceId)} left play.`,
				voice: "player"
			};
		case "cardDrawn": {
			const drawn = drawRunBy(burst, event.playerId);
			if (!drawn) return null;
			return {
				text: `${who(event.playerId)} ${verb(event.playerId, "draw", "draws")} ${drawn === 1 ? "a card" : `${drawn} cards`}.`,
				voice: "player"
			};
		}
		case "spentCardDoubled": return {
			text: `${card(event.instanceId)} counts ${event.factor === 2 ? "double" : `${event.factor} times`} its resources (the next card ${who(event.playerId)} spent).`,
			voice: "player"
		};
		case "playerSideSchemeLimitDiscard": return {
			text: `${who(event.chosenBy)} discarded ${card(event.instanceId)} for the player side scheme limit.`,
			voice: "player"
		};
		case "playerDeckReset": return {
			text: `${possessive(event.playerId)} deck is shuffled from the discard pile.`,
			voice: "scenario"
		};
		case "searchFoundNothing": return {
			text: `${who(event.playerId)} found no card to take in ${event.playerId === viewer ? "your" : "their"} search.`,
			voice: "player"
		};
		case "cardPutIntoPlayFacedown": return {
			text: `A facedown ${event.as} entered play engaged with ${who(event.playerId)}.`,
			voice: "villain"
		};
		case "gameEnded": return {
			text: outcomeText(event.outcome, card, foeWord(cardOf(state, activeVillain(state).instanceId), { lower: true })),
			voice: event.outcome.result === "win" ? "win" : event.outcome.result === "conceded" || event.outcome.result === "teams" ? "scenario" : "loss"
		};
		/**
		* The engine emits one of these for *every* resolved ability — a
		* "when revealed" on an encounter card, a constant's own resource
		* ability, a forced interrupt — most of which is exactly the bookkeeping
		* this switch otherwise stays quiet about, and whose own effects already
		* speak for themselves elsewhere (damage, threat, a status). Reported
		* (2026-09-16): Doctor Strange's Invocation cards resolved with nothing
		* in the log to say so ("the Special doesn't seem to be firing, or I
		* can't tell") — Spell Mastery pays an Invocation card's cost and
		* resolves its "Special" with no event of its own besides this one, so
		* without a line here the whole action was silent.
		*
		* The filter, found by scanning a real Doctor Strange playthrough
		* (`abilityLabelOf`'s own test file runs the same real-content check):
		* only an ability with something to actually say — a printed sub-ability
		* name ("Spell Mastery", "Natural Talent") or a `special` trigger (every
		* Invocation card's "Special", always worth naming even with no printed
		* label of its own) — gets a line. Every other resolution (when-revealed,
		* an unlabeled forced interrupt/response, a plain action with no printed
		* name) stays quiet, the same as before this case existed: `card()`
		* alone, with no ability name attached, would only repeat information
		* already on the board with nothing new to say.
		*/
		case "abilityResolved": {
			const short = abilityShortLabelOf(state, event.instanceId, event.abilityId, deps);
			if (event.forced) {
				const unplayed = mustPlayCardIn(deps.abilities[event.abilityId]) && !burst?.events.slice(burst.at + 1).some((later) => later.type === "cardPlayed" || later.type === "choiceRequested");
				return {
					text: `${card(event.instanceId)}: Forced Action used${short ? ` (${short})` : ""}.${unplayed ? " No card could be played." : ""}`,
					voice: "player"
				};
			}
			if (!short) return null;
			if (String(event.abilityId) === "keyword:temporary") return null;
			const label = withoutCounterClause(short, event.instanceId, burst);
			if (!label) return null;
			const blanked = blankedBy(burst, state, event.instanceId);
			const forWhom = blanked.forPlayers ? ` for ${blanked.forPlayers.map((id) => playerName(state, id)).join(" and ")} only` : "";
			const blankedNote = blanked.targets.length > 0 ? `: ${blanked.targets.map(card).join(", ")} has a blank text box${forWhom}` : "";
			return {
				text: `${card(event.instanceId)} — ${label}${blankedNote}.`,
				voice: "player"
			};
		}
		case "forcedActionsRequired": return {
			text: `Forced Action owed, ${event.actions.map((action) => `${who(action.playerId)}: ${card(action.instanceId)}`).join("; ")}. Use it to end the phase.`,
			voice: "scenario"
		};
		case "reversesHidden": return {
			text: `${[...new Set(event.instanceIds.map((id) => card(id)))].join(", ")}: other side hidden until it flips.`,
			voice: "scenario"
		};
		case "sharedEventEmitted": {
			const neutral = state.pod?.neutral;
			if (event.event.type === "sharedVillainDamaged") return {
				text: `${neutral ? card(neutral.villainInstanceId) : "The shared villain"} takes ${event.event.amount} damage.`,
				voice: "villain"
			};
			const worlds = neutral ? card(neutral.mainSchemeInstanceId) : "The shared scheme";
			const n = event.event.amount;
			return {
				text: event.event.cause === "identityDefeated" ? `${worlds} gets ${n} threat instead of a hero's defeat.` : `${worlds} gets ${n} threat instead of the scheme completing.`,
				voice: "villain"
			};
		}
		case "sharedResultApplied": {
			const neutral = state.pod?.neutral;
			const loki = neutral ? card(neutral.villainInstanceId) : "The shared villain";
			const worlds = neutral ? card(neutral.mainSchemeInstanceId) : "The shared scheme";
			if (event.result === "sharedVillainFlipped") return {
				text: `${loki} flips: defeat him to win the game.`,
				voice: "scenario"
			};
			if (event.result === "sharedVillainDefeated") return {
				text: `${loki} is defeated.`,
				voice: "scenario"
			};
			return {
				text: `${worlds} is complete: defeat ${loki} or the players lose.`,
				voice: "loss"
			};
		}
		case "hitPointsSet": return {
			text: `${card(event.instanceId)}'s hit points are set to ${event.remaining}.`,
			voice: "villain"
		};
		case "countersNotPlaced": return {
			text: `${event.amount} ${event.counterType} counter${event.amount === 1 ? "" : "s"} not placed on ${card(event.instanceId)} (its limit).`,
			voice: "player"
		};
		case "cardFlipped": {
			const pooled = cardOf(state, event.instanceId);
			const face = event.flipped ? pooled && "flipSide" in pooled ? pooled.flipSide : void 0 : pooled;
			const named = face && "traits" in face ? face.traits[0] : void 0;
			return {
				text: `${card(event.instanceId)} flipped to ${named ? named.toUpperCase() : event.flipped ? "its other side" : "its front side"}.`,
				voice: "player"
			};
		}
		case "cardEnteredOnOtherFace": {
			const pooled = cardOf(state, event.instanceId);
			const face = pooled && "flipSide" in pooled ? pooled.flipSide : void 0;
			const named = face && "traits" in face ? face.traits[0] : void 0;
			return {
				text: `${card(event.instanceId)} enters play ${named ? `${named.toUpperCase()} side` : "on its other side"} faceup.`,
				voice: "scenario"
			};
		}
		case "counterAdded":
		case "counterRemoved": {
			if (event.type === "counterRemoved" && event.returnedOnAdvance) return {
				text: `${event.amount} ${event.counterType} counter${event.amount === 1 ? "" : "s"} return${event.amount === 1 ? "s" : ""} to the pool as ${card(event.instanceId)} advances.`,
				voice: "villain"
			};
			const added = event.type === "counterAdded";
			return {
				text: `${card(event.instanceId)} ${added ? "gets" : "loses"} ${event.amount} ${event.counterType} counter${event.amount === 1 ? "" : "s"}.`,
				voice: "player"
			};
		}
		case "cardExhausted": {
			const source = event.sourceInstanceId;
			if (!source || source === event.instanceId || playerCardOwnerOf(state, source) !== null) return null;
			return {
				text: `${card(source)} exhausts ${card(event.instanceId)}.`,
				voice: "villain"
			};
		}
		case "cardReadied": {
			let at = burst ? burst.at - 1 : -1;
			while (at >= 0 && (burst.events[at].type === "framePushed" || burst.events[at].type === "framePopped")) at--;
			const cause = at >= 0 ? burst.events[at] : void 0;
			if (cause?.type !== "formChanged" && cause?.type !== "cardFlipped" && cause?.type !== "abilityResolved") return null;
			return {
				text: `${card(event.instanceId)} readies.`,
				voice: "player"
			};
		}
		case "cardsSwapped": return {
			text: event.how === "outOfPlay" ? `${card(event.outgoing)} and ${card(event.incoming)} swapped places.` : `${card(event.outgoing)} leaves play; ${card(event.incoming)} enters play.`,
			voice: "player"
		};
		case "swapRefused": return {
			text: `The swap can't happen: ${swapRefusedReason(event.reason)}.`,
			voice: "player"
		};
		case "mainSchemeSwapped": {
			const owner = event.playArea === viewer ? "your" : event.playArea === null ? "" : `${who(event.playArea)}'s`;
			const where = event.playArea === null ? "" : ` in ${owner} play area`;
			return {
				text: `${card(event.incoming)} replaces ${card(event.outgoing)}${where}; ${card(event.outgoing)} is set aside.`,
				voice: "scenario"
			};
		}
		case "formChangeCostAsked": return {
			text: `Changing to ${formWords(event.to)} costs extra.`,
			voice: "player"
		};
		case "formChangeCostSettled": return {
			text: event.outcome === "paid" ? `${who(event.playerId)} paid the extra cost to change to ${formWords(event.to)}.` : event.outcome === "declined" ? `${who(event.playerId)} declined the extra cost; the form stays.` : `${who(event.playerId)} can't pay the extra cost; the form stays.`,
			voice: "player"
		};
		case "basicPowerInstructed": {
			const from = `${event.sourceInstanceId ? `${card(event.sourceInstanceId)}: ` : ""}${card(event.characterInstanceId)}`;
			const verbWord = event.power === "attack" ? "attacks" : "thwarts";
			if (event.divide && event.divide.length > 1) return {
				text: `${from} ${verbWord} ${event.divide.map((share) => `${card(share.targetInstanceId)} ${share.amount}`).join(", ")}.`,
				voice: "player"
			};
			return {
				text: `${from} ${verbWord} ${card(event.targetInstanceId)}${event.useAtk ? " with ATK" : ""}.`,
				voice: "player"
			};
		}
		case "basicPowerNotMade": return {
			text: `${event.sourceInstanceId ? `${card(event.sourceInstanceId)}: ` : ""}${event.reason === "noLegalUse" ? "no basic attack or thwart is possible." : event.reason === "costNotPaid" ? "the extra cost wasn't paid, so no basic power." : "the basic power couldn't be declared."}`,
			voice: "player"
		};
		case "readyCardsCostSettled": {
			const names = event.instanceIds.map((id) => card(id)).join(", ");
			return {
				text: event.paid ? `${names || "No card"} readied as a cost.` : `${names || "No card"} didn't ready, so the cost wasn't paid.`,
				voice: "player"
			};
		}
		case "deckDiscardCostSettled": {
			const count = (n) => `${n} card${n === 1 ? "" : "s"}`;
			const subject = event.playerId ? who(event.playerId) : "A player";
			const own = event.playerId ? event.playerId === viewer ? "your" : "their" : "the";
			return {
				text: event.paid ? `${subject} discarded ${count(event.discarded.length)} from the top of ${own} deck as a cost.` : `${subject} could discard only ${event.discarded.length} of ${count(event.chosen)}, so the cost wasn't paid.`,
				voice: "player"
			};
		}
		case "setupOptionApplied": return {
			text: `Setup option: ${plainRuleText(event.text)}`,
			voice: "scenario"
		};
		case "villainRowSet": return {
			text: `${foeWord(event.order[0] ? cardOf(state, event.order[0]) : void 0, { plural: true })} in a row, left to right: ${event.order.map((id) => card(id)).join(", ")}.`,
			voice: "scenario"
		};
		case "momentRaised": {
			const pulled = event.carriedVars?.["pulled.count"];
			if (pulled === void 0) return null;
			return {
				text: `${who(event.playerId)} discarded ${pulled} card${pulled === 1 ? "" : "s"}.`,
				voice: "player"
			};
		}
		case "deckTopShown": return {
			text: `${possessive(event.playerId)} top card is faceup: ${getCard(state, event.cardId)?.name ?? "a card"}.`,
			voice: "player"
		};
		case "deckTopHidden": return {
			text: `${possessive(event.playerId)} top card is facedown again.`,
			voice: "player"
		};
		case "wildTypesDeclared":
			if (event.skipped) return null;
			return {
				text: `${who(event.playerId)} ${verb(event.playerId, "count", "counts")} the wild${event.declared.length === 1 ? "" : "s"} as ${event.declared.join(", ")}.`,
				voice: "player"
			};
		case "paidResourcesChosen": {
			const paid = poolWords(event.paidAs);
			const over = poolWords(event.overpaidAs);
			return {
				text: `${who(event.playerId)} paid ${card(event.instanceId)} with ${paid}${over ? `; ${over} overpaid` : ""}.`,
				voice: "player"
			};
		}
		case "resolveAbilityCostSettled": {
			const what = event.trigger === "special" ? "Special" : "Forced Response";
			return {
				text: event.paid ? `${card(event.ofInstanceId)}'s ${what} resolved as a cost.` : `${card(event.ofInstanceId)}'s ${what} didn't resolve, so the cost wasn't paid.`,
				voice: "player"
			};
		}
		case "villainStageRevealed": return {
			text: `${card(event.instanceId)} moves to stage ${event.toStageNumber}, at full hit points.`,
			voice: "villain"
		};
		case "retaliateIgnoredByRanged": return {
			text: `${card(event.attackerInstanceId)}'s attack is ranged, so it ignores ${card(event.targetInstanceId)}'s retaliate ${event.amount}.`,
			voice: getInstance(state, event.attackerInstanceId)?.controllerId ? "player" : "villain"
		};
		case "abilityIgnored": {
			const label = abilityShortLabelOf(state, event.instanceId, event.abilityId, deps);
			return {
				text: `${card(event.instanceId)}'s ${label ?? "ability"} is ignored.`,
				voice: "scenario"
			};
		}
		case "hitPointsFell": return {
			text: `${card(event.instanceId)}'s hit points fell to ${event.to}, below its ${event.damage} damage.`,
			voice: "player"
		};
		case "scenarioPlayAreaCreated": return {
			text: `The ${event.name} area is set up${event.closed ? ", closed to most card abilities" : ""}.`,
			voice: "scenario"
		};
		case "scenarioPlayAreaEntered": return {
			text: event.from === "inPlay" ? `${card(event.instanceId)} moves to the ${event.name} area; no player controls it now.` : `${card(event.instanceId)} enters play in the ${event.name} area, under no player's control.`,
			voice: "villain"
		};
		case "cardsPaired": {
			const subject = event.playerId ? who(event.playerId) : "A player";
			if (event.pairs.length === 0) return {
				text: `${subject} had no cards to pair.`,
				voice: "player"
			};
			return {
				text: `${subject} paired ${event.pairs.map((pair) => `${card(pair.cardInstanceId)} with ${card(pair.characterInstanceId)} (${pair.matched ? "match" : "no match"})`).join(", ")}.`,
				voice: "player"
			};
		}
		case "damagePoolResolved": return {
			text: `Damage pool of ${event.pool}: ${event.dealt} dealt${event.lost > 0 ? `, ${event.lost} lost` : ""}.`,
			voice: "player"
		};
		case "startingHandCredited": return {
			text: `${who(event.playerId)} ${verb(event.playerId, "count", "counts")} ${event.amount} card${event.amount === 1 ? "" : "s"} toward the starting hand${event.credit !== event.amount ? ` (${event.credit} in all)` : ""}.`,
			voice: "player"
		};
		case "startingHandCreditApplied": return {
			text: `${who(event.playerId)} ${verb(event.playerId, "draw", "draws")} ${event.drawn} for a hand of ${event.handSize}; ${event.credit} already counted.`,
			voice: "player"
		};
		case "handRefilled": return {
			text: event.drawn === 0 ? `${who(event.playerId)} ${verb(event.playerId, "draw", "draws")} nothing: the hand is already at its hand size of ${event.handSize}.` : `${who(event.playerId)} ${verb(event.playerId, "draw", "draws")} ${event.drawn} card${event.drawn === 1 ? "" : "s"} up to a hand size of ${event.handSize}.`,
			voice: "player"
		};
		case "ownershipChanged": return {
			text: `${who(event.playerId)} ${verb(event.playerId, "take", "takes")} ownership of ${card(event.instanceId)}.`,
			voice: "player"
		};
		case "deckDiscardNotCounted": return {
			text: `${card(event.instanceId)} doesn't count as discarded.`,
			voice: "player"
		};
		case "keywordResolved": return event.keyword === "temporary" ? {
			text: `${card(event.instanceId)} — Temporary: discarded at the end of the round.`,
			voice: "player"
		} : null;
		case "additionalPowerCostPaid": return {
			text: `${who(event.playerId)} paid an extra cost to ${event.power} with ${card(event.characterInstanceId)}.`,
			voice: "player"
		};
		case "additionalPowerCostAsked": return {
			text: `${card(event.characterInstanceId)} needs an extra cost to defend. ${who(event.playerId)} ${verb(event.playerId, "choose", "chooses")} whether to pay.`,
			voice: "player"
		};
		case "additionalPowerCostNotPaid": return {
			text: `${card(event.characterInstanceId)} does not defend: the extra cost was not paid.`,
			voice: "player"
		};
		case "additionalAttackCostPaid": return {
			text: `${who(event.playerId)} paid the extra cost of ${card(event.sourceInstanceId)} to attack ${card(event.targetInstanceId)}.`,
			voice: "player"
		};
		case "additionalAttackCostNotPaid": return {
			text: `The extra cost of ${card(event.sourceInstanceId)} to attack ${card(event.targetInstanceId)} was not paid.`,
			voice: "player"
		};
		case "accusationMade": return {
			text: `${who(event.playerId)} ${verb(event.playerId, "accuse", "accuses")} ${cardIdName(state, event.accused.boardMember)}.`,
			voice: "player"
		};
		case "moleIdentified": {
			if (!event.mole) return {
				text: `The ${pileLabel(event.pile)} cards match no board member.`,
				voice: "scenario"
			};
			const mole = `The mole is ${cardIdName(state, event.mole.boardMember)}.`;
			if (!event.accused) return {
				text: mole,
				voice: "scenario"
			};
			return {
				text: event.wrong.length === 0 ? `${mole} The accusation was correct.` : `${mole} ${event.wrong.length} of 4 guesses ${event.wrong.length === 1 ? "was" : "were"} wrong.`,
				voice: "scenario"
			};
		}
		case "hiddenPilesDealt":
			if (event.kept) return null;
			return {
				text: `Hidden piles dealt: ${event.piles.map((p) => `${pileLabel(p.pile)} ${p.size}`).join(", ")}.`,
				voice: "scenario"
			};
		case "hiddenPileCardsGained": return {
			text: event.cardIds.length === 0 ? `The ${pileLabel(event.pile)} pile is empty.` : `The players gain ${event.cardIds.map((id) => cardIdName(state, id)).join(", ")} from the ${pileLabel(event.pile)} pile.`,
			voice: "player"
		};
		case "hiddenPileRevealed": return {
			text: event.cardIds.length === 0 ? `The ${pileLabel(event.pile)} pile is turned faceup: it is empty.` : `The ${pileLabel(event.pile)} pile is turned faceup: ${event.cardIds.map((id) => cardIdName(state, id)).join(", ")}.`,
			voice: "scenario"
		};
		case "cardFlippedToOtherFace": {
			const keeps = Object.entries(event.keptCounters ?? {}).filter(([, n]) => n > 0).map(([type, n]) => `${n} ${type} counter${n === 1 ? "" : "s"}`).join(", ");
			const from = getCard(state, event.from)?.name;
			const to = getCard(state, event.to)?.name;
			return {
				text: `${(faceVisible(state, event.instanceId) && from !== void 0 && to !== void 0 && from !== to ? `${from} turns over to ${to}` : null) ?? `${card(event.instanceId)} turns over`}${keeps ? ` and keeps ${keeps}` : ""}.`,
				voice: "scenario"
			};
		}
		case "countersMoved": {
			const words = (type) => type.replace(/_/g, " ");
			const noun = (type, n) => `${words(type)} counter${n === 1 ? "" : "s"}`;
			const became = event.toCounterType && event.toCounterType !== event.counterType ? ` and become${event.amount === 1 ? "s" : ""} ${words(event.toCounterType)}` : "";
			return {
				text: `${event.amount} ${noun(event.counterType, event.amount)} move${event.amount === 1 ? "s" : ""} from ${card(event.from)} to ${card(event.to)}${became}.`,
				voice: "player"
			};
		}
		case "controlReleased": return {
			text: `${card(event.instanceId)} is held captive by ${faceUpName(state, event.hostInstanceId)}.`,
			voice: "villain"
		};
		case "minionHeld": return {
			text: `${card(event.instanceId)} is held by ${faceUpName(state, event.hostInstanceId)}.`,
			voice: "villain"
		};
		case "engagementRotated": return {
			text: `Engaged minions pass to the next player (${event.moves.length}).`,
			voice: "villain"
		};
		case "scenarioDeckTopEnteredPlay": return {
			text: `${card(event.instanceId)} enters play from ${event.name}.`,
			voice: "villain"
		};
		case "encounterTopShown": return {
			text: `The encounter deck's top card is faceup: ${cardIdName(state, event.cardId)}.`,
			voice: "villain"
		};
		case "encounterTopHidden": return {
			text: `The encounter deck's top card is facedown again.`,
			voice: "villain"
		};
		case "cardDiscardedFromEncounterDeck": return {
			text: `${card(event.instanceId)} is discarded from the encounter deck.`,
			voice: "villain"
		};
		case "boostIconsCounted": {
			const icons = event.count === 0 ? "no boost icons" : event.count === 1 ? "1 boost icon" : `${event.count} boost icons`;
			const name = discardedThenName(event.cardInstanceId, burst, state) ?? card(event.cardInstanceId);
			return {
				text: event.countedInstanceId ? `${discardedThenName(event.countedInstanceId, burst, state) ?? card(event.countedInstanceId)} is counted instead of ${name}: ${icons}.` : event.adjusted ? `${name} counts as ${icons}.` : `${name} has ${icons}.`,
				voice: event.byEncounter ? "villain" : "player"
			};
		}
		case "encounterDiscardCostSettled": {
			const n = event.discarded.length;
			const by = event.playerId ? `${who(event.playerId)} ${verb(event.playerId, "discard", "discards")}` : "Discard";
			return {
				text: event.paid ? `${by} ${n} card${n === 1 ? "" : "s"} from the encounter deck.` : `${by} nothing: the encounter deck cost was not paid.`,
				voice: "player"
			};
		}
		case "tuckedCardSpent": return {
			text: `${who(event.playerId)} ${verb(event.playerId, "spend", "spends")} ${card(event.instanceId)} from under ${card(event.hostInstanceId)}.`,
			voice: "player"
		};
		case "cardDiscardedFromHand": {
			const discards = `${who(event.playerId)} ${verb(event.playerId, "discard", "discards")} ${card(event.instanceId)}`;
			switch (event.why?.kind) {
				case "spent": return event.why.paidFor === event.playerId ? null : {
					text: `${discards} to help pay.`,
					voice: "player"
				};
				case "adjust": return null;
				case "mulligan": return {
					text: `${discards} in the mulligan.`,
					voice: "player"
				};
				case "handSize":
				case "effect":
				case "cost":
				case void 0: return {
					text: `${discards}.`,
					voice: "player"
				};
			}
		}
		case "costPartPaidBy": return {
			text: `${who(event.helperId)} ${verb(event.helperId, "help", "helps")} pay for ${card(event.sourceInstanceId)}: ${{
				damageSelf: "the damage",
				indirectDamage: "the indirect damage",
				discardFromDeck: "the discard from the deck",
				discardRandomFromHand: "the random discard from hand",
				dealEncounterCards: "the encounter card dealt"
			}[event.part]}.`,
			voice: "player"
		};
		case "revealReplaced": return {
			text: `${card(event.instanceId)} is replaced: ${who(event.playerId)} ${verb(event.playerId, "reveal", "reveals")} ${event.withInstanceIds.length} other card${event.withInstanceIds.length === 1 ? "" : "s"} instead.`,
			voice: "villain"
		};
		case "vulnerableDiscarded": return {
			text: `${card(event.instanceId)} is ${event.status} and Vulnerable: it is discarded.`,
			voice: "player"
		};
		case "cardsRearranged": return {
			text: event.moved === 0 ? `${who(event.playerId)} put the cards back in the same order.` : `${who(event.playerId)} rearranged ${event.instanceIds.length} cards.`,
			voice: "player"
		};
		case "optionChosen": {
			if (!event.onlyOption || !event.unavailable) return null;
			const why = unavailableOptionLines(state, event.unavailable, deps).map((line) => `${line}.`);
			return {
				text: `Only option left: ${event.label}. Not available: ${why.join(" ")}`,
				voice: "player"
			};
		}
		default: return null;
	}
}
/** A printed rule's text with its icon markup spoken: "Place 2[per_hero] threat" reads "Place 2 per hero threat". */
function plainRuleText(text) {
	return text.replace(/\[per_hero\]/g, " per hero").replace(/\[([a-z_]+)\]/g, (_, name) => name.replace(/_/g, " ")).replace(/\s+/g, " ").trim();
}
/** A card's type as a word for a log sentence: "minion", "villain", "side scheme". */
function typeWord(state, id) {
	const card = cardOf(state, id);
	if (card?.type === "villain") return foeWord(card, { lower: true });
	return (card?.type ?? "card").replace(/_/g, " ");
}
/** Bookkeeping events that sit between an effect and the one it caused without changing what happened. */
var isFrameEvent = (event) => event.type === "framePushed" || event.type === "framePopped" || event.type === "triggerEvent";
/**
* When the event being described comes straight from a "choose one" that asked nobody (`optionChosen.onlyOption`):
* the card that pass of a "for each" was about (its `targetChosen` just before), or null when there was none.
* Undefined when the event did not come from such a choice.
*/
function onlyOptionBefore(burst) {
	if (!burst) return void 0;
	let i = burst.at - 1;
	while (i >= 0 && isFrameEvent(burst.events[i])) i--;
	const chosen = burst.events[i];
	if (chosen?.type !== "optionChosen" || chosen.onlyOption !== true) return void 0;
	for (i--; i >= 0 && isFrameEvent(burst.events[i]); i--);
	const target = burst.events[i];
	return target?.type === "targetChosen" && target.instanceIds.length === 1 ? target.instanceIds[0] : null;
}
/**
* The cards a blanking lasting effect from `source`'s card was just placed on, in this command, and the players it is
* blank to when it is a per-player blank (`forPlayers`; absent: everyone).
*/
function blankedBy(burst, state, source) {
	if (!burst) return { targets: [] };
	const cardId = state.instances[source]?.cardId;
	for (let i = burst.at; i >= 0; i--) {
		const earlier = burst.events[i];
		if (earlier.type !== "lastingEffectAdded" || earlier.effect.kind !== "blankTextBox") continue;
		if (earlier.effect.sourceCardId === void 0 || earlier.effect.sourceCardId === cardId) {
			const { targets, forPlayers } = earlier.effect;
			return forPlayers ? {
				targets,
				forPlayers
			} : { targets };
		}
	}
	return { targets: [] };
}
var swapRefusedReason = (reason) => {
	switch (reason) {
		case "cannotEnterPlay": return "the card coming in cannot enter play during this game";
		case "cannotLeavePlay": return "the card in play cannot leave it";
		case "unique": return "the card coming in is unique and already in play";
		case "bothInPlay": return "both cards are already in play";
		default: return "a card to swap was missing";
	}
};
/**
* The name of a card discarded faceup earlier in this command, or null. The deck's reset can have shuffled it back
* facedown by now, and it was open to everyone all the same. A card only looked at on top of the deck (Astral
* Projection) has no such move and stays unnamed.
*/
function discardedThenName(id, burst, state) {
	const moved = burst?.events.slice(0, burst.at).find((e) => e.type === "cardMoved" && e.instanceId === id && e.to.kind === "encounterDiscard");
	return moved?.type === "cardMoved" ? cardIdName(state, moved.cardId) : null;
}
/** Zones whose cards every player sees faceup (a card in one is named by its face). */
var OPEN_ZONES = /* @__PURE__ */ new Set([
	"playArea",
	"villainArea",
	"scenarioArea",
	"scenarioPlayArea",
	"attachment",
	"scenarioDiscard",
	"separateDiscard",
	"encounterDiscard",
	"discard",
	"resolving"
]);
var ENTERS_PLAY = /* @__PURE__ */ new Set(["playArea", "villainArea"]);
var HIDDEN_SOURCES = /* @__PURE__ */ new Set([
	"deck",
	"encounterDeck",
	"discard"
]);
/** Whether a defeat or leave-play event for `id` sits within the 3 events before index `at`. */
function leftPlayJustBefore(burst, at, id) {
	for (let i = at - 1; i >= Math.max(0, at - 3); i--) {
		const e = burst.events[i];
		if ((e.type === "characterDefeated" || e.type === "cardDiscardedFromPlay") && e.instanceId === id) return true;
	}
	return false;
}
/** Zones a card can be moved into facedown with no other event saying so (so being there proves nothing). */
var FACEDOWN_CAPABLE = /* @__PURE__ */ new Set(["scenarioArea", "attachment"]);
/**
* The name of a card that was faceup at the moment of the event being described, though the state after the command
* holds it hidden (dealt facedown on defeat, shuffled back into the encounter deck after a reveal, discarded from the
* deck and then reset into it; issue #1006 section 1.2). Read from the command's own events: the nearest reveal or move
* of the card at or before the event says where it was then (none: the first move after it says where it came from). A
* card dealt facedown and never revealed finds no open zone and stays unnamed. Only a card the state still hides is
* looked up, so every card that reads fine keeps its name.
*/
function openThenName(id, state, burst) {
	if (!burst) return null;
	const instance = state.instances[id];
	if (!instance || instance.facedownAs || faceVisible(state, id)) return null;
	for (let i = Math.min(burst.at, burst.events.length - 1); i >= 0; i--) {
		const earlier = burst.events[i];
		if (earlier.type === "encounterCardRevealed" && earlier.instanceId === id) return cardIdName(state, earlier.cardId);
		if (earlier.type === "cardTurnedFacedown" && earlier.instanceId === id) return null;
		if (earlier.type === "cardMoved" && earlier.instanceId === id) {
			if (FACEDOWN_CAPABLE.has(earlier.to.kind) && !OPEN_ZONES.has(earlier.from.kind)) continue;
			if (ENTERS_PLAY.has(earlier.to.kind) && HIDDEN_SOURCES.has(earlier.from.kind)) continue;
			return OPEN_ZONES.has(earlier.to.kind) && !(earlier.to.kind === "playArea" && earlier.from.kind === "hand") ? cardIdName(state, earlier.cardId) : null;
		}
	}
	for (let i = burst.at + 1; i < burst.events.length; i++) {
		const later = burst.events[i];
		if (later.type === "cardMoved" && later.instanceId === id) {
			if (FACEDOWN_CAPABLE.has(later.from.kind) || !OPEN_ZONES.has(later.from.kind)) return null;
			if (ENTERS_PLAY.has(later.from.kind) && !leftPlayJustBefore(burst, i, id)) return null;
			return cardIdName(state, later.cardId);
		}
	}
	return null;
}
/**
* How the enemy's attack at `burst.at` began: `ownActivation` (an `enemyActivated` for it is the nearest marker, and
* words it), `again` (the same enemy attacked the same player earlier in this step), or `effect` (a card's attack, which
* emits no activation of its own).
*/
function attackBegan(burst, enemyId, playerId) {
	let marker = null;
	for (let i = burst.at - 1; i >= 0; i--) {
		const earlier = burst.events[i];
		if (earlier.type === "stepChanged") break;
		if (marker === null && earlier.type === "enemyActivated" && earlier.enemyInstanceId === enemyId && earlier.playerId === playerId) marker = "ownActivation";
		if (earlier.type === "triggerEvent" && earlier.phase === "initiated" && earlier.event.kind === "enemyAttack" && earlier.event.enemyInstanceId === enemyId && earlier.event.attackedPlayerId === playerId) return marker === "ownActivation" ? "ownActivation" : "again";
	}
	return marker ?? "effect";
}
/** Whether a `damagePrevented` (tough) for this target came just before the event at `burst.at`. */
function toughAlreadyTold(burst, target) {
	if (!burst) return false;
	for (let i = burst.at - 1; i >= Math.max(0, burst.at - 3); i--) {
		const earlier = burst.events[i];
		if (earlier.type === "damagePrevented" && earlier.reason === "tough" && earlier.targetInstanceId === target) return true;
	}
	return false;
}
/** The player an ended attack was aimed at, from the nearest earlier elimination or activation of `enemyId`. */
function eliminatedTargetOf(burst, enemyId) {
	if (!burst) return null;
	for (let i = burst.at - 1; i >= 0; i--) {
		const earlier = burst.events[i];
		if (earlier.type === "playerEliminated") return earlier.playerId;
		if (earlier.type === "enemyActivated" && earlier.enemyInstanceId === enemyId) return earlier.playerId;
	}
	return null;
}
/** The deal of `id` is followed, in the same command and step, by its reveal: a search, not a deal for the reveal step. */
function searchedAndRevealed(burst, id) {
	for (let i = burst.at + 1; i < burst.events.length; i++) {
		const next = burst.events[i];
		if (next.type === "encounterCardRevealed" && next.instanceId === id) return true;
		if (next.type === "stepChanged" || next.type === "roundStarted" || next.type === "turnStarted") return false;
		if (next.type === "cardMoved" && next.instanceId === id && next.from.kind === "dealtEncounter") return false;
	}
	return false;
}
/** What an effect-dealt encounter card followed: the defeat or ability just before it, named; null when none is found. */
function effectDealtBy(burst, card) {
	for (let i = burst.at - 1; i >= Math.max(0, burst.at - 40); i--) {
		const earlier = burst.events[i];
		if (earlier.type === "stepChanged") return null;
		if (earlier.type === "schemeDefeated" || earlier.type === "characterDefeated") return `${card(earlier.instanceId)} was defeated`;
		if (earlier.type === "abilityResolved" || earlier.type === "cardPlayed") return `by ${card(earlier.instanceId)}`;
	}
	return null;
}
/**
* Whether the draw at `burst.at` runs inside a stack frame, which is what tells a card effect's draw from the
* opening hands, the mulligan's refill and a turn's refill (the flow draws those with no frame open). The frame may
* have been pushed by an earlier command (Avengers Mansion: the ability, then the target choice answered later), so
* a frame popped after the draw with no push before it in this burst counts too. A step change ends the search both
* ways: a frame never spans one.
*/
function drawsInsideFrame(burst) {
	let depth = 0;
	for (let i = burst.at - 1; i >= 0; i--) {
		const e = burst.events[i];
		if (e.type === "stepChanged") break;
		if (e.type === "framePopped") depth++;
		else if (e.type === "framePushed") {
			if (depth === 0) return true;
			depth--;
		}
	}
	depth = 0;
	for (let i = burst.at + 1; i < burst.events.length; i++) {
		const e = burst.events[i];
		if (e.type === "stepChanged") break;
		if (e.type === "framePushed") depth++;
		else if (e.type === "framePopped") {
			if (depth === 0) return true;
			depth--;
		}
	}
	return false;
}
/**
* How many cards `playerId` draws in the run of draws that starts at `burst.at`, when a card effect is making them
* (the draw sits inside a stack frame; see `drawsInsideFrame`); 0 for every draw after the run's first and for a draw
* no card effect made (the opening hands, a mulligan's or a turn's refill have their own lines).
*/
function drawRunBy(burst, playerId) {
	if (!burst) return 0;
	const sameDraw = (e) => e.type === "cardDrawn" && e.playerId === playerId;
	const gap = (e) => e.type === "cardMoved" || e.type === "framePushed" || e.type === "framePopped" || e.type === "triggerEvent";
	for (let i = burst.at - 1; i >= 0; i--) {
		const earlier = burst.events[i];
		if (sameDraw(earlier)) return 0;
		if (!gap(earlier)) break;
	}
	if (!drawsInsideFrame(burst)) return 0;
	let count = 1;
	for (let i = burst.at + 1; i < burst.events.length; i++) {
		const next = burst.events[i];
		if (sameDraw(next)) count++;
		else if (!gap(next)) break;
	}
	return count;
}
/** A label without its "remove N <type> counter(s)" clause when a `counterRemoved` of that card in the command says it. */
function withoutCounterClause(label, instanceId, burst) {
	if (!burst?.events.some((e) => e.type === "counterRemoved" && e.instanceId === instanceId)) return label;
	return label.split(", ").filter((part) => !/^remove (\d+|X) [\w-]+ counters?$/.test(part)).join(", ");
}
/** A card's printed name from its id; only for cards an event has already made open to every player. */
var cardIdName = (state, cardId) => getCard(state, cardId)?.name ?? "a card";
/** A hidden pile's table name: the pile ids are scenario-defined, so only the known envelopes are dressed up. */
var pileLabel = (pile) => pile === "aim" ? "A.I.M." : pile === "shield" ? "S.H.I.E.L.D." : pile;
/** An encounter set's display name, or its id when the pool doesn't know it. */
var setLabel = (id) => gameEncounterSetName(id) ?? id;
var enemyAttackSkipReason = (skipped) => {
	switch (skipped) {
		case "leftPlay": return "the target already left play";
		case "cannotAttack": return "the attacker cannot attack";
		default: return "the attacker has no printed ATK";
	}
};
/** Fallback for logs saved before `statusRemoved.cancelled`: a hero identity (either form) or ally: when its confused status is spent the cancelled activity is its thwart, not a scheme. */
var isPlayerCharacter = (state, id) => {
	const type = cardOf(state, id)?.type;
	return type === "hero_identity" || type === "ally";
};
var statusRemovedText = (reason, name, thwart) => {
	switch (reason) {
		case "cancelledAttack": return `${name}'s attack cancelled —`;
		case "cancelledSchemeOrThwart": return `${name}'s ${thwart ? "thwart" : "scheme"} cancelled —`;
		case "preventedDamage": return `${name} took 0 damage —`;
		case "piercing": return `Piercing ignored ${name}'s`;
		default: return `${name} lost`;
	}
};
var outcomeText = (outcome, card, foe = "villain") => {
	switch (outcome.reason) {
		case "villainDefeated": return `The ${foe} is defeated. You win.`;
		case "allVillainsDefeated": return `Every ${foe} is defeated. You win.`;
		case "mainSchemeCompleted": return "The main scheme completed. You lose.";
		case "playerConceded": return "The game was conceded.";
		case "competitiveEnded": return "The competitive game is over.";
		case "teamConceded": return "A team conceded the competitive game.";
		case "cardAbility":
			if (!outcome.sourceInstanceId) return "A card's own text ended the game. You lose.";
			return outcome.causeInstanceId ? `${card(outcome.causeInstanceId)} left play. ${card(outcome.sourceInstanceId)} ended the game. You lose.` : `${card(outcome.sourceInstanceId)} ended the game. You lose.`;
		case "encounterDeckExhausted": return "The encounter deck and its discard pile are both empty. You lose.";
		default: return "Every hero is defeated. You lose.";
	}
};
/** "1 physical, 1 mental" for a resource pool (zero entries left out); empty for an empty pool. */
function poolWords(pool) {
	return [
		"physical",
		"mental",
		"energy",
		"wild"
	].filter((type) => pool[type] > 0).map((type) => `${pool[type]} ${type}`).join(", ");
}
export { textFingerprint as C, perPlayerCostOf as D, isPlayPlatform as E, localizedLabelOf as S, engineWorkerName as T, BalancedArtGate as _, logLine as a, cardTextReady as b, adjustTargetOf as c, idleTriggerNotes as d, printedAbilityLabel as f, unofferedReason as g, unavailableOptionReasons as h, keepsDealtBefore as i, manualAdjustModel as l, targetRefusalReason as m, beatTextWithStatus as n, plainLogLine as o, refusedAbilityLine as p, emptyLog as r, withSeedLine as s, appendEvents as t, cardName as u, balancedTextOf as v, currentPlayPlatform as w, localizedFaceOf as x, bringInCardText as y };
