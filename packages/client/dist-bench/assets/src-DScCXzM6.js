import { A as WAVE5_SCENARIOS, C as WAVE3_STARTER_DECKS, Cc as autoIncludedSetsOf, D as WAVE4_STARTER_DECKS, Dn as AOS_THUNDERBOLT_MINIONS, E as WAVE4_SCENARIOS, En as AOS_CAMPAIGN, F as WAVE6_STARTER_DECKS, G as WAVE9_ENCOUNTER_SETS, H as WAVE8_SCENARIOS, Hi as MUT_GEN_CAMPAIGN, Js as CORE_ENCOUNTER_SETS, K as WAVE9_SCENARIOS, Ks as CORE_STARTER_DECKS, L as WAVE7_ENCOUNTER_SETS, Lc as campaignId, N as WAVE6_ENCOUNTER_SETS, P as WAVE6_SCENARIOS, Pc as trait, R as WAVE7_SCENARIOS, Rc as cardId, S as WAVE3_SCENARIOS, Tc as setAsideModularSetCountFor, Tn as AOS_BOARD_MEMBER_LOG, Tt as FNE_CAMPAIGN, U as WAVE8_STARTER_DECKS, Uc as scenarioId, V as WAVE8_ENCOUNTER_SETS, Vc as encounterSetId, a as WAVE10_ENCOUNTER_SETS, d as WAVE11_STARTER_DECKS, ft as SHADOWLAND_CARDS, h as WAVE1_STARTER_DECKS, hc as EVIDENCE_KINDS, j as WAVE5_STARTER_DECKS, jo as TRORS_CAMPAIGN, n as DATA_ONLY_CARDS, o as WAVE10_SCENARIOS, ot as SHADOWLAND_CAMPAIGN, q as WAVE9_STARTER_DECKS, r as PLAYABLE_CARDS, s as WAVE10_STARTER_DECKS, u as WAVE11_SCENARIOS, ur as AOA_CAMPAIGN, v as WAVE2_SCENARIOS, y as WAVE2_STARTER_DECKS, yo as GMW_CAMPAIGN, z as WAVE7_STARTER_DECKS, zn as AOS_CARDS } from "./src-CjKF1qqL.js";
import { Ha as shuffle, Va as nextUint32, dc as difficultyEncounterSetIds, fc as difficultyOf, na as DEFAULT_CAMPAIGN_WINDOW, za as createRng } from "./setup-DwgtlrGq.js";
import { $ as trimStandardSetup, C as WAVE5_BUILTIN_PACKS, G as RONAN_BALANCED_RULES, I as WAVE3_ABILITIES, J as kreeRevealIsPrinted, K as expertGallerySetup, L as WAVE3_BUILTIN_PACKS, M as WAVE4_ABILITIES, N as WAVE4_BUILTIN_PACKS, P as wave4Scenario, Q as spacePiratesComposition, R as wave3Scenario, S as WAVE5_ABILITIES, U as MUSEUM_BALANCED_RULES, V as GMW_BALANCED_LOG_FIELDS, W as NEBULA_BALANCED_RULES, X as milanoModsAttach, Y as kreeSupremacyShuffleSetup, Z as milanoModsPick, a as PROFESSOR_X_CANNOT_ENTER_PLAY, b as wave6Scenario, ct as wave1Scenario, d as WAVE7_ABILITIES, f as WAVE7_BUILTIN_PACKS, i as MISSION_RULES, l as removeOverseersPrelate, n as MISSION, nt as WAVE2_BUILTIN_PACKS, o as allySearch, ot as WAVE1_ABILITIES, p as wave7Scenario, rt as wave2Scenario, s as missionSetup, st as WAVE1_BUILTIN_PACKS, tt as WAVE2_ABILITIES, u as theMission, v as WAVE6_ABILITIES, w as wave5Scenario, y as WAVE6_BUILTIN_PACKS } from "./campaign-BkCTHFs4.js";
import { a as WAVE10_ABILITIES, c as WAVE9_ABILITIES, d as evidenceSetupOf, f as WAVE8_ABILITIES, l as WAVE9_BUILTIN_PACKS, o as WAVE10_BUILTIN_PACKS, p as WAVE8_BUILTIN_PACKS, u as EVIDENCE_SETUPS } from "./deadly-contraptions-D6uU7icy.js";
import "./src-Bd5ah3Vu.js";
import { $o as ifThen, Au as campaignLogAtLeast, D as action, Da as chooseCards, Dp as scaled, E as validateDefinition, Eo as engage, Es as option, Ff as not$1, Fi as addAccelerationToken, Fo as forEachPlayer, Fu as campaignLogValue, Hd as exists, Hl as zone, Ia as chooseTarget, Ii as addCounters, Ja as dealEncounterCard, Jo as grantOwnedCards, Ka as dealAsEncounterCard, Ko as giveTough, Lc as revealCard, Lp as statOf, Ma as chooseOneBy, Mf as named, Mo as flipCard, Ms as placeThreat, Mu as campaignLogCardRecorded, Nu as campaignLogHas, Ol as takeDamage, Pa as choosePlayer, Pu as campaignLogIsSet, Qu as chosenPlayer, Ss as moveCardsInto, Ts as oneCopyOf, Uc as revealSetAside, Uo as giveBoostCard, Us as putIntoPlay, Wp as thatPlayer, Xc as seedHiddenPiles, Xu as chosen, Yo as heal, Yp as theVillain, Yu as choiceFoundNothing, Zc as selectCards, _ as modularPickProblem, _f as inMode, _o as encounterCards, _p as product, a as modularSetupCardIds, b as UNSCRIPTED_ENCOUNTER_SET_IDS, bd as eachPlayer, c as withModularSetContents, cl as shuffleEncounterDeck, d as checkModularPickCount, da as campaignLogCards, dm as valueAtLeast, ed as controllerOf, f as chooseModularSets, gm as varOf, h as modularPickCountProblem, hf as inEncounterSet, hl as sitOut, i as modularSetContents, ic as removeCountersFrom, id as damageOn, ju as campaignLogCardCounter, kc as resolveSetups, kf as max, ko as findCard, ks as placeDamage, l as PLAYABLE_ENCOUNTER_SETS, lf as identityOf, m as extraModularCardIds, mp as printedHpOf, na as atMost, nd as countOf$1, o as resolveModes, ou as allOf$1, p as chosenModularSetIds, pf as inCampaignLogField, qd as firstPlayer, qi as anyOfCards, qo as grantAdditionalMulligans, qp as theMainScheme, r as encounterCardsOf, ra as attachCard, rl as setRemainingHitPoints, rm as totalPrintedCost, s as setSeparateDecks, sd as deckCountOf, sl as shuffleDeck, so as discardEncounterUntil, t as checkScenarioSetupOptions, tp as perHero, u as PLAYABLE_SCENARIO_RECORDS, ua as buildScenarioDeck, uf as ifElse, va as cards, vo as encounterSetAside, vp as query, xs as moveCards, yd as each } from "./setup-B2CYFpGG.js";
import { r as CORE_BUILTIN_PACK } from "./core-z89V8WXK.js";
import { a as wave10ScenarioRecord, f as offersGenePoolThreat, i as wave10Scenario, l as wave9Scenario, m as wave8Scenario, r as wave10MainSchemeCard, s as mainSchemeStagesProblem, t as WAVE10_GAME_ENCOUNTER_SETS, v as infinitesGenePoolThreat } from "./setup-DBR9_Mxt.js";
import { a as creepingCorruptionOf, i as CORRUPTION, n as WAVE11_BUILTIN_PACKS, o as placeCorruption, t as WAVE11_ABILITIES } from "./wave11-DRQrzolw.js";
import { _ as wave11Scenario, d as playableScenarioOffer, f as scenarioGameSetIds, i as civilWarSidesOffer, p as skirmishOffer, t as checkPlayableDifficultySets } from "./scenario-options-ieT5nTSj.js";
// ../content/src/data/catalog.ts
/** Every printed card in the game: one per card, double-sided cards once, reprints not counted again. */
var CATALOG_CARD_COUNT = 3967;
/** A reprint's printed code → the original card it reprints. */
var CATALOG_REPRINTS = {
	"03012": "01066",
	"03016": "01071",
	"03018": "01072",
	"03020": "01083",
	"03021": "01088",
	"03022": "01089",
	"03023": "01090",
	"04018": "01070",
	"04019": "01072",
	"04021": "03024",
	"04023": "01088",
	"04024": "01089",
	"04025": "01090",
	"04041": "01057",
	"04042": "01056",
	"04046": "01065",
	"04048": "01063",
	"04050": "01088",
	"04051": "01089",
	"04052": "01090",
	"05013": "01078",
	"05016": "01079",
	"05019": "01088",
	"05020": "01089",
	"05021": "01090",
	"05022": "01091",
	"06013": "01052",
	"06016": "01055",
	"06022": "01088",
	"06023": "01089",
	"06024": "01090",
	"06025": "01091",
	"08014": "01062",
	"08015": "01063",
	"08016": "01064",
	"08019": "01084",
	"08020": "01088",
	"08021": "01089",
	"08022": "01090",
	"09017": "01079",
	"09018": "01080",
	"09022": "01088",
	"09023": "01089",
	"09024": "01090",
	"09025": "01091",
	"10017": "01055",
	"10020": "01088",
	"10021": "01089",
	"10022": "01090",
	"10023": "01091",
	"10024": "01092",
	"12019": "01086",
	"12021": "01088",
	"12022": "01089",
	"12023": "01090",
	"13015": "01055",
	"13020": "12020",
	"13021": "01088",
	"13022": "01089",
	"13023": "01090",
	"13025": "08023",
	"14016": "01081",
	"14019": "01088",
	"14020": "01089",
	"14021": "01090",
	"15016": "01062",
	"15017": "01065",
	"15018": "14018",
	"15020": "01088",
	"15021": "01089",
	"15022": "01090",
	"16013": "09015",
	"16015": "01079",
	"16018": "01082",
	"16021": "01088",
	"16022": "01089",
	"16023": "01090",
	"16041": "01052",
	"16042": "13013",
	"16044": "01053",
	"16048": "16020",
	"16049": "01088",
	"16050": "01089",
	"16051": "01090",
	"17016": "01069",
	"17018": "01072",
	"17031": "03034",
	"18014": "01054",
	"18017": "01057",
	"18021": "01088",
	"18022": "01089",
	"18023": "01090",
	"18032": "05024",
	"19014": "01077",
	"19019": "01082",
	"19021": "13034",
	"19022": "01088",
	"19023": "01089",
	"19024": "01090",
	"19033": "06034",
	"20014": "01062",
	"20017": "01088",
	"20018": "01089",
	"20019": "01090",
	"20020": "10032",
	"21017": "12016",
	"21020": "03024",
	"21021": "01091",
	"21023": "01088",
	"21024": "01089",
	"21025": "01090",
	"21044": "01054",
	"21045": "01057",
	"21049": "01060",
	"21051": "01065",
	"21056": "01071",
	"21057": "01074",
	"21062": "01077",
	"21063": "01081",
	"22016": "21052",
	"22017": "01062",
	"22019": "01065",
	"22020": "17020",
	"22021": "17022",
	"22023": "01086",
	"22024": "01088",
	"22025": "01089",
	"22026": "01090",
	"23014": "03011",
	"23015": "04013",
	"23020": "01071",
	"23021": "21058",
	"23022": "01083",
	"23023": "08023",
	"23025": "01088",
	"23026": "01089",
	"23027": "01090",
	"25015": "18011",
	"25016": "06017",
	"25017": "01057",
	"25021": "21046",
	"25022": "01055",
	"25025": "01088",
	"25026": "01089",
	"25027": "01090",
	"26017": "01082",
	"26019": "14015",
	"26020": "01078",
	"26021": "21064",
	"26023": "01091",
	"26025": "01088",
	"26026": "01089",
	"26027": "01090",
	"27013": "15030",
	"27020": "01088",
	"27021": "01089",
	"27022": "01090",
	"27045": "01064",
	"27050": "27019",
	"27051": "01088",
	"27052": "01089",
	"27053": "01090",
	"28011": "01052",
	"28015": "01055",
	"29019": "05032",
	"29021": "01072",
	"29022": "27046",
	"29026": "01092",
	"30015": "01061",
	"30016": "20013",
	"30017": "22015",
	"30018": "03032",
	"30022": "12024",
	"30023": "27023",
	"31018": "05017",
	"32015": "15030",
	"32016": "13033",
	"32022": "01088",
	"32023": "01089",
	"32024": "01090",
	"32046": "10015",
	"32050": "32021",
	"32051": "21022",
	"32052": "01088",
	"32053": "01089",
	"32054": "01090",
	"33017": "06032",
	"33024": "01088",
	"33025": "01089",
	"33026": "01090",
	"34019": "15014",
	"34023": "33023",
	"34024": "05033",
	"34025": "01088",
	"34026": "01089",
	"34027": "01090",
	"35015": "06018",
	"35019": "06015",
	"35020": "32047",
	"35021": "32048",
	"35024": "01088",
	"35025": "01089",
	"35026": "01090",
	"36021": "33018",
	"36023": "32020",
	"36024": "33020",
	"36025": "32049",
	"36026": "05023",
	"36027": "01088",
	"36028": "01089",
	"36029": "01090",
	"37014": "08013",
	"37016": "34020",
	"37017": "32019",
	"37018": "32049",
	"37020": "18020",
	"37022": "01088",
	"37023": "01089",
	"37024": "01090",
	"38013": "09020",
	"38015": "05014",
	"38017": "32018",
	"38020": "37019",
	"38021": "01088",
	"38022": "01089",
	"38023": "01090",
	"40030": "23035",
	"40052": "30014",
	"40055": "30019",
	"40061": "01088",
	"40062": "01089",
	"40063": "01090",
	"41014": "05031",
	"41021": "40028",
	"42015": "17030",
	"42021": "41020",
	"43017": "12030",
	"43022": "01088",
	"43023": "01089",
	"43024": "01090",
	"43025": "41022",
	"43026": "41023",
	"43027": "05023",
	"44031": "40026",
	"45013": "04016",
	"45018": "01070",
	"45019": "01072",
	"45022": "01088",
	"45023": "01089",
	"45024": "01090",
	"45046": "18012",
	"45047": "01055",
	"45052": "15019",
	"46017": "16043",
	"46021": "12024",
	"46022": "15031",
	"46023": "13024",
	"47017": "01062",
	"47020": "38019",
	"48017": "32014",
	"48019": "01079",
	"48022": "38018",
	"48023": "01088",
	"48024": "01089",
	"48025": "01090",
	"49023": "16024",
	"49024": "01088",
	"49025": "01089",
	"49026": "01090",
	"50016": "23016",
	"50021": "27047",
	"50025": "01088",
	"50026": "01089",
	"50027": "01090",
	"50047": "08011",
	"50048": "08012",
	"50049": "27043",
	"50053": "06031",
	"50057": "27055",
	"51020": "20015",
	"51026": "40027",
	"51027": "01088",
	"51028": "01089",
	"51029": "01090",
	"52015": "38016",
	"52022": "27049",
	"52023": "27018",
	"52025": "01088",
	"52026": "01089",
	"52027": "01090",
	"53014": "17011",
	"53016": "29014",
	"53022": "01073",
	"53025": "01088",
	"53026": "01089",
	"53027": "01090",
	"53028": "42022",
	"54015": "28014",
	"54021": "50054",
	"54024": "01088",
	"54025": "01089",
	"54026": "01090",
	"56011": "04040",
	"56014": "46014",
	"56015": "19030",
	"56018": "21046",
	"56020": "01088",
	"56021": "01089",
	"56022": "01090",
	"56042": "09012",
	"56044": "09019",
	"56048": "42016",
	"56049": "05015",
	"56051": "21064",
	"56053": "12033",
	"57036": "56125",
	"57037": "56126",
	"57038": "56127",
	"57039": "56128",
	"57078": "56203",
	"57079": "56204",
	"57080": "56205",
	"57081": "56206",
	"58017": "42029",
	"58023": "01088",
	"59021": "06032",
	"59022": "40018",
	"59027": "31023",
	"59029": "01088",
	"59030": "01089",
	"59031": "01090",
	"59032": "58034",
	"59033": "01092",
	"59034": "08023",
	"60025": "26034",
	"60051": "32014",
	"60056": "40059",
	"60057": "01088",
	"60058": "01089",
	"60059": "01090",
	"61018": "12031",
	"61021": "41016",
	"61022": "21052",
	"62016": "21058",
	"62017": "01072",
	"62024": "61027",
	"62025": "01088",
	"62026": "01089",
	"62027": "01090",
	"63024": "01088",
	"63025": "01089",
	"63026": "01090",
	"63027": "60031",
	"64015": "26018",
	"64017": "09019",
	"64024": "62023"
};
// ../content/src/import/types.ts
/** A hard ceiling on input size, checked before any parsing: real decklists are a few KB. */
var MAX_IMPORT_TEXT_LENGTH = 2e4;
/**
* The cap on a MarvelCDB API response. Larger than the pasted-text cap because the response carries the author's
* write-up (`description_md`, tens of thousands of characters on a popular deck), which the importer ignores.
*/
var MAX_MARVELCDB_RESPONSE_LENGTH = 5e5;
// ../content/src/import/pool-index.ts
function indexById(pool) {
	return new Map(pool.map((card) => [card.id, card]));
}
/**
* Cards grouped by their printed name, case- and whitespace-insensitive. A
* pasted decklist names cards by title, and more than one card code can share
* a title (Core's four "Wakanda Forever!" codes, RRG 1.8 "Copy" p. 13) — every
* lookup callers do against this index has to be ready for that, which is why
* this returns groups rather than a single card.
*/
function indexByName(pool) {
	const groups = /* @__PURE__ */ new Map();
	for (const card of pool) {
		const key = normalizeName(card.name);
		groups.set(key, [...groups.get(key) ?? [], card]);
	}
	return groups;
}
function normalizeName(name) {
	return name.trim().toLowerCase().replace(/\s+/g, " ");
}
/**
* Splits `total` copies of one title across the card codes that share it, the
* only way this can be done without guessing: every code's own
* `quantityInSet` (how many copies the identity set it belongs to actually
* prints of it) must sum to exactly `total`. That is data already on the
* cards, not an assumption — it is the specific, printed makeup of the set
* (Core's "Wakanda Forever!" is 1+1+1+2 across its four codes), so it is the
* only combination that could ever total that count for those exact records.
* Returns null when the codes don't add up, so the caller can refuse rather
* than guess a different split.
*/
function splitByQuantityInSet(cards, total) {
	const sum = cards.reduce((n, card) => n + (Number.isInteger(card.quantityInSet) ? card.quantityInSet : 0), 0);
	if (sum !== total || sum <= 0) return null;
	return new Map(cards.map((card) => [card.id, card.quantityInSet]));
}
/** `Title (code)` or `Title (Pack)`: a trailing parenthetical that picks one of several same-titled cards. */
var TITLE_SUFFIX = /^(.*?)\s*\(([^()]+)\)\s*$/;
function splitTitleSuffix(name) {
	const match = TITLE_SUFFIX.exec(name.trim());
	if (!match || match[1].length === 0) return null;
	return {
		title: match[1],
		token: match[2].trim()
	};
}
/** Whether a suffix token (`44002`, `Deadpool`, `Core Set`) names this card: by code, or by its pack's set code. */
function cardMatchesToken(card, token) {
	const t = token.trim().toLowerCase();
	if (card.id.toLowerCase() === t) return true;
	const set = card.setCode.toLowerCase();
	return set === t || set === t.replace(/[\s-]+/g, "_");
}
/** How a bare title might still be written to name one card exactly, for messages. */
function describeCandidates(cards) {
	return cards.map((c) => `"${c.name} (${c.id})" (${c.type.replace(/_/g, " ")}, ${c.setCode})`).join(", ");
}
var aspectOf = (card) => "aspect" in card ? card.aspect : void 0;
/**
* Resolves `quantity` copies of one title to card codes, or null when it cannot be done without guessing. In order:
* a hero identity or encounter card sharing the title is not a deck card (when a player card shares it too); reprints count as their
* original; of what is left, the cards legal for this deck's hero and chosen aspects (basic, a chosen aspect, the
* identity's own set) win when that leaves exactly one printed card; otherwise the title must split exactly the way
* the set prints it (`splitByQuantityInSet`: Core's four "Wakanda Forever!" codes).
*/
function resolveTitleCopies(matches, quantity, context, reprints) {
	let candidates = matches;
	const playerCards = candidates.filter((card) => card.type !== "hero_identity" && aspectOf(card) !== void 0);
	if (playerCards.length > 0) candidates = playerCards;
	const distinct = (cards) => new Set(cards.map((card) => reprints[card.id] ?? card.id));
	const only = (cards) => {
		const originals = distinct(cards);
		if (originals.size !== 1) return null;
		return /* @__PURE__ */ new Map([[cards.find((card) => originals.has(card.id)).id, quantity]]);
	};
	const single = only(candidates);
	if (single) return single;
	const legal = candidates.filter((card) => {
		const aspect = aspectOf(card);
		if (aspect === void 0) return false;
		return aspect === "basic" || context.aspects.includes(aspect) || context.identity !== null && aspect === `hero:${context.identity.id}`;
	});
	if (legal.length > 0 && legal.length < candidates.length) {
		const narrowed = only(legal);
		if (narrowed) return narrowed;
		candidates = legal;
	}
	return splitByQuantityInSet(candidates, quantity);
}
// ../content/src/import/aspect-cards.ts
/** The aspects a deck can choose (RRG 1.8 "Aspect Card", plus 'Pool); a card's `aspect` naming one is an aspect card. */
var CORE_ASPECT_NAMES = [
	"aggression",
	"justice",
	"leadership",
	"protection",
	"pool"
];
/**
* Whether any card in `cards` belongs to an aspect. A deck of only its identity set and basic cards ("Back to the
* Basics", MarvelCDB decklist 68313) records no aspect on MarvelCDB, and has none to record: it imports with none
* chosen, which `validateDeck` accepts for exactly such a deck (issue #639).
*/
function holdsAspectCard(cards, pool) {
	const ids = new Set(cards.map((entry) => entry.cardId));
	return pool.some((card) => ids.has(card.id) && "aspect" in card && CORE_ASPECT_NAMES.includes(card.aspect));
}
// ../content/src/import/from-marvelcdb-json.ts
var isLinked = (card) => (card.keywords ?? []).some((keyword) => keyword.name === "linked");
var problem = (code, message, cardIds) => ({
	code,
	message,
	...cardIds ? { cardIds } : {}
});
/**
* Every `meta`-string key that names a chosen aspect, in ascending key order.
* MarvelCDB records a single-aspect deck's choice as `{"aspect":"protection"}`;
* a second aspect (Spider-Woman) as `"aspect2"` alongside it. This also accepts
* `aspect_1`, `aspect_2`, … (the ThronesDB-family numbering), for a deck built
* with more than one (RRG 1.8 identities with `IdentityDeckbuilding.aspectCount > 1`). Unrecognized string values are passed
* through as-is (as `CoreAspect` is a branded string) rather than filtered —
* whether a value is a *legal* aspect is `validateDeck`'s question, not this
* parser's; a nonsense aspect string still deserves a specific, traceable
* "not a real aspect" message from the engine rather than silently vanishing
* here.
*/
function aspectsFromMeta(meta) {
	if (!meta) return [];
	let parsed;
	try {
		parsed = JSON.parse(meta);
	} catch {
		return [];
	}
	if (!parsed || typeof parsed !== "object") return [];
	return Object.entries(parsed).filter(([key, value]) => /^aspect(_?\d+)?$/i.test(key) && typeof value === "string" && value.length > 0).sort(([a], [b]) => a.localeCompare(b, void 0, { numeric: true })).map(([, value]) => value.toLowerCase());
}
var PLAYER_DECK_TYPES = /* @__PURE__ */ new Set([
	"ally",
	"event",
	"support",
	"upgrade",
	"resource",
	"player_side_scheme"
]);
/** An identity-set card that goes into the player deck at `quantityInSet` copies (mirrors the engine's `requiredIdentitySet`). */
var isIdentitySetDeckCard = (card, setAspect) => {
	if (!PLAYER_DECK_TYPES.has(card.type) || !("aspect" in card) || card.aspect !== setAspect) return false;
	const c = card;
	return c.separateDeck === void 0 && !(c.keywords ?? []).some((k) => k.name === "linked") && Number.isInteger(c.quantityInSet) && c.quantityInSet >= 1;
};
/**
* Parses an already-`JSON.parse`d MarvelCDB deck/decklist response (or a
* plain object built by a test) into `DeckContents`. Every problem is
* collected before returning — malformed input never yields a half-built
* deck.
*/
function parseMarvelCdbDeckJson(raw, pool) {
	const problems = [];
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {
		ok: false,
		problems: [problem("invalid_input", "This does not look like a MarvelCDB deck: expected a JSON object.")]
	};
	const data = raw;
	if (typeof data.problem === "string" && data.problem.length > 0) return {
		ok: false,
		problems: [problem("invalid_input", `MarvelCDB reports a problem with this deck: ${data.problem}`)]
	};
	if (typeof data.hero_code !== "string" || data.hero_code.length === 0) problems.push(problem("missing_identity", "This deck has no hero_code, so no identity can be determined."));
	if (!data.slots || typeof data.slots !== "object" || Array.isArray(data.slots)) return {
		ok: false,
		problems: [...problems, problem("invalid_input", "This deck has no card list (`slots`).")]
	};
	const slotEntries = Object.entries(data.slots);
	if (slotEntries.length > 300) return {
		ok: false,
		problems: [problem("oversized_input", `This deck lists ${slotEntries.length} different cards, more than the 300 this importer accepts.`)]
	};
	const cardsById = indexById(pool);
	const heroName = typeof data.hero_name === "string" ? data.hero_name : null;
	let identityCardId = null;
	if (typeof data.hero_code === "string" && data.hero_code.length > 0) {
		const identityCard = cardsById.get(data.hero_code);
		if (!identityCard) problems.push(problem("unknown_identity", `The identity card code "${data.hero_code}" is not in the card pool.`, [data.hero_code]));
		else if (identityCard.type !== "hero_identity") problems.push(problem("not_an_identity", `"${data.hero_code}" (${identityCard.name}) is a ${identityCard.type.replace(/_/g, " ")} card, not a hero identity.`, [identityCard.id]));
		else identityCardId = identityCard.id;
	}
	const quantitiesById = /* @__PURE__ */ new Map();
	const notes = [];
	const seen = /* @__PURE__ */ new Set();
	for (const [code, rawQuantity] of slotEntries) {
		if (seen.has(code)) {
			problems.push(problem("duplicate_line", `Card code "${code}" is listed more than once.`, [code]));
			continue;
		}
		seen.add(code);
		if (!Number.isInteger(rawQuantity) || rawQuantity < 1 || rawQuantity > 50) {
			problems.push(problem("invalid_quantity", `Card code "${code}" is listed with quantity ${JSON.stringify(rawQuantity)}, which is not a whole number between 1 and 50.`, [code]));
			continue;
		}
		let card = cardsById.get(code);
		if (!card) {
			const originalCode = CATALOG_REPRINTS[code];
			const original = originalCode ? cardsById.get(originalCode) : void 0;
			if (original) {
				card = original;
				notes.push({
					code: "reprint_resolved",
					message: `Card code "${code}" is a MarvelCDB reprint of "${original.name}" (${original.id}); counted as that card.`,
					cardIds: [code, original.id]
				});
			}
		}
		if (!card) {
			problems.push(problem("unknown_card", `Card code "${code}" is not in the card pool.`, [code]));
			continue;
		}
		if (isLinked(card)) {
			notes.push({
				code: "linked_card_dropped",
				message: `${card.name} has the Linked keyword, so it is not part of a deck: it was left out. The card that names it brings it into the game.`,
				cardIds: [card.id]
			});
			continue;
		}
		quantitiesById.set(card.id, (quantitiesById.get(card.id) ?? 0) + rawQuantity);
	}
	const filled = [];
	if (identityCardId) {
		const setAspect = `hero:${identityCardId}`;
		const listsSetCard = pool.some((card) => "aspect" in card && card.aspect === setAspect && quantitiesById.has(card.id));
		for (const card of listsSetCard ? pool : []) {
			if (!isIdentitySetDeckCard(card, setAspect) || quantitiesById.has(card.id)) continue;
			quantitiesById.set(card.id, card.quantityInSet);
			filled.push({
				code: "identity_set_filled",
				message: `${card.name} is part of ${heroName ?? "this hero"}'s identity set but MarvelCDB decklists do not list it; added ${card.quantityInSet} ${card.quantityInSet === 1 ? "copy" : "copies"}.`,
				cardIds: [card.id]
			});
		}
		filled.sort((a, b) => (a.cardIds?.[0] ?? "").localeCompare(b.cardIds?.[0] ?? ""));
		notes.push(...filled);
	}
	const cards = [...quantitiesById].map(([cardId, quantity]) => ({
		cardId,
		quantity
	}));
	let aspects = aspectsFromMeta(data.meta);
	const identityCard = identityCardId ? cardsById.get(identityCardId) : void 0;
	const needed = identityCard?.type === "hero_identity" ? identityCard.deckbuilding?.aspectCount ?? 1 : 1;
	if ((aspects.length > 0 || needed > 1) && aspects.length < needed) {
		const filled = [...aspects];
		for (const { cardId } of cards) {
			const card = cardsById.get(cardId);
			const aspect = card && "aspect" in card ? card.aspect : void 0;
			if (typeof aspect === "string" && CORE_ASPECT_NAMES.includes(aspect) && !filled.includes(aspect)) filled.push(aspect);
		}
		if (filled.length === needed) aspects = filled;
	}
	if (aspects.length === 0 && holdsAspectCard(cards, pool)) problems.push(problem("missing_aspect", "This decklist records no chosen aspect."));
	if (problems.length > 0 || !identityCardId) return {
		ok: false,
		problems
	};
	return {
		ok: true,
		heroName,
		deckName: typeof data.name === "string" && data.name.trim().length > 0 ? data.name.trim() : null,
		contents: {
			identityCardId,
			aspects,
			cards
		},
		...notes.length > 0 ? { notes } : {}
	};
}
/**
* Parses raw response text (what a fetch actually returns) rather than an
* already-parsed object: guards input size and JSON well-formedness before
* `parseMarvelCdbDeckJson` ever sees it, which is also where the "empty body"
* / "redirected to an HTML login page" upstream quirks noted above resolve to
* one clear `invalid_input` message instead of a JSON.parse crash.
*/
function parseMarvelCdbDeckJsonText(text, pool) {
	if (text.length === 0) return {
		ok: false,
		problems: [{
			code: "invalid_input",
			message: "MarvelCDB has no deck at that URL or id."
		}]
	};
	if (text.length > 5e5) return {
		ok: false,
		problems: [{
			code: "oversized_input",
			message: `This response is ${text.length} characters, more than the ${MAX_MARVELCDB_RESPONSE_LENGTH} this importer accepts.`
		}]
	};
	let parsed;
	try {
		parsed = JSON.parse(text);
	} catch {
		return {
			ok: false,
			problems: [{
				code: "invalid_input",
				message: "MarvelCDB did not return a deck (the response was not JSON — the id may be wrong, or the deck may be private)."
			}]
		};
	}
	return parseMarvelCdbDeckJson(parsed, pool);
}
// ../cards/src/builtin-packs/index.ts
/**
* Every product of the base game as a built-in pack (docs/builtin-content-packs.md): the Core Set, then waves 1 to
* 11, each wave's packs in the order their scripts merge.
*/
var BUILTIN_PACKS = [
	CORE_BUILTIN_PACK,
	...WAVE1_BUILTIN_PACKS,
	...WAVE2_BUILTIN_PACKS,
	...WAVE3_BUILTIN_PACKS,
	...WAVE4_BUILTIN_PACKS,
	...WAVE5_BUILTIN_PACKS,
	...WAVE6_BUILTIN_PACKS,
	...WAVE7_BUILTIN_PACKS,
	...WAVE8_BUILTIN_PACKS,
	...WAVE9_BUILTIN_PACKS,
	...WAVE10_BUILTIN_PACKS,
	...WAVE11_BUILTIN_PACKS
];
/**
* The set codes of the products the game doesn't offer yet (`BuiltinPackManifest.status`, `"not-ready"`). Their cards
* are in the pool, but their heroes stay out of hero select, the deck builder's identity list and the precons, and a
* deck led by one of them can't be seated. A pack leaves this set when its `status` is deleted.
* Matching a card's `setCode` against a manifest id is safe: `defineBuiltinPack` refuses a pack holding a card of
* another set code.
*/
var NOT_READY_PACK_CODES = new Set(BUILTIN_PACKS.filter((pack) => pack.manifest.status === "not-ready").map((pack) => pack.manifest.id));
/** Whether a card (a hero identity, say) belongs to a product the game doesn't offer yet. */
var isNotReadyCard = (card) => NOT_READY_PACK_CODES.has(card.setCode);
// ../cards/src/playable/index.ts
/**
* The playable pool: every scripted wave at once (Core through cycle 10's Civil War box, minus the sets in `./unscripted.ts`). `WAVE1_*` and `WAVE2_*` are sibling
* pools that each start from Core and know nothing of each other, which is right for a pack's own tests and wrong
* for an app where a cycle 1 hero sits down against a wave 1 villain. This module is that union, built from the
* waves' own exports so a pack is still added in exactly one place (its wave's `index.ts`).
*
* **Adding a wave is one registry list and one scenario lookup here.**
*/
/**
* Every scripted ability. Both waves' registries carry Core's own scripts, as the same objects under the same ids,
* so this is a plain union rather than `mergeRegistries` (whose "defined twice" guard would trip on exactly that
* overlap). An id two waves define *differently* is still an error.
*/
function unionRegistries(...registries) {
	const union = {};
	for (const registry of registries) for (const [id, ability] of Object.entries(registry)) {
		if (id in union && union[id] !== ability) throw new Error(`ability ${id} is defined differently by two waves`);
		union[id] = ability;
	}
	return union;
}
/** Engine dependencies for a game on the playable pool. */
var PLAYABLE_DEPS = { abilities: unionRegistries(WAVE1_ABILITIES, WAVE2_ABILITIES, WAVE3_ABILITIES, WAVE4_ABILITIES, WAVE5_ABILITIES, WAVE6_ABILITIES, WAVE7_ABILITIES, WAVE8_ABILITIES, WAVE9_ABILITIES, WAVE10_ABILITIES, WAVE11_ABILITIES) };
var STARTER_DECKS = [
	...CORE_STARTER_DECKS,
	...WAVE1_STARTER_DECKS,
	...WAVE2_STARTER_DECKS,
	...WAVE3_STARTER_DECKS,
	...WAVE4_STARTER_DECKS,
	...WAVE5_STARTER_DECKS,
	...WAVE6_STARTER_DECKS,
	...WAVE7_STARTER_DECKS,
	...WAVE8_STARTER_DECKS,
	...WAVE9_STARTER_DECKS,
	...WAVE10_STARTER_DECKS,
	...WAVE11_STARTER_DECKS
];
/** Any starter deck in the playable pool as a player seat (quantities expanded; the identity isn't part of the deck). */
function playableStarterDeckSetup(starterDeckId) {
	const starter = STARTER_DECKS.find((deck) => deck.id === starterDeckId);
	if (!starter) throw new Error(`no playable starter deck ${starterDeckId}`);
	return {
		identityCardId: starter.identityCardId,
		aspects: starter.aspects,
		deck: starter.cards.flatMap(({ cardId, quantity }) => Array.from({ length: quantity }, () => cardId))
	};
}
/**
* Any playable scenario, seated with any playable deck. The scenario's own wave builds it (each knows its own
* setup quirks: Breakout's four villains, Kang's separate game areas, Red Skull's side-scheme deck), then the
* game's card pool is widened to `PLAYABLE_CARDS` so a seat from another wave is a known card. Starter-deck seats
* are resolved here first, because a wave's own builder only knows its own starter decks.
*/
function playableScenario(scenarioId, allOptions, customModularPicks = 0) {
	const { houseModularSetIds: house = [], ...unhoused } = allOptions;
	const scenario = PLAYABLE_SCENARIO_RECORDS.find((candidate) => candidate.id === scenarioId) ?? WAVE11_SCENARIOS.find((candidate) => candidate.id === scenarioId);
	const options = house.length > 0 && unhoused.genePoolThreatPerPlayer !== void 0 && scenario !== void 0 && WAVE8_SCENARIOS.some((candidate) => candidate.id === scenarioId) && !offersGenePoolThreat(scenarioGameSetIds(scenario, unhoused.modularSetIds)) ? (({ genePoolThreatPerPlayer: _threat, ...rest }) => rest)(unhoused) : unhoused;
	if (options.mainSchemeStageIds !== void 0 && !isWave10Scenario(scenarioId)) throw new Error(`${scenarioId}: the main scheme's stages are not a setup choice at this scenario`);
	if (scenario) {
		checkModularPickCount(scenario, options.modularSetIds, customModularPicks);
		checkPlayableDifficultySets(scenario, options.difficultySets);
	}
	const built = withPlayModes(scenario ?? WAVE10_SCENARIOS.find((candidate) => candidate.id === scenarioId), options, withAutoIncludedSets(withGenePoolThreat(scenarioId, unhoused.genePoolThreatPerPlayer, options.genePoolThreatPerPlayer === void 0 && unhoused.genePoolThreatPerPlayer !== void 0, withHouseModularSets(scenarioId, house, scenario, unhoused, withExtraModularSets(scenarioId, options, playableScenarioUnstacked(scenarioId, options))))));
	return options.stack ? {
		...built,
		stack: options.stack
	} : built;
}
/**
* The heroic and skirmish halves of the modes, the same for every wave's builder (RRG 1.8 "Modes of Play", p. 29; both
* can be combined with expert mode, with each other and with campaign mode). Skirmish narrows the villain deck to the
* chosen version, which is then the final stage. The scenario builders read neither, except for their printed per-mode
* tables (`victoryConditionModeOf`, Tower Defense, Gene Pool).
*/
function withPlayModes(scenario, options, built) {
	const modes = resolveModes(options.difficulty, options.modes);
	const heroic = modes.heroic ?? 0;
	if (!Number.isInteger(heroic) || heroic < 0) throw new Error(`heroic level ${heroic} is not a whole number`);
	const leveled = heroic > 0 ? {
		...built,
		heroicLevel: heroic
	} : built;
	if (!modes.skirmish) return leveled;
	const offer = skirmishOffer(scenario, modes, options.villainSetId);
	if (!offer) throw new Error(`${scenario?.name ?? "this scenario"} has no skirmish mode`);
	if (offer.printed) return leveled;
	const version = modes.skirmish.villainVersion;
	if (version === void 0 || !offer.versions.includes(version)) throw new Error(`${scenario?.name}: villain version ${version} is not one of ${offer.versions.join(", ")}`);
	const villain = PLAYABLE_CARDS.find((card) => card.id === built.villainCardId);
	const index = (villain?.type === "villain" ? villain.sides.find((candidate) => candidate.side === built.villainSide) ?? villain.sides[0] : void 0)?.stages.findIndex((stage) => String(stage.stageNumber) === version) ?? -1;
	if (index < 0) throw new Error(`${scenario?.name}: the villain has no stage ${version}`);
	return {
		...leveled,
		villainStartStageIndex: index,
		villainLastStageIndex: index
	};
}
/**
* The sets a setup condition includes (Dreadpool, when a seat declared the 'Pool aspect; docs/phase7-wave7.md §3.74),
* handed to the engine for every scenario of every wave: a Deadpool or 'Pool deck at an older scenario gets the set
* too. Only the engine decides inclusion; a builder that already passed the list (`wave7Scenario`) is left alone.
*/
function withAutoIncludedSets(built) {
	if (built.autoIncludedSets !== void 0) return built;
	const autoIncludedSets = autoIncludedSetsOf(PLAYABLE_ENCOUNTER_SETS, PLAYABLE_CARDS);
	return autoIncludedSets.length > 0 ? {
		...built,
		autoIncludedSets
	} : built;
}
var EXTRA_MODULAR_SET_IDS = new Set([
	...CORE_ENCOUNTER_SETS,
	...WAVE6_ENCOUNTER_SETS,
	...WAVE7_ENCOUNTER_SETS,
	...WAVE8_ENCOUNTER_SETS,
	...WAVE9_ENCOUNTER_SETS,
	...WAVE10_ENCOUNTER_SETS
].filter((set) => set.extraModular && !UNSCRIPTED_ENCOUNTER_SET_IDS.has(set.id)).map((set) => set.id));
/**
* An extra modular set (Longshot, MojoMania insert p. 2: "can be included in any scenario") shuffled in on top of any
* scenario's own encounter deck. A cycle 6, 7, 8 or 9 scenario's own builder already adds it (`wave6Scenario` to `wave9Scenario`); every earlier
* wave's builder knows nothing of it, so it is added here. Never counted as one of the scenario's modular sets.
*/
function withExtraModularSets(scenarioId, options, built) {
	const extra = options.extraModularSetIds ?? [];
	if (extra.length === 0 || WAVE6_SCENARIOS.some((scenario) => scenario.id === scenarioId) || WAVE7_SCENARIOS.some((scenario) => scenario.id === scenarioId) || WAVE8_SCENARIOS.some((scenario) => scenario.id === scenarioId) || WAVE9_SCENARIOS.some((scenario) => scenario.id === scenarioId) || isWave10Scenario(scenarioId) || isWave11Scenario(scenarioId)) return built;
	if (new Set(extra).size !== extra.length) throw new Error(`${scenarioId}: an extra modular set is added twice`);
	for (const id of extra) if (!EXTRA_MODULAR_SET_IDS.has(id)) throw new Error(`${scenarioId}: ${id} is not an extra modular set`);
	return {
		...built,
		encounterDeck: [...built.encounterDeck ?? [], ...extraModularCardIds(extra, PLAYABLE_CARDS)]
	};
}
/**
* The house rule's sets (#761), built as a counted modular set is (`modularSetContents`): encounter cards with a
* double-sided card dealt once, Setup-keyword and encounter-back cards, and the separate decks (the Infinity Stones).
* Added before `withGenePoolThreat`, which reads the dealt deck for the Infinites set. A set the scenario already
* deals, or that is not playable yet, is refused rather than shuffled in twice.
*/
function withHouseModularSets(scenarioId, house, scenario, options, built) {
	if (house.length === 0) return built;
	if (new Set(house).size !== house.length) throw new Error(`${scenarioId}: a house modular set is added twice`);
	const dealt = new Set(scenario ? [
		...scenarioGameSetIds(scenario, options.modularSetIds),
		...options.extraModularSetIds ?? [],
		...options.setAsideModularSetIds ?? []
	] : []);
	for (const id of house) {
		if (UNSCRIPTED_ENCOUNTER_SET_IDS.has(id)) throw new Error(`${scenarioId}: ${id} is not playable yet`);
		if (dealt.has(id)) throw new Error(`${scenarioId}: ${id} is already in the game`);
		const problem = scenario ? modularPickProblem(scenario, id, PLAYABLE_ENCOUNTER_SETS) : null;
		if (problem) throw new Error(`${scenarioId}: ${problem}`);
	}
	return withModularSetContents(built, modularSetContents(house, PLAYABLE_CARDS));
}
/** The Infinites set's cards, by id: a game whose encounter deck holds one uses the set. */
var INFINITES_CARD_IDS = new Set(PLAYABLE_CARDS.filter((card) => "encounterSetIds" in card && card.encounterSetIds.includes("infinites")).map((card) => card.id));
/**
* The Infinites set's "Modular Difficulty" (MC45 p. 8; docs/phase7-wave8.md section 4.1 Q1 = A) at a scenario of an
* earlier wave that took Infinites as a modular pick: the option belongs to the set, not to a scenario, and those
* builders know nothing of it, so the threat on Gene Pool is added here. A wave 8 scenario's own builder already did it
* (`wave8Scenario`). A game without the set refuses the option; 0 is off.
*/
function withGenePoolThreat(scenarioId, perPlayer, builderSkipped, built) {
	if (perPlayer === void 0) return built;
	if (!builderSkipped && WAVE8_SCENARIOS.some((scenario) => scenario.id === scenarioId)) return built;
	if (![...built.encounterDeck ?? [], ...(built.villains ?? []).flatMap((v) => v.encounterDeck ?? [])].some((id) => INFINITES_CARD_IDS.has(id))) throw new Error(`${scenarioId}: genePoolThreatPerPlayer belongs to a game that uses the Infinites set`);
	if (perPlayer === 0) return built;
	return {
		...built,
		setupOptions: [...built.setupOptions ?? [], infinitesGenePoolThreat(perPlayer)]
	};
}
var isWave10Scenario = (scenarioId) => WAVE10_SCENARIOS.some((scenario) => scenario.id === scenarioId);
var isWave11Scenario = (scenarioId) => WAVE11_SCENARIOS.some((scenario) => scenario.id === scenarioId);
/**
* A wave 11 scenario (Fear No Evil, docs/phase7-wave11-scenarios.md §S3.3): `wave11Scenario` builds it from the main
* scheme's record and checks the villain (`villainSetId`, one of `Scenario.villainOptions`), the modular sets and
* the per-player main schemes itself. Like a Civil War leader before its wave was joined, a record is answered here
* before `PLAYABLE_SCENARIO_RECORDS` lists it, so no table setup offers one until then.
*/
function wave11Playable(scenarioId, options, players) {
	if (options.horsemanSides) throw new Error(`${scenarioId}: horsemanSides belongs to the Four Horsemen scenario`);
	if (options.easierStart) throw new Error(`${scenarioId}: easierStart belongs to the Apocalypse scenario`);
	if (options.setAsideModularSetIds) throw new Error(`${scenarioId}: a Fear No Evil scenario sets no modular sets aside`);
	if (options.difficulty === "extreme") throw new Error(`${scenarioId} is a cycle 11 scenario; "extreme" is Breakout's own multi-villain challenge`);
	const { horsemanSides: _horsemanSides, easierStart: _easierStart, genePoolThreatPerPlayer: _genePoolThreatPerPlayer, villainVersions: _villainVersions, setAsideModularSetIds: _setAsideModularSetIds, difficulty, ...rest } = options;
	return {
		...wave11Scenario(scenarioId, {
			...rest,
			players,
			...difficulty ? { difficulty } : {}
		}),
		cards: PLAYABLE_CARDS
	};
}
/**
* A Civil War scenario (docs/phase7-wave10.md §3.1): `wave10Scenario` builds it from the leader's record and the
* players' choices, and checks every one of them itself (the count of modular sets, their side, the stage pair).
*
* The wave is joined to the playable pool: its scenarios are in `PLAYABLE_SCENARIO_RECORDS`, its sets in
* `PLAYABLE_ENCOUNTER_SETS` (the hero packs' own sets stay gated, `./unscripted.ts`), its starter decks in
* `playableStarterDeckSetup` and its scripts in `PLAYABLE_ABILITIES`, so a game built here runs on `PLAYABLE_DEPS`.
*/
function wave10Playable(scenarioId, options, players) {
	if (options.horsemanSides) throw new Error(`${scenarioId}: horsemanSides belongs to the Four Horsemen scenario`);
	if (options.easierStart) throw new Error(`${scenarioId}: easierStart belongs to the Apocalypse scenario`);
	if (options.setAsideModularSetIds) throw new Error(`${scenarioId}: a Civil War scenario sets no modular sets aside (MC56 p. 4)`);
	if (options.difficulty === "extreme") throw new Error(`${scenarioId} is a cycle 10 scenario; "extreme" is Breakout's own multi-villain challenge`);
	const { horsemanSides: _horsemanSides, easierStart: _easierStart, genePoolThreatPerPlayer: _genePoolThreatPerPlayer, villainVersions: _villainVersions, setAsideModularSetIds: _setAsideModularSetIds, difficulty, ...rest } = options;
	return wave10Scenario(scenarioId, {
		...rest,
		players,
		...difficulty ? { difficulty } : {}
	});
}
function playableScenarioUnstacked(scenarioId, options) {
	checkScenarioSetupOptions(scenarioId, options.setupOptions);
	const players = options.players.map((seat) => {
		if (!("starterDeckId" in seat)) return seat;
		const setup = playableStarterDeckSetup(seat.starterDeckId);
		return {
			identityCardId: setup.identityCardId,
			deck: setup.deck,
			...setup.aspects ? { aspects: setup.aspects } : {}
		};
	});
	if (isWave11Scenario(scenarioId)) return wave11Playable(scenarioId, options, players);
	if (options.villainSetId !== void 0 || options.villainCardId !== void 0) throw new Error(`${scenarioId}: the villain is not a setup choice here`);
	if (options.mainSchemePicks !== void 0) throw new Error(`${scenarioId}: there is one main scheme, not one per player`);
	if (isWave10Scenario(scenarioId)) return wave10Playable(scenarioId, options, players);
	if (WAVE9_SCENARIOS.some((scenario) => scenario.id === scenarioId)) return wave9Playable(scenarioId, options, players);
	if (WAVE8_SCENARIOS.some((scenario) => scenario.id === scenarioId)) {
		const seated = {
			...options,
			players
		};
		if (seated.difficulty === "extreme") throw new Error(`${scenarioId} is a cycle 8 scenario; "extreme" is Breakout's own multi-villain challenge`);
		const { villainVersions: _villainVersions, difficulty, ...rest } = seated;
		return {
			...wave8Scenario(scenarioId, {
				...rest,
				...difficulty ? { difficulty } : {}
			}),
			cards: PLAYABLE_CARDS
		};
	}
	if (options.horsemanSides) throw new Error(`${scenarioId}: horsemanSides belongs to the Four Horsemen scenario`);
	if (options.easierStart) throw new Error(`${scenarioId}: easierStart belongs to the Apocalypse scenario`);
	const { horsemanSides: _horsemanSides, easierStart: _easierStart, genePoolThreatPerPlayer: _genePoolThreatPerPlayer, ...earlier } = options;
	const seated = {
		...earlier,
		players
	};
	if (WAVE7_SCENARIOS.some((scenario) => scenario.id === scenarioId)) {
		if (seated.difficulty === "extreme") throw new Error(`${scenarioId} is a cycle 7 scenario; "extreme" is Breakout's own multi-villain challenge`);
		const { villainVersions: _villainVersions, difficulty, ...rest } = seated;
		return {
			...wave7Scenario(scenarioId, {
				...rest,
				...difficulty ? { difficulty } : {}
			}),
			cards: PLAYABLE_CARDS
		};
	}
	if (WAVE6_SCENARIOS.some((scenario) => scenario.id === scenarioId)) {
		if (seated.difficulty === "extreme") throw new Error(`${scenarioId} is a cycle 6 scenario; "extreme" is Breakout's own multi-villain challenge`);
		const { villainVersions: _villainVersions, difficulty, ...rest } = seated;
		return {
			...wave6Scenario(scenarioId, {
				...rest,
				...difficulty ? { difficulty } : {}
			}),
			cards: PLAYABLE_CARDS
		};
	}
	if (WAVE5_SCENARIOS.some((scenario) => scenario.id === scenarioId)) {
		if (seated.difficulty === "extreme") throw new Error(`${scenarioId} is a cycle 4 scenario; "extreme" is Breakout's own multi-villain challenge`);
		const { villainVersions: _villainVersions, setAsideModularSetIds: _setAsideModularSetIds, difficulty, ...rest } = seated;
		return {
			...wave5Scenario(scenarioId, {
				...rest,
				...difficulty ? { difficulty } : {}
			}),
			cards: PLAYABLE_CARDS
		};
	}
	if (WAVE4_SCENARIOS.some((scenario) => scenario.id === scenarioId)) {
		if (seated.difficulty === "extreme") throw new Error(`${scenarioId} is a cycle 3 scenario; "extreme" is Breakout's own multi-villain challenge`);
		const { villainVersions: _villainVersions, difficulty, ...rest } = seated;
		return {
			...wave4Scenario(scenarioId, {
				...rest,
				...difficulty ? { difficulty } : {}
			}),
			cards: PLAYABLE_CARDS
		};
	}
	if (WAVE3_SCENARIOS.some((scenario) => scenario.id === scenarioId)) {
		if (seated.difficulty === "extreme") throw new Error(`${scenarioId} is a cycle 2 scenario; "extreme" is Breakout's own multi-villain challenge`);
		const { villainVersions: _villainVersions, difficulty, ...rest } = seated;
		return {
			...wave3Scenario(scenarioId, {
				...rest,
				...difficulty ? { difficulty } : {}
			}),
			cards: PLAYABLE_CARDS
		};
	}
	if (WAVE2_SCENARIOS.some((scenario) => scenario.id === scenarioId)) {
		if (seated.difficulty === "extreme") throw new Error(`${scenarioId} is a cycle 1 scenario; "extreme" is Breakout's own multi-villain challenge`);
		const { villainVersions: _villainVersions, difficulty, ...rest } = seated;
		return {
			...wave2Scenario(scenarioId, {
				...rest,
				...difficulty ? { difficulty } : {}
			}),
			cards: PLAYABLE_CARDS
		};
	}
	return {
		...wave1Scenario(scenarioId, seated),
		cards: PLAYABLE_CARDS
	};
}
/**
* A wave 9 scenario. Nothing in `./unscripted.ts` is offered or accepted: a gated modular, set-aside or extra pick is
* refused, and a scenario with a pool of modular sets (Thunderbolts' ten) draws its set-aside sets from the pool minus
* the gated sets, with the same seeded draw the builder would make from the whole pool (`chooseModularSets` on the
* playable record), because `wave9Scenario` reads the unfiltered record from `@mc/content`.
*/
function wave9Playable(scenarioId, options, players) {
	const named = [
		...options.modularSetIds ?? [],
		...options.setAsideModularSetIds ?? [],
		...options.extraModularSetIds ?? []
	];
	for (const id of named) if (UNSCRIPTED_ENCOUNTER_SET_IDS.has(id)) throw new Error(`${scenarioId}: ${id} is not playable yet`);
	if (options.horsemanSides) throw new Error(`${scenarioId}: horsemanSides belongs to the Four Horsemen scenario`);
	if (options.easierStart) throw new Error(`${scenarioId}: easierStart belongs to the Apocalypse scenario`);
	if (options.difficulty === "extreme") throw new Error(`${scenarioId} is a cycle 9 scenario; "extreme" is Breakout's own multi-villain challenge`);
	const record = PLAYABLE_SCENARIO_RECORDS.find((candidate) => candidate.id === scenarioId);
	if (!record) throw new Error(`${scenarioId} is not playable yet`);
	const { horsemanSides: _horsemanSides, easierStart: _easierStart, genePoolThreatPerPlayer: _genePoolThreatPerPlayer, villainVersions: _villainVersions, difficulty, ...rest } = options;
	const required = new Set(record.encounterSetIds);
	const extra = (rest.extraModularSetIds ?? []).filter((id) => !required.has(id));
	let setAsideModularSetIds = rest.setAsideModularSetIds;
	if (record.modularSetPool && setAsideModularSetIds === void 0) setAsideModularSetIds = chooseModularSets(record, PLAYABLE_ENCOUNTER_SETS, {
		playerCount: players.length,
		seed: options.seed,
		...rest.modularSetIds ? { modularSetIds: rest.modularSetIds } : {}
	}).setAsideModularSetIds;
	return {
		...wave9Scenario(scenarioId, {
			...rest,
			players,
			...difficulty ? { difficulty } : {},
			...setAsideModularSetIds ? { setAsideModularSetIds } : {},
			extraModularSetIds: extra
		}),
		cards: PLAYABLE_CARDS
	};
}
// ../cards/src/playable/random-civil-war.ts
function pick$1(items, rng) {
	const [raw, next] = nextUint32(rng);
	return [items[raw % items.length], next];
}
/**
* A random Civil War scenario for `seed`. Throws the validators' own message when the pins cannot go together
* (a leader with the other side's stage, a set of the other side, a count outside 3 to 4).
*/
function randomCivilWarScenario(seed, options = {}) {
	const sides = civilWarSidesOffer();
	const count = options.modularCount ?? 4;
	const pinnedSets = options.modularSetIds ?? [];
	const recordOf = (id) => wave10ScenarioRecord(id);
	let rng = createRng(seed);
	let drawnSide;
	[drawnSide, rng] = pick$1(sides.map((entry) => entry.side), rng);
	let side;
	if (options.leaderId !== void 0) side = recordOf(options.leaderId).side;
	side ??= options.side;
	if (side === void 0) for (const entry of sides) {
		const stageIds = entry.leaders.flatMap((leader) => wave10MainSchemeCard(recordOf(leader.scenarioId)).stages.map((stage) => stage.printedCardId));
		if ([options.stage1Id, options.stage2Id].some((id) => id !== void 0 && stageIds.includes(id)) || pinnedSets.some((id) => WAVE10_GAME_ENCOUNTER_SETS.find((set) => set.id === id)?.side === entry.side)) {
			side = entry.side;
			break;
		}
	}
	side ??= drawnSide;
	const sideOffer = sides.find((entry) => entry.side === side);
	if (options.leaderId !== void 0 && !sideOffer.leaders.some((l) => l.scenarioId === options.leaderId)) throw new Error(`${options.leaderId} does not lead the ${side} side`);
	if (options.side !== void 0 && side !== options.side) throw new Error(`${options.leaderId} does not lead the ${options.side} side`);
	let drawnLeader;
	[drawnLeader, rng] = pick$1(sideOffer.leaders.map((leader) => leader.scenarioId), rng);
	const scenarioId = options.leaderId ?? drawnLeader;
	const scenario = recordOf(scenarioId);
	const offer = playableScenarioOffer(scenarioId);
	const stageOptions = (n) => (offer.mainSchemeStages?.stages.find((stage) => stage.stageNumber === n)?.options ?? []).map((option) => option.printedCardId);
	let drawn1;
	let drawn2;
	[drawn1, rng] = pick$1(stageOptions(1), rng);
	[drawn2, rng] = pick$1(stageOptions(2), rng);
	const stageIds = [options.stage1Id ?? drawn1, options.stage2Id ?? drawn2];
	const stageProblem = mainSchemeStagesProblem(scenario, wave10MainSchemeCard(scenario), stageIds, { encounterSets: WAVE10_GAME_ENCOUNTER_SETS });
	if (stageProblem) throw new Error(`${scenario.name}: ${stageProblem}`);
	if (new Set(pinnedSets).size !== pinnedSets.length) throw new Error(`${scenario.name}: a modular set is chosen twice`);
	for (const id of pinnedSets) {
		const problem = modularPickProblem(scenario, id, WAVE10_GAME_ENCOUNTER_SETS);
		if (problem) throw new Error(`${scenario.name}: ${problem}`);
	}
	const countProblem = modularPickCountProblem(scenario, count);
	if (countProblem) throw new Error(countProblem);
	if (pinnedSets.length > count) throw new Error(`${scenario.name}: ${pinnedSets.length} modular sets are kept, more than ${count}`);
	const candidates = (offer.modularSets ?? []).filter((set) => set.ok && !pinnedSets.includes(set.id)).filter((set) => set.side === side || options.includeOtherProducts === true && set.side === null).map((set) => set.id);
	const [shuffled] = shuffle(candidates, rng);
	const modularSetIds = [...pinnedSets, ...shuffled.slice(0, count - pinnedSets.length)];
	if (modularSetIds.length < count) throw new Error(`${scenario.name}: only ${modularSetIds.length} modular sets can be drawn for ${count}`);
	return {
		scenarioId,
		mainSchemeStageIds: stageIds,
		modularSetIds
	};
}
// ../cards/src/playable/custom.ts
/**
* Custom content in a game (docs/custom-content-packs.md §5, §11.9): a pack's scenarios and modular encounter sets
* played beside the base game's. The playable builders know only the base pool, so this is the one seam that takes a
* pack's cards, encounter sets and scenario records as arguments:
*
* - **A pack scenario** is built generically from its `Scenario` record, the way `coreScenario` builds a Core one: the
*   villain's stages, the main scheme, the scenario's own sets, the picked modular sets, the Standard (and Expert) set,
*   each hero's obligation and nemesis set. A pack scenario may use only the plain fields, `setAsideCardIds` and
*   `setAsideModularSetCount` (`CUSTOM_SCENARIO_FIELDS`);
*   anything a printed scenario needs a hand-written builder for (several villains, a set-aside deck, a villain choice)
*   is refused by `customScenarioProblems` rather than built wrong.
* - **A pack modular set at a base scenario** is added to the base builder's own game: the base picks go through
*   `playableScenario` unchanged, and the pack set's cards are shuffled in on top of them, counted as one of the
*   scenario's modular sets (RRG 1.8 "Modular Encounter Set", p. 29: a modular set is "added to a scenario ... as an
*   entire set").
*
* Base behaviour is untouched: with no custom content `playableScenarioWithCustom` is `playableScenario`.
*/
/**
* The house rule's sets (#761) at a scenario of the custom path, checked as a counted pick is (`customModularPickProblem`,
* which includes `modularPickProblem`) with only the count relaxed: not twice, not already dealt (`dealt`), not gated.
*/
function checkHouseSets(scenario, ids, dealt, custom) {
	if (new Set(ids).size !== ids.length) throw new Error(`${scenario.name}: a house modular set is added twice`);
	for (const id of ids) {
		if (UNSCRIPTED_ENCOUNTER_SET_IDS.has(id)) throw new Error(`${scenario.name}: ${id} is not playable yet`);
		if (dealt.has(id)) throw new Error(`${scenario.name}: ${id} is already in the game`);
		const problem = customModularPickProblem(scenario, id, custom);
		if (problem) throw new Error(`${scenario.name}: ${problem}`);
	}
}
/** The fields a pack's `Scenario` record may carry. Everything else needs a builder only the base game has. */
var CUSTOM_SCENARIO_FIELDS = /* @__PURE__ */ new Set([
	"id",
	"name",
	"packCode",
	"villainCardId",
	"mainSchemeCardId",
	"encounterSetIds",
	"recommendedModularSetIds",
	"standardEncounterSetIds",
	"expertEncounterSetIds",
	"villainStages",
	"modularSetCount",
	"modularSetCountRange",
	"setAsideCardIds",
	"setAsideModularSetCount",
	"recommendedSetAsideModularSetIds"
]);
/** The base pool with custom cards added; a custom card that reuses a base id is an error, never an override. */
function widenedPool(base, custom) {
	if (custom.cards.length === 0) return base;
	const known = new Set(base.map((card) => card.id));
	for (const card of custom.cards) if (known.has(card.id)) throw new Error(`custom card ${card.id} is already in the card pool`);
	return [...base, ...custom.cards];
}
var baseScenarioIds = new Set([
	...PLAYABLE_SCENARIO_RECORDS,
	...WAVE10_SCENARIOS,
	...WAVE11_SCENARIOS
].map((scenario) => scenario.id));
var baseSetIds = /* @__PURE__ */ new Set([...PLAYABLE_ENCOUNTER_SETS.map((set) => set.id), ...PLAYABLE_CARDS.flatMap((card) => "encounterSetIds" in card ? card.encounterSetIds : [])]);
/** Whether `id` is a base-game scenario id: a pack's scenario may never take it (the base game always wins). */
var isBaseScenarioId = (id) => baseScenarioIds.has(id);
/** Whether `id` is a base-game encounter set id: a pack's set may never take it. */
var isBaseEncounterSetId = (id) => baseSetIds.has(id);
/**
* Why `custom` cannot join a game as it stands: a scenario or set whose id is a base id or is used twice (two packs
* whose ids meet, `foo`'s `foo-bar-x` and `foo-bar`'s). Base content is never shadowed and never merged.
*/
function customContentProblems(custom) {
	const problems = [];
	const once = (kind, ids, isBase) => {
		const seen = /* @__PURE__ */ new Set();
		for (const id of ids) {
			if (isBase(id)) problems.push(`${kind} id "${id}" is a base-game id`);
			else if (seen.has(id)) problems.push(`${kind} id "${id}" is used by two packs`);
			seen.add(id);
		}
	};
	once("scenario", custom.scenarios.map((scenario) => scenario.id), isBaseScenarioId);
	once("encounter set", custom.encounterSets.map((set) => set.id), isBaseEncounterSetId);
	return problems;
}
var allSets = (custom) => [...PLAYABLE_ENCOUNTER_SETS, ...custom.encounterSets];
/** Ids of the sets that hold a villain or main scheme card in `pool`: they belong to the scenario those cards name. */
function scenarioSpecificSetIds(pool) {
	const ids = /* @__PURE__ */ new Set();
	for (const card of pool) if ("encounterSetIds" in card && (card.type === "villain" || card.type === "main_scheme")) for (const id of card.encounterSetIds) ids.add(id);
	return ids;
}
/** Why custom set `id` cannot be a modular pick at `scenario`, or null when it can. */
function customModularPickProblem(scenario, id, custom) {
	const problem = modularPickProblem(scenario, id, allSets(custom));
	if (problem) return problem;
	if ([scenario, ...custom.scenarios].some((s) => [...s.standardEncounterSetIds, ...s.expertEncounterSetIds].includes(id))) return `${id} is a Standard or Expert set, never a modular choice (RRG pp. 40, 19)`;
	const pool = [...PLAYABLE_CARDS, ...custom.cards];
	if (scenarioSpecificSetIds(pool).has(id)) return `${id} belongs to another scenario`;
	return pool.some((card) => "encounterSetIds" in card && card.encounterSetIds.includes(id)) ? null : `${id} has no cards`;
}
/** The custom encounter sets `scenario` (a base or custom scenario record) may take as a modular pick. */
function customModularSetChoices(scenario, custom) {
	return custom.encounterSets.filter((set) => customModularPickProblem(scenario, set.id, custom) === null);
}
/**
* Why a pack's scenario record cannot be played, as plain sentences (empty when it can): a field a pack scenario may
* not use, a villain or main scheme that is not one, a stage the villain lacks, a set nobody has, a set with no cards.
*/
function customScenarioProblems(scenario, custom) {
	const problems = [];
	for (const key of Object.keys(scenario)) if (!CUSTOM_SCENARIO_FIELDS.has(key)) problems.push(`field "${key}" is not available to a pack scenario yet`);
	const pool = [...PLAYABLE_CARDS, ...custom.cards];
	const sets = allSets(custom);
	const range = (value) => Array.isArray(value) && value.length === 2 && value.every(Number.isSafeInteger) && value[0] <= value[1];
	for (const mode of ["standard", "expert"]) if (!range(scenario.villainStages?.[mode])) problems.push(`villainStages.${mode} must be [first stage, last stage] with first at most last`);
	if (!scenario.standardEncounterSetIds?.length) problems.push("standardEncounterSetIds is empty: a scenario needs a Standard set (RRG 1.8 p. 40)");
	const villain = pool.find((card) => card.id === scenario.villainCardId);
	if (!villain) problems.push(`villain ${scenario.villainCardId} is in neither the pack nor the base game`);
	else if (villain.type !== "villain") problems.push(`${scenario.villainCardId} is not a villain card`);
	else {
		const stages = new Set(villain.sides[0]?.stages.map((stage) => stage.stageNumber) ?? []);
		for (const mode of ["standard", "expert"]) {
			if (!range(scenario.villainStages?.[mode])) continue;
			const [first, last] = scenario.villainStages[mode];
			const missingEnds = (first === last ? [first] : [first, last]).filter((stage) => !stages.has(stage));
			for (const stage of missingEnds) problems.push(`the villain has no stage ${stage} (needed in ${mode} mode)`);
			if (missingEnds.length > 0) continue;
			if (last - first + 1 > stages.size) {
				problems.push(`the villain lacks a stage between ${first} and ${last} (needed in ${mode} mode)`);
				continue;
			}
			for (let stage = first + 1; stage < last; stage++) if (!stages.has(stage)) problems.push(`the villain has no stage ${stage} (needed in ${mode} mode)`);
		}
	}
	const scheme = pool.find((card) => card.id === scenario.mainSchemeCardId);
	if (!scheme) problems.push(`main scheme ${scenario.mainSchemeCardId} is in neither the pack nor the base game`);
	else if (scheme.type !== "main_scheme") problems.push(`${scenario.mainSchemeCardId} is not a main scheme card`);
	const named = [
		["encounterSetIds", scenario.encounterSetIds],
		["standardEncounterSetIds", scenario.standardEncounterSetIds],
		["expertEncounterSetIds", scenario.expertEncounterSetIds],
		["recommendedModularSetIds", scenario.recommendedModularSetIds]
	];
	for (const [field, ids] of named) for (const id of ids ?? []) if (!sets.some((set) => set.id === id)) problems.push(`${field}: "${id}" is in neither the pack nor the base game`);
	else if (field !== "recommendedModularSetIds") {
		const set = sets.find((candidate) => candidate.id === id);
		const expected = field === "standardEncounterSetIds" ? "standard" : field === "expertEncounterSetIds" ? "expert" : void 0;
		if (expected && set.classification !== expected) problems.push(`${field}: "${id}" needs classification "${expected}" (RRG 1.8 pp. 40, 19)`);
		if (field === "encounterSetIds" && (set.nemesisOfIdentityId !== void 0 || set.campaignSpecific)) problems.push(`${field}: "${id}" is a nemesis or campaign set, never a scenario's own set`);
		if (field === "encounterSetIds" && (set.classification === "standard" || set.classification === "expert")) problems.push(`${field}: "${id}" is a ${set.classification} set; list it in ${set.classification}EncounterSetIds`);
		try {
			encounterCardsOf([id], pool);
		} catch {
			problems.push(`${field}: "${id}" has no cards to deal`);
		}
	}
	for (const id of scenario.recommendedModularSetIds ?? []) {
		if (!sets.some((set) => set.id === id)) continue;
		const problem = customModularPickProblem(scenario, id, custom);
		if (problem) problems.push(`recommendedModularSetIds: ${problem}`);
	}
	const setAside = scenario.setAsideCardIds;
	if (setAside !== void 0) {
		const own = /* @__PURE__ */ new Set([
			...scenario.encounterSetIds,
			...scenario.standardEncounterSetIds,
			...scenario.expertEncounterSetIds
		]);
		const seen = /* @__PURE__ */ new Set();
		for (const id of setAside) {
			if (seen.has(id)) problems.push(`setAsideCardIds: "${id}" is listed twice`);
			seen.add(id);
			const card = pool.find((candidate) => candidate.id === id);
			if (!card) problems.push(`setAsideCardIds: "${id}" is in neither the pack nor the base game`);
			else if (card.type === "villain" || card.type === "main_scheme" || card.type === "evidence") problems.push(`setAsideCardIds: "${id}" is a ${card.type}, which a scenario's own fields place`);
			else if (!("encounterSetIds" in card) || !card.encounterSetIds.some((setId) => own.has(setId))) problems.push(`setAsideCardIds: "${id}" is not a card of the scenario's own, Standard or Expert sets`);
		}
	}
	const count = modularPickCountProblem(scenario, scenario.recommendedModularSetIds?.length ?? 0);
	if (count) problems.push(`recommendedModularSetIds: ${count}`);
	problems.push(...recommendedSetAsideProblems(scenario, sets, custom));
	return problems;
}
/** `recommendedSetAsideModularSetIds` (#943): exactly the fixed set-aside count, each a modular pick, none shuffled in. */
function recommendedSetAsideProblems(scenario, sets, custom) {
	const ids = scenario.recommendedSetAsideModularSetIds;
	if (ids === void 0) return [];
	const field = "recommendedSetAsideModularSetIds";
	const problems = [];
	const count = scenario.setAsideModularSetCount;
	if (typeof count !== "number") problems.push(`${field}: needs a whole-number setAsideModularSetCount`);
	else if (ids.length !== count) problems.push(`${field}: lists ${ids.length} sets, but ${count} are set aside`);
	if (new Set(ids).size !== ids.length) problems.push(`${field}: lists a set twice`);
	for (const id of ids) if (!sets.some((set) => set.id === id)) problems.push(`${field}: "${id}" is not an encounter set`);
	else if (scenario.recommendedModularSetIds.includes(id)) problems.push(`${field}: "${id}" is also shuffled in`);
	else {
		const problem = customModularPickProblem(scenario, id, custom);
		if (problem) problems.push(`${field}: ${problem}`);
	}
	return problems;
}
/**
* The modular sets a pack scenario sets aside (`Scenario.setAsideModularSetCount`): the seat's picks when given, checked
* as modular picks (`customModularPickProblem`, as a shuffled-in pick is: never another scenario's own set, a Standard or
* Expert set, or a set with no cards) and kept apart from the shuffled-in ones; otherwise the scenario's
* `recommendedSetAsideModularSetIds` when none of them is shuffled in; otherwise seeded random choices among the sets
* that pass the same check (a generic pack scenario has no restricted pool to draw from).
*/
function customSetAsideModularSetIds(scenario, options, modular, sets, custom) {
	const count = setAsideModularSetCountFor(scenario, options.players.length);
	if (count === 0) return [];
	const picks = options.setAsideModularSetIds;
	if (picks) {
		if (picks.length !== count) throw new Error(`${scenario.name}: expected ${count} set-aside modular sets`);
		if (new Set(picks).size !== picks.length) throw new Error(`${scenario.name}: a set-aside set is chosen twice`);
		for (const id of picks) {
			const problem = customModularPickProblem(scenario, id, custom);
			if (problem) throw new Error(`${scenario.name}: ${id} cannot be set aside (${problem})`);
			if (modular.includes(id)) throw new Error(`${scenario.name}: ${id} is both shuffled in and set aside`);
		}
		return picks;
	}
	const recommended = scenario.recommendedSetAsideModularSetIds ?? [];
	if (recommended.length === count && !recommended.some((id) => modular.includes(id))) return recommended;
	const candidates = sets.map((set) => set.id).filter((id) => !modular.includes(id) && customModularPickProblem(scenario, id, custom) === null);
	if (candidates.length < count) throw new Error(`${scenario.name}: not enough modular sets to set ${count} aside`);
	const [shuffled] = shuffle(candidates, createRng(options.seed + 1));
	return shuffled.slice(0, count);
}
/** A custom scenario record by id, or undefined. */
var customScenarioOf = (scenarioId, custom) => custom.scenarios.find((scenario) => scenario.id === scenarioId);
/**
* A pack scenario set up from its record, as `coreScenario` sets up a Core one (RRG Appendix II). Seats may be any
* playable starter deck or an explicit identity and deck list (a pack hero's).
*/
function customScenario(scenario, options, custom, houseSetIds = []) {
	const unsupported = [];
	if (options.setAsideModularSetIds && setAsideModularSetCountFor(scenario, options.players.length) === 0) unsupported.push("setAsideModularSetIds");
	if (options.extraModularSetIds?.length) unsupported.push("extraModularSetIds");
	if (options.setupOptions) unsupported.push("setupOptions");
	if (options.mainSchemeStageIds) unsupported.push("mainSchemeStageIds");
	if (options.villainSetId !== void 0 || options.villainCardId !== void 0) unsupported.push("the villain choice");
	if (options.mainSchemePicks) unsupported.push("mainSchemePicks");
	if (options.horsemanSides) unsupported.push("horsemanSides");
	if (options.easierStart) unsupported.push("easierStart");
	if (options.genePoolThreatPerPlayer !== void 0) unsupported.push("genePoolThreatPerPlayer");
	if (unsupported.length > 0) throw new Error(`${scenario.name}: ${unsupported.join(", ")} is not offered at a pack scenario`);
	const problems = [...customContentProblems(custom), ...customScenarioProblems(scenario, custom)];
	if (problems.length > 0) throw new Error(`${scenario.name} cannot be played: ${problems.join("; ")}`);
	const modes = resolveModes(options.difficulty, options.modes);
	if (options.difficulty === "extreme") throw new Error(`${scenario.name}: "extreme" is Breakout's own challenge`);
	const heroic = modes.heroic ?? 0;
	if (!Number.isInteger(heroic) || heroic < 0) throw new Error(`heroic level ${heroic} is not a whole number`);
	const difficulty = difficultyOf(modes);
	const pool = widenedPool(PLAYABLE_CARDS, custom);
	const sets = allSets(custom);
	const villain = pool.find((card) => card.id === scenario.villainCardId);
	if (villain?.type !== "villain") throw new Error(`${scenario.villainCardId} is not a villain`);
	const side = villain.sides[0];
	if (!side) throw new Error(`${villain.name} has no sides`);
	const stageIndex = (stageNumber) => {
		const index = side.stages.findIndex((stage) => stage.stageNumber === stageNumber);
		if (index < 0) throw new Error(`${villain.name} has no stage ${stageNumber}`);
		return index;
	};
	const skirmish = modes.skirmish ? skirmishOffer(scenario, modes) : null;
	if (modes.skirmish && !skirmish) throw new Error(`${scenario.name} has no skirmish mode`);
	const version = modes.skirmish?.villainVersion;
	if (skirmish && (version === void 0 || !skirmish.versions.includes(version))) throw new Error(`${scenario.name}: villain version ${version} is not one of ${skirmish.versions.join(", ")}`);
	const [firstStage, lastStage] = skirmish ? [Number(version), Number(version)] : scenario.villainStages[difficulty];
	if (options.modularSetIds) checkModularPickCount(scenario, options.modularSetIds);
	const modular = chosenModularSetIds(scenario, options.modularSetIds, sets);
	for (const id of modular) {
		const problem = customModularPickProblem(scenario, id, custom);
		if (problem) throw new Error(`${scenario.name}: ${problem}`);
	}
	const setAsideModular = customSetAsideModularSetIds(scenario, options, [...modular, ...houseSetIds], sets, custom);
	const ownAndModular = [...scenario.encounterSetIds, ...modular];
	checkPlayableDifficultySets(scenario, options.difficultySets);
	const difficultySets = difficultyEncounterSetIds(scenario, difficulty, options.difficultySets);
	if (options.players.length < 1 || options.players.length > 4) throw new Error("a game has 1–4 players");
	const autoIncludedSets = autoIncludedSetsOf(PLAYABLE_ENCOUNTER_SETS, pool);
	const inGame = /* @__PURE__ */ new Set([...ownAndModular, ...difficultySets]);
	const setAside = (scenario.setAsideCardIds ?? []).flatMap((id) => {
		const card = pool.find((candidate) => candidate.id === id);
		if (!card) throw new Error(`${scenario.name}: unknown set-aside card ${id}`);
		if (!("encounterSetIds" in card) || !card.encounterSetIds.some((set) => inGame.has(set))) return [];
		return Array.from({ length: "quantityInSet" in card ? card.quantityInSet : 1 }, () => id);
	});
	const setAsideIds = new Set(setAside);
	const dealt = (ids) => setAside.length > 0 ? ids.filter((id) => !setAsideIds.has(id)) : ids;
	return {
		seed: options.seed,
		cards: pool,
		villainCardId: scenario.villainCardId,
		villainSide: side.side,
		villainStartStageIndex: stageIndex(firstStage),
		villainLastStageIndex: stageIndex(lastStage),
		mainSchemeCardId: scenario.mainSchemeCardId,
		encounterDeck: [
			...dealt(encounterCardsOf(ownAndModular, pool)),
			...dealt(encounterCardsOf(difficultySets, pool)),
			...modularSetupCardIds(modular, pool)
		],
		...setAside.length > 0 ? { setAside } : {},
		...setAsideModular.length > 0 ? {
			setAsideModularSets: setAsideModular.map((encounterSetId) => ({
				encounterSetId,
				cardIds: encounterCardsOf([encounterSetId], pool)
			})),
			setAsideUntilCalled: { encounterSetIds: setAsideModular }
		} : {},
		players: options.players.map((seat) => {
			if ("starterDeckId" in seat) return playableStarterDeckSetup(seat.starterDeckId);
			return {
				identityCardId: seat.identityCardId,
				deck: seat.deck,
				...seat.aspects ? { aspects: seat.aspects } : {}
			};
		}),
		requireIdentitySets: true,
		requireLegalDecks: true,
		...setSeparateDecks(ownAndModular).length > 0 ? { scenarioDecks: setSeparateDecks(ownAndModular) } : {},
		...difficulty === "expert" ? { difficulty: "expert" } : {},
		...heroic > 0 ? { heroicLevel: heroic } : {},
		...autoIncludedSets.length > 0 ? { autoIncludedSets } : {},
		...options.firstPlayerIndex !== void 0 ? { firstPlayerIndex: options.firstPlayerIndex } : {},
		...options.stack ? { stack: options.stack } : {},
		...options.gameMode !== void 0 ? { gameMode: options.gameMode } : {}
	};
}
/**
* A game at any scenario the app knows, base or a pack's, with the packs' cards in the pool and any of the packs'
* modular sets among the picks (`options.modularSetIds` may mix base and pack set ids). The game runs on
* `PLAYABLE_DEPS` plus the packs' abilities. With no custom content this is `playableScenario`.
*
* Refused, with a sentence, rather than built wrong: a pack set picked at a scenario the generic path does not serve
* (a Civil War leader, a Fear No Evil scenario, a scenario drawing its modular sets from a pool), and a pack scenario
* option the scenario does not offer.
*/
function playableScenarioWithCustom(scenarioId, rawOptions, custom) {
	const clashes = customContentProblems(custom);
	if (clashes.length > 0) throw new Error(`custom content cannot join a game: ${clashes.join("; ")}`);
	const own = customScenarioOf(scenarioId, custom);
	if (own) {
		const { houseModularSetIds: ownHouse = [], ...ownOptions } = rawOptions;
		const built = customScenario(own, ownOptions, custom, ownHouse);
		checkHouseSets(own, ownHouse, /* @__PURE__ */ new Set([
			...own.encounterSetIds,
			...ownOptions.modularSetIds ?? own.recommendedModularSetIds,
			...(built.setAsideModularSets ?? []).map((set) => set.encounterSetId)
		]), custom);
		return withModularSetContents(built, modularSetContents(ownHouse, built.cards ?? PLAYABLE_CARDS));
	}
	const customIds = new Set(custom.encounterSets.map((set) => set.id));
	const houseIds = rawOptions.houseModularSetIds ?? [];
	const customHouse = houseIds.filter((id) => customIds.has(id));
	const withCustomHouse = (config) => customHouse.length > 0 ? withModularSetContents(config, modularSetContents(customHouse, config.cards ?? PLAYABLE_CARDS)) : config;
	const options = {
		...rawOptions,
		houseModularSetIds: houseIds.filter((id) => !customIds.has(id))
	};
	const picks = options.modularSetIds;
	if (customHouse.length > 0) {
		const houseRecord = PLAYABLE_SCENARIO_RECORDS.find((s) => s.id === scenarioId);
		if (!houseRecord) throw new Error(`${scenarioId}: pack modular sets are not offered at this scenario`);
		if (houseRecord.modularSetPool || houseRecord.side !== void 0) throw new Error(`${houseRecord.name}: pack modular sets are not offered at a scenario with a modular set pool or a side`);
		if (new Set(houseIds).size !== houseIds.length) throw new Error(`${houseRecord.name}: a house modular set is added twice`);
		checkHouseSets(houseRecord, customHouse, /* @__PURE__ */ new Set([...picks ?? [], ...options.extraModularSetIds ?? []]), custom);
	}
	const customPicks = (picks ?? []).filter((id) => customIds.has(id));
	const basePicks = (picks ?? []).filter((id) => !customIds.has(id));
	if (customPicks.length === 0) {
		const built = playableScenario(scenarioId, options);
		return withCustomHouse({
			...built,
			cards: widenedPool(built.cards, custom)
		});
	}
	const record = PLAYABLE_SCENARIO_RECORDS.find((s) => s.id === scenarioId);
	if (!record) throw new Error(`${scenarioId}: pack modular sets are not offered at this scenario`);
	if (record.modularSetPool || record.side !== void 0) throw new Error(`${record.name}: pack modular sets are not offered at a scenario with a modular set pool or a side`);
	if (new Set(picks).size !== picks?.length) throw new Error(`${record.name}: a modular set is chosen twice`);
	for (const id of customPicks) {
		const problem = customModularPickProblem(record, id, custom);
		if (problem) throw new Error(`${record.name}: ${problem}`);
	}
	const built = playableScenario(scenarioId, {
		...options,
		modularSetIds: basePicks
	}, customPicks.length);
	const pool = widenedPool(built.cards, custom);
	return withCustomHouse({
		...built,
		cards: pool,
		encounterDeck: [
			...built.encounterDeck ?? [],
			...encounterCardsOf(customPicks, pool),
			...modularSetupCardIds(customPicks, pool)
		]
	});
}
var marvelcdb_decklist_10156_default = {
	id: 10156,
	name: "Playing Poker with Natasha Romanoff",
	date_creation: "2021-06-02T14:02:51+00:00",
	date_update: "2026-09-29T18:14:54+00:00",
	description_md: "Hi! I'm IlEmperatore, a Spanish YouTuber who dedicates his channel exclusively to share Marvel Champions content since the game came out:\r\nhttps://www.youtube.com/ilemperatore\r\n\r\n**Can Black Widow win only on Alter-Ego form? Yes! Just playing poker!**\r\n\r\nIt has always been in my mind the unique possibility that Black Widow has to thwart and confuse in alter ego villain with [Covert Ops](/card/08003) . \r\nWhat would happen if you also add all the Justice cards that that can be played in Alter-Ego form? Here you have the result:\r\n\r\n**INFINITE LOOP**\r\nWith 2x [Black Widow's Gauntlet](/card/08007) + [Safe House #29](/card/08005) + [Counterintelligence](/card/08017) you have an infinite loop that avoids you 3 threats from the plan each turn. You discard [Counterintelligence](/card/08017) to avoid a threat of 3 and, on your next turn, you recover it with [Safe House #29](/card/08005) you play it with the 2x [Black Widow's Gauntlet](/card/08007) winning a card each turn!\r\n\r\n**SO MUCH CARD DRAW**\r\nMany of the encounter cards have a surge in Alter-Ego form, making it easier for [Espionage](/card/08033) to trigger, you can have 3 on the board, drawing 6 cards in a single turn.\r\n\r\n**CONTROL BOARD**\r\nYou can control the threat very easily with cards like [Foiled!](/card/09038),[Beat Cop](/card/10029)and [Covert Ops](/card/08003) The card [Spycraft](/card/08018) is essential to avoid encounters like [Advance](/card/01186) or [Shadow of the Past](/card/01190) that can make things difficult for you. When the villain plays a weapon or accessory, stare at him with a smile on your face, you have the aces.\r\n\r\n**ALLIES**\r\nAllies is the only way to do constant damage to the villain. The best of all is [Lockjaw](/card/05018) that it assures you at least 2 damage per turn, but [Quake](/card/08012) can be core to control your board. (this is version 2.0 added [Nick Fury](/card/01084) and [Daredevil](/card/01058) for more damage)\r\n\r\nHere is the video with the first version and the first game that player with:\r\n\r\n\r\nLove for everyone!",
	user_id: 6910,
	hero_code: "08001a",
	hero_name: "Black Widow",
	slots: {
		"01058": 1,
		"01062": 2,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"05018": 1,
		"06031": 1,
		"08002": 1,
		"08003": 2,
		"08004": 2,
		"08005": 1,
		"08006": 2,
		"08007": 2,
		"08008": 2,
		"08009": 1,
		"08010": 2,
		"08011": 1,
		"08012": 1,
		"08017": 2,
		"08018": 3,
		"08033": 3,
		"09038": 3,
		"10029": 3
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: "solo, multiplayer, theme"
};
var marvelcdb_decklist_103_default = {
	id: 103,
	name: "Spider-Man and Friends (Solo Play, Expert Mode)",
	date_creation: "2019-11-06T15:28:15+00:00",
	date_update: "2026-09-30T20:53:16+00:00",
	description_md: "So I have been playing a lot of solo games as my fiancé has been extremely busy with work.\r\n\r\nI love tweaking and optimizing decks woth Netrunner, Arkham Horror, and L5R being some of the previous LCGs I’ve played. In my experience so far, a solo game averages around 15 minutes so I can usually get 3-5 games in an hour.\r\n\r\nI’d love to share some of the decks that I’ve been tweaking. For the most part I’ve focus on Spider-Man and try to get 3 or 4 games against each villain (Expert Mode) in my experimentation.\r\n\r\nUnfortunately currently we are very limited in card pool so there isn’t a lot to tweak.\r\n\r\n\r\nAside from the required cards, three copies of Inspired are added. It’s cheap and there are a lot of Allies to attach to really boosts effectiveness (Black Cat is nuts).\r\n\r\nAll of the available allies are used since this deck. Mocking Bird is pricey, but essentially provides two “blocks” and two thwart/attack so a cheaper “Webbed Up” with more utility. Hawkeye is golden against Minion heavy decks like Klaw or Ultron, but can clog up space on the bench so beware. You may also sometimes need to forego his ability to pull off off a Spider Tracker. Maria Hill is a card draw and thwart 4 (or thwart 2 and a block) for two resources...not bad, but she is much better in multiplayer. Vision is very pricey and forces you to add extra energy resources to the deck when other cards may be better. But between his ability, get ready, inspired, and lead from the front he can get some insane turns. Nick Fury is difficult to keep in the deck with his price and you can’t keep him around with heals. Useful for a burst and a block, but he is definitely a flex card that could be dropped.\r\n\r\nHelicarrier is an amazing investment.  Mansion is nice, but I habe found it in this deck to be too expensive and is often played for resources ir discarded. You really don’t want to see more than one copy a game.\r\n\r\nHaymaker is okay, but better than  Emergency (not in alter ego form often) and is primarily in here because it is cheapish and provides an energy resource for Vision.\r\n\r\nFirst Aid keeps Vision and Hawkeye in the fight. Three cards is too many and one card means you may not see it when you need it so two copies it is. Could also be used to patch up Spider-Man in a pinch.\r\n\r\nGet Ready is fantastic and cheap. Goes great with Inspired and Lead from the Front.\r\n\r\nLead From the Front is a slightly high price with zero to one ally. But with Inspired and Get Ready it can be a game changer! Only two copies because of the cost and the situational use. Could possibly be a 1-of. Remember that the bonus also applies to the Hero and not just the allies.\r\n\r\nMake the Call can be good, but it is basically an resource tax to play an ally from the discard. Can be very strong, but I’ve usually by the time I am ready to play it, I’m most of the way through my deck. Went with two copies because it does allow you to pitch expensive or situational allies (Nick Fury) in the discard for resources in the early game a bit more safely.\r\n\r\nI am not a fan of the resource cards really....or at least having too many resource cards. The “Power of Blank” cards tend to just clutter the deck in my opinion and only be worth one energy. But with the limited card pool I don’t really have a better idea other than cramming in more energy resource cards to feed to vision. I am still considering dropping one copy for Triskelion just as a deck thinner after the first shuffle or to feed to Vision.\r\n\r\n \r\n\r\nNotable Exclusions:\r\n\r\nThe Triskellion:  Not once have I run into a situation where I felt I have needed this. At best it thins the deck or provides an energy....but other cards do that and have a useful effect from the same price or lower.",
	user_id: 706,
	hero_code: "01001a",
	hero_name: "Spider-Man",
	slots: {
		"01002": 1,
		"01003": 2,
		"01004": 2,
		"01005": 3,
		"01006": 1,
		"01007": 2,
		"01008": 2,
		"01009": 2,
		"01066": 1,
		"01067": 1,
		"01068": 1,
		"01069": 3,
		"01070": 2,
		"01071": 2,
		"01072": 2,
		"01074": 3,
		"01083": 1,
		"01084": 1,
		"01086": 2,
		"01087": 2,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01092": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "solo"
};
var marvelcdb_decklist_10588_default = {
	id: 10588,
	name: "Rise from the Slashes",
	date_creation: "2021-06-19T21:36:53+00:00",
	date_update: "2026-09-09T13:00:28+00:00",
	description_md: "**Edit: Get Behind Me! is a proxy for Shake It Off from Venom’s pack.**\r\n\r\nWell, how much of a surprise has Drax proven? I think like most on first blush I was a tad underwhelmed with The Destroyer, but after proxying his cards he’s proven to be an absolute hoot!\r\n\r\nI’ve mostly been a one-handed true solo player but I’ve been hitting up double-handed of late. I’ve been pairing up Drax with my Gamora Justice deck (https://marvelcdb.com/decklist/view/9617/the-swift-sword-of-justice-1.0), and it’s been paying off nicely. I’ve played some Protection decks that have mostly been about taking all the hits for the team and defending multiple times, so it’s been a lot of fun to just take the hits to the face and return the damage and then some. The idea of the deck is to build up those Vengeance Counters and never flip to Alter-Ego mode if you can help it.\r\n\r\nAs Drax wants to just take damage over defending,  I put in both [Preemptive Strike](/card/05014) and [Side Step](/card/14015) in order to either prevent damage or to turn back a nasty boost card onto the enemy himself. [Med Team](/card/01080) and [Mantis](/card/19002) have proven fantastic, being able to heal up Dax for 5 health a turn let’s him just take damage to the face so he can remain standing to hit back in the Hero phase. Med Team can also heal Mantis too, to keep her in the game as long as possible. [The Night Nurse](/card/09019) is in there to take care of any annoying Stun status cards (which always prove to be a problem for Heroes such as Drax and Hulk who focus more on Basic Attacks). One thing to note, because of the Vengeance Counters play, if you draw his Obligation he is pretty much the only hero (Scarlet Witch aside) who you don't want to automatically flip to Alter-Ego mode and exhaust him. Night Nurse can take care of this, alongside the readying effects noted shortly.\r\n\r\nOne of the more surprising cards was [Leading Blow](/card/19017). For a free card, you get to potentially do another 2-5 damage, and with his Upgrade out can draw another card by making a second Basic Attack. It’s proven to be absolute money! Can’t recommend the card enough for Drax. Along with his Hero suite of cards (specifically [Knife Leap](/card/19005) and [Payback](/card/19007), Drax can hit for some nice damage to the villain.\r\n\r\nThe deck wants to stay in Hero form as much as possible, and having a hand size of 4 to start with is a bit of a bummer. As the deck focuses on doing damage via basic attacks, [DWI Theet Mastery](/card/19010) is a handy little upgrade to have with Drax’s low hand size. Alongside C.I.T.T. and [\"Fight Me, Coward!\"](/card/19003), I can ready Drax, hit for more damage and draw cards to essentially pay for these with DWI out. **Edit - as noted in the Comments Drax has some pretty ace card draw going on once you hit those 3 Vengeance Counters**\r\n\r\nI’ve just added a few el cheapo allies in. Once Drax has his max Vengeance counters, they’re there primarily as road blocks. [Ironheart](/card/13018) will be a staple of most decks till the end of time as she gives an extra card, and [Starhawk](/card/16012) and [Clea](/card/09013) can take some hits from minions and the villain respectively whilst being easy to get back soon (or come back to hand as a second resource).\r\n\r\nTo round the deck out, I’ve got [Nerves of Steel](/card/14017) to pay for the important Defence cards (though there’s only 6 altogether, every little helps with Drax, and [Helicarrier](/card/01092). [Endurance](/card/05023) adds to his HP to keep him in Hero form even longer (and the more cards that sit on the table, the better to keep my deck as mostly events) and [Target Acquired](/card/08024) is mostly there for insurance against Klaw or GMW.\r\n\r\nAs I say, Drax has been a lot of fun, it’s been so good to play a hero in Protection that plays a little different, and I’ve been so surprised by how much fun the Guardians cycle has been after expecting to be disappointed with them. I think Protection is likely to be the staple aspect for Drax for a while, though I’m going to try him out in Aggression next.\r\n\r\nAny thoughts, please let me know! Were I to play one-handed I’d squeeze in [Bait and Switch](/card/15030) to give the enemy another excuse to attack Drax but also remove Threat, which Drax has something of a problem with. I’ve also been mixing up swapping out the Med Teams for Energy Barriers. Either way. It’s been a blast to see Drax rise from the slashes and deliver his vengeance!",
	user_id: 3779,
	hero_code: "19001a",
	hero_name: "Drax",
	slots: {
		"01078": 2,
		"01080": 2,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01092": 1,
		"05014": 3,
		"05023": 1,
		"08024": 1,
		"09013": 1,
		"09019": 1,
		"13018": 1,
		"14015": 3,
		"14017": 1,
		"16012": 1,
		"17021": 1,
		"19002": 1,
		"19003": 2,
		"19004": 2,
		"19005": 2,
		"19006": 2,
		"19007": 2,
		"19008": 1,
		"19009": 1,
		"19010": 1,
		"19011": 1,
		"19017": 3
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: "multiplayer, theme, beginner"
};
var marvelcdb_decklist_1081_default = {
	id: 1081,
	name: "Hel's Kitchen 2.0 (Thor Justice)",
	date_creation: "2020-05-20T18:13:43+00:00",
	date_update: "2026-09-14T18:29:14+00:00",
	description_md: "Thanks to Scion0110 for feedback on this deck!\r\n\r\nDECK NOTES\r\n\r\nA key to this deck is using [Mjolnir](/card/06009) as a resource. Unlike Steve Rogers, [Odinson](/card/06001b)'s ability is an Action rather than Setup, meaning you can and should be drawing and spending Mjolnir as many turns as possible (even every turn). This essentially allows Thor's hand size to be +1 most turns.\r\n\r\nFor example, a great first two turns might look like this:\r\n\r\nTurn 1: Draw a resource card (like [Genius](/card/01089)), a 4-cost ally ([Nick Fury](/card/01084), [Daredevil](/card/01058), or [Lady Sif](/card/06002)), and [God of Thunder](/card/06008). Summon Mjolnir. Spend the resource card to play God of Thunder. Switch to [Thor](/card/06001a). Use God of Thunder, Mjolnir, and the other two cards in hand to play the 4-cost ally. Thwart with Thor and the ally (if facing [Breakin' & Takin'](/card/01107) or [The \"Immortal\" Klaw](/card/01127)).\r\n\r\nTurn 2: Attack with Thor, use God of Thunder and a card to play a 2-cost card like [Under Surveillance](/card/06031). Switch to Odinson. Summon Mjolnir. Use Mjolnir and the other card to play another 2-cost card.\r\n\r\nOn the following turn, summon Mjolnir again and it's your choice whether to spend it as a resource or play it to boost your attack and allow for [Hammer Throw](/card/06005).\r\n\r\nJust remember, playing [Hammer Throw](/card/06005) later in the game, you can go on another spree of switching back and forth between hero and alter ego using Mjolnir as a resource until you want or need to play it again.\r\n\r\nThis use of Mjolnir as a resource allows you to have the hand size to focus on taking care of early issues (like a bad side scheme). It's still very helpful to get out [Asgard](/card/06007) or [Avengers Mansion](/card/01091) (you don't necessarily need both), but lean into the Mjolnir-as-resource until you have one of those out later on. Prioritize mulliganing into a strong opening hand to deal with early threats (like a 4-cost ally or [Jessica Jones](/card/01059)) rather than searching for Asgard.\r\n\r\nUse [For Asgard!](/card/06004) to trigger [Concussive Blow](/card/05031). Use [Thor's Helmet](/card/06010) or [Lightning Strike](/card/06006) to trigger [For Justice!](/card/01060).\r\n\r\nYou can wait for just the right moment to play the 1-cost Support/Upgrade cards ([Down Time](/card/05033), [Endurance](/card/05023), [Interrogation Room](/card/01063)).\r\n\r\nRemember this cardinal rule: END EVERY TURN WITH AN EMPTY HAND.\r\n\r\nThe deck rewards clever, intelligent use of Mjolnir as a resource. If you play it right, I think you will really enjoy this dynamic.\r\n\r\nHave fun in Hel's Kitchen!",
	user_id: 4029,
	hero_code: "06001a",
	hero_name: "Thor",
	slots: {
		"01058": 1,
		"01059": 1,
		"01060": 2,
		"01062": 2,
		"01063": 2,
		"01064": 2,
		"01083": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"03032": 2,
		"05018": 1,
		"05023": 1,
		"05031": 2,
		"05033": 1,
		"06002": 1,
		"06003": 3,
		"06004": 1,
		"06005": 3,
		"06006": 2,
		"06007": 1,
		"06008": 2,
		"06009": 1,
		"06010": 1,
		"06031": 1
	},
	ignoreDeckLimitSlots: null,
	version: "2.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: "solo, multiplayer"
};
var marvelcdb_decklist_10940_default = {
	id: 10940,
	name: "I Have An Arrow for That 2.0",
	date_creation: "2021-07-03T05:10:54+00:00",
	date_update: "2026-07-22T13:22:50+00:00",
	description_md: "I heard there's a new wave of Marvel Champions out? We can travel to space and we get access to all kinds of new weapons like [Laser Blaster](/card/17019) and [Hand Cannon](/card/16046)? Sounds legit fun. I'll just grab my [Hawkeye's Bow](/card/04002) and shoot some arrows in space! Join my inner child as I write-up, discuss, and do some playthroughs with this new [Hawkeye](/card/04001a) deck. \r\n\r\n![name](https://mcm-podcast.com/wp-content/uploads/2021/07/hbow-e1625113850276.jpg)\r\n\r\nThis is an upgraded deck from my last take on Hawkeye Aggression (check out the derived from section here). Since then, I've learned a lot about playing [Hawkeye](/card/04001a) in a multiplayer setting. This deck can work in solo but is primed to make you the aggressive powerhouse in a 2-4 player game. Let's dive into the details.\r\n\r\n**The Plan** Your crew of 2-4 heroes is preparing to go up against a terrifying villain from the Marvel Universe. Your goal is to swing big and be the damage dealer for your team. Ideally you want to shoot one arrow each round and then perform a **huge** base attack that would make [Giant-Man](/card/12012) proud, maybe swing for a casual 11. Wait - what?\r\n\r\n**Combo Example** Let that sink in for a minute. Hawkeye is going to swing for a base of 7-11 many rounds. That's insane. How do we get there? Well [Hawkeye](/card/04001a) base ATK is 2 and he gets +1 from [Hawkeye's Bow](/card/04002). On top of that we'll get a [Combat Training](/card/01057) for a guaranteed 4 per round. Since we plan to go for face for our team we hope to get [Godslayer](/card/18018) down for an additional +2 each round. We include the new non-restricted weapon [Pulse Grenade](/card/17023) which can be used to reliable [Mean Swing](/card/06015) every time you draw it - so we will take credit for +3 more. If you are doing math at home we are up to 9 damage with only 1 card spent from hand. This leaves your 4 cards to have a [Skilled Strike](/card/09037) swinging for 11. With your remaining 3 cards you could have played a [Vibranium Arrow](/card/04009) - maybe even from your quiver. Smashing for 17 and a tough removal. Baller. This may seem like magical fairy-tale land but it's reliable and doable against *most* villains especially in multiplayer. We'll go over the set-up needed and the perfect ceiling turn at the bottom of this list.\r\n\r\n**The List**\r\nLet's run down the list. We have a series of cheap efficient allies. There job is to block for you. With little means of thwarting you want to stay in hero form as much as possible - especially at lower player counts. That's where [Hulk](/card/01050) comes in who can often block two villain attacks. \r\n\r\nWe have a plethora of stat pumping cards. [Mean Swing](/card/06015) with [Pulse Grenade](/card/17023), [Skilled Strike](/card/09037), [Godslayer](/card/18018) and [Combat Training](/card/01057) can make it so you pack quite a punch.\r\n\r\nYou'll want to get at least one copy of [Pulse Grenade](/card/17023) down so you can use it as [Mean Swing](/card/06015) fodder. Also keep in mind, after you [Mean Swing](/card/06015) a grenade you can still blow it up to damage the villain! This can be great for game ending turns or to be used in a pinch.\r\n\r\n[Honorary Avenger](/card/03025) is probably replaceable but keeps the deck cost low and helps set up combos with [Angela](/card/18011) and [Earth's Mightiest Heroes](/card/04022).\r\n\r\nYou really want to get [Down Time](/card/05033) down to make the most of your flips and [Endurance](/card/05023) can often let you skip a flip.\r\n\r\n**Ally Selection**\r\nLet's talk about the allies a bit more. We have 5 allies.\r\n\r\n[Angela](/card/18011) is perfect to play when you have [Explosive Arrow](/card/04006) in hand or quiver. You can bring something out and potentially off it the same round.\r\n\r\n[Spider-Girl](/card/04040) combos well with her as well or is perfect for when you want to let a minion linger while you wait for an [Explosive Arrow](/card/04006). \r\n\r\n[Wasp](/card/13012) is fueled by many cards but mostly [Earth's Mightiest Heroes](/card/04022) and [Pulse Grenade](/card/17023).\r\n\r\n[Hulk](/card/01050) is there as I said to block 2 attacks minimum. \r\n\r\n[Mockingbird](/card/04004) is the most expensive card in your deck and once you are set up (with [Hawkeye's Quiver](/card/04003) and 2 [Expert Marksman](/card/04010) you'll be able to play her, an arrow and a big swing almost every turn!\r\n\r\n**Arrow Efficiency**\r\nI mentioned before about only shooting one arrow a turn. This is a big change from my last Hawkeye Aggression deck that was all about pumping out arrows. Instead we can see a greater offensive efficiency from his pumped ATK. Let's say we plan to stay in hero form. We could played [Electric Arrow](/card/04007) arrow from quiver with our [Expert Marksman](/card/04010)s and also play [Sonic Arrow](/card/04005) from hand exhausting Hawkeye. The end result is 6 damage, stun, confuse, and 3 cards spent from hand. Instead... we could play our stun arrow, swing for 3+ and spend those resources on an ally or pumping out even more damage. The confuse can be saved for a future turn. Ideally you want to spend arrows from hand and save the ones in quiver for the right moment building a toolbox like arsenal at your disposal. If you have always double shot arrows I highly recommend spending a few games doing the opposite and see how it works out. Don't get me wrong! There are turns I play 2 arrows. Maybe [Explosive Arrow](/card/04006) to clear a guard and then [Electric Arrow](/card/04007) to apply stun but those are the exception - not the norm.\r\n\r\n**Cost is King**\r\nLet's take a minute to appreciate our cost curve. 38/40 cards cost 2 or less. o.0 Let that sink in. You will ALWAYS have 1-2 options your hand!  27/40 cards cost 1 or less. This means you have lots of choices during play. Do I Mean Swing or save that resource for a cheap ally? Should I double tap arrows or play that [Pulse Grenade](/card/17023) for the future? Keeping your cost curve low with Hawkeye is the key to fun.\r\n\r\n**Set-up For Perfection** \r\nTo have fully optimized turns you need quite a bit of setup. With a 5 card handsize your high octane damage turn involved playing [Vibranium Arrow](/card/04009) from Quiver and using 2 copies of [Mean Swing](/card/06015) and 3 [Skilled Strike](/card/09037) from hand for a base ATK to the villain of 18. Follow up with some [Pulse Grenade](/card/17023) damage and if you hit the nuts you could shoot for a tough removal and 36 damage. Look out [Thor](/card/06001a) a real aggression hero just woke up. \r\n\r\nTo do this you would need:\r\n\r\n[Hawkeye's Bow](/card/04002)\r\n\r\n[Hawkeye's Quiver](/card/04003) with a Vibranium Arrow attached.\r\n\r\n[Expert Marksman](/card/04010) x2\r\n\r\n[Combat Training](/card/01057)\r\n\r\n[Godslayer](/card/18018)\r\n\r\n[Pulse Grenade](/card/17023) x2\r\n\r\nAlong with the perfect hand of 3x [Skilled Strike](/card/09037) and 2x [Mean Swing](/card/06015) \r\n\r\nTalk about combos! During a typical game my turns peak much lower, around 15-20 damage + a condition but turns typically bottom out at 7-10+ a condition and ally. So that isn't too bad!\r\n\r\n**Optional Pivots**\r\nI've seen good arguments for [Hand Cannon](/card/16046) over [Godslayer](/card/18018). Definitely a worthwhile thought. In minion heavy scenarios that overkill is clutch. I'm mainly playing multiplayer where I am just going to face so I've swapped it out. [Godslayer](/card/18018) is a 3+1 true cost resource investment. Over 5 uses that is 2.5 damage per resource. Hand Cannon is a 2+1 true cost investment. If you fully use it - you'll see a 2 damage per resource efficiency. But if that allows overkill to save excess damage - maybe it's worth it? Probably also worthwhile to bring [Hall of Heroes](/card/06017) as well\r\n\r\n-2 Honorary Avenger\r\n-1 Godslayer\r\n\r\n+2 Hand Cannon\r\n+1 Hall of Heroes\r\n\r\nAlso you could make the arguement for [Jarnbjorn](/card/06019) over [Godslayer](/card/18018) in this case you'll want some more physical resources.\r\n\r\n-1 Godslayer\r\n-1 Pulse Grenade\r\n\r\n+1 Jarnbjorn\r\n+1 Combat Training\r\n\r\nI've also considered dropping Angela. While cheap you could include some amazing card draw allies like [Ironheart](/card/13018). If this is you plan I don't think you can go wrong. You'll still want [Honorary Avenger](/card/03025) in case you need to make that lone offshoot to [Earth's Mightiest Heroes](/card/04022).\r\n\r\n-1 Angela\r\n\r\n+1 Iron Heart\r\n\r\nSome players prefer more economy. So a higher cost curve but with some passive income. I prefer to keep the curve low as you already have a lot to setup but I've seen players succeed with this as well.\r\n\r\n-3 Honorary Avenger\r\n\r\n+1 Helicarrier\r\n+1 Avenger's Mansion\r\n+1 Martial Prowess\r\n\r\n**Conclusion**\r\nHawkeye Aggression is a monster. The deck is very glass-cannon like so you are going to need to pump allies and agilely use your status conditions to get by but you can line 'em up and knock 'em down. Always remember this short comic when Hawkeye is [Mean Swing](/card/06015)ing with random upgrades.\r\n\r\n\r\n![name](https://mcm-podcast.com/wp-content/uploads/2021/07/heyegun.jpg)",
	user_id: 13,
	hero_code: "04001a",
	hero_name: "Hawkeye",
	slots: {
		"01050": 1,
		"01057": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"03025": 3,
		"04002": 1,
		"04003": 1,
		"04004": 1,
		"04005": 2,
		"04006": 2,
		"04007": 2,
		"04008": 2,
		"04009": 2,
		"04010": 2,
		"04022": 3,
		"04040": 1,
		"05023": 1,
		"05033": 1,
		"06015": 3,
		"09037": 3,
		"13012": 1,
		"17023": 2,
		"18011": 1,
		"18018": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"aggression\"}",
	tags: ""
};
var marvelcdb_decklist_11130_default = {
	id: 11130,
	name: "Hitting the Gym",
	date_creation: "2021-07-11T00:45:30+00:00",
	date_update: "2025-09-13T20:51:51+00:00",
	description_md: "You've seen Ms. Marvel as a mall-rat <https://marvelcdb.com/decklist/view/10009/let-s-go-to-the-mall-today-1.0> with dr00 but have you seen Kamala Khan the gym rat? I wanted to like a [Ms. Marvel](/card/05001a) deck and I also wanted to feel [The Power of Protection](/card/01079) and it turns out this mash-up is really fun. So while I thought using new cards like [Fighting Fit](/card/16014) and [First Hit](/card/18015) with Kamala might feel like this... \r\n\r\n![name](https://mcm-podcast.com/wp-content/uploads/2021/07/gymmeme2.jpg)\r\n\r\nthey didn't. This is the MCM deck of the week deck for 7/10/2021!\r\n\r\nYou can catch the audiocast here: https://mcm-podcast.com/2021/07/11/dotw-2-ms-marvel-protection/\r\n\r\nor watch some Gameplay videos here: Coming soon\r\n\r\nor read the write-up right here!\r\n\r\nMs. Marvel - long have I avoided playing this kit. Not because I dislike Kamala. I think she's an amazing character with lots of fun themes and attitude to boot but her kit never really jammed with me. It didn't help she came our around the same time as [Captain America](/card/03001a) who I adore and play constantly, I wanted to find a way to play a reliable [Ms. Marvel](/card/05001a) deck for solo and multiplayer and with the new 1.4 defense ruling Ms. Marvel has a lot to offer. \r\n\r\n**Overview**\r\n\r\nThis deck revolves around keeping Ms. Marvel fighting fit. You are going to want to hover somewhere from 8 to 13 hit points and use the (then) extremely efficient event [Fighting Fit](/card/16014) to be your damage source. With a 1 DEF statline this may seem impractical but almost every card in this deck helps Kamala get there. You want to use your resources wisely to reach this peak damage output in what turns out to be a very aggressive protection deck.\r\n\r\n**The Wombo Combo**\r\n\r\nThere are a few combo pieces you'll want in play to optimize [Fighting Fit](/card/16014). First, you need [Embiggen!](/card/05010). This allows this event to be 2 cost for 7 damage, this far out damage most attack events in the game. On top of that Ms. Marvel can bounce it back to hand so that one card can deal 12 damage in a round, or be saved to deal another 7 next round! You'll want to have your [Biokinetic Polymer Suit](/card/05009) suit in hand as well. An optimized turn might include. Playing Fighting Fit twice (using Power of Protection) for 12 and then a [First Hit](/card/18015) to swing for 14 at the villain all without drawing any additional cards!\r\n\r\n**Mitigation Plans**\r\n\r\nAs mentioned you want to keep your HP high to ensure your [Fighting Fit](/card/16014) is actually worthwhile.  There are many forms of mitigation in this deck.  We have recurring allies to block for Kamala ([Clea](/card/09013) and [Starhawk](/card/16012)) we also have allies that can stun the villain ([Iron Fist](/card/09014) and [Mockingbird](/card/01083)). These allies aren't great at thwarting but hopefully combined with [Sneak By](/card/05004) they can maintain some threat balance.\r\n\r\nOn top of allies we have lots of protection cards to help out. First [Perseverance](/card/13033) this is the card I'm least convinced on. It's nice to have that tough status on Kamala. It allows you to heal up and stay that way for [Fighting Fit](/card/16014) but can often be drawn at the wrong time. You could consider a [Hard Knocks](/card/19016) but I wanted to keep my cost curve a bit lower. Ultimately, this card serves it's purpose and is cheap so it's been kept. [Momentum Shift](/card/09016) is a game changer with Kamala. You can heal for 2 (setting up [Fighting Fit](/card/16014)) and deal 2 (or 4 with Embiggen). This lets you clear guard minions and enable your triggering conditions! It also means in the villain phase you don't HAVE to exhaust and bounce [Wiggle Room](/card/05005) to stay healthy - because you can heal up and smash!\r\n\r\n[First Hit](/card/18015) is a really interesting card. It can be used as a 1 for 2 damage attack (4 with Embiggen) or it can be used as mitigation. Wait? A mitigation attack? How does that work. Let's say a [Hydra Bomber](/card/01110) is attacking you. You can play first hit to eliminate the attacker BEFORE it damages you! Pretty neat. But there's more. Maybe [Thomas Edison](/card/05027) is the one attacking you, well you can [Embiggen!](/card/05010) to boost that first hit to 4 and clear the minion to avoid damage. Wait there's more. Do these minions even lift? Let's say [Madame Hydra](/card/01181) is swinging at you. And you don't want her to stick any damage. You can play [First Hit](/card/18015) boost it to 4 damage with [Embiggen!](/card/05010) bounce it and play it again to kill her all before she swings!\r\n\r\n[Endurance](/card/05023) is the final card to help out with [Fighting Fit](/card/16014) by boosting your max HP to 13 you are able to sustain some damage to leave room for [Momentum Shift](/card/09016) all while keeping your [Fighting Fit](/card/16014) boost enabled. We run 3 copies because often one is spent early as a resource but we want to get one out on the first pass.\r\n\r\n**What to Aamir?** \r\n\r\nWith Aamir you want to set up your combos. Placing a [The Power of Protection](/card/01079), [Momentum Shift](/card/09016) and [Fighting Fit](/card/16014) sets up an end of deck turn for healing and 9-14 damage which can be game ending for the villain. Depending on health and status you may want to put different allies on the bottom and never forget. You'll have a card in your deck that allows you to shuffle those Aamir'd cards. [Clea](/card/09013)!\r\n\r\n**What to Bruno?**\r\n\r\nA lot of your deck is a bit situational. Maybe you draw into [Momentum Shift](/card/09016) when at full health? Stash it under Bruno. Maybe you draw [Fighting Fit](/card/16014) but you are down on health. Save it for a sunnier day. Same goes for other situational mitigation like [Perseverance](/card/13033) and [Wiggle Room](/card/05005).\r\n\r\n**What's flapping?**\r\n\r\nUnflappable may seem like an odd choice. Remember as of RRG 1.4 Wiggle Room now counts as a defense action. So if you play [Wiggle Room](/card/05005) and avoid all damage you can now draw 2 cards instead of 1. Even if you exhaust to bounce the card and play it again you could draw 3 cards which is great for setting up big turns.\r\n\r\n**Hot Swaps**\r\n\r\nSome swaps to consider.\r\n\r\n-3  Perseverance\r\n\r\n+3 [Hard Knocks](/card/19016)\r\n\r\nYou get the same effect but with additional attacks! Also helps clear minions.\r\n\r\n-1 [Endurance](/card/05023)\r\n\r\n+1 [First Hit](/card/18015)\r\n\r\nI'd probably recommend this one as 3 Endurance is overkill and first hit has some in so handy.\r\n\r\n-3 [Perseverance](/card/13033)\r\n-2 [Endurance](/card/05023)\r\n\r\n+3 [Hard to Ignore](/card/16017)\r\n+2 [Side Step](/card/14015)\r\n\r\nThis is a large change. You are going to trigger [Unflappable](/card/09020) quite a bit more but you'll hopefully set up large thwart removals with [Hard to Ignore](/card/16017)\r\n\r\n![name](https://mcm-podcast.com/wp-content/uploads/2021/07/gymmeme1.jpg)\r\n\r\nI hope like me you consider trying out [Kamala Khan](/card/05001b) in an all new green tint. She can be super fun in protection which is what she came packaged with just make sure to do some extra stretches and keep yourself [Fighting Fit](/card/16014)!",
	user_id: 13,
	hero_code: "05001a",
	hero_name: "Ms. Marvel",
	slots: {
		"01079": 2,
		"01083": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"05002": 1,
		"05003": 3,
		"05004": 3,
		"05005": 2,
		"05006": 1,
		"05007": 1,
		"05008": 1,
		"05009": 1,
		"05010": 1,
		"05011": 1,
		"05023": 3,
		"09013": 1,
		"09014": 1,
		"09016": 3,
		"09020": 1,
		"13018": 1,
		"13033": 3,
		"16012": 1,
		"16014": 3,
		"18015": 2
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: "solo, multiplayer, theme"
};
var marvelcdb_decklist_11201_default = {
	id: 11201,
	name: "The Giving Tree",
	date_creation: "2021-07-13T11:05:22+00:00",
	date_update: "2026-09-26T19:21:20+00:00",
	description_md: "<I am groot I 'am groot' I am, groot, I, am, groot, I am groot I am 'groot I am groot,...>*\r\n\r\n![the_giving_tree](https://i.imgur.com/fTsx4Nl.png)\r\n\r\n*_Translated from groot_\r\n\r\n**The Giving Tree**\r\n\r\nMany multiplayer games include a 'holy trinity' of classes, tank, support, and dps, along with the mantra: 'If the tank dies, it's the healer's fault. If the healer dies, it's the tank's fault.  And if the dps dies, it's their own damn fault!'  For most multiplayer games of Champions, I find myself generally building self-sufficient decks, and I see that most of the community follows this strategy as well.  I am here to buck that trend with a full tank/support build for Champions that excels in multiplayer.  This is *not* a solo deck, but can work in 2-4 player by focusing all your attention on allowing other heroes and their decks to work at their fullest potential.\r\n\r\n**The Tank**\r\n\r\nGroot's 3 DEF is powerful for allowing him to 'defend and take no damage. \r\n This is supplemented by Groot's amazing ability in _Flora Colossus_.  Included in the deck is [Armored Vest](/card/01081) to bring his DEF 4.  Additionally, there are 3 copies each of [Desperate Defense](/card/09015) and [Never Back Down](/card/14014), increase his DEF by another 2 and reward you for taking no damage (more on that later).  And finally, Groot has his own [Fruition](/card/16002) to help refill his counters.  In a ping, [Root Stomp](/card/16005) can be used as well.  All of these combine together to allow Groot repeated blocks while staying healthy.\r\n\r\n**The Support**\r\n\r\nDefending for your fellow heroes is one thing.  Defending while getting rewarded for it is another.  There are four cards in the deck that reward you when you defend and take no damage: [Desperate Defense](/card/09015), [Never Back Down](/card/14014), [Hard to Ignore](/card/16017), and [Unflappable](/card/09020).  Play Desperate Defense or Never Back Down, defend while taking no damage, draw a card with Unflappable, remove threat off the main scheme with Hard to Ignore, and either ready or stun the attacking enemy.  Rinse and repeat until you've won.\r\n\r\nThe above cards are either events or only work once per turn, but there are a few additional support options if you choose to defend multiple times per turn.  [Dauntless](/card/16016) pings enemies every time you are attacked (if you can stay at 10 or more hitpoints), and [Electrostatic Armor](/card/10031) pings every time you defend, even if you take damage.\r\n\r\nThe supporting doesn't stop there.  Groot has his own [\"We Are Groot\"](/card/16006), as well as [Get Behind Me!](/card/01078), [The Night Nurse](/card/09019), [Down Time](/card/05033), and [Endurance](/card/05023).\r\n\r\n- [\"We Are Groot\"](/card/16006) is valuable to further protect your fellow heroes.  It is also the perfect card to play just before swapping quickly to alter-ego to refill on growth counters.\r\n- [Get Behind Me!](/card/01078) is perfect for stopping things like [Shadow of the Past](/card/01190), [Advance](/card/01186), and other nasty treacheries depending on the scenario.\r\n- [The Night Nurse](/card/09019) can help cleanse other heroes from being stunned or confuse.  You won't need to worry about using it on yourself that much as you won't be attacking or thwarting that often, but occasionally you will want to play [\"I am Groot\"](/card/16003) or [\"I. AM. GROOT!\"](/card/16004) if you have a big stack of growth counters.\r\n- [Down Time](/card/05033) and [Endurance](/card/05023) are to be played under other the control of other heroes.  It further helps keep them healthy and also keeps your deck thin.  Generally, don't really play them for yourself as they aren't typically needed.\r\n\r\n**The Economy**\r\n\r\nThe deck's economy is very low-cost, having only 8 cards, 20%, costing 2 or higher.  For this reason, the usual staples of [Energy](/card/01088), [Genius](/card/01089), [Strength](/card/01090), and [The Power of Protection](/card/01079) are absent, and a few other key cards have been included to help fuel the economy.\r\n- [Assess the Situation](/card/12033) allows you to get the most out of your hands each turn, either being usable as a resource or playable to draw additional cards on the next turn.\r\n- [Fertile Ground](/card/16007) draws additional cards and provides extra tokens.  Although you won't flip often, it is a helpful for accelerating your gameplan when you do.  Additionally, it can help refill more counters after an ill-timed Wilt.\r\n- [Deft Focus](/card/16024) helps make Groot's _**superpower**_ cards cheaper.  Not many of them are a priority, but it does allow you to cheaply play [Entangling Vines](/card/16008), [Lashing Vines](/card/16009), [Vine Shield](/card/16010), and [Vine Spikes](/card/16011).  Even if you don't use them, they will help by thinning your deck.\r\n- [Nerves of Steel](/card/14017) may seem a bit out of place in a deck with only 6 defense events, but you will find that you draw through your deck quite quickly, so it definitely gives a return on investment.\r\n- [Unflappable](/card/09020) has two copies because it is so central to the deck running smoothly.  It will trigger nearly every turn due to _Flora Colossus_, even early in the game before you have set up.\r\n\r\n**Customising Your On Your Own**\r\n\r\nThere are quite a few options available depending on player count, what other heroes are the table, and tailoring for specific encounters.\r\n- [Flora and Fauna](/card/16020) is incredible if there's a Rocket Racoon on the board.  You can gain some more growth counters and attack or flip and recover, or you can refill ammo on one of Rocket's weapons and allow him to fire it again.\r\n- Endurance will greatly depend on which heroes accompany you and how many heroes there are.  In general, i like to have x-1 Endurance, where x=number of heroes.  The reason for this is that Groot typically doesn't want it himself.  So with a playset of three, you can give every other hero +3 hitpoints and a free heal.  It's also very helpful for an expert campaign to keep everyone topped off from one scenario to the next.\r\n- Now that [Venom](/card/20001a) is on the site, [Crew Quarters](/card/20029) is a wonderful replacement for [Down Time](/card/05033) which serves a similar purpose but is a bit easier to use (and sharable if multiple identities happen to be in alter-ego).  Definitely give this one a try!\r\n- [Med Team](/card/01080) can be used in lieu of or in addition to Down Time and Endurance to help keep everyone healthy.  It has the added benefit of healing allies as well, but the cost is higher than most other cards, so it might be a difficult spend.  If you find that difficult, but really want the healing, [First Aid](/card/01086) is another perfectly viable alternative.\r\n- [Indomitable](/card/01082) isn't included here, but it can be quite useful.  I occasionally use one copy as a way to help Groot ready if Unflappable draws him a Desperate Defense or Never Back Down.  It's not in the main build because you can use [Lashing Vines](/card/16009) in a pinch.\r\n- [Preemptive Strike](/card/05014) can be helpful for pulling even more attacks to you.  On low-ATK villains like The Collector, it can be a useful strategy that won't waste that many growth tokens.  It will also give your more mileage out of [Nerves of Steel](/card/14017).\r\n- If threat is a major concern, [Bait and Switch](/card/15030) can help supplement dealing with it, but I generally find that [Hard to Ignore](/card/16017) is enough.  Neither one can deal with side schemes or crisis icons anyway.\r\n- If you want to flip more often, you can include some allies to help block for you, like [Clea](/card/09013), [Iron Fist](/card/09014), [Ironheart](/card/13018), [Mockingbird](/card/01083), or [Multiple Man](/card/14012).\r\n\r\n**The Final Word**\r\n\r\nI'd like to remind again that this is not a solo deck.  It struggles with side schemes and dealing meaningful damage to minions.  It also moves at a glacier's pace for taking down the villain.  but in a multiplayer setting, you can help keep your team alive so that they can do their job, dealing with side schemes, minions, and helping to defeat the villain.\r\n\r\nThis deck was honestly a blast to put together, and for me, it's incredibly fun to play as well.  I've played it through many scenarios with varying player counts, and it feels satisfying to support my fellow players so that they can have incredibly impactful turns, keeping all of their items, being free of statuses, and staying healthy.  Play this if you want to be the solid oak that others can lean on.  Sometimes it's a thankless job, but hopefully your team will appreciate you, The Giving Tree.",
	user_id: 5,
	hero_code: "16001a",
	hero_name: "Groot",
	slots: {
		"01078": 2,
		"01081": 1,
		"05023": 2,
		"05033": 1,
		"09015": 3,
		"09019": 1,
		"09020": 2,
		"10031": 1,
		"12033": 3,
		"14014": 3,
		"14017": 1,
		"16002": 2,
		"16003": 2,
		"16004": 2,
		"16005": 3,
		"16006": 1,
		"16007": 1,
		"16008": 1,
		"16009": 1,
		"16010": 1,
		"16011": 1,
		"16016": 1,
		"16017": 3,
		"16024": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: "multiplayer, theme"
};
var marvelcdb_decklist_113_default = {
	id: 113,
	name: "Iron Hulk",
	date_creation: "2019-11-07T11:53:31+00:00",
	date_update: "2026-09-29T03:43:41+00:00",
	description_md: "On launch weekend, I let the rest of my team choose their heroes and aspects first and I was left with aggression. I started looking through the cards and decided to build a deck completely around two cards: Hulk and Repulsor Blast. \r\n\r\nThis is the deck that resulted and I couldn’t be happier with it! I had an absolute blast playing it and ended up actually being very good. Building Ironman and hitting repulsor blasts consistently for 7+ damage is amazing. \r\n\r\nIf you’re playing with a protection player, you can even keep Hulk on the board for an insanely long time. Even if he is healed for 2-damage twice, the amount of damage you ultimately get out of Hulk is absurd.",
	user_id: 34,
	hero_code: "01029a",
	hero_name: "Iron Man",
	slots: {
		"01030": 1,
		"01031": 3,
		"01032": 2,
		"01033": 1,
		"01034": 1,
		"01035": 1,
		"01036": 1,
		"01037": 1,
		"01038": 2,
		"01039": 2,
		"01050": 1,
		"01053": 3,
		"01054": 2,
		"01055": 2,
		"01056": 3,
		"01057": 2,
		"01083": 1,
		"01085": 3,
		"01087": 3,
		"01088": 1,
		"01090": 1,
		"01092": 1,
		"01093": 2
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"aggression\"}",
	tags: ""
};
var marvelcdb_decklist_11315_default = {
	id: 11315,
	name: "A Confusing Creature With A Confusing Gun v1.2",
	date_creation: "2021-07-17T18:29:38+00:00",
	date_update: "2026-09-06T09:05:10+00:00",
	description_md: "_So MTS and Nebula are out, and there's a couple small changes I've made._\r\n\r\n-1 [Cosmo](/card/17020), +1 [Martinex](/card/21065).  _I noted this in the comments, but Martinex is basically a better Cosmo, since you don't really want to use Cosmo that much in this deck anyhow, given you don't really want to discard._\r\n\r\n-1 [Down Time](/card/05033), +1 [Crew Quarters](/card/20029).  _Down Time was here to give additional value for when you flip to heal, and Crew Quarters does an even better job by allowing you to heal without needing to exhaust yourself.  This is better for turns when you don't need to exhaust, but still have a bit of damage to heal, and still works just as well as Down Time for the turns when you do._\r\n\r\n-1 [Booster Boots](/card/16052), +1 [One Way or Another](/card/22015).  _Booster Boots was just here as an extra Tech upgrade for card draw that had an upside if you found it, and One Way or Another draws more cards for less resource investment.  Admittedly, you now have a Side Scheme you probably need to take care of, but with how efficiently this deck annihilates threat, it's not usually an issue, and can often lead to drawing even more cards, through [Clear the Area](/card/04049) and [Skilled Investigator](/card/04047).   I'm almost never sad to use this card, and it helps you blow through your deck that much faster._\r\n\r\nThe day that Venom got spoiled and I saw [Sonic Rifle](/card/20015), I knew it would be insane in good ol' Rocket.  Rocket likes flipping down fairly often in order to turn his spent tech upgrades into card draw, and being able to Confuse the villain on demand makes this trivial to pull off.  Putting that ability on a tech upgrade itself? \r\n\r\nYes please.\r\n\r\n### **An Extremely Confusing Gun**\r\n\r\nWhat makes [Sonic Rifle](/card/20015) so good in Rocket isn't that you can flip down and trash it for card draw, it's that once you get it out it should have more or less infinite charges.  2 [Battery Packs](/card/16034) and 2 [Salvages](/card/16033) for Battery Packs give eternal life to this gun, and Rocket's card draw on either form should cycle the deck fast enough that Sonic Rifle should always have a charge when you need one.  I often play 2 player, and once Rocket has it down, it provides enough Confuses for both players easily.\r\n\r\nNow, we still want to play our other weapons and kill minions in order to draw more cards (and kill the Villain eventually), and this darn Sonic Rifle takes away one of the Restricted slots we have.  Fortunately Venom also gave us [Side Holster](/card/20021)!  What a nice symbiotic horror from space.  This enables us to play Sonic Rifle while also having 2 free hands for weapons with more lethality, which is nice, because it has the side benefit of letting us hold more Tech items, which lets us draw more cards.\r\n\r\n### **A Confusingly Low Amount of Justice**\r\n\r\nOne thing that I found while playing [Aggression Rocket](https://marvelcdb.com/deck/view/117349) through the GMW campaign (paired with his best bud, [Protection Groot](https://marvelcdb.com/deck/view/117350)) is that I basically never wanted to use Rocket's basic attack.  First of all, it's only 1.  Sure, [Cybernetic Skeleton](/card/16035) eventually might make it 2, but that's beside the point, mainly because Rocket can boost his Thwart to 3 natively as well with [Thruster Boots](/card/16039).  [Heroic Intuition](/card/01065) boosts it to 4, and at this point [I've Got a Plan](/card/16030) hits for 5, and you just end up annihilating threat.\r\n\r\nSince your basic Thwart action carries so much weight, you don't really need a lot of other cards in your deck to take care of your primary function.  \r\n\r\nI like card draw, and Rocket likes card draw too.  Really, everyone likes card draw.  [Clear the Area](/card/04049) makes the cut, because it removes threat and draws cards.  For similar reasons, [Skilled Investigator](/card/04047) is also great value, since it costs 0 and also draws cards -- potentially quite a few, depending on the scenario.\r\n\r\nSeeing as you annihilate threat, [Turn the Tide](/card/15015) is a no brainer, and has been in basically every Justice deck since the card was printed.  I'm only running 2 copies because gosh darn it getting to only 40 slots is hard.\r\n\r\nBeyond that, I've chucked a copy of [Making an Entrance](/card/20013) into the deck.  I tried out several cards in this slot, and having a little extra reach on your Thwarting for the cost of 1 just worked out best with the rest of the deck.  The extra heal is usually pretty easy to pull off as well, and is a nice perk on top.  This is probably the most flexible slot, though, and several cards aren't bad here.  If you're playing Solo, you can probably swap this out for Turn the Tide and end up being just fine for Thwarting.\r\n\r\n### **Confusingly Basic**\r\n\r\nThe most confusing card in here is probably [C.I.T.T.](/card/17021)  Honestly, I just don't think much of it.  It's 2 to play, and then *another* 2 to use to merely ready your hero.  I had another version of this deck in my testing of Sonic Rifle, but I kept running into a problem, mostly in multiplayer.  Since Rocket's main pull toward Justice is his high Thwart value, if you get in a situation where you are exhausted or get confused and can't thwart that turn, you end up slowly falling behind.\r\n\r\nThen I started playing with Drax, and after messing with both Protection and [my Aggression deck](https://marvelcdb.com/decklist/view/10597/drax-has-got-a-gun-drax-aggression-1.0), I found that C.I.T.T. was actually fairly reasonable with high enough base stat values.  However, just throwing C.I.T.T. in the deck didn't solve much, since there were already a lot of valuable 2+ cost things in the deck, and you really want to play a lot of the 1-cost things as well, meaning that it was hard finding the time and resources to both play and use C.I.T.T.\r\n\r\nThus enters [The Power in All of Us](/card/13024).  This enables you to both play *and* use C.I.T.T. for a fairly reasonable rate.  This also lets the deck have 6 different 2-resource cards to use with it, which is a pretty good percentage of your deck, especially once you have gone through it once.  I tried this deck with 2 copies of Power, but running so many resource cards can lead to too many hands where you have 3 resource cards and nothing to do with them, especially the 2nd time through the deck.  It's weird, but 1 copy just smooths things out more.\r\n\r\n[TPiAoU](/card/13024) sucks on its own, though, so throwing in a lot of high value (or just cheap cost -- sorry [Cosmo](/card/17020)) neutral Allies helps make TPiAoU a good draw a good amount of the time.  There's 8 targets for it, and once C.I.T.T. is down, it always has a target.  So far, I haven't been sad.\r\n\r\nBeyond that, I'm playing [Down Time](/card/05033), because we already have [Cybernetic Skeleton](/card/16035) for HP, and being able to REC for more when we flip to convert Tech upgrades into cards adds more value to the flip.  [Booster Boots](/card/16052) aren't really here so much for their damage protection as they are here because I wanted another cheap Tech upgrade that I could trash for cards.\r\n\r\n### **I'm Confused Why You Didn't Include...**\r\n\r\nSo the original version of this deck had [Swift Retribution](/card/15014) in it, which kinda makes sense, seeing as you're confusing the Villain, so the Scheme never actually occurs.  This is more or less fine, but just not that good in Rocket, who wants to flip fairly often.  If you burn a Confuse to do 4 damage, you're not going to have that Confuse for when you flip down to Recover/draw, so effectively you're *still* going to have the Villain scheme, you're just delaying it.  I'm sure there's a deck where you try and stay in hero form as much as possible and use your Confuse effects to play Swift Retribution, but I don't think Rocket is the deck for it.  With Retribution at 1 cost *and* a scheme activation, I'd much rather just play Turn the Tide.\r\n\r\n[Scare Tactic](/card/20012) is just worse [Turn the Tide](/card/15015), and we don't have slots for [Worse Turn the Tide](/card/20012).  [\"Think Fast!\"](/card/19031) is another fun card for Guardians, but it's 100% unneeded once Shock Rifle hits the table.",
	user_id: 8757,
	hero_code: "16029a",
	hero_name: "Rocket Raccoon",
	slots: {
		"01065": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01092": 1,
		"04047": 1,
		"04049": 3,
		"05033": 1,
		"13018": 1,
		"13019": 1,
		"13024": 1,
		"15015": 2,
		"16030": 2,
		"16031": 2,
		"16032": 1,
		"16033": 2,
		"16034": 2,
		"16035": 1,
		"16036": 1,
		"16037": 1,
		"16038": 2,
		"16039": 1,
		"16047": 1,
		"16052": 1,
		"17020": 1,
		"17021": 1,
		"18019": 1,
		"20013": 1,
		"20015": 2,
		"20021": 1
	},
	ignoreDeckLimitSlots: null,
	version: "2.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: "solo, multiplayer"
};
var marvelcdb_decklist_11340_default = {
	id: 11340,
	name: "Venom Confuse Lock! ",
	date_creation: "2021-07-18T12:37:35+00:00",
	date_update: "2026-09-24T09:34:22+00:00",
	description_md: "Hi! I'm IlEmperatore, a Spanish YouTuber who dedicates his channel exclusively to share Marvel Champions content since the game came out: https://www.youtube.com/ilemperatore\r\n\r\nThe idea of this deck is so simple: 10 cards to confuse the enemy, like [Concussive Blow](/card/05031) [\"Think Fast!\"](/card/19031) [Behind Enemy Lines](/card/20002) and [Sonic Rifle](/card/20015) and 6/11 cards to deal a lot of damage to a confused enemy, like [Scare Tactic](/card/20012) [Swift Retribution](/card/15014) or the mentioned [Concussive Blow](/card/05031) or [Sonic Rifle](/card/20015).\r\n\r\nIt's an agressive deck at the same time that you can turn when you want to heal yourself with basic 4 recuperation and 3 more with [Project Rebirth 2.0](/card/20007).\r\n\r\nSo awesome deck. Take care! :D",
	user_id: 6910,
	hero_code: "20001a",
	hero_name: "Venom",
	slots: {
		"01059": 1,
		"01062": 2,
		"01065": 1,
		"01083": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"05031": 3,
		"15014": 3,
		"19031": 3,
		"20002": 2,
		"20003": 2,
		"20004": 1,
		"20005": 3,
		"20006": 2,
		"20007": 1,
		"20008": 1,
		"20009": 1,
		"20010": 2,
		"20011": 1,
		"20012": 3,
		"20015": 2,
		"20021": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var marvelcdb_decklist_12273_default = {
	id: 12273,
	name: "Gamora - Confusingly Stunning (Undefeated on Expert)",
	date_creation: "2021-08-21T21:36:36+00:00",
	date_update: "2026-09-27T22:49:13+00:00",
	description_md: "This Gamora deck is lit! I might be a bit late to the Gamora-party but I’d like to share this deck anyway, since I’ve head such great success with it. The deck has been refined a lot and I hope you will enjoy it as much as I do.\r\n\r\n**The idea**\r\n\r\nMake up for Gamora’s poor survivability and card draw with crazy villain control and, well you guessed it, card draw. At the same time, this deck abuses Gamora’s strength by having a bunch of attack events, 15 to be precise. It all comes together into a crazy synergy fiesta. \r\n\r\n**The strategy**\r\n\r\nThe aim of the game is to get your resource engine going asap, and this is what you mulligan for, namely [Martial Prowess](/card/10018) and [Keen Instincts](/card/18009). However, the cool thing with Gamora is that she is pretty much ready from the get-go, and this deck is no exception; you can stun, confuse and chump block with allies right away. Once you get your engine going the real fun starts. Combine this with [Gamora's Sword](/card/18010) and you will dish out loads of damage. \r\n\r\n**Noteworthy cards**\r\n\r\n[Drop Kick](/card/10014) is the real MVP of this deck, and it is pretty much “free” once the resource engine is up. [Concussive Blow](/card/05031) is there to give you some briefing room in alter ego, and allow you to get some crazy card draw with [Hall of Heroes](/card/06017), AE-action and [Conditioning Room](/card/18008). [Press the Advantage](/card/04043) is another great way to draw cards. It's actually pretty insane when you think of it; 3 damage (with the sword), 1 card draw and 1 thwart for the cost of 1. Both [Spider-Girl](/card/04040) and [Mockingbird](/card/01083) help you reap the benefits of this card as well. \r\n\r\n[Plan of Attack](/card/18013) might seem a bit odd at first glance, but it works really well in this deck. 15/40 cards are attack events so you will likely hit something, and it also helps you rush through the deck faster to find the oh so desirable resource generators. \r\n\r\n**Considerations**\r\n\r\nWell, as previously mentioned, I've refined the deck a lot. You could switch 1 [Plan of Attack](/card/18013) for [Helicarrier](/card/01092), but I've found the [Helicarrier](/card/01092) to simply be too expensive and slow for this deck. I guess it's more beneficial in a multiplayer environment.   \r\n\r\nYou could also switch [Down Time](/card/05033) for [Endurance](/card/05023) if that suits your play style better. In my opinion it's a great addition since it's a cheap upgrade that you can discard vs some treachery cards, and you will preferably only switch to AE with 3+ counters on [Hall of Heroes](/card/06017), so one big chunky heal for one exhaust is perfect. \r\n\r\nI know that a lot of people prefer [Clobber](/card/18012), and you could for sure change [Press the Advantage](/card/04043) for it. However I've found [Clobber](/card/18012) to not only be slower than [Press the Advantage](/card/04043) but also more situational. You will almost always have crowd control going. \r\n\r\n[Hall of Heroes](/card/06017) could be switched for one [Hand Cannon](/card/16046) if that's your jam. \r\n\r\n**Undefeated on expert you say?**\r\n\r\nWell yeah, thus far. I haven't played vs all scenarios. Below are the current ones I've cleared fairly easy on expert:\r\n\r\nEdit: I'm updating this list as soon as I've cleared something else. The deck is still undefeated on expert. \r\n\r\n- Rhino\r\n- Klaw\r\n- Ultron\r\n- Mutagen Formula\r\n- Red Skull box\r\n- Brotherhood of Badoon\r\n- Kang (new)\r\n- Infiltrate the Museum (new)\r\n- Escape the Museum (new)\r\n- Nebula (new)\r\n\r\n\r\n\r\nI'd appreciate any feedback you can give. Hope you want to give this one a go.",
	user_id: 16103,
	hero_code: "18001a",
	hero_name: "Gamora",
	slots: {
		"01055": 1,
		"01083": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"04040": 1,
		"04043": 3,
		"04049": 3,
		"05031": 3,
		"05033": 1,
		"06017": 1,
		"10014": 3,
		"10018": 1,
		"13018": 1,
		"18002": 1,
		"18003": 2,
		"18004": 2,
		"18005": 2,
		"18006": 2,
		"18007": 2,
		"18008": 1,
		"18009": 2,
		"18010": 1,
		"18013": 2
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"aggression\"}",
	tags: "solo"
};
var marvelcdb_decklist_12837_default = {
	id: 12837,
	name: "Local Woman With Family Issues Steals Overpriced Paperweight",
	date_creation: "2021-09-18T15:49:50+00:00",
	date_update: "2026-09-14T18:28:42+00:00",
	description_md: "![Nebula](https://i.imgur.com/6mwqzKY.jpeg)\r\n\r\nI was initially hesitant on Nebula.  I was worried that her **techniques** were going to be too unwieldy and just not fun to use.  But then I tried her out, and she's actually pretty fun.\r\n\r\nLike always, in this write-up I'm going to discuss the card options, the strategy, and finally some options for customising your own version.\r\n\r\n**The Cards**\r\n\r\n*Allies* - There's quite a few allies in here.  Most of them are guardians traited to gain some benefit from [Knowhere](/card/17022), helping to subsidise playing them and also give you an extra ally slot.  [Eros](/card/22011) helps with the confusion strategy (just remember he only confuses minions), [Groot](/card/16047) can help with your defense, and [Rocket Raccoon](/card/16019) murders minions (including your dear old sister).  A lot of people seem cool on [Venom](/card/22013), but he's great solo.  You can easily keep the threat on the main scheme under control; additionally, his consequential happens after he's finished his activation, so if you use him to thwart the main scheme and clear it, he only takes 1 consequential.  And finally, there's [Wraith](/card/22012) who has a couple main options: you can cancel some nasty boosts cards if the scenario has some nasty ones, or if it doesn't, just attack for 3 and block--ezpz.\r\n\r\n*Events* - This deck wants to capitalise on thwarting with Nebula and keeping enemies confused (especially the villain).  Guardians thankfully have some wonderful tools for that, namely: [\"Think Fast!\"](/card/19031), which is a cheap, easily-playable confusion event, and [Scare Tactic](/card/20012), which is a cheap damaging event only usable against confused enemies.\r\n\r\nAdditionally, the deck includes [Daughters of Thanos](/card/22022), because it's just straight up money.  If you play with a Gamora hero or play your own, there's a lot of value here.  Just keep in mine that you must have a Gamora Hero or Ally (not Alter-Ego or Minion) to play it.  And finally, there's [Making an Entrance](/card/20013), which is a decent way to push your thwart power when you need it, heal when you need it, and occasionally, both.  Keep in mind that you still get value if you only got 2 extra thwart or just healed 2; don't feel that you must get both to trigger, especially if you really need the extra thwart or healing; just treasure those moments when the stones align and you get exactly 2 THW which results in 2 healing.\r\n\r\n*Supports* - [Crew Quarters](/card/20029) is here to help you heal up when you swap to Alter-Ego to help you save your actions mostly to THW.  Definitely use your REC if you find yourself really low though.  [Helicarrier](/card/01092) is just really great in practically any deck, and [Knowhere](/card/17022) will give you a little extra acceleration drawing through your deck.\r\n\r\n*Upgrades* - [Heroic Intuition](/card/01065) helps you focus Nebula on thwarting, and [Skilled Investigator](/card/04047) rewards you for defeating side schemes (be sure to include extra copies for your fellow heroes in multiplayer).  [Sonic Rifle](/card/20015) is a great complement to [\"Think Fast!\"](/card/19031) and [Scare Tactic](/card/20012), essentially being double the cost for two uses.  it's a little more difficult to play, since it's twice as expensive and takes at least two turns to use, but it provides a lot of flexibility, confusing or doing 3 damage, depending on your needs.\r\n\r\n*Nebula's Cards* - You don't have a choice.  You gotta take 'em, but Nebula has some great cards, and there's some decent strategy to cover here.\r\n\r\n*Gamora* - [Gamora](/card/22002) is wonderful but definitely a double-edged sword (in some cases literally), getting a decent ally for the cost and also triggering any techniques you may have (more on that later), and running away the moment you see any [Shadow of the Past](/card/01190) and turning on you.  Thankfully again, you can knock her around a bit and convince her to see reason, then she can potentially get her own [Lethal Weapon](https://cdn.discordapp.com/attachments/747859924159299606/887459924127400007/image4.jpg).  Because it attaches to Gamora, it can go on Hero, Ally, or Minion Gamora.  Just be careful that if you draw [Old Rivals](https://cdn.discordapp.com/attachments/747859924159299606/887459923900923944/image3.jpg), her Hero or Ally will attack you as well, not the Minion.\r\n\r\n*Nebula Events* - Keep in mind that [Combat Ready](/card/22009) is an Alter-Ego only action, but thanks to all the confusion you have, you'll be able to easily use this.  Thankfully, both options are very good.  The first option shuffles 2 of your _**techniques**_ back into your deck.  If your deck is looking a bit thin, and your discard is full of techniques, definitely use this option.  The second discards from your deck until you find a _**technique**_, puts it into play *for free*, and activates its special immediately.  There's a lot of value here, but keep in mind that you do *not* get to trigger your *Cybernetic Upgrades* ability since it only triggers when you play them from your hand normally.  If it did, you'd absolutely never choose the first option though.  As a general rule of thumb, I typically choose the first option with a smaller deck and the second option with a larger deck.\r\n\r\nThe other event is [Lethal Intent](/card/22010).  With this card, you can trigger *all of your upgrades*, but that's not necessarily always the best strategy, but more on that later.  There are 3 copies of this, so don't feel that you need to hold onto copies for some crazy combo; it'll come around again.\r\n\r\n*Nebula's Ship* - it's a free <span class=\"icon-wild\"></span> on anything you need it for.  It's not too complicated.  Play it always and be happy you aren't putting evasion counters on it.\r\n\r\n*Nebula's* _**Techniques**_ - [Cutthroat Ambition](/card/22004) and [Weapons Master](/card/22007) are your bread-and-butter thwart and damage options.  [Unyielding Persistence](/card/22006) and [Wide Stance](/card/22008) give a lot of defensive value, protection you from statuses and reducing damage from attacks.  Wide Stance additionally helps scout for some awful boosts and encounter cards (the value of this card is severely underrated), and Unyielding Persistence gives Nebula a tough, which is always welcome.\r\n\r\n\r\n**Strategy**\r\n\r\n*First, a Comment on Combat Protocols* - One of the main things for Nebula is how different she plays to other heroes.  While there are some similarities, no other hero plays exactly like her.  Thanks to her hero ability, *Combat Protocols*, at the beginning of your turn, you must trigger all of her _**techniques**_ in play.  This may seem simple, just resolving them one at a time, but there is actually a little nuance to this.  As explained earlier, Nebula's primary damage and thwarting _**techniques**_ are [Cutthroat Ambition](/card/22004) and [Weapons Master](/card/22007).  If you happen to have both out, definitely trigger Weapons Master first so it gets the passive benefit from Cutthroat Ambition (Overkill and Piercing).  Definitely trigger either of them before [Evasive Maneuvering](/card/22005) so you can bypass Guard, Patrol, or Crisis; the Stun or Confuse won't matter until later in the round anyway.  For the most part, it doesn't tend to matter after that, but triggering [Wide Stance](/card/22008) will give you a better idea of what the villain is going to do that turn to decide how you may way to resolve [Evasive Maneuvering](/card/22005), and just be careful with attacking any Retaliate enemies, but if you resolve [Unyielding Persistence](/card/22006) last, you won't lose right away to some ping damage.  If the retaliate on the only enemy in play might defeat you though, that may be the right strategy, so try to keep that in mind.\r\n\r\nThe main strategy for this deck has been explained above, but it's quite simple: confuse the villain, win.  There are a few bits and bobs here and there, but that's the basic strategy.  Keep the villain confused with [\"Think Fast!\"](/card/19031), [Sonic Rifle](/card/20015), and confuse minions with [Eros](/card/22011).  Use the confusion to swap when you need to so you can get free* _**techniques**_ with Nebula's Alter-Ego ability.  Punch confused enemies with [Scare Tactic](/card/20012) and [Sonic Rifle](/card/20015).  There's a lot of great allies who can help with damage and block for you.  Nebula should spend as much time as possible using her basic action to thwart.\r\n\r\n* *Her ability is only helpful if you have* _**techniques**_ *in hand*\r\n\r\nAll of Nebula's _**techniques**_ have a passive effect that you will get for effectively one turn, no matter how often you flip to Alter-Ego.  You also get one strong special effect at the beginning of your turn only if you are in hero forum, so spending time in Alter-Ego is just delaying the effectiveness of them.  So why is this deck trying to confuse the villain and swap a lot?  Because of *Cybernetic Upgrades*, which effectively gives you two free upgrades per swap (terms and conditions apply: you need one in your hand after you swap and draw another before the next turn, but the value is great).  So definitely don't swap just to keep her _**techniques**_ out longer since you're really just pushing back any value you had from them, but if you have one in your hand that you won't get any immediate value from, go ahead and swap to play it, draw up, and hope you get another next turn and play that one 'for free' too.\r\n\r\n[Lethal Intent](/card/22010) is a great card in terms of value and fun factor, but be careful with trying to go too big.  Sometimes it's not valuable to trigger your _**techniques**_ more than once, like [Unyielding Persistence](/card/22006) or [Wide Stance](/card/22008).  Just keep in mind that playing it with exactly one upgrade allows you trigger its special one time, and that's perfect value, since it's exact same cost as the _**technique**_ you played.  It's perfect for [Cutthroat Ambition](/card/22004) and [Weapons Master](/card/22007) in nearly all situations because 1 resource and a card for 4 damage or 3 thwart is good value on its own.  For each extra trigger you get, you're just getting more efficient, so definitely take advantage if the situation calls for it, but don't break yourself or bend over backwards just to get the most value.  You're already getting value, and a cost X is really helpful as a way to dump resources in your hand, so if you have some else important to play first, go ahead and do that and just play the rest of your hand.  Also remember that thanks to called actions, if you are playing multiplayer and are not the first player, you can call an action to play it before your turn then trigger them all again at the start of your turn (Thanks @Schemndrix for that tip!)\r\n\r\n**Customising For Your Own Tastes**\r\n\r\nThis deck is quite fun, but it's not everyone's cup of yaro root tea.  Still not convinced about [Venom](/card/22013)?  Take him out!  Here are some decent options for you:\r\n\r\n*Allies* - [Cosmo](/card/17020) and [Wiccan](/card/15011) work really well with the scrying you get from [Wide Stance](/card/22008) (thanks for the tip, @Astrodar!).  Additionally, staples such as [Ironheart](/card/13018) and [Spider-Man](/card/13019) still have value here, especially if you find you aren't getting enough from [Knowhere](/card/17022).  And if you are playing [Knowhere](/card/17022), [Drax](/card/18019) is another solid option for putting pressure on the villain, and [Quasar](/card/21047) is good for multiplayer.  In higher player counts, [Jessica Jones](/card/01059) and [Spider-Man](/card/04045) are great options as always despite not working with Knowhere.\r\n\r\n*Other Thwart Options* - Being Thanos' daughter has its disadvantages.  Since Thanos has Stalwart, the confuse strategy simply doesn't work there, so you should cut all the Justice events (even Making an Entrance) and Sonic Rifles (Keep Heroic Intuition) and instead bring the normal thwarting staples like [For Justice!](/card/01060), [Clear the Area](/card/04049), and [Multitasking](/card/15013).  [Crisis Averted](/card/15012) is nice as well and complements her built-in options for bypassing Crisis.  Absolutely don't forget to bring a [Sense of Justice](/card/14030) though.  Since you lost a lot of your damage options, including some [Turn the Tide](/card/15015) will make up the difference.  [One Way or Another](/card/22015) also helps put this strategy together.\r\n\r\nMy suggested changes for stalwart villains:\r\n\r\n-3 [\"Think Fast!\"](/card/19031), -3 [Making an Entrance](/card/20013), -3 [Scare Tactic](/card/20012), -2 [Sonic Rifle](/card/20015) // +3 [Clear the Area](/card/04049), +3 [For Justice!](/card/01060), +1 [One Way or Another](/card/22015), +3 [Turn the Tide](/card/15015), +1 [Sense of Justice](/card/14030)\r\n\r\nThe strategy changes a bit; definitely keep threat down as much as possible, and try to defeat side schemes to keep your cards coming from Skilled Investigator and uber cheap damage from Turn the Tide.  Grab any elusive side schemes with One Way or Another.\r\n\r\nFor multiplayer, drop [Venom](/card/22013) and [Clear the Area](/card/04049) for more [Skilled Investigator](/card/04047), at least one copy of [Crisis Averted](/card/15012), and try to include [Cosmo](/card/17020), [Jessica Jones](/card/01059), [Quasar](/card/21047), [Spider-Man](/card/04045), and/or [Wiccan](/card/15011).\r\n\r\n**Final Thoughts**\r\n\r\nNebula really surprised me with how fun and consistent she actually was.  She is especially fun to play with another player as Gamora with easy [Daughters of Thanos](/card/22022) access and no losing your signature ally to [Shadow](/card/01190).  Justice is not the only method of playing her, so be on the lookout for more options, but Justice is actually really smooth.  She has a lot of versatility and many options available.  Before to comment how you are getting on with her.",
	user_id: 5,
	hero_code: "22001a",
	hero_name: "Nebula",
	slots: {
		"01065": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01092": 1,
		"04047": 1,
		"16019": 1,
		"16047": 1,
		"17022": 1,
		"19031": 3,
		"20012": 3,
		"20013": 3,
		"20015": 2,
		"20029": 1,
		"22002": 1,
		"22003": 1,
		"22004": 2,
		"22005": 1,
		"22006": 1,
		"22007": 2,
		"22008": 2,
		"22009": 2,
		"22010": 3,
		"22011": 1,
		"22012": 1,
		"22013": 1,
		"22022": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var marvelcdb_decklist_13617_default = {
	id: 13617,
	name: "Red Rambo - Spectrum",
	date_creation: "2021-10-19T05:46:27+00:00",
	date_update: "2026-09-14T18:27:52+00:00",
	description_md: "<span class=\"icon-physical\"></span> Mel from _Rob's Gaming Table_ provided a casual player's playthrough of this deck in their Mad Titan's Shadow Campaign!\r\n\r\n- _Check it out! -> [Rob's Gaming Table - The Mad Titan's Shadow Playthrough #1](https://www.youtube.com/watch?v=eZDzfIIhWJg&t=9666s)_\r\n___\r\n\r\n**_\"First Blood: Part II\"_ (Revised):**\r\n- Subtract: [Jarnbjorn](/card/06019)\r\n- Add: [Ready to Rumble](/card/21022)\r\n\r\n_____\r\n\r\n**Overview:**\r\n\r\n- This deck puts out massive amounts of cost-effective damage while capitalizing off of Spectrum's versatility to manage everything else. Once set up you'll easily defeat the villain in one turn -- I've beaten scenarios only a few turns in.\r\n\r\n- You'll utilize Energy Duplication to get <span class=\"icon-physical\"></span> at will with [Gamma](/card/21002), as well as [Martial Prowess](/card/10018), [Quincarrier](/card/08023), [The Power of Aggression](/card/01055), and <span class=\"icon-physical\"></span> x14 & <span class=\"icon-wild\"></span> x8.\r\n\r\n- All of those <span class=\"icon-physical\"></span> will allow you to play [Drop Kick](/card/10014), [Surprise Attack](/card/13014), [Thor](/card/13011), [Hulk](/card/01050), [Blade](/card/21019), and damage for [Jarnbjorn](/card/06019).\r\n\r\n- I've tested this deck on Expert/Heroic and won with relative ease on most scenarios. Of course Heroic is more challenging, it always is, but I've breezed through Expert playtesting.\r\n\r\n_____\r\n\r\n**Strategy:**\r\n\r\n*Cost-Effective Damage*\r\n\r\n- You're able to shell out massive amounts of damage with all of the cards that help you reduce cost like [Deft Focus](/card/16024), [Martial Prowess](/card/10018), and [Team-Building Exercise](/card/12024).\r\n\r\n- That means: [Gamma Blast](/card/21007) for 1, [Surprise Attack](/card/13014) for 0, [Dive Bomb](/card/17028) for 2.\r\n\r\n*Set-Up*\r\n\r\n- [Deft Focus](/card/16024) works with just about every one of Spectrum's cards including Energy Duplication, [Gamma Blast](/card/21007), and [Photon Speed](/card/21008). Getting this in your starting hand is huge, which will allow you to play Energy Duplications for 1 to get your setup even faster.\r\n\r\n- Once you're set up you're using [Team-Building Exercise](/card/12024) and [Avengers Tower](/card/03024) to play allies for cheap. [Deft Focus](/card/16024) to play your Superpower Events. [Gamma Blast](/card/21007), [Surprise Attack](/card/13014), [Dive Bomb](/card/17028), and [Jarnbjorn](/card/06019) for massive cheap damage.\r\n\r\n*Card Combos*\r\n\r\n- [Deft Focus](/card/16024) + Energy Duplication / [Gamma](/card/21002) / [Photon Speed](/card/21008)\r\n\r\n- [Speed of Light](/card/21010) / [Blue Marvel](/card/21005) + [Surprise Attack](/card/13014) / [Martial Prowess](/card/10018)\r\n\r\n- [Drop Kick](/card/10014) + [Martial Prowess](/card/10018) / Energy Duplications\r\n\r\n- [Team-Building Exercise](/card/12024) + [Dive Bomb](/card/17028) / [Avengers Mansion](/card/01091) / [Avengers Tower](/card/03024) & Avenger Allies\r\n\r\n- [Quincarrier](/card/08023) for a <span class=\"icon-physical\"></span> whenever you need it.\r\n\r\n- Power-up your allies like [Thor](/card/13011), [Valkyrie](/card/06012), & [Wasp](/card/13012), who can use Energy Duplication to increase their designated resource.\r\n\r\n- [Hulk](/card/01050) & [Blade](/card/21019) benefit from all the <span class=\"icon-physical\"></span>. All allies are Avengers for [Team-Building Exercise](/card/12024) & [Avengers Tower](/card/03024).\r\n\r\n*Mulligan*\r\n- [Deft Focus](/card/16024), Energy Duplications, Resources, set-up cards and lower-cost ally for chump block and a THW/ATK. [Drop Kick](/card/10014) is also fairly easy to get the stun/draw with so many <span class=\"icon-physical\"></span>.\r\n\r\n_______\r\n\r\n### ***Hope you have as much fun with this deck as I do! My latest decks:***\r\n\r\n- [Wild Tutor - Warlock](https://marvelcdb.com/decklist/view/13922/wild-tutor-warlock-1.0)\r\n\r\n- [Call for Iron Man! - War Machine / Leadership](https://marvelcdb.com/decklist/view/14191/call-for-iron-man-war-machine-1.0)\r\n\r\n_______\r\n\r\n<img src=\"https://am22.mediaite.com/tms/cnt/uploads/2019/03/Spectrum-Monica-Rambeau-Captain-Marvel.jpg\" width=\"600\" height=\"200\">",
	user_id: 2326,
	hero_code: "21001a",
	hero_name: "Spectrum",
	slots: {
		"01050": 1,
		"01055": 2,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"03024": 1,
		"06012": 1,
		"06019": 1,
		"08023": 1,
		"10014": 3,
		"10018": 1,
		"12024": 1,
		"13011": 1,
		"13012": 1,
		"13014": 3,
		"16024": 1,
		"17028": 2,
		"21002": 1,
		"21003": 1,
		"21004": 1,
		"21005": 1,
		"21006": 2,
		"21007": 3,
		"21008": 3,
		"21009": 3,
		"21010": 3,
		"21019": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"aggression\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var marvelcdb_decklist_13649_default = {
	id: 13649,
	name: "A Suit of Armor Around the Galaxy (Updated 11 Nov 23)",
	date_creation: "2021-10-20T07:09:09+00:00",
	date_update: "2026-09-26T19:21:17+00:00",
	description_md: "Deck update code: <b><font size=\"5\">[541240](https://marvelcdb.com/deck/view/541240)</font></b> (update notes at the bottom)\r\n\r\n![Star-Lord <3 Iron Man](https://i.imgur.com/vwXVgze.png)\r\n\r\n[Star-Lord](/card/17001a) leadership without [Blaze of Glory](/card/17015)?!?!?\r\n\r\nA dr00 Leadership deck with*out* [Strength In Numbers](/card/03017)??\r\n\r\nWhat *is* this madness?  This is [Iron](/card/09039) [Guardian](/card/22033) (of the Galaxy)\r\n\r\nThe deck concept is very simple: play [Guardians of the Galaxy](/card/22033), find [Iron Man](/card/09039) as quickly as possible, then load him up with everything.  Due to his upgrade discount and Guardians of the Galaxy's subsidization plan, every upgrade is FREE* on Iron Man.\r\n\r\n*by free we mean resource neutral since they will cost 0 and the card you draw will replace the one you spent.\r\n\r\n![Iron Guardian](https://i.imgur.com/fFqrFfw.png)\r\n*This isn't even my final form!*\r\n\r\n[Star-Lord](/card/17001b)'s hero ability and [Honorary Guardian](/card/22035), coupled with [Iron Man](/card/09039)'s own _**Avengers**_ trait open up a multitude of available attachments.\r\n\r\n- [Comms Implant](/card/18030) +1 THW / +1 HP\r\n- [Honorary Guardian](/card/22035) +1 HP (and keeps Iron Man a guardian)\r\n- [Inspired](/card/01074) +1 THW / +1 ATK\r\n- [Laser Blaster](/card/17019) +1 ATK (and attacks gain overkill)\r\n- [Leader of the Guardians](/card/17009) not an attachment for Iron Man, but gives him +1 THW while you're in hero form or while Iron Man has [Honorary Guardian](/card/22035)\r\n- [Power Gloves](/card/12017) Deals 1 damage after attacking or thwarting\r\n- [Reinforced Suit](/card/12018) +2 HP\r\n- [Sky Cycle](/card/04015) allows Iron Man to activate twice per turn\r\n\r\nAnd by the time Iron Man finishes building his suit, he'll be a 5 THW, 4 ATK ally with 7 HP that deals 1 every time he activates and can activate twice per round.  One copy of [First Aid](/card/01086) is included to help keep him healthy, but you can include more copies if you wish and/or include [Innovation](/card/21058) (which, incidentally I was using until I sat down for the write-up!  Thanks for the reminder, George Kaplan).\r\n\r\nAllies - For the remaining allies, I have chosen as many with card draw abilities as possible ([Ironheart](/card/13018), [Maria Hill](/card/01067), and [Nick Fury](/card/01084)) while also avoiding any Avengers (sorry [White Tiger](/card/21013)!) so that [Call for Aid](/card/12015) will always find [Iron Man](/card/09039).  [Blockingbird](/card/01083) is great as always, but there are some wonderful alternatives, such as [Adam Warlock](/card/17011), [Beta Ray Bill](/card/17012), [Major Victory](/card/21053), [Spider-Man](/card/13019), or any of the neutral guardians allies: [Drax](/card/18019), [Gamora](/card/19020), [Groot](/card/16047), [Martinex](/card/21065), or [Rocket Raccoon](/card/16019).\r\n\r\n[Call for Aid](/card/12015) has multiple uses despite having only one _**Avenger**_.  In actuality, it for that reason Call for Aid has other lines of play.  Keep in mind that once you have played Iron Man, calling again will deck yourself immediately and deal you an encounter card.  For many heroes, there is not much value from that (paying a card and receiving an encounter card just to reshuffle).  *However*, [Star-Lord](/card/17001b) benefits from having extra encounter cards in front of him, whether you are building for a large [Sliding Shot](/card/17005) or simply trying to get the most out of [Star-Lord's Helmet](/card/17010) or [Jet Boots](/card/17008).  That said, you may find that 2 copies is enough, but I would definitely not recommend going to 1; you want to find Iron Man and start building as quickly as possible.\r\n\r\n[Band Together](/card/21018) pulls its weight as it's quite easy to have 2-3 allies at a time, and you'll always have at least 1 giant Iron Man ally.  Late game, it can help pay for [Sliding Shot](/card/17005) or [Gutsy Move](/card/17004) for some fun combo turns.  If you draw it at the beginning of the game, remember that you can stash it away for later with _Smooth Talker_ (thanks @journeyman2 for the tip!).\r\n\r\n[Guardians of the Galaxy](/card/22033) only allows you to have one in play, but it's so crucial to the deck that 2 copies are included.  You could go to 3 or drop down to 1.  Keep in mind that you can play them for other players (even if they don't have any Guardians characters) just if you want to get it out of your deck once you have your own.  Just remember that it only works while all of your characters are Guardians, so while you are in hero form, it's always on for Star-Lord, but when you go to alter-ego, it only works if he and every ally you have is a Guardian already or has [Honorary Guardian](/card/22035).  Just something to keep in mind while playing and for changing up the deck.\r\n\r\nAnd finally, [Knowhere](/card/17022) helps give you some more ally options and will also help subsidize those costs as well, but it's not as much of a priority as it is for other decks.\r\n\r\nLooking to the future: Sidearm (War Machine spoiler) sounds like a great fit, so definitely keep that one in mind.  And really, keep an eye out for any 0-1 cost basic or leadership ally attachment.  Any non-avengers allies will be helpful, especially if they can draw cards; and with the upcoming new box, hopefully we'll have plenty of new non-avengers to choose from.\r\n\r\n**Update Nov '23**\r\n\r\nDeck update code: <b><font size=\"5\">[541240](https://marvelcdb.com/deck/view/541240)</font></b> \r\n\r\nThe main differences with the update are a leaner Ally line, just [Gamora](/card/19020), [White Fox](/card/40057), and of course, [Iron Man](/card/09039).\r\n\r\n[Band Together](/card/21018) has been replaced with [Digging Deep](/card/40060), which gets a lot more value you here. You get up to 3 extra resources every time you Call For Aid. With fewer allies, [Band Together](/card/21018) doesn't get as much value, but that's fine. Digging Deep lets you constantly generate resources, and you don't need to spend it on something expensive. Although we are replacing a potentially 3-resource card for three single-resource cards, the value is definitely worth it. [Call for Aid](/card/12015) turns into a Band Together + an extra encounter card anyway.\r\n\r\nHave removed [First Aid](/card/01086) and [Innovation](/card/21058) for [Build Support](/card/40027) to play [IPAC](/card/41022). If another player at the table is using Build Support, you can still run yours for Guardians of the Galaxy or even Bad Boy. Alternatively, you can take out 1 copy of [Guardians of the Galaxy](/card/22033) and [IPAC](/card/41022) for [First Aid](/card/01086) and [Innovation](/card/21058). I think First Aid and Innovation are not super necessary. I've definitely let Iron Man die before and played him almost fully the very next round before. Once you're set up, things start cruising. It's really not difficult to build back up.\r\n\r\nAlso cut 1 copy of [Call for Aid](/card/12015) for [Superpower Training](/card/40059), which can find so many great things, like [Leader of the Guardians](/card/17009), [Element Gun](/card/17007), or [Star-Lord's Helmet](/card/17010), and [Jet Boots](/card/17008) are nice too if you've played everything else.\r\n\r\n![Iron Guardian](https://i.imgur.com/5setG5W.png)\r\n\r\nUntil next time, see you, space-guardian.",
	user_id: 5,
	hero_code: "17001a",
	hero_name: "Star-Lord",
	slots: {
		"01067": 1,
		"01074": 1,
		"01083": 1,
		"01084": 1,
		"01086": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"04015": 1,
		"09039": 1,
		"12015": 3,
		"12017": 1,
		"12018": 1,
		"13018": 1,
		"17002": 1,
		"17003": 3,
		"17004": 2,
		"17005": 3,
		"17006": 1,
		"17007": 2,
		"17008": 1,
		"17009": 1,
		"17010": 1,
		"17019": 1,
		"17022": 1,
		"18030": 1,
		"21018": 2,
		"22033": 2,
		"22035": 2
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "solo, multiplayer, theme"
};
var marvelcdb_decklist_13922_default = {
	id: 13922,
	name: "Wild Tutor - Adam Warlock",
	date_creation: "2021-11-02T08:34:05+00:00",
	date_update: "2026-09-25T04:06:21+00:00",
	description_md: "### **Playthroughs:**\r\n- _**My playthrough vs Ronan Expert:**_ Early mistake, bad luck, not how I usually play it, but battled back. **_->[\"Wild Tutor\" Adam Warlock vs Ronan Expert](https://youtu.be/BNLjO-p81I0)_**\r\n\r\n- _**SC0E**_ took this deck up against Thanos despite him having Stalwart! He also gives a good explanation of the deck in his video.  **_ ->[SC0E - Wild Tutor vs Thanos](https://youtu.be/Ln8fWhbamPU)_**\r\n\r\n- _**Schmendrix**_ from _**The Quantum Realm**_ piloted this deck masterfully in their recent live play!  **_->[The Quantum Realm - Avenging the Fallen](https://youtu.be/Z9aPQNYuyuM)_**\r\n\r\n- _**The Living Card Gamer**_ & _**D20 Woodworking**_ played dual games versus a multi-verse Kang The Conqueror. Very cool idea showing them learning how to pilot the deck. **_-> [The Living Card Gamer - Dual Wild Tutor](https://youtu.be/vj3ZPZfVvm4)_**\r\n\r\n- _**Wandering Took**_ from the _**Critical Encounters Podcast**_ took this deck through the entire Mad Titan's Shadow campaign. Lots of great strategy advice, good plays and fun stories! **_->[Critical Encounters - Vol 3 Hooded Titan](https://youtu.be/6O5N3xJDWZg)_**\r\n\r\n- _**KennedyHawk**_ from the _**Marvel Champions Monthly**_ team was kind enough to provide an expert playthrough of this deck! **_->[Marvel Champions Monthly - Workout Wednesday #4](https://www.youtube.com/watch?v=LOYo-ROtkvc)_**\r\n\r\n_____\r\n\r\n### **Overview:**\r\n\r\n- At first glance, you may look at this deck and not understand why I have included certain cards, but I assure you, there is a reason. This is not a beginner deck, it does requires a specific way to play it, but when piloted correctly it is very strong!_ (<span class=\"icon-wild\"></span>I have beaten the MTS campaign on Expert with full health/no threat in every scenario, as well as true solo'd Ronan/Expert)._\r\n\r\n- Not only is this deck super powerful, but more importantly, it is *so much fun*!!! The more I play this deck the more fun I have with its playstyle both in it's engaging fast start and combos, but also its ability to control and adapt to the situation at hand. If you like playing that jack-of-all-trades class in RPGs/MMOs that has a lot utility/crowd-control, that's what it reminds me of.\r\n\r\n- My first week playing Adam Warlock, I didn't really like how he played, it just didn't seem like you could maximize what he's best at. But after putting this deck together, it's definitely some of the most fun I've had playing the game.\r\n_____\r\n\r\n### _**\"Why is this deck so strong Brian-V?\"**_\r\n\r\n\r\n### 1. Fastest Setup:\r\n- Adam Warlock is heavily dependent on [Mystic Senses](/card/21037). This deck allows you to get both of those cards on the board as quickly as possible by discarding/tutoring to help you get your Battle Mage going ASAP.\r\n\r\n### 2. Versatility & Total Control:\r\n- This deck allows Adam Warlock to be so versatile that in any given turn you can go any way you want. Why? Because you're searching your deck every turn for the exact cards you need. This requires you to know the deck very well, but literally every turn you are making decisions based on situation and you can go in any number of ways to make the most efficient play. More than any other deck I've played, you control exactly what you want to do from turn to turn, and you are constantly making decisions.\r\n\r\n### 3. Best Use of Entire Toolkit:\r\n- This deck utilizes Adam Warlock's deck-building and hero cards to their maximum ability. That is, getting the most out of \"Battle Mage\", maximizing his powerful event cards, utilizing his Mystic trait and associated cards, and speeding through his deck so you can use [Quantum Magic](/card/21040) to recur the exact cards you need from his discard pile.\r\n_____\r\n\r\n### _**Why the \"Power of\" cards?**_\r\n\r\n- So, this is the #1 thing that gets asked of me with this version and some very skeptical of. Yes, I do know that there are limited targets for them, but I did put a lot of thought into this deck and they work with the way I designed it. They are specifically in there because of how easy it is to manipulate your deck with this version of Adam Warlock. I really think you have to play the deck yourself to completely understand it.\r\n\r\n- Aside from the obvious that you can tutor an event to get a match, and that I want to play allies as fast as I can, the \"Power of\" cards allow me to use [Quantum Magic](/card/21040) in a way that I wouldn't be able to without them. For example, late game when I have my board set up and I draw a [Quantum Magic](/card/21040) I can really do what I want in that given turn. It depends on what \"Power Of\" I have in my hand and what I want to do that turn, but if I want to stun, I can go get whichever card match I need from the discard pile.  You can also do this with allies, which you can then tutor/draw with.\r\n\r\n_____\r\n\r\n### **Set-Up:**\r\n\r\n### *[Mystic Senses](/card/21037)!*\r\n\r\n_Adam is so reliant on [Mystic Senses](/card/21037) x2 this is your **highest priority**. The way this deck is designed, it puts that at the top priority by speeding through your deck and thinning it out to get those cards. How?_\r\n\r\n1. Tutoring cards out of your deck by removing events with those allies ([Kaluu](/card/21014), [Brother Voodoo](/card/09012), [Gamora](/card/18001a)).\r\n\r\n2. Discarding cards using [Summoning Spell](/card/21055), [Magic Attack](/card/21043), [Zone of Silence](/card/21050), [Cosmic Awareness](/card/21039), [Shield Spell](/card/21061), [Karmic Blast](/card/21038), and [Gamora](/card/18001a), and [Spiritual Meditation](/card/15019).\r\n\r\n3. Drawing cards with [Nick Fury](/card/01084), [Drop Kick](/card/10014), and [Spiritual Meditation](/card/15019).\r\n\r\n4. Once you get all of those cards in your discard pile, use [Quantum Magic](/card/21040) if you need to to get your [Mystic Senses](/card/21037) Battle Mage set up. Your tutoring allies will help you get this event.\r\n\r\n### *Amazing Turn 1's:*\r\n\r\n- This requires a lot practice and strategy with your mulligans. But you can have some crazy turn 1s that not only gets your set up up and off the ground immediately, but also gets you a few allies on the board, removes threat and gets some damage out all on Turn 1. Not only that, but you can even go through most of your deck on Turn 1 depending on your starting hand.\r\n\r\n- I would recommend practicing your Turn 1's and Mulligans, you kind of need to know what you're searching for. There are so many combinations, but you basically want to get an ally down with some type of cost-saving combo to tutor another card that will then get you another ally that can tutor another card, etc. etc. \r\n\r\n- *Also of Note: [Mystic Senses](/card/21037) is a 'Superpower', thus [Deft Focus](/card/16024) is not a horrible opening card either.\r\n\r\n_____\r\n\r\n### **Versatility + Combos + Control:**\r\n\r\n\r\n### _Wild:_\r\n\r\n- All the <span class=\"icon-wild\"></span> Resources & [Karmic Staff](/card/21034) will help with [Tackle](/card/05015), [Concussive Blow](/card/05031),  and [Drop Kick](/card/10014)\r\n\r\n- Also, underrated is discarding annoying Villain Upgrades at will which can sometimes be a major problem!\r\n\r\n### _Tutor:_\r\n\r\n- The reason all these combinations work is the versatility of being able to tutor what card you want. What do you need in any given situation? This deck will allow you to tutor that card -- be it an ally, aspect for 'Battle Mage', THW/ATK, Stun/Confuse, Draw or Recursion.\r\n\r\n(Note: Many times this will be dictated by what you have in your hand, especially when it's a \"Power of...\" card! At the very least, you're grabbing a card to use for a resource.)\r\n_____\r\n\r\n### **Late-Game Strategy:**\r\n\r\n### *Cost-Effective Damage:*\r\n\r\n- After your setup, you're just doing tons of cost-effective damage with [Magic Attack](/card/21043) and [Karmic Blast](/card/21038).\r\n\r\n- [Deft Focus](/card/16024) not only gets [Mystic Senses](/card/21037) on the board, but both of those strong event cards in Warlock's kit are 'Superpowers' -- [Karmic Blast](/card/21038) & [Cosmic Awareness](/card/21039).\r\n\r\n- [Martial Prowess](/card/10018): [Karmic Blast](/card/21038) + [Tackle](/card/05015) + [Concussive Blow](/card/05031) + [Drop Kick](/card/10014).\r\n\r\n### *Allies:*\r\n\r\n- You're using allies to tutor whatever event you need based on situation. Not only that, you're using them to chump-block and do one round of THW or ATK. You're relying on your events for damage, which there is plenty of. You want your allies in your deck to tutor more.\r\n\r\n### *Again: Versatility + Control*\r\n\r\n- Late-game you're using more of your control cards to dictate what you want to do that turn based on situation. That means [Drop Kick](/card/10014), [Tackle](/card/05015), [Concussive Blow](/card/05031), [\"Think Fast!\"](/card/19031), and [Cosmic Ward](/card/21036).\r\n\r\n### *Total Control of Your Own Deck:*\r\n\r\n- In this deck you will constantly check you discard pile for what's let in it and weigh the likelihood of you drawing what you need or tutoring the event you need.\r\n\r\n- Do you have a \"Power of...\" in your hand? Look at your discard pile. What is the likelihood you tutor into [Summoning Spell](/card/21055), [Drop Kick](/card/10014), [Concussive Blow](/card/05031) or [Tackle](/card/05015).\r\n\r\n_____\r\n### **The Cards:**\r\n\r\n### *Card Explanations/Combos:*\r\n\r\n- [Drop Kick](/card/10014) benefits from: [The Power of Aggression](/card/01055) + [Martial Prowess](/card/10018) + [Karmic Staff](/card/21034) + Many Wild Resources\r\n\r\n- [Soul World](/card/21033): This card also benefits from the design of this deck. Once I have my set up I'm tearing through my deck usually in 1 or 2 turns. [Cosmic Ward](/card/21036) is an excellent card and mitigates the negative of this. Late game I have multiple soul counters on this card and heal to full at will. This card isn't so important at the very start of your game, but you want to get it down when you're about to run out of your deck the first time or the second time through. Late game, there are also several ways to deck yourself to use [Soul World](/card/21033).\r\n\r\n- [Cosmic Ward](/card/21036): I love this card. I really believe this deck utilizes Warlock's kit the best. Basically when you want to heal, you will confuse with [Concussive Blow](/card/05031) or [\"Think Fast!\"](/card/19031), lay down a [Cosmic Ward](/card/21036) or 2, then flip to 'Alter-Ego' and heal with [Soul World](/card/21033). Literally, there is nothing the villain can do and there are no surprises.\r\n\r\n- [Gamora](/card/18001a): You actually want to keep Gamora on the board to use her response. You'll do this with \"Battle Mage: Protection\" ability. Not only does this allow you to draw an extra card every turn, but it will also allow you to once again speed through your deck to add [Soul World](/card/21033) counters and control your deck.\r\n\r\n- [Quantum Magic](/card/21040): Get your set-up, then go get what you need, especially late game. The 'Power of's' make it cost-effective. Even something like Shwarma is always a great card in campaign.\r\n\r\n_______\r\n\r\n### ***Hope you have as much fun with this deck as I do! My latest decks:***\r\n\r\n- [Red Rambo - Spectrum / Aggression](https://marvelcdb.com/decklist/view/13617/red-fist-rambeau-spectrum-aggression-1.0)\r\n\r\n- [Call for Iron Man! - War Machine / Leadership](https://marvelcdb.com/decklist/view/14191/call-for-iron-man-war-machine-1.0)\r\n\r\n_______\r\n\r\n<img src=\"https://media.distractify.com/brand-img/nQVVozRil/2160x1130/1493197797-adam-warlock-1634052631957.jpg\" width=\"600\" height=\"200\">",
	user_id: 2326,
	hero_code: "21031a",
	hero_name: "Adam Warlock",
	slots: {
		"01055": 1,
		"01062": 1,
		"01072": 1,
		"01079": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"05015": 1,
		"05031": 1,
		"09012": 1,
		"09026": 1,
		"10014": 1,
		"10018": 1,
		"13024": 1,
		"15019": 1,
		"16024": 1,
		"19020": 1,
		"19031": 1,
		"20027": 1,
		"21014": 1,
		"21032": 1,
		"21033": 1,
		"21034": 1,
		"21035": 1,
		"21036": 2,
		"21037": 2,
		"21038": 3,
		"21039": 2,
		"21040": 2,
		"21043": 1,
		"21050": 1,
		"21055": 1,
		"21061": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"aggression\",\"aspect2\":\"justice\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var marvelcdb_decklist_14191_default = {
	id: 14191,
	name: "Call for Iron Man! - War Machine",
	date_creation: "2021-11-12T09:06:01+00:00",
	date_update: "2026-09-30T23:49:04+00:00",
	description_md: "- ### _1st-Turn [Iron Man](/card/23002) with [Call for Aid](/card/12015) into [Shoulder Cannon](/card/23007) -- smells like napalm in the morning!_\r\n\r\n___\r\n\r\n### _**Theme:**_\r\n\r\n- The purpose of this deck is to use [Call for Aid](/card/12015) to tutor [Iron Man](/card/23002) (he's the only Avenger in the deck), thus getting your [Shoulder Cannon](/card/23007) up and running along with the rest of his kit as quickly as possible.\r\n\r\n- I like that it's also thematic as he teams up with his buddy, Iron Man (who ironically is on the art for [Call for Aid](/card/12015)). Use [Iron Man](/card/23002)'s 'enter play' ability with [Rapid Response](/card/08031) and through tutoring to build your kit ASAP.\r\n\r\n### **_[Call for Aid](/card/12015) = [Iron Man](/card/01029a):_**\r\n\r\n- You essentially have [Iron Man](/card/23002) x4 and with [Call for Aid](/card/12015) you will automatically tutor him every time because he's the only Avenger in the deck.\r\n\r\n- That means with this deck you'll usually get first turn [Iron Man](/card/23002) -- and [Two Against the World](/card/23024) Turn 1 or Turn 2 more often than you'd think.\r\n\r\n- Of course when you get [Iron Man](/card/23002) you'll tutor [Shoulder Cannon](/card/23007).\r\n\r\n- You'll also thin your deck and put [Munitions Bunker](/card/23003) and War Machine’s other cards back into a thinned deck so you'll draw them within a few turns.\r\n\r\n- If [Iron Man](/card/23002) dies, you can easily get him back in again with [Rapid Response](/card/08031) or by tutoring with [Call for Aid](/card/12015) after you put him back in your deck with your alter-ego ability. This way you can lay down your War Machine upgrades as quickly as possible. \r\n\r\n- This deck takes a few games to get how it works and it's pretty aggressive, but I've had a lot of fun with it!\r\n\r\n### _**Leadership?**_\r\n\r\n- We've seen a lot of good War Machine deck options, but I haven't seen a Leadership aspect deck yet, so I thought I would share since it has a unique idea. I've cleared several campaigns with it now (in solo on Expert, something that War Machine has trouble with), so it is viable, and lots of fun.\r\n\r\n_____\r\n\r\n### ***Hope you have as much fun with this deck as I do! My latest decks:***\r\n\r\n- [Wild Tutor - Adam Warlock](https://marvelcdb.com/decklist/view/13922/wild-tutor-adam-warlock-1.0)\r\n\r\n- [Red Rambo - Spectrum / Aggression](https://marvelcdb.com/decklist/view/13617/red-fist-rambeau-spectrum-aggression-1.0)\r\n\r\n______\r\n\r\n<img src=\"https://cdn.mos.cms.futurecdn.net/qZeBmhXUXPED8coGksYuJU-970-80.jpg.webp\" width=\"550\" height=\"200\">",
	user_id: 2326,
	hero_code: "23001a",
	hero_name: "War Machine",
	slots: {
		"01067": 1,
		"01071": 3,
		"01083": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01092": 1,
		"04016": 1,
		"05018": 1,
		"08023": 1,
		"08031": 3,
		"12015": 3,
		"13018": 1,
		"13024": 2,
		"20029": 1,
		"21018": 1,
		"23002": 1,
		"23003": 1,
		"23004": 1,
		"23005": 2,
		"23006": 1,
		"23007": 1,
		"23008": 2,
		"23009": 2,
		"23010": 2,
		"23011": 2,
		"23024": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "solo, multiplayer, theme"
};
var marvelcdb_decklist_15163_default = {
	id: 15163,
	name: "Aerial Annabelle - Valkyrie (L)",
	date_creation: "2021-12-23T02:23:56+00:00",
	date_update: "2026-08-31T00:25:38+00:00",
	description_md: "### **Playthroughs:**\r\n\r\n- ### Solo Playthrough: https://youtu.be/nNCG4mj3gEY\r\n\r\n- ### Multiplayer with Thor:\r\n\r\n ___\r\n\r\n### **Objective:**\r\n\r\n- I wanted to design a deck that: 1) Has an interesting concept that works well in solo & multiplayer, 2) Is thematic and synergistic with my Thor deck, and 3) Is fun to play and above all, wins (no one likes to lose!).\r\n\r\n  - Thor deck: [Ride the Lightning - Thor (A)](https://marvelcdb.com/decklist/view/15150/ride-the-lightning-aoe-thor-a-1.0)\r\n\r\n  ___\r\n\r\n- Results: I've done a lot of playtesting on Expert with this deck over the last month or two using proxies until I got my cards. It has gone through many iterations, but this deck has a unique idea, and I feel like I've finally got to a version I like that works well and is fun to play).\r\n\r\n___\r\n\r\n### **Strategy:**\r\n\r\n### _This deck uses [Honorary Avenger](/card/03025) and [Sky Cycle](/card/04015) on [Annabelle Riggs](/card/25003) so that you can constantly use her ability as a source of card draw at least twice per turn when you flip. I also use [Command Team](/card/23016) x3 to where you can potentially draw 5 extra cards per turn with her ability._\r\n\r\n###_**Aerial Annabelle:**_\r\n  -  I also like this deck because it solves a lot of the inherent problems that Valkyrie has while soloing -- threat and flipping in order to be able to use her cards like [Annabelle Riggs](/card/25003). You'll find a lot of situational uses for her throughout the game as well. Often you'll flip to Alter-Ego and maybe you just need a resource or two to put down an ally. Or perhaps you need a specific icon for [Adam Warlock](/card/17011). She'll help you set up early and throughout the game you're basically always diving for [Chooser of the Slain](/card/25010).\r\n\r\n###_**Aerial:**_\r\n  - Because [Sky Cycle](/card/04015) gives her the Aerial ability and you have Aerial with [Aragorn](/card/25007), it also taps into using [Air Supremacy](/card/17014) with her as well to kill minions that has synergy with her other cards. Normally, I don't really like [Air Supremacy](/card/17014) as a card normally, but in this deck it actually really works well since Valkyrie benefits from killing minions. The use of this card is also really helpful when you are exhausted or stunned to ready yourself because Death-Glow only requires you to defeat the target and not attack it like [Valhalla](/card/25004) does.\r\n\r\n###_**Shadows of the Past (ouch!):**_\r\n  - The other difficulty outside of flipping/thwarting that Valkyrie has is that when she gets [Shadow of the Past](/card/01190) it is devastating! Like traumatically so. In my testing with Valkyrie, [Seduced](/card/21179) can just lose you a game in solo. You can't flip or you lose to scheme, and you can't attack because of [Seduced](/card/21179). This deck actually gets around this backbreaking pitfall in two ways:\r\n\r\n   - [Air Supremacy](/card/17014) is not an attack! This is actually really beneficial. I've had games where Enchantress (SCH 2) is on the board and I can't flip because of her and I can't attack her. Normally this is a loss! But with [Air Supremacy](/card/17014) you can still attach Death-Glow to Enchantress and then use [Air Supremacy](/card/17014) to kill her because it's not an attack. Also [Flight of the Valkyrie](/card/25008) will still proc off of this to get rid of the Nemesis side scheme, so you can then flip. And you'll still be able to ready off of Death-Glow because you only have to defeat the enemy to ready, not attack it.\r\n\r\n   - [Band Together](/card/21018) (along with [Quincarrier](/card/23023) are godsends for Valkyrie because she has to get rid of [Seduced](/card/21179) ASAP. \r\n\r\n___\r\n\r\n### **The Cards & Combos:**\r\n\r\n_[Annabelle Riggs](/card/25003):_\r\n- You'll want to get her on the board as soon as possible, along with [Honorary Avenger](/card/03025) & [Sky Cycle](/card/04015). You'll then want to get down as many [Command Team](/card/23016) as possible, hopefully drawing 5 cards when you flip. She also helps you get [Dragonfang](/card/25006) early and from then on [Chooser of the Slain](/card/25010) -- these are by far her strongest cards.\r\n\r\n\r\n_[Air Supremacy](/card/17014):_\r\n- As mentioned above, this card not being attack is actually a benefit. The other reason I like this card in this deck is that each of Valkyrie's cards are a little different. Only [Valhalla](/card/25004) requires you to actually attack for its use. This card still works with [Flight of the Valkyrie](/card/25008) and Death-Glow readying.\r\n\r\n\r\n\r\n_[Adam Warlock](/card/17011):_\r\n- He has the Aerial ability natively for [Air Supremacy](/card/17014) and I use his ability to thwart and heal. Especially early game, and with this deck I really never play [Shieldmaiden](/card/25011) but I use it with his ability to thwart. He works so well in this deck because you're really able to manipulate what card is the last one in your hand with Death-Glow, way more than you'd think. You also use [Annabelle Riggs](/card/25003) & [Kaluu](/card/21014) to get the symbol you need for him.\r\n\r\n\r\n_[Command Team](/card/23016):_\r\n- Get these down to use with [Annabelle Riggs](/card/25003) (you can also use it in Alter Ego) & late game use with [Goliath](/card/04013) for a 15 damage if you have the entire set-up using his ability.\r\n \r\n\r\n_[Team-Building Exercise](/card/12024):_\r\n- This card will help you get your set-up early, so nice to get it down as quickly as possible if you can. This will also allow you to play a lot of your allies for one less cost throughout the game. Late game, once you get Aragorn](/card/25007), don't forget you can play [Air Supremacy](/card/17014) for 1-cost. Another great reason to have it in the deck.  \r\n\r\n_[Band Together](/card/21018):_\r\n- This card really helps if you happen to pull [Enchantress](/card/21177) aside from its usual resource ability. Also great to use for [Have at Thee!](/card/25012).\r\n\r\n\r\n_[Goliath](/card/04013):_\r\n- Works great with [Command Team](/card/23016) and I often use him early game to thwart, but late game to do 15 damage with [Command Team](/card/23016) and [Team Training](/card/04016).\r\n\r\n\r\n_[Hawkeye](/card/01066):_\r\n- He's is amazing in this deck for obvious reasons. [Chooser of the Slain](/card/25010) is one of Valkyrie's best cards, and you'll want to have him on the board when you're using it.\r\n\r\n\r\n_[Beta Ray Bill](/card/17012):_\r\n- Theme! But not just themes, I found out that this card is actually really useful in this deck with thwarting, and often use with [Command Team](/card/23016).\r\n\r\n\r\n_[Falcon](/card/03011):_\r\n- Like [Heimdall](/card/06020) in my Thor deck, this really helps you to know when you can flip to draw cards with [Annabelle Riggs](/card/25003).\r\n\r\n\r\n_[Kaluu](/card/21014):_\r\n- I didn't have him in the deck for the longest time, and if I had to cut a card he might be it. But the fact is, [Chooser of the Slain](/card/25010) is so good and he also has synergy with [Adam Warlock](/card/17011) in getting you the card you need.\r\n\r\n___\r\n\r\n### **Early Game:**\r\n  \r\n- The cards I try to get down as soon as possible are [Annabelle Riggs](/card/25003) & [Dragonfang](/card/25006). Dragonfang is really a must and Valkyrie really doesn't shine until she gets it, so you Annabelle to get it for you if needed. Obviously you want to get Riggs set up with [Sky Cycle](/card/04015) as quickly as possible. [The Triskelion](/card/01073) is also a card you really need to get down early, because Riggs isn't doing much for you other than card draw and you really need that extra ally to almost get the 3 you'd normally have. [Adam Warlock](/card/17011) is also a card that I really like to get early so I can manage threat without having to pay a cost for it.\r\n\r\n- [Team-Building Exercise](/card/12024) is also a card I like to get down early for set-up purposes early game and late game when you get [Aragorn](/card/25007), don't forget you can play [Air Supremacy](/card/17014) for 1-cost.\r\n\r\n ___\r\n\r\n### **Late Game:**\r\n\r\n- Once you have your set up, I then start to concentrate more on maximizing my flips and drawing as much as possible with [Annabelle Riggs](/card/25003) and making sure I have [Aragorn](/card/25007) so I at least have two Aerial targets for [Air Supremacy](/card/17014).\r\n\r\n- A typical turn will be making sure it's okay to flip to alter-ego when it's safe, using [Annabelle Riggs](/card/25003) ability twice if needed to search for [Chooser of the Slain](/card/25010) to have for next turn or to get [Visit Valhalla](/card/25009) to get it. You can also use her at the end of your turn if you just need a resource for an ally or if you need a specific icon for [Adam Warlock](/card/17011). The next turn you'll dive for [Chooser of the Slain](/card/25010) or [Valhalla](/card/25004) to get it, use [Command Team](/card/23016) situational depending on how many resources or what cards you have left in your deck. You'll then flip to Hero Form and use [Chooser of the Slain](/card/25010) twice to draw more cards.\r\n\r\n- At this point you'll also start to look for more for damage with [Have at Thee!](/card/25012) and [Goliath](/card/04013) doing 15-damage with [Command Team](/card/23016).\r\n\r\n____\r\n\r\n### **Multiplayer (with my Thor deck):**\r\n\r\n- Thor deck: [Ride the Lightning - Thor (A)](https://marvelcdb.com/decklist/view/15150/ride-the-lightning-thor-a-1.0)\r\n\r\n- I really like using this deck with Thor, because there is so much synergy. Both can pull out minions for each other and capitalize off all of the cards that benefit from minion killing.\r\n\r\n- You'll find that often it is really beneficial for constantly calling for actions for whoever has the cards to get minions out and kill them for example: [Chooser of the Slain](/card/25010), [The Bifrost](/card/25023) -> [Angela](/card/25015), [Defender of the Nine Realms](/card/06003), & [Looking for Trouble](/card/16043).\r\n\r\n- You'll then call for actions to kill them, especially with your AOE tools. I don't like multiplayer so much when both are just playing their own game and there isn't much interaction. But I've been 2-hand solo'ing these decks and having a ton of fun.\r\n\r\n- Death Perception is also an action that you might call for, because she can still ready or use [Flight of the Valkyrie](/card/25008) even if Thor kills the target.\r\n\r\n___\r\n\r\n<img src=\"https://townsquare.media/site/622/files/2017/03/val_featured.jpg?w=980&q=75\" width=\"600\" height=\"400\">",
	user_id: 2326,
	hero_code: "25001a",
	hero_name: "Valkyrie",
	slots: {
		"01066": 1,
		"01067": 1,
		"01072": 2,
		"01073": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"03011": 1,
		"03025": 2,
		"04013": 1,
		"04015": 1,
		"04016": 1,
		"08023": 1,
		"12024": 1,
		"17011": 1,
		"17012": 1,
		"17014": 2,
		"21013": 1,
		"21014": 1,
		"21018": 2,
		"23016": 3,
		"25002": 1,
		"25003": 1,
		"25004": 1,
		"25005": 1,
		"25006": 1,
		"25007": 1,
		"25008": 2,
		"25009": 1,
		"25010": 2,
		"25011": 2,
		"25012": 3
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: ""
};
var marvelcdb_decklist_16623_default = {
	id: 16623,
	name: "No Defending - Energy Barrier Tank (Updated)",
	date_creation: "2022-02-07T00:36:00+00:00",
	date_update: "2026-09-14T18:27:37+00:00",
	description_md: "**If you like playing games with a lot of interesting decisions each turn - this deck is for you.**\r\n\r\nVision has one of the most versatile decks in the game, but his Pre-Con deck was totally broken, because of his Defending restriction in Intangible Form.\r\n\r\nAs a result he was super frustrating to play and many of the cards his deck came with made zero sense to include with his kit.\r\n\r\nThis deck resolves these problems, providing Vision with multiple ways to avoid damage without defending, while maintaining Full HP with several ways to heal in hero form.\r\n\r\nAs a result the form **flipping will be WAY smoother**, while slowly building up a stronger and stronger retaliation engine in the form of Energy Barriers and Dauntless.\r\n\r\nThis is more possible compared to other Hero's because the Intangible -2 damage bonus allows you to avoid minion chip damage, which means many times when you flip to Dense form you'll have 2-3 energy barriers and a Tough Status card to turn you into an...\r\n\r\n**Energy Barrier Tank**\r\n\r\n_Interesting Choices Throughout:_\r\n\r\nAs you play you'll be faced with a ton of interesting decisions each turn, including how to use your Allies since they all have situational abilities.\r\n\r\n- _Do you defend one turn with Clea to spend an extra turn building energy barriers, because you can expect her back ASAP with your deck running low?_\r\n\r\n- _Do you bring Starhawk back into your hand and replay him or do you hold him for a turn and play a momentum shift to heal up?_\r\n\r\n- _Do you use Vivian for Attack or Thwart + what form do you want to end the turn in going into the villain phase?_\r\n\r\n- _Do you reboot Vivian for a massive turn or do you Reboot Vision to regain the 1HP you're missing so Dauntless reactivates giving you a plus 2 Retaliate in Dense form with your cape?_\r\n\r\nI've just had so much fun playing this deck.\r\n\r\nIt might take you a game or two to learn what choices are better than others in certain situations, but once you find the flow - you'll be an absolute beast.\r\n\r\n**Testing Experience**\r\n\r\nIn my experience - the sign of an extremely strong Protection deck is whether it can clear a minion heavy scenario in solo mode.\r\n\r\nThis deck has cleared Mutagen Formula (expert) and Klaw (expert) multiple times with very little issues. Most games ended with limited threat concerns and a full health Vision.\r\n\r\nHave fun!",
	user_id: 19074,
	hero_code: "26001a",
	hero_name: "Vision",
	slots: {
		"01079": 2,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"05017": 3,
		"05023": 1,
		"08023": 1,
		"09013": 1,
		"09016": 2,
		"13033": 3,
		"16012": 1,
		"16016": 1,
		"16024": 1,
		"19018": 3,
		"26002": 1,
		"26003": 1,
		"26004": 1,
		"26005": 1,
		"26006": 1,
		"26007": 2,
		"26008": 3,
		"26009": 2,
		"26010": 2,
		"26011": 1,
		"26012": 1,
		"26024": 3
	},
	ignoreDeckLimitSlots: null,
	version: "2.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: "solo, multiplayer, theme"
};
var marvelcdb_decklist_1771_default = {
	id: 1771,
	name: "Doctor Strange \"Tough Enough\" Heroic Ally Swarm",
	date_creation: "2020-07-03T19:47:52+00:00",
	date_update: "2026-09-28T02:14:22+00:00",
	description_md: "[This deck has cleared every scenario on Heroic 1]\r\n\r\nThe purpose of this deck is to shore up Doctor Strange's strengths with tons of allies to block for him: allowing him to stay in hero form all game and use [Wong](/card/09002) to cycle cards for him (read: you never have to swap to alter-ego).\r\n\r\nThis deck cuts out a lot of the chaff, like situational cards that don't focus on the ally swarm and toughening them up. In normal and expert, x3 tough allies can net you three entire free turns to do what you wish with the board: his Invocation deck can deal damage, thwart, it can do it all.\r\n\r\nDoctor Strange has no need for ramp cards like the \"Enhanced\" set. He doesn't need recovery or hero healing gumming up his deck as he and his allies shouldn't be taking damage regularly due to his [Seven Rings of Raggadorr](/card/09034) Invocation. Strange is \"on\" from turn 1 and you should focus on your strengths: your Invocation deck.\r\n\r\nx3 [Get Ready](/card/01069) allows for Doctor Strange to constantly re-ready Wong, which in turn lets him cycle [Vapors of Valtorr](/card/09035): one of his more situational Invocation deck cards. [Make the Call](/card/01071) can bring Wong back into play, or bring any pricey meatball ally back into play after playing the [Winds of Watoomb](/card/09036) Invocation: allowing you to pay for those big-cost allies.\r\n\r\nThat said, note that it's perfectly okay to use Vapors to convert an ally's \"tough\" to a \"confuse/stun\" depending on the ally (confuse for an attack-only ally, stun for a thwart-only ally). This concession allows you to cycle out Vapors manually and get to the more heavy-hitting Invocations. As a reminder, [you need a legal target to cycle Vapors](https://hallofheroeslcg.com/official-ffg-rulings/#strange) without trickery like Wong.\r\n\r\nA great combo is to bring in [Mockingbird](/card/01083) (you have options like Make the Call) to stun the villain, tough her with Strange, then block the next villain attack with tough, then block another villain attack without tough, then [Rapid Response](/card/08031) her back in, stunning the villain again. You've just negated four attacks: crucial for Heroic games where you're taking multiple villain activations per turn.\r\n\r\nAlso don't forget about the combo of using [Maria Hill](/card/01067), then Get Ready to attack/thwart to kill her off, then using a pre-played Rapid Response to bring her back in, then playing another Rapid Response, then killing her off again with an attack/thwart (she comes back with 1HP), then Rapid Response-ing her in again. If you go first in a four player game, your table will thank you.\r\n\r\nThe Iron Man ally is a literal wildcard and is in the deck for three reasons:\r\n\r\n1) This DB doesn't have all the new cards yet.\r\n2) He's an ally: even without upgrades his stats are baseline.\r\n3) He's a wild resource to help feed [Magic Blast](/card/09004).\r\n\r\nIf you wish, you can substitute him for [The Sorcerer Supreme](/card/09026)\r\n\r\n[Make sure to check out Hall of Heroes!](https://hallofheroeslcg.com/)",
	user_id: 388,
	hero_code: "09001a",
	hero_name: "Doctor Strange",
	slots: {
		"01066": 1,
		"01067": 1,
		"01068": 1,
		"01069": 3,
		"01071": 3,
		"01072": 2,
		"01074": 1,
		"01083": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"03011": 1,
		"03013": 1,
		"03014": 1,
		"06020": 1,
		"08031": 3,
		"09002": 1,
		"09003": 2,
		"09004": 2,
		"09005": 2,
		"09006": 1,
		"09007": 2,
		"09008": 1,
		"09009": 1,
		"09010": 2,
		"09011": 1,
		"09039": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "solo, multiplayer, theme"
};
var marvelcdb_decklist_3314_default = {
	id: 3314,
	name: "Upgrading the pre-con deck - Rise of Red Skull (Expert)",
	date_creation: "2020-09-05T03:42:41+00:00",
	date_update: "2026-09-27T22:51:10+00:00",
	description_md: "With the release of Rise of Red Skull comes a new hero and pre-constructed deck. While the experience by this particular pre-con is enjoyable on standard I thought it'd be interesting to tweak the deck slightly for the expert campaign. \r\n\r\nBy adding in cheap low cost allies, Nick Fury and skilled strike Spider-Woman becomes better at digging through her deck for aspect cards, higher opportunity to deal meaningful damage and more chances to block attacks with low cost allies. \r\n\r\nThere are so many ways to build this hero and it's early days yet. However this was a fun list to put together and a big thanks to @Deadwolf for the original core ideas presented here. \r\n\r\nI'm not inclined to go above 40 cards though you could cut quincarrier, and simply add two additional aspect cards. Personally I like the one additional source of ramp for my personal playstyle and Quincarrier for solo play felt best (could easily run Helicarrier or if inclined Mansion instead).\r\n\r\nIf you want a partner for your campaign I also shared the upgraded Hawkeye list here:\r\n\r\nhttps://marvelcdb.com/decklist/view/3315/upgrading-the-pre-con-deck-rise-of-red-skull-expert-1.0\r\n\r\nMessing around with new cards is always so much fun!",
	user_id: 2504,
	hero_code: "04031a",
	hero_name: "Spider-Woman",
	slots: {
		"01050": 1,
		"01057": 1,
		"01059": 1,
		"01063": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"04032": 1,
		"04033": 2,
		"04034": 1,
		"04035": 2,
		"04036": 2,
		"04037": 2,
		"04038": 2,
		"04039": 3,
		"04040": 1,
		"04043": 3,
		"04047": 1,
		"04049": 3,
		"06018": 1,
		"06031": 1,
		"08011": 1,
		"08012": 1,
		"08017": 1,
		"08023": 1,
		"09037": 3
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"aggression\",\"aspect2\":\"justice\"}",
	tags: "solo, multiplayer"
};
var marvelcdb_decklist_449_default = {
	id: 449,
	name: "Wakanda Forever and Ever and Ever and Ever An-",
	date_creation: "2020-01-19T11:57:19+00:00",
	date_update: "2026-09-20T19:47:54+00:00",
	description_md: "![Wakanda Forever](https://i.imgur.com/M9K1lwn.jpg)\r\n\r\nUPDATE:  an updated version can be found [here](https://marvelcdb.com/decklist/view/6824/wakanda-forever-and-ever-2-electric-boogaloo-1.0)\r\n\r\nThe most current iteration of the deck (2/5/21):\r\n\r\nBasic (10)\r\n\r\n1x  Avengers Mansion\r\n\r\n1x  • Avengers Tower\r\n\r\n1x  Endurance\r\n\r\n1x  Energy \r\n\r\n1x  Enhanced Awareness\r\n\r\n1x  Enhanced Reflexes\r\n\r\n1x  Genius \r\n\r\n1x  • Quincarrier\r\n\r\n1x  Strength \r\n\r\n1x  Team-Building Exercise\r\n\r\n\r\nLeadership (15)\r\n\r\n1x  • Ant-Man\r\n\r\n1x  Avengers Assemble!\r\n\r\n1x  • Black Knight\r\n\r\n2x  Call for Aid\r\n\r\n1x  • Hawkeye\r\n\r\n1x  • Hawkeye\r\n\r\n1x  Rapid Response\r\n\r\n1x  • Squirrel Girl\r\n\r\n1x  • Stinger\r\n\r\n3x  Strength In Numbers\r\n\r\n1x  • The Triskelion\r\n\r\n1x  • Wonder Man\r\n\r\nNEW WRITEUP (old writeup below for posterity)\r\n\r\nThis write-up will cover the card choices for the deck, some core strategies, and then conclude with some suggestions for changes to fit your personal taste.  Also, in the first version of this deck, I suggested a priority for what kinds of cards you should play, and put Panther's upgrades at the top.  However, I'm going to be changing the strategy a bit for this one, so be sure to read everything, not just about the new cards.\r\n\r\n**Cards**\r\n\r\nAs you should know by now, the most important card is [Strength In Numbers](/card/03017).  Often it can allow you to double your the cards in your hand, and there have been some nice improvements in the last year, namely this next card:\r\n\r\n[Stinger](/card/12014) has been such a wonderful addition.  She has two great qualities: low cost (only 1!) and doesn't count towards your ally limit.  Along with [The Triskelion](/card/01073) and [Avengers Tower](/card/03024), that's now up to 6 allies you can have on the board at once.  Additional allies include 2-3 allies so they won't cost too much to build your draw engine.  Another great ally is [Ant-Man](/card/12011), who can cost 1-4, depending on how many resources you have; early game, he's an easy 1-cost ally like Stinger who can simply help build your board state cheaply.\r\n\r\nResource builders include [Avengers Tower](/card/03024) (which doubles as a way to increase your ally limit) and [Quincarrier](/card/08023), both of which can be played for a discount with [Team-Building Exercise](/card/12024).  TBE can also provide a discount on every ally (except Ant-Man but including Shuri), and [The Golden City](/card/01045), a wonderful resource accelerator if you have a scenario that allows/requires flipping to alter-ego a lot, like Kang.  And finally, there is one copy each of [Enhanced Awareness](/card/03034) and [Enhanced Reflexes](/card/05024), but these two could be any of the resource if you prefer something else.  I simply chose <span class=\"icon-mental\"></span> and <span class=\"icon-energy\"></span> because it has a lot of <span class=\"icon-physical\"></span> already.  These are particularly good because they can be used on anything, unlike Avengers Tower and Team-Building Exercise, the main target being Wakanda Forever.\r\n\r\nOutside of that, [Call for Aid](/card/12015) is included for two reasons: to find allies to play and help cycle your deck faster.  Additionally, TBE doesn't work with [Make the Call](/card/01071), but I'll talk about that later.  And finally, [Endurance](/card/05023) is included because you'll be taking a lot of damage.\r\n\r\n**Strategy**\r\n\r\nThe first thing you should do is decide which Black Panther upgrade you want to play.  If you have a minion-heavy scenario, [Energy Daggers](/card/01046) might be helpful; focusing on the villain?  Perhaps his [Panther Claws](/card/01047) instead.  If you're really worried about threat, [Tactical Genius](/card/01048) might do some work, but might I suggest instead [Vibranium Suit](/card/01049)?  The main reason for this is because you will often not want to use your allies as chump blockers unless you have another ready to go.  This can be ok, but you will be chump blocking less often than decks normally do, and the Vibranium Suit can really help your longevity.  If you draw it in your starting/mulligan hand, you can make a decision about any of the other three to grab with T'Challa's setup ability and remember that you can simply use it as a resource.\r\n\r\nIn fact, please don't be afraid to pitch any further upgrades as resources early.  Just get one upgrade down so you can use your Wakanda Forevers as you draw them.  By the end of the game, you'll be drawing so much and will have so many resources that you will often be able to play your extra panther upgrades easily while still affording to play Wakanda Forever.\r\n\r\nThe main early game strategy is essentially playing all the allies you can and Strength in Numbers will help you dig a bit faster.  Even if you're only using it for two cards, it's still helping you dig, just make sure that you stay on top of the threat on schemes and any minions and things you'll need to deal with.  Don't be afraid to aggressively play Call for Aid to cycle your deck more quickly, even in the early game.  Additional early game priorities are your resource generators, especially Avengers Tower, since it helps you with your ally limit as well. Additionally, The Triskelion will help you increase your ally limit as well.\r\n\r\nOnce you have reached mid-to-late game, you should have cycled through your deck (or have come close to it) and will be able to start playing Strength in Numbers for particularly powerful turns.  Remember that you will often be able to play not only Wakanda Forever, but also some of his Panther upgrades you didn't play earlier.  You can additionally play [Avengers Assemble!](/card/03015) and actually use those allies to help burn through side schemes, minions, or the villain.  Alternatively, play more Strength in Numbers because drawing cards is really fun.  When you have 6 allies in play, a Call for Aid can help cycle your deck more quickly to get your Strength in Numbers, Wakanda Forevers, and anything else back into your deck and into your hand.\r\n\r\n**Customisation**\r\n\r\nThere are a lot of moving parts to this deck, and you may not like all of the cards, but often just taking out one card for another isn't always the best option.  Additionally, some cards can stand in for others that might not seem so obvious.\r\n\r\n[Rapid Response](/card/08031) is honestly just there in case you need an emergency block and don't want to impact your next turn in case you don't have another ally.  A cheaper alternative is [Ready for Action](/card/04017), but it will exhaust your hero to defend, so it won't be available for Strength in Numbers on the following turn.  That in and of itself isn't the worth thing, but if the whole reason you're taking RFA is to save resources, it doesn't necessarily save you resources, so it just depends, and they just kinda even out in the wash.\r\n\r\nYou may prefer not to use the Enhanced cards, or you may prefer [Make the Call](/card/01071) over [Call for Aid](/card/12015).  In either case, I would suggest making the following changes: -2 Enhanced (Awareness, etc.), -2 Call for Aid; +2 Make the Call, +2 [The Power of Leadership](/card/01072)\r\n\r\nMaybe someone at your table is planning to use [Quincarrier](/card/08023).  Don't worry!  And don't think you have to run to [Helicarrier](/card/01092), which won't work with Ant-Man or Make the Call if you swapped those.  You can instead replace it with [Avengers Mansion](/card/01091) instead since it can be played for three with TBE and has a better effect anyway.\r\n\r\nThe single Avengers Assemble! could be [All for One](/card/13032), a newly released card from Wasp.  It works a bit differently though, so the decision is based on how you want to use your allies.  Avengers Assemble is often going to be a last-turn ditch effort by your allies to sacrifice themselves to defeat the villain.  All for One, however, will be used during the game itself on turns where you did not draw Strength in Numbers (or perhaps want to save it for next turn) but still want to use your allies for some value.  I ultimately did not include it because I often found that I didn't have difficulty finding Strength in Numbers almost every turn since you're drawing so much of your deck every turn.  Additionally, All for One doesn't help late game when you have many cards and not much to spend all those resources on.  AA helps turn those [Vibraniums](/card/01044) into more cards to dig for what you want or even good uses from your allies and fellow players on the board.\r\n\r\nOne final comment on [Honorary Avenger](/card/03025), a card that has not been included.  Although Shuri can dig for it, she will not be an Avenger until *after* she enters play.  If you have an increased ally limit from Avengers Tower, Shuri will force two ally discards.  If you don't have the increased limit, it doesn't matter if she's an Avenger anywayy.  So late game, you're not going to play her anyway, and early game, it often doesn't matter if she's an **Avenger** or not.  One final point is that if you draw HA first, Shuri can't really dig for it since she only checks your deck and not your discard pile.  However, all of that said, if you prefer to include it, she can fish for her own Honorary Avenger, and that's [a wonderfully memeable moment](https://i.imgflip.com/4wny2v.jpg).  If you'd like to include it, I would suggest drop either [Avengers Mansion](/card/01091), [Enhanced Awareness](/card/03034), or [Rapid Response](/card/08031).\r\n\r\n**Final Comments**\r\n\r\nA special thank you to  `@OldMr1Up`, who asked for an update on this deck and inspired me to finally sit down and work on it again.  I have spent the better part of the last couple of weeks playing this deck almost exclusively through an entire Red Skull campaign, Kang, Mutagen, as well as Klaw and Ultron, all on expert.  It has been a blast to play again with all of the new tools from the releases in the past year.  I hope you enjoy the new and improved Wakanda Forever and Ever.\r\n\r\n\r\n**OLD WRITE-UP BELOW**\r\n\r\n_______________________________________________________________________________________________\r\n\r\n\r\n\r\n**Overview**\r\n\r\nDraw all the cards, build up an impressive board state, play [Wakanda Forever!](/card/01043a)\r\n[And Ever](/card/01043b), [and Ever](/card/01043c), [and Ever...](/card/01043d)\r\n\r\nThe basic strategy is dig through deck to get as many allies out as possible and play [Strength In Numbers](/card/03017) for really satisfying turns, specifically playing the above-mentioned card(s).\r\n\r\n**Turn-by-turn priority**:\r\n- Play Strength In Numbers if you have a decent number of allies\r\n- Play any panther upgrades\r\n- Play Wakanda Forever!(s) (even at 1, it's still good value; play them if you have them)\r\n- Play any allies (using [Make the Call](/card/01071) if you don't have any in hand)\r\n- Play any other permanents to help thin your deck and/or [Ancestral Knowledge](/card/01042) to get back any Strength In Numbers, Wakanda Forever!, plus whatever\r\n\r\n**General Strategy Tips and Deckbuilding Decisions**\r\n\r\nLate game, you'll easily be drawing several Wakanda Forever! for some really huge turns.  Be prepared to draw a lot of encounter cards and laugh at the villain deck while you're doing it.\r\nEarly game, you'll be pitching SIN for resources a lot.  You'll want to get [The Triskelion](/card/01073) and [Avengers Tower](/card/03024) down to upgrade your ally limit.  There are a couple of allies who don't have the Avengers trait, and there's no [Honorary Avenger](/card/03025), but that's ok:\r\n\r\n_Non-Avengers Allies_:\r\n- [Shuri](/card/01041) is still good because she can help you dig for your upgrades\r\n- [Nick Fury](/card/01084) should almost always be used for more card draw and goes away at the end of the round\r\n- [Maria Hill](/card/01067) draws a card for everyone, thwarts for 2, and is ready to block an attack and also isn't going to stick around for very long\r\n\r\nSo Shuri is the only non-Avengers ally who doesn't go away easily, but Honorary Avenger just gives you 1 Attack or Thwart, and you need both of them and Avengers Tower all out at the same time for it to matter anyway.\r\n\r\n_The Avengers allies are pretty self-explanatory_:\r\n- [Falcon](/card/03011) is great for dealing with threat\r\n- [Hawkeye](/card/01066) kills trash minions easily\r\n- [Squirrel Girl](/card/03013) blows up on everything and is immediately ready to chump block\r\n- [Vision](/card/01068) can thwart or attack like a freight train with enough <span class=\"icon-energy\"></span>\r\n- [Wonder Man](/card/03014) is a cheap ally that you sometimes attack with when you have nothing better to do with your hand\r\n\r\nBasically, these are the best options because they are literally the only options at the moment, but they all have their perks for the most part.  The best part about them is that they just _work_ even if you don't use them to attack or thwart every turn.  Falcon, Hawkeye, and Squirrel Girl all have a decent _enters play..._ ability (and Hawkeye's can be triggered whether he's exhausted or ready), Vision wants to be saved for turns where you can throw a lot of <span class=\"icon-energy\"></span> to get the most out of his attacks, and [Wonder Man](/card/03014) only attacks if you can pitch a card for him.\r\n\r\n_The Rest_\r\n\r\n[Enhanced Reflexes](/card/05024) is there to help pump [Vision](/card/01068) and also thin your deck by putting resources out on the board (it also can help you pay for those big turns).  2 copies of [Avengers Mansion](/card/01091) to help dig through your deck faster; [Helicarrier](/card/01092) is better than a third copy since it can be played and help thin your deck.  [The Golden City](/card/01045) is the best card draw in the game, but only if you're in alter-ego, so you'll be swapping a lot unlike most other BP builds.",
	user_id: 5,
	hero_code: "01040a",
	hero_name: "Black Panther",
	slots: {
		"01041": 1,
		"01042": 1,
		"01043a": 1,
		"01043b": 1,
		"01043c": 1,
		"01043d": 2,
		"01044": 3,
		"01045": 1,
		"01046": 1,
		"01047": 1,
		"01048": 1,
		"01049": 1,
		"01066": 1,
		"01067": 1,
		"01068": 1,
		"01071": 3,
		"01073": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 2,
		"01092": 1,
		"03011": 1,
		"03013": 1,
		"03014": 1,
		"03017": 3,
		"03019": 2,
		"03024": 1,
		"05024": 2
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "solo, multiplayer"
};
var marvelcdb_decklist_482_default = {
	id: 482,
	name: "\"Stun Lock\" (3.0)  -  Captain America / Protection - May '21",
	date_creation: "2020-01-26T06:28:31+00:00",
	date_update: "2026-09-29T23:00:14+00:00",
	description_md: "_____\r\n\r\n_Trying to update all my decks, without further ado, here's 3.0..._\r\n\r\n**UPDATED 3.0: May/2021**\r\n\r\nAdded:\r\n- [Honorary Avenger](/card/03025) x1\r\n- [Nick Fury](/card/01084) x1\r\n- [Quincarrier](/card/08023) x1\r\n- [Starhawk](/card/16012) x1\r\n- [Clea](/card/09013) x1\r\n- [Iron Fist](/card/09014) x1\r\n- [Never Back Down](/card/14014) x2\r\n- [Unflappable](/card/09020) x1\r\n- [Electrostatic Armor](/card/10031) x1\r\n\r\nDropped:\r\n- Down Time x1\r\n- Expert Defense x2\r\n- Luke Cage x1\r\n- Counter-Punch x2\r\n- Indomitable x1\r\n- Get Behind Me! x2\r\n- Tackle x1\r\n\r\n\r\n_The new rules with (defense) only benefited Captain America. [Shield Block](/card/03005) just got stronger and open up combos with new cards like [Never Back Down](/card/14014), [Electrostatic Armor](/card/10031), and [Unflappable](/card/09020). Green also got some much needed low-cost allies. And now even more ways to stun with [Never Back Down](/card/14014) & [Iron Fist](/card/09014)._\r\n\r\n_____\r\n\r\n**Overview**\r\n- Captain America is (STILL) one of the best heroes right now in the current meta, probably without a doubt in solo games. Due to the nature of stun in a solo game, you are basically able to shut down the villain's entire activation in a turn.\r\n\r\n- The Stun Lock takes that idea to the next level with [Tackle](/card/05015), [Never Back Down](/card/14014), and [Iron Fist](/card/09014), allowing you to always have a stun on hand and lock out the villain from ever attacking.\r\n\r\n- A few of his basic cards, like [Super-Soldier Serum](/card/03010), [Heroic Strike](/card/03004), [Shield Block](/card/03005), and [Fearless Determination](/card/03003) are (STILL) some of the best in the game.\r\n\r\n_____\r\n\r\n**Strategy:**\r\n\r\n*Mulligan*\r\n\r\n- Remember that your alter ego setup initiates after you draw/mulligan. So if you draw your shield, dump it and you'll get it back. As usual you want to get your engine going so any resource cards or those that allow you to draw cards or are resources are keepers.\r\n\r\n- You could also consider keeping 1 ally in hand for Steve Rogers's \"Living Legend\" ability. \r\n- Generally, you are searching for Captain America's: [Super-Soldier Serum](/card/03010) and [Steve's Apartment](/card/03007), then depending on your most urgent need whether that is defending or thwarting ([Shield Block](/card/03005) and [Fearless Determination](/card/03003) , respectively).\r\n\r\n*Stun*\r\n\r\n- Essentially as the name of the deck says, you're stunning every turn with [Tackle](/card/05015), [Heroic Strike](/card/03004), [Never Back Down](/card/14014), [Iron Fist](/card/09014) or [Mockingbird](/card/01083). I've had games where I've stunned the villain every turn and never took damage. Stun as much as possible while building up your board and flip to Steve Rogers and heal when you get threat to low level and have an ally in hand.\r\n\r\n- You also want to make sure you get at least one [Super-Soldier Serum](/card/03010) down early so you can ensure having a <span class=\"icon-physical\"></span> for [Tackle](/card/05015) and [Heroic Strike](/card/03004). However, if you're in a pinch, don't be afraid to use a Tackle or Never Back Down to get that <span class=\"icon-physical\"></span> resource -- you have x2 in the deck along with x3 [Heroic Strike](/card/03004). Of course [Quincarrier](/card/08023) now helps with this too.\r\n\r\n*Defense*\r\n\r\n- With [Captain America's Shield](/card/03009) and [Armored Vest](/card/01081) you'll be defending for 4 which can essentially mitigate most attacks. If the villain has extra boost cards or you're expecting a harder hit you have [Shield Block](/card/03005).\r\n\r\n- [Shield Block](/card/03005) just got stronger and open up combos with [Never Back Down](/card/14014), [Electrostatic Armor](/card/10031), and [Unflappable](/card/09020).\r\n\r\n- Put down [Indomitable](/card/01082) when you're able, but \"I can do this all day!\" allows you to untap on your turn.\r\n\r\n- Captain America essentially 'retaliates' for 2 with [Electrostatic Armor](/card/10031).\r\n\r\n*Encounter Cards*\r\n\r\n- If Captain America has a weakness, it's controlling the encounter phase. Against more difficult villains you'll have a bit tougher time dealing with unanticipated schemes and multiple attacks from Treachery cards. That's where [Black Widow](/card/01075) comes in. Get her on the board early and pair her with your [Honorary Avenger](/card/03025) -- it's meant for her.\r\n\r\n- Once you have [Black Widow](/card/01075) paired with an [Honorary Avenger](/card/03025), you can now use your [Med Team](/card/01080) to use her for THW. You'll also use [Quincarrier](/card/08023) for her ability if needed.\r\n\r\n- After one swing of thwart with [Black Widow](/card/01075) you'll just keep her on the board solely for her ability. A reminder that you will be able to use Black Widow when you are on Alter-Ego side.\r\n\r\n_____\r\n\r\n**Other Card Considerations:**\r\n\r\n- As I outlined above, I changed a lot of cards for 3.0.\r\n\r\nThe following cards could be used for your playstyle:\r\n\r\n1. [Counter-Punch](/card/01077) - Works well with the new defense rules.\r\n2. [Dauntless](/card/16016) - Retaliate for 3!!!\r\n3. [Nerves of Steel](/card/14017) - I found it wasn't really worth it for me.\r\n4. [Tenacity](/card/01093) - With a <span class=\"icon-physical\"></span> resource always at hand, could be useful if you absolutely have to retap twice, especially with [Fearless Determination](/card/03003) buff.\r\n5. [Brother Voodoo](/card/09012) - You have some very good event cards!\r\n\r\n______\r\n\r\n_Hope you have fun with this build, any feedback is welcome. Also check out my other decks I've playtested extensively on Expert/Heroic:_\r\n- [\"Tech Nova\" (2.0) - Iron Man / Protection](https://marvelcdb.com/decklist/view/510/tech-nova-iron-man-protection-1.0)\r\n\r\n- [\"Further, Faster, Baby!\" (2.0) - Captain Marvel / Leadership](https://marvelcdb.com/decklist/view/577/further-faster-baby-2-0-capt-marvel-leadership-3.0)\r\n\r\n- [\"Draw & Slam! (3.0) - She-Hulk / Leadership](https://marvelcdb.com/decklist/view/543/avengers-draw-slam-she-hulk-leadership-1.0)\r\n\r\n- [\"Jarnbjorn Forever!\" - Black Panther / Aggression](https://marvelcdb.com/decklist/view/633/jarnbjorn-forever-black-panther-aggression-1.0)\r\n\r\n- [\"Rapid Shuri\" - Black Panther / Leadership](https://marvelcdb.com/decklist/view/3006/rapid-shuri-black-panther-leadership-1.0)\r\n\r\n- [\"Deft Webs\" - Spider-Man / Aggression](https://marvelcdb.com/decklist/view/9487/deft-webs-spider-man-aggression-1.0)\r\n_______\r\n\r\n<img src=\"https://www.syfy.com/sites/syfy/files/styles/1200x680/public/2018/01/captain_america_700_var_cvr_jimlee.jpg\" width=\"600\" height=\"200\">",
	user_id: 2326,
	hero_code: "03001a",
	hero_name: "Captain America",
	slots: {
		"01075": 1,
		"01076": 1,
		"01077": 2,
		"01078": 2,
		"01079": 2,
		"01080": 1,
		"01081": 1,
		"01082": 2,
		"01083": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"03002": 1,
		"03003": 2,
		"03004": 3,
		"03005": 2,
		"03006": 2,
		"03007": 1,
		"03008": 1,
		"03009": 1,
		"03010": 2,
		"03033": 2,
		"05015": 3,
		"05017": 1,
		"05033": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: "solo, multiplayer, theme"
};
var marvelcdb_decklist_5063_default = {
	id: 5063,
	name: "X-Con Security Consultants | Ant-Man/Justice v1.0",
	date_creation: "2020-11-07T14:30:48+00:00",
	date_update: "2026-09-20T15:49:09+00:00",
	description_md: "# TINY DUDE IS BIG NOW\r\n\r\n\r\n\r\nI don’t want to bury the headline too much here- in hundreds of games of Champions, Scott Lang is the character who has *surprised me the most* in the past year. \r\n\r\nIt’s not that I haven’t been having fun playing with the new stuff lately, but not since Black Widow’s release has something hit the table that made me giggle as I tested it quite like Ant-Man has this week. I think what’s really special about him is that he isn’t just providing you with a lot of different lines of play on any given turn, but that those lines of play are often simultaneously potent *and* exciting. \r\n\r\nLike with every Hero, I do usually end my turn wondering about other choices I could have made- but with Ant-Man, when I look at the overall impact that my turn had on the board I don’t often feel a pressing need to think too hard about whether I played optimally. This is because Ant-Man does a *really good job* of filling every form change, every draw, every card played with incremental value that makes him feel pretty spectacular to play.\r\n\r\nThis deck is my attempt to capitalize on those strengths. Before we get into why I’ve chosen Justice to do so, let’s quickly take a look at why Ant-Man has great synergies with the other aspects as well- \r\n\r\n\r\n\r\n- Aggression’s riding a high in the meta right now, and Giant form gives us all the tools we need to capitalize on red’s toolkit. It almost writes itself- strong allies, [Earth's Mightiest Heroes](/card/04022), [Toe to Toe](/card/10015), you know the drill. We’ve even got native AOE with [Giant Stomp](/card/12003). When you go big, Ant-Man is very good at making the Villain go home so, you know, go stomp some bad guys.\r\n- Protection also leans on our dope Giant form. In case you got distracted by all that DAMAGE, I’ll take a moment to remind you that Giant form is packing a beefy 3 DEF, a respectable 12 HP, and lots of drip healing from all across the deck. I didn’t really conceptualize how impactful those heals would be until I started my testing, but it’s actually kind of hilarious how little Ant-Man cares about taking hits.\r\n- Leadership’s primary synergy is that you get to *use the Leadership cards*, and you’re probably already painfully aware of how that’s good enough by itself to make a solid deck. I don’t see anything in this set of Hero cards that jazzes me up about Leadership *more* than our other options, but I also feel confident that blue junkies across the playerbase won’t find anything here to complain about either. \r\n\r\nWhich brings us to Justice, which works for us on a number of levels. It covers a potential weak point in our armor- if there’s a gap in Ant-Man’s capabilities, it’s probably thwarting, where he’s not exactly *bad* but can be prone to losing the board. Tiny form is solid, but our two other cards that deal with threat only have single copies, so a few unlucky side schemes can quickly get overwhelming. Justice makes that a non-issue. \r\n\r\nFor solo players, yellow provides a lot of insurance against threat, which is inherently swingy in solo play. I also love the flavor of having your ex-convict buddies rolling around in the van keeping things [Under Surveillance](/card/06031) and giving you [Counterintelligence](/card/08017) on those nasty villains while you’re out doing Ant Things. Beyond the amusing theme and the solo benefits, we also get a lot of small synergies with Ant-Man’s mechanics that really up the fun factor.\r\n\r\nIt’s a blast to pilot- let’s talk about how to do that. \r\n\r\n### GROWING AND SHRINKING\r\n\r\nEach of our three forms is offering a distinct advantage, and they’re all solid. \r\n\r\n\r\n- Giant form gives us damage and resiliency. It’s tempting to stay here a lot, but you’ll need to make sure you aren’t losing too much tempo with that lower hand size. \r\n- Tiny form helps us deal with schemes and draw more cards, the latter of which can greatly extend the life of your turn. Going Tiny has a solid chance of getting you out of a jam. \r\n- While it might seem unforgivably boring to spend any of your time as a *normal sized* dude, it’s important to note that Scott Lang gives us an automatic heal and a sweet 6 hand size. \r\n\r\n\r\nNotch another success in the design column for FFG- it was crucial for the Hero built around flips as their gameplay hook to have good reasons to be in all of their forms at various points in every game, and this deck certainly does. Which form takes priority at a given time is a question that rarely has a truly *wrong* answer. It does depends on the board state, of course, but you’ll also make those decisions based on what order your supports and upgrades come out of the deck and hit the table. \r\n\r\n* By far our most important card is [Ant-Man's Helmet](/card/12008), a knockout upgrade that really makes the whole Hero sing. Don’t even blink at the cost- this card is just a couple of [Resize](/card/12005) or [Swarm Tactics](/card/12020) draws away from more than paying for itself, and barring a disaster of epic proportions laying total waste to your tempo you should virtually always play it immediately upon finding it. Being able to count on Helmet’s drip of benefits is a huge part of the flexibility upside to playing Ant-Man. \r\n* [Wrist Gauntlets](/card/12010) gives us an easily accessible, and even better, reusable control option, so getting it down is important. It’s also why we’re one of the best characters to run Quincarrier, and having both of those down at once gives us the kind of consistent status application most characters can only dream of. Quincarrier + a wild/energy/physical gets us a status effect (which happens to be why we’re running both copies of Power of Justice).\r\n* The damage supports- [Army of Ants](/card/12007) and [Giant Strength](/card/12009)- are also high on our priority list, and especially in solo play they help keep the board clear and get the Villain down faster than you might think. Army of Ants in particular is sneakily potent, buffing [Hive Mind](/card/12004) and helping to close the gap in stats between Tiny and Giant forms. It reminds me a bit of [Superhuman Law Division](/card/01026), in that part of it’s strength is that it’s giving us a benefit that doesn’t totally align with the form we’re in. Superhuman is good because you get to deal with threat in Alter-Ego, a rare ability, and Army of Ants is good because it gives us steady damage in Tiny form, which is otherwise focused on dealing with schemes and drawing cards.\r\n* Speaking of drawing cards, the single copy of [Skilled Investigator](/card/04047) and our playset of [Clear the Area](/card/04049) are going to combo with our other sources of draw to give us lots of ways to gain resources mid-turn and keep making moves. \r\n\r\nThis deck has a habit of dramatically expanding your options as you play out your turn, and this also happens to be is the trickiest part of how to play it. You’ve gotta make sure you think ahead- that if Clear The Area draws you a [Resize](/card/12005) or [Pym Particles](/card/12006), you’re ready to capitalize on it because you kept your lines of play open. It proves important to remember some of the fundamentals of card games, like playing cards that draw more cards as early as you can in the turn, and prioritizing permanent upgrades over events in the early game. Ant-Man will reward strong fundamentals better than most heroes. \r\n\r\n### YELLOW WITHOUT THE JACKET\r\n\r\n\r\nRise of Red Skull quietly turned Justice into a pretty reliable source of card draw, and the potential drip of cards pairs beautifully with Ant-Man’s kit. The aforementioned Clear The Area and Skilled Investigator are very reliable triggers in Tiny form, which can remove 3 threat upon flipping from the very first turn and sees that number steadily rise with [Heroic Intuition](/card/01065) down, or with [Wasp](/card/12002) or [Hive Mind](/card/12004) in hand.\r\n\r\n[Agent Coulson](/card/08011) and [Counterintelligence](/card/08017) remains a value-packed combo, and we’re playing 2 Counterintelligence so that Coulson still draws us one even if the other is already on the table. Our other friends [Nick Fury](/card/01084) and [War Machine](/card/04020) earn slots because they give us resource sinks, round out our defensive options, and are both mental resources. \r\n\r\nAh, mentals. We’d love to have more of those, and that’s one of the primary considerations for swapping cards into this deck in the coming months. Mentals have always been important in this aspect, given the ubiquity of [For Justice!](/card/01060), but they’ve gained further utility thanks to [Lay Down the Law](/card/12031). That one’s gonna be a solid card for everybody I think, with how aggressively cheap it is, but Ant-Man uniquely can flip from one Hero form to *another*, meaning it loses it’s downside and never has a chance to be clunky. It’s a total powerhouse. \r\n\r\n[Quincarrier](/card/08023) is also here as insurance for these cards, although frankly the kickers on FJ and LDTL are often not strictly necessary. In a multiplayer game with someone who really needs specific resources, you could swap it for [Helicarrier](/card/01092). Just beware the loss of consistent Wrist Gauntlet fuel. \r\n\r\n### FOLLOW YOUR HUNCH\r\n\r\n\r\nJustice is really coming into it’s own. I’m excited to see how this deck might change over time as the aspect continues to expand, but frankly, it’s likely to just be icing on the cake at that point. Even as it stands right now, with the Justice cardpool being fairly slim, I’d be willing to bet this deck can hit most of the pitches Champions can throw. It was tested on Expert, with a couple Heroic solo games in there too, and it performed to a very high standard.\r\n\r\nAnd I want to be clear that I think this deck’s power is rooted in just how much Ant-Man brings to the table just with his 15 cards. Like all of my builds, my highest priority as I chose my aspect and tested the deck was to accentuate the character’s strengths; to really maximize the *experience* of playing them. \r\n\r\nAnt-Man made that process a real joy, some of the most fun I’ve ever had playing Champions. I don’t think we’ve had a character quite this versatile since Captain America, and the fact that this versatility is so exciting to navigate has cemented him as one of my favorite Heroes, despite my having very little real attachment to the character himself. I hope this deck helps you experience that fun factor the way I did- tiny dude is **big now**,  and I think it’s very possible you’ll come away feeling the same way I do about him.",
	user_id: 3,
	hero_code: "12001a",
	hero_name: "Ant-Man",
	slots: {
		"01060": 2,
		"01062": 2,
		"01065": 1,
		"01083": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"04020": 1,
		"04047": 1,
		"04049": 3,
		"06031": 1,
		"08011": 1,
		"08012": 1,
		"08017": 2,
		"08023": 1,
		"12002": 1,
		"12003": 2,
		"12004": 1,
		"12005": 2,
		"12006": 2,
		"12007": 3,
		"12008": 1,
		"12009": 2,
		"12010": 1,
		"12020": 1,
		"12031": 3
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: ""
};
var marvelcdb_decklist_543_default = {
	id: 543,
	name: "\"Draw & Slam!\" (3.0) - She-Hulk / Leadership - March '21",
	date_creation: "2020-02-15T02:52:02+00:00",
	date_update: "2026-09-29T23:18:54+00:00",
	description_md: "_____\r\n\r\n**UPDATED (3/5/2021): Version (3.0)!!!** _I've received lots of requests to update my decks to 3.0, here goes, lots of changes!_\r\n\r\n\r\n_Changes will allow my original \"Draw & Slam\" deck to now draw & cycle your entire deck every turn. You can easily play two [Gamma Slam](/card/01021), two [Split Personality](/card/01025), and have starting hands of 10-15 cards with [Assess the Situation](/card/12033) cycling (highest # I've played in one turn is 9 so far)! And now with [Deft Focus](/card/16024), we have 3-point [Gamma Slam](/card/01021)!, and reduced cost for both [Ground Stomp](/card/01022) and [Superhuman Strength](/card/01028)!_\r\n\r\n- (+) Add:\r\n  - [Deft Focus](/card/16024) x1\r\n  - [Assess the Situation](/card/12033) x3\r\n  - [Quincarrier](/card/08023) x1\r\n  - [Ant-Man](/card/12011)\r\n  - [Stinger](/card/12014)\r\n  - [Hawkeye](/card/04011)\r\n  - [Team Training](/card/04016) x1\r\n- (-) Substract:\r\n  - [Emergency](/card/01085)\r\n  - [First Aid](/card/01086)\r\n  - [Down Time](/card/05033)\r\n  - [Falcon](/card/03011)\r\n  - [Quinjet](/card/03019) x2\r\n  - [Hawkeye](/card/01066)\r\n  - [Vision](/card/01068)\r\n  - [Lead from the Front](/card/01070)\r\n\r\n(_See other decks/guides at the bottom of this page..._)\r\n\r\n___\r\n\r\n**Overview**\r\n\r\n- Update (3.0): This deck uses low-cost Leadership allies x6 to draw 12 cards with [Strength In Numbers](/card/03017), [Avengers Assemble!](/card/03015), and then another [Strength In Numbers](/card/03017) every turn. This combo combined with [Avengers Mansion](/card/01091), [Focused Rage](/card/01027) x2, [Split Personality](/card/01025), and [Assess the Situation](/card/12033) x3 will have you drawing your entire deck every turn once it's up and running. And now there's [Deft Focus](/card/16024), a no-brainer -- Gamma Slam (3-cost!), Ground Stomp, Superhuman Strength -- all Superpowers!\r\n\r\n- After you've played She-Hulk a few times you realize that she has some very, very good cards and others that seem not so good on the surface. That, and she also has a problem with threat and getting her engine going. This deck is the solution to those problems.\r\n\r\n- This deck probably is not a beginner deck and takes some getting used to, because you play it so differently than you would any other deck. But, I've had just as much success with it as my best decks (beating every villain on Expert).\r\n\r\n____\r\n\r\n**Strategy**\r\n\r\n_Mulligan_\r\n1. [Split Personality](/card/01025)!!!\r\n2. Resource Cards: [The Power of Leadership](/card/01072), Energy, Genius, etc.\r\n3. Depending on resource cards and needs: Any ally\r\n4. Your engine cards, if you pulled [Split Personality](/card/01025)\r\n\r\n_Early Game_\r\n\r\n- This is probably the part that takes the most practice... You will actually begin the game and stay in Alter-Ego mode as long as you can. I usually flip her for the first time around the 3rd turn and hold out longer if I can before doing so. The purpose is to get your engine going, which will not happen in She-Hulk form. Her basic ability helps, as well as the allies who you will use to thwart. Also, if you get [Split Personality](/card/01025) while in Alter-Ego form early in the game, you want this. Flip over to Hero, do your ability, thwart/attack, play Split Personality and draw up and end to 6 and end on Jennifer Walters. Helps get the engine going and stay in Alter-Ego longer.\r\n\r\n_Thwarting Early_\r\n\r\n- You also want to try and get [Superhuman Law Division](/card/01026) as soon as possible, which will help you stay in Alter-Ego. You also want to dive for your engine cards and the cards that will help you the most now, you'll draw a lot of cards in this deck, don't be afraid to dump something you won't use until later. Also one of the cards that is probably despised the most for being pretty horrible, [Legal Practice](/card/01023), is actually useful these first few turns.\r\n\r\n_Gaining Momentum_\r\n- Build your board and choose which allies will help you the most dependent upon what you're dealing with ([Ant-Man](/card/13002) or [Hellcat](/card/01020) for threat and [Hawkeye](/card/04011) or [Wonder Man](/card/03014) for heavy minions.\r\n\r\n_Allies_\r\n- Another difficult thing to master is that you don't want any of your allies to die, you never block with them unless you absolutely have to. The allies are actually strictly for thwarting and for card draw with [Strength In Numbers](/card/03017). This means you actually just tank with She-Hulk, that's where her mass hit points comes in to play. You want to get your full board of 6 allies to get the most out of [Strength In Numbers](/card/03017).\r\n\r\n_Card Draw_\r\n- Once you get your draw engine down and all 6 allies out for [Strength In Numbers](/card/03017), then it's time to go to work and we all know She-Hulk has no problem pumping out damage. At this point you are going to draw to not dive for your engine, but dive for your best damage cards, and of course, [Gamma Slam](/card/01021). The fact that there is only x1 Gamma Slam, doesn't really bother you anymore, you can easily play 2 per turn and all 3 [One-Two Punch](/card/01024) per turn.\r\n\r\n- Q: _\"How do you draw your entire hand in one turn?\"_ A: Late game you will have 22 cards in your hand. Usually I start with a hand of around 10 cards due to [Assess the Situation](/card/12033) if I start in Alter-Ego form. You will easily draw 21 cards per turn with [Split Personality](/card/01025), [Strength In Numbers](/card/03017), [Avengers Assemble!](/card/03015), another Strength In Numbers, and then your [Avengers Mansion](/card/01091) and [Focused Rage](/card/01027).\r\n\r\n_Damage_\r\n- Most games I have my engine as I'm about to defeat the first stage villain, which does take longer than with other heroes. But by the time you have your engine and you flip to the second stage villain, you end it within a few turns because you're just diving for [Gamma Slam](/card/01021) twice per turn and often all 3 [One-Two Punch](/card/01024) in one turn with your card draw.\r\n\r\n____\r\n\r\n**Specific Cards/Combos**\r\n\r\n_ [Assess the Situation](/card/12033)_\r\n- Late game you'll easily play 4 of these in one turn because you're cycling your deck every turn. The most I've played in one turn is 9, giving me a staring hand of 15 cards in Alter-Ego form. That's already 75% of your deck late game. Early on don't worry too much about this card, play it if it's convenient or to maximize [Split Personality](/card/01025), but mid to late game is where this card becomes a lot of fun.\r\n\r\n_ [Hellcat](/card/01020)_\r\n- [Hellcat](/card/01020) is an Avenger and you want to maximize that with the Avenger kit. With the cards you're drawing, you will often find you are using Hellcat multiple times in one turn, possibly buffed. She works great with [Avengers Tower](/card/03024) and when you want to get rid of all your cards to maximize [Split Personality](/card/01025). There are turns where you are holding 20 cards in your hand with more resources than you can use, just play her multiple times. Also if you've used Strength in Numbers on her, you can play her again.\r\n\r\n_ [Split Personality](/card/01025)_\r\n- [Split Personality](/card/01025) is a card that you want to use in Alter-Ego form early to get your engine going by flipping first, then playing in Hero and then late in the game play starting in Hero form, flip and draw 6, and then flip back to hero form and do damage. Once you get the hang of this deck, you can use this twice in one turn late game to try and cycle your deck to draw more [Assess the Situation](/card/12033).\r\n\r\n_[Deft Focus](/card/16024)_\r\n\r\n\r\n_ [Quincarrier](/card/08023) & [Superhuman Law Division](/card/01026)_\r\n- [Superhuman Law Division](/card/01026) is actually not a bad card and very helpful early game. Also late game you'll be constantly playing [Split Personality](/card/01025), probably every turn, so you'll always be on Alter-Ego side at one point during the turn.\r\n\r\n_ [Endurance](/card/05023)_\r\n- Allows you to do a full 15-point [Gamma Slam](/card/01021) pretty easily.\r\n\r\n_ [Superhuman Strength](/card/01028)_\r\n- When you're trying to cycle your hands in a turn, try to keep these on the board so they don't go back into your deck. Which basically means, don't basic attack until you have to.\r\n\r\n_ [Assault on NORAD](/card/01138)_\r\n- Often missed with _\"I Object!\"_ Alter-Ego ability is that when you use it on [Assault on NORAD](/card/01138), you do not have to do the _Forced Response_! That is huge.\r\n\r\n______\r\n\r\n**First Turn**\r\n- An ideal first game turn would something similar to:\r\n\r\n1. You have [Split Personality](/card/01025) and some cards that will get your engine going ([Avengers Mansion](/card/01091), [Helicarrier](/card/01092), [Quincarrier](/card/08023), [Avengers Tower](/card/03024), etc.), along with an ally and some Resource Cards ([The Power of Leadership](/card/01072), [Energy](/card/01088), etc).\r\n2. You play these cards down to where you have only [Split Personality](/card/01025) and resources for it in hand. If you draw some double resource cards you could get something like an [Avengers Mansion](/card/01091), [Quincarrier](/card/08023), or [Helicarrier](/card/01092) down.\r\n3. Flip and do damage with your ability to whatever starting minion there is and then ATK killing whatever or damage to villain.\r\n4. Then play [Split Personality](/card/01025) so you have zero cards left in hand and you draw 6 fresh cards. And hopefully you get the same engine cards, an ally or something that can thwart. I've had first turns where I've gotten both [Avengers Mansion](/card/01091) and [Helicarrier](/card/01092) or [Quincarrier](/card/08023) first turn, thwarted with an ally and killed the starting minion all in turn one. It's almost an auto-win.\r\n\r\n**Late Game**\r\n- An ideal late game turn is as follows:\r\n\r\n1. On hero identity, you play 3 cards to play [Split Personality](/card/01025). \r\n2. Draw up to 6, do what you need to do as far as threat ([Superhuman Law Division](/card/01026)) if you want.\r\n3. Flip back to hero and draw, draw, draw with [Strength In Numbers](/card/03017), [Avengers Assemble!](/card/03015), another [Strength In Numbers](/card/03017) if needed or choose specific allies for it.\r\n4. One thing to pay attention to before you play the 2nd [Strength In Numbers](/card/03017) is if you're about to cycle your deck, you want to play your [Gamma Slam](/card/01021) and all your [Assess the Situation](/card/12033) so that you have a chance to re-draw them when you re-shuffle. When you play that 2nd [Strength In Numbers](/card/03017), you're likely to draw them because your deck really only has a few cards in it at that point.\r\n5. Heal with [United We Stand](/card/14031) if [Focused Rage](/card/01027) got you low.\r\n6. Start off with 10-15 cards because of cycling [Assess the Situation](/card/12033), rinse, and repeat.\r\n\r\n______\r\n\r\n**Other Card Considerations**\r\n- For what this deck tries to accomplish (draw cards), I wouldn't change much at this point for 3.0. But I encourage experimentation. One thing you can do is try to make your end-game hand smaller so it's easier to cycle. The only two cards that you can really try and get out of your hand is one [Strength In Numbers](/card/03017) or [United We Stand](/card/14031). To do that you'd want to add a card that sits on the table and will reduce your end-game hand size. So I can see playing around with the following cards:\r\n\r\n - [Team-Building Exercise](/card/12024)\r\n - [Quinjet](/card/03019)\r\n - [Sky Cycle](/card/04015)\r\n - [Honorary Avenger](/card/03025)\r\n \r\n[Team-Building Exercise](/card/12024) is probably the one I'd try first, maybe dropping a [Strength In Numbers](/card/03017). Sometimes I feel like I want two and a half [Strength In Numbers](/card/03017) in my deck. The rest of the deck I just don't know if I'd change at all at this point.\r\n\r\n_____\r\n\r\n_...As always, any suggestions/feedback or playthrough results are appreciated, thanks! And shameless plug, check out my other decks I've playtested extensively and have gotten a lot of love:_\r\n\r\n- [\"Stun Lock\" (2.0) - Captain America / Protection](https://marvelcdb.com/decklist/view/482/stun-lock-captain-america-protection-1.0)\r\n\r\n- [\"Further, Faster, Baby!\" (2.0) - Captain Marvel / Leadership](https://marvelcdb.com/decklist/view/577/further-faster-baby-2-0-capt-marvel-leadership-3.0)\r\n\r\n- [\"Tech Nova\" (2.0) - Iron Man / Protection](https://marvelcdb.com/decklist/view/510/tech-nova-iron-man-protection-1.0)\r\n\r\n- [\"Jarnbjorn Forever!\" - Black Panther / Aggression](https://marvelcdb.com/decklist/view/633/jarnbjorn-forever-black-panther-aggression-1.0)\r\n\r\n- [\"Rapid Shuri\" - Black Panther / Leadership](https://marvelcdb.com/decklist/view/3006/rapid-shuri-black-panther-leadership-1.0)\r\n\r\n- [\"Deft Webs\" - Spider-Man / Aggression](https://marvelcdb.com/decklist/view/9487/deft-webs-spider-man-aggression-1.0)\r\n\r\n______\r\n<img src=\"https://specials-images.forbesimg.com/imageserve/5d61375268cb0a0008c0486b/960x0.jpg?fit=scale\" width=\"600\" height=\"100\">",
	user_id: 2326,
	hero_code: "01019a",
	hero_name: "She-Hulk",
	slots: {
		"01020": 1,
		"01021": 1,
		"01022": 2,
		"01023": 2,
		"01024": 3,
		"01025": 1,
		"01026": 1,
		"01027": 2,
		"01028": 2,
		"01066": 1,
		"01068": 1,
		"01070": 1,
		"01072": 2,
		"01073": 1,
		"01085": 1,
		"01086": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"03011": 1,
		"03013": 1,
		"03014": 1,
		"03015": 1,
		"03017": 3,
		"03019": 2,
		"03024": 1,
		"05023": 1,
		"05033": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "solo, multiplayer, theme"
};
var marvelcdb_decklist_577_default = {
	id: 577,
	name: "\"Further, Faster, Baby!\"  (2.0) -  Capt Marvel / Leadership",
	date_creation: "2020-03-01T11:31:45+00:00",
	date_update: "2026-09-29T23:19:03+00:00",
	description_md: "_____\r\n\r\n_(This is a reworked deck (2.0) from an old version. I like this version a lot better & plays entirely different. This is now one of my strongest decks (and most fun), easily winning on expert vs any villain.)_\r\n\r\n- _Lots and lots of card draw, leading to big turns with both fully maxed [Energy Channel](/card/01018) and big ally turn with [Lead from the Front](/card/01070) & [Avengers Assemble!](/card/03015)!_\r\n\r\n- (_See other decks/guides at the bottom of this page...)_\r\n\r\n______\r\n\r\n**Overview**\r\n\r\n- 20 <span class=\"icon-energy\"></span> to use Captain Marvel's _Rechannel_ heal/draw one card ability every turn, [Energy Channel](/card/01018), [Vision](/card/01068), and [Photonic Blast](/card/01013). Use [Enhanced Reflexes](/card/05024) for this as well.\r\n\r\n- This deck utilizes mostly Avengers ([Spider-Woman](/card/01011) is an Avenger) for bonus with [Avengers Tower](/card/03024).\r\n\r\n- You'll also find Captain Marvel (along with Black Panther) does well on resources needed for allies/Ally aspect. You'll be able to build your board quickly and set up for massive turns with [Lead from the Front](/card/01070) & [Avengers Assemble!](/card/03015). All the while energizing [Energy Channel](/card/01018).\r\n_____\r\n\r\n**Strategy**\r\n\r\n- With this version you'll want to draw as many cards as possible with [Strength In Numbers](/card/03017), [Photonic Blast](/card/01013), [Alpha Flight Station](/card/01015) and Captain Marvel's abilities.\r\n\r\n- Try to get your Energy Channels down early, that way when you come to the end of your turn if you have any <span class=\"icon-energy\"></span> cards, just dump them into the Energy Channels. You can also get [Enhanced Reflexes](/card/05024) to do the same.\r\n\r\n- When you drop [Spider-Woman](/card/01011) be sure to flip to utilize your card draw as to be most efficient with Captain Marvel's better ability and [Alpha Flight Station](/card/01015).\r\n\r\n- Early game build your ally board and card engine ([Avengers Tower](/card/03024), [Alpha Flight Station](/card/01015). \r\n\r\n- Late game it'll be a lot easier to defend, but don't worry about [Captain Marvel's Helmet](/card/01016) or [Cosmic Flight](/card/01017) too early in the game.\r\n\r\n- Try to keep your allies on the board with [Honorary Avenger](/card/03025) and [First Aid](/card/01086). You want to try and have 5 allies on the board to take full advantage of [Strength In Numbers](/card/03017).\r\n\r\n- End game will be pretty easy and your last turn will probably be insane damage with 20 damage from [Energy Channel](/card/01018), multiple [Photonic Blast](/card/01013) and another 20-30 damage with 5 allies plus [Lead from the Front](/card/01070) x2 & [Avengers Assemble!](/card/03015).\r\n\r\n- I will edit with a more detailed write-up soon...\r\n______\r\n\r\n**Other Cards to Consider:**\r\n\r\n- Another [Honorary Avenger](/card/03025)\r\n- Another [First Aid](/card/01086)\r\n- [Inspired](/card/01074) (if you're playing multiplayer with Spider-Man for [Black Cat](/card/01002)).\r\n\r\n______\r\n\r\n_Any feedback is welcome, thanks! Also check out my other decks I've playtested extensively:_\r\n\r\n- [\"Tech Nova\" (2.0) - Iron Man / Protection](https://marvelcdb.com/decklist/view/510/tech-nova-iron-man-protection-1.0)\r\n\r\n- [\"Stun Lock\" (2.0) - Captain America / Protection](https://marvelcdb.com/decklist/view/482/stun-lock-captain-america-protection-1.0)\r\n\r\n- [\"Avengers, Draw & Slam!\" (2.0) - She-Hulk / Leadership](https://marvelcdb.com/decklist/view/543/avengers-draw-slam-she-hulk-leadership-1.0)\r\n\r\n- [\"Jarnbjorn Forever!\" - Black Panther / Aggression](https://marvelcdb.com/decklist/view/633/jarnbjorn-forever-black-panther-aggression-1.0)\r\n\r\n- [\"Rapid Shuri\" - Black Panther / Leadership](https://marvelcdb.com/decklist/view/3006/rapid-shuri-black-panther-leadership-1.0)\r\n\r\n_____\r\n\r\n<img src=\"https://www.sideshow.com/wp/wp-content/uploads/2019/03/Life-of-Captain-Marvel-Origin-Comic-Art.jpg\" width=\"600\" height=\"200\">",
	user_id: 2326,
	hero_code: "01010a",
	hero_name: "Captain Marvel",
	slots: {
		"01011": 1,
		"01012": 3,
		"01013": 3,
		"01014": 2,
		"01015": 1,
		"01016": 1,
		"01017": 2,
		"01018": 2,
		"01066": 1,
		"01067": 1,
		"01068": 1,
		"01070": 2,
		"01072": 2,
		"01073": 1,
		"01084": 1,
		"01086": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"03011": 1,
		"03013": 1,
		"03015": 1,
		"03017": 2,
		"03024": 1,
		"03025": 2,
		"05024": 2
	},
	ignoreDeckLimitSlots: null,
	version: "3.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var marvelcdb_decklist_6252_default = {
	id: 6252,
	name: "Build a Hulk - Solo Hulk Justice (Undefeated on Expert)",
	date_creation: "2021-01-08T17:28:57+00:00",
	date_update: "2026-09-15T01:31:04+00:00",
	description_md: "## UPDATE - Jan 2022 (Vision Release)\r\nAdded 8\r\n- 1 [Speed](/card/15010)\r\n- 3 [Sonic Rifle](/card/20015)\r\n- 3 Meditation\r\n- 1 [Crew Quarters](/card/20029)\r\n\r\nCut 7\r\n- 1 [Daredevil](/card/01058)\r\n- 1 [Mockingbird](/card/01083)\r\n- 3 [Concussive Blow](/card/05031)\r\n- 1 [Espionage](/card/08033)\r\n- 1 [Down Time](/card/05033)\r\n\r\n_A few more recent releases have naturally fit what this deck is trying to accomplish. [Speed](/card/15010) is a slightly weaker ally than [Daredevil](/card/01058) overall, but he is better in this deck since he is a much better thwarter with 1 additional hit point letting him thwart for a total of 8 split across your choice between 2-4 turns. [Sonic Rifle](/card/20015) is an even better confusion source than [Concussive Blow](/card/05031) giving you two confusion effects off of 1 card. It's also playable in alter ego form which is particularly nice because the recently released meditation is excellent in this deck to help pay for the plethora of 3 cost supports. It is the opposite of [Limitless Strength](/card/10007) in that it is effectively a triple resource that can only be used in alter ego form._\r\n\r\n\r\n## Original Write Up:\r\nThis deck has cleared every scenario on expert with 0 losses.\r\n\r\nI don't usually upload decks I build on here - but I found building a Hulk solo deck such a challenge that I thought I would share my experience.\r\n\r\n**Pre-amble - why justice?\r\n**\r\nInitially I wanted to play Hulk with aggression. I deliberately wanted to avoid leadership hulk because I don't believe there's any real synergy there. It works, but only because leadership is so strong that you can win without ever using the Hulk cards. Aggression is a natural fit because it complements Hulk's strengths. The inital plan was to go for a hyper aggressive rush deck with near 0 thwart. Unfortunately, I found against Klaw this fell short. I then tweaked this to add a few good aggression/neutral allies along with cards like [\"You'll Pay for That!\"](/card/10016) to give the deck some thwart. This still wasn't enough and so I kept tweaking until I realised that the only aggression cards I was keeping were thwart cards/allies. At this point, it was clear I might as well just be playing justice.\r\n\r\n**Utilising Hulk's Strengths\r\n**\r\nHulk has two main strengths, and building a Hulk deck that doesn't actively benefit from them is going to make it feel like you should just play a different hero. \r\n\r\n1) Hulk's Attack power. This means Hulk doesn't need any extra attack cards at all [Concussive Blow](/card/05031) is only really played for the confusion).  \r\n\r\n2) Hulk's health/recovery. Hulk has huge Hit points and a decent recovery. Not only that, but he also has built in ways to boost both ([Banner's Laboratory](/card/10008) and [Immovable Object](/card/10010).\r\n\r\nThe high hit points means he can afford to be a bit slow at dealing with the board. Staying in hero form a bit longer than other heroes might means less threat will mount up on the main scheme and you will have time to set up.\r\n\r\nHowever, I don't believe Hulk is actually a stay in hero form all game hero. He doesn't have enough ways to block damage. You are fighting a losing fight whenever you have to actually block with hulk and he simply doesn't have the resources to chump block with allies repeatedly. So eventually, even with 22 health you will need to flip down.\r\n\r\nThe 8 recovery that he can build up to really helps reward this. Adding in cards like [Under Surveillance](/card/06031), [Counterintelligence](/card/08017) and [Concussive Blow](/card/05031) means you have far more opportunities to flip down to alter ego form. This also lets you make use of banner's ability and his laboratory.\r\n\r\n**[Beat Cop](/card/10029)\r\n**\r\nOne of the strongest justice cards is easily [Beat Cop](/card/10029). Being able to thwart 1 every turn gives Hulk just enough control that even finding one makes a huge difference in your ability to slow down the game and set up.\r\n\r\nIt's also really nice to use [Beat Cop](/card/10029) to clear off a guard minion to let you attack the villain directly.\r\n\r\n**2+1=3\r\n**\r\nWith so many key side schemes having 3 threat on them, it makes a lot of sense to pair beat cop with some 2thw cards. [Agent Coulson](/card/08011) and [Clear the Area](/card/04049) are both very cheap ways to do this. [Daredevil](/card/01058) can be expensive, but he does have the benefit of the physical resource. [Mockingbird](/card/01083) is just a generically strong ally that can be played in place of [Beat Cop](/card/10029) to thwart for 1 for a few turns whilst blocking 2 attacks.\r\n\r\n**[Avengers Mansion](/card/01091) & Co\r\n**\r\nThis deck can afford to take the time to build up. Hulk needs the extra resources/cards that that mansion and the carriers provide. \r\n\r\n**Conclusion\r\n**\r\nOverall this Hulk deck feels really satisfying to play. Building up Hulk's tableau is very rewarding and by the end game you have lots of different options and tools to answer whatever is on the board.\r\n\r\nMost importantly though, is that Hulk is still the one that wins the game. You have very little ways to deal damage outside of his signature cards.\r\n\r\nWith a full tableu built up you'll have plenty of resources/card draw AND a small deck which means you can comfortably chain together Hulk's naturally powerful signature events to pile on the damage and win.",
	user_id: 7491,
	hero_code: "10001a",
	hero_name: "Hulk",
	slots: {
		"01058": 1,
		"01062": 2,
		"01083": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"04047": 1,
		"04049": 3,
		"05031": 3,
		"05033": 1,
		"06031": 1,
		"08011": 1,
		"08017": 1,
		"08023": 1,
		"08033": 1,
		"10002": 2,
		"10003": 2,
		"10004": 2,
		"10005": 2,
		"10006": 2,
		"10007": 2,
		"10008": 1,
		"10009": 1,
		"10010": 1,
		"10029": 3
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: ""
};
var marvelcdb_decklist_6768_default = {
	id: 6768,
	name: "Defend The Nest | Wasp/Protection v1.0",
	date_creation: "2021-02-02T08:24:55+00:00",
	date_update: "2026-09-14T18:28:05+00:00",
	description_md: "## **A VICIOUS STING**\r\n\r\n\r\n_(Note- at the time of publication, [Multiple Man](/card/14012) was available for testing, but not for publishing decklists. This deck runs all 3 copies of him, and NOT Black Widow, Brother Voodoo, or Luke Cage)_\r\n\r\nIf the fear was that [Nadia Van Dyne](/card/13001b) would just be a watered down version of [Scott Lang](/card/12001b), I think it’s safe to put those fears to rest. \r\n\r\nI don’t envy the designers who had to tackle her. Ant-Man’s gimmick, the constant flipping between three forms with incremental benefits, feels like a natural direction for the iconic size-changing Avengers. Making Wasp and her own three forms operate in a distinct way while maintaining the feel was surely no small task. Make no mistake, it _is_ different. So different, in fact, that it can be a bit of a bear to pilot, and I hope this decklist can help you get a head start!\r\n\r\nYou may have heard by now that Wasp has excellent damage output, and you’ve heard correctly. Ant-Man did too, really, but the primary difference is that Nadia’s damage output is far more straightforward. [Giant Strength](/card/12009) and a commanding the [Army of Ants](/card/12007) were crucial parts of getting damage out of Scott, but here the damage comes fast and furious in the form of two *exceptional* damage events. \r\n\r\nThose cards are well-priced and versatile, and in isolation, those words apply to most of Wasp’s cards. What can be challenging is gelling all the pieces together into something resembling a gameplan, and to start we have to ask a basic question;\r\n\r\n_What makes Wasp special?_\r\n\r\n### **FLAPPIN' STATS**\r\n\r\nHow’s this for special- in terms of raw numbers, Nadia starts out solid and is only one card away from having the best inherent stats of any Hero in Champions. \r\n\r\nWith [Wasp's Helmet](/card/13010), she flies in swinging at 1/2/3 in Tiny and (holy crap) 3/2/3 in Giant. And 5 hand size on both sides to boot! 3 THW and 3 DEF on one Hero hasn’t been seen so far out of someone’s base Hero cards, probably because those numbers directly combat the two ways a player can lose in Champions. \r\n\r\nWith her basic powers alone, Wasp is good at staying alive, and she is good at removing threat. Those are two pretty awesome things to be good at, and this statline is enough reason by itself to take a hard look at Wasp, especially as the cardpool expands and more cards trigger off of basic powers. \r\n\r\nThe other very solid fundamental she brings to the table is G.I.R.L. on the Alter-Ego side, which gives us easy recursion of any card with a <span class=\"icon-mental\"></span>. \r\n\r\nListen- getting a few more uses out of *just* [Genius](/card/01089), a card it’s safe to assume you were gonna run anyway, is already knocking on the door of best Alter-Ego ability in the game. Throw in an entire cardpool’s worth of potential mental cards that she can reshuffle, and the fact that her best Hero cards are <span class=\"icon-mental\"></span> as well, and we have an ability worth building around and being over the moon for. \r\n\r\nThese two things are our thesis for Wasping, the defining elements of what make her awesome. Handily, they give us an excellent excuse to win games with Wasp using that oft-neglected aspect- Protection. \r\n\r\n### **OKAY BUT ARE YOU REALLY MAKING ME PLAY STUPID PROTECTION WITH MY SHINY NEW WASP**\r\n\r\n\r\nI really am.\r\n\r\nThis is partially because when playing against harder scenarios, especially solo, very few characters can even consistently *win* out of green, and I don’t want to miss the opportunity to highlight what I believe to be a really strong Protection character. Wasp has definitely joined that pantheon, and here’s why:\r\n\r\n* Protection’s very nature slows the game down, so if you can’t do enough damage, you often just stall out and lose. **But Wasp does great damage. **\r\n* Protection is not proactive about threat, which means it’s a non-starter for characters without ways to deal with it natively. **But Wasp has really solid threat management tools. **\r\n* Lastly, you have to have good reasons to defend, and many characters don’t. **But Wasp is packing a 3 DEF with extra damage reduction and Retaliate 1 in her 15. **\r\n\r\nThis isn’t the aspect she’s necessarily easiest to play in. She can really do just about anything well, so if you want to just get right to waltzing past Zola and Ultron with no fuss, hit up Leadership or Justice and watch the fireworks. She’ll reward you. \r\n\r\nBut if you want to see all that she can be, if you want to maximize the coolest elements of what she uniquely brings to the table, I think this is the build for you. Let’s talk strategy:\r\n\r\n\r\n\r\n- We’re in Protection. We cannot miss an opportunity to be proactive about threat management, because half of our deck is green cards that won’t help much with that. This means we have to draw lines in the sand that can’t often be crossed. Every [Giant Help](/card/13003) must be played. Every [Rapid Growth](/card/13005) must be played and used to THW. Allies should be THWing unless there’s an emergency minion to clear. Adopting this philosophy is necessary for many Protection and Aggression builds, but even then it’s often not enough. Luckily, Wasp brings enough to the table that it usually is. \r\n- This applies to using her basic powers too. You should almost always be exhausting to THW, even when it’s not immediately apparent that we need to.\r\n- Luckily we don’t have to worry too much about missing out on damage- [Pinpoint Strike](/card/13004) and [Wasp Sting](/card/13006), plus the occasional pings from Small but Mighty, do a great job keeping Wasp ahead on damage. These cards can both be shuffled back in with G.I.R.L., and that's how you close the game out. Also, don’t forget that Wasp Sting is an incredible drone-killer and very solid AOE tech overall. \r\n- This solid event-based damage means we get to treat our Tiny ability, Small but Mighty, as a happy opportunity and not a play-around mechanic. It’s a good thing to have, but it’s far from our most potent effect, and most of the time we’re stronger in Giant form. Don’t sell the farm for multiple triggers of Small but Mighty. Optimize in other ways. \r\n- Wasp has three upgrades that are all very impactful and should take priority. [Bio-Synthetic Wings](/card/13009) is usually the extra edge we need to feel really confident that we’ll score an [Unflappable](/card/09020) trigger, but is lower on our list of high priority plays. [Wasp's Helmet](/card/13010) is NOT low on that list- much like [Ant-Man's Helmet](/card/12008), it’s so good that unless you are certain you will lose the game by spending the 2 resources, you must drop everything to play Helmet the moment you see it. [Red Room Training](/card/13008) is a singular tech card with two great effects that can make big difference.\r\n\r\nSpeaking of upgrades, the green upgrades are critical- Protection has always gotten a lot of mileage out of these 1 drops, and they’re great as always here. \r\n\r\n* [Electrostatic Armor](/card/10031) combines with the above-mentioned [Red Room Training](/card/13008) to give us top-tier passive minion control and game acceleration. Let ‘em smack you, finish ‘em for Small but Mighty triggers, profit. \r\n* [Unflappable](/card/09020) helps us refuel after spending cards in the Villain phase. \r\n* [Armored Vest](/card/01081) makes every DEF exhaust more potent (and there’s gonna be a lot of them.)\r\n* [The Night Nurse](/card/09019) helps us not lose tempo in crucial moments.\r\n\r\nWhen you can, make sure these get played- you’re only carrying one of each, although G.I.R.L. does give you a second chance on several of them if you need to use it as a resource in a pinch. \r\n\r\n### **INDOMITA BULL GIVES YOU WINGS**\r\n\r\n\r\nThis deck’s gameplan is to be unbreakable in Hero mode and utilize Wasp’s strong stats to keep tempo. The keys to accomplishing that are found in the cards we’re running at 3x- [Perseverance](/card/13033), [Indomitable](/card/01082), [Counter-Punch](/card/01077), and our unlikely centerpiece, [Multiple Man](/card/14012).\r\n\r\nBoth Wasp and Ant-Man can always trigger [Perseverance](/card/13033), which means that like [Lay Down the Law](/card/12031) and [Surprise Attack](/card/13014) it just *completely* loses it’s conditional nature and becomes straight value. It’s awesome. In multiplayer, use that toughness to absorb your own attack without breaking a sweat, and then follow up and defend for someone else. If a Villain turn passes in multiplayer and you *didn’t* trigger [Unflappable](/card/09020), you might not be Wasping hard enough. \r\n\r\n[Counter-Punch](/card/01077) and [Indomitable](/card/01082) help us get the most out of our crazy statline. I’m still really into Counter-Punch, but my high praise of it is not necessarily authoritative. If you feel inclined to be a bit more meta-appropriate (and you feel comfortable with a higher resource curve) you could swap it out with [Desperate Defense](/card/09015) for a similar effect that gives you more opportunities to THW.\r\n\r\nAnd then we have [Multiple Man](/card/14012), which is the closest thing we have to a build-around card. The guy is just exceptional in solo, but he does have a significant caveat- if you don’t want to play him on the same turn you see the first copy of him, he’s made actively worse by being in the discard pile, as that’s the one place he can’t pop out of. Luckily for us, big-brain Multiple Man has a <span class=\"icon-mental\"></span>. This means Nadia says no to all that downside, using her influence over at G.I.R.L. to make sure Jamie is always on call. \r\n\r\nThis was the initial theorycraft behind this build and, unlike most of my hair-brained deckbuilding schemes, I was ELATED to discover that it actually worked great. Being able to time your Multiple Man drop to ensure he gets his full value gives you so much security and time to stay in Hero mode. Combined with [Perseverance](/card/13033) and the ability to swap from one Hero form to another, you’ll be routinely shocked by how comfortably Wasp can stay in the line of fire turn after turn. And when all of your tricks have been used up and the villain finally does get an attack off on you? Well, you’re probably at 4 DEF with an [Indomitable](/card/01082) on the board. \r\n\r\nHave fun. \r\n\r\n### **BRING A BUCKET AND A MOP, THAT’S SOME WASP**\r\n\r\n\r\nIn the middle of my testing, I got an opportunity to play as Ant-Man while my buddy played Wasp for the first time, and it was the first time I got to experience them as a team. We both laughed a lot during that game, making tons of stupid bug jokes and snatching victory from the jaws of defeat against Mutagen Formula. \r\n\r\nI realized in that game that the Champions designers pretty much nailed the cool factor of two iconically connected characters fighting together. It was a ton of fun, but frankly I've been pretty confident that they’d manage that part ever since this pair was announced. I was less sure that both Wasp and Ant-Man would hold up mechanically as individual characters in such a way that players would want to return to them over the years. When Ant-Man dropped and hit that mark, I became even more nervous for Wasp. I was almost positive they couldn’t go 2 for 2. \r\n\r\nI was wrong. Wasp has the flexibility and the damage ceiling to hang with any scenario, and an Alter-Ego ability that can only keep increasing in potency. It’s been awesome to see the community rally around her release and I don’t think we’ve seen the last of what she can do. \r\n\r\nFly forth and conquer.\r\n\r\n(ps these are absolutely atrocious section titles and im very sorry)",
	user_id: 3,
	hero_code: "13001a",
	hero_name: "Wasp",
	slots: {
		"01075": 1,
		"01076": 1,
		"01077": 3,
		"01081": 1,
		"01082": 3,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"08023": 1,
		"09012": 1,
		"09013": 1,
		"09014": 1,
		"09019": 1,
		"09020": 1,
		"10031": 1,
		"12020": 1,
		"13002": 1,
		"13003": 2,
		"13004": 3,
		"13005": 2,
		"13006": 2,
		"13007": 2,
		"13008": 1,
		"13009": 1,
		"13010": 1,
		"13018": 1,
		"13033": 3
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: "solo, multiplayer, theme"
};
var marvelcdb_decklist_6898_default = {
	id: 6898,
	name: "2 Fast 2 Furious",
	date_creation: "2021-02-06T23:57:57+00:00",
	date_update: "2026-09-24T21:27:55+00:00",
	description_md: "I’ve been playing around with the twins on the board the last few days and had almost settled on Quicksilver with Protection. He was crazy good but fancied trying my hand at a different aspect, and I havn't really played much Aggression of late so thought I'd have a punt at it. I realised once he’s got his board down it’s pretty easy to get him at 6+ ATK and be able to ready him several times a turn for some insane amounts of damage, whilst wielding a very large axe.\r\n\r\nTo start with, the deck includes a couple of copies of [Combat Training](/card/01057) to help boost that attack alongside [Reinforced Sinew](/card/14011), but I also really like [Adrenaline Rush](/card/14022). The idea is to get as much sitting on the board as possible (hence being rather heavy on the Upgrades and Allies) so it’s easy to keep cycling through the events, namely [Always Be Running](/card/14003) and [Maximum Velocity](/card/14005). \r\n\r\nThe most important thing though is to hard mulligan for [Friction Resistance](/card/14009). Once you ready up from one of your various sources, you can then ready this fantastic resource generator. Every. Single. Time. The next piece of the combo is [Jarnbjorn](/card/06019). Every time you attack you get to trigger Jarnbjorn for an extra 2 damage, the idea being exhaust, trigger Jarbjorn using Friction Resistance’s <span class=\"icon-physical\"></span> resource, ready by whatever means you need to (Quicksilver’s ability, [Tenacity](/card/01093) etc) and then ready Friction Resistance too. Rinse and repeat!\r\n\r\nThe allies are there to pretty much chump block where possible, or help trigger [Earth's Mightiest Heroes](/card/04022), therefore I've tried to go for the cheapest resource allies (the card from Ironheart is great, and Mockingbird's Stun buys me an extra turn in Hero form). I’ve put Sentry in there as well to get some Thwarting actions in too (plus he’s an Avenger and amazing value).\r\n\r\nCurrently testing out [Moment of Triumph](/card/12030), which can help heal in a pinch especially on those turns I’m on 5-7 ATK as I’m trying to stay in hero form as much as possible unless I need to flip to AE and trigger [Serval Industries](/card/14007) to get those readies back in my deck. It’s very much a flex card though and I have tried it with one of either [Civic Duty](/card/14023), [Chase Them Down](/card/01052) or [Into the Fray](/card/13013) just to help with Thwarting in true solo. [Skilled Strike](/card/09037) will likely be in the deck in it’s place when against some of the slightly weaker hitting villains, or if I’m playing with someone running Protection so I can purely focus on damage dealing.\r\n\r\nif though like me you play a lot of true solo, don’t worry about spending a turn using Maximum Velocity in concert with [Hyper Perception](/card/14010) to try and clear a tonne of threat off the board.\r\n\r\n[Down Time](/card/05033) and [Endurance](/card/05023) I feel are somewhat needed, the former works nicely what with the various readies in the deck so you don’t feel like you wasted a turn just healing in alter-ego mode. The latter is very much appreciated as a buffer whilst you’re setting yourself up early.\r\n\r\nI love Pietro as he’s an incredibly versatile hero who can play all the aspects in several different ways. Haven’t really tried him *too* much, but I’ve had a lot of success against this in solo (as well as paired with Scarlet Witch in both Protection and Justice) against several of the Expert villains. It's a relatively straightforward deck to play as it's just boost stats and ready as many times as possible but it's heaps of fun, especially when you have set yourself up and can easily ready 4/5 times in one turn all whilst triggering Jarnbjorn several times. It's definitely feasible to be hitting for 40 damage and more thereafter, which can easily take out several Guarding minions and the Villain in solo, or even a single Villain stage in multiplayer by yourself.\r\n\r\nAlways intrigued to know what changes y'all would make or if there is something glaringly obvious I've omitted!",
	user_id: 3779,
	hero_code: "14001a",
	hero_name: "Quicksilver",
	slots: {
		"01050": 1,
		"01057": 2,
		"01083": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01093": 2,
		"04022": 2,
		"04040": 1,
		"05023": 1,
		"05033": 1,
		"06018": 1,
		"06019": 1,
		"08023": 1,
		"10012": 1,
		"12030": 2,
		"13012": 1,
		"13018": 1,
		"14002": 1,
		"14003": 4,
		"14004": 2,
		"14005": 2,
		"14006": 1,
		"14007": 1,
		"14008": 1,
		"14009": 1,
		"14010": 1,
		"14011": 1,
		"14022": 3
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"aggression\"}",
	tags: "solo, multiplayer, theme"
};
var marvelcdb_decklist_7692_default = {
	id: 7692,
	name: "Scarlet Witch Turbo Draw and Build HEROIC clearing",
	date_creation: "2021-03-08T08:04:12+00:00",
	date_update: "2026-09-29T03:32:34+00:00",
	description_md: "## UPDATE - Jan 2022 (Vision Release)\r\nAdded 4\r\n- 1 [Zone of Silence](/card/21050)\r\n- 1 [Determination](/card/21052)\r\n- 2 [One Way or Another](/card/22015)\r\n\r\n\r\nCut 2\r\n- 1 [Heimdall](/card/06020)\r\n- 1 [Mockingbird](/card/01083)\r\n\r\n_There aren't a lot of flex spots in the deck to clear space for these changes but all of the additions are worth their spot. [Zone of Silence](/card/21050) is a definitive staple for any mystic deck, and [Determination](/card/21052) is strong in this deck as well because should always been cycling through a lot of cards each turn and it will just naturally get ditched along the way. [One Way or Another](/card/22015) is very strong here for its ability to help you draw your deck, but also to help set up [Clear the Area](/card/04049) and [Skilled Investigator](/card/04047)._\r\n\r\n_These changes do put the deck total up to 42, which isn't ideal. My further cuts would probably be [Wiccan](/card/15011) and 1 [Turn the Tide](/card/15015) but both of these cards are strong enough in their own right that I don't think its worth it and the ally count starts to get on the low side. There is so much draw that you still very quickly see most of your deck so playing 42 isn't the worst thing in the world._\r\n\r\n\r\n## Original Write Up:\r\n\r\nI've been really excited to share this very powerful deck as I've been playing Scarlet Witch for a while. Initially I was going through scenarios on Expert, but this deck was having no issues so I stepped it up to Heroic. This deck has so far cleared the following scenarios solo:\r\n\r\nEXPERT Rhino/Bomb Scare (1st attempt)\r\nEXPERT Klaw/Masters of Evil(1st attempt)\r\nEXPERT Ultro/Under Attack (1st attempt)\r\nHEROIC 2 Risky Business/A Mess of Things (1st attempt)\r\nHEROIC 1 Mutagen Formula/Goblin Gimmicks (2nd attempt)\r\nHEROIC 1 Kang/Anachronauts (1st attempt)\r\n\r\nFull Red Skull Campaign:\r\nHEROIC 1 Crossbones (2nd attempt)\r\nHEROIC 1 Absorbing Man (1st attempt)\r\nHEROIC 1 Taskmaster (1st attempt)\r\nHEROIC 1 Zola (1st attempt)\r\nHEROIC 1 Red Skull (1st attempt)\r\n\r\n\r\n**Deck Concept**\r\nAs always, I start deckbuilding by looking at a heroes strengths and weaknesses.\r\nScarlet Witch's Strengths:\r\nCard Draw\r\nLow cost powerful events\r\nVery powerful first turns when compared to other heroes\r\n\r\nScarlet Witch's weaknesses\r\nLow permanent upgrades/resource generation\r\nAcceleration tokens\r\n\r\nSo, the idea with the deck was to develop something which really took advantage of her high card draw and big first turns to allow her to quickly and safely transition into a built up setup using non hero aspect/basic permanents. Double resources (and [Chaos Magic](/card/15003)) are key here - and Scarlet Witch will see them a LOT.\r\n\r\nOnce Set up the aim is to very quickly cycle through your deck taking advantage of her powerful events to win swiftly. By the midgame you should be playing at least 2 (often 3) [Hex Bolt](/card/15004) every turn.\r\n\r\n**The Draw and Build**\r\n[Spiritual Meditation](/card/15019), [The Sorcerer Supreme](/card/09026) and her alter ego ability give Scarlet Witch an incredible amount of draw that allow her to see so much of her deck so quickly. This means it is very easy to find specific card combinations. This deck is designed to be VERY aggressive when using that draw. You should be mulliganing away anything that isn't an extra resource/[Chaos Magic](/card/15003) or a key support/upgrade. Occasionally [Nick Fury](/card/01084) Fury can be kept - playing him off of [Chaos Magic](/card/15003) lets you draw 3 cards whilst only spending 2.\r\n\r\nTurn 1 you should be able to develop MULTIPLE permanent upgrades/resources. I have had games where turn 1 I have brought out [Quincarrier](/card/08023), [Helicarrier](/card/01092) AND [Nick Fury](/card/01084). This is because you are drawing so many ways to draw that you WILL find your permanents, and you should have enough extra resource cards to pay for them easily.\r\n\r\n\r\n**Allies**\r\nEarly builds of this deck ran more allies. I initially played [Lockjaw](/card/05018), [Spider-Man](/card/13019) and even [War Machine](/card/04020) to make sure The Power in All of Us was always live. However, that just turned out not to be necessary thanks to all of the card draw. I chose to only play what I believed were the strongest allies.\r\n\r\n[Ironheart](/card/13018) and [Nick Fury](/card/01084) both help to keep the cycle up, [Heimdall](/card/06020) ([Chaos Magic](/card/15003) anyone?) and [Wiccan](/card/15011) both have strong synergy with Scarlet Witch's kit and [Mockingbird](/card/01083) is just good...\r\n\r\n**Justice**\r\nFirst and foremost this deck is actually really just a basic deck with a justice splash. I once hoped to be able to include [The Power of Justice](/card/01062) as well, but there isn't enough room or good 2+ cost Justice cards to warrant it.\r\n\r\nI chose justice because I believe it has the 2 strongest aspect event cards: [Clear the Area](/card/04049) and [Turn the Tide](/card/15015). [Clear the Area](/card/04049) is like a mini [Hex Bolt](/card/15004) that only discarded 2 cards but hit 1 and 2 boost icons. The draw synergises with the deck's gameplan as well. [Turn the Tide](/card/15015) deals 3 damage for 1 card, with a token requirement - the card is BUSTED. Since the gameplan is to play lots of [Hex Bolt](/card/15004) which can be unpredictable and might not fully deal with a problem, having cheap ways to clean up afterwards is really nice.\r\n\r\n[Under Surveillance](/card/06031) helps with potential acceleration tokens, and [Skilled Investigator](/card/04047) further capitalises on the thwart. \r\n\r\n**Conclusion**\r\nThis deck is very powerful, and it also asks you to think a lot. It won't be uncommon for you to look at a 8+ card hand and wonder if you can kill the villain that turn. The deck is good enough to win even if you do make mistakes, but if you play it perfectly it's just crazy!",
	user_id: 7491,
	hero_code: "15001a",
	hero_name: "Scarlet Witch",
	slots: {
		"01083": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"04047": 1,
		"04049": 3,
		"06020": 1,
		"06031": 1,
		"08023": 1,
		"09026": 1,
		"13018": 1,
		"13024": 2,
		"15002": 1,
		"15003": 1,
		"15004": 4,
		"15005": 3,
		"15006": 1,
		"15007": 1,
		"15008": 3,
		"15009": 1,
		"15011": 1,
		"15015": 3,
		"15019": 3
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: ""
};
var hercules_aggression_default = {
	id: 59846,
	name: "Tryhard Demigod",
	date_creation: "2026-02-23T14:39:42+00:00",
	date_update: "2026-09-29T14:49:36+00:00",
	description_md: "# Tryhard Demigod\r\n\r\n### **[Hercules vs Expert Hela Playthrough](https://www.youtube.com/watch?v=LZ2IIZ3LOUg)**\r\n\r\nForget about fun combos or theme, Hercules is doing everything he can to clear his labors!\r\n\r\n# Clearing Labors\r\n\r\nThis deck tries to clear Herc's labors as efficiently as possible so he can power up his events. Since it's completely random which labor we get first, aggression is a very proactive way to tackle them because this aspect has the most versatility across the 3 labors.\r\n\r\n - Defeat the Hydra: This is the most difficult labor for the other aspects to tackle because we have to deal *attack* damage. That means even if Hercules is the one dealing damage like with Jarnbjorn or Strength in Diversity, the Hydra minion won't take damage because that is not considered *attack* damage. Limitless Stamina is an auto-include as a basic card, but aggression cards like Savage Strike, Spoiling for a Fight, and Toe to Toe are efficient ways to deal easy damage to the minion. The amount of cards can be interchangeable depending on the scenario you're facing, but I prefer 2x Savage Strike, 1x Spoiling for a Fight, and 3x Toe to Toe (because Toe to Toe also aides in clearing another labor).\r\n\r\n - Embody Pathos: Thank goodness this side scheme gains assault! Limitless Stamina is once again the best to take care of this scheme, using Herc's ATK stat to remove threat. Between the readies from Son of Zeus and Spoiling for a Fight, and the thwarting from Wisdom of Athena, this is the easiest labor to clear especially if the side scheme doesn't have as much pressure (like a crisis, acceleration, or amplify in a situation where that icon is least impactful).\r\n\r\n - Protect Humanity: This labor is best cleared in protection since Herc can draw attacks with cards like Taunt or Ready for a Fight, but aggression is arguably the second best at Protecting Humanity because of Toe to Toe which can force the villain to attack you. We don't want to wait 3 rounds for the villain to attack once per round because if Herc spends too much time with no labors, he has no resources to handle the actual scenario so we want to accelerate this labor by drawing attacks.\r\n\r\n# Rough Start\r\n\r\nWith no labors in play, Herc is up for a very rough start, very reminiscent of Tony Stark Iron Man from the core set. If we have Limitless Staminas and strong events, I would consider drawing a labor with our alter-ego ability on turn 1. If we only have allies/resource generators, I would most likely stay in alter-ego for the handsize and just build out. Hopefully the scenario we are facing has enough breathing room to allow us a turn in alter-ego, or we're playing multiplayer so the other players can cover for us.\r\n\r\n# Tryhard Ally Lineup\r\n\r\nHerc needs all the help we can get so it's a no brainer to call all the strongest allies for help. The deck is still predominantly filled with events since allies can't help Herc with any of his labors.\r\n\r\n - Gambit: A top tier ally who can manipulate the encounter deck for a round (in true solo) and allow us to flip down safely to grab a new labor.\r\n\r\n - Grant Ward: An amazing ally for 4 handsize 1 THW heroes because he's 0 cost and can thwart for 2!\r\n\r\n - Nick Fury: Best ally in the game, 2 THW for Herc, enough said.\r\n\r\n - Professor X: 3 THW?! Although this doesn't work on Embody Pathos because allies cannot remove threat from it, Professor X helps big time in managing main scheme threat and clearing side schemes. The confuse also helps us flip down to grab a new labor.\r\n\r\n - Psylocke: Another reason why Herc is going aggression - Psylocke in certain situations can even be better than Professor X, providing 2 confuses across 2 turns. Being able to flip down is very important for Herc because it's the only way to put a new labor into play.\r\n\r\n# 3 Gifts is not Invincible\r\n\r\nWhen Hercules is fully built out (with 3 gifts) he's very powerful. Unfortunately his strength is mostly from the power of his events that ramp up (Wisdom of Athena and The Gift of Battle become super efficient and Son of Zeus gives multiple effects) but his actual gift upgrades are lackluster (altogether they give him +4 HP, piercing, retaliate 1, and steady). Comparing this to Iron Man's suit (on-demand ready, on-demand 4 damage per turn, on-damage mass thwart removal, +8 HP, and a handsize of 7), Herc's built out board is much less reliable than Tony's because it's dependent on drawing into the correct events. With the Wisdom of Athenas at the bottom of the deck, I still found myself struggling with threat even with all 3 gifts. Hercules only has a handsize of 4, so if he draws into 2x Lion of Olympus and some double resources, he won't be able to unleash for full damage that turn. Because of this, it's important to not get into a big hole during the buildout phase because it can be too difficult to get out of if Herc does not draw the right events even with 3 gifts in play.",
	user_id: 34979,
	hero_code: "59001a",
	hero_name: "Hercules",
	slots: {
		"10015": 3,
		"25019": 2,
		"31023": 3,
		"32019": 1,
		"35013": 1,
		"48021": 1,
		"49022": 1,
		"50022": 1,
		"54016": 1,
		"56013": 1,
		"56017": 2,
		"59008": 1,
		"59009": 3,
		"59010": 2,
		"59011": 2,
		"59012": 1,
		"59013": 1,
		"59014": 1,
		"59015": 1,
		"59016": 2,
		"59017": 1,
		"01057": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"08023": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"aggression\"}",
	tags: "solo, multiplayer, beginner",
	like_count: 21,
	favorite_count: 16,
	comment_count: 2
};
var hulkling_leadership_default = {
	id: 55325,
	name: "Wiccan is the New Moon Girl (Expert Ronan)",
	date_creation: "2025-10-18T14:01:52+00:00",
	date_update: "2026-10-12T01:55:15+00:00",
	description_md: "# **Wiccan is the New Moon Girl**\r\n\r\n## **[Hulkling vs Expert Ronan Playthrough](https://youtu.be/3M2O59jrK0U)**\r\n\r\n## **Strength in Diversity**\r\n\r\nThis is your typical SiD build, but for Hulkling who is arguably one of the strongest candidates for it. Not only does he have 3 printed traits in hero form and can gain aerial through his Winged Shape, but he is extremely tanky and can easily heal up without ending turns in alter-ego thanks to Impersonation, Altman Residence, and Armored Shape so he can tank hits to the face allowing allies to stay in play. With Vivian, Hugin & Munin, and Gambit in play, SiD has 10 traits on the table to fuel threat removal/damage. The Triskelion can further that number and Suit Up makes grabbing the specific ally we want consistent.\r\n\r\n## **Suit Up: Wiccan is the New Moon Girl**\r\n\r\n![Suit Up](https://i.imgur.com/Wev7aqy.png)\r\n\r\nWe all know that Moon Girl Suit Up is one of the most efficient combos in Marvel Champions because Moon Girl refunds a lot of her own cost and the cost of Suit Up...but what if I told you Hulkling has his own version of that and it's just as powerful? Wiccan is Hulkling's 2 cost identity-specific ally and can tutor any identity-specific event when he's played from the hand. Shapeshifter is a 0 cost identity-specific event which can tutor any shapeshift upgrade a.k.a. a double resource. Suit Up -> Wiccan + Honorary Avenger -> Play Wiccan -> Shapeshifter -> shapeshift upgrade only requires 2 effective resources (ER). Wiccan himself is effectively 1 ER (2 cost + the 1 resource of the actual card Wiccan - 2 resources from the shapeshift upgrade) just like Moon Girl so Suit Up adding 1 ER is negligible when they're both already the most efficient allies in the game. What makes this work consistently is that Wiccan's ability and Shapeshifter's ability can tutor cards from both the deck and discard pile, just like Suit Up can. That means there's no worry if the cards you're looking for have already been discarded or if they're still in the deck, it will always work.\r\n\r\n## **Alter-Ego**\r\n\r\nHulkling's alter-ego is insane. He only has a 5 card handsize, which means we don't care about ending turns in AE, but the ability to essentially tutor a double resource is extremely powerful. We can maximize this advantage with a card like Impersonation, which allows Hulkling to flip down and trigger his AE actions then immediately flip back up to hero form with the extra economy. These are the 3 powerful alter-ego actions we want to trigger each time we're flipped down:\r\n\r\n• Shape-Changer\r\n\r\n• Altman Residence\r\n\r\n• Suit Up\r\n\r\n## **Face the Past**\r\n\r\nFace the Past is SO good for Hulkling. He's once again arguably the best candidate for this card. Aim to be in Hulk Shape before playing Face the Past because after you play Face the Past, Hulk Shape can exhaust to immediate deal 2 damage to Hulkling's nemesis and Face the Past readies up Hulkling to then swing for 3 and defeat the Super Skrull. So Hulkling can basically draw 3 cards for free. If you're not in Hulk Shape, 1 Shapeshifter Strike can easily knock out the Super Skrull.\r\n\r\n## **Shape-Shifting**\r\n\r\nForm changing has never been so easy. Accessing alter-ego allows us to change to any form we want, and tutoring Wiccan, a powerful ally that refunds his own cost gives us the economy to pay for our shapeshift upgrades while also managing the board state. Even against high pressure villains like Ronan the Accuser with 2 Fanaticisms on the table, Hulkling has the flexibility to easily change forms with this build. My preferred form is Hulk Shape because we have high thwart allies to manage threat and Strength in Diversity for additional threat removal. I found Hulkling's damage to be lacking in his other forms.",
	user_id: 34979,
	hero_code: "56029a",
	hero_name: "Hulkling",
	slots: {
		"29024": 1,
		"31029": 1,
		"32019": 1,
		"40018": 1,
		"40027": 1,
		"40059": 1,
		"45017": 3,
		"48021": 1,
		"49022": 1,
		"53017": 1,
		"53019": 3,
		"56030": 1,
		"56031": 1,
		"56032": 1,
		"56033": 1,
		"56034": 1,
		"56035": 1,
		"56036": 1,
		"56037": 3,
		"56038": 2,
		"56039": 2,
		"56040": 1,
		"01067": 1,
		"01073": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"03025": 1,
		"08023": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "solo, multiplayer, theme, beginner",
	like_count: 151,
	favorite_count: 117,
	comment_count: 22
};
var tigra_protection_default = {
	id: 55436,
	name: "Face It Tigra, You Just Hit The Jackpot!",
	date_creation: "2025-10-20T20:59:45+00:00",
	date_update: "2026-08-22T12:21:43+00:00",
	description_md: "# **Face It Tigra, You Just Hit The Jackpot!**\r\n\r\nWhen Tigra has 3 minions Pinned Down, she hit the jackpot! Her economy becomes insane being able to start each player phase with 8-9 cards in hand.\r\n\r\n### **[Tigra vs Expert Enchantress Weekly One-Shot Challenge](https://youtu.be/3cYnIsGXJjQ)**\r\n\r\n### **[Tigra vs Expert Captain America Playthrough](https://youtu.be/a1SYYTnCgD0)**\r\n\r\n### **Pinned Down**\r\n\r\nTigra's hero ability, On The Hunt, allows her to draw a card for each minion she's engaged with at the start of the player phase so Tigra really wants to just have minions in play, not necessarily defeat them. No other card in her kit gives Tigra a benefit to defeating minions, just having them in play engaged with Tigra. Pinned Down is the most permanent way for Tigra to have those minions in front of her and not take damage back if Pinned Down can drop their ATK to 0.\r\n\r\n### **Stun Those Minions!**\r\n\r\nHunted and Moon Knight from Tigra's kit helps her stun the minions in front of her so she can take her time to find Pinned Down and play it. Iceman, Professor X, and Stun Gun can help us further stuns if needed.\r\n\r\n### **Ready for a Fight**\r\n\r\nTigra usually doesn't want to start player phases in alter-ego because her hero abilitiy, On the Hunt won't trigger. But thanks to Ready for a Fight, Tigra is able to flip down and use her alter-ego actions, end the player phase in alter-ego and draw up to 6, then still start the next player phase in hero form, drawing more cards in addition to her alter-ego handsize.\r\n\r\n### **Minion Damage**\r\n\r\nSince Tigra is collecting so many minions, she may take a lot of small hits early game before we can  set up the Pinned Downs. Endurance and Defensive Conditioning are cheap ways for Tigra to get extra life if needed. We won't really be using her defense stat to defend in this deck, we just want those extra hit points!",
	user_id: 34979,
	hero_code: "56001a",
	hero_name: "Tigra",
	slots: {
		"27016": 2,
		"31014": 1,
		"32019": 1,
		"33034": 3,
		"38010": 1,
		"48021": 1,
		"50022": 1,
		"50058": 1,
		"52019": 2,
		"52020": 1,
		"56002": 1,
		"56003": 1,
		"56004": 1,
		"56005": 2,
		"56006": 2,
		"56007": 3,
		"56008": 3,
		"56009": 2,
		"56041": 1,
		"56046": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"05023": 1,
		"08023": 1,
		"09019": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: "solo, beginner",
	like_count: 26,
	favorite_count: 23,
	comment_count: 0
};
var wonder_man_leadership_default = {
	id: 60267,
	name: "Free Energy (15 zero cost events defeats Ronan)",
	date_creation: "2026-03-05T16:05:59+00:00",
	date_update: "2026-10-09T21:27:34+00:00",
	description_md: "# _**FREE ENERGY**_\r\n\r\n### **[Wonder Man vs Expert Ronan Playthrough](https://www.youtube.com/watch?v=ZplKUp0CUfE)**\r\n\r\n### **[Wonder Man vs The Hood with only THUNDERBOLTS modules](https://www.youtube.com/watch?v=vAWGcygwD5M)**\r\n\r\n<img src=\"https://comicbook.com/wp-content/uploads/sites/4/2025/12/wonder-man.jpg?w=1024\"style=\"width:50%;\">\r\n\r\nIf I was Wonder Man, I would never need to pay the electricity bill. That's why this deck is comprised of _15_ zero cost events!\r\n\r\n### **Recycling Energy Playstyle**\r\n\r\nThe playstyle here is leaning into _Ionic Physiology_ and _Power Recycling_. Try to take damage as soon as possible to leverage your health as a resource, play 0 cost energy events to heal and tuck under Ionic Physiology, then basic attack for 4 damage every time you're at the max of 3 tucked cards to push tempo and free up space. Wonder Man is one of the few heroes who's able to push the villain with this type of build because he's incredibly tanky being able to heal every turn.\r\n\r\n### **Low Cost Curve**\r\n\r\nI normally prefer slowly building out with a relatively high cost curve having double resources to pay for expensive cards but there are very cool decks that focus on having a much lower cost curve without the basic doubles because it clogs up the hand (the basic double resources can be a waste to draw if every card in your hand is 0 or 1 cost). Wonder Man's flexibility allows him to lean into a low cost curve deck while also reaping the benefits of being able to afford powerful, expensive cards like Quincarrier, Nick Fury, Yellow Jacket, etc. His resource card, _Energy Siphon_ can generate 1 to 4 resources depending on how much damage Wonder Man is willing is take. This lets us get away with excluding the basic doubles but still afford expensive cards, while also running 29 cards that cost 0 or 1 without ever having a clunky hand wasting resources. Overpaying is also a very flexible mechanic for Wonder Man because if he has the extra economy, he can overpay for his identity-specific events to more greatly impact the board. This is why we kept the _Energy_ double resource because it still has value for 0 cost and 1 cost events like Active Altruism, Ionic Blast, and Starstruck, while _Genius_ and _Strength_ are wasted on those cards.\r\n\r\n### **Specific Card Synergies**\r\n\r\n• _**Clarity of Purpose**_ is the perfect resource generator for Wonder Man, with arguably as good synergy here as with Captain Marvel and Spider-Ham. Wonder Man cannot tuck cards under Ionic Physiology if he's at full health because in that situation there isn't a valid target to trigger the ability. Clarity of Purpose deals 1 damage to Wonder Man to make him a valid target while also generating a wild resource that can be used as an energy for Wonder Man's kickers. _And_ Wonder Man can easily heal that 1 damage back up immediately by playing an energy resource event that Clarity of Purpose generated the resource for.\r\n\r\n• _**Endurance**_ gives us a larger hit point pool to play with, taking damage and healing back up. It's also a printed energy resource if we need to spend it.\r\n\r\n• _**Defiance**_ is one of my favorite defense events in the game because it allows the player to negate potential boost damage/boost effects without exhausting their identity. This allows us to guarantee how much damage the villain hits for eliminating the unknown variable of the boost card while also healing back 1 hit point for Wonder Man because Defiance can be tucked under Ionic Physiology. For example, if Ronan the Accuser attacks for 5 base damage plus an unknown boost, Defiance can effectively guarantee that Wonder Man takes 4 damage (5 minus the 1 healed from Ionic Physiology). This is a huge shift from always being cautious of Ronan hitting for 8-10 damage through triple boost icons and boost effects that give him more boost cards.\r\n\r\n• _**Turn the Tide**_ is a great way for Wonder Man to push the tempo dealing damage as he thwarts. He has insane thwarting with Active Altruism but can also clean up side schemes with his basic thwart activation to trigger the response window for this card.\r\n\r\n• _**Yellow Jacket**_ can search for key upgrades like Mr. Hollywood, Jet Belt, and Clarity of Purpose.\r\n\r\n• _**Kaluu**_ can search for one of the 20 events we have in the deck and grab the best one for any specific situation.\r\n\r\n• _**Professor X**_ is our only way to confuse the villain. This deck can easily stay in hero form the entire game with so much healing, but if we get Wonder Man's obligation or if we're facing a tough villain like Ronan, Professor X will help us get down to alter-ego safely.\r\n\r\n• _**Maria Hill, Nick Fury, and White Tiger**_ are all-purpose allies that help us draw cards and dig deeper into the deck to find the card that we want on a given turn. Since Maria and Nick can often end up in the discard pile with this deck's heavy milling, it gives us the option to _Make the Call_ for them when we need to.\r\n\r\n### **High Tempo Mill**\r\n\r\n_Call for Aid_ to trigger _Digging Deeps_ and _White Fox_ is one of the most fun combos in Marvel Champions. This archetype doesn't work for every hero, but when it does it's very impactful. Digging Deep is a single wild resource that can be declared an energy, which is arguably as valuable to Wonder Man as the Genius and Strength basic doubles. White Fox is a printed energy resource herself. Kaluu/Yellow Jacket/White Tiger are the only 3 Avenger allies in this deck, and all 3 can dig the deck for answers. Call for Aid will generally grab us an ally while also providing us with more resources on a given turn. Having a large hand with single resources is great to help pay for our 1 cost cards. I recommend to not play this deck conservatively and Call for Aid almost every time you see it. Wonder Man has many ways to get a card he needs even if you discard another one you wanted.\r\n\r\n### **Player Side Schemes**\r\n\r\nIn case we discarded our key cards, use player side schemes to put what we need into play!\r\n\r\n• Superpower Training -> Mr. Hollywood/Jet Belt\r\n\r\n• Build Support -> Quincarrier\r\n\r\n• Call for Backup -> Nick Fury/Yellow Jacket/Maria Hill/Kaluu\r\n\r\n• Evaluate Threat -> Quincarrier/Nick Fury/Yellow Jacket/Maria Hill/Kaluu/White Tiger\r\n\r\n### **Tons of Decisions**\r\n\r\nThis deck has tons of complex sequencing so it could take some getting used to but since there are so many options to chain into, this build isn't difficult to pilot. For example, if you need to confuse the villain, see Professor X in the discard pile and have an _Evaluate Threat_ in hand, you could clear it to tutor Kaluu, then play Kaluu to search for a Make the Call to then put Professor X into play. In my game against Ronan, there were many different routes Wonder man could have taken to solve any given problem and there was no single \"optimal\" path. All of these different options embody what Marvel Champions is all about - Hope you enjoy the decision-making in this deck!",
	user_id: 34979,
	hero_code: "58001a",
	hero_name: "Wonder Man",
	slots: {
		"12015": 3,
		"15015": 3,
		"21013": 1,
		"21014": 1,
		"26018": 3,
		"31029": 1,
		"32019": 1,
		"40018": 1,
		"40027": 1,
		"40057": 1,
		"40059": 1,
		"40060": 3,
		"56019": 1,
		"58002": 1,
		"58003": 3,
		"58004": 2,
		"58005": 3,
		"58006": 2,
		"58007": 1,
		"58008": 1,
		"58009": 1,
		"58010": 1,
		"58011": 1,
		"59028": 1,
		"01067": 1,
		"01071": 3,
		"01084": 1,
		"01088": 1,
		"05023": 1,
		"08023": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "solo, multiplayer, theme, beginner",
	like_count: 156,
	favorite_count: 130,
	comment_count: 20
};
var marvelcdb_decklist_38890_default = {
	id: 38890,
	name: "Ironheart",
	date_creation: "2024-05-27T02:15:37+00:00",
	date_update: "2025-07-15T02:45:05+00:00",
	description_md: "Ironheart Beginner Deck\r\nIronheart (Riri Williams) is one of the young promises of the Marvel universe, equipped with high-tech armor that improves as she progresses in her fight against crime. This deck is designed for beginners, offering a balanced combination of attack, defense and support, ideal for learning the mechanics of the game and enjoying the evolution of the character.\r\n\r\nMain Strategy:\r\nIronheart is a unique hero in Marvel Champions due to his ability to evolve throughout the game, going through three different versions (version I, version II and version III). The main goal of this deck is to make the most of this progression to increase Ironheart's power and dominate both minions and villains.\r\n\r\nGame strategy:\r\nEarly Stage:\r\n\r\nFocus on getting progress counters quickly using cards like Technological Progress and Fly Over.\r\nPrioritize protection and threat control to maintain stability as you develop.\r\nMiddle Stage:\r\n\r\nOnce you've advanced to version II, start balancing between attacking the minions and the villain.\r\nUse support cards and equipment to strengthen Ironheart and prepare for the final stage.\r\nFinal stage:\r\n\r\nWhen you reach version III, max out your attacks and use cards like Plasma Blasters and Photon Beam to deal massive damage.\r\nMake the most of your skills and events to ensure victory.\r\nRecommendations:\r\nResource Management: Make sure you use your cards efficiently, balancing between attacks, defense and progression.\r\nVillain Lore: Understand the mechanics of the villain you face to anticipate their moves and plan your actions accordingly.\r\nAdaptability: Don't hesitate to adjust your strategy according to the development of the game. Flexibility is key to handling different situations that may arise.\r\nWith this deck and strategy, you'll be well prepared to take full advantage of Ironheart's abilities and enjoy Marvel Champions as you become a powerful hero in the Marvel universe. Good luck and have fun playing!",
	user_id: 47191,
	hero_code: "29001a",
	hero_name: "Ironheart",
	slots: {
		"01066": 1,
		"01067": 1,
		"01071": 1,
		"01072": 2,
		"01073": 1,
		"01083": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"28018": 1,
		"28020": 1,
		"29004": 1,
		"29005": 2,
		"29006": 3,
		"29007": 2,
		"29008": 1,
		"29009": 2,
		"29010": 1,
		"29011": 1,
		"29012": 1,
		"29013": 1,
		"29014": 1,
		"29016": 1,
		"29017": 2,
		"29018": 2,
		"29019": 3,
		"29024": 1,
		"29027": 2
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "multiplayer, beginner"
};
var marvelcdb_decklist_19596_default = {
	id: 19596,
	name: "Nova champion aerial supremacy",
	date_creation: "2022-05-26T17:37:11+00:00",
	date_update: "2022-05-26T17:37:11+00:00",
	description_md: "Nova, with his aerial trait, its the only who can deal with the card [Supremacía aérea](/card/17014).\r\n\r\nAlso, their allies are aerial trait (except [Patriot](/card/29016)). Keep on the board with [Hacer la llamada](/card/01071), [Respuesta rápida](/card/08031) and [Ataque furtivo](/card/23017) before play this event is the main aim of this deck.\r\n\r\nFinally, <span class=\"icon-wild\"></span> resources trigger and boost their main cards of this hero",
	user_id: 10006,
	hero_code: "28001a",
	hero_name: "Nova",
	slots: {
		"01071": 3,
		"01072": 2,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"08031": 1,
		"17011": 1,
		"17014": 3,
		"21058": 1,
		"23017": 3,
		"28002": 1,
		"28003": 2,
		"28004": 3,
		"28005": 3,
		"28006": 2,
		"28007": 2,
		"28008": 1,
		"28009": 1,
		"28019": 3,
		"28020": 1,
		"29014": 1,
		"29015": 1,
		"29016": 1,
		"29025": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "solo"
};
var marvelcdb_decklist_34283_default = {
	id: 34283,
	name: "Ghost-Spider",
	date_creation: "2023-12-11T22:12:12+00:00",
	date_update: "2023-12-11T22:12:12+00:00",
	description_md: "Published to try on simulator",
	user_id: 37731,
	hero_code: "27001a",
	hero_name: "Ghost-Spider",
	slots: {
		"01080": 1,
		"01081": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"03033": 3,
		"05017": 1,
		"10031": 1,
		"14014": 3,
		"14017": 1,
		"27002": 3,
		"27003": 1,
		"27004": 3,
		"27005": 2,
		"27006": 2,
		"27007": 1,
		"27008": 1,
		"27009": 2,
		"27010": 1,
		"27011": 1,
		"27012": 1,
		"27014": 3,
		"27017": 1,
		"27018": 1,
		"27023": 1,
		"27049": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: ""
};
var marvelcdb_decklist_18164_default = {
	id: 18164,
	name: "Spider-Man - Miles Morales - Justice",
	date_creation: "2022-04-10T07:45:29+00:00",
	date_update: "2022-04-10T07:45:29+00:00",
	description_md: "A solo Justice deck using the new Miles Morales Spider-Man. Suggestions are welcome.",
	user_id: 18564,
	hero_code: "27030a",
	hero_name: "Spider-Man",
	slots: {
		"01060": 3,
		"01062": 2,
		"01064": 1,
		"01083": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01092": 1,
		"05023": 1,
		"05031": 3,
		"06031": 1,
		"13018": 1,
		"14030": 1,
		"18016": 3,
		"20029": 1,
		"27031": 2,
		"27032": 2,
		"27033": 2,
		"27034": 3,
		"27035": 1,
		"27036": 1,
		"27037": 1,
		"27038": 1,
		"27039": 2,
		"27040": 1,
		"27041": 1,
		"27048": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: ""
};
var marvelcdb_decklist_22071_default = {
	id: 22071,
	name: "SP//dr Suit Aggression",
	date_creation: "2022-08-22T17:21:47+00:00",
	date_update: "2026-02-14T13:45:18+00:00",
	description_md: "Hello!\r\n\r\n_<b>About me:</b>_\r\n\r\nI started playing almost a year ago and this is my first deck that I published. I don't play a lot of solo games as I mainly play duos when I play by myself. But usually I play with full party of 4 players :) I still try to build my decks so they can stand on their own without having to rely on other players, but that might mean that they are not 100% optimised for solo play :( which the community seems to focus on. But I still thought I would start and sharing this deck and see how it goes!\r\n\r\nI really enjoy playing [SP//dr](/card/31001a). She quickly became one of my favorite heroes! While I do play a lot of different heroes, I'd still like to say that Iron-Man is my favorite! Thats probably the main reason why I dont enjoy solo play as much ~.~ Hehe.\r\n\r\n_<b>About the deck:</b>_\r\n\r\nWhile I prefer playing [Peni](/card/31002a) with the Leadership Aspect, I think she works really good with Aggression as well! Since she is a web warrior, she obviously has great synergy with the other web warrior cards from the Sinister Motives expansion. And the good thing: the best ones are all basic cards! That means we can use them with every aspect, Poggies!\r\n\r\n_<b>Basic Cards:</b>_\r\n\r\n- The <a href=\"https://marvelcdb.com/card/27191\">Symbiote Suit</a> was my first choice after I saw her low handlimit. She doesnt really need it, but it helps SO much (which is why I also added 3 copies of <a href=\"https://marvelcdb.com/card/12033\">Assess the Situation</a>). And it also give +1 to all our basic powers and +10 HP whoohoo. But it does come at a cost of +1 extra encounter card. Be mindful though if this card is on your starting hand. It can turn on you very quickly in the beginning where you still have to build your suit.\r\n\r\n- <a href=\"https://marvelcdb.com/card/27018\">Across the Spider-Verse</a> is another amazing card that lets you ignore the requirements for <a href=\"https://marvelcdb.com/card/27049\">Peter</a> (not that we would have a lot of problem paying these though with all our interfaces!) and also - here comes the best part - lets you put allies (only web warriors though) into play from your discard pile! So if you're lucky you can play Peter twice (or more if you get through your deck quickly enough :) )\r\n\r\n- <a href=\"https://marvelcdb.com/card/31023\">Limitless Stamina</a> was also an easy choice here, since we like to get ready as often as possible. With our +1 from the suit and +1 additional ATK from <a href=\"https://marvelcdb.com/card/01057\">Combat Training</a> we are gonna hit hard even without our interfaces.\r\n\r\n_<b>Allies:</b>_\r\n\r\n- I think everyone agrees with me saying that <a href=\"https://marvelcdb.com/card/27049\">Peter Parker</a> is probably the best ally to have with Peni. He is so strong with 2 / 2 Basics and can ready your hero and that for a cost of 3! I mean c'mon.\r\n\r\n- <a href=\"https://marvelcdb.com/card/31022\">Otto</a> can also ready one of our interfaces after he enters the play. So if you have <a href=\"https://marvelcdb.com/card/31010\">Host Spider</a> in play already, he can practically ready our hero as well! Or you can choose a different interface with the Tech keyword and draw a card! Which is also amazing. But I usually go for the [Host Spider](/card/31010) if I can :)\r\n\r\n- <a href=\"https://marvelcdb.com/card/27048\">Gwen</a> lets us search our deck for a hero specific event after she leaves the play. That means we can get <a href=\"https://marvelcdb.com/card/31004\">All System Go!</a> for example to either use it to get a missing interface on our hand or ready every interface to get more recources or do some serious damage :) Or thwart if needed! Or you can get one of the other two hero specific events that lets us deal 5 damage and stun an enemy or thwart for 2x3! <a href=\"https://marvelcdb.com/card/31006\">Web-Trap</a> and <a href=\"https://marvelcdb.com/card/31005\">Rapid Deployment</a> respectively. The only \"sad\" thing is, that we can only search our deck and not our discard pile as well! But thats a bit too much to ask ^^\r\n\r\n- I also added <a href=\"https://marvelcdb.com/card/01084\">Nick Fury</a> to get additonal card draw if needed and also because I really like him especially if you can afford it to play him.\r\n\r\nI think the basic cards that I added are pretty common from what I saw in other decks. Obviously with so many Basic Cards we are going for <a href=\"https://marvelcdb.com/card/13024\">The Power in All of Us</a>!\r\n\r\n_<b>Aggression Cards:</b>_\r\n\r\n- For the aspect cards I also went immediately for <a href=\"https://marvelcdb.com/card/06019\">Jarnbjorn</a>. With her interfaces (Pilot and <a href=\"https://marvelcdb.com/card/31012\">Speed-Metal Alloy</a>) she can make sure to trigger it at least twice per round. If you have other means to ready your hero again you also can go for 3 times if you wanna use Host Spider instead. And obviously with All Systems Go on your hand you can go for even more! So I think you can get a lot of value out here. Might be a bit of on over kill though for solo play!\r\n\r\n- As mentioned before I also went with <a href=\"https://marvelcdb.com/card/01057\">Combat Training</a> to even further enhance our basic attack.\r\n\r\n- Then I added 3 copies of <a href=\"https://marvelcdb.com/card/09037\">Skilled Strike</a> because its super cheap and for 0 costs it doesnt require an interface to play and still gives us + 2 ATK.\r\n\r\n- Which leads to my last card <a href=\"https://marvelcdb.com/card/12030\">Moment of Triumph</a>. With all the + ATK bonuses available  we can heal a lot of damage here. Since we already have a high HP pool and with the 10 added HP from the suit we can make a lot of use out of this card without having to worry about overhealing in most cases.\r\n\r\n_<b>Adjustments & final thoughts:</b>_\r\n\r\nThings that I feel are debateable and can be switched out according to your own preferences are:\r\n\r\n1. <a href=\"https://marvelcdb.com/card/01084\">Nick Fury</a>\r\n1. <a href=\"https://marvelcdb.com/card/27023\">Web of Life and Destiny</a>\r\n1. <a href=\"https://marvelcdb.com/card/12033\">Assess the Situation</a>\r\n1. <a href=\"https://marvelcdb.com/card/09037\">Skilled Strike</a>\r\n\r\nWhat you could choose is <a href=\"https://marvelcdb.com/card/01091\">Avengers Mansion</a> or <a href=\"https://marvelcdb.com/card/30020\">Scarlet Spider</a> as card draw options. I found that Helicarrier isnt really worth as much. <a href=\"https://marvelcdb.com/card/27023\">Web of Life and Destiny</a> can be amazing, but to be honest more often than not the card seems to be always at the lower end of my deck! So it can be a bit annoying. But since you can play it for free it usually ends up as another Assess the Situation. Since mostly I only get to draw 1-2 cards. Which is still good! Because getting through her deck quickly is what we want. <a href=\"https://marvelcdb.com/card/31007\">May and Ben</a> also can help you out with that! I am a bit shy using them too early, though. As I am afraid I might discard one of my other non hero-specific cards that I wanna play. Like <a href=\"https://marvelcdb.com/card/27018\">Across the Spider-Verse</a>, <a href=\"https://marvelcdb.com/card/27191\">Symbiote Suit</a>, or one of my Allies.\r\n\r\nYou can also add addional Aspect Cards like maybe <a href=\"https://marvelcdb.com/card/06015\">Mean Swing</a> to exhause Jarnbjorn and get +3 ATK. If you want to you could also replace Skilled Strike with Mean Swing (which I personally would not prefer). <a href=\"https://marvelcdb.com/card/01053\">Relentless Assault</a> might also be apealing to you in combination with all the other + ATK bonuses. So you can kill that guard and still be hitting the villian with the overkill. I don't think I would recommend going for <a href=\"https://marvelcdb.com/card/13013\">Into the Fray</a> though, since her allies usually thwart enough. I rarely have to use <a href=\"https://marvelcdb.com/card/31011\">Psychic Link</a> as it is even in multiplayer.\r\n\r\nSo thats it! I hope that at least someone will see this deck and enjoys playing it ^-^\r\n\r\n<b>~L~</b>\r\n\r\nEdit: OMG... i did all the hyperlinks in HTML code and published afterwards just to see that there is a simple solution to link cards.... so much efford wasted ~.~",
	user_id: 19903,
	hero_code: "31001a",
	hero_name: "SP//dr Suit",
	slots: {
		"01057": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"06019": 1,
		"09037": 3,
		"12030": 1,
		"12033": 3,
		"13024": 2,
		"27017": 1,
		"27018": 1,
		"27023": 1,
		"27048": 1,
		"27049": 1,
		"27191": 1,
		"31003": 1,
		"31004": 3,
		"31005": 2,
		"31006": 2,
		"31007": 1,
		"31008": 1,
		"31009": 1,
		"31010": 1,
		"31011": 1,
		"31012": 1,
		"31013": 1,
		"31022": 1,
		"31023": 3
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"aggression\"}",
	tags: "solo, multiplayer"
};
var marvelcdb_decklist_20861_default = {
	id: 20861,
	name: "Spider-Ham - Newest S Tier Hero",
	date_creation: "2022-07-15T00:17:05+00:00",
	date_update: "2026-09-26T19:21:34+00:00",
	description_md: "Here’s my current favorite and what I feel to be the strongest build for Spider-Ham. Protection offers some insane cards and syngeries for Spider Ham including [Thwip! Thwip!](/card/31017), [Spider-Tingle](/card/31020), and [What Doesn't Kill Me](/card/27016). This also includes the now fleshed out neutral Web Warrior package with some incredible Allie’s and supports that all boost Spider-Ham and his game plan. \r\n\r\n[Team-Building Exercise](/card/12024) is an excellent resource card in this deck with many web warrior and cartoon cards. [Energy Barrier](/card/05017) is an excellent card to help control the damage Spider Ham takes while dealing good damage back to the villain or minions.\r\n\r\nSpider-Ham despite the silly look and theme has proved to be an absolute powerhouse in this game. His thwarting potential and incredible resource generation make him a sure fire A tier hero if not S Tier. I do feel Spider-Ham can be played successfully in all four aspects but in Protection is where he shines the most IMO. \r\n\r\nBeyond just the sheer power level, I do feel Spider-Ham has a fun playstyle with consistently challenging and meaningful choices to be made. All of a sudden keeping a small minion around becomes an incredible boon and a consistent resource generation for Spider-Ham. Enemies with retaliate all of a sudden don’t feel so bad. He allows for some very clever gameplay decisions and sequencing puzzles. A very fun hero to play indeed.\r\n\r\nLet me know your thoughts on the deck and potential additions or subtractions. Game on!",
	user_id: 720,
	hero_code: "30001a",
	hero_name: "Spider-Ham",
	slots: {
		"01079": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"05017": 2,
		"12024": 1,
		"13024": 2,
		"27011": 1,
		"27012": 1,
		"27016": 3,
		"27017": 1,
		"27018": 1,
		"27023": 1,
		"27048": 1,
		"27049": 1,
		"30002": 1,
		"30003": 2,
		"30004": 1,
		"30005": 1,
		"30006": 2,
		"30007": 3,
		"30008": 1,
		"30009": 2,
		"30010": 1,
		"30011": 1,
		"30021": 1,
		"31017": 3,
		"31020": 3
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: "solo, multiplayer"
};
var marvelcdb_decklist_59368_default = {
	id: 59368,
	name: "Giant Size X-Men #1",
	date_creation: "2026-02-15T05:40:36+00:00",
	date_update: "2026-02-20T00:37:58+00:00",
	description_md: "This deck is themed after the 1975 comic book in the title. It centers around X-Men allies, obviously, using the characters featured in the comic. A lot of first appearances here, as Cyclops assembles a new team to rescue the original X-Men. Beast is not included as he is mentioned to have \"graduated\" and is no longer a member of the team. There's also no Thunderbird, as he hasn't been printed. Jean Grey is Marvel Girl in the comic, Phoenix in this deck. \r\n\r\nGiven the number of allies, the deck works fairly well for the theme.",
	user_id: 3043,
	hero_code: "33001a",
	hero_name: "Cyclops",
	slots: {
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"04016": 1,
		"32011": 1,
		"32012": 1,
		"32019": 1,
		"32020": 1,
		"32041": 1,
		"32048": 1,
		"32049": 1,
		"33002": 1,
		"33003": 1,
		"33004": 1,
		"33005": 2,
		"33006": 2,
		"33007": 2,
		"33008": 1,
		"33009": 2,
		"33010": 3,
		"33015": 3,
		"33019": 1,
		"33021": 1,
		"33035": 1,
		"34014": 1,
		"34021": 1,
		"34022": 1,
		"35014": 1,
		"36014": 1,
		"36018": 1,
		"36020": 3,
		"38010": 1,
		"38019": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "solo, multiplayer, theme"
};
var marvelcdb_decklist_67364_default = {
	id: 67364,
	name: "Gambit | MAZO DEFINITIVO",
	date_creation: "2026-09-27T20:05:52+00:00",
	date_update: "2026-09-27T20:05:52+00:00",
	description_md: "gambito power",
	user_id: 75879,
	hero_code: "37001a",
	hero_name: "Gambit",
	slots: {
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01092": 1,
		"06031": 1,
		"08017": 1,
		"20029": 1,
		"32019": 1,
		"32020": 1,
		"32049": 1,
		"33019": 1,
		"33020": 1,
		"33035": 1,
		"35033": 1,
		"36022": 1,
		"36026": 1,
		"37002": 1,
		"37003": 1,
		"37004": 1,
		"37005": 1,
		"37006": 3,
		"37007": 2,
		"37008": 2,
		"37009": 2,
		"37010": 2,
		"37012": 1,
		"37013": 1,
		"37015": 3,
		"37019": 1,
		"37021": 3
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: ""
};
var marvelcdb_decklist_23121_default = {
	id: 23121,
	name: "Colossus - What Doesn't Kill Me Makes Me Angry",
	date_creation: "2022-10-02T19:48:22+00:00",
	date_update: "2022-10-02T21:54:07+00:00",
	description_md: "Slight Tune up on a punchy Colossus with a few ways to ready himself.",
	user_id: 12314,
	hero_code: "32001a",
	hero_name: "Colossus",
	slots: {
		"01079": 2,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"05015": 3,
		"06034": 1,
		"16024": 1,
		"19016": 3,
		"27016": 3,
		"31023": 3,
		"32002": 1,
		"32003": 1,
		"32004": 1,
		"32005": 1,
		"32006": 2,
		"32007": 2,
		"32008": 3,
		"32009": 2,
		"32010": 2,
		"32011": 1,
		"32012": 1,
		"32016": 3,
		"32021": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: ""
};
var marvelcdb_decklist_23153_default = {
	id: 23153,
	name: "Shadowcat",
	date_creation: "2022-10-03T12:02:59+00:00",
	date_update: "2022-10-03T12:02:59+00:00",
	description_md: "pas touche à ma veste",
	user_id: 18463,
	hero_code: "32030a",
	hero_name: "Shadowcat",
	slots: {
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"09015": 3,
		"09020": 1,
		"15030": 3,
		"16017": 2,
		"16024": 1,
		"32011": 1,
		"32014": 3,
		"32016": 3,
		"32019": 1,
		"32020": 1,
		"32031a": 1,
		"32032": 1,
		"32033": 1,
		"32034": 1,
		"32035": 1,
		"32036": 2,
		"32037": 3,
		"32038": 2,
		"32039": 2,
		"32040": 2,
		"32051": 3
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: ""
};
var marvelcdb_decklist_23099_default = {
	id: 23099,
	name: "Phoenix - From the Ashes",
	date_creation: "2022-10-02T04:38:11+00:00",
	date_update: "2026-07-02T21:01:12+00:00",
	description_md: "Cleared (Solo)\r\n\r\n-Expert Magneto with Acolytes (right after Dark Phoenix showed up)\r\n\r\n-Expert Ronan with Kree Militants\r\n\r\n-Expert Klaw with Doomsday Chair\r\n\r\nThere is a force somewhere out there in the cosmos that rivals the Power of Cartoon, the Phoenix Force!\r\n\r\nThis deck is a satisfying and thematic complement to Phoenix’s strong hero deck. It also makes for two interesting phases of play:\r\n\r\n1) Building a board of really strong allies as you prepare to\r\n2) Unleash!\r\n\r\n[Clarity of Purpose](/card/31029) coupled with [Phoenix](/card/34001a) resource generator gives you a Spider-Ham esque opening of 2 free resources while supplies last. [Cerebro](/card/34022) can help you tutor one of your very strong X-Men allies, but more often than not I want Scott to give more Power Counters unless a nasty side scheme needs [Professor X](/card/32019) to help knock it out.\r\n\r\nWith Cyke out, you get to do a satisfying combo where you sac him, lose two counters, Unleash your potential, and [Rapid Response](/card/08031) him back in to keep the counters…counting. It gives a very satisfying and thematic feel of Jean calling out to the Phoenix Force to save Cyclops, saving him and unleashing the true potential. Of course Make the Call is as always, amazing.\r\n\r\n[Team-Building Exercise](/card/12024) might as well be an extra hero card for Jean. Why? Psionic.\r\n\r\n\r\nHonorable mention goes to [Psychic Kicker](/card/34034), as it turns amazing cards like Professor X and Nick Fury into a potential 8 thwart (x) and 6 attack or thwart (fury) respectively, on top of their amazing effects! If you’re a big [Colossus](/card/32048) fan like me, your ally is hitting as hard as a Hammer Throw and then blocking for you right after. With Rapid Response, you could turn Maria Hill into a 2 card draw 6 thwart or 3 attack (initial atk/ thwart + psychic kicker + Rapid Response) and then chump block or add another thwart/attack.\r\n\r\n\r\nAnd that isn’t even the best wombo combo I’ve found. May I present to you…the Wakanda Loop. The Wakombo if you will. What you need is easy. A Psychic Kicker in your discard, [Black Panther](/card/23012) and rapid response in play. Have you wanted to OTK a villain in solo, with an ally? Play T’challa, give him the Kicker, he swings for 6, goes down, and you discard rapid response to do it all again. Is your Justice player having an issue finding Spidey? Well T’Challa could also thwart for 12 with this combo…with a maximum of 4 different targets. If you can ping the tough he can solo The Dark Phoenix…\r\n\r\nAnd last and certainly not least, good old Bill Foster. Even without RR Bill swings for 12 with Kicker, but with? At least 17. \r\n\r\nMy main issue when playing? There’s no Iceman ally yet…come on! Just one more for the original 5! Oh…and what is almost assuredly the most painful nemesis that has 2 ways to come out. Other than that? This deck makes you feel like you are an Omega Level Mutant",
	user_id: 27264,
	hero_code: "34001a",
	hero_name: "Phoenix",
	slots: {
		"01067": 1,
		"01071": 2,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"04013": 1,
		"08031": 3,
		"12024": 1,
		"13024": 2,
		"23012": 1,
		"31029": 3,
		"32019": 1,
		"32048": 1,
		"33011": 1,
		"33019": 1,
		"34002a": 1,
		"34003": 1,
		"34004": 1,
		"34005": 1,
		"34006": 1,
		"34007": 1,
		"34008": 1,
		"34009": 1,
		"34010": 2,
		"34011": 2,
		"34012": 2,
		"34013": 2,
		"34022": 1,
		"34034": 3
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "solo, multiplayer, theme"
};
var marvelcdb_decklist_30358_default = {
	id: 30358,
	name: "Rogue Protection - Mystic Avenger",
	date_creation: "2023-07-14T20:36:49+00:00",
	date_update: "2023-07-21T22:55:08+00:00",
	description_md: "Rogue Protection - Mystic Avenger",
	user_id: 7708,
	hero_code: "38001a",
	hero_name: "Rogue",
	slots: {
		"01075": 1,
		"01079": 1,
		"01080": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"05012": 1,
		"05023": 1,
		"08023": 1,
		"08024": 1,
		"09012": 1,
		"09013": 1,
		"09014": 1,
		"13018": 1,
		"13019": 1,
		"16024": 1,
		"26015": 1,
		"28018": 1,
		"29024": 1,
		"29027": 1,
		"29035": 1,
		"37019": 1,
		"38002": 1,
		"38003": 1,
		"38004": 1,
		"38005": 3,
		"38006": 3,
		"38007": 2,
		"38008": 2,
		"38009": 3,
		"38019": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: ""
};
var marvelcdb_decklist_67363_default = {
	id: 67363,
	name: "Stolen Thunder!",
	date_creation: "2026-09-27T20:03:19+00:00",
	date_update: "2026-09-27T20:03:19+00:00",
	description_md: "Trying something out.",
	user_id: 34614,
	hero_code: "36001a",
	hero_name: "Storm",
	slots: {
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01092": 1,
		"10011": 1,
		"12024": 1,
		"13016": 1,
		"25013": 1,
		"25014": 1,
		"32019": 1,
		"32020": 1,
		"32041": 1,
		"32043": 3,
		"32048": 1,
		"33019": 1,
		"33020": 1,
		"33021": 1,
		"33022": 3,
		"35013": 1,
		"35014": 1,
		"36006": 1,
		"36007": 1,
		"36008": 1,
		"36009": 3,
		"36010": 3,
		"36011": 2,
		"36012": 2,
		"36013": 2,
		"36022": 1,
		"36026": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"aggression\"}",
	tags: ""
};
var marvelcdb_decklist_60381_default = {
	id: 60381,
	name: "Tiny Canadian with an Axe to grind",
	date_creation: "2026-03-08T21:35:28+00:00",
	date_update: "2026-03-29T17:22:54+00:00",
	description_md: "Wolverine loves [Clobber](/card/18012). It's hyper efficient with his claws since it's 3 damage at no cost to his resources. With the addition of [Jarnbjorn](/card/06019), you can add an additional 2 damage onto that by spending the [Clobber](/card/18012) you just got back to your hand (yes, you can do that since you're in the same response window). Spending a single <span class=\"icon-physical\"></span> for 2 damage is well above the rate of most attack events. For example, if you were to play a [Lunging Strike](/card/35010) from hand with only <span class=\"icon-physical\"></span> resources, you would be getting 2 damage per <span class=\"icon-physical\"></span> resource spent which is the same rate as [Jarnbjorn](/card/06019). Now, obviously there's additional synergy with [Wolverine's Claws](/card/35002) and you're only able to trigger [Jarnbjorn](/card/06019) once per attack, but just keep that in mind since in general, it's a better rate to pay for more [Jarnbjorn](/card/06019) activations than to save those resources to play another attack event. There's even additional synergy since [Slice and Dice](/card/35009) will allow for a [Jarnbjorn](/card/06019) activation after each of its attacks and [Berserker Barrage](/card/35008) can activate [Jarnbjorn](/card/06019) after each attack, allowing you to set up higher health minions by throwing an [axe](/card/06019) at them between [barrages](/card/35008).\r\n\r\nThere's a minion collection side theme in the deck supported by [Looking for Trouble](/card/16043) and [Angela](/card/18011). Minions, especially 1 and 2 attack minions, are great for getting triggers off of [Berserker Frenzy](/card/35005). You might even want to keep them around for a few turns getting extra draws from their attacks on top of [\"Bring It!\"](/card/19030). If you end up with a problematic minion, you can use one of Wolverine's many many minion murdering tools to deal with them. [Toe to Toe](/card/10015) works with [Berserker Frenzy](/card/35005) to rise above its usual subpar status to be an incredible tool against unwanted minions. You get to draw a card with [Berserker Frenzy](/card/35005) on top dealing 5 damage to that minion all for a 1 cost event. That's incredible value!\r\n\r\nGoing berserk and tanking all those minions will eventually tire you out and force you to take a break in alter-ego. This is okay because [Logan's Cabin](/card/35007) will let you shuffle [Berserker Frenzy](/card/35005) back into the deck and get ready to go berserk again. The recovery turn will even let you get a [Regenerative Healing](/card/35012) into your deck for longer hero forms once you flip back over. To that end, since this deck doesn't really care about basic attacks, you'll actually be defending villain attacks quite a bit since between your defense and your healing, you're mitigating 4 damage every turn, allowing you to spend more health on [Wolverine's Claws](/card/35002) activations and card draws from [Berserker Frenzy](/card/35005).",
	user_id: 13437,
	hero_code: "35001a",
	hero_name: "Wolverine",
	slots: {
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"05023": 1,
		"06019": 1,
		"10015": 3,
		"10018": 1,
		"13018": 1,
		"16043": 3,
		"18011": 1,
		"18012": 3,
		"19030": 3,
		"32020": 1,
		"35002": 1,
		"35003": 1,
		"35004": 1,
		"35005": 1,
		"35006": 1,
		"35007": 1,
		"35008": 2,
		"35009": 2,
		"35010": 2,
		"35011": 2,
		"35012": 2,
		"35018": 3
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"aggression\"}",
	tags: "multiplayer"
};
var angel_default = {
	id: 32096,
	name: "On a Wing and a Prayer",
	date_creation: "2023-09-22T18:38:17+00:00",
	date_update: "2026-10-03T05:35:36+00:00",
	description_md: "Having not been that fussed about Cable or Donino, I’ve been proper excited to get my hands on Angel. I play a lot of [Spectrum](/card/21001a) and I’m a big fan of Aerial so it’s nice to see this trait get more love.\r\n\r\nI’m think he’s pretty strong in every aspect, and I can imagine he’ll see a lot of the old tried and tested [Dive Bomb](/card/17028) and [Honed Technique](/card/28017) combo. That said, I’ve been playing a lot of Protection lately, and it’s pretty much my favourite aspect now so it made sense to me to stick to the aspect from his pre-con. It’s a pretty good deck but definitely needed a few tweaks.\r\n\r\nAngel’s hero suite of cards are really strong and versatile, and most of the time he’ll lend himself to an Aerial focused deck. [Avian Anatomy](/card/42008) is possibly my favourite card of the 15 as you can use any of his own Aerial attack or thwart cards depending on what the table needs and return the card to hand to do the same ability. [Natural Flight](/card/42006) is great with this as you can ignore some pretty tiresome side scheme with the crisis icon, thwart the main scheme and return it back to your hand.\r\n\r\n[Adaptive Plummage](/card/42003) is a great card, especially in concert with [Avian Anatomy](/card/42008); you can use as [Angel](/card/42001a) to thwart and confuse an enemy, then flip to [Archangel](/card/42001c) and attack and stun the same enemy (including the bonus from Archangel’s once per phase damage ability), or thwart twice or attack twice. [Techno-Organic Wings](/card/42010) can make this event even cheaper for Archangel (or ready Angel to let him Thwart again).\r\n\r\nTo compliment these cards, we’ll be adding in a few more Aerial cards. As ever, the first cards I’ll pick are allies and it made sense to pick mostly Aerial ones. [Starhawk](/card/16012), [Vivian](/card/29024) and [Cannonball](/card/42020) are fairly costed allies that will mostly be used to either chump for my fellow players or exhaust to prevent damage using [Aerial Intervention](/card/42014). Much like the versatility of Angel’s hero cards, [Snowguard](/card/29023) can be whatever is needed on the table, be it more attacking or thwarting power. [Warpath](/card/42013) is a great ally who can allow Angel/Archangel to play an event in the Villain phase and make use of their respective once per phase abilities.\r\n\r\n[Ever Vigilant](/card/42015) is a great card that can allow Angel to basic thwart, then remove threat from a scheme and ready up to thwart again (especially if the other players on the board are dropping player side schemes).\r\n\r\nAngel, much like Ant-man and Wasp, has two her forms and will be spending a lot of time flipping between all three forms, depending on what he needs. [Perseverance](/card/32016) will give us a tough status card. Between this and [Aerial Agility](/card/42004) in Archangel form, you can defend more than once per villain phase without much harm. \r\n\r\nAs we’ll be flipping to [Warren Worthington III](/card/42001b) form, some Supports are very much needed. [Moira MacTaggert](/card/38018) will give us some extra card draw (and can also be used by other Mutants on the table) and [Weapon X](/card/35022) can discard cards to get us some of Angel’s excellent cards. [X-Gene](/card/38019) can sometimes be a difficult card to play, but with how often we’ll likely flip, it shouldn’t be a problem to play. At this point, we can also trigger [Worthington Industries](/card/42009) to get back a needed Hero-specific card back into our deck (more often this will be Metamorphosis; this can be done in any form, but as we’ll be flipping form often enough, we can save this to use in AE form to trigger the card draw).\r\n\r\nThe final cards include: [Soaring Acrobatics](/card/42023), which can boost Angel’s basic powers once per turn. [The Night Nurse](/card/09019) as a I play a lot of multiplayer and she’s always handy to assist the board (though this is definitely a flex a lot). Lastly, [Team-Building Exercise](/card/12024) and [The Power of Flight](/card/42022). These round out the deck with some much needed resources which benefit the sheer number of Aerial cards in the deck.\r\n\r\nI guess my one criticism of Angel is that he pretty much leans to only playing as an Aerial focused deck most of the time (much like Black Widow and her Preperation theme). That said, I can see a lot more cards around it coming out in future so I’m sure there’ll be plenty of options. As said above, Angel works well in all aspects. This particular deck is great in 2-3 players, as well as solo (I havnt tried him in 4 player yet, but I imagine only minor tweaks may be needed).\r\n\r\nFeel free to let me know any changes you would make etc! Cheers :)",
	user_id: 3779,
	hero_code: "42001a",
	hero_name: "Angel",
	slots: {
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"09019": 1,
		"12024": 1,
		"13033": 2,
		"16012": 1,
		"29023": 1,
		"29024": 1,
		"35022": 1,
		"38018": 1,
		"38019": 1,
		"42002": 1,
		"42003": 2,
		"42004": 2,
		"42005": 2,
		"42006": 2,
		"42007": 2,
		"42008": 2,
		"42009": 1,
		"42010": 1,
		"42013": 1,
		"42014": 3,
		"42015": 3,
		"42020": 1,
		"42022": 3,
		"42023": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: "solo, multiplayer, theme"
};
var cable_default = {
	id: 36270,
	name: "I Love Spider-Man",
	date_creation: "2024-02-23T16:18:25+00:00",
	date_update: "2026-10-02T19:27:26+00:00",
	description_md: "### This deck is all about [Peter Parker Spider-Man](https://marvelcdb.com/card/04045)!\r\n\r\n## **[GAMEPLAY VERSUS RONAN THE ACCUSER STANDARD 2/EXPERT 2 & INFINITY GAUNTLET](https://www.youtube.com/watch?v=3V5VyXpa69w)**\r\n\r\n## **[GAMEPLAY VERSUS VENOM GOBLIN 2/EXPERT 2 & INFINITY GAUNTLET](https://youtu.be/ypCDn-TjKss)**\r\n\r\n## **[Gameplay versus Hela standard 2/expert 2](https://youtu.be/erZ8sOQCVZE?si=Da3EuwNvDG-HmXHp)**\r\n\r\n**For the cheat code and easy guide to defeating expert 1 Ronan without taking damage, check out the short 30 minute gameplay [here](https://www.youtube.com/watch?v=18gF5MGscVo&ab_channel=Web-WarriorFanatic).**\r\n\r\n[Spider-Man](https://marvelcdb.com/card/04045) has a powerful response that scales with multiplayer. He removes threat from a side scheme equal to 3 times the amount of players when played from the hand. I overlooked this card because of the condition that a side scheme must be in play, but with the introduction of player side schemes, [Spider-Man](https://marvelcdb.com/card/04045) will now always be useful. In addition, the standard player side scheme like [Build Support](https://marvelcdb.com/card/40027) or [Superpower Training](https://marvelcdb.com/card/40059) also have threat equal to 3 times the amount of players. This is a match made in heaven for [Spider-Man](https://marvelcdb.com/card/04045). If we target [Build Support](https://marvelcdb.com/card/40027)  with Cable's Soldier X setup ability in a game with 4 players, it comes out with 12 threat. If you have [Spider-Man](https://marvelcdb.com/card/04045) in your hand turn 1, he clears off that 12 threat immediately when entering play! Even though this deck was built primarily for multiplayer, player side schemes are so strong with Cable that it makes [Spider-Man](https://marvelcdb.com/card/04045) amazing in true solo as well.\r\n\r\n### How This Deck Plays\r\n\r\nI always prioritize [Build Support](https://marvelcdb.com/card/40027) -> [Graymalkin](https://marvelcdb.com/card/40007) with Cable's setup ability. If [Build Support](https://marvelcdb.com/card/40027) is in hand, then I target [Call for Backup](https://marvelcdb.com/card/40018) -> [Nick Fury](https://marvelcdb.com/card/01084). Exhaust [Graymalkin](https://marvelcdb.com/card/40007) to generate a resource as often as you can because it readies up every time a side scheme is defeated. Prioritize keeping threat down and hit the villain with any extra damage. That's it. Cable is so ridiculously powerful that this gameplan works for true solo and multiplayer.\r\n\r\n### Combos\r\n\r\n1. **Tutoring Allies** - [Chance Encounter](https://marvelcdb.com/card/26034) grabs an ally from your deck/discard to your hand when a side scheme is defeated. Use it to get the ally you need most for your current situation. I like to to recur [Nick Fury](https://marvelcdb.com/card/01084) or target [Spider-Man](https://marvelcdb.com/card/04045). It's not uncommon to play [Nick Fury](https://marvelcdb.com/card/01084) for 4 rounds straight (combined with [Call for Backup](https://marvelcdb.com/card/40018)) and essentially have him out every turn. I've played a 3 player game where [Spider-Man](https://marvelcdb.com/card/04045) is played from the hand 3 times removing 27 threat throughout the course of the game. Cable has the economy for this with [Graymalkin](https://marvelcdb.com/card/40007), [Skilled Investigator](https://marvelcdb.com/card/04047), and the resource cards in this deck.\r\n\r\n2. **Scrying/Looking at the Encounter Deck** - [Blindfold](https://marvelcdb.com/card/33014) and [Precognition](https://marvelcdb.com/card/40004) give Cable 2 ways to manipulate the encounter deck and flip down if necessary. If needed, [Chance Encounter](https://marvelcdb.com/card/26034) can tutor [Blindfold](https://marvelcdb.com/card/33014) straight to your hand for extra peeks at the encounter deck.\r\n\r\n### Questions?\r\n\r\nFeel free to let me know if you have any questions. I've had tons of fun playing this deck and hope it can serve as a guide to help anyone who wants to take down the more difficult scenarios. Hope you guys enjoy!\r\n\r\nChanges 07/28/25:\r\n\r\n-1x Wraith\r\n\r\n-1x Quasar\r\n\r\n-1x Under Surveillance\r\n\r\n-1x Take Out The Guards\r\n\r\n-1x Power of Justice\r\n\r\n+1x Wiccan\r\n\r\n+1x Gambit\r\n\r\n+1x One Way or Another\r\n\r\n+1x Keep Up The Pressure\r\n\r\n+1x Generation X\r\n\r\n+1x Going Undercover",
	user_id: 34979,
	hero_code: "40001a",
	hero_name: "Cable",
	slots: {
		"01059": 1,
		"01062": 2,
		"01065": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"04045": 1,
		"04047": 2,
		"06031": 1,
		"08012": 1,
		"21047": 1,
		"22011": 1,
		"22012": 1,
		"26034": 2,
		"33014": 1,
		"40002": 1,
		"40003": 3,
		"40004": 1,
		"40005": 2,
		"40006": 1,
		"40007": 1,
		"40008": 1,
		"40009": 1,
		"40010": 1,
		"40011": 1,
		"40012": 1,
		"40013": 1,
		"40018": 1,
		"40019": 1,
		"40020": 1,
		"40027": 1,
		"40054": 1,
		"40059": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var deadpool_default = {
	id: 33532,
	name: "Resource 'Pool",
	date_creation: "2023-11-18T17:06:38+00:00",
	date_update: "2026-10-04T08:23:18+00:00",
	description_md: "**Resource 'Pool**\r\n\r\nFull Game Playthroughs:\r\n\r\n[Ultron (Expert)](https://youtu.be/3fkFsgqR3GU?si=L1NYZE5sYDNyF3eD)\r\n\r\n[Venom Goblin (Expert)](https://www.youtube.com/watch?v=klH6QQn_PzM&ab_channel=Web-WarriorFanatic)\r\n\r\n[Magneto (Expert)](https://www.youtube.com/watch?v=2MRcgLQjpL0&ab_channel=Web-WarriorFanatic)\r\n\r\n[Ronan (Expert)](https://youtu.be/v5UWCyq5Xd0)\r\n\r\n[Deadpool looks to excel at rush, so I used Magneto as a deck-tester. My idea is if this deck can take on expert Magneto, the poster villain for anti-rush, then it should have no problem against other villains.]\r\n\r\n**Do you want to be able to play anything you want at the risk of having a hand with only resources? Resource ‘Pool is the deck for you.**\r\n\r\nHigh risk and high reward is Deadpool’s mantra. But instead of rush, this is a control/build deck! The risk is we’re running [Self Confidence](https://marvelcdb.com/card/44025), [Self Control](https://marvelcdb.com/card/44026), [Self Preservation](https://marvelcdb.com/card/44027), 2x [Power in All of Us](https://marvelcdb.com/card/13024), [Genius](https://marvelcdb.com/card/01089), [Strength](https://marvelcdb.com/card/01090), and [Energy](https://marvelcdb.com/card/01088). I’ve definitely drawn only these cards in my hand more times than I would like… but the reward is most certainly worth it! Being able to play [Avenger’s Mansion](https://marvelcdb.com/card/01091), [Helicarrier](https://marvelcdb.com/card/01092), and [Web of Life and Destiny](https://marvelcdb.com/card/27023) to get set up in a single turn is now possible without drawing a single card!\r\n\r\nThe core of this deck are the 3 ‘Pool aspect resource cards: [Self Confidence](https://marvelcdb.com/card/44025), [Self Control](https://marvelcdb.com/card/44026), [Self Preservation](https://marvelcdb.com/card/44027). These are triple resources when Deadpool has full HP. Deadpool works so well with these resource cards because of his record breaking recovery stat of 8. If you have the resources in hand and aren’t at full HP, just make a basic recovery and you’re set.\r\n\r\nBecause of this, we don’t want to play [Endurance](https://marvelcdb.com/card/36026) or [Symbiote Suit](https://marvelcdb.com/card/27191) (early) because it increases our max HP and we won’t be able to fully heal with a single basic recovery.\r\n\r\nThe goal of this deck is to pass through the deck once, then set up a big burst turn to finish the villain’s third stage in 1 turn.\r\n\r\n**Early Game - First Deck Pass**\r\n\r\nDon’t fall in the trap of using the Regeneratin’ Degenerate every chance you get! Use it as a backup for Deadpool’s survivability as you’re getting set up. We want to play this 5 card core build in this priority:\r\n\r\n[Avenger’s Mansion](https://marvelcdb.com/card/01091)\r\n\r\n[Chimichanga Truck](https://marvelcdb.com/card/44008)\r\n\r\n[Web of Life and Destiny](https://marvelcdb.com/card/27023)\r\n\r\n[Stick-To-Itiveness](https://marvelcdb.com/card/44030)\r\n\r\n[Deadpool’s Katana](https://marvelcdb.com/card/44010)\r\n\r\nYou may not be able to play all these supports/upgrades and that’s okay—I didn’t either in my gameplay example. Try to be flexible and play what you can/need. Slowly chip away at the villain with your katanas/allies and focus on building while surviving during this part of the game.\r\n\r\n**End Game - Second Deck Pass**\r\n\r\nThis is where we try to get key cards for massive damage. We are looking to end the game when the [Symbiote Suit](https://marvelcdb.com/card/27191) is drawn. Here is our ideal setup: [Peter Parker](https://marvelcdb.com/card/27049) with 1 remaining HP, [Ghost-Spider](https://marvelcdb.com/card/27048) with 2 remaining HP, and Deadpool at full HP. [Ghost-Spider](https://marvelcdb.com/card/27048) can attack for 2 damage, then [Peter Parker](https://marvelcdb.com/card/27049) attacks for 2 and readies [Ghost-Spider](https://marvelcdb.com/card/27048) to attack again. [Ghost-Spider](https://marvelcdb.com/card/27048) tutors [Maximum Effort](https://marvelcdb.com/card/44004) to your hand. Both allies get discarded from consequential damage so you can draw 2 cards with the [Web of Life and Destiny](https://marvelcdb.com/card/27023) (these draws will be resources to pay for the [Symbiote Suit](https://marvelcdb.com/card/27191)). Then we use [Maximum Effort](https://marvelcdb.com/card/44004) for 9 damage and trigger Regeneratin’ Degenerate to flip to AE. While in AE, we want to make a basic recovery to go back up to 9 HP and Break the Fourth Wall to tutor the other [Maximum Effort](https://marvelcdb.com/card/44004). Flip back to Hero form, play the [Symbiote Suit](https://marvelcdb.com/card/27191) and the second [Maximum Effort](https://marvelcdb.com/card/44004) to hit for 19! That’s 34 damage not counting for [Deadpool’s Katana](https://marvelcdb.com/card/44010)s or any other readies/allies. This has worked against expert Magneto and is fairly reliable to setup because the only variable is drawing [Symbiote Suit](https://marvelcdb.com/card/27191). We can use [Across the Spider-Verse](https://marvelcdb.com/card/27018) to get [Ghost-Spider](https://marvelcdb.com/card/27048), have 2 ways to get [Maximum Effort](https://marvelcdb.com/card/44004), and have accounted for plenty of resources to pay for the [Symbiote Suit](https://marvelcdb.com/card/27191) with the extra draws.\r\n\r\n**Live Dangerously & Wing It - Being Flexible**\r\n\r\nThe ideal setup won’t always happen so it’s important to be flexible and approximate it as much as you can! If Deadpool isn’t at full HP when you start the turn, that’s okay—without the first [Maximum Effort](https://marvelcdb.com/card/44004), it’s still 25 damage which can finish the final stage of most villains. You can also pivot to tutoring [This Card is Fire](https://marvelcdb.com/card/44012) instead, which could be another 8-18 damage depending on when you use it. If you have both katanas and [Stick-To-Itiveness](https://marvelcdb.com/card/44030) that’s 6 more damage. Deadpool has multiple sources of damage and with this build enough resources to pay for it.\r\n\r\n_I’m still figuring Deadpool out so if you have any ideas, please feel free to share! I’m always looking to improve and build on the deck._\r\n\r\n**Edit 11/24/23: Changes I have made since publishing:**\r\n\r\n-[Helicarrier](https://marvelcdb.com/card/01092)\r\n\r\n-[Dogpool](https://marvelcdb.com/card/44013)\r\n\r\n-[Bob, Agent of Hydra](https://marvelcdb.com/card/44043)\r\n\r\n+[Spider-Man](https://marvelcdb.com/card/31022)\r\n\r\n+[Machine Man](https://marvelcdb.com/card/26022)\r\n\r\n+[Mulligan](https://marvelcdb.com/card/44048)\r\n\r\nThese changes provide some more consistency and synergy in the deck. [Spider-Man](https://marvelcdb.com/card/31022) can ready up [Stick-To-Itiveness](https://marvelcdb.com/card/44030) or [Deadpool’s Katana](https://marvelcdb.com/card/44010) for a second use, [Machine Man](https://marvelcdb.com/card/26022) is an amazing resource sink when we're stuck with too many resources in hand, and [Mulligan](https://marvelcdb.com/card/44048) not only improves the consistency of the deck by scrapping bad hands, but we can use [Stick-To-Itiveness](https://marvelcdb.com/card/44030) and [Machine Man](https://marvelcdb.com/card/26022)'s effects if they are already in play, then play [Mulligan](https://marvelcdb.com/card/44048) (as the first card played in the phase) to get a full handsize again.",
	user_id: 34979,
	hero_code: "44001a",
	hero_name: "Deadpool",
	slots: {
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"05018": 1,
		"13019": 1,
		"13024": 2,
		"27017": 1,
		"27018": 1,
		"27023": 1,
		"27048": 1,
		"27049": 1,
		"27191": 1,
		"44002": 1,
		"44003": 1,
		"44004": 2,
		"44005": 1,
		"44006": 2,
		"44007": 1,
		"44008": 1,
		"44009": 1,
		"44010": 2,
		"44011": 1,
		"44012": 2,
		"44013": 1,
		"44014": 1,
		"44015": 1,
		"44025": 1,
		"44026": 1,
		"44027": 1,
		"44029": 1,
		"44030": 1,
		"44043": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"pool\"}",
	tags: "solo, multiplayer, theme"
};
var domino_default = {
	id: 31027,
	name: "The Posse Hits the Jackpot!",
	date_creation: "2023-08-19T14:26:11+00:00",
	date_update: "2026-09-26T19:25:44+00:00",
	description_md: "# The ~~Gang~~ Posse Hits the Jackpot!\r\n---\r\n## *Hitting it big, again and again!*\r\n\r\n![name](https://i.imgur.com/dX5xwPB.png)\r\n\r\nI could try to explain all the things Domino can do, and I would like to take the easy route and say you will just need to play her more and more and things will click. However, I will try to highlight at least what I am trying to accomplish with this deck and I hope that helps. If you have questions or comments I’d love to hear them!\r\n\r\n### The Posse\r\n\r\n![name](https://i.imgur.com/DGFPyzm.jpg)\r\n\r\nThis deck does lean into the Posse quite a bit. Getting them into play is beneficial not only because they  turn on [The Posse](/card/40058) event, but on their own they deliver high value. Which is great because sometimes a one of event can be hard to rely on. There will be games where you will pull off [The Posse](/card/40058) event multiple times and others not at all. These allies are still great for the following reasons:\r\n\r\n- [Diamondback](/card/40038): is great at crowd control, but also she avoids retaliate damage with her ability since it isn’t an attack. Also more opportunities to discard from the top of the deck and set up big damage turns.\r\n\r\n---\r\n**NOTE**\r\nDid you know Diamondback can deal 3 damage to everything twice in one turn with no other card in play than [Pip the Pug](/card/40044)? Who needs [Make the Call](/card/01071)!?\r\n\r\nStarting in hero form with [Jackpot!](/card/40043) in hand and Diamondback at 1 remaining HP:\r\n1. Swap jackpot to the top of the deck\r\n2. Diamondback goes brrrr\r\n3. Don't trigger Jackpot! it will land in the discard first and then Diamondback will be on top of the discard.\r\n4. Go to AE and use Domino's ability to swap Diamondback to hand and replay her\r\n5. Pip Jackpot on top\r\n6. Diamondback goes brrrr\r\n\r\n---\r\n\r\n- [Outlaw](/card/40039): Tough is always outstanding. Makes for a great [Call for Backup](/card/40018) target if playing alongside Cable or anyone running it. More discard from the top. Can get to 3 ATK pretty easily, but can go up to 4 ATK!\r\n- [White Fox](/card/40057): Excellent “free” ally, a decent stat line for being “free”. Also helps to get THE POSSE event online\r\n- [Atlas Bear](/card/40056): OK stat line, possibly could draw you a card. However, one of the things she will really help Domino with is being able see what the top card is regardless if it is an event or not. Those that play Domino will 100% experience the ~~frustration~~ comedy of swapping a [Digging Deep](/card/40060) from hand to the top of the deck only to realize the top of the deck already had a Digging Deep, or that they used a discard ability first and discarded a double resource that they could have swapped to hand. DOH! Atlas Bear can help smooth out those decisions! \r\n\r\n### Why Protection?\r\n\r\nLook, calling this a Protection deck might be a reach with only 6 Protection cards, but those 6 are very purposeful and do a great job at keeping the Posse online. [Med Team](/card/01080) being the biggest help. Yes, you will “waste” 1 heal when healing [Diamondback](/card/40038), and that is OK! She is that important (I mean you read the example from before right?). Why Med Team over First Aid. I will get into that deeper later, but Domino really likes a costlier deck, and more importantly likes to have things that are playable from Alter Ego. Also Med Team is storable and cheaper than playing 3 First Aids. The other thing Protection offers us is [What Doesn't Kill Me](/card/27016), another stellar card and another ready. Combined with [The Posse](/card/40058) this deck has 4 Domino readies. Those readies are great because [Probability Field](/card/40049) does **NOT** exhaust!  [Weapon X](/card/35022) sneakily allows Domino to get into What Doesn’t Kill Me range via one trip to Alter Ego (1 damage on the flip down, and 1 damage on the way up the next turn). Then we got [The Night Nurse](/card/09019) to help us heal and more importantly remove nasty statuses, or helps us expand our role if we are in Multiplayer by dipping our toe into a healer. That’s it though, no defense events or Unflappable, etc etc. You won’t need it. In fact I would strongly urge face tanking the first Villain attack you take to help ensure [What Doesn't Kill Me](/card/27016) is online. Also [Endurance](/card/36026) is there as a pseudo 3 Heal and give you more room to play with your HP as a resource. Don't be afraid to let your HP get low, it's a resource here and we ~~need~~ like 4+ damage to play with. \r\n\r\n### JACKPOT!!!\r\n\r\nAs I mentioned before Domino likes a costlier deck and having things to pay for from Alter Ego. Reason being is that she can turn 1 (or subsequent AE turns) Jackpot or [Energy](/card/01088)/[Genius](/card/01089)/[Strength](/card/01090) and play it twice using her Alter Ego ability. Heck, by mid Game she can use Jackpot 3 times in one turn!!!!!!!!!\r\n\r\nThis might seem like fantasy Christmas Land but keep in mind if you can do even HALF of this you are having a good time lol\r\n\r\n1. Use Jackpot (1st) to play Med Team\r\n2. Use Alter Ego ability to exchange and bring Jackpot back to hand\r\n3. Use Jackpot (2nd) to play Outlaw\r\n4. Use Pip to put it on top of the deck\r\n5. Outlaw activates and discards Jackpot and catch it with [The Painted Lady](/card/40045) and exhaust painted lady to bring to hand, or just use Weapon X to discard from the top of the deck to bring Jackpot to hand.\r\n6. Use Jackpot again (3rd), or flip up and swap it onto the top of your deck and go nuts!\r\n\r\nWhat I hope the above illustrates is just how important being able to play something from Alter Ego is. [Enhanced Physique](/card/06034) is in here strictly because it is a 2 cost card to play from AE that converts itself into resources later, making it a perfect target for a double use of a basic double resource, and it just happens to provide the required resource for What Doesn’t Kill Me or help you pay for literally anything else. Imagine your opening hand was one double and 2 Enhanced Physiques and a pistol, YOU CAN PLAY IT ALL and still have a card left over and 2 counter left on each Enhanced Physique. Seems alright. Also don’t be afraid to over spend with Jackpot. If your opening hand is [Diamondback](/card/40038) and [Probability Field](/card/40049), yada yada yada, [Jackpot!](/card/40043). Spend Jackpot twice on those two cards. Just don’t forget to later use [Pip the Pug](/card/40044) to bring back Jackpot, by putting it on top of the deck.\r\n\r\n![name](https://i.imgur.com/bx8RHfe.png)\r\n\r\n### Jackpot! Jackpot! Jackpot! Jackpot!\r\n\r\nAs I just mentioned do be sure if you leave Jackpot in the discard to use Pip the Pug to get it back into your deck somehow. Once you are down to less than 10 cards left in your deck AND Jackpot! is one of them look out! If you have been building your board ([Domino's Pistol](/card/40046), [Sharpshooter](/card/40064), [Probability Field](/card/40049), Outlaw, and/or Diamondback) there is a high likelihood of hitting Jackpot multiple times in one turn, because you can just shuffle it back into your deck with its response. \r\n\r\nThere are actually really good odds, that increase as the deck gets thinner, that one shot with Domino's Pistol can hit Jackpot! and hit again on the same activation via Sharpshooter. \r\n\r\nAlways, always, always, find a way to get Jackpot back into your deck. It is so much fun hitting it multiple times and it slows milling your own deck while increasing your output. Win Win Win.\r\n\r\n### WHEW! <sup>The </sup><sub>End </sub>\r\n\r\nThis write up barely scratches the surface as to what Domino can do, but I hope it conjures up some ideas and gets you excited to jump in. Notice I never got too hung up on one specific strategy, be willing to adapt. Some games you are going to be in sync with [The Posse](/card/40058) event and other games you won’t. Domino has a lot of outs and this deck does a good job at letting you pivot. Domino’s Pistols and Probability Field would be the highest priority cards, but even with those be willing to pass if the game state is demanding something else from you. Pip is a good dog and will get them back for you!\r\n\r\nWhile this deck, like a lot of non-Leadership/Justice decks, gets much better in multiplayer, Domino is no slouch at removing threat with [Right Place, Right Time](/card/40042) and Probability Field. If playing true solo you could consider cutting a copy of Enhanced Physique for Professor X to provide a needed confuse and extra thwarting. \r\n\r\n\r\nSpecial shout out to journeyman2 for taking this deck for a spin, and having a great time. If you want want to have an even better time be sure to try this deck alongside his  Cable deck! \r\n\r\nhttps://marvelcdb.com/decklist/view/31020/cable-and-his-amazing-technocolor-dreamcoat-1.0\r\n\r\nAnd here's video of us playing the two decks together, and it shows some of the plays both decks are capable of!\r\n\r\nhttps://www.youtube.com/watch?v=DkiH9S6DTY0\r\n\r\n*Again if you have questions about interactions or rules let me know. I also appreciate comments/critique. Most importantly HAVE FUN! Domino is the Jackpot! of heroes.*",
	user_id: 11440,
	hero_code: "40037a",
	hero_name: "Domino",
	slots: {
		"01080": 2,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"05023": 1,
		"06034": 2,
		"09019": 1,
		"16024": 1,
		"27016": 3,
		"35022": 1,
		"40027": 1,
		"40038": 1,
		"40039": 1,
		"40040": 2,
		"40041": 1,
		"40042": 2,
		"40043": 1,
		"40044": 1,
		"40045": 1,
		"40046": 2,
		"40047": 1,
		"40048": 1,
		"40049": 1,
		"40056": 1,
		"40057": 1,
		"40058": 1,
		"40059": 1,
		"40060": 3,
		"40064": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: "solo, multiplayer"
};
var psylocke_default = {
	id: 32089,
	name: "Ten Percent Luck, Twenty Percent Skill",
	date_creation: "2023-09-22T17:44:24+00:00",
	date_update: "2026-09-28T12:53:25+00:00",
	description_md: "I wasn't initially that excited for Psylocke, compared to the other heroes in this wave. But after seeing her entire kit, I've come around to realizing she has a lot more potential for fun gameplay and deckbuilding than I'd previously imagined. At the same time, though, she's also proven a greater challenge to build than I'd imagined. As strong as her resource gen and status access is, it's balanced out by her low hero hand size and a noticeable lack of damage. To best play into her strengths and weaknesses, what we have here is a deck that takes advantage of quite a few of her most unique qualities, helpfully broken down in strangely similar proportions to a certain Fort Minor song. For those who want to know what it's all about... it's like this:\r\n\r\n\r\n# 10% Luck\r\n\r\n\r\nFirst off, you might notice a weird distribution of basic resource cards. No [Strength](/card/01090) or [Energy](/card/01088), but three [Power of the Mind](/card/40028)? You betcha. The idea here is that this deck doesn't actually have many cards that benefit from Strength and Energy; all the 2-cost events are also Psionic so Power of the Mind works just as well for them, it's better for the [Honed Technique](/card/28017) side of the deck, plus we can dump it on [Telekinesis](/card/41033) or [Telepathy](/card/41024) in a pinch. And Psylocke's unique situation in terms of her hand size vs. her resource count means she doesn't want to spend too much deck space on doubles at the risk of drawing a dead hand. So we've devoted four slots, 10% of our deck, to doubles and with any luck they'll do their job.\r\n\r\n\r\n# 20% Skill\r\n\r\n\r\n[Training Regimen](/card/41008) is a pretty insane thing to have, and forms the core of what this deck is built around. With this, any skill in your deck can be accessed as part of a toolbox, and you can find and search whichever one you can afford depending on the situations. Psylocke's three in-kit skills aren't really central to a core gameplan, just powerful one-shot effects that can be set up in advance and used when needed. We've added another five techniques, meaning that our deck is, wait for it, comprised of 20% skill cards. [Honed Technique](/card/28017) is the big one. [Psi-Knives](/card/41002a) mean Psylocke has an easier time getting this into play than the average hero since she's resource-rich and specifically resource-rich with lots of mental access. We have [Combat Training](/card/01057) and [Fluid Motion](/card/28016) to pump up our ATK stat to a very respectable 5 on most turns, [Target Acquired](/card/08024) as a search option against matchups with devastating boost effects, and then [Directed Force](/card/41019) as a way to push more damage in a pinch (don't forget, our basic attacks have piercing when at least one [Psi-Katana](/card/41002b) is out, plus it can also enhance a [Psi-Bow Attack](/card/41030)!). Keep in mind that Regimen can work in both hero and alter-ego mode, depending on your needs for that turn, and if you just want to search one of these skills in Alter-Ego as a resource to pitch that's still a very important use.\r\n\r\n\r\n# 15% Concentrated Power of Will\r\n\r\n\r\nAs a Honed Technique deck, we naturally need events that work with Honed, and Aggression's Psionic events (making up 15% of our deck) will fill that slot perfectly. [Psychic Assault](/card/34032) needs no introduction as its power level speaks for itself, but [Psi-Bow Attack](/card/41030) might need a bit of justification. On its face it's not the strongest card, and the Ranged is often not going to be that helpful. But it's flexible, it can be paid for with Power of the Mind and [Team-Building Exercise](/card/12024), it triggers [Psimitar](/card/40029), and it's just generally more reliable than most Aggression events. You could probably make a version of this deck that runs fewer basic cards and leans into [No Quarter](/card/28013) instead, but the basics do add a lot of power to this list.\r\n\r\n\r\n# 5% Pleasure\r\n\r\nTwo slots in this deck (5%) are dedicated to the [Cerebro](/card/34022)-[Professor X](/card/32019) combo. All credit goes to journeyman2 for this one. Thanks to [Betsy Braddock's](/card/41001b) Alter-Ego ability to shuffle Psionic cards back into her deck, Cerebro basically allows her to play Professor X whenever she wants once Cerebro's out. Depending on the matchup and the boardstate, this can be a resource dump to save you from bad draws, a source of defense to make up for Psylocke's frailty, or an entire gameplan in its own right. \r\n\r\n\r\n# 50% Pain\r\n\r\n\r\nAs for the rest of the cards that I haven't talked about yet, there's a few more X-Men to search as well in case you don't need the Prof; [Sunfire's](/card/35014) ability to discard annoying attachments can be very relevant even if the energy isn't always easy to get. And if the villain's already confused, [Wolverine](/card/32041) can stick to the board forever as a consistent source of damage or threat removal. [Side Holster](/card/20021) is in here because it gives us room to both keep Psimitar in play and switch to double Katana mode once we're ready to start beating face with 5 ATK. Since only the Katanas are restricted and not the Knives, you can play the Psimitar before you draw Holster. But do try to play the Holster when you can because if Psylocke draws her obligation without it, she'll be forced into double katana mode and have to discard her Psimitar due to a lack of restricted slots. Crew Quarters keeps our health up reliably since we have so much confuse and want to flip often to take advantage of it, I briefly mentioned Telekinesis and Telepathy earlier but as emergency sources of cheap damage or thwart they get the job done. You probably won't need to play both of them but try to get one down when you can.  And beyond that the only cards I haven't talked about are Psylocke's own events, which are of course still very strong and flexible even if the defensive ones are unreliable with all the flipping we want to do. Try not to get so focused on the aspect side of the deck that you forget about them. So, to wrap this up...\r\n\r\n# And a 100% chance that you'll be winning the game*!\r\n\r\n*note: odds of winning may not actually be 100%",
	user_id: 7644,
	hero_code: "41001a",
	hero_name: "Psylocke",
	slots: {
		"01057": 1,
		"01089": 1,
		"08024": 1,
		"12024": 1,
		"20021": 1,
		"20029": 1,
		"28016": 1,
		"28017": 1,
		"32019": 1,
		"32041": 1,
		"34022": 1,
		"34032": 3,
		"35014": 1,
		"40028": 3,
		"40029": 1,
		"41002a": 2,
		"41003": 1,
		"41004": 3,
		"41005": 3,
		"41006": 2,
		"41007": 2,
		"41008": 1,
		"41009": 1,
		"41010": 1,
		"41011": 1,
		"41019": 1,
		"41024": 1,
		"41030": 3,
		"41033": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"aggression\"}",
	tags: ""
};
var x23_default = {
	id: 34241,
	name: "X-23 - Perfected",
	date_creation: "2023-12-10T15:49:17+00:00",
	date_update: "2026-09-21T11:50:39+00:00",
	description_md: "----------------------------------------------------------------------------------\r\n\r\n                  Aprecio un like!\r\n\r\nIf you want to ready 3 to 6 times per turn with 3 ATK to 5 ATK and _piercing_, heal 4 to 15 damage, and defend with 3 _retaliate_ to ready again each turn, this is your deck. [X-23](/card/43001a) arrived but no different dynamics that we have seen with [Drax - Perfected 2.0](https://marvelcdb.com/decklist/view/22079/drax-perfected-2-0-5.0 ), and although the LEADERSHIP aspect is currently a robust option, after testing [X-23](/card/43001a) a thousand and one time with [Magneto](/card/32139) and [Thanos](/card/21112) In _heroic_ mode, I wanted to demonstrate the reason for PROTECTION and its modifications compared to other decks.\r\n\r\n<a href=\"https://imgbox.com/HF10OjXB\" target=\"_blank\"><img src=\"https://thumbs2.imgbox.com/0e/05/HF10OjXB_t.png\" alt=\"image host\" /></a>\r\n\r\n### **Deck Objectives:**\r\nThe **main objective** was to ready [X-23](/card/43001a) as many times as possible per turn, taking advantage of the modifiers of [X-23's Claws](/card/43002) and the 3 copies of [Claw Mastery](/card/43005) \"until the end of the round\", making the most of [Honey Badger](/card/43003) key in the development of his game.\r\n\r\nThe **secondary objective** and no less important, was to maintain a low cost of the cards in favor of [Pain Tolerance](/card/43011) and the engine of its healing.\r\n\r\n### **Cards and Combos:**\r\nThere is nothing better than explaining the deck through its combos:\r\n\r\n- [Honey Badger](/card/43003), all 3 copies of [Game Time](/card/33022), all 3 copies of [Leading Blow](/card/19017), all 3 copies of [What Doesn' t Kill Me](/card/27016), [Grim Resolve](/card/43010), and even [X-23's Claws](/card/43002) themselves, to ready [X- 23](/card/43001a). _Don't worry about the <span class=\"icon-physical\"></span> requirement of [What Doesn't Kill Me](/card/27016) as you can play it through [Grim Resolve](/card/ 43010) (by Tano Games)._\r\n\r\n- Additionally, [Elixir](/card/42011), 2 copies of [Regenerative Longevity](/card/43006), [Render Medical Aid](/card/42017), 2 copies of [Protective Training](/card/32013) due to its importance in [Game Time](/card/33022), and [X-Force Recruit](/card/42032), keeping [Honey Badger](/card/43003) throughout the game and always suffering from derivative damage necessary to ready [X-23](/card/43001a). In turn, [Sidearm](/card/23035) will not only give +1 ATK to [Honey Badger](/card/43003), but it will give him _ranged_, necessary on villains or minions with _retaliate_.\r\n\r\n- [Pain Tolerance](/card/43011), 2 copies of [Regenerative Longevity](/card/43006), 3 copies of [What Doesn't Kill Me](/card/27016), [Render Medical Aid]( /card/42017), [Elixir](/card/42011), [Preservation](/card/21064), [Angel's Aerie](/card/42018), and even his _alter-ego_ with REC 6, for a character who needs to take damage to _ready_. And [Adamantium Claws](/card/32067), [Endurance](/card/05023) and [Front Line Specialist](/card/43036), easy to play through [Specialized Training](/card/43021) , since it does not lack INT to [X-23](/card/43001a), increasing its maximum health.\r\n\r\n- Finally, [Adamantium Lacing](/card/43009), [Electrostatic Armor](/card/10031) and [Dauntless](/card/16016) confer _retaliate_ 3, on a character who always ready after defending, and with [Angel's Aerie](/card/42018) if you are in serious trouble you can recover almost your 19 LIFE POINTS.\r\n\r\n### **Evolution:**\r\nThe following very commonly used cards in [X-23](/card/43001a) were discarded for the following reasons:\r\n\r\n1. [Energy](/card/01088), [Genius](/card/03022) and [Strength](/card/01090). It's not worth it since there are so many 0 and 1 cost cards.\r\n\r\n2. [Mutant Education](/card/37021): at first it seemed like an ideal option along with [Grim Resolve](/card/43010) giving play, in turn, to less used cards, however, after many attempts I ended up giving up. First, it is very restricted to being used together with [X-Mansion](/card/32049) and always, always, having better options not only to pay [X-Mansion](/card/32049) in resources, but also to be more interesting to move on to your _alter-ego_.\r\n\r\n3. [Defiance](/card/26018), since we are interested in taking damage to ready.\r\n\r\n4. [Taunt](/card/42016), we can ready 1 per phase not 2, being exhausted and it being more interesting to use the ATK in [X-23](/card/43001a) than the DEF, for me it is overused and much more useful on other characters.\r\n\r\n5. [Crew Quarters](/card/20029) and [Weapon X](/card/35022), in most cases it is more interesting to avoid 3 damage to _hero_ and ready again, than the _alter-ego's_ actions.\r\n\r\n### **Modifications:**\r\nThanks to _Erathis_, exchanging [Elixir](/card/42011) for [First Aid](/card/01086) may be a better option as it is low cost and fits perfectly with the dynamics of the deck.\r\n\r\n----------------------------------------------------------------------------\r\n\r\n                  Aprecio un like!\r\n\r\nSi te quieres preparar de 3 a 6 veces por turno con 3 ATK a 5 ATK y _penetrante_, recuperarte de 4 a 15 de daño, y defenderte con 3 de _represalia_ para volver a prepararte cada turno, este es tu mazo. Llegó [X-23](/card/43001a) pero no dinámicas distintas que hayamos visto con [Drax - Perfected 2.0](https://marvelcdb.com/decklist/view/22079/drax-perfected-2-0-5.0), y aunque el aspecto LIDERAZGO actualmente sea una opción robusta, tras testear [X-23](/card/43001a) mil y una vez con [Magneto](/card/32139) y [Thanos](/card/21112) en modo _heroico_, quería demostrar el porqué de PROTECCIÓN y de sus modificaciones respecto a otros mazos.\r\n\r\n<a href=\"https://imgbox.com/HF10OjXB\" target=\"_blank\"><img src=\"https://thumbs2.imgbox.com/0e/05/HF10OjXB_t.png\" alt=\"image host\"/></a>\r\n\r\n### **Objetivos del Mazo:**\r\nEl **objetivo principal** fue preparar a [X-23](/card/43001a) el mayor número posible de veces por turno, aprovechando los modificadores de [X-23's Claws](/card/43002) y las 3 copias de [Claw Mastery](/card/43005) \"hasta el final de ronda\", sacando el máximo partido de [Honey Badger](/card/43003) clave en el desarrollo de su juego.\r\n\r\nEl **objetivo secundario** y no menos importante, fue mantener un coste bajo en las cartas a favor de [Pain Tolerance](/card/43011) y motor de su curación.\r\n\r\n### **Cartas y Combos:**\r\nNo hay nada mejor que explicar el mazo a través de sus combos:\r\n\r\n- [Honey Badger](/card/43003), las 3 copias de [Game Time](/card/33022), las 3 copias de [Leading Blow](/card/19017), las 3 copias de [What Doesn't Kill Me](/card/27016), [Grim Resolve](/card/43010), e incluso, las propias [X-23's Claws](/card/43002), para preparar una y otra vez a [X-23](/card/43001a). _No te preocupes por el requisito <span class=\"icon-physical\"></span> de [What Doesn't Kill Me](/card/27016) ya que podrás jugarla a través de [Grim Resolve](/card/43010) (por Tano Games)._ \r\n\r\n- Además, [Elixir](/card/42011), 2 copias de [Regenerative Longevity](/card/43006), [Render Medical Aid](/card/42017), 2 copias de [Protective Training](/card/32013) por su importancia en [Game Time](/card/33022), y [X-Force Recruit](/card/42032), manteniendo a [Honey Badger](/card/43003) toda la partida y siempre sufriendo el daño derivado necesario para preparar a [X-23](/card/43001a). A su vez, [Sidearm](/card/23035) no solo conferirá +1 ATK a [Honey Badger](/card/43003), sino que le conferirá _a distancia_, necesario en villanos o esbirros con _represalia_.\r\n\r\n- [Pain Tolerance](/card/43011), 2 copias de [Regenerative Longevity](/card/43006), 3 copias de [What Doesn't Kill Me](/card/27016), [Render Medical Aid](/card/42017), [Elixir](/card/42011), [Preservation](/card/21064), [Angel's Aerie](/card/42018), e incluso, su _alter-ego_ con REC 6, para un personaje el cual necesita sufrir daño para _prepararse_. Y [Adamantium Claws](/card/32067), [Endurance](/card/05023) y [Front Line Specialist](/card/43036), fácil de jugar a través de [Specialized Training](/card/43021), ya que no le falta de INT a [X-23](/card/43001a), aumentando su vida máxima.\r\n\r\n- Por último, [Adamantium Lacing](/card/43009), [Electrostatic Armor](/card/10031) y [Dauntless](/card/16016) conferiéndola _represalia_ 3, en un personaje que siempre se prepara tras defender, y con [Angel's Aerie](/card/42018) si estás en graves apuros podrás recuperar casi tus 19 PUNTOS VIDA.\r\n\r\n### **Evolución:**\r\nSe descartaron las siguientes cartas de uso muy común en [X-23](/card/43001a) por las siguientes razones:\r\n\r\n1. [Energy](/card/01088), [Genius](/card/03022) y [Strength](/card/01090). No merece la pena al existir tantas cartas de coste 0 y 1.\r\n\r\n2. [Mutant Education](/card/37021): al principio me pareció 1 opción ideal junto a [Grim Resolve](/card/43010) dandole juego, a su vez, a cartas menos utilizadas, sin embargo, tras muchos intentos acabé por desistir. Primero, queda muy restringida a utilizarse junto a [X-Mansion](/card/32049) y teniendo siempre, siempre, mejores opciones ya no solo para pagar [X-Mansion](/card/32049) en recursos, sino para que sea más interesante pasar a tu _alter-ego_.\r\n\r\n3. [Defiance](/card/26018), ya que nos interesa recibir daño para prepararnos.\r\n\r\n4. [Taunt](/card/42016), nos podemos preparar 1 vez por fase no 2 quedando agotada y siendo más interesante utilizar en [X-23](/card/43001a) el ATK que la DEF, para mi sobreusada y mucho más útil en otros personajes.\r\n\r\n5. [Crew Quarters](/card/20029) y [Weapon X](/card/35022), por la misma razón que [X-Mansion](/card/32049), cartas que no se terminaban de aprovechar por resultar en la mayoría de las ocasiones más interesante evitar 3 daños en _héroe_ y volver a prepararte, que las acciones de alter-ego.\r\n\r\n### **Modificaciones:**\r\nGracias a _Erathis_, intercambiar [Elixir](/card/42011) por [First Aid](/card/01086) viene a ser mejor opción ya que es de bajo costo y encaja perfectamente con la dinámica del mazo.",
	user_id: 16663,
	hero_code: "43001a",
	hero_name: "X-23",
	slots: {
		"01077": 3,
		"01081": 1,
		"10031": 1,
		"16016": 1,
		"19017": 3,
		"21064": 1,
		"27016": 3,
		"32013": 2,
		"33022": 3,
		"36026": 1,
		"40030": 1,
		"42011": 1,
		"42017": 1,
		"42018": 1,
		"42032": 1,
		"43002": 1,
		"43003": 1,
		"43004": 2,
		"43005": 3,
		"43006": 2,
		"43007": 1,
		"43008": 1,
		"43009": 1,
		"43010": 1,
		"43011": 1,
		"43012": 2,
		"43021": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: ""
};
var bishop_default = {
	id: 37204,
	name: "Resource Tutor",
	date_creation: "2024-03-31T14:03:18+00:00",
	date_update: "2026-10-06T20:10:58+00:00",
	description_md: "### **[Bishop vs. Expert Ronan the Accuser](https://youtu.be/_JOVzwZbWyI?si=_rH_XaHxvuEfwuy9)**\r\n\r\n### **[Complete Age of Apocalypse Expert Campaign Playthrough](https://youtube.com/playlist?list=PLd1L46Smijx131zr6zsxtZ0l5essBv5J5&si=0Ue8kCIH63wZQDTL)**\r\n\r\n\r\n### Why Justice?\r\nBishop's alter-ego ability is one of my favorites in the game. _Temporally Displaced_ lets us grab any _Temporal_ card from the discard pile to our hand when we flip from hero to alter-ego. Half of Bishop's identity-specific cards are _Temporal_, most importantly, [Stored Energy](https://marvelcdb.com/card/45010). Every time Bishop flips to alter-ego, he can get a double resource card for free. To control threat and easily flip, I opt to play him in justice. The yellow aspect is known for its board control but can lack damage. Fortunately, Bishop has one of the highest burst damages in the game with [Super-Charged](https://marvelcdb.com/card/45006). If you guys know me, I love an amazing alter-ego ability, lots of resources, and big burst damage. Bishop has all 3!\r\n\r\n### Easy Building\r\n\r\nSetting up has never been so easy. Many heroes have identity-specific resource cards like Black Panther and his [Vibranium](https://marvelcdb.com/card/01044) or Captain Marvel and her [Energy Absorption](https://marvelcdb.com/card/01014), but none of them can tutor their resource card straight to their hand with just their identity's ability. Bishop can use a double resource to play an expensive card, then flip down to alter-ego, tutor [Stored Energy](https://marvelcdb.com/card/45010) to the hand and use it to play another expensive card. With this direct access to resources, we can easily set up a powerful board by playing expensive supports like [Avengers Mansion](https://marvelcdb.com/card/01091) and [The X-Jet](https://marvelcdb.com/card/32020).\r\n\r\n### Thwart Machine\r\n[Heroic Intuition](https://marvelcdb.com/card/01065) is key for this deck because of our access to readies. Not only can Bishop ready up with his [Concussive Blast](https://marvelcdb.com/card/45007), but this deck is loaded with 9 X-Men allies for [Utopia](https://marvelcdb.com/card/33020) to give us more readies ([Nick Fury](https://marvelcdb.com/card/01084) is the odd man out but I couldn't resist including him as one of the best resource sinks for Bishop). All of this readying allows Bishop to easily control threat.\r\n\r\n### The Power in All of Us\r\nWe gotta add resource cards for the resource king, and I went with [The Power in All of Us](https://marvelcdb.com/card/13024) for the synergy with our basic supports and basic X-Men allies.\r\n\r\n### Improvements\r\nIn my game against Apocalypse, I ran [Legion](https://marvelcdb.com/card/45020) and [Superpower Training](https://marvelcdb.com/card/40059), but I took them out for [Colossus](https://marvelcdb.com/card/32048) and a 2nd copy of [One Way or Another](https://marvelcdb.com/card/22015). I prefer [Colossus](https://marvelcdb.com/card/32048) as an ally for his reliable tough, while [Legion](https://marvelcdb.com/card/45020) has a wild factor of discarding the top of our deck and not knowing which effect will trigger. I also realized [Superpower Training](https://marvelcdb.com/card/40059) isn't good with Bishop because his identity-specific upgrades are either 0 cost or Temporal (so he can tutor them with his alter-ego ability). [One Way or Another](https://marvelcdb.com/card/22015) gives us more card draw to offset having a dud hand with all/no resources and Bishop can easily thwart the side scheme out.\r\n\r\n### Hope you enjoy this decklist!",
	user_id: 34979,
	hero_code: "45001a",
	hero_name: "Bishop",
	slots: {
		"01065": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"04047": 1,
		"06031": 1,
		"13024": 2,
		"22015": 2,
		"32019": 1,
		"32020": 1,
		"32048": 1,
		"33014": 1,
		"33019": 1,
		"33020": 1,
		"33035": 1,
		"36022": 1,
		"37012": 1,
		"40027": 1,
		"45002": 1,
		"45003": 1,
		"45004": 1,
		"45005": 1,
		"45006": 2,
		"45007": 2,
		"45008": 2,
		"45009": 2,
		"45010": 3,
		"45048": 1,
		"45049": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var doctor_strange_invoke_the_fourth_wall_default = {
	id: 34506,
	name: "Invoke the Fourth Wall, Break the Game",
	date_creation: "2023-12-19T23:47:43+00:00",
	date_update: "2026-10-03T08:28:21+00:00",
	description_md: "```\r\nPlayer Type: Spike\r\nMain Player Counts: 1, 2\r\nCan Do: 1, 2, 3, 4\r\nKey Cards: Stick-To-Itiveness, Healing Factor\r\n```\r\nPlaythroughs:\r\n- [Longship Gaming](https://youtu.be/Lhe6yIZz7wE?si=4ojzQITSumnvst_M)\r\n\r\nEver thought to your self, “I want to like Dr. Strange, but he’s just not strong enough”? Just make Dr. Strange a ‘Pool, and now he can finally be strong enough to really break the game.\r\n\r\nResolve a couple of invocations, then use [Mulligan](/card/44048) to draw a new hand.\r\n\r\nUse [Get Rage-y](/card/44020) to ready [Wong](/card/09002) so you can get to the right invocation.\r\n\r\n[Stick-To-Itiveness](/card/44030) will give you another ready to play another invocation.\r\n\r\n[Machine Man](/card/26022) will let you use up any extra resources to get a good activation.\r\n\r\nEnjoy a Dr. Strange who breaks a game even more.",
	user_id: 28541,
	hero_code: "09001a",
	hero_name: "Doctor Strange",
	slots: {
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"08023": 1,
		"09002": 1,
		"09003": 2,
		"09004": 2,
		"09005": 2,
		"09006": 1,
		"09007": 2,
		"09008": 1,
		"09009": 1,
		"09010": 2,
		"09011": 1,
		"09026": 1,
		"13018": 1,
		"13024": 2,
		"15019": 3,
		"26022": 1,
		"29024": 1,
		"44014": 1,
		"44015": 1,
		"44020": 1,
		"44025": 1,
		"44026": 1,
		"44027": 1,
		"44029": 1,
		"44030": 1,
		"44048": 2
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"pool\"}",
	tags: "solo, multiplayer"
};
var iceman_default = {
	id: 38626,
	name: "Iceman - Ice To Meet You All",
	date_creation: "2024-05-17T23:22:40+00:00",
	date_update: "2026-09-14T18:28:08+00:00",
	description_md: "Just played a variation of this deck against Expert Magneto! \r\n\r\nReplay of the stream is here (timestamped to game start): https://www.youtube.com/live/-Tk1CaYl1vU?si=oYgNM6jhWKd7UVUS&t=12430\r\n\r\nThis is a control deck - Lets Trigger Freeze as many times as we can.\r\n\r\nHe wants to get his [Cryokinetic Perception](/card/46005) out as soon as possible to get some card draw, use [Superpower Training](/card/40059) to find it, or mulligan hard. Once this is out we have a potential ready every round once with \"Freeze\" if we can hit an Ice Card.\r\n\r\nBut that's not all...\r\n\r\nThe other key piece to this deck is [Utopia](/card/33020) and [Uncanny X-Men](/card/36018), since Iceman gets to ready when an Xmen ally enters play he can trigger his Freeze ability yet again\r\n\r\nThis allows us to hit that freeze ability 2-3 times every round giving the villain -3/-3 to their stats.\r\n\r\nThe main ally we want to play is [Mirage](/card/36015) - since she can sun a villain with a Sch value less than her thw we can hit this super constantly since [Frostbite](/card/46002) lowers the sch value of the attached enemy.\r\n\r\nWhen the villain is stunned they do not activate and therefore our [Frostbite](/card/46002)s are preserved allowing us to flip safely and shuffle in our Ice cards since we have so many Frostbites out!\r\n\r\nUse [Make the Call](/card/01071) and [Pixie](/card/36017) to keep the villain stunned, flip every other turn and trigger all our awesome mutant supports\r\n\r\nThen Profit!",
	user_id: 16017,
	hero_code: "46001a",
	hero_name: "Iceman",
	slots: {
		"01071": 3,
		"01073": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"12024": 2,
		"16024": 1,
		"32019": 1,
		"32020": 1,
		"33019": 1,
		"33020": 1,
		"35022": 1,
		"36015": 1,
		"36017": 1,
		"36018": 1,
		"38018": 1,
		"40027": 1,
		"40059": 1,
		"40204": 1,
		"45048": 1,
		"46003": 2,
		"46004": 1,
		"46005": 1,
		"46006": 1,
		"46007": 2,
		"46008": 1,
		"46009": 2,
		"46010": 2,
		"46011": 3,
		"46019": 1,
		"46020": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "solo"
};
var jubilee_default = {
	id: 40621,
	name: "Rush Hour",
	date_creation: "2024-07-23T14:01:32+00:00",
	date_update: "2026-09-26T19:26:52+00:00",
	description_md: "# **Rush Hour**\r\n\r\n## **[PLAYTHROUGH VERSUS EXPERT VENOM GOBLIN](https://www.youtube.com/watch?v=dK0rq86Ixw4&ab_channel=Web-WarriorFanatic)**\r\n\r\n## **[PLAYTHROUGH VERSUS EXPERT MAGNETO](https://www.youtube.com/watch?v=DIPWuyUWSNA&ab_channel=Web-WarriorFanatic)**\r\n\r\n## **[Deck Profile & Explanation](https://www.youtube.com/watch?v=Q2i0W_UE3YM&ab_channel=Web-WarriorFanatic)**\r\n\r\n### _**Jubilee & Nick Fury working with the beat cop police force unleashes the ultimate combo!**_\r\n\r\n[Shopping Spree](https://marvelcdb.com/card/47003) is the most unique card in the game. It's the only player side scheme that does not go into the victory display when its defeated, meaning it can be cleared multiple times per game. This unlocks really powerful combos, the most notable being the ability to spam the strongest card in the game, [Nick Fury](https://marvelcdb.com/card/01084).\r\n\r\n[Shopping Spree](https://marvelcdb.com/card/47003) states that heroes and allies cannot remove threat from this scheme, which means only alter-egos and supports can. Aside from using [Disguise](https://marvelcdb.com/card/47013) in alter-ego, [Beat Cop](https://marvelcdb.com/card/10029) can remove threat from [Shopping Spree](https://marvelcdb.com/card/47003) whether Jubilee herself is in hero or alter-ego. I prefer [Beat Cop](https://marvelcdb.com/card/10029) over [Surveillance Team](https://marvelcdb.com/card/01064) because it can stay in play forever. Jubilee also has the high economy to afford a more expensive support. When 2 [Beat Cops](https://marvelcdb.com/card/10029) are in play, we can clear off [Shopping Spree](https://marvelcdb.com/card/47003) every turn.\r\n\r\nThe biggest key to this combo is [Chance Encounter](https://marvelcdb.com/card/26034), which we can attach to [Shopping Spree](https://marvelcdb.com/card/47003) to grab [Nick Fury](https://marvelcdb.com/card/01084) every time we clear it. Being able to play the most flexible ally in the game almost every turn for draw power/threat removal/damage will give Jubilee's shopping a high payout and crush the villain.\r\n\r\n### _**Other notable cards:**_\r\n\r\n[Mutant Education](https://marvelcdb.com/card/37021) feels like its made for Jubilee. Jubilee's alter-ego action, Mall Rat, can only search the deck for [Shopping Spree](https://marvelcdb.com/card/47003). This means while the side scheme is in the discard pile, we can't recur it. [Mutant Education](https://marvelcdb.com/card/37021) constantly shuffles it back into the deck so that Mall Rat can immediately put it back into play.\r\n\r\n[Cell Phone](https://marvelcdb.com/card/47019) is an item card that's reusable and a good target for [Shopping Spree](https://marvelcdb.com/card/47003) after all our other items are already in play. Honestly, we don't even need the \"when defeated\" effect of [Shopping Spree](https://marvelcdb.com/card/47003) because [Nick Fury](https://marvelcdb.com/card/01084) is strong enough to carry the game, but [Cell Phone](https://marvelcdb.com/card/47019) is essentially a free card to play because of the amount of times we're clearing [Shopping Spree](https://marvelcdb.com/card/47003). This item is also much better in multiplayer to allow us to make basic activations out of turn.\r\n\r\n[Skilled Investigator](https://marvelcdb.com/card/04047) is a difficult card to navigate in this deck, but still worth it. Jubilee has multiple ways to clear side schemes in alter-ego, but [Skilled Investigator](https://marvelcdb.com/card/04047) is a hero response and only triggers when we're in hero form. It's important to always pay attention to sequencing to make sure we can trigger [Skilled Investigator](https://marvelcdb.com/card/04047) before flipping down and the [Beat Cops](https://marvelcdb.com/card/10029) will help heavily with that.\r\n\r\n### _**Jubilee & Nick Loves Side Schemes**_\r\n\r\nWe're running a total of 5 player side schemes and [One Way or Another](https://marvelcdb.com/card/22015) in this deck to have more side schemes available in case we don't have a reliable way to clear [Shopping Spree](https://marvelcdb.com/card/47003) early game. \"Cable Impersonator\" was my alternate deck name for this list.\r\n\r\n### _**Conclusion**_\r\n\r\nI was really excited to showcase this deck out for you guys, but unfortunately don't have access to Jubilee yet. Hopefully this deck runs as smoothly as I'm imagining and I would love to hear your feedback. Hope you enjoy this list!\r\n\r\nUpdate: After playing this deck, I have to say it is extremely difficult to pilot. The responses for alter-ego or hero form makes sequencing complex...but when everything clicks together the payout is definitely worth it :)",
	user_id: 34979,
	hero_code: "47001a",
	hero_name: "Jubilee",
	slots: {
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"04047": 1,
		"06031": 1,
		"10029": 3,
		"22015": 1,
		"26034": 3,
		"32020": 1,
		"32049": 1,
		"37021": 3,
		"40027": 1,
		"41016": 1,
		"43021": 1,
		"47002": 1,
		"47003": 1,
		"47004": 1,
		"47005": 1,
		"47006": 1,
		"47007a": 1,
		"47007b": 1,
		"47007c": 1,
		"47008a": 1,
		"47008b": 1,
		"47008c": 1,
		"47009": 1,
		"47010a": 1,
		"47010b": 1,
		"47010c": 1,
		"47013": 1,
		"47016": 1,
		"47019": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var magik_default = {
	id: 37117,
	name: "Devil May Scry!",
	date_creation: "2024-03-30T01:58:42+00:00",
	date_update: "2026-10-08T11:57:58+00:00",
	description_md: "",
	user_id: 8938,
	hero_code: "45030a",
	hero_name: "Magik",
	slots: {
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"09026": 1,
		"15019": 3,
		"21061": 1,
		"32011": 1,
		"32012": 1,
		"32017": 3,
		"32018": 2,
		"32019": 1,
		"32020": 1,
		"33013": 1,
		"33019": 1,
		"33020": 1,
		"36022": 1,
		"38011": 1,
		"38012": 1,
		"38018": 1,
		"38019": 1,
		"42016": 1,
		"45020": 1,
		"45031": 1,
		"45032": 1,
		"45033": 1,
		"45034": 1,
		"45035": 1,
		"45036": 1,
		"45037": 3,
		"45038": 2,
		"45039": 2,
		"45040": 2,
		"45048": 1,
		"45050": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var magneto_default = {
	id: 43978,
	name: "Magneto Was Right [GMW Expert Campaign]",
	date_creation: "2024-11-16T00:50:02+00:00",
	date_update: "2026-10-03T13:43:45+00:00",
	description_md: "## **Magneto Was Right**\r\n\r\n### **[Deck showcase versus Ronan (Expert)](https://youtu.be/Adpu-jTchog)**\r\n\r\n### **[Galaxy's Most Wanted Expert Campaign Playthrough](https://www.youtube.com/playlist?list=PLd1L46Smijx2HVQb_7qyuQjvUTAoEeKs1)**\r\n\r\n### **[Marvel Champions HQ showcasing this deck against Red Skull](https://www.youtube.com/watch?v=uAuU7JlFUzE&ab_channel=MarvelChampionsHQ)**\r\n\r\n![Magneto Was Right](https://i.imgur.com/TAknsDv.png)\r\n\r\nWith this deck, Magneto is _always_ right. Knowledge is power and with the ability to predict the future, we can prevent what happened on Genosha from ever happening again. [Blindfold](https://marvelcdb.com/card/33014) and [Gambit](https://marvelcdb.com/card/48021) scry the encounter deck and [Global Logistics](https://marvelcdb.com/card/27043) sets us up for perfect player turns. Magneto is one of the best heroes to use [Global Logistics](https://marvelcdb.com/card/27043) on his own deck because of his hero ability, Magnetic Pull.\r\n\r\n## **_Max_ imizing Value**\r\n\r\n![Global Logistics Chart](https://i.imgur.com/H0zR6dF.png)\r\n\r\nMagnetic Pull is the perfect ability to set everything in motion since it’s extremely reliable and accessible. [Global Logistics](https://marvelcdb.com/card/27043) allows us to rearrange the top 4 cards of _any_ deck. This is usually more useful for manipulating the encounter deck (and we still will use it for that), but Magneto can utilize the top 4 cards in the player deck very effectively. In the above example, we rearrange the first 2 cards to be milled with Magnetic Pull. Discarding [Blindfold](https://marvelcdb.com/card/33014) and [Master of Magnetism](https://marvelcdb.com/card/49011) will proc [Magneto's Armor](https://marvelcdb.com/card/49004) and give him +1 THW/ATK/DEF until the end of the round since each resource icon was discarded. Magnetic Pull will hit [Master of Magnetism](https://marvelcdb.com/card/49011), a double resource with the Magnetic trait which gets added to our hand. [Legion](https://marvelcdb.com/card/45020) will discard the 3rd card to trigger the corresponding ability that we need for the turn, and [Avengers Mansion](https://marvelcdb.com/card/01091) will draw us the 4th card. In a single turn, [Global Logistics](https://marvelcdb.com/card/27043) can give us:\r\n\r\n• Boosts to whichever stat(s) we want\r\n\r\n• Control over [Legion](https://marvelcdb.com/card/45020)'s ability\r\n\r\n• Draw the 2 specific cards we want\r\n\r\nIt won't be this exact sequence every time, but being able to manipulate the top 4 cards of our deck amplifies the value of Magnetic Pull.\r\n\r\nThematically, it’s not out of character for Magneto to team up with [Nick Fury](https://marvelcdb.com/card/01084) and S.H.I.E.L.D. in order to accomplish his goals, even if it’s for a brief moment.\r\n\r\n![Magneto and Nick Fury](https://i.imgur.com/1AGrwYR.png)\r\n\r\n## **S.H.I.E.L.D.**\r\n\r\nThe cost to use [Global Logistics](https://marvelcdb.com/card/27043) is to exhaust a S.H.I.E.L.D. card we control. [Helicarrier](https://marvelcdb.com/card/01092) is our priority S.H.I.E.L.D. card to play because even if we don't use it for [Global Logistics](https://marvelcdb.com/card/27043), it's still a good card to have in play as a pseudo resource generator to reduce the cost of the next card we play by 1. As we get more built out, [Surveillance Team](https://marvelcdb.com/card/01064) becomes the main target for [Global Logistics](https://marvelcdb.com/card/27043) to exhaust but make sure to always keep at least 1 snoop counter on it to keep it in play. [Nick Fury](https://marvelcdb.com/card/01084) is also an option to exhaust for the cost of [Global Logistics](https://marvelcdb.com/card/27043) although it's not ideal because his basic activation is powerful and he only stays in play for 1 round.\r\n\r\n## **Building a Utopia**\r\n\r\nWe want to include X-Men allies to ready up with [Utopia](https://marvelcdb.com/card/33020) because [Magneto's Armor](https://marvelcdb.com/card/49004) powers up his basic stats. Every mutant ally in this deck is important to the cause! \r\n\r\n• Alter-ego access: One of the few checkmarks Magneto lacks in his hero kit is the ability to prevent threat and flip down safely in true solo (flipping in multiplayer is no issue with the increased breathing room in this mode). [Blindfold](https://marvelcdb.com/card/33014) and [Gambit](https://marvelcdb.com/card/48021) scry the encounter deck and predetermine the boost card for the villain's schemes and the encounter card dealt to make sure it's not another activation. [Dazzler](https://marvelcdb.com/card/37012) and [Professor X](https://marvelcdb.com/card/32019) confuse the villain (if they aren't stalwart) which gives Magneto more safety in flipping down.\r\n\r\n• Board control: [Legion](https://marvelcdb.com/card/45020) maximizes [Global Logistics](https://marvelcdb.com/card/27043), being able to guarantee 3 threat removal/3 damage per turn.\r\n\r\n• Flex spots: [Beak](https://marvelcdb.com/card/46020), [Forge](https://marvelcdb.com/card/36022), and [Triage](https://marvelcdb.com/card/45048) are cheap 2 cost X-Men allies that can trigger [Utopia](https://marvelcdb.com/card/33020) and have powerful abilities that synergize with X-Men. They have more general abilities and can be swapped with other cards, although I highly recommend sticking with X-Men allies for [Utopia](https://marvelcdb.com/card/33020).\r\n\r\n## **Justice & Survivor**\r\nThe main reason for choosing the justice aspect is because of Magneto's alter-ego ability, Survivor. Being able to put discarded cards back into the deck improves Magneto's consistently and reliability. We want to recur the most impactful cards in this deck over and over again. Tools from the yellow aspect and [Under Surveillance](https://marvelcdb.com/card/06031) give us the breathing room to flip down consistently.\r\n\r\n## **_The_ Honorary X-Men**\r\nConstantly battling with Xavier's ideals, Magneto is _the_ [Honorary X-Men](https://marvelcdb.com/card/33035). In this deck, [Honorary X-Men](https://marvelcdb.com/card/33035) gives Magneto the X-Men trait in alter-ego to trigger X-Men abilities on our identity like readies from [Utopia](https://marvelcdb.com/card/33020) and [Professor X](https://marvelcdb.com/card/32019), healing from [Triage](https://marvelcdb.com/card/45048) and resource generation from [The X-Jet](https://marvelcdb.com/card/32020). We will be in in alter-ego a lot so it's important to not feel restricted when playing these cards.\r\n\r\n## **Build Support** \r\n\r\nIn this list, [Build Support](https://marvelcdb.com/card/40027) is more important to grab [Helicarrier](https://marvelcdb.com/card/01092)/[Surveillance Team](https://marvelcdb.com/card/01064) so we can have a S.H.I.E.L.D. card in play for [Global Logistics](https://marvelcdb.com/card/27043). [Superpower Training](https://marvelcdb.com/card/40059) is very good for Magneto but not as important in this deck because we have easy access to Magneto's recursion with Survivor and [Asteroid M](https://marvelcdb.com/card/49002). Magnetic Pull will also help dig for Magneto's identity upgrades (since they are all Magnetic). You can definitely make the case to run both player side schemes. I personally don't because of deck space and the reasons I mentioned.\r\n\r\n## **Why No Digging Deeps?**\r\n\r\nMagnetic Pull can trigger [Digging Deep](https://marvelcdb.com/card/40060) when it's milled from the top of the deck. This has good synergy with Magneto but since we are running [Global Logistics](https://marvelcdb.com/card/27043) in this build, there are too many possibilities for dead cards if we end up with all these cards in hand. In addition to Magneto's identity specific cards like [Magnetic Missile](https://marvelcdb.com/card/49010) (when no minions are in play), our hand could get cluttered with unplayable cards (5 double resources, 2 [Wrapped in Metal](https://marvelcdb.com/card/49007), 2 [Magnetic Missile](https://marvelcdb.com/card/49010), along with 3 [Digging Deep](https://marvelcdb.com/card/40060) is our worst nightmare). [Digging Deep](https://marvelcdb.com/card/40060) also has a printed wild resource icon, which means it won't proc the ability of [Magneto's Armor](https://marvelcdb.com/card/49004) or [Legion](https://marvelcdb.com/card/45020). [White Fox](https://marvelcdb.com/card/40057) is also an option, but her statline and lack of the X-Men trait gives her more drawbacks than advantages in this build. These cards synergize with our [Global Logistics](https://marvelcdb.com/card/27043) combo, but the payoff is already there. It's not worth increasing that payoff at the cost of diluting the deck in the earlier phases of the game when we're trying to buildout. See [example gameplay with a Digging Deep deck](https://youtu.be/Uuvms0fpTvc) where I draw into [White Fox](https://marvelcdb.com/card/40057) every deck pass and am never able to proc her ability.\r\n\r\n## **Generation X**\r\nTapping into his youth, [Generation X](https://marvelcdb.com/card/47016) allows Magneto to play [Metal Shards](https://marvelcdb.com/card/49009) 3 times in a single turn. After playing 2, Magneto can thwart out [Generation X](https://marvelcdb.com/card/47016) with a single basic activation since he gets +1 THW with the side scheme's effect. After getting built out, Magneto can afford to play 3 [Metal Shards](https://marvelcdb.com/card/49009) in 1 turn even though he only has 2 printed copies in his hero kit. This 21 damage will blast through the villain with style. [Generation X](https://marvelcdb.com/card/47016) has a lot of versatility and can also help us get out of a dire situation early to mid game if we need Magneto's thwart event to remove attachments or attack event to get a tough status card.\r\n\r\n## **Conclusion**\r\nThis is the most reliable and powerful deck for Magneto that I could think of. In true solo against the more difficult scenarios, we scry the encounter deck more often to predict the villain’s turns but against easier scenarios or in multiplayer where there’s more breathing room for the player, we can pivot to manipulating the player deck to set up fun combos and massive turns!",
	user_id: 34979,
	hero_code: "49001a",
	hero_name: "Magneto",
	slots: {
		"01064": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"06031": 1,
		"22015": 1,
		"27043": 3,
		"32019": 1,
		"32020": 1,
		"33014": 1,
		"33020": 1,
		"33035": 1,
		"36022": 1,
		"37012": 1,
		"40027": 1,
		"45020": 1,
		"45048": 1,
		"46020": 1,
		"47016": 1,
		"48021": 1,
		"49002": 1,
		"49003": 1,
		"49004": 1,
		"49005": 1,
		"49006": 1,
		"49007": 2,
		"49008": 2,
		"49009": 2,
		"49010": 2,
		"49011": 2
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var nightcrawler_default = {
	id: 42268,
	name: "No Allies No Problem",
	date_creation: "2024-09-20T15:35:28+00:00",
	date_update: "2026-10-04T10:36:34+00:00",
	description_md: "### **No Allies No Problem**\r\n\r\n### **[Playthrough versus Expert Ronan](https://youtu.be/TxQscEJfPIQ?si=1paNnfLufsj0xQCS)**\r\n\r\n### **[Playthrough versus Expert Magneto](https://www.youtube.com/watch?v=9FtXGA5zXjs)**\r\n\r\nHave you ever wanted to play a game of Marvel Champions with no allies? To feel immersed in a solo adventure with your hero as the only hero? If so, Nightcrawler is the hero for you and this deck with no allies is powerful enough to defeat the likes of expert Magneto.\r\n\r\n### **Perfect Defense**\r\n\r\n\"Perfect Defense\" is an archetype in Marvel Champions where the hero can defend against villain attacks and prevent all damage. It was a very unique and fun way to play the game but was limited against the toughest scenarios because villains like Ronan the Accuser could swing for 9+ damage per attack and activate up to 3+ times per round. Nightcrawler is the king of Perfect Defense. With Bamf!, Kurt doesn't need to exhaust to defend which means he can defend at least 2 times every villain phase and even more with access to readies like Desperate Defense. Then by increasing his base defense with cards like Kurt's Cutlasses, Armored Vest, and the Defense Specialist upgrade (from clearing Specialized Training), Nightcrawler can get up to a defense stat of 6! Combined with Desperate Defense, Energy Barriers and cards that weren't included in this deck like the new Northstar ally or Defiance Nightcrawler can mitigate all damage from even the strongest villain attacks. \r\n\r\n### **Truest Solo**\r\n\r\nIn a true solo game with no allies, we need ways to defend for ourself, thwart schemes, and deal with minions. Nightcrawler’s got the defense part on lock, and his identity-specific can handle some thwarting/attacking, but it’s when we don’t have his events in hand where we lean into the readying protection gives us. What Doesn’t Kill Me for some healing plus a ready to attack or thwart and Repurpose helps us get more impact on our basic activations. Having the Prehensile Tail to generate a wild resource for events has really good synergy with What Doesn’t Kill Me, providing that physical resource requirement every time. In multiplayer Kurt can focus more on defending for the group and will have more breathing room to rely on the other players to thwart.\r\n\r\n### **Disclaimer**\r\nAllies are the strongest card type in the game and will general make any deck more powerful. To improve on this deck's strength, I recommend adding in:\r\n\r\n-Utopia\r\n\r\n-Forge\r\n\r\n-Professor X\r\n\r\n-Northstar\r\n\r\n-Triage\r\n\r\n-Polaris\r\n\r\n-Beak\r\n\r\nNo cards need to be taken out since Nightcrawler has the flexibility to tutor Bamfs! and react to different situations based on what's in hand. Allies will never be dead draws and the other protection cards in the deck keep his perfect defense engine running smooth. With so many upgrades/supports, our deck will be pretty thin late game.\r\n\r\nUpdate:\r\n\r\n+1 Defensive Conditioning\r\n\r\n+1 Innate Reflexes",
	user_id: 34979,
	hero_code: "48001a",
	hero_name: "Nightcrawler",
	slots: {
		"01081": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01092": 1,
		"05017": 3,
		"09015": 3,
		"09019": 1,
		"09020": 1,
		"10031": 1,
		"16017": 3,
		"27016": 3,
		"31016": 3,
		"32020": 1,
		"40027": 1,
		"40059": 1,
		"43021": 1,
		"43027": 1,
		"48002": 1,
		"48003": 1,
		"48004": 1,
		"48005": 1,
		"48006": 3,
		"48007": 2,
		"48008": 1,
		"48009": 2,
		"48010": 1,
		"48011": 2
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var black_panther_justice_default = {
	id: 49532,
	name: "Panther Tenacity (Expert Magneto 33 Damage in 1 Turn)",
	date_creation: "2025-05-02T13:19:49+00:00",
	date_update: "2026-10-10T04:20:13+00:00",
	description_md: "# **Panther Tenacity**\r\n\r\n### **_[Shuri vs Expert Magneto Playthrough](https://www.youtube.com/watch?v=n5L8-ko4i5A)_**\r\n\r\nThis is a custom deck request by one of my channel members, alexisyaghil3136. He wanted me to craft a Shuri deck that maximizes her basic activations to trigger her hero response without using Repurpose since he's not a big fan of that card so that's what this deck is all about. Huge shoutouts to Alexis for his support and for allowing me to share this deck publicly because I'm really excited for it :)\r\n\r\n### **_Tenacity & Ready to Rumble_**\r\n\r\nThis list is designed to utilize Shuri's hero ability more often to trigger the special on Black Panther upgrades. One of the cards we'll be using to do that is Ready to Rumble which synergizes perfectly with Shuri. Her alter-ego ability: Inventor lets us grab a Black Panther upgrade from the deck and play it for 2 cost cheaper, but the cost to use this powerful ability is getting exhausted. This stunts Shuri the turns she uses it because she won't be able to use a basic activation and trigger the Black Panther upgrade's special the turn that it's tutored by Inventor. Ready to Rumble is the perfect card to allow Shuri to immediately ready back up when flipping to hero form, then use her basic activation and get full value from that Black Panther upgrade right away. Tenacity is expensive for what it does, but with Shuri's high economy and her need for more activations, Tenacity can serve as a powerful on-demand ready.\r\n\r\n### **_Why Justice?_**\r\n\r\nInstead of using Stick-to-Itiveness from the 'Pool aspect or What Doesn't Kill Me from protection for our readies, Ready to Rumble requires that Shuri flip up from alter-ego...and being in alter-ego is great because Shuri has the best healing card in the game in Queen Ramonda (sorry Aunt May) and one of the best draw engines in The Elephant's Trunk. Both of these powerful supports are alter-ego actions and cannot be used in hero form. Playing in justice gives us access to Under Surveillance to increase the threat threshold on the main scheme and Sonic Rifles to confuse the villain (Sonic Rifles also synergize really well with Shuri because its a tech upgrade she can grab with Inventor). In addition to this, we want to capitalize on that powerful Genius trait and lean into Ingenuity and Moon Girl which can only played in alter-ego for Shuri. Playing in Justice allows Shuri to flip down safely more often which increases the consistency of all of the powerful alter-ego only cards in this deck.\r\n\r\n### **_Mental, Physical, and Wild Resources_**\r\n\r\nEvery card in this deck but 9 are either mental, physical, or wild resources to power up Moon Girl and Tenacity. We're playing Moon Girl every time we draw her to use her powerful ability and Tenacity gives us that extra push to ready right when we need it most. To maximize this, we excluded Okoye (energy resource) and the basic Energy resource since Shuri has Vibranium as a substitute.\r\n\r\n### **_So Much Confuses & Float Like a Butterfly_**\r\n\r\nFlipping down every turn to capitalize on the power of Ready to Rumble/The Elephant's Trunk/Queen Ramonda/ is crucial so we have 5 cards in this list that can confuse enemies (Kimoyo Beads, Professor X, Sonic Rifle x3). Kimoyo Beads are easy to recur with Aja Adanna and Sonic Rifles have 2 uses per rifle. With so many different ways to confuse enemies, Float Like a Butterfly is an obvious choice to increase burst damage (one of Shuri's weaknesses) while synergizing with her multiple instances of damage since Panther Claws and Vibranium Suit count as attacks.\r\n\r\n### **_Dora Milaje & The Elephant's Trunk_**\r\n\r\nThe Dora Milaje are here to fuel The Elephant's Trunk. Without the Dora Milaje support and the Wakandan allies, the only exhaustible targets in Shuri's kit are Queen Ramonda and T'Challa, both of which have amazing effects that we want to use. The Dora Milaje package helps us get the full value out of The Elephant's Trunk and are powerful when they're in play together. Getting full value out of The Elephant's Trunk also makes Tenacity easier to afford.",
	user_id: 34979,
	hero_code: "51001a",
	hero_name: "Black Panther",
	slots: {
		"01084": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"01093": 2,
		"05018": 1,
		"06031": 1,
		"13018": 1,
		"13024": 2,
		"20015": 3,
		"21022": 2,
		"28018": 1,
		"29027": 1,
		"32019": 1,
		"33014": 1,
		"41017": 1,
		"51002": 1,
		"51003": 2,
		"51004": 2,
		"51005": 1,
		"51006": 2,
		"51007": 1,
		"51008": 1,
		"51009": 1,
		"51010": 1,
		"51011": 1,
		"51012": 1,
		"51013": 1,
		"51022": 1,
		"51023": 1,
		"51030": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var black_panther_protection_default = {
	id: 49281,
	name: "Shuri's Fury [Repurpose/Dora Milaje]",
	date_creation: "2025-04-26T17:20:47+00:00",
	date_update: "2026-10-06T16:35:27+00:00",
	description_md: "---\r\nMove over T'Challa, there's a new Black Panther in town!\r\n\r\nAs a self-proclaimed [Repurpose](/card/31016) connoisseur, I'm excited to share that Shuri is one of my absolute favorites with it across all 59 heroes.\r\n\r\nWith an alter-ego ability that fetches tech, setting up [Repurpose](/card/31016) has never been easier. And your readying really steps up a gear when [Okoye](/card/51024)'s special is triggered three times to give you 4 ATK before you even start to play any events.\r\n\r\nWith the ability to have 10 cards in hand when you start the turn in alter-ego form ([The Elephant's Trunk](/card/51007) + [Avengers Mansion](/card/01091)), it's not uncommon to get 3-4 readies and maybe an attack event if you're lucky.\r\n\r\nTo cut a long story short? Shuri's angry, and when you combine everything this deck can hit over 50 damage in a single turn while easily controlling the board all game.\r\n\r\n---\r\n\r\n**Overview:**\r\n\r\n- **Archetype:** Repurpose\r\n- **Difficulty:** Above Average \r\n- **Recommended Player Count:** 1-4\r\n- **Ideal Aspect Partner:** Any\r\n\r\n**Mulligan Targets:**\r\n- [The Elephant's Trunk](/card/51007)\r\n- [Ingenuity](/card/29027)\r\n- [Avengers Mansion](/card/01091)\r\n- [Dora Milaje](/card/51030)\r\n- [Okoye](/card/51024)\r\n- [Moon Girl](/card/28018)\r\n- [Aja-Adanna](/card/51009)\r\n\r\n---\r\n**Black Panther Upgrades**  \r\n\r\nThanks to Shuri's alter-ego ability, you can guarantee getting your best Black Panther upgrade on Turn 1 - and it's [Panther Claws](/card/51011) for amazing damage. [Vibranium Suit](/card/51013) is good and should be considered during a game but, between the insanely good [Queen Ramonda](/card/51008), the excellent [What Doesn't Kill Me](/card/27016), and some classic [Energy Barrier](/card/05017)s, you're already invincible against most scenarios.\r\n\r\n(Note that you want to float between 7-9 health when possible to keep [What Doesn't Kill Me](/card/27016) online.)\r\n\r\nYou can generally keep [Panther Claws](/card/51011) until the last turn of the game and only then use its bigger discard effect for extra damage for the final blow. Unlike some Shuri decks, this build doesn't require a single other Black Panther upgrade to be played throughout the rest of the game (though the confuse from [Kimoyo Beads](/card/51010) might be especially helpful in solo play). Any that you do play, don't hesitate to use their bigger discard effect. The claws are all you truly need.\r\n\r\n**Your Backing Dancers**  \r\n\r\nThe [Dora Milaje](/card/51030) and its trio of allies ([Okoye](/card/51024), [Ayo](/card/51023) and [Aneka](/card/51022)) are incredibly good, especially Okoye. But also don't hesitate to use them for card draw from [The Elephant's Trunk](/card/51007), which is probably our single best card. Card draw is GOOD and the Trunk just doesn't stop feeding them to you.\r\n\r\nEnjoy free [Spider-Byte](/card/52014)s (not to be confused with [Spider Bites](/card/51012)) and the power of [Moon Girl](/card/28018). But ultimately we want to take up as many of our ally slots with Dora Milaje allies in the long run and heal them up with the [Dora Milaje](/card/51030) and [Med Team](/card/01080).\r\n\r\n\r\n**A Purposeful Plan**  \r\n\r\nGenerally? Just enjoy readying with ample tech cards for [Repurpose](/card/31016) and plenty of money to play said tech! If you can, try to only use Repurpose when you have other readies in hand (especially a second Repurpose). But it is, of course, absolutely fine to simply use one alone for the purposes of tempo/board control. You can also hold onto a Repurpose for next turn, to try and combo it, if you're not under pressure.\r\n\r\nMy top tip? Don't forget to trigger a Black Panther upgrade every time you make a basic attack, thwart, or defense, as well as after playing her events. It sounds obvious but it's easily missed when you're juggling 10 cards, desperately memorizing 3 different temporary stat boosts and managing things like retaliate after attacking.\r\n\r\nSpeaking of basic defenses, between triggering either or both of [Panther Claws](/card/51011) and [Energy Barrier](/card/05017) in the villain's turn, [Change of Fortune](/card/48014) just makes too much sense. Especially in 3-4 player where minions are extremely common. Change of Fortune isn't a focus for the deck but, as long as you see two minions in a game, it's very valuable. Play it if you can, trigger it when you can, don't worry too much otherwise.\r\n\r\nAll you _really_ need to focus on is using her amazing hero and alter-ego abilities while also using and repurposing your tech!\r\n\r\n**Alter-Ego and Resource Resquirements**\r\n\r\nIt's worth noting that Shuri herself and this deck in particular really want to go alter-ego a lot. Her alter-ego ability and supports are just too good. In solo play, this might make a few scenarios a little difficult without a greater focus on the confuses from [Kimoyo Beads](/card/51010).\r\n\r\nBy using [The Elephant's Trunk](/card/51007) and your alter-ego hand size, you are more likely to have the right resources for both [What Doesn't Kill Me](/card/27016) and [Moon Girl](/card/28018). Generally, while not guaranteed (it's still a card game after all), you can usually play these cards just fine starting with 5 cards in hero form - [Moon Girl](/card/28018) is so good that she's actually still perfectly good with just 1 mental spent on her, and is _really good_ with just 2 out of 3. And it's even easier to find the right resources after the first deck pass and your deck is thinned out.\r\n\r\nHowever, something that is especially helpful in any form is the [Aja-Adanna](/card/51009) upgrade. We can use this to shuffle [Vibranium](/card/51006) back into our deck, giving us more money and more wilds to fulfill the needs of our cards. But we can also shuffle back our attack card if we're looking to end the game, or our [Kimoyo Beads](/card/51010) if we need those confuses in solo play.\r\n\r\n---\r\n\r\n**Alternative Cards**  \r\n\r\nOther cards you might include are [Heart of the Panther](/card/51025), [Build Support](/card/40027), [Specialized Training](/card/43021), [Indomitable](/card/01082), [Ready to Rumble](/card/32051) and [Nick Fury](/card/01084).\r\n\r\nDespite the deck name, [Nick Fury](/card/01084) isn't included for both the sake of variety plus we rarely need to chump block. \r\n\r\nThe readying from [Indomitable](/card/01082) is great. The thing is we will mostly only want to basic defend if we're trying to trigger [Change of Fortune](/card/48014). Leaning into defending more often means there's a very real possibility when, combined with using our [Energy Barrier](/card/05017)s and [Queen Ramonda](/card/51008), we'll stay too healthy for [What Doesn't Kill Me](/card/27016). What a problem to have...\r\n\r\n[Build Support](/card/40027) is amazing for finding [The Elephant's Trunk](/card/51007) or a [Med Team](/card/01080) and is probably the card I'm mostly likely to swap in for something. It's good - but so is everything else.\r\n\r\n[Specialized Training](/card/43021) is great but has ended up feeling excessive in some games and often gone unplayed. It is _really_ good to have its rewards but, on a turn without readies in hand, you can be forced to choose between the card draw here or your amazing alter-ego ability.\r\n\r\n[Heart of the Panther](/card/51025) is a great team-up card and with [Med Team](/card/01080) we could keep [T'Challa](/card/51002) around for most of the game. ...But our [Dora Milaje](/card/51030) allies are so valuable to our readying plan that they take up most of our ally limit, and we might prefer to heal them. Furthermore, the team-up card gains value as we play more Black Panther upgrades and we only _really_ need to play one with this deck. (HOWEVER, in multiplayer with the T'Challa hero you really should have this card!)\r\n\r\n[Ready to Rumble](/card/21022) is a great card for Shuri that didn't quite make it with all the cards I wanted for the Dora Milaje, tech for Repurpose, and readying for Repurpose combos. But 1-2 definitely works well here!.\r\n\r\n2x [The Power of Protection](/card/01079) is also a good option! It comes down to resources vs. options in hand (vs. deck space).\r\n\r\n[Plasma Pistol](/card/20022) might seem unappealing here but we've ended up playing it _every single game_ and getting great use out of it. With that said, both it and a copy of [Med Team](/card/01080) are the most cuttable cards here in my opinion. Perhaps [Change of Fortune](/card/48014) against low-minion villains in solo play.\r\n\r\nUltimately deck space is tight with so many good options. Feel free to tweak a couple of cards!\r\n\r\n---\r\n\r\n**Good luck and have fun!**\r\n\r\n---",
	user_id: 16053,
	hero_code: "51001a",
	hero_name: "Black Panther",
	slots: {
		"01080": 2,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"05017": 3,
		"09019": 1,
		"20022": 1,
		"27016": 3,
		"28018": 1,
		"29027": 1,
		"31016": 3,
		"48014": 1,
		"51002": 1,
		"51003": 2,
		"51004": 2,
		"51005": 1,
		"51006": 2,
		"51007": 1,
		"51008": 1,
		"51009": 1,
		"51010": 1,
		"51011": 1,
		"51012": 1,
		"51013": 1,
		"51022": 1,
		"51023": 1,
		"51024": 1,
		"51030": 1,
		"52014": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"protection\"}",
	tags: "solo, multiplayer"
};
var falcon_leadership_default = {
	id: 51319,
	name: "Cosmo the Flying Dog",
	date_creation: "2025-06-25T13:46:53+00:00",
	date_update: "2026-05-23T20:08:36+00:00",
	description_md: "# _**Cosmo the Flying Dog**_\r\n\r\nThis is a classic voltron deck with an aerial twist for Alexis' custom deckbuild request.\r\n\r\n### **[2 Handed Playthrough with Winter Soldier](https://youtu.be/sV_qwWe3LFY?si=oyH18jzv_ZBINop3)**\r\n\r\nCosmo naturally keeps herself alive with Falcon's hero ability to always know what card type to declare. All we have to do is buff her!\r\n\r\n• Honorary Avenger is the first step because this gives Cosmo the Avenger trait which is required for 2 of our other ally upgrades. Honorary Avenger also gives Cosmo +1 HP in case ping damage hits her.\r\n\r\n• Sky Cycle is the second step but it can only be equipped to an Avenger ally. Having a free ready every turn on an ally that doesn't take consequential damage is double value! This also gives Cosmo the Aerial trait to unlock Flight Squadron and Hugin & Munin for her.\r\n\r\n• Inspired is the third step to boost Cosmo's thwart and attack giving her versatility. She becomes an on-demand 4 thwart or 4 attack every turn with Inspired + Sky Cycle.\r\n\r\n• Sidearm is the fourth step to give Cosmo another +1 attack and ranged so we can avoid retaliate damage.\r\n\r\n• Laser Blaster is the fifth step to give Cosmo another +1 attack and overkill.\r\n\r\n• Power Gloves is the sixth step to ping damage off each time Cosmo activates. This will trigger at least twice per turn because Cosmo will be activating at least twice per turn with Sky Cycle. Can also only be equipped to an Avenger ally.\r\n\r\n### **How to Build Cosmo**\r\n\r\nVoltron decks are inconsistent by nature, especially in terms of survivability because the ally we're voltroning doesn't want to chump-block. Because of this, the other allies in this deck are expendable and relatively cheap. We have Make the Calls to recur advantage allies like Maria Hill, and Suit Up to find the specific ally upgrade we're looking for (Suit Up can only grab an upgrade that can be attached to the ally that's being tutored, so if we are looking for Sky Cycle or Power Gloves we need to select Stinger as the Avenger ally).\r\n\r\n### **Confusing the Villain**\r\n\r\nProfessor X doesn't really fit in his deck because he can't fly! But we need him to confuse the villain so that we can flip down and Suit Up when needed. Make the Call is a great way to recur Professor X to get that confuse.\r\n\r\n### **Aerial Lineup**\r\n\r\nWe have 6 aerial allies in the deck and with Flight Squadron we can have up to 4 at a time. The non-aerial allies are there to support Falcon early game, but once he's set up with Cosmo controlling the board we want to only have the aerial cards in play. Flight Squadron and Hugin & Munin can give Cosmo 2 additional readies on top of Sky Cycle.\r\n\r\n### **Cosmo Best Dog**\r\n\r\nWhen Cosmo is fully built out, she'll have 2 thwart and 4 attack. Each time she activates she can ping an additional damage with Power Gloves. With Sky Cycle she's dealing 10 damage every turn. Add in the ready from Flight Squadron and Hugin & Munin and Cosmo can deal 20 damage in a single turn!",
	user_id: 34979,
	hero_code: "53001a",
	hero_name: "Falcon",
	slots: {
		"01067": 1,
		"01071": 2,
		"01074": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01092": 1,
		"03025": 1,
		"04015": 1,
		"08023": 1,
		"12014": 1,
		"12017": 1,
		"17011": 1,
		"17019": 1,
		"17020": 1,
		"23035": 1,
		"29024": 1,
		"32019": 1,
		"40016": 1,
		"40027": 1,
		"42020": 1,
		"42022": 2,
		"45017": 2,
		"53002": 1,
		"53003": 2,
		"53004": 2,
		"53005": 2,
		"53006": 1,
		"53007": 1,
		"53008": 1,
		"53009": 1,
		"53010": 1,
		"53011": 1,
		"53012": 1,
		"53013": 1,
		"53017": 1,
		"53020": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "solo, multiplayer, theme"
};
var falcon_pool_default = {
	id: 51168,
	name: "The Bird Is The Word!",
	date_creation: "2025-06-22T23:31:49+00:00",
	date_update: "2026-10-10T17:27:37+00:00",
	description_md: "<hr>\r\n\r\n**Think 10 resource cards is too many? Think you've accidentally stumbled onto a surprise Bishop deck? Huh. I guess you haven't heard...**\r\n\r\n_**...THE BIRD IS THE WORD!**_\r\n\r\n<hr>\r\n\r\n<img src=\"https://media1.tenor.com/m/Fb7SmCG4DJsAAAAC/family-guy-peter-griffin.gif\" alt=\"Have you heard?\">\r\n\r\n<hr>\r\n\r\n\r\n...No, really, stay with me here.\r\n\r\n[Redwing](/card/53002), our **BIRD** ally, is the **ULTIMATE** resource sink!\r\n\r\nWe can play [Redwing](/card/53002), exhaust him with his ability that also brings him back to our hand, then play him again, then use his ability again, and so on forever until we run out of resource cards.\r\n\r\nEffectively, as long as [Redwing](/card/53002) is in play at the start of our turn, we can turn a hand of 5 resource cards into 4+ repeat plays of Redwing. And we can guarantee getting Redwing on Turn 1 thanks to our alter-ego ability, Birds Of A Feather (discarding a card to find a bird card).\r\n\r\nIn short, we basically have an infinite-use resource sink for the entire game, from the start of the game, that triggers our hero ability every time. And by having this guaranteed infinite resource sink, we can go resource-crazy and turbo-charge Falcon. Mass [Redwing](/card/53002) recursion here is actually just a backup plan if we draw too many resource cards - but it's quite glorious.\r\n\r\n_**And that's the deck.**_\r\n\r\n...\r\n\r\n...Wait, you want more? Fine. **BUT MAKE SURE YOU GRAB [REDWING](/card/53002) ON THE FIRST TURN.** Trust me. You _will_ draw into a million resource cards 1-2 times per deck pass. The bird fixes everything.\r\n\r\n(Redwing does more with his ability based on the average boost icons in the scenario, so tends to do better against harder scenarios, but thanks to simply playing him triggering our hero ability and the tools below, we can usually set up a few good encounter cards for him to discard if we do end up needing to play him repeatedly!)\r\n\r\nSo in other news, Freddie Mercury famously sung the question: who wants to live forever? And the answer is obviously bestest doggo [Cosmo](/card/17020). Since you can see the top of the encounter deck, Cosmo has a 100% hit rate. No consequential damage for him ever. Use him to fish for the correct boost icons you need. _Who's a good boy?_\r\n\r\nOf course, we don't need to be in 'Pool to do any of this so far, although the triple resources like [Self Confidence](/card/44025) help him play his many amazing cards. But what is 'Pool to a Falcon? Well, it's more like a bird bath. And it also has [War](/card/44058).\r\n\r\nThanks to our eagle eyes, we can always see the top card of the encounter deck for [War](/card/44058). See a zero-boost icon card that you really don't want for [Battlefield Awareness](/card/53010) or [Redwing](/card/53002)? With War you can turn it to your advantage!\r\n\r\nAnd again I ask you, have you heard the word? --That's right. [Redwing](/card/53002) is BACK and our favorite bird boy is bringing us a beautiful bonus. By using his ability to return him to our hand, [Rock, Paper, Scissors](/card/44056) always has a wild resource for almost guaranteed card draw on the cheap.\r\n\r\nAnd, y'know, bringing the bird back fulfills half of the aerial cards [Cannonball](/card/42020) needs to make like [Cosmo](/card/17020) and live forever. Too many allies on the board/in hand now? C'mon just spend the ones in hand on playing [Redwing](/card/53002) again or something.\r\n\r\n_**And that's the deck.**_\r\n\r\n...\r\n\r\n...Wait. You want ANOTHER reason for us to run 'Pool?!\r\n\r\n_\"Ooh nooo, Dreadpool, he's sooo scary :(\"_\r\n\r\nWell buckle in because thanks to a tip from [HeroicSkeleton](https://marvelcdb.com/decklists/find?author=HeroicSkeleton) (check out their decks!) we can make 'Pool's psuedo-nemesis set disappear.\r\n\r\nEnter [Aerial Recon](/card/53009). A most excellent card which lets us deal a player an encounter card in exchange for blocking one later.\r\n\r\n**Step 1:** We deal someone an encounter card with [Aerial Recon](/card/53009)'s **Hero Action** (probably ourselves so our buddies at the table don't make sad faces at us)\r\n\r\n**Step 2:** Someone defeats Dreadpool in any manner they like.\r\n\r\n**Step 3:** Dreadpool's \"**When Defeated**\" ability tries to resolve. _'Deal Dreadpool to the player who defeated him as a facedown encounter card.'_\r\n\r\n**Step 4:** We trigger [Aerial Recon](/card/53009)'s **Interrupt** (this part still works, even if it's exhausted) to block Dreadpool being dealt to the player by his **When Defeated** ability. It works because he's dealing himself as an encounter card, and that's just what Aerial Recon blocks.\r\n\r\nAnd just like that, with a little Falcon Magic the \"Crisis of Infinite Deadpools\" is turned into the \"Mild Nuisance of One Deadpool\". Pretty cool.\r\n\r\n_**And that IS the deck.**_\r\n\r\n<hr>\r\n\r\nThis deck began on my quest to make it easier to play more of Falcon's amazing cards because I just kept on getting stuck with hands where I wanted to play every single card. And this deck says \"go ahead, play everything with all this money - and take this bird with you!\" And it worked great. I hope you like it as much as I have!\r\n\r\n<hr>",
	user_id: 16053,
	hero_code: "53001a",
	hero_name: "Falcon",
	slots: {
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"12024": 1,
		"13024": 1,
		"17020": 1,
		"29024": 1,
		"32019": 1,
		"42020": 1,
		"42022": 3,
		"42023": 1,
		"44018": 1,
		"44020": 1,
		"44025": 1,
		"44026": 1,
		"44027": 1,
		"44029": 1,
		"44048": 1,
		"44056": 1,
		"44058": 1,
		"53002": 1,
		"53003": 2,
		"53004": 2,
		"53005": 2,
		"53006": 1,
		"53007": 1,
		"53008": 1,
		"53009": 1,
		"53010": 1,
		"53011": 1,
		"53012": 1,
		"53013": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"pool\"}",
	tags: ""
};
var maria_hill_justice_default = {
	id: 47248,
	name: "Stun Me All You Want (Expert Venom Goblin)",
	date_creation: "2025-03-02T14:55:32+00:00",
	date_update: "2026-10-09T10:10:49+00:00",
	description_md: "# **Stun Me All You Want**\r\n\r\nMaria doesn’t care about being stunned or taking retaliate damage. She never attacks throughout the course of a game and leaves the dirty work to someone else. She’s the only hero who can be in alter-ego and still deal 30+ damage in a single turn.\r\n\r\nExample playthroughs being stunned and still able to OTK villain's stage III:\r\n\r\n**[Maria vs Agents of S.H.I.E.L.D. Expert Campaign](https://www.youtube.com/playlist?list=PLd1L46Smijx2N3J3t_HCdsVk_wYZ12bjI)\r\n**\r\n\r\n**[Maria vs Expert Venom Goblin (modified deck +3 Stealth Strikes)](https://youtu.be/80jlEECfpBw?si=wZbSC8AnE-RBHupE)\r\n**\r\n## Why So Many Cards?\r\nNo other hero can run 5 resource cards and 6 zero-cost events. That’s 11 cards that are useless if they’re drawn together after mulligans. But Maria Hill is a unicorn because of her alter-ego ability which can grab an expensive S.H.I.E.L.D. support to be a target for those cards. That being said, it’s still risky to run 3 Global Logistics together with 3 Meditations so increasing the deck size reduces the chance we draw dead hands with only those cards. Maria also thins her deck like crazy late game after playing her 17 upgrades/supports, so this also improves our late game by not decking out every 3 turns.\r\n\r\n## Mulligan\r\nMaria Hill has one of the most unique mulligan strategies of any hero. We just want resources. Since she’s able to tutor a S.H.I.E.L.D. support with her alter-ego ability, we don’t have to worry about getting stuck with a hand of 3 resource cards and 3 Meditations. Aggressively dig for resource cards for a big early start and pivot between playing Meditation if you mulligan into a 6 cost S.H.I.E.L.D. support/3 cost ally, or using her exhaust for her alter-ego action to search for a S.H.I.E.L.D. support.\r\n\r\n## Scrying\r\nKnowledge is everything for S.H.I.E.L.D. agents and Maria doesn’t want to go into a situation without knowing what her opponent is going to do. In order to not get Caught Off Guard early on or to survive staying in alter-ego, we recruited allies that can manipulate the encounter deck in Gambit, Blindfold, Wiccan and allies that can confuse in Professor X, Dazzler, Eros, making them all honorary S.H.I.E.L.D. agents with Maria’s hero ability. Combining them with Global Logistics keeps the encounter deck on lock so we can set up safely.\r\n\r\n## 30+ Damage OTK\r\nI’m a “Timmy” player at heart so i gotta have a way to do big burst damage. The way to do that with Maria is with The Iliad which as an action can deal 5 damage to an enemy. Throughout the course of a game, we move all-purpose counters to The Iliad to build it up and get Agent 13 on the table with 3x Command Teams and Field Agents. Agent 13 can ready up a S.H.I.E.L.D. support (like The Iliad) when she thwarts/attacks, and Command Teams can ready up Agent 13! This creates a powerful ready engine for The Iliad. On The Double can ready up The Iliad even more, or ready several Command Teams to ready Agent 13 and have her ready The Iliad. Field Agents may be needed to prevent Agent 13 from dying to consequential damage if you decide to ready her more than 3 times.",
	user_id: 34979,
	hero_code: "50001a",
	hero_name: "Maria Hill",
	slots: {
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"06031": 1,
		"08011": 1,
		"08012": 1,
		"08018": 1,
		"15011": 1,
		"22011": 1,
		"26036": 3,
		"27043": 3,
		"27044": 3,
		"27046": 1,
		"32019": 1,
		"33014": 1,
		"37012": 1,
		"48021": 1,
		"50002": 1,
		"50003": 2,
		"50004": 2,
		"50005": 3,
		"50006": 1,
		"50007": 2,
		"50008": 1,
		"50009": 1,
		"50010": 1,
		"50011": 1,
		"50016": 3,
		"50018": 1,
		"50019": 1,
		"50020": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var maria_hill_leadership_default = {
	id: 47008,
	name: "S.H.I.E.L.D. Recruitment Drive",
	date_creation: "2025-02-24T11:42:48+00:00",
	date_update: "2026-09-26T23:42:14+00:00",
	description_md: "![S.H.I.E.L.D. Needs You!](https://i.imgur.com/w49gYbS.png)\r\n\r\nJoin S.H.I.E.L.D. today and save humanity from threats foreign and domestic.\r\n\r\nAt the start of the game, use Maria Hill's Alter-Ego ability to start with [The Circe](/card/50017). Don't mulligan anything, but say goodbye to all of those cards unless you draw a double.\r\n\r\nThroughout the game, use Maria's _Reassignment_ ability to move counters from [Field Agent](/card/27044) and/or [Command Team](/card/23016) to [The Bellerophon](/card/50018), [The Circe](/card/50017), [The Iliad](/card/50009), and/or [The Pericles](/card/50020). Also use [Superpower Training](/card/40059) to get [S.H.I.E.L.D. Director](/card/50011) out as soon as possible. If you have to get it out first, just grab [Life Model Decoy](/card/50010); you never know when you might [need another Timmy](https://www.youtube.com/watch?v=wsGnYuQwsOI)! (I don't care if I already made this joke. It's funny right there).\r\n\r\nOnce you have [The Circe](/card/50017), you can play some pretty impressive allies:\r\n\r\n- [Agent 13](/card/27046) just does so much. Two [The Iliad](/card/50009), two [Helicarriers](/card/01092), or even more [Support Staff](/card/50008) are all great.\r\n\r\n- [Beast](/card/33011) lets you grab a resource, like [Special Funding](/card/50007), which you can use to generate even more counters on your stuff.\r\n\r\n- You're gonna defeat side schemes, aren't you? [Cable](/card/45011) lets you draw more cards for doing so.\r\n\r\n- [Dum Dum Dugan](/card/27047) hits like a truck. Or thwarts like... stealthy truck? Maybe I've lost the metaphor, but he's really expensive but FREEEEE with Circe, and you can exhaust all those supports you haven't used up yet to make him hit harder and stealthierer.\r\n\r\n- [Giant-Man](/card/12012) is a massive 4 THW, 4 ATK ally that can be kept healthy with [Field Agent](/card/27044) and [Regroup](/card/19032).\r\n\r\n- [Goliath](/card/04013) can swing out for an impressive 5 ATK, but only for the rest of the turn. With some [Command Teams](/card/23016) and [Field Agents](/card/27044), you can get a _lot_ of extra damage out of him.\r\n\r\n- [Havok](/card/36014) is going to hit pretty hard sometimes and in doing so, take a lot of damage. Use [Field Agent](/card/27044) to help keep him around a little longer.\r\n\r\n- [Nick Fury](/card/50002) lets you add a counter to your ships whenever he uses a basic power. If you use [Command Team](/card/23016) to ready him, he can help super-charge your counter reassignment. If you use [Field Agent](/card/27044), you can get a longer-lasting, more repeatable use of this ability. If you use both, well that's just the best of both worlds, isn't it?\r\n\r\n**Field Manual Misc.**\r\n\r\n- [Special Funding](/card/50007), [Reinforcements](/card/50005), and [S.H.I.E.L.D. Director](/card/50011) work on any S.H.I.E.L.D. support, not just ones with uses/counters. Don't forget that you can place counters on [Helicarrier](/card/01092)  if there's no other option and simply reassign them somewhere else later.\r\n\r\n- You must choose 3 non-Leadership S.H.I.E.L.D. supports for this deck and include all legal copies (1 if it's unique or one-per-deck, 3 otherwise), or simply have none. I'd like to go down to 2 copies of [Field Agent](/card/27044) if I could to fin in more [Regroup](/card/19032) or [Rapid Response](/card/08031).\r\n\r\n- [The Iliad](/card/50009) is the best ship overall. Lots of counters, lots of flexibility, looks really cool. [The Bellerophon](/card/50018) is also great for dealing with a swarm of enemies and/or tough tokens. [The Pericles](/card/50020) is great for confusing the villain, giving your allies a tough, or a high SCH minion a confuse as well. And what do you with that confuse? Flip down to Alter-Ego and go shopping for a new ship.",
	user_id: 5,
	hero_code: "50001a",
	hero_name: "Maria Hill",
	slots: {
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01092": 1,
		"04013": 1,
		"08031": 1,
		"12012": 1,
		"19032": 2,
		"23016": 2,
		"27044": 3,
		"27046": 1,
		"27047": 1,
		"33011": 1,
		"36014": 1,
		"40018": 1,
		"40027": 1,
		"40059": 1,
		"45011": 1,
		"50002": 1,
		"50003": 2,
		"50004": 2,
		"50005": 3,
		"50006": 1,
		"50007": 2,
		"50008": 1,
		"50009": 1,
		"50010": 1,
		"50011": 1,
		"50017": 1,
		"50018": 1,
		"50020": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var nick_fury_aggression_default = {
	id: 47451,
	name: "Ezekiel 25:17",
	date_creation: "2025-03-08T01:05:50+00:00",
	date_update: "2026-09-24T14:10:20+00:00",
	description_md: "__Ezekiel 25:17__\r\n\r\nI'm a huge fan of borrowing from different intellectual properties when a specific actor plays a role in both of them, and of course here the actor is Samuel L. Jackson who played our boy Nick Fury in the MCU and the gangster Jules Winnfield in Pulp Fiction!\r\n\r\nAfter playing Nick Fury a few times I realized I wanted to play him like I play Vision and stay in Stealth mode for most of the game and blast away with damage which doesn't come from an _Attack_!\r\n\r\nSee it in action <a href=https://youtu.be/MoNlk65AwNw>__here__</a> against Black Widow!\r\n\r\nNick will strike down upon foes ___\"with great vengeance and Fury-ous anger\"___ using several cards which deal damage but don't force a flip to Assault\r\n* [Bombs Away](/card/42029)\r\n* [Audacity](/card/21046)\r\n* [Sky-Destroyer](/card/50057)\r\n* [Tac Team](/card/01056)\r\n\r\nBut when you do want to go to Assault for a +3 attack, keep one of the following at hand to flip back to Stealth:\r\n* [Concentrated Fire](/card/50037)\r\n* [Covert Surveillance](/card/50038)\r\n\r\n\r\n<hr>\r\n\r\n__Side Schemes__\r\n\r\n* [Build Support](/card/40027) is here for [Fury's Flying Car](/card/50040) (it gives you ___AERIAL___ which you need to play [Bombs Away](/card/42029)) - but if you already have it in play, use it for [Sky-Destroyer](/card/50057)\r\n* [Keep Up the Pressure](/card/46018) is here for [Concentrated Fire](/card/50037) or [Spray Fire](/card/50039)\r\n* [Superpower Training](/card/40059) is here for [Fury's Watch](/card/50044) - but if you already have that in play use it for [Eyepatch Camera](/card/50043) or [EM Shield](/card/50042)\r\n\r\n<hr>\r\n\r\n__Pulp Fiction, 1994__\r\n\r\nThe path of the righteous man is beset on all sides by the<br>\r\nInequities of the selfish and the tyranny of evil men<br>\r\nBlessed is he who, in the name of charity and good will<br>\r\nshepherds the weak through the valley of darkness<br>\r\nfor he is truly his brother's keeper and the finder of lost children<br>\r\nAnd I will strike down upon thee with great vengeance and furious<br>\r\nAnger those who attempt to poison and destroy my brothers<br>\r\nAnd you will know<br>\r\nMy name is the Lord when I lay my vengeance upon thee<br>\r\n\r\n__Yes of course that's a real bible quote, but Quentin Tarantino rewrote it to sound more cinematic (I guess lol) for Pulp Fiction :)__",
	user_id: 14578,
	hero_code: "50034a",
	hero_name: "Nick Fury",
	slots: {
		"01055": 2,
		"01056": 3,
		"01057": 1,
		"01083": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01092": 1,
		"13018": 1,
		"13024": 2,
		"21046": 1,
		"27046": 1,
		"27055": 1,
		"40027": 1,
		"40059": 1,
		"42029": 3,
		"46018": 1,
		"50022": 1,
		"50023": 1,
		"50024": 1,
		"50035a": 1,
		"50036": 1,
		"50037": 2,
		"50038": 3,
		"50039": 2,
		"50040": 1,
		"50041": 1,
		"50042": 1,
		"50043": 1,
		"50044": 1,
		"50045": 1,
		"50046": 1,
		"50054": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"aggression\"}",
	tags: "solo, theme"
};
var nick_fury_justice_default = {
	id: 47480,
	name: "Threat Collector (Expert Venom Goblin)",
	date_creation: "2025-03-08T15:34:43+00:00",
	date_update: "2026-09-22T08:03:49+00:00",
	description_md: "### **[Playthrough vs Expert Venom Goblin](https://youtu.be/KlF3C6KM_Hw?si=1RG2LTvpvkZrQQQ9)**\r\n\r\n## Threat Collector\r\n\r\nNick Fury's kit revolves around having threat on his suit form upgrade (because its an additional cost to many of his cards like his Flying Car, Fury's Watch, Intelligence Analysis AND he can pop off for 25+ damage in a single turn if he has enough threat to throw back as damage) so this deck is all about collecting threat. Nick wants to be in Stealth Suit form when enemies scheme so he can add threat to his suit form upgrade. \r\n\r\n## Threat Mitigation\r\nIn order to not lose to threat, we have threat mitigation cards in Foiled!, Counterintelligence, and Eyepatch Camera. I originally tried playing Nick Fury with confuses but found that there was anti-synergy when enemies are confused because they won't scheme and Nick won't get extra threat on his suit form upgrade.\r\n\r\n## Allies\r\n\r\nWe don't need much allies in this deck because we don't need to chump-block because the villain doesn’t attack when Nick is in stealth suit form. The ally selection is very synergistic with what Nick wants to do:\r\n\r\n1. Agent Coulson: key ally recurring strong prep cards for us. I usually prioritize Eyepatch Camera or Intelligence Analysis.\r\n\r\n2. Blindfold: helps us scry the encounter deck to give the villain low boost cards to scheme for less. This is a great way to prevent the main scheme from advancing without using confuse statuses, reduce how much threat gets added, and can add threat to our suit form upgrade.\r\n\r\n3. Gambit: his scrying does the same thing as Blindfold.\r\n\r\n4. Quake: can damage minions who scheme because we're constantly in stealth suit form.\r\n\r\n## Beat Cop\r\nBeat Cop is one of the most synergistic cards with Nick's kit--it collects threat just like what Nick wants to do and has a secondary effect that can damage minions without forcing Nick to switch to his assault suit form. \r\n\r\n## Player Side Schemes\r\nNick's economy can suffer when he doesn't have threat or before Fury's Watch is out. I found that he can clear side schemes more easily than paying straight up for expensive cards. Build Support usually targets Fury's Flying Car, Helicarrier, or Beat Cop. Superpower Training usually targets Eyepatch Camera or Fury's Watch.",
	user_id: 34979,
	hero_code: "50034a",
	hero_name: "Nick Fury",
	slots: {
		"01065": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"04047": 1,
		"06031": 1,
		"08011": 1,
		"08012": 1,
		"08017": 1,
		"08018": 1,
		"09038": 3,
		"10029": 2,
		"22015": 2,
		"33014": 1,
		"40027": 1,
		"40059": 1,
		"48021": 1,
		"50035a": 1,
		"50036": 1,
		"50037": 2,
		"50038": 3,
		"50039": 2,
		"50040": 1,
		"50041": 1,
		"50042": 1,
		"50043": 1,
		"50044": 1,
		"50045": 1,
		"50046": 1,
		"50050": 1,
		"50058": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var silk_justice_default = {
	id: 49367,
	name: "Daring Lime's: Smooth as Silk",
	date_creation: "2025-04-28T05:18:11+00:00",
	date_update: "2026-10-04T14:47:03+00:00",
	description_md: "<div style=\"border: 3px solid #ff4d4d; padding: 10px; border-radius: 10px; background-color: #fff0f0;\">\r\n  <b>Playstyle:</b> Tempo<br>\r\n  <b>Player Count:</b> 1-2 players<br>\r\n  <b>Power:</b> Beyond Omega Level<br>\r\n  <b>Difficulty To Pilot:</b> Extreme<br>\r\n</div>\r\n\r\n\r\n---\r\n\r\nSilk is a brand new addition to the ***WEB-WARRIOR*** roster. I played her enough to figure out a great deck build for her that is thematic and highlights her strength. So I wanted to share it with all of you so that your games can be *Smooth as Silk* too! Get ready to [Swinging Silk Kick](/card/52003) your way to victory along with the help of your ***WEB-WARRIOR*** friends!\r\n\r\n---\r\n\r\n<img src=\"https://i.imgur.com/KlaQvXf.png\" alt=\"Spider-Army\" style=\"width:100%;\" />\r\n\r\n---\r\n\r\n### ***Smooth Sailing***\r\n\r\nFor Silk's kit to run smoothly, she needs to have a constant stream of cards tucking under her identity. In the mid to late game, this isn't an issue, especially with the help of [Spider Reflexes](/card/52012). But in the early game, it can be difficult to set up your upgrades, deal with the board state,  and get tucked cards. This deck solves that problem with [One Way or Another](/card/22015) and [Face the Past](/card/49022). These cards feel tailor made to Silk! Not only do they give you massive card draw, allowing you to set up your board, they also let you tuck the side scheme or minion after you defeat it! Making it even more valuable than normal. Combine that with [Skilled Investigator](/card/04047) and [Clear the Area](/card/04049) and you're off to the races! \r\n\r\n---\r\n\r\n### ***A Silky Smooth Finish***\r\n\r\nAfter speed running your early game, and controlling the board with your allies and upgrades, you'll be ready to take out the villain in a most glorious fashion! Make sure to start storing the villain's cards under Silk as you prepare for the final push. You'll need them to get max value out of your cards. There are 3 key cards to be aware of. \r\n\r\n1. [Swinging Silk Kick](/card/52003) - 9 Damage with overkill when you discard a card from the villain's encounter set.\r\n2. [Spider Claws](/card/52011) - 6 basic ATK with piercing if you can manage all four cards to be of the right kind (2-3 cards will do just fine though).\r\n3. [Ghost-Spider](/card/27048) - Searches your [Swinging Silk Kick](/card/52003) and draws you a card from [Web of Life and Destiny](/card/30023).\r\n\r\nWith these three cards combined you'll easily play 2-3 [Swinging Silk Kick](/card/52003)s in one turn and have a strong basic attack with piercing. This is enough to take out a whole stage of the villain no problem. Especially when you factor in your other allies and readies that you have available.\r\n\r\n---\r\nThis link will take you to an updated list that is built purely to achieve maximum power. I'll update this as the card pool expands. https://marvelcdb.com/deck/view/947216\r\n---\r\n### ***Other Card Considerations***\r\n\r\n - [Moon Girl](/card/28018) - She is extremely powerful. Switching [Spider-Woman](/card/27041) for [Moon Girl](/card/28018) would make the deck more powerful. This deck just already crushes the villains, so the extra power isn't necessary and I wanted some variety so I didn't include it.\r\n\r\n - [Otto Octavius](/card/31022) - In hindsight I wish I had included this card. I like his ability to ready up [Ingenuity](/card/29027) and Silk's upgrades.\r\n\r\n---\r\n\r\nI hope you enjoy playing Silk as much as I have! This deck is a blast to play. Keep your eye out for a review and guide for Silk on my channel. I've been having so much fun with her that I plan on making plenty of informative videos to share with you all.\r\n\r\n<img src=\"https://i.imgur.com/v89G5lR.png\"  style=\"width:100%;\" />",
	user_id: 38537,
	hero_code: "52001a",
	hero_name: "Silk",
	slots: {
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"04047": 1,
		"04049": 2,
		"06031": 1,
		"12024": 1,
		"13024": 2,
		"22015": 2,
		"27018": 1,
		"27023": 1,
		"27041": 1,
		"27048": 1,
		"27049": 1,
		"29027": 1,
		"30021": 1,
		"32019": 1,
		"49022": 1,
		"52002": 2,
		"52003": 3,
		"52004": 2,
		"52005": 1,
		"52006": 1,
		"52007": 1,
		"52008": 1,
		"52009": 1,
		"52010": 1,
		"52011": 1,
		"52012": 1,
		"52021": 1,
		"52034": 2
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"justice\"}",
	tags: "solo, multiplayer, theme"
};
var silk_leadership_default = {
	id: 49979,
	name: "Web-Warrior Fanatic 2099 (EXPERT RONAN)",
	date_creation: "2025-05-14T15:03:41+00:00",
	date_update: "2026-09-30T22:44:03+00:00",
	description_md: "# **Web-Warrior Fanatic 2099**\r\n\r\n## **[SILK vs EXPERT RONAN Playthrough](https://www.youtube.com/watch?v=6mWhtaPDu7o&ab_channel=Web-WarriorFanatic)**\r\n\r\nThis deck is a part of a custom gameplay/deckbuild request from Zylokun, a fellow web-warrior fanatic. His challenge, \"A Spider's Nightmare\" requires that we take on the Sinister Six with a web-warrior hero ending the game with at least 3 web-warrior allies in play. Click **[here](https://www.youtube.com/watch?v=XH28RQJop60&ab_channel=Web-WarriorFanatic)** for the playthrough demonstration versus the Sinister Six showcasing Spider-Man 2099 Miguel O'Hara's web-warrior shenanigans.\r\n\r\n## _**Basically Cheating**_\r\n\r\nIf you don't like Doctor Strange because he's too strong, I wouldn't recommend this deck because it's basically cheating. Spider-Man 2099 is a crazy new card that can recur web-warrior allies and our main target in this deck is Madame Web. When she's played, Madame Web manipulates the encounter deck by X cards where X is equal to the number of web-warrior cards you have in play. Typically X = 3 with Madame Web herself, the Web of Life and Destiny, and Silk. Once Spider-Man 2099 is out, X will be at least 4. This lets us predetermine the villain's boost/encounter cards, then next turn Spider-Man 2099 uses his response to return Madame Web back to hand, we draw a card with the Web of Life Destiny and play her back down to predetermine all the encounter cards again. The moment these key pieces are in play, Silk controls the rest of the game. \r\n\r\n## _**Silky Synergy**_\r\n\r\nAny hero can include Madame Web/Spider-Man 2099 in their deck, so what makes Silk stand out? Cindy Moon gets extra benefit from scrying because of Silk Sense, her hero ability that allows her to tuck minions/side schemes she defeats. Silk Sense also allows Silk to tuck treacheries that she resolves (but only in hero form since it's her hero ability). With Madame Web every turn, we forcibly make sure that we only reveal treacheries in hero form, and deal ourselves encounter cards that are weak minions/side schemes to fuel Silk's tucked card engine. Silk's Eidetic Memory further synergizes with this because we can manipulate the encounter deck to make sure we get an encounter card from the same set as a card tucked under Silk (usually a weak minion) and keep dealing that minion to ourselves over and over again which not only neuters the villain but constantly fuels Silk Sense.\r\n\r\n## _**Stalwart Killer**_\r\n\r\nThis deck does not care about steady/stalwart and does not rely on statuses. With full control of the encounter deck, we can flip down to alter-ego safely every turn because Silk makes sure the boost card is low and makes sure the encounter card is not an Advance. \r\n\r\n## _**Allies Stay Forever & No Need to Chump-Block**_\r\n\r\nOften times we want to just tank the villain's attacks straight on and not block with allies since we can set a low boost card for the attack and easily heal back up with Albert Moon and the readying from Organic Webbing. This keeps our powerful web-warrior allies like Miguel O'Hara and Spider-Man Peter Parker in play essentially forever. When either of these allies would be defeated from consequential damage, use Spider-Man 2099's ability to \"heal\" them by returning them to hand. This will only happen once every few turns and Command Team/Peter Parker can ready up Miguel for him to activate again to return another web-warrior (Madame Web) to hand. Each time a web-warrior ally leaves play we draw with the Web of Life Destiny and get back resources to play them back down. Don't forget that Spider-Man 2099's ability can be used on himself!\r\n\r\n## _**Investigative Journalism**_\r\n\r\nSince the Spider-Man Peter Parker ally is essentially in play every turn,, Investigative Journalism is a reliable team-up card to cancel a scheme activation and further adds to helping Silk flip down safely. If the villain isn't stalwart, this confuses them on top of the cancel but that's just overkill.\r\n\r\n## _**The Triskelion**_\r\n\r\nThe max ally limit of 3 can often be can issue since Miguel O'Hara and Spider-Man Peter Parker are usually in play every turn so the Triskelion is a must to increase the ally limit and have 2 slots for allies like Madame Web to rotate in and out.\r\n\r\n## _**Suit Up & Moon Girl**_\r\n\r\nUsing Suit Up to tutor Moon Girl and Clarity of Purpose (a mental resource to pay for Moon Girl) is one of the strongest combos for genius traited heroes. Because of her card draw, Moon Girl is a 2 thwart/2 attack ally that is essentially free to play (she has a cost of 3 but can draw back 3 cards). She's 1 effective resource to play since you lose 1 physical card from your hand (Moon Girl herself). When you use Suit Up to play Moon Girl, she's basically 2 effective resources to play which still makes her the most efficient ally in the game. Suit Up works perfectly with Silk since it's an alter-ego action and Silk has incredible alter-ego access with this deck (because of Madame Web and Investigative Journalism) but there's even more synergy through Cindy Moon's alter-ego action where she can discard a tucked card to draw 2 more cards. This is even more card draw/resources to stack with Moon Girl.",
	user_id: 34979,
	hero_code: "52001a",
	hero_name: "Silk",
	slots: {
		"01067": 1,
		"01073": 1,
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"23016": 2,
		"27017": 1,
		"27018": 1,
		"27023": 1,
		"27048": 1,
		"27049": 1,
		"28018": 1,
		"29027": 1,
		"31022": 1,
		"31029": 1,
		"45017": 3,
		"52002": 2,
		"52003": 3,
		"52004": 2,
		"52005": 1,
		"52006": 1,
		"52007": 1,
		"52008": 1,
		"52009": 1,
		"52010": 1,
		"52011": 1,
		"52012": 1,
		"52021": 1,
		"52024": 1,
		"52032": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"leadership\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var winter_soldier_aggression_default = {
	id: 51222,
	name: "Bucky the Minion Slayer (Expert Ronan w/ video)",
	date_creation: "2025-06-23T12:54:12+00:00",
	date_update: "2026-10-09T16:24:04+00:00",
	description_md: "# _**Bucky the Minion Slayer**_\r\n\r\n### **[Winter Soldier vs Expert Ronan Playthrough](https://youtu.be/jbimRz6pe8o?si=dzO7wZYUnw76biQc)**\r\n\r\n### **[Winter Soldier vs Expert Magneto Playthrough](https://youtu.be/1QdIIl13hs4?si=T1jycqYqrMypRgMf)**\r\n\r\n### **[2 Handed Playthrough with Captain America vs Expert Venom Goblin](https://youtu.be/xSW8aDrVSNs?si=qjVJKDQjb6Xmqefq)**\r\n\r\n### **[2 Handed Playthrough with Falcon vs Expert Black Widow](https://youtu.be/sV_qwWe3LFY?si=oyH18jzv_ZBINop3)**\r\n\r\n<img src=\"https://i.imgur.com/iHW5rNh.png\"style=\"width:50%;\">\r\n\r\n\r\nWinter Soldier has one of the best precons in all of Marvel Champions, so this deck leans into what he already wants to do--slay minions. Bucky's hero ability, Lethal Protector, allows him to remove 2 threat from any scheme each time he defeats an enemy. This allows Bucky to easily control threat without even focusing on it as long as he's slaying minions.\r\n\r\n### **Summon Minions**\r\n\r\nSafe House #30 is one of the most reliable ways to summon minions. As an alter-ego action, we want to have plenty of confuses to be able to flip down to use it. Bucky already has built in confuses with Silent Infiltration, but adding in Psylocke and Professor X gives us even more. Angela is also in this deck to grab us a minion when we need it.\r\n\r\n### **Make $$$ from Minions**\r\n\r\nMinions give us money. We want to get as much value from the minions we summon as possible.\r\n\r\n• \"Bring it!\" draws a card for each minion engaged with you\r\n\r\n• Man on the Wall reduces the cost of the next card played for each minion engaged with you\r\n\r\n• Hall of Heroes gets a glory counter each time Bucky defeats a minion\r\n\r\n• Winter Mask can exhaust to draw a card when Bucky defeats a minion\r\n\r\n• Silent Infiltration can ready Bucky up and confuse an enemy when he defeats a minion\r\n\r\n### **Slay Minions**\r\n\r\nWith 7 attack events in his identity-specific kit (3x Metal Punch, 2x Electrical Discharge, 2x Arm Block) Bucky already has plenty of ways to slay minions. For even more consistency, this deck runs 2x Firepower, the Super-Soldiers team-up, and the Winter, Widow, Soldier, Spy team-up. We always want to have the opportunity to slay these minions when they're in play and the Cybernetic Arm works for all of these attack events. It's important to keep in mind that playing an attack event to defeat a minion will also trigger Lethal Protector, Winter Mask, and Silent Infiltration.\r\n\r\nEvents aside, Bucky also has his Winter Rifle, S.H.I.E.L.D. Sidearm, and Bambino to boost his basic attack activation. Use this to slay more minions.\r\n\r\n### **Best Teammate**\r\n\r\nTeam-up cards are getting better and better. Super-Soldiers can reliably be played since the Captain America ally usually stays in play for a long time with his tough status and 3 hit points. Winter, Widow, Soldier, Spy is an attack event that the Black Widow ally can tutor from the discard when she's played and it puts in Silent Infiltration. Usually team-up cards that rely on having unique allies in play are too luck dependent, but both of these team-up events are very reliable with these 2 allies and in Bucky’s kit. Cybernetic Arm can help pay for them and they will proc all of Bucky's minion slaying abilities since playing an attack event is considered making an attack. In my deck showcase against expert Ronan I was able to play both team-ups which is super fun!\r\n\r\n### **Player Side Schemes --> Winter Rifle**\r\n\r\nWinter Rifle is bonkers. Getting +2 attack on top of piercing and ranged makes it the priority target for Lock and Load and Superpower Training. \r\n\r\n### **Is Minion Slaying Viable?**\r\n\r\nLong ago, minion slaying was once considered a multiplayer archetype because focusing on minions and damage meant that other areas like thwarting and survivability would be lacking. This is no longer the case in 2025. Ronan the Accuser is a scenario that isn’t minion heavy and the minions that he has are all rough. This makes him the ultimate test for minion-oriented aggression decks in true solo.",
	user_id: 34979,
	hero_code: "54001a",
	hero_name: "Winter Soldier",
	slots: {
		"01084": 1,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"06017": 1,
		"18011": 1,
		"19030": 2,
		"32019": 1,
		"35013": 1,
		"35014": 1,
		"40019": 1,
		"40059": 1,
		"48021": 1,
		"50054": 1,
		"54002": 1,
		"54003": 1,
		"54004": 2,
		"54005": 3,
		"54006": 2,
		"54007": 1,
		"54008": 2,
		"54009": 1,
		"54010": 1,
		"54011": 1,
		"54012": 1,
		"54014": 2,
		"54018": 1,
		"54019": 1,
		"54020": 1,
		"54022": 1,
		"54023": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"aggression\"}",
	tags: "solo, multiplayer, theme, beginner"
};
var winter_soldier_pool_default = {
	id: 53541,
	name: "Jedi Soldier",
	date_creation: "2025-08-22T11:52:46+00:00",
	date_update: "2026-09-28T17:21:31+00:00",
	description_md: "## Jedi Soldier\r\nSo, I really just wanted to enjoy [Haymaker](/card/01087) again. The deck became more than [Haymaker](/card/01087), but 2 for 4 damage with Winter Soldier felt fun.\r\n\r\n## The Real Plan\r\nDo lots of damage. [Live Dangerously](/card/44024), pick up some [Laser Swords](/card/44055), and do lots of damage. If there's time to get a [Side Holster](/card/20021) so you can play the [Winter Rifle](/card/54011), do even more lots of damage.\r\n\r\n## The Core Set\r\nI didn't intend to make this limited in the collection (though if you remove [Side Holster](/card/20021) and not play Winter Rifle, it's only 4 packs required), but it was fun to bring [Haymaker](/card/01087) to help with damage. I mean, don't get me wrong, Winter Soldier doesn't need _MORE_ damage. All of his events are already _*Attack*_ events. but come on...who doesn't want _MORE_ damage.\r\n\r\n---\r\n### Sidebar\r\n\r\nNo sidebar this time. This deck was played at all player counts without changes. It's definitely the damage dealing role\r\n\r\n---\r\n### Check Out these Other Decks\r\nHere are some decks that can go along well with this deck.\r\n\r\n- [Falcon, the Ultimate Multiplayer Defender](https://marvelcdb.com/decklist/view/53068/falcon-the-ultimate-multiplayer-defender-2.0) by [Jacinto](https://marvelcdb.com/user/profile/45455/Jacinto)\r\n- [Manifold, Mani-times, Mani-happy teammates](https://marvelcdb.com/decklist/view/53163/manifold-mani-times-mani-happy-teammates-solo-version-1.0) by [Game Design Raccoon](https://marvelcdb.com/user/profile/31644/Game%2520Design%2520Raccoon)\r\n- [Stealth Mode Activate](https://marvelcdb.com/decklist/view/52528/stealth-mode-activate-1.0) by [Caldias](https://marvelcdb.com/user/profile/839/Caldias)",
	user_id: 28541,
	hero_code: "54001a",
	hero_name: "Winter Soldier",
	slots: {
		"01083": 1,
		"01084": 1,
		"01087": 3,
		"01088": 1,
		"01089": 1,
		"01090": 1,
		"01091": 1,
		"01092": 1,
		"20021": 2,
		"44014": 1,
		"44015": 1,
		"44018": 1,
		"44024": 1,
		"44025": 1,
		"44026": 1,
		"44027": 1,
		"44029": 1,
		"44030": 1,
		"44043": 1,
		"44054": 2,
		"44055": 1,
		"50058": 2,
		"54002": 1,
		"54003": 1,
		"54004": 2,
		"54005": 3,
		"54006": 2,
		"54007": 1,
		"54008": 2,
		"54009": 1,
		"54010": 1,
		"54011": 1
	},
	ignoreDeckLimitSlots: null,
	version: "1.0",
	meta: "{\"aspect\":\"pool\"}",
	tags: "solo, multiplayer"
};
// ../cards/src/playable/community-decks.ts
function loadFixtures() {
	try {
		return /* #__PURE__ */ Object.assign({
			"./fixtures/marvelcdb-decklist-10156.json": marvelcdb_decklist_10156_default,
			"./fixtures/marvelcdb-decklist-103.json": marvelcdb_decklist_103_default,
			"./fixtures/marvelcdb-decklist-10588.json": marvelcdb_decklist_10588_default,
			"./fixtures/marvelcdb-decklist-1081.json": marvelcdb_decklist_1081_default,
			"./fixtures/marvelcdb-decklist-10940.json": marvelcdb_decklist_10940_default,
			"./fixtures/marvelcdb-decklist-11130.json": marvelcdb_decklist_11130_default,
			"./fixtures/marvelcdb-decklist-11201.json": marvelcdb_decklist_11201_default,
			"./fixtures/marvelcdb-decklist-113.json": marvelcdb_decklist_113_default,
			"./fixtures/marvelcdb-decklist-11315.json": marvelcdb_decklist_11315_default,
			"./fixtures/marvelcdb-decklist-11340.json": marvelcdb_decklist_11340_default,
			"./fixtures/marvelcdb-decklist-12273.json": marvelcdb_decklist_12273_default,
			"./fixtures/marvelcdb-decklist-12837.json": marvelcdb_decklist_12837_default,
			"./fixtures/marvelcdb-decklist-13617.json": marvelcdb_decklist_13617_default,
			"./fixtures/marvelcdb-decklist-13649.json": marvelcdb_decklist_13649_default,
			"./fixtures/marvelcdb-decklist-13922.json": marvelcdb_decklist_13922_default,
			"./fixtures/marvelcdb-decklist-14191.json": marvelcdb_decklist_14191_default,
			"./fixtures/marvelcdb-decklist-15163.json": marvelcdb_decklist_15163_default,
			"./fixtures/marvelcdb-decklist-16623.json": marvelcdb_decklist_16623_default,
			"./fixtures/marvelcdb-decklist-1771.json": marvelcdb_decklist_1771_default,
			"./fixtures/marvelcdb-decklist-3314.json": marvelcdb_decklist_3314_default,
			"./fixtures/marvelcdb-decklist-449.json": marvelcdb_decklist_449_default,
			"./fixtures/marvelcdb-decklist-482.json": marvelcdb_decklist_482_default,
			"./fixtures/marvelcdb-decklist-5063.json": marvelcdb_decklist_5063_default,
			"./fixtures/marvelcdb-decklist-543.json": marvelcdb_decklist_543_default,
			"./fixtures/marvelcdb-decklist-577.json": marvelcdb_decklist_577_default,
			"./fixtures/marvelcdb-decklist-6252.json": marvelcdb_decklist_6252_default,
			"./fixtures/marvelcdb-decklist-6768.json": marvelcdb_decklist_6768_default,
			"./fixtures/marvelcdb-decklist-6898.json": marvelcdb_decklist_6898_default,
			"./fixtures/marvelcdb-decklist-7692.json": marvelcdb_decklist_7692_default,
			"../wave10/fixtures/decklists/hercules-aggression.json": hercules_aggression_default,
			"../wave10/fixtures/decklists/hulkling-leadership.json": hulkling_leadership_default,
			"../wave10/fixtures/decklists/tigra-protection.json": tigra_protection_default,
			"../wave10/fixtures/decklists/wonder-man-leadership.json": wonder_man_leadership_default,
			"../wave5/ironheart/fixtures/marvelcdb-decklist-38890.json": marvelcdb_decklist_38890_default,
			"../wave5/nova/fixtures/marvelcdb-decklist-19596.json": marvelcdb_decklist_19596_default,
			"../wave5/sm/ghost-spider/fixtures/marvelcdb-decklist-34283.json": marvelcdb_decklist_34283_default,
			"../wave5/sm/spider-man-morales/fixtures/marvelcdb-decklist-18164.json": marvelcdb_decklist_18164_default,
			"../wave5/spdr/fixtures/marvelcdb-decklist-22071.json": marvelcdb_decklist_22071_default,
			"../wave5/spiderham/fixtures/marvelcdb-decklist-20861.json": marvelcdb_decklist_20861_default,
			"../wave6/cyclops/cyclops/fixtures/marvelcdb-decklist-59368.json": marvelcdb_decklist_59368_default,
			"../wave6/gambit/gambit/fixtures/marvelcdb-decklist-67364.json": marvelcdb_decklist_67364_default,
			"../wave6/mut_gen/colossus/fixtures/marvelcdb-decklist-23121.json": marvelcdb_decklist_23121_default,
			"../wave6/mut_gen/shadowcat/fixtures/marvelcdb-decklist-23153.json": marvelcdb_decklist_23153_default,
			"../wave6/phoenix/phoenix/fixtures/marvelcdb-decklist-23099.json": marvelcdb_decklist_23099_default,
			"../wave6/rogue/rogue/fixtures/marvelcdb-decklist-30358.json": marvelcdb_decklist_30358_default,
			"../wave6/storm/storm/fixtures/marvelcdb-decklist-67363.json": marvelcdb_decklist_67363_default,
			"../wave6/wolv/wolverine/fixtures/marvelcdb-decklist-60381.json": marvelcdb_decklist_60381_default,
			"../wave7/fixtures/decklists/angel.json": angel_default,
			"../wave7/fixtures/decklists/cable.json": cable_default,
			"../wave7/fixtures/decklists/deadpool.json": deadpool_default,
			"../wave7/fixtures/decklists/domino.json": domino_default,
			"../wave7/fixtures/decklists/psylocke.json": psylocke_default,
			"../wave7/fixtures/decklists/x23.json": x23_default,
			"../wave8/fixtures/decklists/bishop.json": bishop_default,
			"../wave8/fixtures/decklists/doctor-strange-invoke-the-fourth-wall.json": doctor_strange_invoke_the_fourth_wall_default,
			"../wave8/fixtures/decklists/iceman.json": iceman_default,
			"../wave8/fixtures/decklists/jubilee.json": jubilee_default,
			"../wave8/fixtures/decklists/magik.json": magik_default,
			"../wave8/fixtures/decklists/magneto.json": magneto_default,
			"../wave8/fixtures/decklists/nightcrawler.json": nightcrawler_default,
			"../wave9/fixtures/decklists/black-panther-justice.json": black_panther_justice_default,
			"../wave9/fixtures/decklists/black-panther-protection.json": black_panther_protection_default,
			"../wave9/fixtures/decklists/falcon-leadership.json": falcon_leadership_default,
			"../wave9/fixtures/decklists/falcon-pool.json": falcon_pool_default,
			"../wave9/fixtures/decklists/maria-hill-justice.json": maria_hill_justice_default,
			"../wave9/fixtures/decklists/maria-hill-leadership.json": maria_hill_leadership_default,
			"../wave9/fixtures/decklists/nick-fury-aggression.json": nick_fury_aggression_default,
			"../wave9/fixtures/decklists/nick-fury-justice.json": nick_fury_justice_default,
			"../wave9/fixtures/decklists/silk-justice.json": silk_justice_default,
			"../wave9/fixtures/decklists/silk-leadership.json": silk_leadership_default,
			"../wave9/fixtures/decklists/winter-soldier-aggression.json": winter_soldier_aggression_default,
			"../wave9/fixtures/decklists/winter-soldier-pool.json": winter_soldier_pool_default
		});
	} catch {
		return {};
	}
}
var FIXTURES = loadFixtures();
/**
* MarvelCDB user id → the author's name as MarvelCDB shows it. Kept by hand (the public decklist JSON has only
* `user_id`) and never guessed: a name goes in when it has been read from the decklist's own page
* (`marvelcdb.com/decklist/view/<id>`, whose author link is `/user/profile/<user id>/<name>`). Every name below was
* read that way on 2026-10-10, or was recorded at fetch time by the wave 5 and wave 9 decklist tests, or was given by
* the owner (Brian-V, Web-Warrior Fanatic).
*/
var COMMUNITY_DECK_AUTHORS = {
	3: "ImpossibleGerman",
	5: "dr00",
	13: "KennedyHawk",
	34: "zachbunn",
	388: "Mag",
	706: "nungunz",
	720: "jamjams32",
	2326: "Brian-V",
	2504: "Remedy",
	3043: "oxthearsenal",
	3779: "NocturnalAnimal",
	4029: "KingOfRohan",
	6910: "IlEmperatore",
	7491: "L3w15 7",
	7644: "MegiDolaDyne",
	7708: "AxeUnknown",
	8757: "Saan",
	8938: "journeyman2",
	10006: "CVdantespeak",
	11440: "Man-is-Obsolete",
	12314: "Thrawn24",
	13437: "BananaBobert",
	14578: "SoloMarvelChampion",
	16017: "NelsonAllOver",
	16053: "VillainTheory",
	16103: "stilonxy",
	16663: "MiguelCantillo3",
	18463: "enzo",
	18564: "Raftman",
	19074: "JRise33",
	19903: "LeahLorenna",
	27264: "Doublejefferdy",
	28541: "andyr",
	34614: "Ademuruiken",
	34979: "Web-Warrior Fanatic",
	37731: "Tzars",
	38537: "Daring Lime",
	47191: "JuanMC",
	75879: "Juastin"
};
/** MarvelCDB decklist ids saved as fixtures that the game should not recommend. */
var NOT_RECOMMENDED = /* @__PURE__ */ new Set([]);
var communityDeckUrl = (marvelcdbId) => `https://marvelcdb.com/decklist/view/${marvelcdbId}`;
var text = (value) => typeof value === "string" ? value : "";
var isoDate = (value) => typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : null;
function build() {
	const decks = /* @__PURE__ */ new Map();
	const skipped = [];
	for (const fixture of Object.keys(FIXTURES).sort()) {
		const raw = FIXTURES[fixture];
		const marvelcdbId = raw?.["id"];
		if (!raw || typeof marvelcdbId !== "number" || NOT_RECOMMENDED.has(marvelcdbId) || decks.has(marvelcdbId)) continue;
		const result = parseMarvelCdbDeckJson(raw, PLAYABLE_CARDS);
		if (!result.ok) {
			skipped.push({
				fixture,
				heroCode: text(raw["hero_code"]) || null,
				problems: result.problems
			});
			continue;
		}
		const authorId = typeof raw["user_id"] === "number" ? raw["user_id"] : 0;
		const named = COMMUNITY_DECK_AUTHORS[authorId];
		decks.set(marvelcdbId, {
			marvelcdbId,
			name: (result.deckName ?? text(raw["name"])).trim(),
			heroName: result.heroName ?? text(raw["hero_name"]),
			identityCardId: result.contents.identityCardId,
			aspects: result.contents.aspects,
			author: named ?? `MarvelCDB user ${authorId}`,
			authorId,
			authorNamed: named !== void 0,
			url: communityDeckUrl(marvelcdbId),
			version: text(raw["version"]),
			publishedAt: isoDate(raw["date_creation"]),
			updatedAt: isoDate(raw["date_update"]),
			tags: text(raw["tags"]).split(",").map((tag) => tag.trim()).filter((tag) => tag.length > 0),
			description: text(raw["description_md"]),
			contents: result.contents,
			fixture
		});
	}
	return {
		decks: [...decks.values()].sort((a, b) => a.identityCardId.localeCompare(b.identityCardId) || a.marvelcdbId - b.marvelcdbId),
		skipped
	};
}
var built = null;
/** Every community deck, by hero (identity card id) and then MarvelCDB id. Parsed once, on first use. */
function communityDecks() {
	return (built ??= build()).decks;
}
// ../cards/src/campaigns/expert-helpers.ts
/**
* The four expert-campaign instructions every box prints in nearly the same words (docs/phase7-wave7.md §3.46): record
* remaining hit points after a win (capped at the base value), set them at the next setup, and the paid heal that
* lets a player restore their identity to full, which a defeated player must pay to rejoin (wave 6 §4.1 Q11). The
* heal's price is the box's: an acceleration token on the main scheme (`healToFull`), a facedown encounter card
* (`healWithFacedownCard`), threat on a scheme the box names (`healForThreat`) or a secret counter
* (`healRecForSecret`). The last two boxes (MC45, MC50) let a defeated player decline and sit the scenario out (owner
* decision, 2026-10-08): `rejoinOrSitOut` asks, before the scenario is set up, and the heal is then the price of the
* player who chose to rejoin.
*
* First used by `next_evol.ts`. `mut_gen.ts`, `mts.ts` and `mojo.ts` still carry their own copies of the same shapes
* and are not touched here.
*/
/** "Expert Campaign Only: Record each identity's remaining hit points in the campaign log." (capped at base, MC40 p. 7) */
function hpRecord$4(id, citation) {
	return {
		id,
		text: "Expert Campaign Only: Record each identity's remaining hit points in the campaign log.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "record",
			writes: [{
				field: "remainingHp",
				seat: "each",
				mode: "set",
				value: { kind: "remainingHitPointsCappedAtBase" }
			}]
		}
	};
}
/** "Expert Campaign Only: Set each player's hit points to their remaining hit point value recorded in the campaign log for the previous scenario." */
function hpSet$4(id, citation) {
	return {
		id,
		text: "Expert Campaign Only: Set each player's hit points to their remaining hit point value recorded in the campaign log for the previous scenario.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [forEachPlayer(eachPlayer, setRemainingHitPoints(campaignLogValue("remainingHp", { seat: thatPlayer }), identityOf(thatPlayer)))]
		}
	};
}
/**
* A seat that sat out a won scenario's Victory steps (eliminated, MC40 p. 7) gets no `hpRecord` write, so the record
* it had from an earlier scenario would survive and read as a live identity at the next setup's heal: the player
* would be offered "Decline" and start at the stale hit points instead of paying to rejoin. This sets that seat's
* record to 0 ("defeated"), the value every heal below reads as "must pay to rejoin". Put it in the definition's
* `everyNodeVictory`; `forEachSeat`'s `sittingOut` scope is empty when nobody sat out, so it is a no-op otherwise.
*/
function defeatedSeatRecordsZero(id, citation) {
	return {
		id,
		text: "Expert Campaign Only: A defeated player who does not participate in the Victory steps has no hit points to record, so their last record is cleared.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "forEachSeat",
				scope: "sittingOut",
				ops: [{
					kind: "setField",
					field: "remainingHp",
					seat: "self",
					value: {
						kind: "const",
						value: 0
					}
				}]
			}]
		}
	};
}
/**
* "Expert Campaign Only: Each player may place one acceleration token on the main scheme to heal their identity to its
* full hit point value." A defeated player rejoins only by paying (MC40 p. 7), so an identity whose recorded hit
* points are 0 (or none: a seat that sat out the Victory steps) is not offered "Decline".
*/
function healToFull$2(id, citation) {
	const place = [addAccelerationToken()];
	const healFull = heal(damageOn(identityOf(thatPlayer)), identityOf(thatPlayer));
	return {
		id,
		text: "Expert Campaign Only: Each player may place one acceleration token on the main scheme to heal their identity to its full hit point value.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [forEachPlayer(eachPlayer, ifThen(campaignLogAtLeast("remainingHp", 1, { seat: thatPlayer }), chooseOneBy(thatPlayer, option("Heal to full · +1 acceleration token", ...place, healFull), option("Decline", [])), [...place, healFull]))]
		}
	};
}
/**
* "Expert Campaign Only: Each player may deal themself 1 facedown encounter card to heal their identity to its full hit
* point value." Forced for a seat recorded at 0, as `healToFull`.
*/
function healWithFacedownCard$1(id, citation) {
	const deal = dealEncounterCard(thatPlayer);
	const healFull = heal(damageOn(identityOf(thatPlayer)), identityOf(thatPlayer));
	return {
		id,
		text: "Expert Campaign Only: Each player may deal themself 1 facedown encounter card to heal their identity to its full hit point value.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [forEachPlayer(eachPlayer, ifThen(campaignLogAtLeast("remainingHp", 1, { seat: thatPlayer }), chooseOneBy(thatPlayer, option("Heal to full · +1 facedown card", deal, healFull), option("Decline", [])), [deal, healFull]))]
		}
	};
}
/**
* "Expert Campaign Only: Each player may place 3 threat on the [MISSION] side scheme to heal their identity to its
* full hit point value." (MC45 pp. 12, 14, 16, 20; docs/phase7-wave8.md §2.16.) The price is `threat` on `scheme`,
* flat and once for each player who heals: with two players healing, the scheme gains twice the amount. `scheme` must
* be able to reach the card (the mission is in a closed area, and a ref that names the area reaches it). `schemeName`
* is how the printed sentence names the scheme.
*
* **A seat recorded at 0 or with no record** (it was defeated in a scenario its teammates won and sat out the Victory
* steps) is asked whether to rejoin, by `rejoinOrSitOut` before the scenario is set up, and pays here without being
* asked again if they did (`defeatedSeatRecordsZero` writes the 0, so an older record cannot survive). MC45 p. 20:
* "during the Setup instructions of the next scenario, the defeated
* player can rejoin their teammates by placing 3 threat on that scenario's [MISSION] side scheme to restore their
* identity to full hit points." Owner decision, 2026-10-08 (docs/phase7-wave8.md §4.1 row 72): the player may decline
* rather than being made to pay. "Can" in the print allows it; the print does not say what happens to a player who
* does not rejoin.
*
* **Interpretation (not printed, not an FFG ruling): a player who declines sits this scenario out and is asked again
* at the next one.** They leave the game before it is set up (`sitOut`) and are not one of its players (wave 9 Q66 =
* B), and the game goes on without them by the ordinary
* rules of player elimination (RRG 1.8 "Player Elimination", p. 34): the first player token and what it controls pass
* on, and if no player is left the game is lost, which the campaign's own loss rule then handles (MC45 p. 4, "they may
* reset the scenario and try again with no penalty"). Won without them, they again take no part in the Victory steps
* (p. 20), have no record, and are offered the rejoin at the following Setup. It is the smallest reversible reading;
* the alternative, that a player who declines is out for the rest of the campaign, has no support in the print
* either and could not be undone.
*/
function healForThreat(id, citation, threat, scheme, schemeName) {
	const pay = placeThreat(threat, scheme);
	const healFull = heal(damageOn(identityOf(thatPlayer)), identityOf(thatPlayer));
	return {
		id,
		text: `Expert Campaign Only: Each player may place ${threat} threat on the ${schemeName} to heal their identity to its full hit point value.`,
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [forEachPlayer(eachPlayer, ifThen(campaignLogAtLeast("remainingHp", 1, { seat: thatPlayer }), chooseOneBy(thatPlayer, option(`Heal to full · +${threat} threat`, pay, healFull), option("Decline", [])), [pay, healFull]))]
		}
	};
}
/**
* "Expert Campaign Only: Each player may place one secret counter on a Board Member environment to heal damage from their
* identity equal to their REC." (MC50 pp. 11, 13, 15, 19; docs/phase7-wave9.md section 3.78.) The price is one secret
* counter on a Board Member environment the player chooses, and the heal is the REC of the face their identity has in
* play (the alter-ego at Setup), not the full hit points of the other helpers: so a player at full is not offered a
* pointless price, but one who is damaged is. The counter can flip the environment at its threshold (3 in expert
* mode); the heal then still resolves unless that third flip lost the game.
*
* A seat recorded at 0 or with no record (defeated in a scenario its teammates won) is asked whether to rejoin or sit
* the scenario out by `rejoinOrSitOut`, before the scenario is set up (owner decision 2026-10-08 for MC45;
* docs/phase7-wave9.md section 4.1 Q14 = A and Q66 = B). A seat that rejoined pays here without being asked again: the
* same counter, healing the same REC, so it starts at its REC. With no Board Member environment in play there is
* nothing to pay on, so that seat sits out after all, late: the count of players drops, but what setup already placed
* for the old count stays.
*
* The caller chooses the window (Q13 = B: after mulligans, in printed order); the instruction is the default one here,
* as the other helpers are.
*/
function healRecForSecret(id, citation) {
	const boardMembers = query("environment", { trait: trait("BOARD MEMBER") });
	const identity = identityOf(thatPlayer);
	const rec = statOf(identity, "rec");
	const pay = (label) => option(label, { when: exists(boardMembers) }, chooseTarget("secretOn", boardMembers, { chooser: thatPlayer }), addCounters("secret", 1, chosen("secretOn")), heal(rec, identity));
	return {
		id,
		text: "Expert Campaign Only: Each player may place one secret counter on a Board Member environment to heal damage from their identity equal to their REC.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [forEachPlayer(eachPlayer, ifThen(campaignLogAtLeast("remainingHp", 1, { seat: thatPlayer }), chooseOneBy(thatPlayer, pay(HEAL_REC_LABEL), option("Decline", [])), ifThen(exists(boardMembers), [
				chooseTarget("secretOn", boardMembers, { chooser: thatPlayer }),
				addCounters("secret", 1, chosen("secretOn")),
				heal(rec, identity)
			], sitOut(thatPlayer))))]
		}
	};
}
/**
* The question a defeated player answers at the next scenario: rejoin, or sit this scenario out (MC45 p. 20 and MC50
* p. 6: "the defeated player can rejoin their teammates for the next scenario by following that scenario's Setup
* instructions for healing their identity"; that a player may decline is the owner's decision of 2026-10-08). Asked of
* each seat recorded at 0 or with no record, the seats `defeatedSeatRecordsZero` marks.
*
* **Asked before the scenario is set up** (the `beforeScenarioSetup` window), not where the heal is printed, because a
* player who sits out is not a player of that scenario (owner decision 66B, 2026-10-11, docs/phase7-wave9.md §4.1;
* an interpretation, there is no FFG ruling): the scenario is then set up for the players who play it, so its starting
* threat, hit points and every other per player value are theirs (RRG 1.8 "Per Player Icon", p. 32: "the number of
* players who started the scenario"). The price of rejoining is still paid where it is printed, by the box's heal
* instruction, which reads a seat recorded at 0 that is still in the game as one that chose to rejoin.
*
* `rejoinLabel` is the label of the rejoin answer, which names the price to come.
*/
function rejoinOrSitOut(id, citation, rejoinLabel) {
	return {
		id,
		text: "Expert Campaign Only: A defeated player can rejoin their teammates for this scenario by following its Setup instructions for healing their identity.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "inGame",
			window: "beforeScenarioSetup",
			effects: [forEachPlayer(eachPlayer, ifThen(not$1(campaignLogAtLeast("remainingHp", 1, { seat: thatPlayer })), chooseOneBy(thatPlayer, option(rejoinLabel, []), option(SIT_OUT_LABEL, sitOut(thatPlayer)))))]
		}
	};
}
/** The label of `healForThreat`'s rejoin answer for a price of `threat`. */
var rejoinForThreatLabel = (threat) => `${REJOIN_LABEL$2} · +${threat} threat`;
/** The labels of `healRecForSecret`'s offers (a defeated player's second answer is `SIT_OUT_LABEL`). */
var HEAL_REC_LABEL = "Heal REC · +1 secret counter";
var REJOIN_REC_LABEL = "Rejoin and heal REC · +1 secret counter";
/** The two answers of a defeated player at the next scenario's Setup (`healForThreat`). */
var REJOIN_LABEL$2 = "Rejoin at full";
var SIT_OUT_LABEL = "Sit this scenario out";
// ../cards/src/campaigns/aoa.ts
/**
* Age of Apocalypse (MC45): the eighth `CampaignDefinition`, and the first whose scenarios share one block of setup
* (`everyNodeSetup`) around a mission drawn at random.
*
* Source of truth: `docs/campaign-modes/markdown/mc45_age_of_apocalypse.md` (cited as "MC45 p. N": the campaign rules
* are p. 4, the mission area pp. 5-6, the five scenarios' Campaign Instructions pp. 8, 12, 14, 16 and 20, the expert
* rules p. 20, the log sheet p. 24) and `docs/phase7-wave8.md` §2.11 to §2.16, §3.43 to §3.46 and the §4.1 decisions
* Q20 to Q25. Every instruction carries the printed sentence it encodes; one the rulebook does not print as a bullet
* (a record, a set-aside step) says so in its text.
*
* ---------------------------------------------------------------------------------------------------------------
* MODELING
*
* - **The block** (MC45 pp. 8, 12, 14, 16, 20). Every scenario prints the same five Setup bullets, so they are
*   `everyNodeSetup`, cited to their first printing (p. 8). Scenario 5 changes the second bullet ("Reveal the Protect
*   the Professor [MISSION] side scheme"): the draw is gated on scenario 4 not being resolved and the fixed mission on
*   its being resolved, so each attempt's trace shows one of the two as skipped.
* - **The log's strike lists.** `missions` (the four rows of p. 24) and `overseers` (the five minions) are strike
*   lists over printed names. `currentMission` and `currentOverseer` hold this attempt's draw; they are working
*   fields (the sheet does not print them). A draw is `random` with `perAttempt` (§4.1 Q22 = B): a lost scenario that
*   is retried draws both again, from everything still unstruck. Only a Victory list strikes.
* - **Cards for the game.** Nothing of the five campaign sets is in a scenario's own sets except the four cards of
*   Age of Apocalypse, which are composed into the encounter deck. Everything else is set aside by id for the game
*   that needs it (`setAsideCards`, ownerless): the drawn mission's a face, the drawn Overseer, Mission Team, and the
*   mission row's own cards. One in-game instruction then creates the mission area and puts the three into play
*   (`missionSetup`); it names them as "the set-aside [MISSION] side scheme", "the set-aside [OVERSEER] minion" and
*   Mission Team, of which a game has one each.
* - **The four rows** (p. 24). Each has a Setup cell, resolved in the game the mission is drawn for, and after a win
*   its Defeated or Not Defeated cell, which also writes the row's result field. "Was defeated" reads the game's
*   defeat events by the mission's name (`cardsDefeated`): the card has flipped and left play by then. A mission that
*   is neither defeated nor failed when the game is won was not defeated.
* - **Carried rows.** Three cells last "for the rest of the campaign", so they are setup instructions of every later
*   scenario, gated on the result field: Desperate Measures is offered to each player (a `thisGame` grant, so the
*   card is in the shuffled deck and gone again after the game), Panicked Refugees is shuffled into each deck, North
*   American Sea Wall into the encounter deck. Each resolves before the ally search.
* - **Rewards** (an upgrade, a support, a campaign ally) are `campaign` grants with `deckSize: "maximumOnly"`: a
*   reward is not one of the 40 a deck needs and is one of the 50 it may hold (owner decision, 2026-10-08, §4.1 row
*   63, which supersedes the Q25 follow-up; MC45 p. 24 prints the first half, "That card does not count against your
*   minimum deck size", and is silent on the maximum). "Each player chooses" makes the pick required and "They may
*   include" makes the copy optional in the deck (owner decision, row 67; `inclusion: "optional"`). The aspect picks
*   offer every eligible card, a title the deck already holds included, and deck validation enforces the copy limit
*   (owner decision, row 68); the campaign allies are one card each, so a pick takes it for the table
*   (`excludeGranted`).
* - **Rules of the game.** The Mission Rules card has no record: its bullets are scenario rules of every node
*   (`CampaignNode.scenarioRuleSpecs`), and scenario 5 adds "Professor X cannot enter play during this game".
* - **Scenario 3** (p. 14; §4.1 Q21 = A): the Prelate on the reverse of the drawn Overseer is removed from the game
*   before the scenario's own setup reveals one.
* - **Scenario 5** (p. 20): Protect the Professor defeated wins the campaign. Won with it not defeated, the campaign
*   is lost (`endCampaign`). If the mission fails, its own text loses the game and the scenario is retried.
* - **Expert campaign** (p. 20): hit points recorded after scenarios 1 to 4 and set in 2 to 5; the heal costs 3 threat
*   on the mission. A seat with no record (defeated in a scenario the others won) either pays it to rejoin or sits
*   this scenario out and is asked again at the next (owner decision, 2026-10-08, row 72; what declining means is an
*   interpretation, see `healForThreat`). The ally search is narrowed to the hero's traits. This box prints no "lose
*   the campaign" for a lost game, so there is no `defeat` block: a game every player sat out of or was defeated in
*   is lost and retried (p. 4).
*
* ---------------------------------------------------------------------------------------------------------------
* NOT AUTHORED: nothing.
*/
/** MC45 p. 4, cards 164-165: the set every scenario shuffles into its encounter deck. Campaign only (§4.1 Q23). */
var AGE_OF_APOCALYPSE_SET = encounterSetId("age_of_apocalypse");
/** Mission Team and the rewards (171-176), the set the campaign allies are chosen from. */
var BASIC_CAMPAIGN_SET = encounterSetId("aoa_basic_campaign");
var OVERSEER = trait("OVERSEER");
var MISSION_TEAM = cardId("45171a");
/** Destiny, Blink, Morph and X-Man: "each campaign ally" (MC45 p. 24). */
var CAMPAIGN_ALLIES = [
	"45172",
	"45173",
	"45174",
	"45175"
].map((id) => cardId(id));
/** Four copies in the box. */
var DESPERATE_MEASURES = cardId("45176");
var DESPERATE_MEASURES_COPIES = 4;
var NORTH_AMERICAN_SEA_WALL = cardId("45177");
/** Four copies in the box, one for each player. */
var PANICKED_REFUGEES = cardId("45178");
/** "From any aspect" (MC45 p. 24): an aspect card, and basic is not an aspect (§4.1 Q24 = A). */
var ANY_ASPECT = [
	"aggression",
	"justice",
	"leadership",
	"protection",
	"pool"
];
/** The two values of a row's result field. */
var AOA_DEFEATED = "defeated";
var AOA_NOT_DEFEATED = "notDefeated";
var LIBERATE = {
	id: "liberate",
	name: "Liberate the Seattle Core",
	cardId: cardId("45166a"),
	resultField: "resultLiberate",
	setup: "Set each copy of Desperate Measures upgrade aside.",
	defeated: "For the rest of the campaign, each player may shuffle 1 copy of Desperate Measures into their deck at the start of each game. That card does not count against your minimum deck size.",
	notDefeated: "Remove each copy of Desperate Measures from the campaign."
};
var EVACUATE = {
	id: "evacuate",
	name: "Evacuate Survivors",
	cardId: cardId("45167a"),
	resultField: "resultEvacuate",
	setup: "Each player shuffles a copy of Panicked Refugees into their deck.",
	defeated: "Remove each copy of Panicked Refugees from the campaign. Each player chooses an upgrade from any aspect. They may include 1 copy of that card in their deck for the rest of the campaign. That card does not count against your minimum deck size.",
	notDefeated: "For the rest of the campaign, each player must shuffle a copy of Panicked Refugees into their deck at the start of each game."
};
var SABOTAGE = {
	id: "sabotage",
	name: "Sabotage the Sea Wall",
	cardId: cardId("45168a"),
	resultField: "resultSabotage",
	setup: "Shuffle the North American Sea Wall side scheme into the encounter deck.",
	defeated: "Remove the North American Sea Wall side scheme from the campaign. Each player chooses a support from any aspect. They may include 1 copy of that card in their deck for the rest of the campaign. That card does not count against your minimum deck size.",
	notDefeated: "For the rest of the campaign, shuffle the North American Sea Wall into the encounter deck during setup."
};
var FIND = {
	id: "find",
	name: "Find Lost Mutants",
	cardId: cardId("45169a"),
	resultField: "resultFind",
	setup: "Set each campaign ally aside.",
	defeated: "Each player chooses a campaign ally. They may include that ally in their deck for the rest of the campaign. That card does not count against your minimum deck size.",
	notDefeated: "Remove each campaign ally from the campaign."
};
/** The four missions of the log, in the sheet's order. */
var AOA_MISSIONS = [
	LIBERATE,
	EVACUATE,
	SABOTAGE,
	FIND
];
/** Scenario 5's mission: not a row of the log and never drawn. */
var AOA_PROTECT_THE_PROFESSOR = {
	name: "Protect the Professor",
	cardId: cardId("45170a")
};
/** The five Overseers (179A-183A), in card order. The option is the printed name. */
var AOA_OVERSEERS = [
	{
		name: "Mister Sinister",
		cardId: cardId("45179a")
	},
	{
		name: "The Shadow King",
		cardId: cardId("45180a")
	},
	{
		name: "Abyss",
		cardId: cardId("45181a")
	},
	{
		name: "Sugar Man",
		cardId: cardId("45182a")
	},
	{
		name: "Mikhail Rasputin",
		cardId: cardId("45183a")
	}
];
/** The node after which the mission is no longer drawn: scenario 5 plays Protect the Professor (MC45 p. 20). */
var LAST_DRAWN_NODE = "dark-beast";
var BLOCK_PAGE = "MC45 p. 8";
var AREA_PAGE = "MC45 p. 5";
var LOG_PAGE$1 = "MC45 p. 24";
var field$5 = (id) => ({
	kind: "field",
	field: id
});
var constant$6 = (value) => ({
	kind: "const",
	value
});
var choiceOf$5 = (slot) => ({
	kind: "choice",
	slot
});
var missionIs = (name) => ({
	kind: "fieldContains",
	field: "currentMission",
	value: name
});
var resultIs = (row, result) => ({
	kind: "fieldContains",
	field: row.resultField,
	value: result
});
var MISSION_DEFEATED = {
	kind: "fieldIsSet",
	field: "missionDefeated"
};
var FOUR_SCENARIOS_WON = {
	kind: "nodeResolved",
	nodeId: LAST_DRAWN_NODE
};
var setAside = (card, copies) => ({
	kind: "setAsideCards",
	cards: [constant$6(card)],
	...copies ? { copies } : {}
});
/** The one set-aside card of this printed id that the game holds for each seat, or the only one. */
var setAsideCard = (card) => encounterSetAside({ printedId: card });
/** "Shuffle the Age of Apocalypse modular set into the encounter deck." */
var AGE_OF_APOCALYPSE = {
	id: "mc45.setup.age-of-apocalypse",
	text: "Shuffle the Age of Apocalypse modular set into the encounter deck.",
	citation: BLOCK_PAGE,
	step: {
		kind: "betweenGames",
		ops: [{
			kind: "composeEncounterSets",
			sets: [constant$6(AGE_OF_APOCALYPSE_SET)],
			into: "deck"
		}]
	}
};
/**
* "Randomly select one of the available [MISSION] side schemes …" (scenarios 1 to 4). Available is unstruck (MC45
* p. 5). Drawn again on every attempt (§4.1 Q22 = B). The drawn mission's a face is set aside for the game.
*/
var MISSION_DRAW = {
	id: "mc45.setup.mission",
	text: "Randomly select one of the available [MISSION] side schemes and follow the Setup directions for it in the campaign log.",
	citation: BLOCK_PAGE,
	when: {
		kind: "not",
		of: FOUR_SCENARIOS_WON
	},
	step: {
		kind: "betweenGames",
		ops: [
			{
				kind: "random",
				slot: "mission",
				from: {
					kind: "fieldOptions",
					field: "missions",
					unstruckOnly: true
				},
				perAttempt: true
			},
			{
				kind: "setField",
				field: "currentMission",
				value: choiceOf$5("mission")
			},
			...AOA_MISSIONS.map((row) => ({
				kind: "if",
				when: missionIs(row.name),
				then: [setAside(row.cardId)]
			}))
		]
	}
};
/** Scenario 5's second bullet, in place of the draw (MC45 p. 20). */
var PROTECT_THE_PROFESSOR = {
	id: "mc45.setup.protect-the-professor",
	text: "Reveal the Protect the Professor [MISSION] side scheme and put it into play.",
	citation: "MC45 p. 20",
	when: FOUR_SCENARIOS_WON,
	step: {
		kind: "betweenGames",
		ops: [{
			kind: "setField",
			field: "currentMission",
			value: constant$6(AOA_PROTECT_THE_PROFESSOR.name)
		}, setAside(AOA_PROTECT_THE_PROFESSOR.cardId)]
	}
};
/**
* "Randomly select one of the available [OVERSEER] minions and add it to the mission area. Put the double-sided
* Mission Rules card into play next to it." Drawn again on every attempt, as the mission is. The Mission Rules card
* has no record: its rules are the node's `scenarioRuleSpecs`.
*/
var OVERSEER_DRAW = {
	id: "mc45.setup.overseer",
	text: "Randomly select one of the available [OVERSEER] minions and add it to the mission area. Put the double-sided Mission Rules card into play next to it.",
	citation: BLOCK_PAGE,
	step: {
		kind: "betweenGames",
		ops: [
			{
				kind: "random",
				slot: "overseer",
				from: {
					kind: "fieldOptions",
					field: "overseers",
					unstruckOnly: true
				},
				perAttempt: true
			},
			{
				kind: "setField",
				field: "currentOverseer",
				value: choiceOf$5("overseer")
			},
			...AOA_OVERSEERS.map((overseer) => ({
				kind: "if",
				when: {
					kind: "fieldContains",
					field: "currentOverseer",
					value: overseer.name
				},
				then: [setAside(overseer.cardId)]
			}))
		]
	}
};
/** "The first player takes control of the Mission Team (171A) support card, [MISSION] side faceup.": the card itself. */
var MISSION_TEAM_SET_ASIDE = {
	id: "mc45.setup.mission-team",
	text: "The first player takes control of the Mission Team (171A) support card, [MISSION] side faceup.",
	citation: BLOCK_PAGE,
	step: {
		kind: "betweenGames",
		ops: [setAside(MISSION_TEAM)]
	}
};
var SET_ASIDE_MISSION = "mission";
var SET_ASIDE_OVERSEER = "overseer";
var SET_ASIDE_MISSION_TEAM = "missionTeam";
/** Binds this game's mission, Overseer and Mission Team: the campaign set one of each aside. */
var selectMissionCards = () => [
	selectCards(SET_ASIDE_MISSION, encounterSetAside(query("sideScheme", { trait: MISSION }))),
	selectCards(SET_ASIDE_OVERSEER, encounterSetAside(query("minion", { trait: OVERSEER }))),
	selectCards(SET_ASIDE_MISSION_TEAM, setAsideCard(MISSION_TEAM))
];
/**
* The game's half of the three bullets above (MC45 p. 5; §2.12 steps 3 to 5): the mission area is created, the mission
* enters play there with 5 threat for each player, the Overseer is put into play there engaged with nobody, and
* Mission Team is put into play under the first player's control. Not printed as its own bullet.
*/
var MISSION_AREA = {
	id: "mc45.setup.mission-area",
	text: "Put the selected [MISSION] side scheme and the selected [OVERSEER] minion into play in the mission area, and Mission Team into play under the first player's control.",
	citation: AREA_PAGE,
	step: {
		kind: "inGame",
		window: DEFAULT_CAMPAIGN_WINDOW,
		effects: [...selectMissionCards(), ...missionSetup(chosen(SET_ASIDE_MISSION), chosen(SET_ASIDE_OVERSEER), chosen(SET_ASIDE_MISSION_TEAM))]
	}
};
/** "Each player shuffles a copy of Panicked Refugees into their deck": an encounter card in a player's deck (§3.42). */
var shufflePanickedRefugees = () => [forEachPlayer(eachPlayer, moveCardsInto(encounterSetAside({ printedId: PANICKED_REFUGEES }, { random: 1 }), "deckShuffle", thatPlayer))];
var shuffleSeaWall = () => [moveCards(setAsideCard(NORTH_AMERICAN_SEA_WALL), "encounterDeckShuffle")];
/** Not printed as a bullet: the cards an in-game instruction of the same gate is about to move, set aside by id. */
var cardsFor = (id, text, when, ops) => ({
	id,
	text,
	citation: LOG_PAGE$1,
	when,
	step: {
		kind: "betweenGames",
		ops
	}
});
var inGame$3 = (id, text, when, effects) => ({
	id,
	text,
	citation: LOG_PAGE$1,
	when,
	step: {
		kind: "inGame",
		window: DEFAULT_CAMPAIGN_WINDOW,
		effects
	}
});
var PANICKED_REFUGEES_FOR_EACH = setAside(PANICKED_REFUGEES, { kind: "seatCount" });
/** The four rows' Setup cells (MC45 p. 24), each resolved in the game its mission was drawn for. */
var SETUP_CELLS = [
	cardsFor("mc45.setup.liberate", LIBERATE.setup, missionIs(LIBERATE.name), [setAside(DESPERATE_MEASURES, constant$6(DESPERATE_MEASURES_COPIES))]),
	cardsFor("mc45.setup.evacuate.cards", "Set a copy of Panicked Refugees aside for each player, to be shuffled in by the next instruction.", missionIs(EVACUATE.name), [PANICKED_REFUGEES_FOR_EACH]),
	inGame$3("mc45.setup.evacuate", EVACUATE.setup, missionIs(EVACUATE.name), shufflePanickedRefugees()),
	cardsFor("mc45.setup.sabotage.cards", "Set the North American Sea Wall side scheme aside, to be shuffled in by the next instruction.", missionIs(SABOTAGE.name), [setAside(NORTH_AMERICAN_SEA_WALL)]),
	inGame$3("mc45.setup.sabotage", SABOTAGE.setup, missionIs(SABOTAGE.name), shuffleSeaWall()),
	cardsFor("mc45.setup.find", FIND.setup, missionIs(FIND.name), CAMPAIGN_ALLIES.map((ally) => setAside(ally)))
];
/**
* The three cells that last "for the rest of the campaign" (MC45 p. 24), as setup of every later scenario: "at the
* start of each game" is before the ally search and the starting hands (§2.14).
*
* Desperate Measures is offered to each player between games and granted for this game only, so the copy is in the
* deck when it is shuffled and is not in the seat's deck list afterward; a retry offers it again. It counts toward
* neither deck-size limit (owner decision, 2026-10-08, §4.1 row 66: it is shuffled in during setup, after the deck is
* built). The print differs: MC45 p. 24 says only "That card does not count against your minimum deck size" and is
* silent on the maximum, where the owner's decision exempts it from both.
*/
var CARRIED_ROWS = [
	cardsFor("mc45.setup.carried.desperate-measures", LIBERATE.defeated, resultIs(LIBERATE, AOA_DEFEATED), [{
		kind: "forEachSeat",
		ops: [{
			kind: "choose",
			slot: "desperateMeasures",
			chooser: "eachSeat",
			optional: true,
			from: {
				kind: "cards",
				cardIds: [DESPERATE_MEASURES]
			}
		}, {
			kind: "if",
			when: {
				kind: "choiceMade",
				slot: "desperateMeasures"
			},
			then: [{
				kind: "grantCard",
				seat: "self",
				card: choiceOf$5("desperateMeasures"),
				permanence: "thisGame",
				deckSize: "exempt"
			}]
		}]
	}]),
	cardsFor("mc45.setup.carried.panicked-refugees.cards", "Set a copy of Panicked Refugees aside for each player, to be shuffled in by the next instruction.", resultIs(EVACUATE, AOA_NOT_DEFEATED), [PANICKED_REFUGEES_FOR_EACH]),
	inGame$3("mc45.setup.carried.panicked-refugees", EVACUATE.notDefeated, resultIs(EVACUATE, AOA_NOT_DEFEATED), shufflePanickedRefugees()),
	cardsFor("mc45.setup.carried.sea-wall.cards", "Set the North American Sea Wall side scheme aside, to be shuffled in by the next instruction.", resultIs(SABOTAGE, AOA_NOT_DEFEATED), [setAside(NORTH_AMERICAN_SEA_WALL)]),
	inGame$3("mc45.setup.carried.sea-wall", SABOTAGE.notDefeated, resultIs(SABOTAGE, AOA_NOT_DEFEATED), shuffleSeaWall())
];
var ALLY_SEARCH_TEXT = "Each player searches their deck for an ally and adds it to their hand. (This card counts towards your hand size.)";
/** The fifth bullet (§3.44), and its expert reading (MC45 p. 20; §2.16): one of the two resolves. */
var ALLY_SEARCH = [{
	id: "mc45.setup.ally-search",
	text: ALLY_SEARCH_TEXT,
	citation: BLOCK_PAGE,
	whenModes: { expertCampaign: false },
	step: {
		kind: "inGame",
		window: DEFAULT_CAMPAIGN_WINDOW,
		effects: allySearch()
	}
}, {
	id: "mc45.setup.ally-search.expert",
	text: `${ALLY_SEARCH_TEXT} When playing expert campaign, the ally you choose during Setup must share a trait with your hero.`,
	citation: "MC45 p. 20",
	whenModes: { expertCampaign: true },
	step: {
		kind: "inGame",
		window: DEFAULT_CAMPAIGN_WINDOW,
		effects: allySearch({ sharesTraitWithHero: true })
	}
}];
var EVERY_NODE_SETUP = [
	AGE_OF_APOCALYPSE,
	MISSION_DRAW,
	PROTECT_THE_PROFESSOR,
	...SETUP_CELLS,
	OVERSEER_DRAW,
	MISSION_TEAM_SET_ASIDE,
	MISSION_AREA,
	...CARRIED_ROWS,
	...ALLY_SEARCH
];
/** MC45 pp. 12, 14, 16, 20: the two Expert Campaign Only bullets that end the Setup of scenarios 2 to 5. */
var expertSetup = (n, page) => [
	rejoinOrSitOut(`mc45.s${n}.setup.rejoin`, "MC45 p. 20", rejoinForThreatLabel(3)),
	hpSet$4(`mc45.s${n}.setup.hp-set`, page),
	healForThreat(`mc45.s${n}.setup.heal`, page, 3, theMission, "[MISSION] side scheme")
];
/**
* Scenario 3 only (MC45 p. 14; §3.46, §4.1 Q21 = A), before the scenario's own setup reveals a Prelate: the Prelate on
* the reverse of this game's Overseer is not available. A struck Overseer's Prelate is untouched (ruling April 30,
* 2026, Ruling 4 (2)): only the Overseer drawn for this game is named.
*/
var PRELATE_OF_THE_OVERSEER = {
	id: "mc45.s3.setup.prelate",
	text: "The [PRELATE] minions (179-183) are found on the reverse sides of the [OVERSEER] minions: remove the Prelate on the reverse of this game's Overseer from the game.",
	citation: "MC45 p. 14",
	step: {
		kind: "inGame",
		window: "beforeScenarioSetup",
		effects: [selectCards(SET_ASIDE_OVERSEER, encounterSetAside(query("minion", { trait: OVERSEER }))), ...removeOverseersPrelate(chosen(SET_ASIDE_OVERSEER))]
	}
};
/**
* "Each player chooses …. They may include … in their deck for the rest of the campaign." (MC45 p. 24.) One pick for
* each seat.
*
* Owner decision, 2026-10-08 (§4.1 row 67), which the print supports: "chooses" has no "may", so the pick is required
* of every seat that is offered one; "They may include" is about the deck, so the grant is `inclusion: "optional"`
* and the deck editor decides each game whether the copy is in the deck. `choiceMade` guards only the case of a seat
* with nothing to choose from.
*/
var reward = (from) => ({
	kind: "forEachSeat",
	ops: [{
		kind: "choose",
		slot: "reward",
		chooser: "eachSeat",
		from
	}, {
		kind: "if",
		when: {
			kind: "choiceMade",
			slot: "reward"
		},
		then: [{
			kind: "grantCard",
			seat: "self",
			card: choiceOf$5("reward"),
			permanence: "campaign",
			deckSize: "maximumOnly",
			inclusion: "optional"
		}]
	}]
});
/**
* "An upgrade from any aspect", "a support from any aspect" (MC45 p. 24). Owner decision, 2026-10-08 (§4.1 row 68):
* every eligible card is offered, a title the deck already holds included. The sheet prints no exclusion, and the copy
* limit (RRG 1.8 Appendix I) is enforced where it is for any deck, by `validateDeck`, which tells the player to drop a
* copy or leave the reward out.
*/
var aspectReward = (category) => reward({
	kind: "collection",
	filter: {
		categories: [category],
		aspects: ANY_ASPECT
	}
});
/** What each row's two cells do after a win, beyond writing the result. */
var CELLS = {
	liberate: {
		defeated: [],
		notDefeated: [{
			kind: "removeFromCampaign",
			cards: [constant$6(DESPERATE_MEASURES)]
		}]
	},
	evacuate: {
		defeated: [{
			kind: "removeFromCampaign",
			cards: [constant$6(PANICKED_REFUGEES)]
		}, aspectReward("upgrade")],
		notDefeated: []
	},
	sabotage: {
		defeated: [{
			kind: "removeFromCampaign",
			cards: [constant$6(NORTH_AMERICAN_SEA_WALL)]
		}, aspectReward("support")],
		notDefeated: []
	},
	find: {
		defeated: [reward({
			kind: "campaignSet",
			encounterSetId: BASIC_CAMPAIGN_SET,
			excludeGranted: true,
			filter: { categories: ["ally"] }
		})],
		notDefeated: [{
			kind: "removeFromCampaign",
			cards: CAMPAIGN_ALLIES.map((ally) => constant$6(ally))
		}]
	}
};
/** Whether the mission of this name was defeated during the game: the defeat event, by the name it then had. */
var missionDefeatedRecord = (id, citation, name, when) => ({
	id,
	text: `Record whether the ${name} [MISSION] side scheme was defeated, for the instructions that follow.`,
	citation,
	...when ? { when } : {},
	step: {
		kind: "record",
		writes: [{
			field: "missionDefeated",
			mode: "set",
			value: {
				kind: "atLeast",
				of: {
					kind: "cardsDefeated",
					name
				},
				amount: 1
			}
		}]
	}
});
/** The Victory list of scenarios 1 to 4, in printed order after the records it reads. */
function victory(n, page) {
	const prefix = `mc45.s${n}.victory`;
	return [
		{
			id: `${prefix}.overseer-record`,
			text: "Record whether the [OVERSEER] minion was defeated, for the instructions that follow.",
			citation: page,
			step: {
				kind: "record",
				writes: [{
					field: "overseerDefeated",
					mode: "set",
					value: {
						kind: "atLeast",
						of: {
							kind: "cardsInVictoryDisplay",
							query: {
								categories: ["minion"],
								trait: OVERSEER
							}
						},
						amount: 1
					}
				}]
			}
		},
		...AOA_MISSIONS.map((row) => missionDefeatedRecord(`${prefix}.${row.id}.record`, page, row.name, missionIs(row.name))),
		{
			id: `${prefix}.strike-mission`,
			text: "Strike the [MISSION] side scheme from the campaign log.",
			citation: page,
			step: {
				kind: "betweenGames",
				ops: [{
					kind: "strike",
					field: "missions",
					option: field$5("currentMission")
				}]
			}
		},
		...AOA_MISSIONS.flatMap((row) => [{
			id: `${prefix}.${row.id}.defeated`,
			text: row.defeated,
			citation: LOG_PAGE$1,
			when: {
				kind: "and",
				of: [missionIs(row.name), MISSION_DEFEATED]
			},
			step: {
				kind: "betweenGames",
				ops: [{
					kind: "setField",
					field: row.resultField,
					value: constant$6(AOA_DEFEATED)
				}, ...CELLS[row.id].defeated]
			}
		}, {
			id: `${prefix}.${row.id}.not-defeated`,
			text: row.notDefeated,
			citation: LOG_PAGE$1,
			when: {
				kind: "and",
				of: [missionIs(row.name), {
					kind: "not",
					of: MISSION_DEFEATED
				}]
			},
			step: {
				kind: "betweenGames",
				ops: [{
					kind: "setField",
					field: row.resultField,
					value: constant$6(AOA_NOT_DEFEATED)
				}, ...CELLS[row.id].notDefeated]
			}
		}]),
		{
			id: `${prefix}.strike-overseer`,
			text: "If the [OVERSEER] minion was defeated, strike its name from the campaign log.",
			citation: page,
			when: {
				kind: "fieldIsSet",
				field: "overseerDefeated"
			},
			step: {
				kind: "betweenGames",
				ops: [{
					kind: "strike",
					field: "overseers",
					option: field$5("currentOverseer")
				}]
			}
		},
		hpRecord$4(`${prefix}.hp`, page)
	];
}
var node = (n, id, label, page, extra = {}) => {
	const scenarioId = AOA_CAMPAIGN.scenarioIds[n - 1];
	if (scenarioId === void 0) throw new Error(`Age of Apocalypse has no scenario ${n}`);
	return {
		id,
		label,
		scenario: {
			kind: "fixed",
			scenarioId
		},
		scenarioRuleSpecs: [...MISSION_RULES, ...n === 5 ? [PROFESSOR_X_CANNOT_ENTER_PLAY] : []],
		setup: [...extra.setup ?? [], ...n >= 2 ? expertSetup(n, page) : []],
		victory: extra.victory ?? victory(n, page)
	};
};
var resultField = (row) => ({
	id: row.resultField,
	label: row.name,
	scope: "shared",
	type: {
		kind: "choice",
		options: [AOA_DEFEATED, AOA_NOT_DEFEATED]
	},
	citation: LOG_PAGE$1
});
var AOA_CAMPAIGN_DEFINITION = {
	campaignId: AOA_CAMPAIGN.id,
	version: "1",
	logFields: [
		{
			id: "remainingHp",
			label: "Remaining hit points (expert)",
			scope: "perSeat",
			type: {
				kind: "number",
				min: 0
			},
			whenModes: { expertCampaign: true },
			citation: LOG_PAGE$1
		},
		{
			id: "missions",
			label: "Mission Side Schemes",
			scope: "shared",
			type: {
				kind: "strikeList",
				options: AOA_MISSIONS.map((row) => row.name)
			},
			citation: LOG_PAGE$1
		},
		{
			id: "overseers",
			label: "Overseer Minions",
			scope: "shared",
			type: {
				kind: "strikeList",
				options: AOA_OVERSEERS.map((overseer) => overseer.name)
			},
			citation: LOG_PAGE$1
		},
		{
			id: "currentMission",
			label: "This scenario's mission",
			scope: "shared",
			type: {
				kind: "choice",
				options: [...AOA_MISSIONS.map((row) => row.name), AOA_PROTECT_THE_PROFESSOR.name]
			},
			working: true,
			citation: AREA_PAGE
		},
		{
			id: "currentOverseer",
			label: "This scenario's Overseer",
			scope: "shared",
			type: {
				kind: "choice",
				options: AOA_OVERSEERS.map((overseer) => overseer.name)
			},
			working: true,
			citation: AREA_PAGE
		},
		...AOA_MISSIONS.map(resultField),
		{
			id: "missionDefeated",
			label: "Mission defeated this scenario",
			scope: "shared",
			type: { kind: "flag" },
			working: true,
			citation: BLOCK_PAGE
		},
		{
			id: "overseerDefeated",
			label: "Overseer defeated this scenario",
			scope: "shared",
			type: { kind: "flag" },
			working: true,
			citation: BLOCK_PAGE
		}
	],
	everyNodeVictory: [defeatedSeatRecordsZero("mc45.victory.defeatedHp", "MC45 p. 20")],
	elimination: {
		id: "mc45.elimination",
		text: "In an expert campaign, if a player is defeated during a scenario that their teammates go on to win, the defeated player does not participate in the Victory steps of that scenario.",
		citation: "MC45 p. 20",
		whenModes: { expertCampaign: true }
	},
	loss: {
		retry: "free",
		retryBaseline: "nodeStart",
		citation: "MC45 p. 4"
	},
	everyNodeSetup: EVERY_NODE_SETUP,
	graph: {
		kind: "linear",
		nodes: [
			node(1, "unus", "Scenario #1 - Unus", "MC45 p. 8", { setup: [{
				id: "mc45.s1.setup.identity",
				text: "Each player records their identity in the campaign log found on the back cover of this rulebook. Players cannot switch identities during a campaign.",
				citation: "MC45 p. 8",
				step: {
					kind: "betweenGames",
					ops: []
				}
			}] }),
			node(2, "four-horsemen", "Scenario #2 - Four Horsemen", "MC45 p. 12"),
			node(3, "apocalypse", "Scenario #3 - Apocalypse", "MC45 p. 14", { setup: [PRELATE_OF_THE_OVERSEER] }),
			node(4, LAST_DRAWN_NODE, "Scenario #4 - Dark Beast", "MC45 p. 16"),
			node(5, "en-sabah-nur", "Scenario #5 - En Sabah Nur", "MC45 p. 20", {
				setup: [{
					id: "mc45.s5.setup.professor-x",
					text: "Professor X cannot enter play during this game.",
					citation: "MC45 p. 20",
					step: {
						kind: "betweenGames",
						ops: []
					}
				}],
				victory: [
					missionDefeatedRecord("mc45.s5.victory.record", "MC45 p. 20", AOA_PROTECT_THE_PROFESSOR.name),
					{
						id: "mc45.s5.victory.saved",
						text: "If the Protect the Professor [MISSION] side scheme was defeated, the players saved Professor X and win the campaign!",
						citation: "MC45 p. 20",
						when: MISSION_DEFEATED,
						step: {
							kind: "betweenGames",
							ops: []
						}
					},
					{
						id: "mc45.s5.victory.failed",
						text: "If the Protect the Professor [MISSION] side scheme was not defeated, the players failed to save Professor X and lose the campaign.",
						citation: "MC45 p. 20",
						when: {
							kind: "not",
							of: MISSION_DEFEATED
						},
						step: {
							kind: "betweenGames",
							ops: [{
								kind: "endCampaign",
								result: "lost"
							}]
						}
					}
				]
			})
		]
	}
};
// ../cards/src/wave9/aos/campaign/carryover.ts
/**
* What the Agents of S.H.I.E.L.D. campaign carries from one scenario to the next besides the Executive Board (MC50 pp. 9
* to 19, 24; docs/phase7-wave9.md sections 2.9, 3.73 and 3.78; module `aos/campaign/carryover`). Builders only: the
* `CampaignDefinition` (item 77) inlines them. Each carryover is a pair, the Victory `record` of one scenario and the
* Setup of a later one:
*
* | Recorded (Victory)                                  | Field                   | Restored (Setup)                                  |
* | --------------------------------------------------- | ----------------------- | ------------------------------------------------- |
* | scenario 1: minions and side schemes in play        | `minionsAndSideSchemes` | scenario 2: threat on Alert Level                 |
* | scenario 2: Rescued Captive allies in play          | `rescuedCaptives`       | scenario 3: lock counters on the top Holding Cell |
* | scenario 3: Adaptoid environments in play           | `adaptoidEnvironments`  | scenario 5: put into play                         |
* | (none: a fixed count)                               |                         | scenario 5: the four Adaptoids shuffled in        |
* | scenario 4: Thunderbolt minions in play             | `survivingThunderbolts` | scenario 5: their sets (Jolt as a card)           |
*
* Windows (item 77 wires them): every `*Setup` effect list is an `inGame` instruction at the default window, the same
* one the box's other non-hand Setup bullets use; each `*Composition` list is a `betweenGames` instruction in the
* node's `composition`. A composition (set aside, sets added) always comes with its in-game half in the same scenario:
* `adaptoidEnvironmentsComposition` with `adaptoidEnvironmentsSetup`, `adaptoidsComposition` with `adaptoidsSetup`, and
* `thunderboltsComposition` with `thunderboltsSetup`.
*/
var set = (value) => ({
	kind: "const",
	value
});
var MINIONS_AND_SIDE_SCHEMES_FIELD = "minionsAndSideSchemes";
var RESCUED_CAPTIVES_FIELD = "rescuedCaptives";
var ADAPTOID_ENVIRONMENTS_FIELD = "adaptoidEnvironments";
var SURVIVING_THUNDERBOLTS_FIELD = "survivingThunderbolts";
/** Rescued Captive (50091), the ally the Batroc scenario sets aside four of (MC50 p. 11). */
var RESCUED_CAPTIVE = "50091";
/** Alert Level (50090a), the Batroc scenario's environment: the card the recorded count lands on. */
var ALERT_LEVEL = each(query("environment", { name: "Alert Level" }));
/** The Holding Cell environment in play: "the top card of the Holding Cell deck" (MC50 p. 13). */
var HOLDING_CELL = each(query("environment", { name: "Holding Cell" }));
/** The four Adaptoid environments 50109 to 50112 (Flying, Psionic, Sarah Garza, Strong Upgrade), by the trait they share. */
var ADAPTOID_ENVIRONMENTS = query("environment", { trait: trait("ADAPTOID") });
/** The Adaptoid minion 50113 (four copies). */
var ADAPTOID = "50113";
var countOf = (inPlay) => ({
	kind: "count",
	of: {
		kind: "cardsInPlay",
		query: inPlay
	}
});
/**
* Scenario 1: "Record the total number of minions and side schemes in play in the campaign log." Player side schemes count
* (the `sideScheme` category holds both kinds; RRG "Side Scheme", p. 34), the main scheme and allies do not.
*/
var MINIONS_AND_SIDE_SCHEMES_RECORD = [{
	field: MINIONS_AND_SIDE_SCHEMES_FIELD,
	mode: "set",
	value: countOf(query(["minion", "sideScheme"]))
}];
/** Scenario 2: "Record the number of Rescued Captive (91) allies in play in the campaign log." */
var RESCUED_CAPTIVES_RECORD = [{
	field: RESCUED_CAPTIVES_FIELD,
	mode: "set",
	value: countOf(query("ally", { printedId: cardId(RESCUED_CAPTIVE) }))
}];
/** Scenario 3: "Mark each Adaptoid environment (109-112) in play in the campaign log." The field holds their card ids. */
var ADAPTOID_ENVIRONMENTS_RECORD = [{
	field: ADAPTOID_ENVIRONMENTS_FIELD,
	mode: "set",
	value: {
		kind: "cardsInPlay",
		query: ADAPTOID_ENVIRONMENTS
	}
}];
/**
* Scenario 4: "If there are any Thunderbolt minions in play, record each of their names in the campaign log." The minion
* attached to Thunderbolt Backup is in play (MC50 p. 15), so it is recorded too; Citizen V is a villain and is not.
*/
var THUNDERBOLTS_RECORD = [{
	field: SURVIVING_THUNDERBOLTS_FIELD,
	mode: "set",
	value: {
		kind: "cardsInPlay",
		query: query("minion", { trait: trait("THUNDERBOLT") })
	}
}];
/**
* Scenario 2: "Place threat on the Alert Level environment equal to the number of minions and side schemes recorded in the
* campaign log for scenario #1." The environment's own text then applies: at 4[per_hero] it empties and flips to High.
*/
var alertLevelSetup = () => [placeThreat(campaignLogValue(MINIONS_AND_SIDE_SCHEMES_FIELD), ALERT_LEVEL)];
/**
* Scenario 3: "Place 3[per_hero] additional lock counters on the top card of the Holding Cell deck, then remove X[per_hero]
* lock counters from that card, where X is the number of 'Rescued Captives in Play' recorded." The cell already holds
* 2[per_hero] from entering play, so it ends with (5 - X)[per_hero]; X is at most 4, so the last counter is never removed.
*/
var holdingCellLocksSetup = () => [addCounters("lock", perHero(3), HOLDING_CELL), removeCountersFrom(HOLDING_CELL, "lock", product(perHero(1), campaignLogValue(RESCUED_CAPTIVES_FIELD)))];
/** Scenario 5, composition: "each Adaptoid environment marked as 'in play'" is set aside, to be put into play in game. */
var adaptoidEnvironmentsComposition = [{
	kind: "setAsideCards",
	cards: [{
		kind: "field",
		field: ADAPTOID_ENVIRONMENTS_FIELD
	}]
}];
/** Scenario 5, in game: "Put into play each Adaptoid environment marked as 'in play' in the campaign log." */
var adaptoidEnvironmentsSetup = () => [selectCards("adaptoidEnvironments", encounterSetAside(ADAPTOID_ENVIRONMENTS)), putIntoPlay(chosen("adaptoidEnvironments"), firstPlayer)];
/** Scenario 5, composition: the four Adaptoid minions (50113) are set aside. */
var adaptoidsComposition = [{
	kind: "setAsideCards",
	cards: [set(ADAPTOID)],
	copies: {
		kind: "const",
		value: 4
	}
}];
/** Scenario 5, in game: "Shuffle each copy of the Adaptoid minion (113) into the encounter deck." */
var adaptoidsSetup = () => [moveCards(encounterSetAside(query("minion", { printedId: cardId(ADAPTOID) })), "encounterDeckShuffle")];
/** The ten Elite Thunderbolt minions and Jolt, by the rule that sorts them: an Elite minion brings its set, Jolt only herself. */
var SURVIVOR_ROWS = AOS_THUNDERBOLT_MINIONS.map((row) => ({
	id: row.minionId,
	set: row.encounterSetId,
	elite: row.elite
}));
var recorded = (id) => ({
	kind: "fieldContains",
	field: SURVIVING_THUNDERBOLTS_FIELD,
	value: id
});
/**
* Scenario 5, composition: "If you recorded any 'Surviving Thunderbolts', shuffle those minions and their encounter sets,
* except for Jolt's (133), into the encounter deck." An Elite minion's whole set joins the deck (the minion is in it); Jolt
* alone, a card of the Thunderbolts set that the sentence leaves out, is set aside as a card. The rows come from the
* Thunderbolt minion map, so a later product's minion joins by carrying the trait.
*/
var thunderboltsComposition = SURVIVOR_ROWS.map((row) => ({
	kind: "if",
	when: recorded(row.id),
	then: row.elite ? [{
		kind: "composeEncounterSets",
		sets: [set(row.set)]
	}] : [{
		kind: "setAsideCards",
		cards: [set(row.id)]
	}]
}));
/** Scenario 5, in game: the set-aside Thunderbolt that is not Elite (Jolt) is shuffled into the encounter deck, if recorded. */
var thunderboltsSetup = () => SURVIVOR_ROWS.filter((row) => !row.elite).map((row) => moveCards(encounterSetAside(query("minion", { printedId: cardId(row.id) })), "encounterDeckShuffle"));
// ../cards/src/wave9/aos/campaign/executive-board.ts
/**
* The S.H.I.E.L.D. Executive Board's preparation in the campaign (MC50 pp. 9 to 15; docs/phase7-wave9.md sections 3.73
* and 3.74; module `aos/campaign/executive-board`). Effect builders only: the `CampaignDefinition` (item 77) wires them
* into its instructions. What is kept about a Board Member between scenarios, and the owner's two decisions on it, are
* `AOS_BOARD_MEMBER_LOG`'s (Q1 = A: a flipped member keeps its secret counters; Q11 = A: the log records the face with
* the number, and a member recorded as an attachment is an attachment again at the next Setup).
*/
var BOARD_MEMBER = trait("BOARD MEMBER");
var SECRET = AOS_BOARD_MEMBER_LOG.counter;
/** The front faces of the three Board Members, the keys of every `secretsN` field: 50181a, 50182a, 50183a. */
var BOARD_MEMBER_FRONTS = AOS_BOARD_MEMBER_LOG.boardMemberIds.map(String);
/** The A.I.M. Interference treacheries (50184a, b, c): one of each is shuffled into the encounter deck. */
var A_I_M_INTERFERENCE_IDS = [
	"50184a",
	"50184b",
	"50184c"
];
/** The log fields that hold the recorded secret counters, one for each scenario whose Victory records them (#1 to #4). */
var SECRETS_FIELDS = [
	"secrets1",
	"secrets2",
	"secrets3",
	"secrets4"
];
/** The two working numbers the Victory gain reads (`boardEnvironments`, `cleanBoardMembers`): they are never kept. */
var BOARD_ENVIRONMENTS_FIELD = "boardEnvironments";
var CLEAN_BOARD_MEMBERS_FIELD = "cleanBoardMembers";
/** The card id of the other face of a Board Member's front face (50181a -> 50181b), read from the card data. */
function attachmentFaceOf(front) {
	const card = AOS_CARDS.find((candidate) => candidate.id === front);
	if (!card?.otherFaceId) throw new Error(`${front} is not a Board Member environment with an attachment face`);
	return card.otherFaceId;
}
/** "Each Board Member card in play", either face: what the Victory record reads (MC50 p. 9). */
var BOARD_MEMBER_CARDS = query([], { trait: BOARD_MEMBER });
/** "A Board Member environment in play": the environment face only. */
var BOARD_MEMBER_ENVIRONMENTS = query("environment", { trait: BOARD_MEMBER });
/** "A Board Member environment that has no secret counters on it": the clean ones (MC50 p. 9, the Victory gain). */
var CLEAN_BOARD_MEMBER_ENVIRONMENTS = query("environment", {
	trait: BOARD_MEMBER,
	not: { hasCounter: SECRET }
});
/**
* "Record the number of secret counters on each Board Member card in the campaign log" (MC50 pp. 9 to 15): the query a
* `record` writes to a `secretsN` (`cardState`) field. The face is recorded with the number when
* `AOS_BOARD_MEMBER_LOG.recordFace` says so (Q11 = A), so a member recorded as an attachment stays one.
*/
var BOARD_MEMBER_STATE = {
	kind: "cardStateOf",
	query: BOARD_MEMBER_CARDS,
	counters: [SECRET],
	...AOS_BOARD_MEMBER_LOG.recordFace ? { withFace: true } : {}
};
/** The write of a Victory `record` for scenario N: `recordSecrets("secrets1")`. */
var recordSecrets = (field) => ({
	field,
	mode: "set",
	value: BOARD_MEMBER_STATE
});
/**
* The two working numbers of the Victory gain (MC50 p. 9: "If at least one Board Member environment in play has no
* secret counters on it, gain one evidence card"): how many Board Member environments are in play as the game ended
* and how many of them have no secret counter. The gain is `valueAtLeast(cleanBoardMembers, 1)`; an attachment is not an
* environment and is neither counted nor clean.
*/
var BOARD_WORKING_WRITES = [{
	field: BOARD_ENVIRONMENTS_FIELD,
	mode: "set",
	value: {
		kind: "count",
		of: {
			kind: "cardsInPlay",
			query: BOARD_MEMBER_ENVIRONMENTS
		}
	}
}, {
	field: CLEAN_BOARD_MEMBERS_FIELD,
	mode: "set",
	value: {
		kind: "count",
		of: {
			kind: "cardsInPlay",
			query: CLEAN_BOARD_MEMBER_ENVIRONMENTS
		}
	}
}];
/**
* Composition for every scenario that prepares the board: the three Board Member environments and the three
* A.I.M. Interference treacheries are set aside (ownerless). The environments enter play at Appendix II step 11 by their
* Setup keyword; the treacheries wait for `prepareBoard` to shuffle them in. A double-faced card is one instance, so
* the front faces stand for the attachment faces.
*/
var BOARD_SET_ASIDE_OPS = [...BOARD_MEMBER_FRONTS, ...A_I_M_INTERFERENCE_IDS].map((id) => ({
	kind: "setAsideCards",
	cards: [{
		kind: "const",
		value: cardId(id)
	}]
}));
/** Scenario #1: "Place two secret counters on each Board Member environment" (MC50 p. 9). */
var SCENARIO_ONE_BOARD = { kind: "twoSecrets" };
/** Scenarios #2 to #4: the counters (and, with Q11 = A, the face) recorded in `secretsN`. */
var recordedBoard = (field) => ({
	kind: "recorded",
	field
});
/**
* "Prepare the S.H.I.E.L.D. Executive Board set" (MC50 pp. 9, 11, 13, 15), the in-game half, to be resolved before the
* starting hands are drawn: the three Board Member environments are in play (their Setup keyword; see below), give each
* its secret counters, and shuffle the three A.I.M. Interference treacheries into the encounter deck.
*
* Scenario #1 places two on each. A later scenario places each member's recorded number in one placement, while it is
* still an environment, so an attachment's "after a secret counter is placed here" does not answer them; the
* environment's own state check flips it at its threshold (4, or 3 in expert mode), and a member recorded as an
* attachment that is still an environment is then flipped (Q11 = A), keeping its counters (Q1 = A). A third
* attachment loses the game during setup, as the card says.
*/
function prepareBoard(source) {
	const members = boardMembersFor(source);
	const treacheries = A_I_M_INTERFERENCE_IDS.map((id) => moveCards(encounterSetAside({ printedId: cardId(id) }), "encounterDeckShuffle"));
	return [...members, ...treacheries];
}
/**
* Only the counters and faces of `field` on Board Member environments already in play, with no treachery shuffled in:
* scenario 5's "Place secret counters on each Board Member environment equal to the number of secret counters recorded
* for that environment in scenario #4" (MC50 p. 19). Baron Zemo's own Setup puts the three environments into play
* (`BOARD_MEMBER_FRONTS` are on the table) and its A.I.M. Interference cards are the scenario's own, so this is
* `prepareBoard`'s member half and nothing else.
*/
var restoreBoardSecrets = (field) => boardMembersFor(recordedBoard(field));
function boardMembersFor(source) {
	return BOARD_MEMBER_FRONTS.flatMap((front) => {
		const onTable = each(query([], { printedId: cardId(front) }));
		if (source.kind === "twoSecrets") return [addCounters(SECRET, 2, onTable)];
		return [addCounters(SECRET, campaignLogCardCounter(source.field, front, SECRET), onTable), ...AOS_BOARD_MEMBER_LOG.recordFace ? [ifThen(campaignLogCardRecorded(source.field, front, attachmentFaceOf(front)), [flipCard(onTable, { keepCounters: AOS_BOARD_MEMBER_LOG.secretsStayOnFlip ? [SECRET] : [] })])] : []];
	});
}
// ../cards/src/campaigns/aos.ts
/**
* Agents of S.H.I.E.L.D. (MC50) — the ninth `CampaignDefinition`: five scenarios (Black Widow, Batroc, M.O.D.O.K.,
* Thunderbolts, Baron Zemo) in numerical order, a mole among the S.H.I.E.L.D. Executive Board, and the evidence that
* exposes it.
*
* Source of truth: `docs/campaign-modes/markdown/mc50_agents_of_shield.md` ("MC50 p. N", the PDF's pages: the campaign
* rules pp. 4 to 6, the five scenarios' Campaign Instructions pp. 9, 11, 13, 15 and 19, the log sheet p. 24) and
* `docs/phase7-wave9.md` sections 3.73 to 3.78 with the section 4.1 decisions. Every `CampaignInstruction` carries the
* printed bullet it encodes, in printed order. The in-game effects are `wave9/aos/campaign/*`'s builders; this file only
* wires them into windows and nodes.
*
* ---------------------------------------------------------------------------------------------------------------
* MODELING
*
* - **The evidence.** `aimEnvelope` (hidden) holds the three sealed cards, one of each kind; the S.H.I.E.L.D. envelope is
*   not a field but the nine evidence cards less `aimEnvelope` less `evidence` (section 3.73). "Prepare the evidence" is
*   three sealed draws (`PREPARE_EVIDENCE`); a gain is one open draw from what is left (`GAIN_EVIDENCE`).
* - **The board.** Scenarios 1 to 4 set the six Board Member and A.I.M. Interference cards aside (composition) and prepare
*   them before the starting hands (`prepareBoard`); each Victory records the counters and faces in `secretsN`
*   (`recordSecrets`), then the two working numbers the gain reads. Scenario 5 does not prepare the board: Baron Zemo's own
*   Setup puts the environments into play and the campaign only restores `secrets4` on them (`restoreBoardSecrets`).
* - **Order of the shaded expert bullets (Q13 = B, owner 2026-10-09).** The set-hit-points and heal bullets print after
*   "After resolving mulligans", so they resolve in the `afterMulligans` window after every evidence card's Setup, in the
*   printed order. Section 3.73's table says the default window for them; the decision wins.
* - **A lost scenario 5.** In an expert campaign the campaign is lost. In a standard one the block reads N (the evidence
*   gained so far, into a working field because the next bullet clears it), prepares the evidence again with draws that
*   change on every attempt (`perAttempt`), and gains N cards. The retry then runs Setup as printed (section 3.76).
*/
var AOS_ID = AOS_CAMPAIGN.id;
var AIM_ENVELOPE_FIELD = "aimEnvelope";
var EVIDENCE_FIELD = "evidence";
/** Working number: how many evidence cards were gained before scenario 5 began (read by its standard-campaign DEFEAT). */
var EVIDENCE_EARNED_FIELD = "evidenceEarned";
var slot = (name) => ({
	kind: "choice",
	slot: name
});
/** The nine evidence cards (50185 to 50193), by kind, read from the card data. */
var EVIDENCE_OF_KIND = (kind) => AOS_CARDS.flatMap((card) => card.type === "evidence" && card.evidence === kind ? [card.id] : []);
var EVIDENCE_IDS = Object.keys(EVIDENCE_SETUPS);
/**
* "Prepare the evidence" (MC50 p. 5): one sealed draw from each kind's three cards into the hidden A.I.M. envelope
* ("without looking at them"), and the evidence gained so far is given up. `perAttempt` makes a node's retry deal again
* (scenario 5's DEFEAT block, section 3.76); a node's own first attempt is the plain draw either way.
*/
var prepareEvidenceOps = (perAttempt = false) => [
	...EVIDENCE_KINDS.map((kind) => ({
		kind: "random",
		slot: kind,
		from: {
			kind: "cards",
			cardIds: EVIDENCE_OF_KIND(kind)
		},
		sealed: true,
		...perAttempt ? { perAttempt: true } : {}
	})),
	{
		kind: "setField",
		field: AIM_ENVELOPE_FIELD,
		value: slot("means")
	},
	{
		kind: "appendToList",
		field: AIM_ENVELOPE_FIELD,
		value: slot("motive")
	},
	{
		kind: "appendToList",
		field: AIM_ENVELOPE_FIELD,
		value: slot("opportunity")
	},
	{
		kind: "clearField",
		field: EVIDENCE_FIELD
	}
];
var PREPARE_EVIDENCE = prepareEvidenceOps();
/** "Gain one evidence card from the S.H.I.E.L.D. envelope": one of the cards in neither `aimEnvelope` nor `evidence`. */
var gainEvidenceOps = (perAttempt = false) => [{
	kind: "random",
	slot: "gained",
	...perAttempt ? { perAttempt: true } : {},
	from: {
		kind: "excludingTitles",
		from: {
			kind: "excludingTitles",
			from: {
				kind: "cards",
				cardIds: EVIDENCE_IDS.map(cardId)
			},
			titlesIn: {
				kind: "field",
				field: AIM_ENVELOPE_FIELD
			}
		},
		titlesIn: {
			kind: "field",
			field: EVIDENCE_FIELD
		}
	}
}, {
	kind: "appendToList",
	field: EVIDENCE_FIELD,
	value: slot("gained")
}];
var GAIN_EVIDENCE = gainEvidenceOps();
var between$2 = (id, text, citation, ops, over = {}) => ({
	id,
	text,
	citation,
	step: {
		kind: "betweenGames",
		ops
	},
	...over
});
var inGame$2 = (id, text, citation, window, effects, over = {}) => ({
	id,
	text,
	citation,
	step: {
		kind: "inGame",
		window,
		effects
	},
	...over
});
/** The same instruction at another window: the shaded expert bullets print after the mulligans (Q13 = B). */
var afterMulligans$1 = (instruction) => instruction.step.kind === "inGame" ? {
	...instruction,
	step: {
		...instruction.step,
		window: "afterMulligans"
	}
} : instruction;
var IDENTITY_TEXT = "Each player records their identity in the campaign log found on the back cover of this rulebook. Players cannot switch identities during a campaign.";
var BOARD_TEXT = "Prepare the S.H.I.E.L.D. Executive Board set.";
var EVIDENCE_SETUP_TEXT = "After resolving mulligans, resolve the “Setup” ability of each evidence card the players have earned.";
/** Scenario N's composition of the board: the three Board Members and the three A.I.M. Interference cards are set aside. */
var boardComposition = (n, citation) => between$2(`mc50.s${n}.compose.board`, "Gather the three Board Member environments (181–183) and the three copies of the A.I.M. Interference treachery (184A–C).", citation, BOARD_SET_ASIDE_OPS);
var boardSetup = (n, citation, source) => inGame$2(`mc50.s${n}.setup.board`, BOARD_TEXT, citation, "beforeStartingHands", prepareBoard(source));
/** One `inGame` instruction for each evidence card, gated on the log, after the mulligans, in card id order. */
var evidenceSetups = (n, citation) => EVIDENCE_IDS.map((id) => inGame$2(`mc50.s${n}.setup.evidence.${id}`, EVIDENCE_SETUP_TEXT, citation, "afterMulligans", evidenceSetupOf(id), { when: {
	kind: "fieldContains",
	field: EVIDENCE_FIELD,
	value: id
} }));
/** The two shaded expert bullets of scenarios 2 to 5, after the evidence Setups (Q13 = B). */
var expertSetups$1 = (n, citation) => [
	rejoinOrSitOut(`mc50.s${n}.setup.rejoin`, "MC50 p. 6", REJOIN_REC_LABEL),
	afterMulligans$1(hpSet$4(`mc50.s${n}.setup.hp-set`, citation)),
	afterMulligans$1(healRecForSecret(`mc50.s${n}.setup.heal`, citation))
];
var SECRETS_TEXT = "Record the number of secret counters on each Board Member card in the campaign log.";
var GAIN_TEXT = "If at least one Board Member environment in play has no secret counters on it, gain one evidence card from the S.H.I.E.L.D. envelope and cross out each combination of means, motive, and opportunity in the campaign log that includes the icon on the evidence card gained.";
/** The Victory bullets every scenario 1 to 4 ends with: the secrets, the gain (via two working numbers), the expert hp. */
var commonVictory = (n, citation) => [
	{
		id: `mc50.s${n}.victory.secrets`,
		text: SECRETS_TEXT,
		citation,
		step: {
			kind: "record",
			writes: [recordSecrets(SECRETS_FIELDS[n - 1])]
		}
	},
	{
		id: `mc50.s${n}.victory.board-working`,
		text: "Count the Board Member environments in play and those with no secret counters on them (the gain below reads them).",
		citation,
		step: {
			kind: "record",
			writes: BOARD_WORKING_WRITES
		}
	},
	between$2(`mc50.s${n}.victory.gain`, GAIN_TEXT, citation, GAIN_EVIDENCE, { when: {
		kind: "fieldAtLeast",
		field: CLEAN_BOARD_MEMBERS_FIELD,
		amount: 1
	} }),
	hpRecord$4(`mc50.s${n}.victory.hp`, citation)
];
var [BLACK_WIDOW, BATROC, MODOK, THUNDERBOLTS, BARON_ZEMO] = AOS_CAMPAIGN.scenarioIds;
var nodeOne$1 = {
	id: "black-widow",
	label: "Scenario #1 - Black Widow",
	scenario: {
		kind: "fixed",
		scenarioId: BLACK_WIDOW
	},
	composition: [boardComposition(1, "MC50 p. 9")],
	setup: [
		between$2("mc50.s1.setup.identity", IDENTITY_TEXT, "MC50 p. 9", []),
		between$2("mc50.s1.setup.evidence", "Prepare the evidence (see page 5).", "MC50 p. 9", PREPARE_EVIDENCE),
		boardSetup(1, "MC50 p. 9", SCENARIO_ONE_BOARD)
	],
	victory: [{
		id: "mc50.s1.victory.minions",
		text: "Record the total number of minions and side schemes in play in the campaign log.",
		citation: "MC50 p. 9",
		step: {
			kind: "record",
			writes: MINIONS_AND_SIDE_SCHEMES_RECORD
		}
	}, ...commonVictory(1, "MC50 p. 9")]
};
var nodeTwo$1 = {
	id: "batroc",
	label: "Scenario #2 - Batroc",
	scenario: {
		kind: "fixed",
		scenarioId: BATROC
	},
	composition: [boardComposition(2, "MC50 p. 11")],
	setup: [
		inGame$2("mc50.s2.setup.alert-level", "Place threat on the Alert Level environment equal to the number of minions and side schemes recorded in the campaign log for scenario #1.", "MC50 p. 11", "afterScenarioSetup", alertLevelSetup()),
		boardSetup(2, "MC50 p. 11", recordedBoard(SECRETS_FIELDS[0])),
		...evidenceSetups(2, "MC50 p. 11"),
		...expertSetups$1(2, "MC50 p. 11")
	],
	victory: [{
		id: "mc50.s2.victory.captives",
		text: "Record the number of Rescued Captive (91) allies in play in the campaign log.",
		citation: "MC50 p. 11",
		step: {
			kind: "record",
			writes: RESCUED_CAPTIVES_RECORD
		}
	}, ...commonVictory(2, "MC50 p. 11")]
};
var nodeThree$1 = {
	id: "modok",
	label: "Scenario #3 - M.O.D.O.K.",
	scenario: {
		kind: "fixed",
		scenarioId: MODOK
	},
	composition: [boardComposition(3, "MC50 p. 13")],
	setup: [
		inGame$2("mc50.s3.setup.locks", "Place 3[per_hero] additional lock counters on the top card of the Holding Cell deck, then remove X[per_hero] lock counters from that card, where X is the number of “Rescued Captives in Play” recorded in the campaign log.", "MC50 p. 13", "afterScenarioSetup", holdingCellLocksSetup()),
		boardSetup(3, "MC50 p. 13", recordedBoard(SECRETS_FIELDS[1])),
		...evidenceSetups(3, "MC50 p. 13"),
		...expertSetups$1(3, "MC50 p. 13")
	],
	victory: [{
		id: "mc50.s3.victory.adaptoid-environments",
		text: "Mark each Adaptoid environment (109–112) in play in the campaign log.",
		citation: "MC50 p. 13",
		step: {
			kind: "record",
			writes: ADAPTOID_ENVIRONMENTS_RECORD
		}
	}, ...commonVictory(3, "MC50 p. 13")]
};
var nodeFour = {
	id: "thunderbolts",
	label: "Scenario #4 - Thunderbolts",
	scenario: {
		kind: "fixed",
		scenarioId: THUNDERBOLTS
	},
	composition: [boardComposition(4, "MC50 p. 15")],
	setup: [
		boardSetup(4, "MC50 p. 15", recordedBoard(SECRETS_FIELDS[2])),
		...evidenceSetups(4, "MC50 p. 15"),
		...expertSetups$1(4, "MC50 p. 15")
	],
	victory: [{
		id: "mc50.s4.victory.thunderbolts",
		text: "If there are any Thunderbolt minions in play, record each of their names in the campaign log.",
		citation: "MC50 p. 15",
		step: {
			kind: "record",
			writes: THUNDERBOLTS_RECORD
		}
	}, ...commonVictory(4, "MC50 p. 15")]
};
/** N gains, as many gated single gains as the box can have earned before scenario 5 (one each from scenarios 1 to 4). */
var REPLAY_GAINS = [
	1,
	2,
	3,
	4
].map((nth) => ({
	kind: "if",
	when: {
		kind: "fieldAtLeast",
		field: EVIDENCE_EARNED_FIELD,
		amount: nth
	},
	then: gainEvidenceOps(true)
}));
var nodeFive = {
	id: "baron-zemo",
	label: "Scenario #5 - Baron Zemo",
	scenario: {
		kind: "fixed",
		scenarioId: BARON_ZEMO
	},
	composition: [
		between$2("mc50.s5.compose.adaptoid-environments", "Gather each Adaptoid environment marked as “in play” in the campaign log.", "MC50 p. 19", adaptoidEnvironmentsComposition),
		between$2("mc50.s5.compose.adaptoids", "Gather each copy of the Adaptoid minion (113).", "MC50 p. 19", adaptoidsComposition),
		between$2("mc50.s5.compose.thunderbolts", "Gather the “Surviving Thunderbolts” recorded in the campaign log and their encounter sets, except for Jolt’s (133).", "MC50 p. 19", thunderboltsComposition)
	],
	setup: [
		inGame$2("mc50.s5.setup.adaptoid-environments", "Put into play each Adaptoid environment (109–112) marked as “in play” in the campaign log.", "MC50 p. 19", "afterScenarioSetup", adaptoidEnvironmentsSetup()),
		inGame$2("mc50.s5.setup.adaptoids", "Shuffle each copy of the Adaptoid minion (113) into the encounter deck.", "MC50 p. 19", "afterScenarioSetup", adaptoidsSetup()),
		inGame$2("mc50.s5.setup.thunderbolts", "If you recorded any “Surviving Thunderbolts” in the campaign log, shuffle those minions and their encounter sets, except for Jolt’s (133), into the encounter deck.", "MC50 p. 19", "afterScenarioSetup", thunderboltsSetup()),
		inGame$2("mc50.s5.setup.envelopes", "Set the A.I.M. and S.H.I.E.L.D. envelopes aside so that you can access them during the scenario.", "MC50 p. 19", "beforeStartingHands", [seedHiddenPiles({ aim: AIM_ENVELOPE_FIELD }, EVIDENCE_FIELD, {
			set: "executive_board_evidence",
			to: "shield"
		})]),
		inGame$2("mc50.s5.setup.secrets", "Place secret counters on each Board Member environment equal to the number of secret counters recorded for that environment in scenario #4.", "MC50 p. 19", "beforeStartingHands", restoreBoardSecrets(SECRETS_FIELDS[3])),
		...evidenceSetups(5, "MC50 p. 19"),
		...expertSetups$1(5, "MC50 p. 19")
	],
	victory: [between$2("mc50.s5.victory.win", "Zemo is defeated, the mole is exposed, the heroes are exonerated, and the players win the campaign!", "MC50 p. 19", [])],
	defeat: [between$2("mc50.s5.defeat.expert", "Expert Campaign Only: The heroes are arrested by S.H.I.E.L.D., convicted of their alleged crimes, and the players lose the campaign.", "MC50 p. 19", [{
		kind: "endCampaign",
		result: "lost"
	}], { whenModes: { expertCampaign: true } }), between$2("mc50.s5.defeat.standard", "Standard Campaign Only: To replay this scenario, prepare the evidence as if you are starting a new campaign, then gain one evidence card from the S.H.I.E.L.D. envelope for each scenario in which you had at least one Board Member environment with no secret counters on it, then perform the campaign setup instructions above.", "MC50 p. 19", [
		{
			kind: "setField",
			field: EVIDENCE_EARNED_FIELD,
			value: {
				kind: "count",
				field: EVIDENCE_FIELD
			}
		},
		...prepareEvidenceOps(true),
		...REPLAY_GAINS
	], { whenModes: { expertCampaign: false } })]
};
var secretsField = (n) => ({
	id: SECRETS_FIELDS[n - 1],
	label: `Remaining Secret Counters by Scenario, #${n}`,
	scope: "shared",
	type: {
		kind: "cardState",
		cardIds: BOARD_MEMBER_FRONTS.map(cardId)
	},
	citation: "MC50 p. 24"
});
var AOS_CAMPAIGN_DEFINITION = {
	campaignId: AOS_ID,
	version: "1",
	logFields: [
		{
			id: "remainingHp",
			label: "Remaining hit points",
			scope: "perSeat",
			type: {
				kind: "number",
				min: 0
			},
			whenModes: { expertCampaign: true },
			citation: "MC50 p. 24"
		},
		...[
			1,
			2,
			3,
			4
		].map(secretsField),
		{
			id: MINIONS_AND_SIDE_SCHEMES_FIELD,
			label: "Scenario 1: Minions and side schemes in play",
			scope: "shared",
			type: {
				kind: "number",
				min: 0
			},
			citation: "MC50 p. 24"
		},
		{
			id: RESCUED_CAPTIVES_FIELD,
			label: "Scenario 2: Rescued captives",
			scope: "shared",
			type: {
				kind: "number",
				min: 0,
				max: 4
			},
			citation: "MC50 p. 24"
		},
		{
			id: ADAPTOID_ENVIRONMENTS_FIELD,
			label: "Scenario 3: Adaptoid environments",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC50 p. 24"
		},
		{
			id: SURVIVING_THUNDERBOLTS_FIELD,
			label: "Scenario 4: Surviving Thunderbolts",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC50 p. 24"
		},
		{
			id: EVIDENCE_FIELD,
			label: "Evidence gained",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC50 p. 24"
		},
		{
			id: AIM_ENVELOPE_FIELD,
			label: "A.I.M. envelope",
			scope: "shared",
			type: { kind: "cardList" },
			hidden: true,
			citation: "MC50 p. 5"
		},
		{
			id: BOARD_ENVIRONMENTS_FIELD,
			label: "Board Member environments in play",
			scope: "shared",
			type: {
				kind: "number",
				min: 0
			},
			working: true,
			citation: "MC50 p. 9"
		},
		{
			id: CLEAN_BOARD_MEMBERS_FIELD,
			label: "Board Member environments with no secret counters",
			scope: "shared",
			type: {
				kind: "number",
				min: 0
			},
			working: true,
			citation: "MC50 p. 9"
		},
		{
			id: EVIDENCE_EARNED_FIELD,
			label: "Evidence gained before scenario 5",
			scope: "shared",
			type: {
				kind: "number",
				min: 0
			},
			working: true,
			citation: "MC50 p. 19"
		},
		{
			id: "notes",
			label: "Notes",
			scope: "shared",
			type: { kind: "text" },
			citation: "MC50 p. 24"
		}
	],
	everyNodeVictory: [defeatedSeatRecordsZero("mc50.victory.defeatedHp", "MC50 p. 6")],
	elimination: {
		id: "mc50.elimination",
		text: "Expert Campaign Only: If a player is defeated during a scenario that their teammates go on to win, the defeated player does not participate in the Victory steps of that scenario.",
		citation: "MC50 p. 6",
		whenModes: { expertCampaign: true }
	},
	loss: {
		retry: "byInstruction",
		retryBaseline: "nodeStart",
		citation: "MC50 pp. 4, 19"
	},
	graph: {
		kind: "linear",
		nodes: [
			nodeOne$1,
			nodeTwo$1,
			nodeThree$1,
			nodeFour,
			nodeFive
		]
	}
};
// ../cards/src/campaigns/fne.ts
/**
* Fear No Evil (MC60), the tenth `CampaignDefinition` and the only one with a `choice` graph (docs/phase7-wave11-
* scenarios.md section S5). Source: `docs/campaign-modes/markdown/mc60_fear_no_evil.md` ("MC60 p. N"), the campaign
* setup on p. 9 (steps 1 to 14), each scenario's CAMPAIGN INSTRUCTIONS (pp. 13 to 23) and the log sheet on p. 28.
*
* **The shape.** Five interchangeable scenarios (a main scheme, its environment, an underling villain chosen for it)
* and the Kingpin finale. Before every game the runner's `beforeChoice` block draws and progresses two unresolved
* scenarios (steps 1 to 3); the players then choose one (step 4: `available` is always true, the finale is reached only
* through `finale.when`); the node's `composition` fixes the villain (step 5), deck surgery (step 8) and the cards the
* campaign sets aside for step 12 and 13 (the environments, the Typhoid Mary ally, and what two environments' Setups
* draw on); `everyNodeSetup` carries steps 10 to 13 and the node's own `setup` the scenario's SETUP bullet (step 14).
*
* **Node ids are the scenario ids** (`art-museum-heist`, ..., `kingpin`); the villain is recorded per node as the
* villain encounter set id (`hammerhead`, `typhoid_mary`, ...), which is what the caller hands to `wave11Scenario` as
* `villainSetId` (`CampaignGameStart.villain`).
*
* **Reading flags for the rules expert** (each is marked where it is built):
* 1. Settled (rules expert, 2026-10-19; spec E30): DEFEAT says "Go to 'Campaign Setup' on page 9" and p. 8 says a
*    lost scenario "may be able to be attempted again", so a lost game keeps the log (`retryBaseline: "keepLog"`): the
*    marks already drawn stay, the DEFEAT block goes on top, `beforeChoice` draws two new environments and the players
*    choose again (perhaps another scenario; one that Failed is not offered). The playthrough answer is asked once.
* 2. Settled with 1: the villain recorded at composition survives a lost game, so the next game at that scenario
*    takes it by step 5a ("If there is already a villain listed"). Removed allies and supports are still recorded
*    only by a VICTORY block (Q201 = A), so a lost game records none.
* 3. Settled (owner, Q210 = B, 2026-10-19): step 5b is repeated before every game. "First time through?" is asked once
*    and only says whether 5b applies at all; then at each scenario's setup with no recorded villain (5a wins when
*    there is one, also after a loss) the group is offered the next unrecorded villain on p. 8's list (with the Purple
*    Man / Typhoid Mary group choice when that is the next pair) or a random unrecorded villain (5c).
* 4. Settled (rules expert, 2026-10-19; spec E31): step 12 places every environment first, then resolves their Setups
*    together (`resolveSetups`), the first player ordering them when two or more have one (RRG 1.8 "Simultaneous
*    Resolution", p. 40); with one, no prompt.
* 5. "Under any player's control" (step 13) is decided by the first player (`choosePlayer`).
*/
var [ART_MUSEUM_HEIST, THE_GETAWAY, PROTECTION_RACKET, THE_RAFT_BREAKOUT, STOP_THE_PRESSES, KINGPIN] = FNE_CAMPAIGN.scenarioIds.map((id) => id);
/** The five interchangeable scenarios in log order (MC60 p. 28); Kingpin is the finale. */
var FNE_UNDERLING_NODES = [
	ART_MUSEUM_HEIST,
	THE_GETAWAY,
	PROTECTION_RACKET,
	THE_RAFT_BREAKOUT,
	STOP_THE_PRESSES
];
var FNE_FINALE_NODE = KINGPIN;
/** The log sheet's "List of Villains", in its printed order; each is its villain encounter set's id (`villainSetId`). */
var FNE_VILLAINS = [
	"bullseye",
	"electro",
	"hammerhead",
	"purple_man",
	"typhoid_mary"
];
/** MC60 p. 8 "Underling villain play order", the first-playthrough order (item 4 is a choice of two). */
var RECOMMENDED_ORDER = [
	"hammerhead",
	"bullseye",
	"electro"
];
/** Each scenario's campaign environment, its Completed face (the Failed face is its `flipSide`). */
var FNE_ENVIRONMENTS = {
	[ART_MUSEUM_HEIST]: "60205a",
	[THE_GETAWAY]: "60206a",
	[PROTECTION_RACKET]: "60207a",
	[THE_RAFT_BREAKOUT]: "60208a",
	[STOP_THE_PRESSES]: "60209a"
};
/** The encounter set of the campaign cards (the environments 60205 to 60209 and the Typhoid Mary ally). */
var FNE_CAMPAIGN_SET = "fne_campaign";
var TYPHOID_MARY_ALLY = cardId("60210a");
/** The Raft Breakout encounter set's six minions (60144 to 60149): set aside when its Failed environment is in play. */
var RAFT_MINIONS = [
	"60144",
	"60145",
	"60146",
	"60147",
	"60148",
	"60149"
].map(cardId);
/** The Daily Bugle supports (60153 to 60156): set aside when the Completed Stop the Presses! environment is in play. */
var BUGLE_SUPPORTS = [
	"60153",
	"60154",
	"60155",
	"60156"
].map(cardId);
var FNE_FIRST_PLAYTHROUGH = "First playthrough";
var FNE_LATER_PLAYTHROUGH = "Not the first playthrough";
/** Step 5b's per-scenario offer on a first playthrough (owner answer Q210 = B, 2026-10-19). */
var FNE_VILLAIN_LISTED = "The next villain on the recommended list";
var FNE_VILLAIN_RANDOM = "A random unrecorded villain";
var LOG_PAGE = "MC60 p. 28";
var SETUP_PAGE$1 = "MC60 p. 9";
/** Each scenario's page for its CAMPAIGN INSTRUCTIONS (the map on p. 10). */
var PAGE$1 = {
	[PROTECTION_RACKET]: "MC60 p. 13",
	[THE_RAFT_BREAKOUT]: "MC60 p. 15",
	[ART_MUSEUM_HEIST]: "MC60 p. 17",
	[THE_GETAWAY]: "MC60 p. 19",
	[STOP_THE_PRESSES]: "MC60 p. 21",
	[KINGPIN]: "MC60 p. 23"
};
var LABEL$1 = {
	[ART_MUSEUM_HEIST]: "Art Museum Heist",
	[THE_GETAWAY]: "The Getaway",
	[PROTECTION_RACKET]: "Protection Racket",
	[THE_RAFT_BREAKOUT]: "The Raft Breakout",
	[STOP_THE_PRESSES]: "Stop the Presses!",
	[KINGPIN]: "Kingpin"
};
var villainField = (node) => `villain.${node}`;
var completedField = (node) => `completed.${node}`;
var constant$5 = (value) => ({
	kind: "const",
	value
});
var fieldOf = (field) => ({
	kind: "field",
	field
});
var choiceOf$4 = (slot) => ({
	kind: "choice",
	slot
});
var isSet = (field) => ({
	kind: "fieldIsSet",
	field
});
var notP$1 = (of) => ({
	kind: "not",
	of
});
var allOf = (...of) => ({
	kind: "and",
	of
});
var resolved = (nodeId, as) => ({
	kind: "nodeResolved",
	nodeId,
	...as ? { as } : {}
});
var between$1 = (id, text, citation, ops, over = {}) => ({
	id,
	text,
	citation,
	step: {
		kind: "betweenGames",
		ops
	},
	...over
});
var inGame$1 = (id, text, citation, window, effects, over = {}) => ({
	id,
	text,
	citation,
	step: {
		kind: "inGame",
		window,
		effects
	},
	...over
});
var EXPERT_CAMPAIGN$1 = { expertCampaign: true };
var logFields$1 = [
	{
		id: "remainingHp",
		label: "Remaining hit points",
		scope: "perSeat",
		type: {
			kind: "number",
			min: 0
		},
		whenModes: EXPERT_CAMPAIGN$1,
		citation: SETUP_PAGE$1
	},
	...FNE_UNDERLING_NODES.map((node) => ({
		id: villainField(node),
		label: `Villain: ${LABEL$1[node]}`,
		scope: "shared",
		type: {
			kind: "choice",
			options: FNE_VILLAINS
		},
		citation: LOG_PAGE
	})),
	...FNE_UNDERLING_NODES.map((node) => ({
		id: completedField(node),
		label: `Completed: ${LABEL$1[node]}`,
		scope: "shared",
		type: { kind: "flag" },
		citation: LOG_PAGE
	})),
	{
		id: "unrecordedVillains",
		label: "List of Villains",
		scope: "shared",
		type: {
			kind: "strikeList",
			options: FNE_VILLAINS
		},
		citation: LOG_PAGE
	},
	{
		id: "removedTitles",
		label: "Allies and Persona Supports Removed from the Campaign",
		scope: "shared",
		type: { kind: "cardList" },
		citation: LOG_PAGE
	},
	{
		id: "trustEstablished",
		label: "Trust Established?",
		scope: "shared",
		type: { kind: "flag" },
		citation: LOG_PAGE
	},
	{
		id: "maryDefeated",
		label: "Mary Defeated?",
		scope: "shared",
		type: { kind: "flag" },
		citation: LOG_PAGE
	},
	{
		id: "playthrough",
		label: "First time through the campaign?",
		scope: "shared",
		type: {
			kind: "choice",
			options: [FNE_FIRST_PLAYTHROUGH, FNE_LATER_PLAYTHROUGH]
		},
		working: true,
		citation: SETUP_PAGE$1
	},
	{
		id: "villainMethod",
		label: "How this scenario's villain is chosen (first playthrough)",
		scope: "shared",
		type: {
			kind: "choice",
			options: [FNE_VILLAIN_LISTED, FNE_VILLAIN_RANDOM]
		},
		working: true,
		citation: SETUP_PAGE$1
	},
	{
		id: "checks",
		label: "Check marks beside the chosen scenario",
		scope: "shared",
		type: {
			kind: "number",
			min: 0
		},
		working: true,
		citation: SETUP_PAGE$1
	},
	{
		id: "trustThisGame",
		label: "Disturbed Psyche had at least 2 threat this game",
		scope: "shared",
		type: { kind: "flag" },
		working: true,
		citation: PAGE$1[PROTECTION_RACKET]
	},
	{
		id: "maryThisGame",
		label: "The Typhoid Mary ally is in the victory display",
		scope: "shared",
		type: { kind: "flag" },
		working: true,
		citation: PAGE$1[PROTECTION_RACKET]
	}
];
/** Every scenario still to be played except the finale: steps 1 and 2's "remaining campaign environments". */
var REMAINING = {
	kind: "excludingTitles",
	from: {
		kind: "nodes",
		filter: "unresolved"
	},
	titlesIn: constant$5(FNE_FINALE_NODE)
};
var beforeChoice = [
	between$1("mc60.choice.playthrough", "Is this the players' first time through the campaign?", "MC60 p. 9", [{
		kind: "choose",
		slot: "playthrough",
		chooser: "group",
		from: {
			kind: "fieldOptions",
			field: "playthrough"
		}
	}, {
		kind: "setField",
		field: "playthrough",
		value: choiceOf$4("playthrough")
	}], { when: notP$1(isSet("playthrough")) }),
	between$1("mc60.choice.draw", "Shuffle the remaining campaign environments and draw two at random. If there is only one remaining, draw it.", "MC60 p. 9 step 2", [{
		kind: "random",
		slot: "drawA",
		from: REMAINING
	}, {
		kind: "random",
		slot: "drawB",
		from: {
			kind: "excludingTitles",
			from: REMAINING,
			titlesIn: choiceOf$4("drawA")
		}
	}]),
	between$1("mc60.choice.progress", "In the Campaign Log, progress each scenario matching a drawn environment by marking the first unmarked box to the right of that scenario. If there was only one environment drawn, mark two boxes instead. If a scenario has three Xs to its right, it has Failed.", "MC60 p. 9 step 3", [
		{
			kind: "progressNode",
			node: choiceOf$4("drawA")
		},
		{
			kind: "progressNode",
			node: choiceOf$4("drawB")
		},
		{
			kind: "if",
			when: notP$1({
				kind: "choiceMade",
				slot: "drawB"
			}),
			then: [{
				kind: "progressNode",
				node: choiceOf$4("drawA")
			}]
		}
	])
];
/**
* Step 5: "Determine the villain ... and record the name of the chosen villain next to the scenario":
* (a) the villain already listed for the scenario; else (b) on the players' first time through, the group may take the first of
* Hammerhead, Bullseye and Electro still unrecorded, then a group choice of Purple Man or Typhoid Mary (the only two left); else
* (c) one of the unrecorded villains at random. Recording also strikes it from the log's "List of Villains".
* Reading flag 3: on a first playthrough the group is asked, each time, between 5b's list and 5c's random draw.
*/
function villainComposition(node) {
	const field = villainField(node);
	const recommended = RECOMMENDED_ORDER.reduceRight((otherwise, villain) => [{
		kind: "if",
		when: {
			kind: "notStruck",
			field: "unrecordedVillains",
			option: villain
		},
		then: [{
			kind: "setField",
			field,
			value: constant$5(villain)
		}],
		else: otherwise
	}], [{
		kind: "choose",
		slot: "villain",
		chooser: "group",
		from: {
			kind: "fieldOptions",
			field: "unrecordedVillains",
			unstruckOnly: true
		}
	}, {
		kind: "setField",
		field,
		value: choiceOf$4("villain")
	}]);
	const randomVillain = [{
		kind: "random",
		slot: "villain",
		from: {
			kind: "fieldOptions",
			field: "unrecordedVillains",
			unstruckOnly: true
		}
	}, {
		kind: "setField",
		field,
		value: choiceOf$4("villain")
	}];
	return between$1(`mc60.${node}.compose.villain`, "Determine the villain and record the name of the chosen villain next to the scenario in the campaign log. Gather your chosen villain and its encounter set.", "MC60 p. 9 steps 5 and 6", [{
		kind: "if",
		when: notP$1(isSet(field)),
		then: [{
			kind: "if",
			when: {
				kind: "fieldContains",
				field: "playthrough",
				value: FNE_FIRST_PLAYTHROUGH
			},
			then: [
				{
					kind: "choose",
					slot: "villainMethod",
					chooser: "group",
					from: {
						kind: "fieldOptions",
						field: "villainMethod"
					}
				},
				{
					kind: "setField",
					field: "villainMethod",
					value: choiceOf$4("villainMethod")
				},
				{
					kind: "if",
					when: {
						kind: "fieldContains",
						field: "villainMethod",
						value: FNE_VILLAIN_LISTED
					},
					then: recommended,
					else: randomVillain
				}
			],
			else: randomVillain
		}, {
			kind: "strike",
			field: "unrecordedVillains",
			option: fieldOf(field)
		}]
	}, {
		kind: "composeVillain",
		villain: fieldOf(field)
	}]);
}
/** Step 12's cards, step 13's ally and what the environments' Setups draw on, set aside for the game (MC60 p. 9). */
function campaignSetAsides(node) {
	const prefix = `mc60.${node}.compose`;
	return [
		between$1(`${prefix}.surgery`, "Each player searches their deck for each card whose title is recorded in the 'Allies/Supports Removed from the Campaign' section of the campaign log and removes those cards from the game.", "MC60 p. 9 step 8", [{
			kind: "removeFromCampaign",
			cards: [fieldOf("removedTitles")],
			byTitle: true
		}]),
		...FNE_UNDERLING_NODES.map((scenario) => between$1(`${prefix}.environment.${scenario}`, `Gather the ${LABEL$1[scenario]} campaign environment (a Completed or Failed scenario's).`, "MC60 p. 9 steps 1 and 12", [{
			kind: "setAsideCards",
			cards: [constant$5(FNE_ENVIRONMENTS[scenario])]
		}], { when: resolved(scenario) })),
		between$1(`${prefix}.typhoid-mary`, "If 'Trust Established?' is checked in the campaign log and 'Mary Defeated?' is not, gather the Typhoid Mary campaign ally.", "MC60 p. 9 step 13", [{
			kind: "setAsideCards",
			cards: [constant$5(TYPHOID_MARY_ALLY)]
		}], { when: allOf(isSet("trustEstablished"), notP$1(isSet("maryDefeated"))) }),
		between$1(`${prefix}.raft-minions`, "(Not printed: The Raft Breakout's Failed environment shuffles the six minions of its encounter set into the encounter deck, so a game that does not play that scenario holds them set aside.)", "MC60 p. 9 step 12", [{
			kind: "setAsideCards",
			cards: RAFT_MINIONS.map(constant$5)
		}], { when: resolved(THE_RAFT_BREAKOUT, "failed") }),
		between$1(`${prefix}.daily-bugle`, "(Not printed: Stop the Presses!'s Completed environment lets each player choose a Daily Bugle support, so a game that does not play that scenario holds those not removed from the campaign set aside.)", "MC60 p. 9 step 12", [{
			kind: "setAsideCards",
			cards: BUGLE_SUPPORTS.map(constant$5)
		}], { when: resolved(STOP_THE_PRESSES, "completed") })
	];
}
function composition$1(node) {
	const checks = node === KINGPIN ? [] : [between$1(`mc60.${node}.compose.checks`, "(Not printed: copies the check marks beside this scenario into a working number the SETUP bullet reads.)", "MC60 p. 9 step 3", [{
		kind: "setField",
		field: "checks",
		value: {
			kind: "nodeProgress",
			node
		}
	}])];
	return [
		...node === KINGPIN ? [] : [villainComposition(node)],
		...campaignSetAsides(node),
		...checks
	];
}
/**
* Steps 10 and 11 (and the rejoin they price) read "the previous scenario": the first game of the campaign has none,
* and no record to read (with none, every seat would be set to 0). Gated on any seat holding a record, which every game
* of an expert campaign writes, won or lost (as aos.ts gives its expert setups to scenarios 2 to 5 only).
*/
var AFTER_A_GAME = {
	kind: "fieldIsSet",
	field: "remainingHp",
	seat: "self"
};
var afterMulligans = (instruction) => instruction.step.kind === "inGame" ? {
	...instruction,
	step: {
		...instruction.step,
		window: "afterMulligans"
	}
} : instruction;
/** "Expert Campaign Only: Set each player's hit points to their remaining hit point value ... previous scenario." */
var hpSetStep = {
	...afterMulligans(hpSet$4("mc60.setup.hp", SETUP_PAGE$1)),
	when: AFTER_A_GAME
};
var HEAL_LABEL = "Heal REC · +1 facedown card";
var REJOIN_LABEL$1 = "Rejoin and heal REC · +1 facedown card";
/**
* "Expert Campaign Only: Each player may deal themself one facedown encounter card to heal damage from their identity
* equal to its REC." A seat recorded at 0 that is still here chose to rejoin (`rejoinOrSitOut`) and pays without being
* asked again, as the other boxes' heals do (docs/phase7-wave11-scenarios.md S4.0).
*/
var healStep = (() => {
	const identity = identityOf(thatPlayer);
	const pay = [dealEncounterCard(thatPlayer), heal(statOf(identity, "rec"), identity)];
	return inGame$1("mc60.setup.heal", "Expert Campaign Only: Each player may deal themself one facedown encounter card to heal damage from their identity equal to its REC.", SETUP_PAGE$1, "afterMulligans", [forEachPlayer(eachPlayer, ifThen(campaignLogAtLeast("remainingHp", 1, { seat: thatPlayer }), chooseOneBy(thatPlayer, option(HEAL_LABEL, ...pay), option("Decline", [])), pay))], {
		whenModes: EXPERT_CAMPAIGN$1,
		when: AFTER_A_GAME
	});
})();
/**
* Step 12: one instruction placing each environment on each face, in log order, gated on the scenario's outcome; then
* one resolving the Setups of every environment placed, which the first player orders when two or more have one (RRG
* 1.8 "Simultaneous Resolution", p. 40; spec E31). Only a resolved scenario's environment is set aside (`composition`),
* so the campaign environments in play here are exactly the ones placed.
*/
var environmentSteps = [...FNE_UNDERLING_NODES.flatMap((scenario) => ["completed", "failed"].map((as) => inGame$1(`mc60.setup.environment.${scenario}.${as}`, `Place the environment for each ${as === "completed" ? "Completed" : "Failed"} scenario into play ${as === "completed" ? "Completed" : "Failed"} side faceup.`, "MC60 p. 9 step 12", "afterMulligans", [selectCards("environment", encounterSetAside(query("environment", { printedId: cardId(FNE_ENVIRONMENTS[scenario]) }))), putIntoPlay(chosen("environment"), firstPlayer, { otherFace: as === "failed" })], { when: resolved(scenario, as) }))), inGame$1("mc60.setup.environment.setups", "Resolve the \"Setup\" abilities on each of these cards.", "MC60 p. 9 step 12", "afterMulligans", [resolveSetups(each(query("environment", inEncounterSet(FNE_CAMPAIGN_SET))), firstPlayer)], { when: {
	kind: "or",
	of: FNE_UNDERLING_NODES.map((scenario) => resolved(scenario))
} })];
/** Step 13: the ally goes into play under the player the first player names, only while Trust holds and Mary lives. */
var maryStep = inGame$1("mc60.setup.typhoid-mary", "If 'Trust Established?' is checked in the campaign log and 'Mary Defeated?' is not, put the Typhoid Mary campaign ally into play under any player's control.", "MC60 p. 9 step 13", "afterMulligans", [
	selectCards("mary", encounterSetAside({ printedId: TYPHOID_MARY_ALLY })),
	choosePlayer("maryController", firstPlayer),
	putIntoPlay(chosen("mary"), chosenPlayer("maryController"))
], { when: allOf(isSet("trustEstablished"), notP$1(isSet("maryDefeated"))) });
var everyNodeSetup = [
	{
		...rejoinOrSitOut("mc60.setup.rejoin", "MC60 p. 9", REJOIN_LABEL$1),
		when: AFTER_A_GAME
	},
	hpSetStep,
	healStep,
	...environmentSteps,
	maryStep
];
/** The per-hero threat of a SETUP bullet, "1[per_hero] (2[per_hero] in expert mode)". */
var perHeroByMode = ifElse(inMode("expert"), perHero(2), perHero(1));
var checks = campaignLogValue("checks");
var BUGLE = query("support", inEncounterSet("stop_the_presses"));
var PRISONER = query("minion", { trait: trait("PRISONER") });
var COMPLETED_ENVIRONMENTS = countOf$1(query("environment", { trait: trait("COMPLETED") }));
var setupOf = (node) => {
	const page = PAGE$1[node];
	const id = `mc60.${node}.setup`;
	const at = (text, effects) => inGame$1(id, text, page, "afterMulligans", effects);
	switch (node) {
		case ART_MUSEUM_HEIST: return at("Place 1[per_hero] threat (2[per_hero] threat instead in expert mode) on the main scheme for each check mark in the campaign log beside 'Art Museum Heist'.", [placeThreat(product(checks, perHeroByMode), { kind: "mainScheme" })]);
		case THE_GETAWAY: return at("If there is at least one check mark beside 'The Getaway' in the campaign log, find Jackknifed Tanker Truck and reveal it. If there are two check marks, place an additional 1[per_hero] threat (2[per_hero] threat instead in Expert mode) on Jackknifed Tanker Truck.", [ifThen(campaignLogAtLeast("checks", 1), [findCard(query("sideScheme", { name: "Jackknifed Tanker Truck" }), "reveal", { bind: "truck" }), ifThen(campaignLogAtLeast("checks", 2), placeThreat(perHeroByMode, chosen("truck")))])]);
		case PROTECTION_RACKET: return at("Place 1 threat (2 threat in expert mode) on each main scheme for each check mark in the campaign log beside 'Protection Racket.'", [placeThreat(product(checks, ifElse(inMode("expert"), 2, 1)), each(query("mainScheme")))]);
		case THE_RAFT_BREAKOUT: return at("If there is at least one check mark beside 'The Raft Breakout' in the campaign log, give each Prisoner minion in play a tough status card. If there are two check marks, give each of those minions a facedown boost card as well.", [ifThen(campaignLogAtLeast("checks", 1), [giveTough(each(PRISONER)), ifThen(campaignLogAtLeast("checks", 2), giveBoostCard(each(PRISONER)))])]);
		case STOP_THE_PRESSES: return at("Remove 1 stamina counter from each Daily Bugle Support for each check mark in the campaign log beside 'Stop the Presses!'", [removeCountersFrom(each(BUGLE), "stamina", checks)]);
		default: return at("If the number of Completed environments in play is at least: 3, give each minion in play a tough status card. 4, find and reveal the James Wesley attachment.", [ifThen(valueAtLeast(COMPLETED_ENVIRONMENTS, 3), giveTough(each(query("minion")))), ifThen(valueAtLeast(COMPLETED_ENVIRONMENTS, 4), findCard(query("attachment", { name: "James Wesley" }), "reveal"))]);
	}
};
function victoryOf(node) {
	const page = PAGE$1[node];
	const id = `mc60.${node}.victory`;
	return [
		{
			id: `${id}.trust-record`,
			text: "(Reading half of the next bullet: whether Disturbed Psyche is in play with at least 2 threat.)",
			citation: page,
			step: {
				kind: "record",
				writes: [{
					field: "trustThisGame",
					mode: "set",
					value: {
						kind: "atLeast",
						of: {
							kind: "threatOn",
							query: { name: "Disturbed Psyche" }
						},
						amount: 2
					}
				}, {
					field: "maryThisGame",
					mode: "set",
					value: {
						kind: "atLeast",
						of: {
							kind: "cardsInVictoryDisplay",
							query: { printedId: TYPHOID_MARY_ALLY }
						},
						amount: 1
					}
				}]
			}
		},
		between$1(`${id}.trust`, "If Disturbed Psyche is in play and has at least 2 threat on it, check the 'Trust Established?' box in the campaign log.", page, [{
			kind: "setField",
			field: "trustEstablished",
			value: constant$5(true)
		}], { when: isSet("trustThisGame") }),
		between$1(`${id}.mary`, "If the Typhoid Mary/Bloody Mary ally is in the victory display, check the 'Mary Defeated?' box in the campaign log.", page, [{
			kind: "setField",
			field: "maryDefeated",
			value: constant$5(true)
		}], { when: isSet("maryThisGame") }),
		{
			id: `${id}.removed`,
			text: "Record the title of each unique ally and support that was removed from the game in the campaign log.",
			citation: page,
			step: {
				kind: "record",
				writes: [{
					field: "removedTitles",
					mode: "append",
					distinct: true,
					value: {
						kind: "cardsRemovedFromGame",
						query: query(["ally", "support"], { unique: true })
					}
				}]
			}
		},
		between$1(`${id}.completed`, `Check the 'Completed' box in the campaign log for ${LABEL$1[node]}.`, page, [{
			kind: "markNode",
			node: constant$5(node),
			as: "completed"
		}, {
			kind: "setField",
			field: completedField(node),
			value: constant$5(true)
		}])
	];
}
/** "Expert Campaign Only: Progress '<scenario>' in the campaign log." Then, in either mode, back to Campaign Setup. */
var defeatOf = (node) => [between$1(`mc60.${node}.defeat.progress`, `Expert Campaign Only: Progress '${LABEL$1[node]}' in the campaign log.`, PAGE$1[node], [{
	kind: "progressNode",
	node: constant$5(node)
}], { whenModes: EXPERT_CAMPAIGN$1 })];
/**
* Kingpin's expert DEFEAT (MC60 p. 23): with an environment on its Completed side, the players choose one and flip it
* to its Failed side and replay the scenario; otherwise they lose the campaign. The flipped scenario's "Completed" box
* is cleared with it (the sheet's left column mirrors `position.resolved`).
*/
var kingpinDefeat = [between$1("mc60.kingpin.defeat.flip", "Expert Campaign Only: If there is at least one environment on its Completed side, choose and flip one to its Failed side and replay the scenario. Otherwise, the players lose the campaign.", PAGE$1[KINGPIN], [{
	kind: "if",
	when: {
		kind: "or",
		of: FNE_UNDERLING_NODES.map((node) => resolved(node, "completed"))
	},
	then: [
		{
			kind: "choose",
			slot: "flip",
			chooser: "group",
			from: {
				kind: "nodes",
				filter: "completed"
			}
		},
		{
			kind: "markNode",
			node: choiceOf$4("flip"),
			as: "failed"
		},
		...FNE_UNDERLING_NODES.map((node) => ({
			kind: "if",
			when: notP$1(resolved(node, "completed")),
			then: [{
				kind: "clearField",
				field: completedField(node)
			}]
		}))
	],
	else: [{
		kind: "endCampaign",
		result: "lost"
	}]
}], { whenModes: EXPERT_CAMPAIGN$1 })];
var nodeOf = (scenario) => ({
	id: scenario,
	label: LABEL$1[scenario],
	scenario: {
		kind: "fixed",
		scenarioId: FNE_CAMPAIGN.scenarioIds.find((id) => id === scenario)
	},
	composition: composition$1(scenario),
	setup: [setupOf(scenario)],
	victory: scenario === KINGPIN ? [between$1("mc60.kingpin.victory.win", "The players take down Kingpin and win the campaign!", PAGE$1[KINGPIN], [{
		kind: "endCampaign",
		result: "won"
	}])] : victoryOf(scenario),
	defeat: scenario === KINGPIN ? kingpinDefeat : defeatOf(scenario)
});
var FNE_CAMPAIGN_DEFINITION = {
	campaignId: FNE_CAMPAIGN.id,
	version: "1",
	logFields: logFields$1,
	everyNodeVictory: [defeatedSeatRecordsZero("mc60.victory.defeated-hp", "MC60 p. 9"), {
		id: "mc60.victory.hp",
		text: "Expert Campaign Only: Record each identity's remaining hit points in the campaign log.",
		citation: SETUP_PAGE$1,
		whenModes: EXPERT_CAMPAIGN$1,
		step: {
			kind: "record",
			writes: [{
				field: "remainingHp",
				seat: "each",
				mode: "set",
				value: { kind: "remainingHitPointsCappedAtBase" }
			}]
		}
	}],
	everyNodeSetup,
	elimination: {
		id: "mc60.elimination",
		text: "Expert Campaign Only: If a player is defeated during a scenario that their teammates go on to win, the defeated player does not participate in the Victory steps of that scenario.",
		citation: SETUP_PAGE$1,
		whenModes: EXPERT_CAMPAIGN$1
	},
	loss: {
		retry: "byInstruction",
		retryBaseline: "keepLog",
		citation: "MC60 pp. 8, 9, 13, 23",
		everyNodeDefeat: [{
			id: "mc60.defeat.hp",
			text: "Expert Campaign Only: Record each identity's remaining hit points in the campaign log.",
			citation: SETUP_PAGE$1,
			whenModes: EXPERT_CAMPAIGN$1,
			step: {
				kind: "record",
				writes: [{
					field: "remainingHp",
					seat: "each",
					mode: "set",
					value: { kind: "remainingHitPointsCappedAtBase" }
				}]
			}
		}]
	},
	graph: {
		kind: "choice",
		nodes: [...FNE_UNDERLING_NODES, KINGPIN].map(nodeOf),
		beforeChoice,
		available: {
			kind: "and",
			of: []
		},
		finale: {
			nodeId: KINGPIN,
			when: {
				kind: "and",
				of: FNE_UNDERLING_NODES.map((node) => resolved(node))
			}
		},
		progressToFail: 3
	}
};
// ../cards/src/campaigns/gmw.ts
/**
* The Galaxy's Most Wanted (MC16) — the second `CampaignDefinition` (docs/campaign-mode-design.md §11 step 7 is
* `trors.ts`; this is the box that exercises the design's own "MC16" rows: 1, 11, 15, 23, 25, 26, 30, 31, 35, 37,
* 38, 47, 48, 53, 55).
*
* Source of truth: `docs/campaign-modes/markdown/mc16_galaxys_most_wanted.md` (cited below as "MC16 p. N"),
* cross-checked against the RRG 1.8 errata pages ("RRG 1.8 p. 67") the markdown conversion predates in two places
* (see the header note on both). Every `CampaignInstruction` carries the citation of the printed bullet it encodes,
* in the order that bullet is printed on its page.
*
* ---------------------------------------------------------------------------------------------------------------
* WHAT THIS BOX ASKED OF THE FOUNDATION. Six gaps, all closed in `@mc/engine` (this file is content, so none of
* them is worked around here — see each commit's own citation of the printed sentence that forced it):
*
* - `CampaignOp` `composeEncounterSets` gained `into: "deck" | "setAside"`. MC16's escalating Badoon Headhunter
*   draws (below) and its Galactic Artifacts side schemes (`nebula`'s setup) shuffle *specific* cards from a
*   campaign-composed set into the deck one at a time — which needs those cards to already be `GameState`
*   instances (`campaignLog`/`encounterSetAside` selectors only ever match an existing instance) without putting
*   the *whole* set into the deck the way MC60's own `composeEncounterSets` reading does. `into: "setAside"` makes
*   a gathered set's cards available for a later selective pick instead.
* - `CollectionFilter.unitCostExactly`, reading `PlayerCardCommon.unitCost` (MC16 p. 5's Market price) rather than
*   `maxPrintedCost`'s printed play cost — a different number on the same card (most Market cards print cost 0).
* - `CampaignValue` `seatCount`/`divide` and `CampaignPredicate` `valueAtLeast`: MC16 p. 10's "1[per_hero] or
*   fewer cards in The Collection" is a threshold that is itself computed (the seat count), which
*   `fieldAtLeast`'s literal `amount` cannot spell, and MC16 p. 12's "for every 2 Galactic Artifacts … record 1
*   unit" is a quotient no existing `CampaignValue` combinator produced.
* - `CampaignGameQuery` `cardsInScenarioArea` (the `record`-side mirror of the in-game `scenarioArea` selector,
*   MC16 p. 10's Collection), `keywordValueSum`/`capAt` (MC16 p. 8's "units equal to the victory values … to a
*   maximum of 3" — a *sum* of the printed `Victory X` keyword, not the card count `cardsInVictoryDisplay` gives),
*   and `atMost` (`atLeast`'s complement, for "if there are no minions in play"/"no threat on the main scheme" —
*   there is no negation over `CampaignGameQuery` to spell `not(atLeast(…, 1))` instead).
* - `TargetQuery.printedId`: the Campaign Challenge side schemes print the *same* title on both mode faces
*   (16178a/16178b "Badoon Blitz", …; docs/phase7-wave3.md §1.4 emits each as its own card precisely so this can
*   tell them apart), and revealing "the standard face" is not "a side scheme named Badoon Blitz".
*
* ---------------------------------------------------------------------------------------------------------------
* TWO READINGS WORTH KNOWING ABOUT.
*
* 1. **The Market's "repeat this process as many times as you wish" is authored as a bounded, itemized list, not
*    an engine loop.** `CampaignOp` has no repeat/while construct (design §4.5's closed vocabulary), and the
*    Market is small and finite: 28 cards, exactly 4 at each of 7 price tiers (16150–16177). `marketShoppingOps`
*    below offers each tier's remaining (`excludeGranted`) cards one at a time, up to 4 times per tier per seat —
*    a hard ceiling on how many *physical* cards could ever be offered at that price, so it is complete (every
*    reachable purchase set is still reachable, by declining the tiers/slots a seat doesn't want) without a loop
*    primitive. Each slot's price is a `spend` **constant** (the tier), not "the chosen card's own price", because
*    `campaignSet`'s `unitCostExactly` filter already guarantees every option in one slot costs the same.
* 2. **MC16's own errata is applied, not the rulebook markdown's un-erratad wording.** RRG 1.8 p. 67: "RULEBOOK
*    PG. 10, CAMPAIGN INSTRUCTIONS, SETUP, BULLET 5 — Should read: 'Expert Campaign Only: **When setup ends**, in
*    player order, each player must choose 1 card from their hand and put it faceup into The Collection.'" — the
*    conversion this file was written against has no "When setup ends", so the instruction below is windowed
*    `afterMulligans` (RRG 1.8 Appendix II step 15, after hands are drawn) rather than the default
*    `afterScenarioSetup`, which is what the errata's added clause means. RRG 1.8 p. 67 also errata's Kree
*    Supremacy's reveal to "(Optional)" — already reflected in the markdown conversion this file reads, so no
*    second reading is needed there, only the optional-reveal bridge below.
*/
var CAMPAIGN_ACCEPT = cardId("accept");
var THE_MARKET = encounterSetId("the_market");
var CHALLENGE = encounterSetId("challenge");
var BADOON_HEADHUNTER_SET = encounterSetId("badoon_headhunter");
var GALACTIC_ARTIFACTS_SET = encounterSetId("galactic_artifacts");
var BADOON_BLITZ = {
	a: cardId("16178a"),
	b: cardId("16178b")
};
var GALLERY_OF_SPLENDOR = {
	a: cardId("16179a"),
	b: cardId("16179b")
};
var THERE_IS_NO_ESCAPE = {
	a: cardId("16180a"),
	b: cardId("16180b")
};
var GUERRILLA_TACTICS = {
	a: cardId("16181a"),
	b: cardId("16181b")
};
var KREE_SUPREMACY = {
	a: cardId("16182a"),
	b: cardId("16182b")
};
var BADOON_HEADHUNTER = cardId("16183");
var ON_THE_HUNT = cardId("16184");
var DEAD_TO_RIGHTS = cardId("16185");
var HEADHUNTERS_HENCHMAN = cardId("16186");
var FUGITIVE_RECOVERY = cardId("16187");
var HUJAHDARIAN_MONARCH_EGG = cardId("16127");
var MAGICAL_TEAPOT = cardId("16128");
var PHILOSOPHERS_STONE = cardId("16129");
var CRYSTAL_BALL = cardId("16130");
var YOU_STAND_ACCUSED = cardId("16116");
var PINCER_MANEUVER = cardId("16112");
var NEBULAS_SHIP_QUERY = query(["environment"], { name: "Nebula's Ship" });
var NEBULAS_SHIP = each(NEBULAS_SHIP_QUERY);
var TECHNIQUE = trait("TECHNIQUE");
/**
* Every campaign scenario composes both campaign-only encounter sets as set-aside pool cards (see the file header
* gap note on `composeEncounterSets`' `into`): the Campaign Challenge side scheme this scenario reveals, and
* whichever Badoon Headhunter cards its own setup shuffles in. `nebula` additionally composes Galactic Artifacts.
*/
function composition(prefix, citation, extraSets = []) {
	return {
		id: `${prefix}.composition.sets`,
		text: "(Not printed: makes this scenario's Campaign Challenge side scheme and Badoon Headhunter cards available to its own setup instructions below.)",
		citation,
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "composeEncounterSets",
				sets: [
					{
						kind: "const",
						value: CHALLENGE
					},
					{
						kind: "const",
						value: BADOON_HEADHUNTER_SET
					},
					...extraSets.map((set) => ({
						kind: "const",
						value: set
					}))
				],
				into: "setAside"
			}]
		}
	};
}
/** MC16 p. 4/p. 8, printed on every scenario's setup list: "Reveal the [X] side scheme (use the reverse side for expert mode)." */
function revealChallengeSideScheme(prefix, citation, name, faces) {
	const reveal = (face) => [selectCards("challenge", encounterSetAside(query([], { printedId: face }))), revealCard(chosen("challenge"), firstPlayer)];
	return [{
		id: `${prefix}.setup.reveal-standard`,
		text: `Reveal the ${name} side scheme.`,
		citation,
		whenModes: { expert: false },
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: reveal(faces.a)
		}
	}, {
		id: `${prefix}.setup.reveal-expert`,
		text: `Reveal the ${name} side scheme (use the reverse side for expert mode).`,
		citation,
		whenModes: { expert: true },
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: reveal(faces.b)
		}
	}];
}
/**
* MC16 p. 8/p. 10/p. 12/p. 14/p. 18: "Shuffle the Badoon Headhunter (183) minion into the encounter deck. Then,
* if the number of marks in the 'Headhunter Defeated?' section … is equal to or greater than: (1) …(2)…" —
* `maxTier` is how far this scenario's own printed list goes (1 for scenario 1, up to 4 for scenario 5).
*/
function headhunterLadder(prefix, citation, maxTier) {
	const rungs = [
		[1, ON_THE_HUNT],
		[2, DEAD_TO_RIGHTS],
		[3, HEADHUNTERS_HENCHMAN],
		[4, FUGITIVE_RECOVERY]
	];
	return {
		id: `${prefix}.setup.headhunter`,
		text: "Shuffle the Badoon Headhunter (183) minion into the encounter deck. Then, if the number of marks in the “Headhunter Defeated?” section of the campaign log is equal to or greater than the listed number, shuffle that card into the encounter deck as well.",
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [moveCards(encounterSetAside(query([], { printedId: BADOON_HEADHUNTER })), "encounterDeckShuffle"), ...rungs.filter(([tier]) => tier <= maxTier).map(([tier, id]) => ifThen(campaignLogAtLeast("headhunterDefeated", tier), moveCards(encounterSetAside(query([], { printedId: id })), "encounterDeckShuffle")))]
		}
	};
}
/** MC16 p. 8/p. 10/p. 12/p. 14: "If Badoon Headhunter is in the victory display, mark the box …" — a count, not a checkbox grid. */
function headhunterRecordVictory(id, citation) {
	return {
		id,
		text: "If Badoon Headhunter is in the victory display, mark the box beside this scenario in the “Headhunter Defeated?” section.",
		citation,
		step: {
			kind: "record",
			writes: [{
				field: "headhunterDefeated",
				mode: "add",
				value: {
					kind: "atLeast",
					of: {
						kind: "cardsInVictoryDisplay",
						query: { name: "Badoon Headhunter" }
					},
					amount: 1
				}
			}]
		}
	};
}
/**
* MC16 p. 10/p. 12/p. 14/p. 18, printed identically: "Expert Campaign Only: Set each player's hit points to their
* remaining hit point value recorded in the campaign log for the previous scenario." Not printed on scenario 1,
* which has nothing recorded yet.
*/
function hpSetSetup(prefix, citation) {
	return {
		id: `${prefix}.setup.hp-set`,
		text: "Expert Campaign Only: Set each player's hit points to their remaining hit point value recorded in the campaign log for the previous scenario.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "inGame",
			window: "beforeScenarioSetup",
			effects: [forEachPlayer(eachPlayer, setRemainingHitPoints(campaignLogValue("remainingHp", { seat: thatPlayer }), identityOf(thatPlayer)))]
		}
	};
}
/**
* MC16 p. 10/p. 12/p. 14/p. 18, printed identically: "Expert Campaign Only: Each player may subtract 1 unit from
* their respective 'Unspent Units' box … to heal their identity to its printed hit point value." Two instructions
* for one printed sentence, the same split `trors.ts`'s `obligationSetup` uses: the spend and the heal are on
* opposite sides of the game boundary. `healedFull` is cleared first so a declined offer this scenario cannot
* read as last scenario's acceptance.
*/
function healSetup(prefix, citation) {
	return [{
		id: `${prefix}.setup.heal-spend`,
		text: "Expert Campaign Only: Each player may subtract 1 unit from their respective “Unspent Units” box in the campaign log to heal their identity to its printed hit point value.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "forEachSeat",
				ops: [{
					kind: "clearField",
					field: "healedFull",
					seat: "self"
				}, {
					kind: "if",
					when: {
						kind: "fieldAtLeast",
						field: "units",
						amount: 1,
						seat: "self"
					},
					then: [{
						kind: "choose",
						slot: "heal",
						chooser: "eachSeat",
						optional: true,
						from: {
							kind: "cards",
							cardIds: [CAMPAIGN_ACCEPT]
						}
					}, {
						kind: "if",
						when: {
							kind: "choiceMade",
							slot: "heal"
						},
						then: [{
							kind: "spend",
							field: "units",
							seat: "self",
							amount: {
								kind: "const",
								value: 1
							}
						}, {
							kind: "setField",
							field: "healedFull",
							seat: "self",
							value: {
								kind: "const",
								value: true
							}
						}]
					}]
				}]
			}]
		}
	}, {
		id: `${prefix}.setup.heal-effect`,
		text: "(The heal half of the same sentence: each player who paid the unit begins this scenario at their full hit point value.)",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "inGame",
			window: "beforeScenarioSetup",
			effects: [forEachPlayer(eachPlayer, ifThen(campaignLogIsSet("healedFull", true, { seat: thatPlayer }), heal(damageOn(identityOf(thatPlayer)), identityOf(thatPlayer))))]
		}
	}];
}
/** MC16 p. 8/p. 10/p. 12/p. 14, printed identically: "Expert Campaign Only: Record each identity's remaining hit points." */
function hpRecordVictory$1(id, citation) {
	return {
		id,
		text: "Expert Campaign Only: Record each identity's remaining hit points in the campaign log.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "record",
			writes: [{
				field: "remainingHp",
				seat: "each",
				mode: "set",
				value: { kind: "remainingHitPointsCappedAtBase" }
			}]
		}
	};
}
/**
* MC16 p. 5: "Between scenarios, players can spend the units recorded in their campaign log to add cards from The
* Market to their deck … You may repeat this process as many times as you wish (until you have no units
* remaining)." See the file header's reading note: one `if`/`choose`/`spend`/`grantCard` group per remaining
* physical Market card at each of the 7 price tiers (4 cards per tier, 16150–16177), offered cheapest first.
* `excludeGranted` (group-wide, per `campaignSet`'s own doc) is what makes a card taken by an earlier seat or an
* earlier slot this same seat unavailable to every slot after it.
*/
function marketShoppingSetup(prefix, citation) {
	const seatOps = [];
	for (let tier = 1; tier <= 7; tier++) for (let copy = 0; copy < 4; copy++) {
		const slot = `market-${tier}-${copy}`;
		seatOps.push({
			kind: "if",
			when: {
				kind: "fieldAtLeast",
				field: "units",
				amount: tier,
				seat: "self"
			},
			then: [{
				kind: "choose",
				slot,
				chooser: "eachSeat",
				optional: true,
				skipWhenEmpty: true,
				from: {
					kind: "campaignSet",
					encounterSetId: THE_MARKET,
					excludeGranted: true,
					filter: { unitCostExactly: tier }
				}
			}, {
				kind: "if",
				when: {
					kind: "choiceMade",
					slot
				},
				then: [
					{
						kind: "spend",
						field: "units",
						seat: "self",
						amount: {
							kind: "const",
							value: tier
						}
					},
					{
						kind: "grantCard",
						seat: "self",
						card: {
							kind: "choice",
							slot
						},
						permanence: "campaign"
					},
					{
						kind: "appendToList",
						field: "marketCards",
						seat: "self",
						value: {
							kind: "choice",
							slot
						}
					}
				]
			}]
		});
	}
	return {
		id: `${prefix}.setup.market`,
		text: "Between scenarios, players can spend the units recorded in their campaign log to add cards from The Market to their deck. Only one copy of each card from The Market can be used during a campaign for the players as a group.",
		citation,
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "forEachSeat",
				ops: seatOps
			}]
		}
	};
}
var GMW_CAMPAIGN_DEFINITION = {
	campaignId: GMW_CAMPAIGN.id,
	version: "1",
	logFields: [
		{
			id: "units",
			label: "Unspent Units",
			scope: "perSeat",
			type: {
				kind: "number",
				min: 0
			},
			citation: "MC16 p. 5"
		},
		{
			id: "marketCards",
			label: "Market Cards in Player's Deck",
			scope: "perSeat",
			type: { kind: "cardList" },
			citation: "MC16 p. 5"
		},
		{
			id: "remainingHp",
			label: "Remaining hit points",
			scope: "perSeat",
			type: {
				kind: "number",
				min: 0
			},
			whenModes: { expertCampaign: true },
			citation: "MC16 p. 5"
		},
		{
			id: "healedFull",
			label: "Healed to printed hit points this scenario",
			scope: "perSeat",
			type: { kind: "flag" },
			whenModes: { expertCampaign: true },
			citation: "MC16 p. 10"
		},
		{
			id: "headhunterDefeated",
			label: "Headhunter Defeated?",
			scope: "shared",
			type: {
				kind: "number",
				min: 0,
				max: 4
			},
			citation: "MC16 p. 8"
		},
		{
			id: "galacticArtifacts",
			label: "Galactic Artifacts Side Schemes in the Victory Display",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC16 p. 12"
		},
		{
			id: "collection",
			label: "Cards in The Collection",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC16 p. 10"
		},
		{
			id: "collectionCount",
			label: "Cards in The Collection (count)",
			scope: "shared",
			type: {
				kind: "number",
				min: 0
			},
			citation: "MC16 p. 10"
		},
		{
			id: "powerStoneControl",
			label: "Power Stone Control",
			scope: "shared",
			type: { kind: "cardRef" },
			citation: "MC16 p. 15"
		},
		{
			id: "evasionCounters",
			label: "Evasion Counters",
			scope: "shared",
			type: {
				kind: "number",
				min: 0
			},
			citation: "MC16 p. 15"
		},
		{
			id: "kreeSupremacyRevealed",
			label: "Kree Supremacy revealed",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC16 p. 18"
		},
		...GMW_BALANCED_LOG_FIELDS
	],
	loss: {
		retry: "byInstruction",
		retryBaseline: "nodeStart",
		citation: "MC16 p. 4"
	},
	elimination: {
		id: "mc16.elimination.rejoin",
		text: "In an expert campaign, if a player is defeated during a scenario that their teammates go on to win, the defeated player does not participate in the Victory steps of that scenario. However, that player can rejoin their teammates for the next scenario, healing their identity to its printed hit point value.",
		citation: "MC16 p. 5; ruling June 2, 2026 (3) #1",
		whenModes: { expertCampaign: true },
		rejoinAtPrintedHitPoints: { field: "remainingHp" }
	},
	graph: {
		kind: "linear",
		nodes: [
			{
				id: "brotherhood-of-badoon",
				label: "Scenario #1 - Brotherhood of Badoon",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("brotherhood-of-badoon")
				},
				composition: [composition("mc16.s1", "MC16 p. 8")],
				setup: [
					{
						id: "mc16.s1.setup.identity",
						text: "Each player records their identity in the campaign log found on pages 22 and 23 of this rulebook. (Players cannot switch identities during a campaign.)",
						citation: "MC16 p. 8",
						step: {
							kind: "betweenGames",
							ops: []
						}
					},
					...revealChallengeSideScheme("mc16.s1", "MC16 p. 8", "Badoon Blitz", BADOON_BLITZ),
					headhunterLadder("mc16.s1", "MC16 p. 8", 0),
					{
						id: "mc16.s1.setup.expert-minion",
						text: "Expert Campaign Only: In player order, each player must discard cards from the top of the encounter deck until they discard a minion, then put that minion into play engaged with them.",
						citation: "MC16 p. 8",
						whenModes: { expertCampaign: true },
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [forEachPlayer(eachPlayer, [discardEncounterUntil(query(["minion"]), "foundMinion"), putIntoPlay(chosen("foundMinion"), thatPlayer)])]
						}
					}
				],
				victory: [
					{
						id: "mc16.s1.victory.units",
						text: "Record units in each player's “Unspent Units” box: 1 for each player; up to 3 equal to the victory values on encounter cards in the victory display; 1 if there are no minions in play; 1 if the main scheme is on stage 1B (Terrestrial Invasion).",
						citation: "MC16 p. 8",
						step: {
							kind: "record",
							writes: [
								{
									field: "units",
									seat: "each",
									mode: "add",
									value: {
										kind: "const",
										value: 1
									}
								},
								{
									field: "units",
									seat: "each",
									mode: "add",
									value: {
										kind: "capAt",
										of: {
											kind: "keywordValueSum",
											query: {},
											keyword: "victory"
										},
										amount: 3
									}
								},
								{
									field: "units",
									seat: "each",
									mode: "add",
									value: {
										kind: "atMost",
										of: {
											kind: "cardsInPlay",
											query: { categories: ["minion"] }
										},
										amount: 0
									}
								},
								{
									field: "units",
									seat: "each",
									mode: "add",
									value: {
										kind: "equals",
										of: { kind: "mainSchemeStageNumber" },
										amount: 1
									}
								}
							]
						}
					},
					headhunterRecordVictory("mc16.s1.victory.headhunter", "MC16 p. 8"),
					hpRecordVictory$1("mc16.s1.victory.hp", "MC16 p. 8")
				]
			},
			{
				id: "infiltrate-the-museum",
				label: "Scenario #2 - Infiltrate the Museum",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("infiltrate-the-museum")
				},
				composition: [composition("mc16.s2", "MC16 p. 10"), spacePiratesComposition],
				scenarioRuleSpecs: MUSEUM_BALANCED_RULES,
				setup: [
					marketShoppingSetup("mc16.s2", "MC16 p. 5"),
					...revealChallengeSideScheme("mc16.s2", "MC16 p. 10", "Gallery of Splendor", GALLERY_OF_SPLENDOR),
					expertGallerySetup,
					trimStandardSetup,
					headhunterLadder("mc16.s2", "MC16 p. 10", 1),
					hpSetSetup("mc16.s2", "MC16 p. 10"),
					...healSetup("mc16.s2", "MC16 p. 10"),
					{
						id: "mc16.s2.setup.collection",
						text: "Expert Campaign Only: When setup ends, in player order, each player must choose 1 card from their hand and put it faceup into The Collection.",
						citation: "RRG 1.8 p. 67 errata; MC16 p. 10 bullet 5",
						whenModes: { expertCampaign: true },
						step: {
							kind: "inGame",
							window: "afterMulligans",
							effects: [forEachPlayer(eachPlayer, [{
								kind: "chooseCards",
								slot: "toCollection",
								from: {
									kind: "zone",
									zone: "hand",
									player: thatPlayer
								},
								chooser: thatPlayer,
								min: 1,
								max: 1
							}, moveCards(cards(chosen("toCollection")), { scenarioArea: "The Collection" })])]
						}
					}
				],
				victory: [
					{
						id: "mc16.s2.victory.units",
						text: "Record units in each player's “Unspent Units” box (add to units already held): 1 for each player; up to 3 equal to the victory values on encounter cards in the victory display; 1 if there is no threat on the main scheme; the title of each player card in The Collection.",
						citation: "MC16 p. 10",
						step: {
							kind: "record",
							writes: [
								{
									field: "units",
									seat: "each",
									mode: "add",
									value: {
										kind: "const",
										value: 1
									}
								},
								{
									field: "units",
									seat: "each",
									mode: "add",
									value: {
										kind: "capAt",
										of: {
											kind: "keywordValueSum",
											query: {},
											keyword: "victory"
										},
										amount: 3
									}
								},
								{
									field: "units",
									seat: "each",
									mode: "add",
									value: {
										kind: "atMost",
										of: {
											kind: "threatOn",
											query: { categories: ["mainScheme"] }
										},
										amount: 0
									}
								},
								{
									field: "collection",
									mode: "append",
									value: {
										kind: "cardsInScenarioArea",
										name: "The Collection",
										query: { categories: [
											"ally",
											"support",
											"upgrade"
										] }
									}
								},
								{
									field: "collectionCount",
									mode: "set",
									value: {
										kind: "count",
										of: {
											kind: "cardsInScenarioArea",
											name: "The Collection",
											query: { categories: [
												"ally",
												"support",
												"upgrade"
											] }
										}
									}
								}
							]
						}
					},
					{
						id: "mc16.s2.victory.collection-bonus",
						text: "Record 1 unit for each player if there are 1[per_hero] or fewer cards in The Collection.",
						citation: "MC16 p. 10",
						step: {
							kind: "betweenGames",
							ops: [{
								kind: "if",
								when: {
									kind: "not",
									of: {
										kind: "valueAtLeast",
										value: {
											kind: "field",
											field: "collectionCount"
										},
										amount: {
											kind: "sum",
											of: [{ kind: "seatCount" }, {
												kind: "const",
												value: 1
											}]
										}
									}
								},
								then: [{
									kind: "forEachSeat",
									ops: [{
										kind: "addToField",
										field: "units",
										seat: "self",
										value: {
											kind: "const",
											value: 1
										}
									}]
								}]
							}]
						}
					},
					headhunterRecordVictory("mc16.s2.victory.headhunter", "MC16 p. 10"),
					hpRecordVictory$1("mc16.s2.victory.hp", "MC16 p. 10")
				]
			},
			{
				id: "escape-the-museum",
				label: "Scenario #3 - Escape the Museum",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("escape-the-museum")
				},
				composition: [composition("mc16.s3", "MC16 p. 12")],
				setup: [
					marketShoppingSetup("mc16.s3", "MC16 p. 5"),
					...revealChallengeSideScheme("mc16.s3", "MC16 p. 12", "“There Is No Escape”", THERE_IS_NO_ESCAPE),
					{
						id: "mc16.s3.setup.collection-remove",
						text: "Each player must search their deck, discard pile, and hand for each of their cards recorded in the “Cards in The Collection” section of the campaign log, then remove those cards from the game. Each player draws up to their hand size.",
						citation: "MC16 p. 12",
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [moveCards(campaignLogCards("collection"), "removedFromGame")]
						}
					},
					headhunterLadder("mc16.s3", "MC16 p. 12", 2),
					hpSetSetup("mc16.s3", "MC16 p. 12"),
					...healSetup("mc16.s3", "MC16 p. 12"),
					{
						id: "mc16.s3.setup.expert-attachment",
						text: "Expert Campaign Only: In player order, each player must discard cards from the top of the encounter deck until they discard an attachment, then reveal that card.",
						citation: "MC16 p. 12",
						whenModes: { expertCampaign: true },
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [forEachPlayer(eachPlayer, [discardEncounterUntil(query(["attachment"]), "foundAttachment"), revealCard(chosen("foundAttachment"), thatPlayer)])]
						}
					}
				],
				victory: [
					{
						id: "mc16.s3.victory.units",
						text: "Record units in each player's “Unspent Units” box (add to units already held): 1 for each player; up to 3 equal to the victory values on encounter cards in the victory display; record the title of each Galactic Artifacts side scheme in the victory display.",
						citation: "MC16 p. 12",
						step: {
							kind: "record",
							writes: [
								{
									field: "units",
									seat: "each",
									mode: "add",
									value: {
										kind: "const",
										value: 1
									}
								},
								{
									field: "units",
									seat: "each",
									mode: "add",
									value: {
										kind: "capAt",
										of: {
											kind: "keywordValueSum",
											query: {},
											keyword: "victory"
										},
										amount: 3
									}
								},
								...[
									HUJAHDARIAN_MONARCH_EGG,
									MAGICAL_TEAPOT,
									PHILOSOPHERS_STONE,
									CRYSTAL_BALL
								].map((name) => ({
									field: "galacticArtifacts",
									mode: "append",
									value: {
										kind: "cardsInVictoryDisplay",
										query: {
											categories: ["sideScheme"],
											printedId: name
										}
									}
								}))
							]
						}
					},
					{
						id: "mc16.s3.victory.artifact-bonus",
						text: "For every 2 Galactic Artifacts side schemes in the victory display, record 1 unit for each player.",
						citation: "MC16 p. 12",
						step: {
							kind: "betweenGames",
							ops: [{
								kind: "forEachSeat",
								ops: [{
									kind: "addToField",
									field: "units",
									seat: "self",
									value: {
										kind: "divide",
										of: {
											kind: "count",
											field: "galacticArtifacts"
										},
										by: 2,
										round: "down"
									}
								}]
							}]
						}
					},
					headhunterRecordVictory("mc16.s3.victory.headhunter", "MC16 p. 12"),
					hpRecordVictory$1("mc16.s3.victory.hp", "MC16 p. 12")
				]
			},
			{
				id: "nebula",
				label: "Scenario #4 - Nebula",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("nebula")
				},
				composition: [composition("mc16.s4", "MC16 p. 14", [GALACTIC_ARTIFACTS_SET])],
				scenarioRuleSpecs: NEBULA_BALANCED_RULES,
				setup: [
					marketShoppingSetup("mc16.s4", "MC16 p. 5"),
					...revealChallengeSideScheme("mc16.s4", "MC16 p. 14", "Guerrilla Tactics", GUERRILLA_TACTICS),
					{
						id: "mc16.s4.setup.artifacts",
						text: "Shuffle each Galactic Artifacts side scheme recorded in the “Galactic Artifacts Side Schemes in the Victory Display” section of the campaign log into the encounter deck. Perform the following for each specified side scheme shuffled in this way: Hujadarian Monarch Egg: place 1 evasion counter on Nebula's Ship. Magical Teapot: deal the first player 1 facedown encounter card. Philosopher's Stone: give Nebula 1 facedown boost card. Crystal Ball: give Nebula a tough status card.",
						citation: "MC16 p. 14",
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [
								moveCards(campaignLogCards("galacticArtifacts"), "encounterDeckShuffle"),
								ifThen(campaignLogHas("galacticArtifacts", HUJAHDARIAN_MONARCH_EGG), addCounters("evasion", 1, NEBULAS_SHIP)),
								ifThen(campaignLogHas("galacticArtifacts", MAGICAL_TEAPOT), dealEncounterCard(firstPlayer)),
								ifThen(campaignLogHas("galacticArtifacts", PHILOSOPHERS_STONE), giveBoostCard(theVillain)),
								ifThen(campaignLogHas("galacticArtifacts", CRYSTAL_BALL), giveTough(theVillain))
							]
						}
					},
					headhunterLadder("mc16.s4", "MC16 p. 14", 3),
					hpSetSetup("mc16.s4", "MC16 p. 14"),
					...healSetup("mc16.s4", "MC16 p. 14"),
					{
						id: "mc16.s4.setup.expert-technique",
						text: "Expert Campaign Only: Discard cards from the top of the encounter deck until a Technique attachment is discarded this way, then attach that card to Nebula.",
						citation: "MC16 p. 14",
						whenModes: { expertCampaign: true },
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [discardEncounterUntil(query(["attachment"], { trait: TECHNIQUE }), "foundTechnique"), attachCard(chosen("foundTechnique"), theVillain)]
						}
					}
				],
				victory: [
					{
						id: "mc16.s4.victory.units",
						text: "Record units in each player's “Unspent Units” box (add to units already held): 1 for each player; up to 3 equal to the victory values on encounter cards in the victory display; 1 if there are 1 or fewer evasion counters on Nebula's Ship; 1 if the main scheme is on stage 1B (The Art of Evasion).",
						citation: "MC16 p. 14/p. 15",
						step: {
							kind: "record",
							writes: [
								{
									field: "units",
									seat: "each",
									mode: "add",
									value: {
										kind: "const",
										value: 1
									}
								},
								{
									field: "units",
									seat: "each",
									mode: "add",
									value: {
										kind: "capAt",
										of: {
											kind: "keywordValueSum",
											query: {},
											keyword: "victory"
										},
										amount: 3
									}
								},
								{
									field: "units",
									seat: "each",
									mode: "add",
									value: {
										kind: "atMost",
										of: {
											kind: "countersOn",
											query: NEBULAS_SHIP_QUERY,
											counter: "evasion"
										},
										amount: 1
									}
								},
								{
									field: "units",
									seat: "each",
									mode: "add",
									value: {
										kind: "equals",
										of: { kind: "mainSchemeStageNumber" },
										amount: 1
									}
								}
							]
						}
					},
					headhunterRecordVictory("mc16.s4.victory.headhunter", "MC16 p. 15"),
					{
						id: "mc16.s4.victory.power-stone",
						text: "If the Power Stone is attached to an identity, record that identity's name in the “Power Stone Control” section. Record the number of evasion counters on Nebula's Ship in the “Evasion Counters” section.",
						citation: "MC16 p. 15",
						step: {
							kind: "record",
							writes: [{
								field: "powerStoneControl",
								mode: "set",
								value: {
									kind: "cardsInPlay",
									query: {
										categories: ["identity"],
										hasAttachment: { name: "Power Stone" }
									}
								}
							}, {
								field: "evasionCounters",
								mode: "set",
								value: {
									kind: "countersOn",
									query: NEBULAS_SHIP_QUERY,
									counter: "evasion"
								}
							}]
						}
					},
					hpRecordVictory$1("mc16.s4.victory.hp", "MC16 p. 15")
				]
			},
			{
				id: "ronan-the-accuser",
				label: "Scenario #5 - Ronan the Accuser",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("ronan-the-accuser")
				},
				composition: [composition("mc16.s5", "MC16 p. 18")],
				scenarioRuleSpecs: RONAN_BALANCED_RULES,
				setup: [
					marketShoppingSetup("mc16.s5", "MC16 p. 5"),
					milanoModsPick,
					milanoModsAttach,
					kreeSupremacyShuffleSetup,
					{
						id: "mc16.s5.setup.kree-decide",
						when: kreeRevealIsPrinted,
						text: "(Optional) Reveal the Kree Supremacy side scheme (use the reverse side for expert mode).",
						citation: "RRG 1.8 p. 67 errata; MC16 p. 18",
						step: {
							kind: "betweenGames",
							ops: [
								{
									kind: "clearField",
									field: "kreeSupremacyRevealed"
								},
								{
									kind: "choose",
									slot: "kree",
									chooser: "group",
									optional: true,
									from: {
										kind: "cards",
										cardIds: [CAMPAIGN_ACCEPT]
									}
								},
								{
									kind: "if",
									when: {
										kind: "choiceMade",
										slot: "kree"
									},
									then: [{
										kind: "setField",
										field: "kreeSupremacyRevealed",
										value: {
											kind: "const",
											value: true
										}
									}]
								}
							]
						}
					},
					{
						id: "mc16.s5.setup.kree-reveal-standard",
						when: kreeRevealIsPrinted,
						text: "(Optional) Reveal the Kree Supremacy side scheme.",
						citation: "RRG 1.8 p. 67 errata; MC16 p. 18",
						whenModes: { expert: false },
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [ifThen(campaignLogIsSet("kreeSupremacyRevealed", true), [selectCards("kree", encounterSetAside(query([], { printedId: KREE_SUPREMACY.a }))), revealCard(chosen("kree"), firstPlayer)])]
						}
					},
					{
						id: "mc16.s5.setup.kree-reveal-expert",
						when: kreeRevealIsPrinted,
						text: "(Optional) Reveal the Kree Supremacy side scheme (use the reverse side for expert mode).",
						citation: "RRG 1.8 p. 67 errata; MC16 p. 18",
						whenModes: { expert: true },
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [ifThen(campaignLogIsSet("kreeSupremacyRevealed", true), [selectCards("kree", encounterSetAside(query([], { printedId: KREE_SUPREMACY.b }))), revealCard(chosen("kree"), firstPlayer)])]
						}
					},
					{
						id: "mc16.s5.setup.you-stand-accused",
						text: "If a player's identity was recorded in the “Power Stone Control” section of the campaign log, search the encounter deck and discard pile for one copy of the “You Stand Accused!” (116) treachery, then deal that card to that player as a facedown encounter card.",
						citation: "MC16 p. 18",
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [ifThen(campaignLogIsSet("powerStoneControl", true), [
								selectCards("accused", oneCopyOf(encounterCards(["deck", "discard"], { printedId: YOU_STAND_ACCUSED }))),
								dealAsEncounterCard(chosen("accused"), controllerOf(each(query(["identity"], inCampaignLogField("powerStoneControl"))))),
								shuffleEncounterDeck()
							])]
						}
					},
					{
						id: "mc16.s5.setup.pincer-maneuver",
						text: "Search the encounter deck and discard pile for one copy of the Pincer Maneuver (112) side scheme and reveal it. Place X[per_hero] additional threat on Pincer Maneuver, where X is equal to 3 minus the recorded number in the Evasion Counters section of the campaign log.",
						citation: "MC16 p. 18",
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [
								selectCards("pincer", oneCopyOf(encounterCards(["deck", "discard"], { printedId: PINCER_MANEUVER }))),
								revealCard(chosen("pincer"), firstPlayer),
								shuffleEncounterDeck(),
								forEachPlayer(eachPlayer, placeThreat(max(0, {
									kind: "scaled",
									value: campaignLogValue("evasionCounters"),
									times: -1,
									plus: 3
								}), chosen("pincer")))
							]
						}
					},
					headhunterLadder("mc16.s5", "MC16 p. 18", 4),
					hpSetSetup("mc16.s5", "MC16 p. 18"),
					...healSetup("mc16.s5", "MC16 p. 18"),
					{
						id: "mc16.s5.setup.expert-threat",
						text: "Expert Campaign Only: Place an additional 1[per_hero] threat on the main scheme.",
						citation: "MC16 p. 18",
						whenModes: { expertCampaign: true },
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [forEachPlayer(eachPlayer, placeThreat(1, theMainScheme))]
						}
					}
				],
				victory: [{
					id: "mc16.s5.victory.win",
					text: "Ronan the Accuser is defeated and the players win the campaign! Read the conclusion on the next page!",
					citation: "MC16 p. 18",
					step: {
						kind: "betweenGames",
						ops: []
					}
				}],
				defeat: [{
					id: "mc16.s5.defeat.lose-campaign",
					text: "Expert Campaign Only: If the players lose this game, Ronan the Accuser claims the Power Stone and the players lose the campaign.",
					citation: "MC16 p. 18",
					whenModes: { expertCampaign: true },
					step: {
						kind: "betweenGames",
						ops: [{
							kind: "endCampaign",
							result: "lost"
						}]
					}
				}]
			}
		]
	}
};
// ../cards/src/campaigns/mojo.ts
/**
* MojoMania — the sixth `CampaignDefinition` (after `trors.ts`, `gmw.ts`, `mts.ts`, `sm.ts`, `mut_gen.ts`), and the first
* box with no campaign-specific cards: three scenarios (MaGog, Spiral, Mojo) played in order, a card carried from one
* to the next, and Longshot.
*
* Source of truth: the MojoMania insert ("insert p. N", Hall of Heroes' scan of the rulebook,
* https://hallofheroeslcg.com/wp-content/uploads/2022/11/mojomania-insert.pdf): the campaign rules are pp. 4-5, the
* three scenarios' Campaign Instructions pp. 9, 13-14 and 17. The campaign log is the back cover, which the scan does
* not include, so the log fields below are read off the instructions that name them, not off the printed sheet.
* Also `docs/phase7-wave6.md` §3.72, §4.1 (Q33, Q41-Q43) and ruling April 30, 2026 (3) #1.
*
* ---------------------------------------------------------------------------------------------------------------
* MODELING
*
* - **Loss** (insert p. 4): "they may reset the scenario and try again with no penalty": `retry: "free"`, no DEFEAT
*   block, and the log is restored to the node's start (`retryBaseline`), so a lost game checks off nothing.
* - **Modular sets** (insert pp. 9, 13, 17). The campaign decides *which* sets a scenario uses, because the printed
*   restriction ("You cannot choose to use modular encounter sets that are checked off") is a rule about the choice, and
*   the choice is what the log can see. `modularSets` is a `strikeList` of the six genre sets, a struck option being a
*   checked-off box; `modularPicked` is the working list a setup writes its picks to, in the order they were made, which
*   the game builder reads (`mojoModularSetPicks`) and Victory checks off. Scenario 1 (no printed bullet; one set,
*   "1 random genre set recommended", insert p. 7) offers the six sets; scenario 2 picks 3 unchecked ones; scenario 3
*   picks 1 + one per player ("If there are not enough sets remaining, you may choose checked-off sets once all
*   others are chosen"): each pick offers an unchecked set while one is left, and only then a checked-off one.
* - **Longshot** (insert pp. 2, 9, 13-14, 17). Composed set aside at every node. Scenario 1 shuffles him in; Victory
*   records `longshotInPlay` (by printed id: the wolv hero pack has an ally named Longshot too). Scenarios 2 and 3: if
*   he was in play, one player (any seat, chosen by the players) may reveal him (ruling Apr 30, 2026 (3) #1: his When
*   Revealed resolves); otherwise, or if they decline, he is shuffled into the encounter deck (owner, 2026-10-03).
* - **Working fields** are per-seat and so cannot be `hidden` (the log keeps one hidden value per field, not one per
*   seat); the per-seat and pick-list ones are marked `working` instead, which only keeps them off the Dossier.
* - **The recorded card** (insert pp. 9, 14, 13, 17). Victory of scenarios 1 and 2 asks each player which support or
*   upgrade they control costing at most 2 (3 when The Champion is on its BOOING CROWD side, scenario 1; when there is
*   less than 10 per player threat on the main scheme, scenario 2) to record, never one with a dash cost. The game's
*   facts are written to per-seat working fields by `record` instructions, and the player's choice is a between-games
*   `choose` over them: the in-play cards of that seat within the cap, less the cards printing a dash. The pick is
*   appended to `recordedCards`. Scenarios 2 and 3 put each recorded card into play from any player's deck, then add
*   threat to the main scheme equal to the total cost.
* - **Expert campaign** (insert p. 5): remaining hit points are recorded after a win (capped at base) and restored at
*   the next setup; the heal is dealing yourself one facedown encounter card, and a defeated player (recorded hit
*   points 0) must take it to rejoin (the token of `mts.ts`/`mut_gen.ts`, docs/phase7-wave6.md §4.1 Q11, here a card).
*
* ---------------------------------------------------------------------------------------------------------------
* NOT AUTHORED (each a recorded question, see the handoff): the insert's own words are ambiguous in four places, each
* built as the most literal reading (Longshot's two were decided by the owner on 2026-10-03: a declined Longshot is
* shuffled in, and any seat may reveal him): an X-cost card is not a "—" cost and may be recorded; a cost is the printed cost.
*/
var MOJO_ID = campaignId("mojo");
/** Insert p. 2: the six genre sets, "used in any scenario"; the ids of `MOJO_ENCOUNTER_SETS`. */
var MOJO_GENRE_SETS = [
	"crime",
	"fantasy",
	"horror",
	"sci-fi",
	"sitcom",
	"western"
];
/** Insert p. 2: the one-card modular set. */
var LONGSHOT_SET = encounterSetId("longshot");
/** The MojoMania Longshot ally (39071); the wolv pack's hero ally of the same name is a different card. */
var LONGSHOT = cardId("39071");
var BOOING_CROWD = trait("BOOING CROWD");
/**
* Support and upgrade cards that print a dash for their cost ("Players cannot choose cards without a cost (i.e. that
* have a cost of '—')", insert pp. 9 and 14). The content record emits a dash as cost 0 with `specialCost: "dash"`, which
* a cost ceiling cannot tell from a free card, so they are listed from the pool and taken out of the offered cards.
*/
var DASH_COST_IDS = [...PLAYABLE_CARDS, ...DATA_ONLY_CARDS].filter((card) => (card.type === "support" || card.type === "upgrade") && "specialCost" in card && card.specialCost === "dash").map((card) => card.id);
var constant$4 = (value) => ({
	kind: "const",
	value
});
var field$4 = (id) => ({
	kind: "field",
	field: id
});
var seatField$2 = (id) => ({
	kind: "field",
	field: id,
	seat: "self"
});
var choiceOf$3 = (slot) => ({
	kind: "choice",
	slot
});
var count = (id) => ({
	kind: "count",
	field: id
});
var flagSet$1 = (id) => ({
	kind: "fieldIsSet",
	field: id
});
var not = (of) => ({
	kind: "not",
	of
});
/** Not printed: makes Longshot available to this scenario's setup as a set-aside card (`mut_gen.ts`'s precedent). */
function composeLongshot(prefix, citation) {
	return {
		id: `${prefix}.composition.longshot`,
		text: "Longshot waits to the side for this issue, ready to be revealed or shuffled into the encounter deck.",
		citation,
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "composeEncounterSets",
				sets: [constant$4(LONGSHOT_SET)],
				into: "setAside"
			}]
		}
	};
}
/** Insert p. 9: "Shuffle the Longshot ally (71) into the encounter deck." */
var shuffleLongshotIn = (id, citation) => ({
	id,
	text: "Shuffle the Longshot ally (71) into the encounter deck.",
	citation,
	step: {
		kind: "inGame",
		window: DEFAULT_CAMPAIGN_WINDOW,
		effects: [moveCards(encounterSetAside({ printedId: LONGSHOT }), "encounterDeckShuffle")]
	}
});
/**
* Insert pp. 13 and 17: "If the Longshot ally (71) was in play at the end of the last scenario, one player may reveal
* him. Otherwise, shuffle him into the encounter deck." Revealing him resolves his When Revealed (ruling Apr 30, 2026
* (3) #1): `revealSetAside`. The "one player" is any seat the players choose (Q69); declining shuffles him in (Q68).
*/
var revealOrShuffleLongshot = (id, citation) => ({
	id,
	text: "If the Longshot ally (71) was in play at the end of the last scenario, one player may reveal him. Otherwise, shuffle him into the encounter deck.",
	citation,
	step: {
		kind: "inGame",
		window: DEFAULT_CAMPAIGN_WINDOW,
		effects: [ifThen(campaignLogIsSet("longshotInPlay", true), chooseOneBy(firstPlayer, option("Reveal Longshot", choosePlayer("revealer", firstPlayer), revealSetAside({ printedId: LONGSHOT }, chosenPlayer("revealer"))), option("Shuffle him into the encounter deck", moveCards(encounterSetAside({ printedId: LONGSHOT }), "encounterDeckShuffle"))), moveCards(encounterSetAside({ printedId: LONGSHOT }), "encounterDeckShuffle"))]
	}
});
/** Insert pp. 9 and 14: "Record in the campaign log whether the Longshot ally (71) is in play." */
var longshotRecord = (id, citation) => ({
	id,
	text: "Record in the campaign log whether the Longshot ally (71) is in play.",
	citation,
	step: {
		kind: "record",
		writes: [{
			field: "longshotInPlay",
			mode: "set",
			value: {
				kind: "atLeast",
				of: {
					kind: "cardsInPlay",
					query: { printedId: LONGSHOT }
				},
				amount: 1
			}
		}]
	}
});
var UNCHECKED = {
	kind: "fieldOptions",
	field: "modularSets",
	unstruckOnly: true
};
var ALL_SETS = {
	kind: "fieldOptions",
	field: "modularSets"
};
/** A source minus the sets already picked for this scenario (excluded by exact id: they are option strings). */
var lessPicked = (from) => ({
	kind: "excludingTitles",
	from,
	titlesIn: field$4("modularPicked")
});
/** One pick: the group chooses a set from `from` and the pick is appended to `modularPicked` (and `modularFresh`). */
var pick = (slot, from, fresh) => [
	{
		kind: "choose",
		slot,
		chooser: "group",
		from: lessPicked(from)
	},
	{
		kind: "appendToList",
		field: "modularPicked",
		value: choiceOf$3(slot)
	},
	...fresh ? [{
		kind: "appendToList",
		field: "modularFresh",
		value: choiceOf$3(slot)
	}] : []
];
var clearWorking = [{
	kind: "clearField",
	field: "modularPicked"
}, {
	kind: "clearField",
	field: "modularFresh"
}];
/**
* Scenario 1 (not printed: insert p. 7's "1 modular set (1 random genre set recommended)"): one genre set, any of the
* six since none is checked off yet.
*/
function modularSetsFirst(id, citation) {
	return {
		id,
		text: "Choose this issue's genre set from the six. Nothing is checked off yet, so any of them may be chosen.",
		citation,
		step: {
			kind: "betweenGames",
			ops: [...clearWorking, ...pick("set1", UNCHECKED, true)]
		}
	};
}
/** Insert p. 13: "You cannot choose to use modular encounter sets that are checked off in the campaign log." */
function modularSetsSecond(id, citation) {
	return {
		id,
		text: "You cannot choose to use modular encounter sets that are checked off in the campaign log.",
		citation,
		step: {
			kind: "betweenGames",
			ops: [
				...clearWorking,
				...pick("set1", UNCHECKED, true),
				...pick("set2", UNCHECKED, true),
				...pick("set3", UNCHECKED, true)
			]
		}
	};
}
/**
* "1 + 1[per_hero]" sets are picked (insert p. 16: "Choose 1 modular set, plus 1[per_hero] additional modular sets"),
* so pick `i` runs when `i <= 1 + seats`. Each pick offers an unchecked set while one remains (`6 - checked - fresh
* picks >= 1`), and only then a checked-off one: insert p. 17, "If there are not enough sets remaining, you may choose
* checked-off sets once all others are chosen."
*/
function modularSetsThird(id, citation) {
	const uncheckedLeft = {
		kind: "valueAtLeast",
		value: {
			kind: "difference",
			of: [
				constant$4(MOJO_GENRE_SETS.length),
				count("modularSets"),
				count("modularFresh")
			]
		},
		amount: constant$4(1)
	};
	const slots = [
		1,
		2,
		3,
		4,
		5
	].map((n) => ({
		kind: "if",
		when: n === 1 ? {
			kind: "valueAtLeast",
			value: constant$4(1),
			amount: constant$4(1)
		} : {
			kind: "valueAtLeast",
			value: { kind: "seatCount" },
			amount: constant$4(n - 1)
		},
		then: [{
			kind: "if",
			when: uncheckedLeft,
			then: pick(`set${n}`, UNCHECKED, true),
			else: pick(`checked${n}`, ALL_SETS, false)
		}]
	}));
	return {
		id,
		text: "You cannot choose to use modular encounter sets that are checked off in the campaign log. If there are not enough sets remaining, you may choose checked-off sets once all others are chosen.",
		citation,
		step: {
			kind: "betweenGames",
			ops: [...clearWorking, ...slots]
		}
	};
}
/** Insert pp. 9 and 14: "Check off the name of the modular encounter set used in this scenario in the campaign log." */
var checkOffSets = (id, citation, plural) => ({
	id,
	text: plural ? "Check off the name of each modular encounter set used in this scenario in the campaign log." : "Check off the name of the modular encounter set used in this scenario in the campaign log.",
	citation,
	step: {
		kind: "betweenGames",
		ops: [{
			kind: "strike",
			field: "modularSets",
			option: field$4("modularPicked")
		}]
	}
});
/**
* The modular sets a composed log chose for the node about to be played, in the order picked: what the game builder
* hands `wave6Scenario` (`modularSetIds`; for Mojo's scenario `setAsideModularSetIds`, the first being the one that
* Mojo 1B brings in). The campaign decides them (`modularSetsSecond`/`modularSetsThird`), the builder does not.
*/
function mojoModularSetPicks(log) {
	const value = log.shared["modularPicked"];
	return value?.kind === "strikeList" ? value.struck : [];
}
/** A support or upgrade the seat controls, printed cost `max` or less (`maxPrintedCost` reads events as 0; none are). */
var controlledWithin$1 = (max) => ({
	categories: ["support", "upgrade"],
	controller: "you",
	maxPrintedCost: max
});
/**
* Not printed: reads the finished game into the working fields the choice below offers from, because a `record`
* instruction reads a game and a `choose` reads the log. Per seat: the supports and upgrades they control within each
* cost cap, and the dash-cost ones they control. Shared: `championBooing` (scenario 1) or the main scheme's threat and
* the number of players who started (scenario 2).
*/
function recordCandidates$1(id, citation, cap) {
	return {
		id,
		text: "Note each player's supports and upgrades in play within the cost limit, and the main scheme's side or threat, so the card to record can be chosen.",
		citation,
		step: {
			kind: "record",
			writes: [
				...cap === "champion" ? [{
					field: "championBooing",
					mode: "set",
					value: {
						kind: "atLeast",
						of: {
							kind: "cardsInPlay",
							query: {
								categories: ["environment"],
								name: "The Champion",
								trait: BOOING_CROWD
							}
						},
						amount: 1
					}
				}] : [{
					field: "mainSchemeThreat",
					mode: "set",
					value: {
						kind: "threatOn",
						query: { categories: ["mainScheme"] }
					}
				}, {
					field: "playersStarted",
					mode: "set",
					value: { kind: "playersInScenario" }
				}],
				{
					field: "candidatesLow",
					seat: "each",
					mode: "set",
					value: {
						kind: "cardsInPlay",
						query: controlledWithin$1(2)
					}
				},
				{
					field: "candidatesHigh",
					seat: "each",
					mode: "set",
					value: {
						kind: "cardsInPlay",
						query: controlledWithin$1(3)
					}
				},
				{
					field: "dashCosts",
					seat: "each",
					mode: "set",
					value: {
						kind: "cardsInPlay",
						query: {
							categories: ["support", "upgrade"],
							controller: "you",
							anyOf: DASH_COST_IDS.map((printedId) => ({ printedId }))
						}
					}
				}
			]
		}
	};
}
/** Insert pp. 9 and 14: "(three or less if …)" — the printed condition, over what `recordCandidates` wrote. */
var championBooing = flagSet$1("championBooing");
var lessThanTenPerPlayer = {
	kind: "valueAtLeast",
	value: {
		kind: "divide",
		of: field$4("mainSchemeThreat"),
		by: 10,
		round: "down"
	},
	amount: field$4("playersStarted")
};
/**
* "Each player may choose one support or upgrade they control with a cost of two or less (three or less if …) and
* record it in the campaign log." Never a card without a cost. `highCap` is the printed three-or-less condition.
*/
function recordCard$1(id, citation, highCap, text) {
	const offer = (cards) => ({
		kind: "choose",
		slot: "recordedCard",
		chooser: "eachSeat",
		optional: true,
		from: {
			kind: "excludingTitles",
			from: {
				kind: "values",
				of: seatField$2(cards)
			},
			titlesIn: seatField$2("dashCosts")
		}
	});
	return {
		id,
		text,
		citation,
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "forEachSeat",
				ops: [{
					kind: "if",
					when: highCap,
					then: [offer("candidatesHigh")],
					else: [offer("candidatesLow")]
				}, {
					kind: "if",
					when: {
						kind: "choiceMade",
						slot: "recordedCard"
					},
					then: [{
						kind: "appendToList",
						field: "recordedCards",
						seat: "self",
						value: choiceOf$3("recordedCard")
					}]
				}]
			}]
		}
	};
}
/**
* Insert pp. 13 and 17: "Each player may take one copy of [each card] they recorded in the campaign log from any
* player's deck and put it into play under their control. Then, add threat to the main scheme equal to the total cost of
* the cards put into play this way." A recorded card names the first copy found in any deck (`campaignLogCards`
* claims one instance per recorded entry, so two entries of one title name two copies); the player chooses which of
* their recorded cards to take, none included. The setup window is before starting hands are drawn, so every copy is
* still in a deck.
*/
function takeRecordedCards$1(id, citation, text, most) {
	return {
		id,
		text,
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [forEachPlayer(eachPlayer, chooseCards("taken", campaignLogCards("recordedCards", { seat: thatPlayer }), {
				min: 0,
				max: most,
				chooser: thatPlayer
			}), putIntoPlay(chosen("taken"), thatPlayer, {
				bind: "put",
				controllerStated: true
			}), placeThreat(totalPrintedCost(chosen("put")), theMainScheme))]
		}
	};
}
/** Insert pp. 9, 14: "Expert Campaign Only: Record each identity's remaining hit points in the campaign log." */
var hpRecord$3 = (id, citation) => ({
	id,
	text: "Expert Campaign Only: Record each identity's remaining hit points in the campaign log.",
	citation,
	whenModes: { expertCampaign: true },
	step: {
		kind: "record",
		writes: [{
			field: "remainingHp",
			seat: "each",
			mode: "set",
			value: { kind: "remainingHitPointsCappedAtBase" }
		}]
	}
});
/** Insert pp. 13, 17: "Expert Campaign Only: Set each player's hit points to their remaining hit point value recorded …" */
var hpSet$3 = (id, citation) => ({
	id,
	text: "Expert Campaign Only: Set each player's hit points to their remaining hit point value recorded in the campaign log for the previous scenario.",
	citation,
	whenModes: { expertCampaign: true },
	step: {
		kind: "inGame",
		window: DEFAULT_CAMPAIGN_WINDOW,
		effects: [forEachPlayer(eachPlayer, setRemainingHitPoints(campaignLogValue("remainingHp", { seat: thatPlayer }), identityOf(thatPlayer)))]
	}
});
/**
* Insert pp. 13, 17: "Expert Campaign Only: Each player may deal themself one facedown encounter card to heal their
* identity to its full hit point value." **A defeated player must take it** (insert p. 5: "they can rejoin their
* teammates for the next scenario by dealing themself one facedown encounter card during setup"; the same reading as
* Q11's acceleration token): an identity whose recorded hit points are 0 is not offered "Don't heal".
*/
var healWithFacedownCard = (id, citation) => {
	const deal = dealEncounterCard(thatPlayer);
	const healFull = heal(damageOn(identityOf(thatPlayer)), identityOf(thatPlayer));
	return {
		id,
		text: "Expert Campaign Only: Each player may deal themself one facedown encounter card to heal their identity to its full hit point value.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [forEachPlayer(eachPlayer, ifThen(campaignLogAtLeast("remainingHp", 1, { seat: thatPlayer }), chooseOneBy(thatPlayer, option("Heal to full", deal, healFull), option("Don't heal", [])), [deal, healFull]))]
		}
	};
};
var CARD_TEXT_SECOND = "Each player may take one copy of the card they recorded in the campaign log from any player's deck and put it into play under their control. Then, add threat to the main scheme equal to the total cost of the cards put into play this way.";
var CARD_TEXT_THIRD = "Each player may take one copy of each card they recorded in the campaign log from any player's deck and puts it into play under their control. Then, add threat to the main scheme equal to the total cost of the cards put into play this way.";
var RECORD_TEXT_FIRST = "Each player may choose one support or upgrade they control with a cost of two or less (three or less if The Champion is on its BOOING CROWD side) and record it in the campaign log. Players cannot choose cards without a cost (i.e. that have a cost of “—”).";
var RECORD_TEXT_SECOND = "Each player may choose one support or upgrade they control with a cost of two or less (three or less if there is less than ten threat per player on the main scheme) and record it in the campaign log. Players cannot choose cards without a cost (i.e. that have a cost of “—”).";
var MOJO_CAMPAIGN_DEFINITION = {
	campaignId: MOJO_ID,
	version: "1",
	logFields: [
		{
			id: "longshotInPlay",
			label: "Longshot in play",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MojoMania insert p. 9"
		},
		{
			id: "modularSets",
			label: "Modular encounter sets used (checked off)",
			scope: "shared",
			type: {
				kind: "strikeList",
				options: [...MOJO_GENRE_SETS]
			},
			citation: "MojoMania insert p. 9"
		},
		{
			id: "modularPicked",
			label: "Modular sets chosen for this scenario (working)",
			scope: "shared",
			type: {
				kind: "strikeList",
				options: [...MOJO_GENRE_SETS]
			},
			working: true,
			citation: "MojoMania insert p. 13"
		},
		{
			id: "modularFresh",
			label: "Of those, the sets that were not checked off (working)",
			scope: "shared",
			type: {
				kind: "strikeList",
				options: [...MOJO_GENRE_SETS]
			},
			hidden: true,
			citation: "MojoMania insert p. 17"
		},
		{
			id: "recordedCards",
			label: "Recorded support or upgrade",
			scope: "perSeat",
			type: { kind: "cardList" },
			citation: "MojoMania insert p. 9"
		},
		{
			id: "remainingHp",
			label: "Remaining hit points (expert)",
			scope: "perSeat",
			type: {
				kind: "number",
				min: 0
			},
			whenModes: { expertCampaign: true },
			citation: "MojoMania insert p. 5"
		},
		{
			id: "championBooing",
			label: "The Champion on its BOOING CROWD side (working)",
			scope: "shared",
			type: { kind: "flag" },
			hidden: true,
			citation: "MojoMania insert p. 9"
		},
		{
			id: "mainSchemeThreat",
			label: "Threat on the main scheme (working)",
			scope: "shared",
			type: {
				kind: "number",
				min: 0
			},
			hidden: true,
			citation: "MojoMania insert p. 14"
		},
		{
			id: "playersStarted",
			label: "Players who started the scenario (working)",
			scope: "shared",
			type: {
				kind: "number",
				min: 0
			},
			hidden: true,
			citation: "MojoMania insert p. 14"
		},
		{
			id: "candidatesLow",
			label: "Supports and upgrades costing 2 or less (working)",
			scope: "perSeat",
			type: { kind: "cardList" },
			working: true,
			citation: "MojoMania insert p. 9"
		},
		{
			id: "candidatesHigh",
			label: "Supports and upgrades costing 3 or less (working)",
			scope: "perSeat",
			type: { kind: "cardList" },
			working: true,
			citation: "MojoMania insert p. 9"
		},
		{
			id: "dashCosts",
			label: "Supports and upgrades without a cost (working)",
			scope: "perSeat",
			type: { kind: "cardList" },
			working: true,
			citation: "MojoMania insert p. 9"
		}
	],
	loss: {
		retry: "free",
		retryBaseline: "nodeStart",
		citation: "MojoMania insert p. 4"
	},
	everyNodeVictory: [defeatedSeatRecordsZero("mojo.victory.defeatedHp", "MojoMania insert p. 5")],
	elimination: {
		id: "mojo.elimination",
		text: "If a player is defeated during a scenario that their teammates go on to win, the defeated player does not participate in any of the victory steps for that scenario.",
		citation: "MojoMania insert p. 5",
		whenModes: { expertCampaign: true }
	},
	graph: {
		kind: "linear",
		nodes: [
			{
				id: "magog",
				label: "Scenario #1 - MaGog",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("magog")
				},
				composition: [composeLongshot("mojo.s1", "MojoMania insert p. 9"), modularSetsFirst("mojo.s1.composition.sets", "MojoMania insert p. 7")],
				setup: [{
					id: "mojo.s1.setup.identity",
					text: "Each player records their identity in the campaign log found on the back cover of this rulebook. Players cannot switch identities during a campaign.",
					citation: "MojoMania insert p. 9",
					step: {
						kind: "betweenGames",
						ops: []
					}
				}, shuffleLongshotIn("mojo.s1.setup.longshot", "MojoMania insert p. 9")],
				victory: [
					longshotRecord("mojo.s1.victory.longshot", "MojoMania insert p. 9"),
					checkOffSets("mojo.s1.victory.modular-set", "MojoMania insert p. 9", false),
					recordCandidates$1("mojo.s1.victory.candidates", "MojoMania insert p. 9", "champion"),
					recordCard$1("mojo.s1.victory.card", "MojoMania insert p. 9", championBooing, RECORD_TEXT_FIRST),
					hpRecord$3("mojo.s1.victory.hp", "MojoMania insert p. 9")
				]
			},
			{
				id: "spiral",
				label: "Scenario #2 - Spiral",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("spiral")
				},
				composition: [composeLongshot("mojo.s2", "MojoMania insert p. 13")],
				setup: [
					modularSetsSecond("mojo.s2.setup.modular-sets", "MojoMania insert p. 13"),
					revealOrShuffleLongshot("mojo.s2.setup.longshot", "MojoMania insert p. 13"),
					takeRecordedCards$1("mojo.s2.setup.recorded-card", "MojoMania insert p. 13", CARD_TEXT_SECOND, 1),
					hpSet$3("mojo.s2.setup.hp-set", "MojoMania insert p. 13"),
					healWithFacedownCard("mojo.s2.setup.heal", "MojoMania insert p. 13")
				],
				victory: [
					longshotRecord("mojo.s2.victory.longshot", "MojoMania insert p. 14"),
					checkOffSets("mojo.s2.victory.modular-sets", "MojoMania insert p. 14", true),
					recordCandidates$1("mojo.s2.victory.candidates", "MojoMania insert p. 14", "threat"),
					recordCard$1("mojo.s2.victory.card", "MojoMania insert p. 14", not(lessThanTenPerPlayer), RECORD_TEXT_SECOND),
					hpRecord$3("mojo.s2.victory.hp", "MojoMania insert p. 14")
				]
			},
			{
				id: "mojo",
				label: "Scenario #3 - Mojo",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("mojo")
				},
				composition: [composeLongshot("mojo.s3", "MojoMania insert p. 17")],
				setup: [
					modularSetsThird("mojo.s3.setup.modular-sets", "MojoMania insert p. 17"),
					revealOrShuffleLongshot("mojo.s3.setup.longshot", "MojoMania insert p. 17"),
					takeRecordedCards$1("mojo.s3.setup.recorded-cards", "MojoMania insert p. 17", CARD_TEXT_THIRD, 2),
					hpSet$3("mojo.s3.setup.hp-set", "MojoMania insert p. 17"),
					healWithFacedownCard("mojo.s3.setup.heal", "MojoMania insert p. 17")
				],
				victory: [{
					id: "mojo.s3.victory.win",
					text: "The players win the campaign!",
					citation: "MojoMania insert p. 17",
					step: {
						kind: "betweenGames",
						ops: []
					}
				}]
			}
		]
	}
};
// ../cards/src/campaigns/mts.ts
/**
* The Mad Titan's Shadow (MC21) — the second-cheapest box (docs/campaign-mode-design.md's own "a campaign pool of
* flags, no currency, no track"), the third `CampaignDefinition` after `trors.ts`/`gmw.ts`.
*
* This is `campaigns/mts.gate.test.ts`'s TEST-ONLY definition (docs/campaign-mode-design.md §11 step 12's
* acceptance gate) re-encoded against the box's now-ingested `@mc/content` ids: real scenario ids
* (`MTS_SCENARIOS`), real card ids (`packages/content/src/data/mts/cards.ts` 21180–21193), and the real
* `MTS_CAMPAIGN` record. The gate's own verdict stands unchanged: every printed instruction fits the frozen
* campaign vocabulary (`CampaignOp`/`CampaignGameQuery`/`CampaignPredicate`/`CampaignValue`) with the one
* content-only DSL addition the gate already made (`addAccelerationToken`'s optional `target`) and the one ordinary
* value primitive it needed (`ValueSpec deckCount`, already landed in `@mc/engine`/`deckCountOf`). No further
* campaign-foundation change was needed writing this file.
*
* Source of truth: `docs/campaign-modes/markdown/mc21_the_mad_titans_shadow.md` (cited below as "MC21 p. N") and
* `docs/campaign-modes/log-sheets/mc21_the_mad_titans_shadow_rulebook-compressed-campaign_log.pdf` (its four
* columns are `logFields` below). Every `CampaignInstruction` carries the citation of the printed bullet it
* encodes, in the order that bullet is printed on its page. Only the printed "CAMPAIGN INSTRUCTIONS" (SETUP:/
* VICTORY:) bullets and the general "CAMPAIGN MODE RULES"/"EXPERT CAMPAIGN RULES" text are encoded here — the
* scenario mechanics themselves (Spell environments, two main schemes/two villains, infinite hit points, Loki's
* five stage-I cards) are ordinary scenario card scripts, in `../wave4/mts/*.ts`, not the campaign definition.
*
* ---------------------------------------------------------------------------------------------------------------
* MODELING CHOICES CARRIED OVER FROM THE GATE (unchanged; see `mts.gate.test.ts`'s own header for the full
* reasoning behind each).
*
* 1. The campaign pool is nine `flag` fields (one checkbox per named card on the log sheet, MC21 p. 28), not one
*    `cardList`. Every pool card is referenced by its printed name, except the three granted to a deck (Shawarma,
*    System Shock, Norn Stone), which need a `CardId` because `grantCard` addresses cards by id.
* 2. "Was defeated" / "is NOT in the victory display" is a bridge-then-negate pair (`bridgeThenAddToPool`): a
*    `record` instruction writes the positive fact, then a `betweenGames` instruction gated on its negation adds
*    to the pool. "Was defeated" reads the game's defeat events (`notDefeated`), so a card never in play is not
*    defeated.
* 3. "1B was completed" reads the *next* stage (stage 2, whose printed name is known) entering play — a causal
*    equivalence for a main scheme deck that only ever advances forward (RRG 1.8 "Main Scheme").
* 4. Carried-forward pool cards (Cosmo, Security Breach, Black Swan, Odin) are composed in via `CampaignOp
*    composeEncounterSets`, each into its own one-card synthetic set (`MTS_POOL_*_SET`, local ids — see the
*    module docblock note on why these are not `@mc/content` `EncounterSetId`s: `composeEncounterSets`' `sets`
*    field is a plain `CampaignValue` string, and wiring `CampaignGameInput.composedEncounterSetIds` into a real
*    `GameSetupConfig.setAside` list is a scenario-builder concern, not this file's).
* 5. Norn Stone is granted like Shawarma/System Shock (`grantCard(..., "thisGame")`): its own printed
*    `Permanent. Setup.` keyword already puts it into play once it is in a deck (RRG 1.8 Appendix II step 11's
*    setup-keyword sweep), matching `trors.ts`'s own Basic Condition upgrades.
* 6. Odin enters play on his printed default (Captive) face when composed in fresh (scenario 3); scenario 5's own
*    "put Odin into play on his King side" instead flips him immediately after — `21139a`'s Captive side is his
*    printed front face (`@mc/content`'s own `otherFaceId` pairing, `hela.ts`'s own module docblock).
* 7. Two additional carried-forward instructions the gate's synthetic ids couldn't name yet, now that the real
*    card kit exists: scenario 3's "If Avengers Tower had the Damaged trait, deal three damage to each identity"
*    reads `avengersTowerDamaged` exactly as recorded in scenario 2; scenario 5's Odin composition flips him to
*    his King side after entering play (choice 6 above), since `composeCarriedForward`'s own `putIntoPlay` always
*    enters a card on its printed default face.
* 8. Every node composes `mts_campaign` set-aside (`composeCampaignSet`), so the campaign cards its setup and card
*    abilities find by name exist as instances in a real game.
*/
var MTS_CAMPAIGN_ID = campaignId("mts");
/** MC21 p. 13: "Check here if Avengers Tower has the **_Damaged_** trait." A printed trait, not a face lookup. */
var DAMAGED = trait("DAMAGED");
/** Deck-granted campaign cards (MC21 p. 4: "Cards 180-193 … cannot be included in any deck unless … directed to add
* them"). These are the only three MC21 pool cards ever addressed by id, because `grantCard` needs one. */
var SHAWARMA = cardId("21183");
var SYSTEM_SHOCK = cardId("21185");
var NORN_STONE = cardId("21187a");
/** One-card synthetic carry-forward sets (modeling choice 4 above): local ids, never registered as real
* `@mc/content` encounter sets — `composeEncounterSets`'s own `sets` field is a plain string. */
var COSMO_SET = "mts.pool.cosmo";
var SECURITY_BREACH_SET = "mts.pool.security-breach";
var BLACK_SWAN_SET = "mts.pool.black-swan";
var ODIN_SET = "mts.pool.odin";
/**
* What each synthetic carry-forward set holds, for `cardsOfComposedSets`. Odin (21139a) belongs to the `hela`
* scenario only (`specificTo`), so Loki's game gets him only through this set. Cosmo, Security Breach and Black Swan
* are `mts_campaign` cards, set aside at every node by `composeCampaignSet` already; their sets add nothing more,
* and stay as the record of *why* the card is in this game.
*/
var MTS_POOL_SET_CARDS = {
	[COSMO_SET]: [],
	[SECURITY_BREACH_SET]: [],
	[BLACK_SWAN_SET]: [],
	[ODIN_SET]: [cardId("21139a")]
};
/** The campaign's own encounter set (`MTS_CAMPAIGN.campaignSetIds`, `@mc/content`), composed set-aside at every node. */
var MTS_CAMPAIGN_SET = "mts_campaign";
/** MC21 p. 13/17/21/25: "Expert Campaign Only: Set each player's hit points to their remaining hit point value
* recorded in the campaign log for the previous scenario." Printed identically on scenarios 2-5's SETUP list. */
function hpSet$2(id, citation) {
	return {
		id,
		text: "Expert Campaign Only: Set each player's hit points to their remaining hit point value recorded in the campaign log for the previous scenario.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "inGame",
			window: "beforeScenarioSetup",
			effects: [forEachPlayer(eachPlayer, setRemainingHitPoints(campaignLogValue("remainingHp", { seat: thatPlayer }), identityOf(thatPlayer)))]
		}
	};
}
/** MC21 p. 7/13/17/21: "Expert Campaign Only: Record each identity's remaining hit points in the campaign log."
* Printed identically after every scenario's VICTORY bullets except the last (Loki, MC21 p. 25, has none — the
* campaign is over). */
function hpRecord$2(id, citation) {
	return {
		id,
		text: "Expert Campaign Only: Record each identity's remaining hit points in the campaign log.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "record",
			writes: [{
				field: "remainingHp",
				seat: "each",
				mode: "set",
				value: { kind: "remainingHitPointsCappedAtBase" }
			}]
		}
	};
}
/**
* MC21 p. 13's "one of the main schemes" (Tower Defense has two) vs. p. 17/21/25's "the main scheme" (every other
* scenario has one): the printed sentence is otherwise identical, so `chooseScheme` is the only branch. "Decline"
* is the second `option`, matching the ability DSL's own `chooseOne`/"you may" idiom.
*
* **An eliminated player must take it** (docs/phase7-wave4.md §4 Q6, decided by the user 2026-09-25). MC21 p. 25:
* a defeated player "can rejoin their teammates for the next scenario by placing an acceleration token on the main
* scheme to restore their identity to full hit points" — the token is the price of rejoining, not an option. So an
* identity whose recorded hit points are 0 (`hpSet` has just set its dial to 0) is never offered "Decline": it places
* the token and heals. A field never written reads 0 and sets the dial to 0 the same way, so it is treated the same.
*/
function healToFull$1(id, citation, chooseScheme) {
	const place = chooseScheme ? [chooseTarget("scheme", { categories: ["mainScheme"] }, { chooser: thatPlayer }), addAccelerationToken(chosen("scheme"))] : [addAccelerationToken()];
	const healFull = heal(damageOn(identityOf(thatPlayer)), identityOf(thatPlayer));
	return {
		id,
		text: chooseScheme ? "Expert Campaign Only: Each player may place one acceleration token on one of the main schemes to heal their identity to its full hit point value." : "Expert Campaign Only: Each player may place one acceleration token on the main scheme to heal their identity to its full hit point value.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [forEachPlayer(eachPlayer, ifThen(campaignLogAtLeast("remainingHp", 1, { seat: thatPlayer }), chooseOneBy(thatPlayer, option("Heal to full", ...place, healFull), option("Decline", [])), [...place, healFull]))]
		}
	};
}
/** "Put the '<name>' side scheme into play." (MC21 p. 7/13/17/21/25, one per scenario's opening SETUP bullet.) */
function putSideSchemeIntoPlay(id, citation, name) {
	return {
		id,
		text: `Put the "${name}" side scheme into play.`,
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [selectCards("scheme", encounterSetAside({ name })), putIntoPlay(chosen("scheme"), firstPlayer)]
		}
	};
}
/** "Shuffle the '<name>' <kind> into the encounter deck." (Security Breach MC21 p. 7; Summoned Back MC21 p. 21/25.) */
function shuffleIntoEncounterDeck(id, citation, name, kind) {
	return {
		id,
		text: `Shuffle the "${name}" ${kind} into the encounter deck.`,
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [moveCards(encounterSetAside({ name }), "encounterDeckShuffle")]
		}
	};
}
/** "If <name> is in the campaign pool, shuffle it into the encounter deck." (Security Breach, MC21 p. 13/17.) */
function poolShuffleIntoEncounterDeck(id, citation, poolField, name) {
	return {
		id,
		text: `If ${name} is in the campaign pool, shuffle it into the encounter deck.`,
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [ifThen(campaignLogIsSet(poolField, true), moveCards(encounterSetAside({ name }), "encounterDeckShuffle"))]
		}
	};
}
/** "If <name> is in the campaign pool, each player shuffles one copy of <name> into their deck." (Shawarma MC21 p.
* 17/21/25; System Shock MC21 p. 21/25) — a `thisGame` grant (modeling choice 5), not literally an in-game shuffle:
* the card ends up in the player's deck for this game only, exactly what "shuffles … into their deck" describes,
* and it correctly does not persist (`applyCampaignResult` expires `thisGame` grants every game). */
function poolDeckGrant(id, citation, poolField, card, name) {
	return {
		id,
		text: `If ${name} is in the campaign pool, each player shuffles one copy of ${name} into their deck.`,
		citation,
		when: {
			kind: "fieldIsSet",
			field: poolField
		},
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "forEachSeat",
				ops: [{
					kind: "grantCard",
					seat: "self",
					card: {
						kind: "const",
						value: card
					},
					permanence: "thisGame"
				}]
			}]
		}
	};
}
/** MC21 p. 17: "If Cosmo is in the campaign pool, put him into play under the first player's control." / p. 25's
* Odin (no `engage`). `controller` defaults to `firstPlayer`, matching the printed "under the first player's
* control". */
function poolPutIntoPlay(id, citation, poolField, slot, name, text) {
	return {
		id,
		text,
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [ifThen(campaignLogIsSet(poolField, true), [selectCards(slot, encounterSetAside({ name })), putIntoPlay(chosen(slot), firstPlayer)])]
		}
	};
}
/** MC21 p. 17: "If Black Swan is in the campaign pool, put her into play engaged with the first player." */
function poolPutIntoPlayEngaged(id, citation, poolField, slot, name) {
	return {
		id,
		text: `If ${name} is in the campaign pool, put her into play engaged with the first player.`,
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [ifThen(campaignLogIsSet(poolField, true), [
				selectCards(slot, encounterSetAside({ name })),
				putIntoPlay(chosen(slot), firstPlayer),
				engage(chosen(slot), firstPlayer)
			])]
		}
	};
}
/** MC21 p. 13/17's composition half of a carried-forward pool card (modeling choice 4): brings the card's own
* one-card synthetic set into a later scenario's game before setup runs, when its pool flag is set. */
function composeCarriedForward(id, citation, poolField, set, name) {
	return {
		id,
		text: `(Composition half of putting ${name} into play: bring its card into this scenario's pool, since it was earned in an earlier one.)`,
		citation,
		when: {
			kind: "fieldIsSet",
			field: poolField
		},
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "composeEncounterSets",
				sets: [{
					kind: "const",
					value: set
				}],
				into: "setAside"
			}]
		}
	};
}
/**
* Modeling choice 8: every node composes the campaign's own set (`mts_campaign`, 21180-21193) as set-aside cards,
* `gmw.ts`'s own `composition(...)` precedent. Every campaign card an MC21 setup instruction or card ability reaches
* is found by name in `encounterSetAside` (Find the Norn Stones, Secure the Landing Pad, Summoned Back, Security
* Breach, Cosmo, the Norn Stones 21186a's When Defeated hands out, ...), and `encounterSetAside` only matches an
* existing instance. Without this no such instance existed in a real game: each `putSideSchemeIntoPlay` selected
* nothing, and a "was defeated" bridge (`cardsInPlay` of a card never in play) read every one as defeated.
*/
function composeCampaignSet(prefix, citation) {
	return {
		id: `${prefix}.composition.campaign-set`,
		text: "(Not printed: makes this box's campaign cards available to this scenario's own setup instructions and card abilities.)",
		citation,
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "composeEncounterSets",
				sets: [{
					kind: "const",
					value: MTS_CAMPAIGN_SET
				}],
				into: "setAside"
			}]
		}
	};
}
/**
* The bridge half of "If <name> was defeated" (MC21 p. 7/13/21): true when no defeat of a card named `name` happened
* this game. Read off the defeat events (`cardsDefeated`), not "no longer in play": a side scheme the setup never
* put into play was not defeated, and Find the Norn Stones, which flips to Retrieve Odin's Armor as it is defeated,
* was, though nothing named Find the Norn Stones is left anywhere.
*/
function notDefeated(name) {
	return {
		kind: "atMost",
		of: {
			kind: "cardsDefeated",
			name
		},
		amount: 0
	};
}
/**
* "Was defeated" / "is NOT in the victory display" (modeling choice 2): a `record` bridge writing the *positive*
* fact, then a `betweenGames` pool-add gated on its negation. `bridgeQuery` is `cardsInPlay` for "was defeated"
* (true = still in play = NOT defeated) or `cardsInVictoryDisplay` for "is NOT in the display" (true = IS shown).
*/
function bridgeThenAddToPool(opts) {
	return [{
		id: `${opts.idPrefix}.record`,
		text: `(Reading half of the same sentence: whether the condition holds when the game ends.)`,
		citation: opts.citation,
		step: {
			kind: "record",
			writes: [{
				field: opts.bridgeField,
				mode: "set",
				value: opts.bridgeQuery
			}]
		}
	}, {
		id: `${opts.idPrefix}.pool`,
		text: opts.text,
		citation: opts.citation,
		when: {
			kind: "not",
			of: {
				kind: "fieldIsSet",
				field: opts.bridgeField
			}
		},
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "setField",
				field: opts.poolField,
				value: {
					kind: "const",
					value: true
				}
			}]
		}
	}];
}
/** The printed text both instructions share (MC21 p. 21, p. 25), pinned so a test file and the report agree. */
var INFINITY_STONES_DISCARD_TEXT = "If The Infinity Stones 1B was completed, each player discards the top half of their deck.";
/**
* MC21 p. 21 / p. 25's shared SETUP bullet. "The top half of their deck" is `scaled(deckCountOf(thatPlayer),
* { divide: { by: 2, … } })` feeding the `zone` selector's `top`, per player.
*
* **Rounding: down** (decided 2026-09-22, `mts.gate.test.ts`). The printed campaign sentence states no direction.
* RRG 1.8 "Modifiers" (p. 29) — "Fractional values are rounded up after all modifiers have been applied" — is
* about modified values, not about halving a deck, and MC21's own card with the near-identical sentence prints
* "(rounded down)" (`docs/cards/by_pack/mts.md`: "removes the top half of their deck (rounded down) from the
* game"). No ruling covers it; worth asking FFG.
*/
function infinityStonesDiscard(id, citation) {
	return {
		id,
		text: INFINITY_STONES_DISCARD_TEXT,
		citation,
		when: {
			kind: "fieldIsSet",
			field: "infinityStones1BCompleted"
		},
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [forEachPlayer(eachPlayer, moveCards(zone("deck", thatPlayer, { top: scaled(deckCountOf(thatPlayer), { divide: {
				by: 2,
				round: "down"
			} }) }), "discard"))]
		}
	};
}
var MTS_CAMPAIGN_DEFINITION = {
	campaignId: MTS_CAMPAIGN_ID,
	version: "1",
	logFields: [
		{
			id: "remainingHp",
			label: "Remaining hit points",
			scope: "perSeat",
			type: {
				kind: "number",
				min: 0
			},
			whenModes: { expertCampaign: true },
			citation: "MC21 p. 28"
		},
		{
			id: "cosmoInPool",
			label: "Cosmo added to campaign pool",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC21 p. 28"
		},
		{
			id: "securityBreachInPool",
			label: "Security Breach added to campaign pool",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC21 p. 28"
		},
		{
			id: "shawarmaInPool",
			label: "Shawarma added to campaign pool",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC21 p. 28"
		},
		{
			id: "blackSwanInPool",
			label: "Black Swan added to campaign pool",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC21 p. 28"
		},
		{
			id: "avengersTowerDamaged",
			label: "Avengers Tower has the Damaged trait",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC21 p. 28"
		},
		{
			id: "systemShockInPool",
			label: "System Shock added to campaign pool",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC21 p. 28"
		},
		{
			id: "infinityStones1BCompleted",
			label: "The Infinity Stones 1B was completed",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC21 p. 28"
		},
		{
			id: "nornStoneInPool",
			label: "Norn Stone added to campaign pool",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC21 p. 28"
		},
		{
			id: "odinInPool",
			label: "Odin added to campaign pool",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC21 p. 28"
		},
		{
			id: "secureLandingPadInPlay",
			label: "Secure the Landing Pad not defeated",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC21 p. 7"
		},
		{
			id: "saveShawarmaPlaceInPlay",
			label: "Save the Shawarma Place not defeated",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC21 p. 13"
		},
		{
			id: "blackSwanDefeated",
			label: "Black Swan in the victory display",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC21 p. 13"
		},
		{
			id: "defensiveProtocolsDefeated",
			label: "Defensive Protocols in the victory display",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC21 p. 17"
		},
		{
			id: "findNornStonesInPlay",
			label: "Find the Norn Stones not defeated",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC21 p. 21"
		}
	],
	loss: {
		retry: "byInstruction",
		retryBaseline: "nodeStart"
	},
	graph: {
		kind: "linear",
		nodes: [
			{
				id: "ebony-maw",
				label: "Scenario #1 - Ebony Maw",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("ebony-maw")
				},
				composition: [composeCampaignSet("mc21.s1", "MC21 p. 7")],
				setup: [
					{
						id: "mc21.s1.setup.identity",
						text: "Each player records their identity in the campaign log found on the back cover of this rulebook. Players cannot switch identities during a campaign.",
						citation: "MC21 p. 7",
						step: {
							kind: "betweenGames",
							ops: []
						}
					},
					putSideSchemeIntoPlay("mc21.s1.setup.landing-pad", "MC21 p. 7", "Secure the Landing Pad"),
					shuffleIntoEncounterDeck("mc21.s1.setup.security-breach", "MC21 p. 7", "Security Breach", "side scheme")
				],
				victory: [
					...bridgeThenAddToPool({
						idPrefix: "mc21.s1.victory.landing-pad",
						citation: "MC21 p. 7",
						text: "If Secure the Landing Pad was defeated, add Cosmo to the campaign pool.",
						bridgeField: "secureLandingPadInPlay",
						bridgeQuery: notDefeated("Secure the Landing Pad"),
						poolField: "cosmoInPool"
					}),
					{
						id: "mc21.s1.victory.security-breach",
						text: "If Attack on Knowhere 1B was completed, add Security Breach to the campaign pool.",
						citation: "MC21 p. 7",
						step: {
							kind: "record",
							writes: [{
								field: "securityBreachInPool",
								mode: "set",
								value: {
									kind: "atLeast",
									of: {
										kind: "cardsThatEnteredPlay",
										query: { name: "The Power Stone" }
									},
									amount: 1
								}
							}]
						}
					},
					hpRecord$2("mc21.s1.victory.hp", "MC21 p. 7")
				]
			},
			{
				id: "tower-defense",
				label: "Scenario #2 - Tower Defense",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("tower-defense")
				},
				composition: [composeCampaignSet("mc21.s2", "MC21 p. 13"), composeCarriedForward("mc21.s2.compose.security-breach", "MC21 p. 13", "securityBreachInPool", SECURITY_BREACH_SET, "Security Breach")],
				setup: [
					putSideSchemeIntoPlay("mc21.s2.setup.shawarma-place", "MC21 p. 13", "Save the Shawarma Place"),
					poolShuffleIntoEncounterDeck("mc21.s2.setup.security-breach", "MC21 p. 13", "securityBreachInPool", "Security Breach"),
					hpSet$2("mc21.s2.setup.hp", "MC21 p. 13"),
					healToFull$1("mc21.s2.setup.heal", "MC21 p. 13", true)
				],
				victory: [
					...bridgeThenAddToPool({
						idPrefix: "mc21.s2.victory.shawarma-place",
						citation: "MC21 p. 13",
						text: "If Save the Shawarma Place was defeated, add Shawarma to the campaign pool.",
						bridgeField: "saveShawarmaPlaceInPlay",
						bridgeQuery: notDefeated("Save the Shawarma Place"),
						poolField: "shawarmaInPool"
					}),
					...bridgeThenAddToPool({
						idPrefix: "mc21.s2.victory.black-swan",
						citation: "MC21 p. 13",
						text: "If Black Swan is NOT in the victory display, add her to the campaign pool.",
						bridgeField: "blackSwanDefeated",
						bridgeQuery: {
							kind: "atLeast",
							of: {
								kind: "cardsInVictoryDisplay",
								query: { name: "Black Swan" }
							},
							amount: 1
						},
						poolField: "blackSwanInPool"
					}),
					{
						id: "mc21.s2.victory.tower-damaged",
						text: "If Avengers Tower has the Damaged trait, record that in the campaign log.",
						citation: "MC21 p. 13",
						step: {
							kind: "record",
							writes: [{
								field: "avengersTowerDamaged",
								mode: "set",
								value: {
									kind: "atLeast",
									of: {
										kind: "cardsInPlay",
										query: {
											name: "Avengers Tower",
											trait: DAMAGED
										}
									},
									amount: 1
								}
							}]
						}
					},
					hpRecord$2("mc21.s2.victory.hp", "MC21 p. 13")
				]
			},
			{
				id: "thanos",
				label: "Scenario #3 - Thanos",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("thanos")
				},
				composition: [
					composeCampaignSet("mc21.s3", "MC21 p. 17"),
					composeCarriedForward("mc21.s3.compose.cosmo", "MC21 p. 17", "cosmoInPool", COSMO_SET, "Cosmo"),
					composeCarriedForward("mc21.s3.compose.security-breach", "MC21 p. 17", "securityBreachInPool", SECURITY_BREACH_SET, "Security Breach"),
					composeCarriedForward("mc21.s3.compose.black-swan", "MC21 p. 17", "blackSwanInPool", BLACK_SWAN_SET, "Black Swan")
				],
				setup: [
					putSideSchemeIntoPlay("mc21.s3.setup.sanctuarys-computer", "MC21 p. 17", "Hack Sanctuary's Computer"),
					poolPutIntoPlay("mc21.s3.setup.cosmo", "MC21 p. 17", "cosmoInPool", "cosmo", "Cosmo", "If Cosmo is in the campaign pool, put him into play under the first player's control."),
					poolShuffleIntoEncounterDeck("mc21.s3.setup.security-breach", "MC21 p. 17", "securityBreachInPool", "Security Breach"),
					poolDeckGrant("mc21.s3.setup.shawarma", "MC21 p. 17", "shawarmaInPool", SHAWARMA, "Shawarma"),
					poolPutIntoPlayEngaged("mc21.s3.setup.black-swan", "MC21 p. 17", "blackSwanInPool", "blackswan", "Black Swan"),
					hpSet$2("mc21.s3.setup.hp", "MC21 p. 17"),
					healToFull$1("mc21.s3.setup.heal", "MC21 p. 17", false),
					{
						id: "mc21.s3.setup.tower-damage",
						text: "If Avengers Tower had the Damaged trait, deal three damage to each identity.",
						citation: "MC21 p. 17",
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [forEachPlayer(eachPlayer, ifThen(campaignLogIsSet("avengersTowerDamaged", true), takeDamage(3, thatPlayer)))]
						}
					}
				],
				victory: [
					...bridgeThenAddToPool({
						idPrefix: "mc21.s3.victory.defensive-protocols",
						citation: "MC21 p. 17",
						text: "If Defensive Protocols is NOT in the victory display, add System Shock to the campaign pool.",
						bridgeField: "defensiveProtocolsDefeated",
						bridgeQuery: {
							kind: "atLeast",
							of: {
								kind: "cardsInVictoryDisplay",
								query: { name: "Defensive Protocols" }
							},
							amount: 1
						},
						poolField: "systemShockInPool"
					}),
					{
						id: "mc21.s3.victory.infinity-stones",
						text: "If The Infinity Stones 1B was completed, record that in the campaign log.",
						citation: "MC21 p. 17",
						step: {
							kind: "record",
							writes: [{
								field: "infinityStones1BCompleted",
								mode: "set",
								value: {
									kind: "atLeast",
									of: {
										kind: "cardsThatEnteredPlay",
										query: { name: "Balance the Scales" }
									},
									amount: 1
								}
							}]
						}
					},
					hpRecord$2("mc21.s3.victory.hp", "MC21 p. 17")
				]
			},
			{
				id: "hela",
				label: "Scenario #4 - Hela",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("hela")
				},
				composition: [composeCampaignSet("mc21.s4", "MC21 p. 21")],
				setup: [
					putSideSchemeIntoPlay("mc21.s4.setup.norn-stones", "MC21 p. 21", "Find the Norn Stones"),
					shuffleIntoEncounterDeck("mc21.s4.setup.summoned-back", "MC21 p. 21", "Summoned Back", "treachery"),
					poolDeckGrant("mc21.s4.setup.shawarma", "MC21 p. 21", "shawarmaInPool", SHAWARMA, "Shawarma"),
					poolDeckGrant("mc21.s4.setup.system-shock", "MC21 p. 21", "systemShockInPool", SYSTEM_SHOCK, "System Shock"),
					infinityStonesDiscard("mc21.s4.setup.infinity-stones-discard", "MC21 p. 21"),
					hpSet$2("mc21.s4.setup.hp", "MC21 p. 21"),
					healToFull$1("mc21.s4.setup.heal", "MC21 p. 21", false)
				],
				victory: [
					...bridgeThenAddToPool({
						idPrefix: "mc21.s4.victory.norn-stones",
						citation: "MC21 p. 21",
						text: "If Find the Norn Stones was defeated, add Norn Stone to the campaign pool.",
						bridgeField: "findNornStonesInPlay",
						bridgeQuery: notDefeated("Find the Norn Stones"),
						poolField: "nornStoneInPool"
					}),
					{
						id: "mc21.s4.victory.odin",
						text: "If Retrieve Odin's Armor is in the victory display, add Odin to the campaign pool.",
						citation: "MC21 p. 21",
						step: {
							kind: "record",
							writes: [{
								field: "odinInPool",
								mode: "set",
								value: {
									kind: "atLeast",
									of: {
										kind: "cardsInVictoryDisplay",
										query: { name: "Retrieve Odin's Armor" }
									},
									amount: 1
								}
							}]
						}
					},
					hpRecord$2("mc21.s4.victory.hp", "MC21 p. 21")
				]
			},
			{
				id: "loki",
				label: "Scenario #5 - Loki",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("loki")
				},
				composition: [composeCampaignSet("mc21.s5", "MC21 p. 25"), composeCarriedForward("mc21.s5.compose.odin", "MC21 p. 25", "odinInPool", ODIN_SET, "Odin")],
				setup: [
					putSideSchemeIntoPlay("mc21.s5.setup.dungeons", "MC21 p. 25", "Open the Dungeons"),
					shuffleIntoEncounterDeck("mc21.s5.setup.summoned-back", "MC21 p. 25", "Summoned Back", "treachery"),
					poolDeckGrant("mc21.s5.setup.shawarma", "MC21 p. 25", "shawarmaInPool", SHAWARMA, "Shawarma"),
					poolDeckGrant("mc21.s5.setup.system-shock", "MC21 p. 25", "systemShockInPool", SYSTEM_SHOCK, "System Shock"),
					infinityStonesDiscard("mc21.s5.setup.infinity-stones-discard", "MC21 p. 25"),
					poolDeckGrant("mc21.s5.setup.norn-stone", "MC21 p. 25", "nornStoneInPool", NORN_STONE, "Norn Stone"),
					{
						id: "mc21.s5.setup.odin",
						text: "If Odin is in the campaign pool, put Odin into play on his King side.",
						citation: "MC21 p. 25",
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [ifThen(campaignLogIsSet("odinInPool", true), [
								selectCards("odin", encounterSetAside({ name: "Odin" })),
								putIntoPlay(chosen("odin"), firstPlayer),
								flipCard(named("Odin"))
							])]
						}
					},
					hpSet$2("mc21.s5.setup.hp", "MC21 p. 25"),
					healToFull$1("mc21.s5.setup.heal", "MC21 p. 25", false)
				],
				victory: [{
					id: "mc21.s5.victory.win",
					text: "Loki is defeated and the players win the campaign! Turn the page to read the conclusion.",
					citation: "MC21 p. 25",
					step: {
						kind: "betweenGames",
						ops: []
					}
				}],
				defeat: [{
					id: "mc21.s5.defeat.lose-campaign",
					text: "Expert Campaign Only: If the players lose this game, Loki exerts his rule over all the universe and the players lose the campaign.",
					citation: "MC21 p. 25",
					whenModes: { expertCampaign: true },
					step: {
						kind: "betweenGames",
						ops: [{
							kind: "endCampaign",
							result: "lost"
						}]
					}
				}]
			}
		]
	}
};
// ../cards/src/campaigns/mut_gen.ts
/**
* Mutant Genesis (MC32) — the fifth `CampaignDefinition` (after `trors.ts`, `gmw.ts`, `mts.ts`, `sm.ts`), and the first
* box with player roles.
*
* Source of truth: `docs/campaign-modes/markdown/mc32_mutant_genesis.md` (cited as "MC32 p. N"; the page numbers are the
* PDF's: the five scenarios' Campaign Instructions are pp. 7, 10, 12, 16 and 19, the campaign rules pp. 4-5, the log
* sheet p. 24) and `docs/phase7-wave6.md` §1.1, §1.7, §2.3, §3.20, §3.23, §3.24 and the §4.1 decisions (Q11-Q14).
* Every `CampaignInstruction` carries the printed bullet it encodes, in printed order; an instruction the rulebook does
* not print as a bullet (a composition step, the draw half of "takes 1 random upgrade") says so in its text.
*
* ---------------------------------------------------------------------------------------------------------------
* MODELING
*
* - **Roles** (MC32 p. 5). `role` is a per-seat `choice` log field; "each player must choose a different role" is a
*   shared `rolesTaken` strike list the seats choose from in order (`fieldOptions { unstruckOnly }`), striking what
*   they take. The role pool is the role's own campaign set (`MUT_GEN_CAMPAIGN.roles`); `campaignSet` names one set
*   by id, so "a random upgrade from their role's set" is one `if` per role.
* - **Role upgrades.** Dealt between games (`random` over the role's set, which skips cards removed from the campaign,
*   so the pool shrinks) into the seat's `roleUpgrade` field and set aside (`setAsideCards`); an in-game instruction
*   puts the seat's own card into play under its control. Victory removes the card from the campaign ("Remove each role
*   upgrade that began the game in play"). Each card's own "Remove this card from the game and the campaign pool" is
*   an ability (the cards' scripts, a later task) and survives a retry (RRG 1.8 p. 29); an *unused* upgrade is not
*   removed by a lost game, and the retry deals again from what the pool still holds (§4.1 Q12). The draw clears the
*   seat's `roleUpgrade` first, so a scenario where no upgrade was earned removes nothing at its Victory.
* - **Role-building** (MC32 p. 5): per seat, up to 1 event and up to 1 upgrade from the role's two aspects that the
*   seat's deck does not already include (`notInOwnDeck`, by title), granted `thisGame` (they expire when the game
*   ends, exempt from deck size).
* - **Future Past deck** (§3.24). Every node composes the `future_past` and `mut_gen_campaign` sets set aside. Setup
*   shuffles the recorded Future Past cards into the encounter deck, then builds the "Future Past" scenario deck from
*   what is still set aside (`buildScenarioDeck { from: ["setAside"] }`), so a Future Past card that is in none of the
*   log's lists is back in the deck next scenario (§4.1 Q13). Victory adds each Future Past card found in the
*   encounter deck(s), discard pile(s) and in play to `futurePast` (`cardsInEncounterDeckAndDiscard`, appended
*   `distinct`: a recorded card is shuffled back in and found again, and is not recorded twice; the set-aside "Future
*   Past" scenario deck is not the encounter deck and is not read), and removes the Future Past cards in the victory
*   display (recorded in `futurePastVictoryDisplay`, then `removeFromCampaign`).
* - **Defeated flags.** "If the X side scheme was defeated" reads the defeat events (`cardsDefeated`), not "no longer
*   in play": each campaign side scheme flips as it is defeated.
* - **Captives and Jubilee.** Scenario 2's Victory records the CAPTIVE allies that entered play (`captives`) and
*   whether Jubilee is in play (`jubilee`). Scenarios 3-5 set the recorded cards aside (`setAsideCards`) and the first
*   player may shuffle each into any player's deck (the ally becomes that player's card for the game, §3.20, Q14);
*   Jubilee is put into play under the first player's control.
* - **Expert campaign** (MC32 p. 5): persistent hit points as every box does; the rejoin token is the price (Q11): a
*   seat whose recorded hit points are 0 is not offered "Decline" (`mts.ts`'s `healToFull`, the same printed sentence).
*
* ---------------------------------------------------------------------------------------------------------------
* NOT AUTHORED: nothing. The two former notes are authored: Victory's "Add each Future Past card found in the encounter
* deck, discard pile, and in play" (`cardsInEncounterDeckAndDiscard` with `inPlay`, appended `distinct`), and
* role-building's "if the deck does not already include the chosen card" (`CollectionFilter.notInOwnDeck`).
*/
var MUT_GEN_ID = campaignId("mut_gen");
var FUTURE_PAST_SET = encounterSetId("future_past");
/** MC32 p. 4: cards 171-175, the encounter-specific campaign cards (all double-sided). */
var CAMPAIGN_SET$1 = encounterSetId("mut_gen_campaign");
/** The scenario deck's printed name (docs/phase7-wave6.md §3.24). The scenarios declare it (`Scenario.separateDecks`). */
var FUTURE_PAST_DECK = "Future Past";
/** MC32 p. 5: the four roles with their associated aspects, from the content record (docs/phase7-wave6.md §1.1). */
var ROLES = MUT_GEN_CAMPAIGN.roles ?? [];
/** MC32 pp. 10-19: "Jubilee (88B)", the ally face of Mutants at the Mall's flip side. */
var JUBILEE_ALLY = cardId("32088b");
var CAPTIVE$1 = trait("CAPTIVE");
/** Rictor, Boom Boom, Cannonball, Wolfsbane (32089-32092): the CAPTIVE allies. */
var CAPTIVE_ALLIES = [
	{
		id: cardId("32089"),
		name: "Rictor"
	},
	{
		id: cardId("32090"),
		name: "Boom Boom"
	},
	{
		id: cardId("32091"),
		name: "Cannonball"
	},
	{
		id: cardId("32092"),
		name: "Wolfsbane"
	}
];
var field$3 = (id) => ({
	kind: "field",
	field: id
});
var seatField$1 = (id) => ({
	kind: "field",
	field: id,
	seat: "self"
});
var constant$3 = (value) => ({
	kind: "const",
	value
});
var choiceOf$2 = (slot) => ({
	kind: "choice",
	slot
});
var futurePastCards = { inEncounterSet: FUTURE_PAST_SET };
/**
* Not printed as its own bullet: makes the campaign cards (171-175) and the Future Past set available to this
* scenario's setup as set-aside cards (`sm.ts`'s `composeCampaignSets` precedent).
*/
function composeCampaignSets$1(prefix, citation) {
	return {
		id: `${prefix}.composition.sets`,
		text: "Make the Future Past set and the campaign cards (171-175) available to this scenario's setup instructions.",
		citation,
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "composeEncounterSets",
				sets: [FUTURE_PAST_SET, CAMPAIGN_SET$1].map((set) => constant$3(set)),
				into: "setAside"
			}]
		}
	};
}
/** MC32 p. 7: "Shuffle the cards from the Future Past modular set and set them aside. This is the Future Past deck." */
function futurePastDeckFirst(id, citation) {
	return {
		id,
		text: "Shuffle the cards from the Future Past modular set and set them aside. This is the Future Past deck.",
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [buildScenarioDeck(FUTURE_PAST_DECK, { from: ["setAside"] })]
		}
	};
}
/** MC32 pp. 10/12/16/19: "Shuffle each Future Past card recorded in the campaign log into the encounter deck. Shuffle
* the remaining cards from the Future Past deck and set them aside." */
function futurePastDeckRecorded(id, citation) {
	return {
		id,
		text: "Shuffle each Future Past card recorded in the campaign log into the encounter deck. Shuffle the remaining cards from the Future Past deck and set them aside.",
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [moveCards(campaignLogCards("futurePast"), "encounterDeckShuffle"), buildScenarioDeck(FUTURE_PAST_DECK, { from: ["setAside"] })]
		}
	};
}
/** "Reveal the <name> (<n>A) side scheme." The side scheme is a composed, set-aside campaign card. */
function revealCampaignSideScheme(id, citation, name, number) {
	return {
		id,
		text: `Reveal the ${name} (${number}A) side scheme.`,
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [selectCards("campaign-scheme", encounterSetAside({ name })), revealCard(chosen("campaign-scheme"), firstPlayer)]
		}
	};
}
/**
* The draw half of "each player takes 1 random upgrade from their role's set of cards and puts it into play under
* their control" (MC32 pp. 7/10/12/16/19), not printed as its own bullet. Clears the seat's `roleUpgrade` first, so a
* scenario whose gate fails removes nothing at Victory. `gate` is the printed "If … is checked in the campaign log".
*/
function roleUpgradeDraw(id, citation, gate) {
	const dealt = (role) => ({
		kind: "if",
		when: {
			kind: "fieldContains",
			field: "role",
			value: role.id,
			seat: "self"
		},
		then: [{
			kind: "random",
			slot: "roleUpgrade",
			from: {
				kind: "campaignSet",
				encounterSetId: role.encounterSetId
			}
		}, {
			kind: "if",
			when: {
				kind: "choiceMade",
				slot: "roleUpgrade"
			},
			then: [{
				kind: "setAsideCards",
				cards: [choiceOf$2("roleUpgrade")]
			}, {
				kind: "setField",
				field: "roleUpgrade",
				seat: "self",
				value: choiceOf$2("roleUpgrade")
			}]
		}]
	});
	const deal = ROLES.map(dealt);
	return {
		id,
		text: "Each player draws a random role upgrade, set aside to be put into play by the next instruction.",
		citation,
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "forEachSeat",
				ops: [{
					kind: "clearField",
					field: "roleUpgrade",
					seat: "self"
				}, ...gate ? [{
					kind: "if",
					when: gate,
					then: deal
				}] : deal]
			}]
		}
	};
}
/** The in-game half: "… and puts it into play under their control." */
function roleUpgradePut(id, citation, text, gate) {
	return {
		id,
		text,
		citation,
		...gate ? { when: gate } : {},
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [forEachPlayer(eachPlayer, [selectCards("role-upgrade", campaignLogCards("roleUpgrade", { seat: thatPlayer })), putIntoPlay(chosen("role-upgrade"), thatPlayer, { controllerStated: true })])]
		}
	};
}
/**
* MC32 p. 5, "Role-building": "each player may choose up to 1 copy of an event and/or 1 copy of an upgrade in their
* collection from their role's associated aspects … Cards chosen this way do not count toward minimum or maximum deck
* size" and are in the deck "for that game" (`grantCard { thisGame }`). Printed after the upgrade bullet in every
* scenario, and read as unconditional: it is its own sentence, and p. 5 states it for "setting up a scenario".
*/
function roleBuilding(id, citation) {
	const pick = (category, slot, aspects) => {
		return [{
			kind: "choose",
			slot,
			chooser: "eachSeat",
			optional: true,
			from: {
				kind: "collection",
				filter: {
					categories: [category],
					aspects,
					notInOwnDeck: true
				}
			}
		}, {
			kind: "if",
			when: {
				kind: "choiceMade",
				slot
			},
			then: [{
				kind: "grantCard",
				seat: "self",
				card: choiceOf$2(slot),
				permanence: "thisGame"
			}]
		}];
	};
	return {
		id,
		text: "Each player may role-build to modify their deck (see page 5).",
		citation,
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "forEachSeat",
				ops: ROLES.map((role) => ({
					kind: "if",
					when: {
						kind: "fieldContains",
						field: "role",
						value: role.id,
						seat: "self"
					},
					then: [...pick("event", "roleEvent", role.aspects), ...pick("upgrade", "roleUpgradeCard", role.aspects)]
				}))
			}]
		}
	};
}
/** The four "<Scenario side scheme> Defeated" boxes: "If the X side scheme was defeated, record it in the campaign log." */
function sideSchemeRecord(id, citation, fieldId, name, number) {
	return {
		id,
		text: `If the ${name} (${number}A) side scheme was defeated, record it in the campaign log.`,
		citation,
		step: {
			kind: "record",
			writes: [{
				field: fieldId,
				mode: "set",
				value: {
					kind: "atLeast",
					of: {
						kind: "cardsDefeated",
						name
					},
					amount: 1
				}
			}]
		}
	};
}
/**
* MC32 pp. 7/10/12/16, the Future Past Victory bullet, the record half: "Add each Future Past card found in the
* encounter deck, discard pile, and in play to the campaign log", and (not printed as its own write) the Future Past
* cards in the victory display, for the next instruction to remove. The add is `distinct`: setup shuffled the recorded
* cards into the encounter deck, so the list grows by what is newly found rather than naming a card twice.
*/
function futurePastVictoryDisplayRecord(id, citation) {
	return {
		id,
		text: "Add each Future Past card found in the encounter deck, discard pile, and in play to the campaign log. The Future Past cards in the victory display are recorded too, to be removed by the next instruction.",
		citation,
		step: {
			kind: "record",
			writes: [{
				field: "futurePast",
				mode: "append",
				distinct: true,
				value: {
					kind: "cardsInEncounterDeckAndDiscard",
					query: futurePastCards,
					inPlay: true
				}
			}, {
				field: "futurePastVictoryDisplay",
				mode: "set",
				value: {
					kind: "cardsInVictoryDisplay",
					query: futurePastCards
				}
			}]
		}
	};
}
/** … and the removal half, which names the cards the previous instruction recorded in the victory display. */
function futurePastRemove(id, citation) {
	return {
		id,
		text: "Remove each Future Past card in the victory display from the campaign.",
		citation,
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "removeFromCampaign",
				cards: [field$3("futurePastVictoryDisplay")]
			}]
		}
	};
}
/** "Remove each role upgrade that began the game in play from the campaign." (MC32 pp. 7/10/12/16) */
function roleUpgradeRemove(id, citation) {
	return {
		id,
		text: "Remove each role upgrade that began the game in play from the campaign.",
		citation,
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "forEachSeat",
				ops: [{
					kind: "removeFromCampaign",
					cards: [seatField$1("roleUpgrade")]
				}, {
					kind: "clearField",
					field: "roleUpgrade",
					seat: "self"
				}]
			}]
		}
	};
}
var JUBILEE_IN_PLAY = {
	kind: "atLeast",
	of: {
		kind: "cardsInPlay",
		query: {
			categories: ["ally"],
			name: "Jubilee"
		}
	},
	amount: 1
};
/** "If Jubilee (88B) is in play, record that in the campaign log." (MC32 pp. 10/12/16; pp. 12/16 add "Otherwise,
* remove her from the campaign log", which is the same write of an unchecked box.) */
function jubileeRecord(id, citation, removeIfNot) {
	return {
		id,
		text: removeIfNot ? "If Jubilee (88B) is in play, record that in the campaign log. Otherwise, remove her from the campaign log." : "If Jubilee (88B) is in play, record that in the campaign log.",
		citation,
		step: {
			kind: "record",
			writes: [{
				field: "jubilee",
				mode: "set",
				value: JUBILEE_IN_PLAY
			}]
		}
	};
}
/** "If Jubilee (88B) is in the campaign log, put her into play." (MC32 pp. 12/16/19) She is not in a scenario's own
* sets after scenario 2, so she is set aside by id first (`setAsideCards`). */
function jubileeIntoPlay(prefix, citation) {
	return [{
		id: `${prefix}.composition.jubilee`,
		text: "Set Jubilee aside when she is in the campaign log, to be put into play by the setup instruction that names her.",
		citation,
		when: {
			kind: "fieldIsSet",
			field: "jubilee"
		},
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "setAsideCards",
				cards: [constant$3(JUBILEE_ALLY)]
			}]
		}
	}];
}
function jubileePut(id, citation) {
	return {
		id,
		text: "If Jubilee (88B) is in the campaign log, put her into play.",
		citation,
		when: {
			kind: "fieldIsSet",
			field: "jubilee"
		},
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [selectCards("jubilee", encounterSetAside({
				name: "Jubilee",
				categories: ["ally"]
			})), putIntoPlay(chosen("jubilee"), firstPlayer)]
		}
	};
}
/** A recorded CAPTIVE ally that scenario 3 did not take out of the campaign (MC32 p. 12). */
var stillAvailableCaptive = (captive) => ({
	kind: "and",
	of: [{
		kind: "fieldContains",
		field: "captives",
		value: captive
	}, {
		kind: "not",
		of: {
			kind: "fieldContains",
			field: "heldAllies",
			value: captive
		}
	}]
});
/** The set-aside half of "Each CAPTIVE ally recorded in the campaign log may be shuffled into any player's deck." */
function captivesSetAside(id, citation) {
	return {
		id,
		text: "Set each recorded CAPTIVE ally aside, to be offered by the setup instruction that names them.",
		citation,
		step: {
			kind: "betweenGames",
			ops: CAPTIVE_ALLIES.map(({ id: captive }) => ({
				kind: "if",
				when: stillAvailableCaptive(captive),
				then: [{
					kind: "setAsideCards",
					cards: [constant$3(captive)]
				}]
			}))
		}
	};
}
/**
* MC32 pp. 12/16/19 (§3.20, Q14): each recorded CAPTIVE ally "may be shuffled into any player's deck". Optional per
* ally, the first player chooses the deck, and the ally becomes that player's card for the game (`assignOwnerTo`).
*/
function captivesShuffle(id, citation) {
	return {
		id,
		text: "Each CAPTIVE ally recorded in the campaign log may be shuffled into any player's deck.",
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: CAPTIVE_ALLIES.map(({ id: captive, name }) => ifThen(allOf$1(campaignLogHas("captives", captive), not$1(campaignLogHas("heldAllies", captive))), chooseOneBy(firstPlayer, option(`Shuffle ${name} into a player's deck`, choosePlayer(`captive-${name}-deck`, firstPlayer), grantOwnedCards(encounterSetAside({
				name,
				categories: ["ally"]
			}), "deckShuffle", chosenPlayer(`captive-${name}-deck`))), option("Decline", []))))
		}
	};
}
/** MC32 p. 5 / pp. 10-19: "Expert Campaign Only: Record each identity's remaining hit points in the campaign log." */
function hpRecord$1(id, citation) {
	return {
		id,
		text: "Expert Campaign Only: Record each identity's remaining hit points in the campaign log.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "record",
			writes: [{
				field: "remainingHp",
				seat: "each",
				mode: "set",
				value: { kind: "remainingHitPointsCappedAtBase" }
			}]
		}
	};
}
/** MC32 pp. 10/12/16/19: "Expert Campaign Only: Set each player's hit points to their remaining hit point value
* recorded in the campaign log for the previous scenario." */
function hpSet$1(id, citation) {
	return {
		id,
		text: "Expert Campaign Only: Set each player's hit points to their remaining hit point value recorded in the campaign log for the previous scenario.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [forEachPlayer(eachPlayer, setRemainingHitPoints(campaignLogValue("remainingHp", { seat: thatPlayer }), identityOf(thatPlayer)))]
		}
	};
}
/**
* MC32 pp. 10/12/16/19: "Expert Campaign Only: Each player may place 1 acceleration token on the main scheme to heal
* their identity to its full hit point value." **A defeated player must take it** (MC32 p. 5: they "can rejoin their
* teammates for the next scenario by placing an acceleration token on the main scheme to restore their identity to
* full hit points"; docs/phase7-wave6.md §4.1 Q11): an identity whose recorded hit points are 0 is not offered
* "Decline" (`mts.ts`'s `healToFull`, the same sentence).
*/
function healToFull(id, citation) {
	const place = [addAccelerationToken()];
	const healFull = heal(damageOn(identityOf(thatPlayer)), identityOf(thatPlayer));
	return {
		id,
		text: "Expert Campaign Only: Each player may place 1 acceleration token on the main scheme to heal their identity to its full hit point value.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [forEachPlayer(eachPlayer, ifThen(campaignLogAtLeast("remainingHp", 1, { seat: thatPlayer }), chooseOneBy(thatPlayer, option("Heal to full · +1 acceleration token", ...place, healFull), option("Decline", [])), [...place, healFull]))]
		}
	};
}
var flagSet = (fieldId) => ({
	kind: "fieldIsSet",
	field: fieldId
});
var MUT_GEN_CAMPAIGN_DEFINITION = {
	campaignId: MUT_GEN_ID,
	version: "1",
	logFields: [
		{
			id: "remainingHp",
			label: "Remaining hit points (expert)",
			scope: "perSeat",
			type: {
				kind: "number",
				min: 0
			},
			whenModes: { expertCampaign: true },
			citation: "MC32 p. 5"
		},
		{
			id: "role",
			label: "Role",
			scope: "perSeat",
			type: {
				kind: "choice",
				options: ROLES.map((role) => role.id)
			},
			citation: "MC32 p. 5"
		},
		{
			id: "rolesTaken",
			label: "Roles taken (working)",
			scope: "shared",
			type: {
				kind: "strikeList",
				options: ROLES.map((role) => role.id)
			},
			hidden: true,
			citation: "MC32 p. 5"
		},
		{
			id: "roleUpgrade",
			label: "Role upgrade in play",
			scope: "perSeat",
			type: { kind: "cardRef" },
			citation: "MC32 p. 24"
		},
		{
			id: "frightenedPolice",
			label: "Frightened Police Defeated",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC32 p. 24"
		},
		{
			id: "enemyOfMyEnemy",
			label: "Enemy of My Enemy Defeated",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC32 p. 24"
		},
		{
			id: "findThePrisoners",
			label: "Find the Prisoners Defeated",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC32 p. 24"
		},
		{
			id: "surpriseAttack",
			label: "Surprise Attack Defeated",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC32 p. 24"
		},
		{
			id: "futurePastVictoryDisplay",
			label: "Future Past Cards in the Victory Display",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC32 p. 24"
		},
		{
			id: "futurePast",
			label: "Future Past Cards in the Encounter Deck",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC32 p. 24"
		},
		{
			id: "jubilee",
			label: "Jubilee",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC32 p. 24"
		},
		{
			id: "captives",
			label: "Allies from Abduction Protocols",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC32 p. 24"
		},
		{
			id: "heldAllies",
			label: "Allies under Rescue Captives or Find the Prisoners",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC32 p. 24"
		}
	],
	everyNodeVictory: [defeatedSeatRecordsZero("mc32.victory.defeatedHp", "MC32 p. 5")],
	elimination: {
		id: "mc32.elimination",
		text: "Expert Campaign Only: If a player is defeated during a scenario that their teammates go on to win, the defeated player does not participate in the Victory steps of that scenario.",
		citation: "MC32 p. 5",
		whenModes: { expertCampaign: true }
	},
	loss: {
		retry: "byInstruction",
		retryBaseline: "nodeStart"
	},
	graph: {
		kind: "linear",
		nodes: [
			{
				id: "sabretooth",
				label: "Scenario #1 - Sabretooth",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("sabretooth")
				},
				composition: [composeCampaignSets$1("mc32.s1", "MC32 p. 7")],
				setup: [
					{
						id: "mc32.s1.setup.identity",
						text: "Each player records their identity in the campaign log found on the back cover of this rulebook. Players cannot switch identities during a campaign.",
						citation: "MC32 p. 7",
						step: {
							kind: "betweenGames",
							ops: []
						}
					},
					{
						id: "mc32.s1.setup.roles",
						text: "Each player chooses one of the campaign roles. Record each player's role in the campaign log.",
						citation: "MC32 p. 7",
						step: {
							kind: "betweenGames",
							ops: [{
								kind: "forEachSeat",
								ops: [
									{
										kind: "choose",
										slot: "role",
										chooser: "eachSeat",
										from: {
											kind: "fieldOptions",
											field: "rolesTaken",
											unstruckOnly: true
										}
									},
									{
										kind: "setField",
										field: "role",
										seat: "self",
										value: choiceOf$2("role")
									},
									{
										kind: "strike",
										field: "rolesTaken",
										option: choiceOf$2("role")
									}
								]
							}]
						}
					},
					roleUpgradeDraw("mc32.s1.setup.role-upgrade-draw", "MC32 p. 7"),
					roleUpgradePut("mc32.s1.setup.role-upgrade", "MC32 p. 7", "Each player takes one random upgrade from their role's set of cards and puts it into play under their control."),
					roleBuilding("mc32.s1.setup.role-building", "MC32 p. 7"),
					futurePastDeckFirst("mc32.s1.setup.future-past", "MC32 p. 7"),
					revealCampaignSideScheme("mc32.s1.setup.frightened-police", "MC32 p. 7", "Frightened Police", "171")
				],
				victory: [
					sideSchemeRecord("mc32.s1.victory.frightened-police", "MC32 p. 7", "frightenedPolice", "Frightened Police", "171"),
					futurePastVictoryDisplayRecord("mc32.s1.victory.future-past-display", "MC32 p. 7"),
					futurePastRemove("mc32.s1.victory.future-past", "MC32 p. 7"),
					roleUpgradeRemove("mc32.s1.victory.role-upgrades", "MC32 p. 7"),
					hpRecord$1("mc32.s1.victory.hp", "MC32 p. 7")
				]
			},
			{
				id: "project-wideawake",
				label: "Scenario #2 - Project Wideawake",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("project-wideawake")
				},
				composition: [composeCampaignSets$1("mc32.s2", "MC32 p. 10")],
				setup: [
					futurePastDeckRecorded("mc32.s2.setup.future-past", "MC32 p. 10"),
					roleUpgradeDraw("mc32.s2.setup.role-upgrade-draw", "MC32 p. 10", flagSet("frightenedPolice")),
					roleUpgradePut("mc32.s2.setup.role-upgrade", "MC32 p. 10", "If Frightened Police Defeated is checked in the campaign log, each player takes 1 random upgrade from their role's set of cards and puts it into play under their control.", flagSet("frightenedPolice")),
					roleBuilding("mc32.s2.setup.role-building", "MC32 p. 10"),
					revealCampaignSideScheme("mc32.s2.setup.enemy-of-my-enemy", "MC32 p. 10", "Enemy of My Enemy", "172"),
					hpSet$1("mc32.s2.setup.hp-set", "MC32 p. 10"),
					healToFull("mc32.s2.setup.heal", "MC32 p. 10")
				],
				victory: [
					sideSchemeRecord("mc32.s2.victory.enemy-of-my-enemy", "MC32 p. 10", "enemyOfMyEnemy", "Enemy of My Enemy", "172"),
					futurePastVictoryDisplayRecord("mc32.s2.victory.future-past-display", "MC32 p. 10"),
					futurePastRemove("mc32.s2.victory.future-past", "MC32 p. 10"),
					roleUpgradeRemove("mc32.s2.victory.role-upgrades", "MC32 p. 10"),
					jubileeRecord("mc32.s2.victory.jubilee", "MC32 p. 10", false),
					{
						id: "mc32.s2.victory.captives",
						text: "Record the name of each CAPTIVE ally that entered play in the campaign log.",
						citation: "MC32 p. 10",
						step: {
							kind: "record",
							writes: [{
								field: "captives",
								mode: "set",
								value: {
									kind: "cardsThatEnteredPlay",
									query: {
										categories: ["ally"],
										trait: CAPTIVE$1
									}
								}
							}]
						}
					},
					hpRecord$1("mc32.s2.victory.hp", "MC32 p. 10")
				]
			},
			{
				id: "master-mold",
				label: "Scenario #3 - Master Mold",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("master-mold")
				},
				composition: [
					composeCampaignSets$1("mc32.s3", "MC32 p. 12"),
					...jubileeIntoPlay("mc32.s3", "MC32 p. 12"),
					captivesSetAside("mc32.s3.composition.captives", "MC32 p. 12")
				],
				setup: [
					futurePastDeckRecorded("mc32.s3.setup.future-past", "MC32 p. 12"),
					jubileePut("mc32.s3.setup.jubilee", "MC32 p. 12"),
					captivesShuffle("mc32.s3.setup.captives", "MC32 p. 12"),
					roleUpgradeDraw("mc32.s3.setup.role-upgrade-draw", "MC32 p. 12", flagSet("enemyOfMyEnemy")),
					roleUpgradePut("mc32.s3.setup.role-upgrade", "MC32 p. 12", "If Enemy of My Enemy Defeated is checked in the campaign log, each player takes 1 random upgrade from their role's set of cards and puts it into play under their control.", flagSet("enemyOfMyEnemy")),
					roleBuilding("mc32.s3.setup.role-building", "MC32 p. 12"),
					revealCampaignSideScheme("mc32.s3.setup.find-the-prisoners", "MC32 p. 12", "Find the Prisoners", "173"),
					hpSet$1("mc32.s3.setup.hp-set", "MC32 p. 12"),
					healToFull("mc32.s3.setup.heal", "MC32 p. 12")
				],
				victory: [
					sideSchemeRecord("mc32.s3.victory.find-the-prisoners", "MC32 p. 12", "findThePrisoners", "Find the Prisoners", "173"),
					futurePastVictoryDisplayRecord("mc32.s3.victory.future-past-display", "MC32 p. 12"),
					futurePastRemove("mc32.s3.victory.future-past", "MC32 p. 12"),
					roleUpgradeRemove("mc32.s3.victory.role-upgrades", "MC32 p. 12"),
					jubileeRecord("mc32.s3.victory.jubilee", "MC32 p. 12", true),
					{
						id: "mc32.s3.victory.held-allies",
						text: "Record the name of each ally that ended the game under Find the Prisoners or Rescue Captives. These allies cannot be used for the rest of the campaign.",
						citation: "MC32 p. 12",
						step: {
							kind: "record",
							writes: [{
								field: "heldAllies",
								mode: "set",
								value: {
									kind: "cardsTuckedUnder",
									under: { anyOf: [{ name: "Find the Prisoners" }, { name: "Rescue Captives" }] },
									query: { categories: ["ally"] }
								}
							}]
						}
					},
					{
						id: "mc32.s3.victory.held-allies-remove",
						text: "Remove the allies recorded by the previous instruction from the campaign: they cannot be used for the rest of the campaign.",
						citation: "MC32 p. 12",
						step: {
							kind: "betweenGames",
							ops: [{
								kind: "removeFromCampaign",
								cards: [field$3("heldAllies")]
							}]
						}
					},
					hpRecord$1("mc32.s3.victory.hp", "MC32 p. 12")
				]
			},
			{
				id: "mansion-attack",
				label: "Scenario #4 - Mansion Attack",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("mansion-attack")
				},
				composition: [
					composeCampaignSets$1("mc32.s4", "MC32 p. 16"),
					...jubileeIntoPlay("mc32.s4", "MC32 p. 16"),
					captivesSetAside("mc32.s4.composition.captives", "MC32 p. 16")
				],
				setup: [
					futurePastDeckRecorded("mc32.s4.setup.future-past", "MC32 p. 16"),
					jubileePut("mc32.s4.setup.jubilee", "MC32 p. 16"),
					captivesShuffle("mc32.s4.setup.captives", "MC32 p. 16"),
					roleUpgradeDraw("mc32.s4.setup.role-upgrade-draw", "MC32 p. 16", flagSet("findThePrisoners")),
					roleUpgradePut("mc32.s4.setup.role-upgrade", "MC32 p. 16", "If Find the Prisoners Defeated is checked in the campaign log, each player takes 1 random upgrade from their role's set of cards and puts it into play under their control.", flagSet("findThePrisoners")),
					roleBuilding("mc32.s4.setup.role-building", "MC32 p. 16"),
					revealCampaignSideScheme("mc32.s4.setup.surprise-attack", "MC32 p. 16", "Surprise Attack", "174"),
					hpSet$1("mc32.s4.setup.hp-set", "MC32 p. 16"),
					healToFull("mc32.s4.setup.heal", "MC32 p. 16")
				],
				victory: [
					sideSchemeRecord("mc32.s4.victory.surprise-attack", "MC32 p. 16", "surpriseAttack", "Surprise Attack", "174"),
					futurePastVictoryDisplayRecord("mc32.s4.victory.future-past-display", "MC32 p. 16"),
					futurePastRemove("mc32.s4.victory.future-past", "MC32 p. 16"),
					roleUpgradeRemove("mc32.s4.victory.role-upgrades", "MC32 p. 16"),
					jubileeRecord("mc32.s4.victory.jubilee", "MC32 p. 16", true),
					hpRecord$1("mc32.s4.victory.hp", "MC32 p. 16")
				]
			},
			{
				id: "magneto",
				label: "Scenario #5 - Magneto",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("magneto")
				},
				composition: [
					composeCampaignSets$1("mc32.s5", "MC32 p. 19"),
					...jubileeIntoPlay("mc32.s5", "MC32 p. 19"),
					captivesSetAside("mc32.s5.composition.captives", "MC32 p. 19")
				],
				setup: [
					futurePastDeckRecorded("mc32.s5.setup.future-past", "MC32 p. 19"),
					jubileePut("mc32.s5.setup.jubilee", "MC32 p. 19"),
					captivesShuffle("mc32.s5.setup.captives", "MC32 p. 19"),
					roleUpgradeDraw("mc32.s5.setup.role-upgrade-draw", "MC32 p. 19", flagSet("surpriseAttack")),
					roleUpgradePut("mc32.s5.setup.role-upgrade", "MC32 p. 19", "If Surprise Attack Defeated is checked in the campaign log, each player takes 1 random upgrade from their role's set of cards and puts it into play under their control.", flagSet("surpriseAttack")),
					roleBuilding("mc32.s5.setup.role-building", "MC32 p. 19"),
					revealCampaignSideScheme("mc32.s5.setup.magnetos-fortress", "MC32 p. 19", "Magneto's Fortress", "175"),
					hpSet$1("mc32.s5.setup.hp-set", "MC32 p. 19"),
					healToFull("mc32.s5.setup.heal", "MC32 p. 19")
				],
				victory: [{
					id: "mc32.s5.victory.win",
					text: "Magneto is defeated and the players win the campaign! Turn the page to read the conclusion.",
					citation: "MC32 p. 19",
					step: {
						kind: "betweenGames",
						ops: []
					}
				}],
				defeat: [{
					id: "mc32.s5.defeat.lose-campaign",
					text: "Expert Campaign Only: If the players lose this game, Magneto rules the world with an iron fist and the players lose the campaign.",
					citation: "MC32 p. 19",
					whenModes: { expertCampaign: true },
					step: {
						kind: "betweenGames",
						ops: [{
							kind: "endCampaign",
							result: "lost"
						}]
					}
				}]
			}
		]
	}
};
// ../cards/src/campaigns/next_evol.ts
/**
* NeXt Evolution (MC40) — the seventh `CampaignDefinition` (after `trors.ts`, `gmw.ts`, `mts.ts`, `sm.ts`, `mut_gen.ts`
* and `mojo.ts`): five scenarios (Morlock Siege, On the Run, Juggernaut, Mister Sinister, Stryfe) in numerical order, a
* campaign player side scheme chosen for each, and the environment each earns.
*
* Source of truth: `docs/campaign-modes/markdown/mc40_next_evolution.md` ("MC40 p. N", the PDF's pages: the campaign
* rules pp. 6-7, the five scenarios' Campaign Instructions pp. 9, 11, 14, 16 and 18, the log sheet p. 24) and
* `docs/phase7-wave7.md` §1.19-§1.21, §2.10, §3.40-§3.46 and the §4.1 decisions (Q24, Q25, Q28). Every
* `CampaignInstruction` carries the printed bullet it encodes, in printed order; an instruction the rulebook does not
* print as a bullet (a composition step, the set-aside half of "put into play", the removal p. 7 describes) says so.
*
* ---------------------------------------------------------------------------------------------------------------
* MODELING
*
* - **The six player side schemes** (MC40 p. 7) are `sideSchemes`, a `strikeList` over the six scheme titles (a struck
*   option is a row whose "Scenario Chosen" box is filled). `sideSchemeScenario1`..`5` record which row each scenario
*   used. A scheme is chosen by the players as a group from the unstruck rows (`choose`, `fieldOptions
*   unstruckOnly`), marked and struck at once. Scenario 1 offers all six; scenarios 2-5 print "that has not been chosen
*   previously", which is exactly what a strike means. The pairing (scheme, encounter card, environment) is the log
*   sheet's own row table (`SCHEMES`).
* - **A retry repeats the choice** (MC40 p. 7, §3.40): the `choose` carries `repeatOnRetry`, so a lost scenario's retry
*   is not asked again, and `retryBaseline: "nodeStart"` rolls the strike, the mark and the encounter card back so
*   they are written again from the same pick.
* - **Putting the scheme into play.** Between games the chosen a face (and, so the Action of an environment that may
*   enter play this game can find them, the Pouches or the Safehouse it hands out) is set aside; in game the scheme is
*   put into play, controlled by nobody (§4.1 Q24: the card is nobody's, `putIntoPlay` on an unowned card).
* - **Earning** (p. 7): only the Victory step records an environment (`environmentsEarned`, the b faces), so a scheme
*   defeated in a lost game earns nothing. A chosen scheme that is not among the environments earned when the players
*   win "is removed from the campaign and cannot be chosen again" (both faces, `removeFromCampaign`); its encounter card
*   stays in `encounterCards` ("even if the players do not defeat the player side scheme").
* - **Encounter cards** accumulate in `encounterCards`: each setup appends its own scheme's card, sets every recorded
*   card aside and shuffles them into the encounter deck (scenario 1 therefore adds one card, scenario 5 five).
* - **Earned environments** are set aside between games and put into play in game, in the log sheet's row order ("in any
*   order": none reads another). Each enters play, so Team Assembled, Safehouse Established, Geared Up and Mission
*   Prepped get their counter again every scenario. Scenario 2 also gives each enemy a tough status card when one is
*   earned; scenarios 3-5 count the campaign environments in play for their momentum counter and threat.
* - **Scenario 2 before 1A's Setup** (`beforeScenarioSetup`, §3.42): each villain recorded under Marauders Defeated is
*   removed from the game by title (`byName`: scenario 1 may have recorded the other mode's face), so the draw is among
*   the four that remain. Their minions stay in the deck.
* - **Morlocks Saved** (p. 11): one gated search per possible count (1-4); the first player chooses the player and that
*   player adds any card of their deck to their hand and shuffles. It resolves after mulligans (§4.1 Q28 = B), as an
*   extra card on top of the opening hand.
* - **Black Tom Cassidy** (p. 14, scenario 3): the card and 1 per player Creeping Willow are taken from the encounter
*   deck into the set-aside area, a random one is dealt facedown to each player (the seeded RNG, `encounterSetAside` with
*   `random`), and the remaining card is shuffled into the encounter deck. The set must be in the encounter deck: "it
*   is required when playing Juggernaut in campaign mode", so the node names it (`requiredModularSetIds`). The game
*   builder passes `campaignModularSetIds(start, …)` as the scenario's modular sets, and `createGame` refuses a
*   scenario 3 without a card of the set.
* - **Hope Summers's damage** (pp. 14-18): recorded by Victory in scenarios 3 and 4 (`hopeDamage3`, `hopeDamage4`),
*   and in scenarios 4 and 5 the first player decides for the group between that much damage on her ("place", not
*   "deal") or that much threat on Teleported Away / Stryfe's Grasp. Nothing to choose at 0.
* - **Expert campaign** (p. 7): the shared `expert-helpers.ts`. Scenarios 2 and 4 heal with an acceleration token,
*   scenarios 3 and 5 with a facedown encounter card; a defeated player must pay it to rejoin. A seat that sat out a won
*   scenario's Victory steps records nothing (`elimination`). Losing Stryfe loses the campaign.
*/
var NEXT_EVOL_ID = campaignId("next_evol");
var CAMPAIGN_SET = encounterSetId("next_evol_campaign");
var BLACK_TOM_CASSIDY_SET = encounterSetId("black_tom_cassidy");
var MORLOCK = trait("MORLOCK");
var PSIONIC = trait("PSIONIC");
var constant$2 = (value) => ({
	kind: "const",
	value
});
var field$2 = (id) => ({
	kind: "field",
	field: id
});
var choiceOf$1 = (slot) => ({
	kind: "choice",
	slot
});
/** The log sheet's rows, in its order: scheme / encounter card / environment (MC40 p. 24, docs/phase7-wave7.md §1.19). */
var SCHEMES = [
	{
		name: "Establish Safehouse",
		scheme: cardId("40191a"),
		encounterCard: cardId("40201"),
		environment: cardId("40191b"),
		supply: {
			name: "Safehouse",
			card: cardId("40197"),
			perPlayer: false
		}
	},
	{
		name: "Mission Prep",
		scheme: cardId("40193a"),
		encounterCard: cardId("40200"),
		environment: cardId("40193b")
	},
	{
		name: "Assemble the Team",
		scheme: cardId("40190a"),
		encounterCard: cardId("40199"),
		environment: cardId("40190b")
	},
	{
		name: "Gear Up",
		scheme: cardId("40192a"),
		encounterCard: cardId("40203"),
		environment: cardId("40192b"),
		supply: {
			name: "Pouches",
			card: cardId("40196"),
			perPlayer: true
		}
	},
	{
		name: "Practice Maneuvers",
		scheme: cardId("40194a"),
		encounterCard: cardId("40198"),
		environment: cardId("40194b")
	},
	{
		name: "Prepare Defenses",
		scheme: cardId("40195a"),
		encounterCard: cardId("40202"),
		environment: cardId("40195b")
	}
];
var SCHEME_NAMES = SCHEMES.map((row) => row.name);
var NODE_COUNT = 5;
var sideSchemeFieldOf = (scenarioNumber) => `sideSchemeScenario${scenarioNumber}`;
var CAMPAIGN_ENVIRONMENTS = {
	categories: ["environment"],
	inEncounterSet: CAMPAIGN_SET
};
var campaignEnvironmentsInPlay = countOf$1(query("environment", { inEncounterSet: CAMPAIGN_SET }));
var chosenFor = (scenarioNumber, row) => ({
	kind: "fieldContains",
	field: sideSchemeFieldOf(scenarioNumber),
	value: row.name
});
var earned = (row) => ({
	kind: "fieldContains",
	field: "environmentsEarned",
	value: row.environment
});
/**
* "The players as a group choose [one] player side scheme listed in the campaign log [that has not been chosen
* previously]", and "Mark the player side scheme as chosen for scenario #N". Printed as two bullets, one step: the pick
* and its mark share a slot. A retry repeats the pick (§3.40).
*/
function chooseScheme(scenarioNumber, prefix, citation) {
	const previously = scenarioNumber === 1 ? "" : " that has not been chosen previously";
	return {
		id: `${prefix}.choose`,
		text: `The players as a group choose 1 player side scheme listed in the campaign log${previously}, and mark the player side scheme as chosen for scenario #${scenarioNumber} in the campaign log.`,
		citation,
		step: {
			kind: "betweenGames",
			ops: [
				{
					kind: "choose",
					slot: "scheme",
					chooser: "group",
					from: {
						kind: "fieldOptions",
						field: "sideSchemes",
						unstruckOnly: true
					},
					repeatOnRetry: true
				},
				{
					kind: "setField",
					field: sideSchemeFieldOf(scenarioNumber),
					value: choiceOf$1("scheme")
				},
				{
					kind: "strike",
					field: "sideSchemes",
					option: choiceOf$1("scheme")
				}
			]
		}
	};
}
/**
* Not printed as its own bullet: sets the chosen scheme aside, and the supply its environment hands out once it flips
* (Pouches for Geared Up, Safehouse for Safehouse Established). An environment already earned has its supply set aside
* with it (`earnedEnvironments`); a scheme chosen cannot be an earned one.
*/
function setChosenSchemeAside(scenarioNumber, prefix, citation) {
	const supplies = SCHEMES.flatMap((row) => row.supply ? [{
		kind: "if",
		when: chosenFor(scenarioNumber, row),
		then: [{
			kind: "setAsideCards",
			cards: [constant$2(row.supply.card)],
			...row.supply.perPlayer ? { copies: { kind: "seatCount" } } : {}
		}]
	}] : []);
	return {
		id: `${prefix}.scheme-set-aside`,
		text: "Set the chosen player side scheme aside, with what its environment hands out, to be put into play by the next instruction.",
		citation,
		step: {
			kind: "betweenGames",
			ops: [...SCHEMES.map((row) => ({
				kind: "if",
				when: chosenFor(scenarioNumber, row),
				then: [{
					kind: "setAsideCards",
					cards: [constant$2(row.scheme)]
				}]
			})), ...supplies]
		}
	};
}
/** "Put the chosen player side scheme into play." Controlled by nobody (§4.1 Q24). */
function putSchemeIntoPlay(scenarioNumber, id, citation) {
	return {
		id,
		text: "Put the chosen player side scheme into play.",
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: SCHEMES.map((row) => ifThen(campaignLogHas(sideSchemeFieldOf(scenarioNumber), row.name), [selectCards("scheme", encounterSetAside({ name: row.name })), putIntoPlay(chosen("scheme"), firstPlayer)]))
		}
	};
}
/** "Take the encounter card listed in the campaign log in the same row as the chosen player side scheme [...]": the record half. */
function recordEncounterCard(scenarioNumber, prefix, citation) {
	return {
		id: `${prefix}.encounter-card-record`,
		text: "Take the encounter card listed in the campaign log in the same row as the chosen player side scheme: add it to the cards recorded for the encounter deck, and set every recorded encounter card aside.",
		citation,
		step: {
			kind: "betweenGames",
			ops: [...SCHEMES.map((row) => ({
				kind: "if",
				when: chosenFor(scenarioNumber, row),
				then: [{
					kind: "appendToList",
					field: "encounterCards",
					value: constant$2(row.encounterCard)
				}]
			})), {
				kind: "setAsideCards",
				cards: [field$2("encounterCards")]
			}]
		}
	};
}
/** "... and shuffle [it / them] into the encounter deck." Scenario 1 prints "it", the rest "each encounter card that corresponds to a player side scheme marked as chosen". */
function shuffleEncounterCards(id, citation, text) {
	return {
		id,
		text,
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [moveCards(campaignLogCards("encounterCards"), "encounterDeckShuffle")]
		}
	};
}
/** The four setup bullets every scenario prints under "choose": choose + mark, put into play, take the encounter card(s). */
function chooseBlock(scenarioNumber, prefix, citation) {
	const text = scenarioNumber === 1 ? "Take the encounter card listed in the campaign log in the same row as the chosen player side scheme and shuffle it into the encounter deck." : "Take each encounter card that corresponds to a player side scheme marked as chosen in the campaign log and shuffle them into the encounter deck.";
	return [
		chooseScheme(scenarioNumber, prefix, citation),
		setChosenSchemeAside(scenarioNumber, prefix, citation),
		putSchemeIntoPlay(scenarioNumber, `${prefix}.scheme`, citation),
		recordEncounterCard(scenarioNumber, prefix, citation),
		shuffleEncounterCards(`${prefix}.encounter-cards`, citation, text)
	];
}
/**
* "Gather each campaign environment marked as 'Earned' in the campaign log. Put those environments into play in any
* order." (pp. 11-18): the b faces set aside between games, put into play in game in the sheet's row order.
*/
function earnedEnvironments(prefix, citation, text) {
	return [{
		id: `${prefix}.environments-set-aside`,
		text: "Set each earned campaign environment aside, to be put into play by the next instruction.",
		citation,
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "setAsideCards",
				cards: [field$2("environmentsEarned")]
			}, ...SCHEMES.flatMap((row) => row.supply ? [{
				kind: "if",
				when: earned(row),
				then: [{
					kind: "setAsideCards",
					cards: [constant$2(row.supply.card)],
					...row.supply.perPlayer ? { copies: { kind: "seatCount" } } : {}
				}]
			}] : [])]
		}
	}, putEarnedEnvironmentsIntoPlay(`${prefix}.environments`, citation, text)];
}
function putEarnedEnvironmentsIntoPlay(id, citation, text) {
	return {
		id,
		text,
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: environmentEffects()
		}
	};
}
function environmentEffects() {
	return SCHEMES.map((row) => {
		const name = ENVIRONMENT_NAMES[row.environment];
		return ifThen(campaignLogHas("environmentsEarned", row.environment), [selectCards("environment", encounterSetAside({
			name,
			categories: ["environment"]
		})), putIntoPlay(chosen("environment"), firstPlayer)]);
	});
}
/** The environments' printed titles (the b faces), for picking them out of the set-aside area. */
var ENVIRONMENT_NAMES = {
	"40191b": "Safehouse Established",
	"40193b": "Mission Prepped",
	"40190b": "Team Assembled",
	"40192b": "Geared Up",
	"40194b": "Practiced Maneuvers",
	"40195b": "Prepared Defenses"
};
/** "Mark each campaign environment in play as 'Earned' in the campaign log (if it is not already)." (also scenario 1, "If there is a campaign environment card in play") */
function recordEnvironments(id, citation, text) {
	return {
		id,
		text,
		citation,
		step: {
			kind: "record",
			writes: [{
				field: "environmentsEarned",
				mode: "append",
				distinct: true,
				value: {
					kind: "cardsInPlay",
					query: CAMPAIGN_ENVIRONMENTS
				}
			}]
		}
	};
}
/**
* MC40 p. 7: "If the players do not defeat the chosen player side scheme by the time they win the scenario, that card is
* removed from the campaign and cannot be chosen again." Not printed as a Victory bullet; it follows the environments
* recorded above, which is how "defeated" is read (the scheme flipped to its environment, and a flipped one is in play).
*/
function removeUndefeatedScheme(scenarioNumber, id) {
	return {
		id,
		text: "If the players did not defeat the chosen player side scheme, it is removed from the campaign and cannot be chosen again.",
		citation: "MC40 p. 7",
		step: {
			kind: "betweenGames",
			ops: SCHEMES.map((row) => ({
				kind: "if",
				when: {
					kind: "and",
					of: [chosenFor(scenarioNumber, row), {
						kind: "not",
						of: earned(row)
					}]
				},
				then: [{
					kind: "removeFromCampaign",
					cards: [constant$2(row.scheme), constant$2(row.environment)]
				}]
			}))
		}
	};
}
/** "Record the amount of damage on Hope Summers in the campaign log." (pp. 14, 16) */
function recordHopeDamage(id, citation, fieldId) {
	return {
		id,
		text: "Record the amount of damage on Hope Summers in the campaign log.",
		citation,
		step: {
			kind: "record",
			writes: [{
				field: fieldId,
				mode: "set",
				value: {
					kind: "damageOn",
					query: {
						categories: ["ally"],
						name: "Hope Summers"
					}
				}
			}]
		}
	};
}
/**
* "The players choose to either place damage on Hope Summers equal to the damage recorded for her from the previous
* scenario in the campaign log, or place that much threat on [the scheme]." The players decide as a group, the first
* player enters it (RRG 1.8 "First Player", p. 19); with nothing recorded there is nothing to choose (foundation row 59).
*/
function hopeDamageOrThreat(id, citation, fieldId, scheme) {
	const recorded = campaignLogValue(fieldId);
	return {
		id,
		text: `The players choose to either place damage on Hope Summers equal to the damage recorded for her from the previous scenario in the campaign log, or place that much threat on ${scheme}.`,
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [ifThen(campaignLogAtLeast(fieldId, 1), chooseOneBy(firstPlayer, option("Place that damage on Hope Summers", placeDamage(recorded, named("Hope Summers"))), option(`Place that much threat on ${scheme}`, placeThreat(recorded, named(scheme)))))]
		}
	};
}
/** `Expert Campaign Only` + `Elimination`, MC40 p. 7. */
var FOURTH_AND_FIFTH_HEAL = healWithFacedownCard$1;
/** MC40 p. 11: "Before resolving the 'Setup' text on Gotta Get Away (103A), remove each villain card recorded in the campaign log under 'Marauders Defeated' from the game." */
var removeMaraudersDefeated = {
	id: "mc40.s2.setup.marauders-removed",
	text: "Before resolving the “Setup” text on Gotta Get Away (103A), remove each villain card recorded in the campaign log under “Marauders Defeated” from the game. (Minion cards with the same title remain in the encounter deck.)",
	citation: "MC40 p. 11",
	step: {
		kind: "inGame",
		window: "beforeScenarioSetup",
		effects: [moveCards(campaignLogCards("maraudersDefeated", {
			byName: true,
			filter: query("villain")
		}), "removedFromGame")]
	}
};
/**
* MC40 p. 11: "For each Morlock saved in the previous scenario, choose a player to search their deck for one card, add
* that card to their hand, and shuffle their deck." One gated copy per possible count (a Morlock for each of four
* allies at most); after mulligans (§4.1 Q28 = B).
*/
var morlockSearches = {
	id: "mc40.s2.setup.morlocks-saved",
	text: "For each Morlock saved in the previous scenario, choose a player to search their deck for one card, add that card to their hand, and shuffle their deck.",
	citation: "MC40 p. 11",
	step: {
		kind: "inGame",
		window: "afterMulligans",
		effects: [
			1,
			2,
			3,
			4
		].map((count) => {
			const slot = `morlock-search-${count}`;
			return ifThen(campaignLogAtLeast("morlocksSaved", count), [
				choosePlayer(slot, firstPlayer),
				chooseCards(`found-${count}`, zone("deck", chosenPlayer(slot)), {
					min: 1,
					max: 1,
					chooser: chosenPlayer(slot)
				}),
				moveCards(cards(chosen(`found-${count}`)), "hand"),
				shuffleDeck(chosenPlayer(slot))
			]);
		})
	}
};
/** MC40 p. 11: "If there is a campaign environment marked as 'Earned' in the campaign log, put that environment into play and give each enemy a tough status card." */
var environmentAndTough = [{
	id: "mc40.s2.setup.environment-set-aside",
	text: "Set the earned campaign environment aside, to be put into play by the next instruction.",
	citation: "MC40 p. 11",
	step: {
		kind: "betweenGames",
		ops: [{
			kind: "setAsideCards",
			cards: [field$2("environmentsEarned")]
		}, ...SCHEMES.flatMap((row) => row.supply ? [{
			kind: "if",
			when: earned(row),
			then: [{
				kind: "setAsideCards",
				cards: [constant$2(row.supply.card)],
				...row.supply.perPlayer ? { copies: { kind: "seatCount" } } : {}
			}]
		}] : [])]
	}
}, {
	id: "mc40.s2.setup.environment",
	text: "If there is a campaign environment marked as “Earned” in the campaign log, put that environment into play and give each enemy a tough status card.",
	citation: "MC40 p. 11",
	step: {
		kind: "inGame",
		window: DEFAULT_CAMPAIGN_WINDOW,
		effects: [...environmentEffects(), ifThen(campaignLogAtLeast("environmentsEarned", 1, { of: "count" }), giveTough({
			kind: "each",
			query: query("enemy")
		}))]
	}
}];
/** MC40 p. 14: "Place 1 momentum counter on Juggernaut for each campaign environment in play." */
var momentumCounters = {
	id: "mc40.s3.setup.momentum",
	text: "Place 1 momentum counter on Juggernaut for each campaign environment in play.",
	citation: "MC40 p. 14",
	step: {
		kind: "inGame",
		window: DEFAULT_CAMPAIGN_WINDOW,
		effects: [addCounters("momentum", campaignEnvironmentsInPlay, theVillain)]
	}
};
var BLACK_TOM_OR_WILLOW = { anyOf: [{ name: "Black Tom Cassidy" }, { name: "Creeping Willow" }] };
/**
* MC40 p. 14: "Shuffle Black Tom Cassidy and 1 per player Creeping Willow minion together and deal one of these cards to
* each player as a facedown encounter card. Shuffle the remaining card into the encounter deck." The cards are taken from
* the encounter deck into the set-aside area, where a random one is drawn for each player (a shuffle's result, from the
* game's seeded RNG), and what is left goes back into the encounter deck, shuffled.
*/
var blackTomDealt = {
	id: "mc40.s3.setup.black-tom",
	text: "Shuffle Black Tom Cassidy and 1[per_hero] Creeping Willow minion together and deal one of these cards to each player as a facedown encounter card. Shuffle the remaining card into the encounter deck.",
	citation: "MC40 p. 14",
	step: {
		kind: "inGame",
		window: DEFAULT_CAMPAIGN_WINDOW,
		effects: [
			selectCards("black-tom", encounterCards(["deck"], query("minion", { name: "Black Tom Cassidy" }))),
			selectCards("willows", atMost(perHero(1), encounterCards(["deck"], query("minion", { name: "Creeping Willow" })))),
			moveCards(anyOfCards(cards(chosen("black-tom")), cards(chosen("willows"))), "encounterSetAside"),
			forEachPlayer(eachPlayer, selectCards("dealt", encounterSetAside(BLACK_TOM_OR_WILLOW, { random: 1 })), dealAsEncounterCard(chosen("dealt"), thatPlayer)),
			moveCards(encounterSetAside(BLACK_TOM_OR_WILLOW), "encounterDeckShuffle")
		]
	}
};
/** MC40 p. 16: "Put the Teleported Away side scheme into play. Place an additional 1 per player threat on it for each campaign environment in play." */
var teleportedAway = {
	id: "mc40.s4.setup.teleported-away",
	text: "Put the Teleported Away side scheme into play. Place an additional 1[per_hero] threat on it for each campaign environment in play.",
	citation: "MC40 p. 16",
	step: {
		kind: "inGame",
		window: DEFAULT_CAMPAIGN_WINDOW,
		effects: [
			selectCards("teleported-away", encounterCards(["deck", "discard"], query("sideScheme", { name: "Teleported Away" }))),
			putIntoPlay(chosen("teleported-away"), firstPlayer),
			shuffleEncounterDeck(),
			placeThreat(product(perHero(1), campaignEnvironmentsInPlay), named("Teleported Away"))
		]
	}
};
/** MC40 p. 18: "Place 1 per player threat on Stryfe's Grasp for each campaign environment in play." */
var grasp = {
	id: "mc40.s5.setup.grasp",
	text: "Place 1[per_hero] threat on Stryfe’s Grasp for each campaign environment in play.",
	citation: "MC40 p. 18",
	step: {
		kind: "inGame",
		window: DEFAULT_CAMPAIGN_WINDOW,
		effects: [placeThreat(product(perHero(1), campaignEnvironmentsInPlay), named("Stryfe's Grasp"))]
	}
};
/** MC40 p. 18: "In player order, each player discards cards from the encounter deck until they discard a minion or a Psionic attachment and reveal that card." */
var discardUntilReveal = {
	id: "mc40.s5.setup.discard-until",
	text: "In player order, each player discards cards from the encounter deck until they discard a minion or a Psionic attachment and reveal that card.",
	citation: "MC40 p. 18",
	step: {
		kind: "inGame",
		window: DEFAULT_CAMPAIGN_WINDOW,
		effects: [forEachPlayer(eachPlayer, discardEncounterUntil({ anyOf: [query("minion"), query("attachment", { trait: PSIONIC })] }, "found"), revealCard(chosen("found"), thatPlayer))]
	}
};
/** MC40 p. 18: "Shuffle the encounter discard pile into the encounter deck." */
var reshuffleDiscard = {
	id: "mc40.s5.setup.reshuffle",
	text: "Shuffle the encounter discard pile into the encounter deck.",
	citation: "MC40 p. 18",
	step: {
		kind: "inGame",
		window: DEFAULT_CAMPAIGN_WINDOW,
		effects: [moveCards(encounterCards(["discard"]), "encounterDeckShuffle")]
	}
};
var schemeOptions = () => SCHEME_NAMES;
var NEXT_EVOL_CAMPAIGN_DEFINITION = {
	campaignId: NEXT_EVOL_ID,
	version: "1",
	logFields: [
		{
			id: "remainingHp",
			label: "Remaining hit points (expert)",
			scope: "perSeat",
			type: {
				kind: "number",
				min: 0
			},
			whenModes: { expertCampaign: true },
			citation: "MC40 p. 7"
		},
		{
			id: "maraudersDefeated",
			label: "Marauders Defeated",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC40 p. 24"
		},
		{
			id: "morlocksSaved",
			label: "Morlocks Saved",
			scope: "shared",
			type: {
				kind: "number",
				min: 0,
				max: 4
			},
			citation: "MC40 p. 24"
		},
		{
			id: "hopeDamage3",
			label: "Hope Summers's Damage, Scenario 3",
			scope: "shared",
			type: {
				kind: "number",
				min: 0
			},
			citation: "MC40 p. 24"
		},
		{
			id: "hopeDamage4",
			label: "Hope Summers's Damage, Scenario 4",
			scope: "shared",
			type: {
				kind: "number",
				min: 0
			},
			citation: "MC40 p. 24"
		},
		{
			id: "sideSchemes",
			label: "Campaign Player Side Schemes",
			scope: "shared",
			type: {
				kind: "strikeList",
				options: [...schemeOptions()]
			},
			citation: "MC40 p. 24"
		},
		...Array.from({ length: NODE_COUNT }, (_, index) => ({
			id: sideSchemeFieldOf(index + 1),
			label: `Player side scheme chosen for scenario ${index + 1}`,
			scope: "shared",
			type: {
				kind: "choice",
				options: [...schemeOptions()]
			},
			citation: "MC40 p. 24"
		})),
		{
			id: "encounterCards",
			label: "Encounter Cards",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC40 p. 24"
		},
		{
			id: "environmentsEarned",
			label: "Environments Earned",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC40 p. 24"
		}
	],
	everyNodeVictory: [defeatedSeatRecordsZero("mc40.victory.defeatedHp", "MC40 p. 7")],
	elimination: {
		id: "mc40.elimination",
		text: "Expert Campaign Only: If a player is defeated during a scenario that their teammates go on to win, the defeated player does not participate in the Victory steps of that scenario.",
		citation: "MC40 p. 7",
		whenModes: { expertCampaign: true }
	},
	loss: {
		retry: "byInstruction",
		retryBaseline: "nodeStart"
	},
	graph: {
		kind: "linear",
		nodes: [
			{
				id: "morlock-siege",
				label: "Scenario #1 - Morlock Siege",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("morlock-siege")
				},
				setup: [{
					id: "mc40.s1.setup.identity",
					text: "Each player records their identity in the campaign log found on the back cover of this rulebook. Players cannot switch identities during a campaign.",
					citation: "MC40 p. 9",
					step: {
						kind: "betweenGames",
						ops: []
					}
				}, ...chooseBlock(1, "mc40.s1.setup", "MC40 p. 9")],
				victory: [
					{
						id: "mc40.s1.victory.marauders",
						text: "Record the title of each villain under Routed in the campaign log under “Marauders Defeated.”",
						citation: "MC40 p. 9",
						step: {
							kind: "record",
							writes: [{
								field: "maraudersDefeated",
								mode: "set",
								value: {
									kind: "cardsTuckedUnder",
									under: { name: "Routed" },
									query: { categories: ["villain"] }
								}
							}]
						}
					},
					{
						id: "mc40.s1.victory.morlocks",
						text: "Record the number of Morlock allies still in play in the campaign log under “Morlocks Saved.”",
						citation: "MC40 p. 9",
						step: {
							kind: "record",
							writes: [{
								field: "morlocksSaved",
								mode: "set",
								value: {
									kind: "capAt",
									of: {
										kind: "count",
										of: {
											kind: "cardsInPlay",
											query: {
												categories: ["ally"],
												trait: MORLOCK
											}
										}
									},
									amount: 4
								}
							}]
						}
					},
					recordEnvironments("mc40.s1.victory.environment", "MC40 p. 9", "If there is a campaign environment card in play, mark it as “Earned” in the campaign log."),
					removeUndefeatedScheme(1, "mc40.s1.victory.removed"),
					hpRecord$4("mc40.s1.victory.hp", "MC40 p. 9")
				]
			},
			{
				id: "on-the-run",
				label: "Scenario #2 - On the Run",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("on-the-run")
				},
				setup: [
					removeMaraudersDefeated,
					morlockSearches,
					...environmentAndTough,
					...chooseBlock(2, "mc40.s2.setup", "MC40 p. 11"),
					hpSet$4("mc40.s2.setup.hp-set", "MC40 p. 11"),
					healToFull$2("mc40.s2.setup.heal", "MC40 p. 11")
				],
				victory: [
					recordEnvironments("mc40.s2.victory.environment", "MC40 p. 11", "Mark each campaign environment in play as “Earned” in the campaign log (if it is not already)."),
					removeUndefeatedScheme(2, "mc40.s2.victory.removed"),
					hpRecord$4("mc40.s2.victory.hp", "MC40 p. 11")
				]
			},
			{
				id: "juggernaut",
				label: "Scenario #3 - Juggernaut",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("juggernaut")
				},
				requiredModularSetIds: [BLACK_TOM_CASSIDY_SET],
				setup: [
					...earnedEnvironments("mc40.s3.setup", "MC40 p. 14", "Gather each campaign environment marked as “Earned” in the campaign log. Put those environments into play in any order."),
					momentumCounters,
					blackTomDealt,
					...chooseBlock(3, "mc40.s3.setup", "MC40 p. 14"),
					hpSet$4("mc40.s3.setup.hp-set", "MC40 p. 14"),
					FOURTH_AND_FIFTH_HEAL("mc40.s3.setup.heal", "MC40 p. 14")
				],
				victory: [
					recordHopeDamage("mc40.s3.victory.hope", "MC40 p. 14", "hopeDamage3"),
					recordEnvironments("mc40.s3.victory.environment", "MC40 p. 14", "Mark each campaign environment in play as “Earned” in the campaign log (if it is not already)."),
					removeUndefeatedScheme(3, "mc40.s3.victory.removed"),
					hpRecord$4("mc40.s3.victory.hp", "MC40 p. 14")
				]
			},
			{
				id: "mister-sinister",
				label: "Scenario #4 - Mister Sinister",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("mister-sinister")
				},
				setup: [
					...earnedEnvironments("mc40.s4.setup", "MC40 p. 16", "Gather each campaign environment marked as “Earned” in the campaign log. Put those environments into play in any order."),
					teleportedAway,
					hopeDamageOrThreat("mc40.s4.setup.hope", "MC40 p. 16", "hopeDamage3", "Teleported Away"),
					...chooseBlock(4, "mc40.s4.setup", "MC40 p. 16"),
					hpSet$4("mc40.s4.setup.hp-set", "MC40 p. 16"),
					healToFull$2("mc40.s4.setup.heal", "MC40 p. 16")
				],
				victory: [
					recordHopeDamage("mc40.s4.victory.hope", "MC40 p. 16", "hopeDamage4"),
					recordEnvironments("mc40.s4.victory.environment", "MC40 p. 16", "Mark each campaign environment in play as “Earned” in the campaign log (if it is not already)."),
					removeUndefeatedScheme(4, "mc40.s4.victory.removed"),
					hpRecord$4("mc40.s4.victory.hp", "MC40 p. 16")
				]
			},
			{
				id: "stryfe",
				label: "Scenario #5 - Stryfe",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("stryfe")
				},
				setup: [
					...earnedEnvironments("mc40.s5.setup", "MC40 p. 18", "Gather each campaign environment marked as “Earned” in the campaign log. Put those environments into play in any order."),
					grasp,
					hopeDamageOrThreat("mc40.s5.setup.hope", "MC40 p. 18", "hopeDamage4", "Stryfe's Grasp"),
					discardUntilReveal,
					reshuffleDiscard,
					...chooseBlock(5, "mc40.s5.setup", "MC40 p. 18"),
					hpSet$4("mc40.s5.setup.hp-set", "MC40 p. 18"),
					FOURTH_AND_FIFTH_HEAL("mc40.s5.setup.heal", "MC40 p. 18")
				],
				victory: [{
					id: "mc40.s5.victory.win",
					text: "Stryfe is defeated and the players win the campaign! Read the conclusion on the next page.",
					citation: "MC40 p. 18",
					step: {
						kind: "betweenGames",
						ops: []
					}
				}],
				defeat: [{
					id: "mc40.s5.defeat.lose-campaign",
					text: "Expert Campaign Only: If the players lose this game, Stryfe escapes into the past and the players lose the campaign.",
					citation: "MC40 p. 18",
					whenModes: { expertCampaign: true },
					step: {
						kind: "betweenGames",
						ops: [{
							kind: "endCampaign",
							result: "lost"
						}]
					}
				}]
			}
		]
	}
};
// ../cards/src/campaigns/composed-sets.ts
/**
* Shadowland's scenarios 1 and 2 (MC65 pp. 9, 14): "Shuffle each other card from that set into the encounter deck", the
* Black Flower set less Creeping Corruption (72A), which the campaign puts into play instead and sets aside. The real
* set lists 72A (a player-typed upgrade whose `specificTo` is the set), so composing it would shuffle four Setup
* upgrades into the deck; this synthetic set is the other six cards, one id per printed copy.
*/
var SHADOWLAND_BLACK_FLOWER_REST = "shadowland.black_flower_rest";
var CREEPING_CORRUPTION$1 = cardId("65072a");
var BLACK_FLOWER_REST = SHADOWLAND_CARDS.flatMap((card) => {
	return ("encounterSetIds" in card && card.encounterSetIds.includes("black_flower") || "specificTo" in card && card.specificTo?.encounterSetId === "black_flower") && card.id !== CREEPING_CORRUPTION$1 ? Array.from({ length: card.quantityInSet }, () => card.id) : [];
});
/**
* Composed set ids that are not `@mc/content` encounter sets: a campaign's own synthetic carry-forward sets, each
* naming exactly the cards it brings (MC21's `mts.pool.*`, `./mts.ts` modeling choice 4).
*/
var SYNTHETIC_SETS = {
	...MTS_POOL_SET_CARDS,
	[SHADOWLAND_BLACK_FLOWER_REST]: BLACK_FLOWER_REST
};
/**
* The cards of the encounter sets a campaign composed (`CampaignGameStart.encounterSets`, `startGameFromLog`), one id
* per printed copy, for the caller to put in `GameSetupConfig.encounterDeck` / `.setAside` before `createGame`. The
* campaign runner names sets; this is the one place a set id becomes cards, so the tests and the client agree.
*
* A card belongs to a set when its `encounterSetIds` names it, or when it is a campaign- or scenario-specific card
* whose `specificTo.encounterSetId` does (MC21's Norn Stone, 21187a, and Cosmo, 21180b: no `encounterSetIds`). Both
* faces of a double-sided card are separate records and each gets an instance, as GMW's Campaign Challenge set needs
* (its expert setup selects the B face by printed id). A synthetic set (`SYNTHETIC_SETS`) is exactly its listed
* cards, one copy each.
*
* `removedFromCampaign` is the log's removed card ids (`CampaignLog.removedFromCampaign`, either face): a removed card
* is in no composed set (RRG 1.8 p. 29; MC32 p. 7's "Remove each Future Past card in the victory display from the
* campaign"), so the same call that builds the deck leaves it out.
*/
function cardsOfComposedSets(pool, setIds, removedFromCampaign = []) {
	const out = [];
	const removed = new Set(removedFromCampaign);
	for (const setId of setIds) {
		const synthetic = SYNTHETIC_SETS[setId];
		if (synthetic) {
			out.push(...synthetic.filter((id) => !removed.has(id)));
			continue;
		}
		for (const card of pool) {
			if (!("encounterSetIds" in card && card.encounterSetIds.includes(setId) || "specificTo" in card && card.specificTo?.encounterSetId === setId)) continue;
			if (removed.has(card.id)) continue;
			for (let copy = 0; copy < card.quantityInSet; copy++) out.push(card.id);
		}
	}
	return out;
}
// ../cards/src/campaigns/shadowland.ts
/**
* Shadowland (MC65), the eleventh `CampaignDefinition`: three scenarios (Shadows in the Night, Shadow Labyrinth, Heart
* of
* Shadow) won in order, the Hand's Dark Protege villains checked off as they are used, and a Creeping Corruption
* upgrade
* on every hero.
*
* Source of truth: `docs/campaign-modes/markdown/mc65_shadowland.md` ("MC65 p. N", the insert's printed pages: the
* campaign rules pp. 4 to 6, the three scenarios' Campaign Instructions pp. 9 to 10, 14 to 15 and 17, the log sheet
* p. 20) and `docs/phase7-shadowland.md` section 4.1 and the rules brief M12. Every `CampaignInstruction` carries the
* printed bullet it encodes, in printed order, except the composition ones (said so where they are built). The model is
* `mojo.ts` (a linear box with a recorded support or upgrade and the facedown-card heal) and `fne.ts` (a villain drawn
* from the log and recorded, a lost game replayed).
*
* ---------------------------------------------------------------------------------------------------------------
* MODELING
*
* - **The villain** (pp. 5, 9). Scenarios 1 and 2 each draw a Dark Protege villain at random (their own Setup text,
* "Choose
*   1 random villain from that set"). The campaign makes that draw, from the six villains less `removedVillains`, with
* the
*   campaign's own RNG (`random`, a fresh draw for every attempt: a replayed scenario is set up again), and hands the
* card
*   to the scenario builder (`CampaignGameStart.villain` is the villain card id,
* `Wave11ScenarioOptions.villainCardId`).
*   Scenario 1's Victory checks that villain off (p. 9). Scenario 2's does not: p. 15 prints no such bullet, and the
*   villain it sets aside is not "used" in any further sense; only scenario 1's villain is removed (reading flag 1).
* - **Identity** (p. 9). The seat's identity is recorded by the box's first instruction (`seatIdentity`, an engine
* value
*   added for this box), as the printed first bullet says; "Daredevil's name or Elektra's name" is matched against the
*   hero's printed name, so the removal does not depend on which printing of the hero a pool holds. That bullet is
*   printed under Setup but decides which villains the draw may offer, so it runs in scenario 1's composition, before
*   the villain is drawn.
* - **Creeping Corruption** (pp. 9, 14, 17). Scenarios 1 and 2 compose four copies of 72A set aside and the other six
*   Black Flower cards for the encounter deck (`SHADOWLAND_BLACK_FLOWER_REST`: the real set would add 72A to the deck
* too);
*   the Setup puts one 72A into play under each player and leaves the rest aside, as Heart of Shadow's own stage 1A
* does
*   in scenario 3 (its Dark Invitation Setup), so scenario 3's campaign bullets only count counters.
* - **Recorded cards** (pp. 10, 15, 14, 17), as MojoMania's. Victory of scenarios 1 and 2 reads each seat's supports
* and
*   upgrades in play within cost 2 (the printed cost: a card printing "-", Creeping Corruption among them, and a linked
*   card are never offered) into a working per-seat list, and each player may choose one to record. Scenario 2's Setup
*   puts the one recorded card into play from the player's own deck, scenario 3's puts any of the two, for 1 corruption
*   counter each (a card put into play pays no cost).
* - **OVERPOWERING** (pp. 9, 15, 14, 17): one per-seat box for each of scenarios 1 and 2, read at Victory from the
*   Creeping Corruption the seat controls (the trait is on its 72B face). Scenario 2 adds 1 counter for the first box,
*   scenario 3 one for each box that is checked.
* - **Heart of Shadow's minions** (p. 17). The four Dark Protege minions are composed set aside; the Setup deals one at
*   random to each player as a facedown encounter card and shuffles the rest into the encounter deck.
* - **Expert** (p. 6). Remaining hit points are recorded after a win (capped at base) and set at the next setup, before
* the
*   scenario's own setup damage (ruling June 2, 2026 (3) #2); the heal is dealing yourself a facedown encounter card,
* and a
*   defeated player must take it to rejoin (the "may rejoin or sit the scenario out" reading of MC45/MC50/MC60,
*   `expert-helpers.ts`).
* - **Loss** (p. 5): "they may reset the scenario and try again with no penalty": `retry: "free"`, the log goes back
*   to the node's start, so a lost game checks off no villain and records nothing.
*
* READING FLAGS (none is settled by the insert or RRG 1.8; each is the most literal reading, and the first three are
* open questions put to the owner)
* 1. Open question: scenario 2's villain is not removed (above).
* 2. Open question: a card's "cost of 2 or less" is its printed cost (MojoMania's reading); an X-cost card is not a
*    "-" card and may be recorded.
* 3. Open question: "Each player may take one copy of each card they recorded" (p. 17) lets a player take none, one or
*    both.
* 4. Settled (owner question 12 = B, Quin, 2026-10-22, PR #355, docs/phase7-shadowland.md §5.1): the expert hit point
*    set runs after the scenario's own setup: see `expertSetups`.
*/
var [SHADOWS_IN_THE_NIGHT, SHADOW_LABYRINTH, HEART_OF_SHADOW] = SHADOWLAND_CAMPAIGN.scenarioIds.map((id) => id);
/** The six Dark Protege villains (the log's "Dark Protege removed from the Campaign", p. 20), by card id. */
var SHADOWLAND_VILLAINS = {
	Archpriestess: "65012a",
	Daredevil: "65013a",
	Elektra: "65014a",
	Gorgon: "65015a",
	"Lady Bullseye": "65016a",
	"White Tiger": "65017a"
};
var VILLAIN_CARDS = Object.values(SHADOWLAND_VILLAINS).map(cardId);
var MINION_CARDS = [
	"65020",
	"65021",
	"65022",
	"65023"
].map(cardId);
/** Creeping Corruption, its Setup face (Black Flower 72A), and how many copies the set holds. */
var CREEPING_CORRUPTION = cardId("65072a");
var CREEPING_CORRUPTION_COPIES = 4;
var OVERPOWERING_FIELDS = ["overpowering1", "overpowering2"];
var OVERPOWERING = trait("OVERPOWERING");
/** Cost 2 or less (pp. 10 and 15): the highest printed cost a recorded support or upgrade can have. */
var RECORD_MAX_COST = 2;
var LABEL = {
	[SHADOWS_IN_THE_NIGHT]: "Scenario #1 - Shadows in the Night",
	[SHADOW_LABYRINTH]: "Scenario #2 - Shadow Labyrinth",
	[HEART_OF_SHADOW]: "Scenario #3 - Heart of Shadow"
};
var PAGE = {
	rules: "MC65 p. 5",
	expert: "MC65 p. 6",
	log: "MC65 p. 20"
};
var SETUP_PAGE = {
	[SHADOWS_IN_THE_NIGHT]: "MC65 p. 9",
	[SHADOW_LABYRINTH]: "MC65 p. 14",
	[HEART_OF_SHADOW]: "MC65 p. 17"
};
var VICTORY_PAGE = {
	[SHADOWS_IN_THE_NIGHT]: "MC65 p. 9",
	[SHADOW_LABYRINTH]: "MC65 p. 15",
	[HEART_OF_SHADOW]: "MC65 p. 17"
};
var EXPERT_CAMPAIGN = { expertCampaign: true };
var constant$1 = (value) => ({
	kind: "const",
	value
});
var field$1 = (id) => ({
	kind: "field",
	field: id
});
var seatField = (id) => ({
	kind: "field",
	field: id,
	seat: "self"
});
var choiceOf = (slot) => ({
	kind: "choice",
	slot
});
var contains = (id, value) => ({
	kind: "fieldContains",
	field: id,
	value
});
var notP = (of) => ({
	kind: "not",
	of
});
var between = (id, text, citation, ops, over = {}) => ({
	id,
	text,
	citation,
	step: {
		kind: "betweenGames",
		ops
	},
	...over
});
var inGame = (id, text, citation, effects, window = DEFAULT_CAMPAIGN_WINDOW) => ({
	id,
	text,
	citation,
	step: {
		kind: "inGame",
		window,
		effects
	}
});
/** The six villains the draw may still offer: every Dark Protege villain not checked off in the log (p. 5). */
var REMAINING_VILLAINS = {
	kind: "excludingTitles",
	from: {
		kind: "cards",
		cardIds: VILLAIN_CARDS
	},
	titlesIn: field$1("removedVillains")
};
/**
* Not printed as a bullet: each of scenarios 1 and 2's own Setup is "Choose 1 random villain from that set", and p. 5
* says a checked-off villain "is removed from the campaign and cannot be used in later scenarios", so the campaign
* draws
* from what is left and tells the builder which villain it drew. Recorded in `villain`, which scenario 1's Victory
* reads.
*/
function drawVillain(node) {
	return between(`mc65.${node}.compose.villain`, "Choose 1 random villain from the Dark Protege set, not counting a villain checked off in the campaign log (a checked-off villain is removed from the campaign).", PAGE.rules, [
		{
			kind: "random",
			slot: "villain",
			from: REMAINING_VILLAINS,
			perAttempt: true
		},
		{
			kind: "composeVillain",
			villain: choiceOf("villain")
		},
		{
			kind: "setField",
			field: "villain",
			value: choiceOf("villain")
		}
	]);
}
/** The names the first bullet matches: "If Daredevil's name or Elektra's name is recorded for this campaign". */
var NAMESAKES = [["Daredevil", SHADOWLAND_VILLAINS["Daredevil"]], ["Elektra", SHADOWLAND_VILLAINS["Elektra"]]];
var identityComposition = [between("mc65.s1.compose.identity", "Each player records their identity in the campaign log. Players cannot switch identities during a campaign.", SETUP_PAGE[SHADOWS_IN_THE_NIGHT], [{
	kind: "forEachSeat",
	ops: [{
		kind: "setField",
		field: "identity",
		seat: "self",
		value: { kind: "seatIdentity" }
	}, {
		kind: "setField",
		field: "identityName",
		seat: "self",
		value: {
			kind: "seatIdentity",
			as: "name"
		}
	}]
}]), between("mc65.s1.compose.namesakes", "If Daredevil's name or Elektra's name is recorded for this campaign, check off the villain with that name in the campaign log, then remove that villain from the campaign.", SETUP_PAGE[SHADOWS_IN_THE_NIGHT], NAMESAKES.map(([name, villain]) => ({
	kind: "if",
	when: {
		kind: "and",
		of: [{
			kind: "fieldContains",
			field: "identityName",
			value: name,
			seat: "self"
		}, notP(contains("removedVillains", villain))]
	},
	then: [{
		kind: "appendToList",
		field: "removedVillains",
		value: constant$1(villain)
	}]
})))];
/** Not printed: Black Flower's other cards for the encounter deck and four 72A set aside, before the game is built. */
var corruptionComposition = (node, citation) => [between(`mc65.${node}.compose.black-flower`, "Gather the Black Flower set: its Creeping Corruption upgrades (72A) set aside, each other card for the encounter deck.", citation, [{
	kind: "composeEncounterSets",
	sets: [constant$1(SHADOWLAND_BLACK_FLOWER_REST)],
	into: "deck"
}, {
	kind: "setAsideCards",
	cards: [constant$1(CREEPING_CORRUPTION)],
	copies: constant$1(CREEPING_CORRUPTION_COPIES)
}])];
/**
* "Put 1 Creeping Corruption upgrade (collector 72A) from the Black Flower modular set into play under each player's
* control, Setup keyword side faceup. Set any remaining Creeping Corruption upgrades aside." The shuffle of the other
* cards is the composition above. "Setup keyword side faceup" is 72A, the side the card enters on.
*/
var putCreepingCorruption = (node) => inGame(`mc65.${node}.setup.creeping-corruption`, "Put 1 Creeping Corruption upgrade (collector 72A) from the Black Flower modular set into play under each player's control, Setup keyword side faceup. Set any remaining Creeping Corruption upgrades aside. Shuffle each other card from that set into the encounter deck.", SETUP_PAGE[node], [forEachPlayer(eachPlayer, selectCards("corruption", encounterSetAside(query("upgrade", { printedId: CREEPING_CORRUPTION }), { random: 1 })), putIntoPlay(chosen("corruption"), thatPlayer))]);
/** "Each player who ... [had OVERPOWERING] places 1 corruption counter on their Creeping Corruption": scenario 2's, then 3's. */
var overpoweringCounters = (node, text, boxes) => inGame(`mc65.${node}.setup.overpowering`, text, SETUP_PAGE[node], [forEachPlayer(eachPlayer, ...boxes.map((box) => ifThen(campaignLogIsSet(box, true, { seat: thatPlayer }), placeCorruption(1, thatPlayer))))]);
/**
* Supports and upgrades that print a dash for their cost ("Players cannot choose cards without a cost", pp. 10 and 15)
* and linked cards (engine reading: a linked card is never in a deck, RRG 1.8 "Linked" p. 27, so it cannot be a
* recorded card of one). The content record emits a dash as cost 0 with `specialCost: "dash"`, which a cost ceiling
* cannot tell from a free card, so they are listed from the pool and taken out of what is offered. Creeping Corruption
* (72A, "-") is one.
*/
var UNRECORDABLE_IDS = [...new Map([
	...PLAYABLE_CARDS,
	...DATA_ONLY_CARDS,
	...SHADOWLAND_CARDS
].filter((card) => (card.type === "support" || card.type === "upgrade") && ("specialCost" in card && card.specialCost === "dash" || "keywords" in card && card.keywords.some((keyword) => keyword.name === "linked"))).map((card) => [card.id, card.id])).values()];
var controlledWithin = (max) => ({
	categories: ["support", "upgrade"],
	controller: "you",
	maxPrintedCost: max
});
/**
* Not printed: reads the finished game into the working fields the choice below offers from, because a `record`
* instruction reads a game and a `choose` reads the log. Per seat: the supports and upgrades they control within cost
* 2,
* and the ones in play that may not be recorded.
*/
function recordCandidates(id, citation) {
	return {
		id,
		text: "Note each player's supports and upgrades in play within the cost limit, so the card to record can be chosen.",
		citation,
		step: {
			kind: "record",
			writes: [{
				field: "candidates",
				seat: "each",
				mode: "set",
				value: {
					kind: "cardsInPlay",
					query: controlledWithin(RECORD_MAX_COST)
				}
			}, {
				field: "unrecordable",
				seat: "each",
				mode: "set",
				value: {
					kind: "cardsInPlay",
					query: {
						categories: ["support", "upgrade"],
						controller: "you",
						anyOf: UNRECORDABLE_IDS.map((printedId) => ({ printedId }))
					}
				}
			}]
		}
	};
}
/**
* "Each player may choose one support or upgrade they control with a cost of 2 or less and record it in the campaign
* log. Players cannot choose cards without a cost (cards with a cost of '-')." The first goes to slot 1, the second to
* slot 2: the list is appended to once at each of scenarios 1 and 2.
*/
function recordCard(id, citation, text) {
	return between(id, text, citation, [{
		kind: "forEachSeat",
		ops: [{
			kind: "choose",
			slot: "recordedCard",
			chooser: "eachSeat",
			optional: true,
			from: {
				kind: "excludingTitles",
				from: {
					kind: "values",
					of: seatField("candidates")
				},
				titlesIn: seatField("unrecordable")
			}
		}, {
			kind: "if",
			when: {
				kind: "choiceMade",
				slot: "recordedCard"
			},
			then: [{
				kind: "appendToList",
				field: "recordedCards",
				seat: "self",
				value: choiceOf("recordedCard")
			}]
		}]
	}]);
}
/**
* "Each player may take one copy of [each card] they recorded in the campaign log from their deck and put it into play
* under their control. [Then,] for each card a player put into play this way, that player places 1 corruption counter
* on their Creeping Corruption." A recorded card names the first copy found among the player's own cards (a deck card
* is controlled by its owner), none included. The setup window is before the starting hands are drawn, so every copy
* of a card the player may take is still in their deck; no query can name the deck zone alone, which is why the
* window, not a filter, keeps it so.
*/
function takeRecordedCards(node, text, most) {
	return inGame(`mc65.${node}.setup.recorded-cards`, text, SETUP_PAGE[node], [forEachPlayer(eachPlayer, chooseCards("taken", campaignLogCards("recordedCards", {
		seat: thatPlayer,
		filter: { controlledBy: thatPlayer }
	}), {
		min: 0,
		max: most,
		chooser: thatPlayer
	}), putIntoPlay(chosen("taken"), thatPlayer, {
		bind: "put",
		controllerStated: true
	}), addCounters(CORRUPTION, varOf("put.count"), creepingCorruptionOf(thatPlayer)))]);
}
var REJOIN_LABEL = "Rejoin and heal to full · +1 facedown card";
/**
* Scenarios 2 and 3's two shaded bullets, after the rest of Setup in print. A defeated player is asked before the
* scenario is set up whether to rejoin (`rejoinOrSitOut`). The hard set of hit points runs in the campaign
* instructions after the scenario's own setup (`afterScenarioSetup`), so it overwrites any damage setup dealt: RRG 1.8
* Appendix II step 13 and the insert p. 5 ("Set up each scenario as normal, then follow ..."), owner question 12 = B
* (Quin, 2026-10-22, PR #355, docs/phase7-shadowland.md §5.1). This departs from the ruling June 2, 2026 (3) #2 that
* the other boxes keep (set first); only Shadowland follows the RRG order. The heal is dealing a facedown encounter
* card, which follows the set.
*/
var expertSetups = (node) => {
	const citation = SETUP_PAGE[node];
	return [
		rejoinOrSitOut(`mc65.${node}.setup.rejoin`, PAGE.expert, REJOIN_LABEL),
		hpSet$4(`mc65.${node}.setup.hp-set`, citation),
		healWithFacedownCard$1(`mc65.${node}.setup.heal`, citation)
	];
};
var MINION_FILTER = query("minion", { anyOf: MINION_CARDS.map((printedId) => ({ printedId })) });
var nodeOne = {
	id: SHADOWS_IN_THE_NIGHT,
	label: LABEL[SHADOWS_IN_THE_NIGHT],
	scenario: {
		kind: "fixed",
		scenarioId: SHADOWLAND_CAMPAIGN.scenarioIds[0]
	},
	composition: [
		...identityComposition,
		drawVillain(SHADOWS_IN_THE_NIGHT),
		...corruptionComposition(SHADOWS_IN_THE_NIGHT, SETUP_PAGE[SHADOWS_IN_THE_NIGHT])
	],
	setup: [putCreepingCorruption(SHADOWS_IN_THE_NIGHT), inGame("mc65.s1.setup.threat", "Place an additional 1[per_hero] threat on the main scheme.", SETUP_PAGE[SHADOWS_IN_THE_NIGHT], [placeThreat(perHero(1), theMainScheme)])],
	victory: [
		between("mc65.s1.victory.villain", "In the campaign log, check off the name of the villain from the Dark Protege special encounter set used in this scenario. Remove that villain from the campaign.", VICTORY_PAGE[SHADOWS_IN_THE_NIGHT], [{
			kind: "appendToList",
			field: "removedVillains",
			value: field$1("villain")
		}]),
		overpoweringRecord("mc65.s1.victory.overpowering", VICTORY_PAGE[SHADOWS_IN_THE_NIGHT], "overpowering1"),
		recordCandidates("mc65.s1.victory.candidates", "MC65 p. 10"),
		recordCard("mc65.s1.victory.card", "MC65 p. 10", "Each player may choose one support or upgrade they control with a cost of 2 or less and record it in the campaign log. (Each player will be able to start the next scenario with their chosen card in play at the cost of additional corruption counters on their Creeping Corruption.) Players cannot choose cards without a cost (cards with a cost of \"-\")."),
		hpRecord$4("mc65.s1.victory.hp", "MC65 p. 10")
	]
};
/** "Each player records if their Creeping Corruption upgrade has the OVERPOWERING trait in the campaign log." */
function overpoweringRecord(id, citation, box) {
	return {
		id,
		text: "Each player records if their Creeping Corruption upgrade has the OVERPOWERING trait in the campaign log.",
		citation,
		step: {
			kind: "record",
			writes: [{
				field: box,
				seat: "each",
				mode: "set",
				value: {
					kind: "atLeast",
					of: {
						kind: "cardsInPlay",
						query: {
							categories: ["upgrade"],
							name: "Creeping Corruption",
							trait: OVERPOWERING,
							controller: "you"
						}
					},
					amount: 1
				}
			}]
		}
	};
}
var nodeTwo = {
	id: SHADOW_LABYRINTH,
	label: LABEL[SHADOW_LABYRINTH],
	scenario: {
		kind: "fixed",
		scenarioId: SHADOWLAND_CAMPAIGN.scenarioIds[1]
	},
	composition: [drawVillain(SHADOW_LABYRINTH), ...corruptionComposition(SHADOW_LABYRINTH, SETUP_PAGE[SHADOW_LABYRINTH])],
	setup: [
		putCreepingCorruption(SHADOW_LABYRINTH),
		overpoweringCounters(SHADOW_LABYRINTH, "Each player checks the campaign log. Each player whose Creeping Corruption had the OVERPOWERING trait in the previous scenario places 1 corruption counter on their Creeping Corruption.", ["overpowering1"]),
		takeRecordedCards(SHADOW_LABYRINTH, "Each player may take one copy of the card they recorded in the campaign log from their deck and put it into play under their control. Each player who does so places 1 corruption counter on their Creeping Corruption.", 1),
		inGame("mc65.s2.setup.threat", "Place an additional 3[per_hero] threat on the main scheme.", SETUP_PAGE[SHADOW_LABYRINTH], [placeThreat(perHero(3), theMainScheme)]),
		...expertSetups(SHADOW_LABYRINTH)
	],
	victory: [
		overpoweringRecord("mc65.s2.victory.overpowering", VICTORY_PAGE[SHADOW_LABYRINTH], "overpowering2"),
		recordCandidates("mc65.s2.victory.candidates", VICTORY_PAGE[SHADOW_LABYRINTH]),
		recordCard("mc65.s2.victory.card", VICTORY_PAGE[SHADOW_LABYRINTH], "Each player may choose one support or upgrade they control with a cost of 2 or less and record it in the campaign log. Players cannot choose cards without a cost (cards with a cost of \"-\")."),
		hpRecord$4("mc65.s2.victory.hp", VICTORY_PAGE[SHADOW_LABYRINTH])
	]
};
var nodeThree = {
	id: HEART_OF_SHADOW,
	label: LABEL[HEART_OF_SHADOW],
	scenario: {
		kind: "fixed",
		scenarioId: SHADOWLAND_CAMPAIGN.scenarioIds[2]
	},
	composition: [between("mc65.s3.compose.minions", "Find the four minions from the Dark Protege set (Archpriestess, Gorgon, Lady Bullseye, and White Tiger).", SETUP_PAGE[HEART_OF_SHADOW], [{
		kind: "setAsideCards",
		cards: MINION_CARDS.map(constant$1)
	}])],
	setup: [
		overpoweringCounters(HEART_OF_SHADOW, "Each player checks the campaign log and places 1 corruption counter on their Creeping Corruption upgrade for each time in a previous scenario their Creeping Corruption had the OVERPOWERING trait.", OVERPOWERING_FIELDS),
		takeRecordedCards(HEART_OF_SHADOW, "Each player may take one copy of each card they recorded in the campaign log from their deck and put it into play under their control. Then, for each card a player put into play this way, that player places 1 corruption counter on their Creeping Corruption.", 2),
		inGame("mc65.s3.setup.minions", "Find the four minions from the Dark Protege set (Archpriestess, Gorgon, Lady Bullseye, and White Tiger). Deal one minion at random to each player as a facedown encounter card, then shuffle any remaining minions into the encounter deck.", SETUP_PAGE[HEART_OF_SHADOW], [forEachPlayer(eachPlayer, selectCards("minion", encounterSetAside(MINION_FILTER, { random: 1 })), dealAsEncounterCard(chosen("minion"), thatPlayer)), moveCards(encounterSetAside(MINION_FILTER), "encounterDeckShuffle")]),
		...expertSetups(HEART_OF_SHADOW)
	],
	victory: [between("mc65.s3.victory.win", "The players win the campaign!", VICTORY_PAGE[HEART_OF_SHADOW], [])]
};
var logFields = [
	{
		id: "identity",
		label: "Identity",
		scope: "perSeat",
		type: { kind: "cardRef" },
		citation: PAGE.log
	},
	{
		id: "identityName",
		label: "Identity's name (working)",
		scope: "perSeat",
		type: { kind: "text" },
		working: true,
		citation: "MC65 p. 9"
	},
	{
		id: "remainingHp",
		label: "Remaining hit points",
		scope: "perSeat",
		type: {
			kind: "number",
			min: 0
		},
		whenModes: EXPERT_CAMPAIGN,
		citation: PAGE.expert
	},
	{
		id: "recordedCards",
		label: "Recorded support or upgrade",
		scope: "perSeat",
		type: { kind: "cardList" },
		citation: "MC65 p. 10"
	},
	{
		id: "overpowering1",
		label: "Was your Creeping Corruption OVERPOWERING? Scenario #1 (Shadows in the Night)",
		scope: "perSeat",
		type: { kind: "flag" },
		citation: PAGE.log
	},
	{
		id: "overpowering2",
		label: "Was your Creeping Corruption OVERPOWERING? Scenario #2 (Shadow Labyrinth)",
		scope: "perSeat",
		type: { kind: "flag" },
		citation: PAGE.log
	},
	{
		id: "removedVillains",
		label: "Dark Protege removed from the Campaign",
		scope: "shared",
		type: { kind: "cardList" },
		citation: PAGE.log
	},
	{
		id: "villain",
		label: "Dark Protege villain of this scenario (working)",
		scope: "shared",
		type: { kind: "cardRef" },
		working: true,
		citation: PAGE.rules
	},
	{
		id: "candidates",
		label: "Supports and upgrades costing 2 or less (working)",
		scope: "perSeat",
		type: { kind: "cardList" },
		working: true,
		citation: "MC65 p. 10"
	},
	{
		id: "unrecordable",
		label: "Supports and upgrades that cannot be recorded (working)",
		scope: "perSeat",
		type: { kind: "cardList" },
		working: true,
		citation: "MC65 p. 10"
	}
];
var SHADOWLAND_CAMPAIGN_DEFINITION = {
	campaignId: SHADOWLAND_CAMPAIGN.id,
	version: "1",
	logFields,
	everyNodeVictory: [defeatedSeatRecordsZero("mc65.victory.defeated-hp", PAGE.expert)],
	elimination: {
		id: "mc65.elimination",
		text: "If a player is defeated during a scenario and teammates go on to win, the defeated player does not take part in that scenario's victory steps, but can rejoin for the next scenario by dealing themselves one facedown encounter card during setup to restore their identity to its starting hit point value.",
		citation: PAGE.expert,
		whenModes: EXPERT_CAMPAIGN
	},
	loss: {
		retry: "free",
		retryBaseline: "nodeStart",
		citation: "MC65 pp. 4, 5"
	},
	graph: {
		kind: "linear",
		nodes: [
			nodeOne,
			nodeTwo,
			nodeThree
		]
	}
};
// ../cards/src/campaigns/sm.ts
/**
* Sinister Motives (MC27) — the fourth `CampaignDefinition` (after `trors.ts`, `gmw.ts`, `mts.ts`), and the first
* box with a reputation track rather than a flag pool or a unit currency.
*
* Source of truth: `docs/campaign-modes/markdown/mc27_sinister_motives.md` (cited below as "MC27 p. N"; the
* reputation track's own node/box layout on p. 22 was reconstructed from the PDF's vector drawing, per
* `docs/phase7-wave5.md` §0/§2.3) and `docs/phase7-wave5.md` §2.3's own summary table. Every `CampaignInstruction`
* carries the citation of the printed bullet it encodes, in the order that bullet is printed on its page.
* `docs/phase7-wave5.md` §3.27 (landed 2026-09-26, 3be41be1) built exactly the reputation-marking vocabulary this
* file uses (`packages/engine/src/campaign/sm-queries.test.ts`'s `REPUTATION_VICTORY`/`REPUTATION_CAMPAIGN`,
* reused here nearly verbatim with real card/field names) and named this file as its own step 6.
*
* ---------------------------------------------------------------------------------------------------------------
* REPUTATION TRACK MODELING. MC27 p. 5: "Whenever a node connected to a **white box** is marked, resolve the
* effects of that box immediately. Whenever a node connected to a **pink box** is marked, the Setup instructions
* in that box will trigger at the beginning of each remaining scenario" (confirmed by every scenario's own setup
* bullet, "Follow all 'Setup' instructions … for any marked nodes"). Read box-by-box (MC27 p. 22) rather than by
* white/pink color (not transcribed per-node): **a bullet printed with a "Setup:" label is a pink, repeating
* instruction; everything else in a box is a white, one-time effect resolved the instant its node crosses** — this
* reading is confirmed by node 5's reward, whose printed sentence names no "Setup:" label ("During … game setup,
* each player may take 1 additional mulligan") but is decided to behave like a pink box anyway (`docs/phase7-
* wave5.md` §4.1 Q19: "marking node 5 appends a conditional instruction applied at every remaining scenario's
* setup, like a pink box"), because its own effect is only meaningful *at* a future scenario's setup, the same
* test a "Setup:" label would encode. Every pink (and node 5's reward) is authored as a `conditionalInstructions`
* entry appended to `reputationSetups`, an `instructionList` field the runner resolves automatically at every
* remaining scenario's setup (`runner.ts`'s `conditionalInstructions`) — so **no scenario needs to spell out "run
* the appended reputation Setup instructions" itself**; the printed sentence to that effect is realized by the
* engine, not authored as a `CampaignInstruction` here.
*
* The "(starting at the topmost unmarked node …)" marking order and the negative-victory-points clamp (ruling Aug
* 3, 2026 (4) #2) are `sm-queries.test.ts`'s own `crossed(n)`/`clampAtZero` pattern, reused unchanged.
*
* ---------------------------------------------------------------------------------------------------------------
* SKIPPED (engine gaps; see the report this file's own commit/PR cites, and the module-level TODOs beside each).
* Gaps 1, 2, 4 and 5 are closed and kept here, numbered as before, because comments below cite the others by number.
* Nothing below is worked around with a near-miss effect — each is left unauthored, with the printed text kept as
* a comment so it can be picked up the moment the primitive exists:
*
* 1. *(Closed.)* **"Deal 3 … at random to a player. That player may choose 1 …" (node 1's reward, MC27 p. 22)**
*    is authored in `sm.reputation.mark`: a `random` (count 3) into a per-seat slot, then a `choose` from
*    `CampaignChoiceSource` `values(choice(slot))`, so the dealt three are the only options.
* 2. *(Closed.)* **"Put the Venom (190) ally card into play …" (scenarios 3 and 4, MC27 p. 13/15), "… put a
*    Helicarrier … into play …" (node 21's reward) and "… put a Symbiote Suit … into play …" (node 25's reward,
*    MC27 p. 22)** are authored with `CampaignOp` `setAsideCards` (the card, from outside the game, set aside at
*    setup) plus an `inGame` `putIntoPlay` from `encounterSetAside` (`bringIntoGame`, `putVenomIntoPlay`,
*    `eachPlayerMayPutIntoPlay`). Whoever the card enters play under becomes its owner (RRG 1.8 "Ownership and
*    Control", p. 31), so it leaves play to that player's discard pile.
* 3. **Sandman's Expert-Campaign-Only "Place 2 additional sand counters on the City Streets environment. Resolve
*    its 'Surging Sands' ability'" (MC27 p. 9).** `addCounters` reaches the counters; there is no generic "resolve
*    the named sub-ability '[X]' printed on this card" primitive (only `resolveWhenRevealedOf`/`resolveSpecialsOf`,
*    neither of which is what "Surging Sands" is — City Streets' own custom ability, scripted by whoever writes
*    `wave5/sm/sandman.ts`, not campaign data). Unauthored.
* 4. *(Closed.)* **Node 17's penalty, "Setup: The first player must search the encounter deck and discard pile for
*    a scenario-specific side scheme, then reveal it. Place 1[per_hero] threat on that side scheme. (Shuffle.)"
*    (MC27 p. 22)** is authored as `sm.rep.node17.penalty` with `TargetQuery.scenarioSpecific` (RRG 1.8
*    "Scenario-Specific Card", p. 39: the set of the scenario's own main scheme, never a modular or campaign set).
*    Mysterio's own set prints no side scheme, so there the search finds nothing and nothing is revealed (RRG 1.8
*    "Search", p. 39: only a card that is found is moved).
* 5. *(Closed.)* **"… at random that does not have its title recorded in the 'Community Service' section"
*    (scenarios 2-4, MC27 p. 11/13/15)** is authored in `communityServicePick` with `CampaignChoiceSource`
*    `excludingTitles` over the `communityService` field.
*
* Also not attempted here (out of this file's scope per the brief): scripting the 16 campaign cards themselves
* (174-189, `ability-scripting-engineer`'s later pass) and the expert campaign's optional deck-customization
* freeze (a deck-builder rule, not a `CampaignDefinition` instruction).
*/
var SM_CAMPAIGN_ID = campaignId("sm");
var BAD_PUBLICITY_SET = encounterSetId("bad_publicity");
var COMMUNITY_SERVICE_SET = encounterSetId("community_service");
var SNITCHES_SET = encounterSetId("snitches_get_stitches");
var OSBORN_TECH_SET = encounterSetId("osborn_tech");
/** MC27 p. 4: cards 182-189, the "Campaign - S.H.I.E.L.D. Tech" player cards node 1's reward deals from. */
var SHIELD_TECH_SET = encounterSetId("shield_tech");
var SINISTER_ASSAULT_SET = encounterSetId("sinister_assault");
/** MC27 p. 4/p. 9: cards 176-180, "Choose 1 … at random. Shuffle that side scheme into the encounter deck." */
var COMMUNITY_SERVICE = [
	{
		id: cardId("27176"),
		name: "Back Alley Burglary"
	},
	{
		id: cardId("27177"),
		name: "Cat in a Tree"
	},
	{
		id: cardId("27178"),
		name: "Henchmen Heist"
	},
	{
		id: cardId("27179"),
		name: "Off the Rails"
	},
	{
		id: cardId("27180"),
		name: "Rubble Rescue"
	}
];
/** MC27 p. 22: cards 182-189, each with an Enhanced flip side of the *same* printed name (node 13's reward). */
var SHIELD_TECH = [
	{
		id: cardId("27182a"),
		name: "Compact Darts"
	},
	{
		id: cardId("27183a"),
		name: "Impact-Dampening Suit"
	},
	{
		id: cardId("27184a"),
		name: "Laser Goggles"
	},
	{
		id: cardId("27185a"),
		name: "Propulsion Gauntlet"
	},
	{
		id: cardId("27186a"),
		name: "Retinal Display"
	},
	{
		id: cardId("27187a"),
		name: "Shock Knuckles"
	},
	{
		id: cardId("27188a"),
		name: "Wave Bracers"
	},
	{
		id: cardId("27189a"),
		name: "Wrist Navigator"
	}
];
var ILLUSION = trait("Illusion");
/** MC27 p. 4's prohibited Venom (Eddie Brock) ally, which scenarios 3 and 4 put into play (MC27 p. 13/15). */
var VENOM_ALLY = cardId("27190");
/** MC27 p. 22 node 21: "a Helicarrier support (Core Set 92)". Any printing is "their collection"; the Core one is named. */
var HELICARRIER = cardId("01092");
/** MC27 p. 22 node 25: "a Symbiote Suit upgrade (Sinister Motives 191)", prohibited from decks by MC27 p. 4. */
var SYMBIOTE_SUIT = cardId("27191");
/**
* Not printed as its own bullet: makes this scenario's campaign-specific sets available to its setup instructions
* and card abilities as set-aside cards (`gmw.ts`'s `composition(...)` precedent). Every node composes all five;
* a node whose own setup never reaches Osborn Tech or Sinister Assault simply leaves those cards unused.
*/
function composeCampaignSets(prefix, citation) {
	return {
		id: `${prefix}.composition.sets`,
		text: "(Not printed: makes this box's campaign-specific and reputation-track cards available to this scenario's own setup instructions.)",
		citation,
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "composeEncounterSets",
				sets: [
					BAD_PUBLICITY_SET,
					COMMUNITY_SERVICE_SET,
					SNITCHES_SET,
					OSBORN_TECH_SET,
					SINISTER_ASSAULT_SET
				].map((set) => ({
					kind: "const",
					value: set
				})),
				into: "setAside"
			}]
		}
	};
}
/** MC27 p. 9/11/13/15/17: "Put the Public Outcry (174) environment into play." The mode face is picked automatically
* (`effects.ts`'s `modeOnlyFlipped`, RRG 1.8 "Double-Sided Card", p. 17) — one instruction covers both modes. */
function putPublicOutcryIntoPlay(id, citation) {
	return {
		id,
		text: "Put the Public Outcry (174) environment into play (in standard mode, use the side with the text \"Standard Mode Only;\" in expert mode, use the side with the text \"Expert Mode Only\").",
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [selectCards("public-outcry", encounterSetAside({ name: "Public Outcry" })), putIntoPlay(chosen("public-outcry"))]
		}
	};
}
/**
* Not printed as its own bullet: brings a card from outside the game (no composed set holds it, no deck lists it) in
* set aside, so the paired in-game instruction can put it into play (`CampaignOp` `setAsideCards`). `perSeat` sets
* one copy aside per seat, for "each player may search their collection for …".
*/
function bringIntoGame(id, citation, card, name, perSeat) {
	return {
		id,
		text: `(Not printed: sets ${name} aside for this scenario, to be put into play by the setup instruction that names it.)`,
		citation,
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "setAsideCards",
				cards: [constant(card)],
				...perSeat ? { copies: { kind: "seatCount" } } : {}
			}]
		}
	};
}
/** MC27 p. 13/15: "Put the Venom (190) ally card into play under the first player's control." */
function putVenomIntoPlay(id, citation) {
	return {
		id,
		text: "Put the Venom (190) ally card into play under the first player's control.",
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [selectCards("venom-ally", encounterSetAside({
				name: "Venom",
				categories: ["ally"]
			})), putIntoPlay(chosen("venom-ally"), firstPlayer)]
		}
	};
}
/** MC27 p. 22 (nodes 21, 25): "Each player may search their collection for a … and put it into play under their control." */
function eachPlayerMayPutIntoPlay(id, text, name, category) {
	const slot = `${id}.card`;
	return {
		id,
		text,
		citation: "MC27 p. 22",
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [forEachPlayer(eachPlayer, [chooseCards(slot, encounterSetAside({
				name,
				categories: [category]
			}), {
				min: 0,
				max: 1,
				chooser: thatPlayer
			}), putIntoPlay(chosen(slot), thatPlayer, { controllerStated: true })])]
		}
	};
}
/** MC27 p. 9/11/17: "Shuffle the Smear Campaign (175) treachery into the encounter deck." */
function shuffleSmearCampaign(id, citation) {
	return {
		id,
		text: "Shuffle the Smear Campaign (175) treachery into the encounter deck.",
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [moveCards(encounterSetAside({ name: "Smear Campaign" }), "encounterDeckShuffle")]
		}
	};
}
/** MC27 p. 13/15: "Shuffle the Smear Campaign (175) treachery and the Snitches Get Stitches (181) attachment into
* the encounter deck." One printed bullet, two cards. */
function shuffleSmearAndSnitches(id, citation) {
	return {
		id,
		text: "Shuffle the Smear Campaign (175) treachery and the Snitches Get Stitches (181) attachment into the encounter deck.",
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [moveCards(encounterSetAside({ name: "Smear Campaign" }), "encounterDeckShuffle"), moveCards(encounterSetAside({ name: "Snitches Get Stitches" }), "encounterDeckShuffle")]
		}
	};
}
/**
* The composition half of Community Service's random draw (MC27 p. 9/11/13/15's "Choose 1 … at random"): the pick
* itself is between games (no `GameState` exists yet to shuffle a card into), so it is recorded to a hidden,
* per-scenario `cardRef` field the paired `communityServiceShuffleIn` instruction reads in-game.
*
* Scenarios 2-4 (MC27 p. 11/13/15) add "that does not have its title recorded in the 'Community Service' section of
* the campaign log" (`excludeRecorded`); scenario 1 (p. 9) does not. Only a *defeated* scheme is recorded (p. 9/11/
* 13/15's Victory bullet), so a title drawn but not defeated may be drawn again. At most one title is recorded per
* scenario and the fourth draw is the last, so at least two of the five are always left: the rulebook never needs to
* say what an exhausted draw does, and the engine's answer (it draws nothing, so nothing is shuffled in) is unreachable
* in this box.
*/
function communityServicePick(prefix, citation, excludeRecorded) {
	const all = {
		kind: "cards",
		cardIds: COMMUNITY_SERVICE.map((c) => c.id)
	};
	return {
		id: `${prefix}.setup.community-service-pick`,
		text: excludeRecorded ? "Choose 1 \"Campaign - Community Service\" (176-180) side scheme at random that does not have its title recorded in the \"Community Service\" section of the campaign log." : "Choose 1 \"Campaign - Community Service\" (176-180) side scheme at random.",
		citation,
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "random",
				slot: "communityService",
				from: excludeRecorded ? {
					kind: "excludingTitles",
					from: all,
					titlesIn: {
						kind: "field",
						field: "communityService"
					}
				} : all
			}, {
				kind: "setField",
				field: "communityServiceDealt",
				value: {
					kind: "choice",
					slot: "communityService"
				}
			}]
		}
	};
}
/** The shuffle-in half of the same sentence: "Shuffle that side scheme into the encounter deck." */
function communityServiceShuffleIn(id, citation) {
	return {
		id,
		text: "Shuffle that side scheme into the encounter deck.",
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [moveCards(campaignLogCards("communityServiceDealt"), "encounterDeckShuffle")]
		}
	};
}
/** MC27 p. 9/11/13/15, printed identically: "If a … Community Service … side scheme is in the victory display,
* record its title in the 'Community Service' section." */
function communityServiceRecord(id, citation) {
	return {
		id,
		text: "If a \"Campaign - Community Service\" (176-180) side scheme is in the victory display, record its title in the \"Community Service\" section.",
		citation,
		step: {
			kind: "record",
			writes: [{
				field: "communityService",
				mode: "append",
				value: {
					kind: "cardsInVictoryDisplay",
					query: { anyOf: COMMUNITY_SERVICE.map((c) => ({ name: c.name })) }
				}
			}]
		}
	};
}
/** MC27 p. 11/13/15/17, printed identically: "Expert Campaign Only: Set each player's hit point dial to their
* remaining hit point value recorded in the campaign log." Not printed on scenario 1, which has nothing recorded yet. */
function hpSet(id, citation) {
	return {
		id,
		text: "Expert Campaign Only: Set each player's hit point dial to their remaining hit point value recorded in the campaign log.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [forEachPlayer(eachPlayer, setRemainingHitPoints(campaignLogValue("remainingHp", { seat: thatPlayer }), identityOf(thatPlayer)))]
		}
	};
}
/** MC27 p. 11/13/15/17: "Expert Campaign Only: Each player may deal themself N facedown encounter card(s) from the
* encounter deck to set their hit point dial to their identity's printed hit point value." */
function optionalPrintedHeal(id, citation, dealCount) {
	const dealCards = Array.from({ length: dealCount }, () => dealEncounterCard(thatPlayer));
	return {
		id,
		text: `Expert Campaign Only: Each player may deal themself ${dealCount} facedown encounter card${dealCount > 1 ? "s" : ""} from the encounter deck to set their hit point dial to their identity's printed hit point value.`,
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [forEachPlayer(eachPlayer, chooseOneBy(thatPlayer, option("Deal cards and heal to printed HP", ...dealCards, setRemainingHitPoints(printedHpOf(identityOf(thatPlayer)), identityOf(thatPlayer))), option("Decline", [])))]
		}
	};
}
/** MC27 p. 9/11/13/15/17, printed identically: "Expert Campaign Only: Record each identity's remaining hit points." */
function hpRecord(id, citation) {
	return {
		id,
		text: "Expert Campaign Only: Record each identity's remaining hit points.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "record",
			writes: [{
				field: "remainingHp",
				seat: "each",
				mode: "set",
				value: { kind: "remainingHitPointsCappedAtBase" }
			}]
		}
	};
}
var field = (id) => ({
	kind: "field",
	field: id
});
var constant = (value) => ({
	kind: "const",
	value
});
/** Node 13's "Setup:" reward (MC27 p. 22), by its `conditionalInstructions` id. */
var NODE13_SETUP = "sm.rep.node13.reward";
/**
* Node 13's reward on the log: each seat's own S.H.I.E.L.D. Tech is recorded as Enhanced but enters play on its front
* (`atSetup`), for `NODE13_SETUP` to flip at campaign setup (RRG v1.8 p. 51 step 13). Shared by node 13 and the log
* upgrade below, so an older log ends up exactly where a new one is.
*/
var SHIELD_TECH_ENHANCED_AT_SETUP = {
	kind: "forEachSeat",
	ops: SHIELD_TECH.map(({ id, name }) => ({
		kind: "if",
		when: {
			kind: "fieldContains",
			field: "shieldTech",
			value: id,
			seat: "self"
		},
		then: [{
			kind: "setGrantFace",
			card: constant(id),
			face: name,
			atSetup: true
		}]
	}))
};
/**
* `CampaignDefinition.logUpgrades` (issue #873). A log saved before node 13's flip moved to Setup has the S.H.I.E.L.D.
* Tech grant's Enhanced face with no `faceAtSetup` and no `NODE13_SETUP` entry, so its copy would enter play already
* flipped at step 11 rather than flip at step 13. Once node 13 is marked (reputation 13 or more; MC27 p. 5 marks every
* node down to the score), this rewrites the grant as node 13 now writes it and adds the Setup entry if it is
* missing. Idempotent: on a log node 13 wrote itself it sets the same face again and appends nothing.
*
* Appended, the entry lands after any node 17/21/25 entries an older log already holds, where a new log has it before
* them. That order changes no game with the current pool: Wrist Navigator's Forced Response is the same on both faces,
* a flip keeps the card's attachments (RRG v1.8 p. 20), and node 17's search cannot find the Tech already in play.
* MC27's "left side, then right side" resolution order is a separate known gap that a new log does not follow either.
*/
var SM_LOG_UPGRADES = [{
	id: "sm.upgrade.node13.setupFlip",
	text: "Setup: Each player flips their \"Campaign - S.H.I.E.L.D. Tech\" upgrade to its Enhanced side.",
	citation: "MC27 p. 22",
	when: {
		kind: "valueAtLeast",
		value: field("reputation"),
		amount: constant(13)
	},
	step: {
		kind: "betweenGames",
		ops: [SHIELD_TECH_ENHANCED_AT_SETUP, {
			kind: "if",
			when: {
				kind: "not",
				of: {
					kind: "fieldContains",
					field: "reputationSetups",
					value: NODE13_SETUP
				}
			},
			then: [{
				kind: "appendToList",
				field: "reputationSetups",
				value: constant(NODE13_SETUP)
			}]
		}]
	}
}];
/** "Whenever a node … is marked" (MC27 p. 5): this marking reached node `n` and the last one had not. */
function crossed(n) {
	return {
		kind: "and",
		of: [{
			kind: "valueAtLeast",
			value: field("reputation"),
			amount: constant(n)
		}, {
			kind: "not",
			of: {
				kind: "valueAtLeast",
				value: field("reputationBefore"),
				amount: constant(n)
			}
		}]
	};
}
var SM_CAMPAIGN_DEFINITION = {
	campaignId: SM_CAMPAIGN_ID,
	version: "1",
	logFields: [
		{
			id: "reputation",
			label: "Reputation",
			scope: "shared",
			type: {
				kind: "number",
				clampAtZero: true
			},
			citation: "MC27 p. 5"
		},
		{
			id: "reputationBefore",
			label: "Reputation (previous)",
			scope: "shared",
			type: { kind: "number" },
			hidden: true,
			citation: "MC27 p. 5"
		},
		{
			id: "repVictoryPoints",
			label: "Victory points (working)",
			scope: "shared",
			type: { kind: "number" },
			hidden: true,
			citation: "MC27 p. 22"
		},
		{
			id: "repConditions",
			label: "Conditions met (working)",
			scope: "shared",
			type: { kind: "number" },
			hidden: true,
			citation: "MC27 p. 22"
		},
		{
			id: "repTokens",
			label: "Acceleration tokens (working)",
			scope: "shared",
			type: { kind: "number" },
			hidden: true,
			citation: "MC27 p. 22"
		},
		{
			id: "repPlayers",
			label: "Players in scenario (working)",
			scope: "shared",
			type: { kind: "number" },
			hidden: true,
			citation: "MC27 p. 22"
		},
		{
			id: "reputationSetups",
			label: "Reputation Track Setup",
			scope: "shared",
			type: { kind: "instructionList" },
			citation: "MC27 p. 22"
		},
		{
			id: "osbornTech",
			label: "Osborn Tech",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC27 p. 23"
		},
		{
			id: "communityService",
			label: "Community Service",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC27 p. 23"
		},
		{
			id: "communityServiceDealt",
			label: "Community Service (this scenario's draw)",
			scope: "shared",
			type: { kind: "cardRef" },
			hidden: true,
			citation: "MC27 p. 9"
		},
		{
			id: "wakingNightmare",
			label: "Waking Nightmare",
			scope: "shared",
			type: { kind: "number" },
			citation: "MC27 p. 23"
		},
		{
			id: "lastOnesStanding",
			label: "Last Ones Standing",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC27 p. 23"
		},
		{
			id: "finalReputationScore",
			label: "Final Reputation Score",
			scope: "shared",
			type: { kind: "number" },
			citation: "MC27 p. 23"
		},
		{
			id: "remainingHp",
			label: "Remaining hit points",
			scope: "perSeat",
			type: {
				kind: "number",
				min: 0
			},
			whenModes: { expertCampaign: true },
			citation: "MC27 p. 6"
		},
		{
			id: "shieldTech",
			label: "S.H.I.E.L.D. Tech",
			scope: "perSeat",
			type: {
				kind: "cardRef",
				withFace: true
			},
			citation: "MC27 p. 23"
		},
		{
			id: "aspectAdvantage",
			label: "Aspect Advantage",
			scope: "perSeat",
			type: { kind: "cardRef" },
			citation: "MC27 p. 23"
		},
		{
			id: "planningAhead",
			label: "Planning Ahead",
			scope: "perSeat",
			type: { kind: "cardRef" },
			citation: "MC27 p. 23"
		}
	],
	loss: {
		retry: "byInstruction",
		retryBaseline: "nodeStart"
	},
	everyNodeVictory: [{
		id: "sm.reputation.conditions",
		text: "Using the \"Conditions\" section, calculate your group's total reputation value.",
		citation: "MC27 p. 22",
		step: {
			kind: "record",
			writes: [
				{
					field: "repVictoryPoints",
					mode: "set",
					value: {
						kind: "keywordValueSum",
						query: {},
						keyword: "victory"
					}
				},
				{
					field: "repConditions",
					mode: "set",
					value: {
						kind: "atMost",
						of: {
							kind: "cardsInPlay",
							query: { categories: ["sideScheme"] }
						},
						amount: 0
					}
				},
				{
					field: "repConditions",
					mode: "add",
					value: {
						kind: "atMost",
						of: {
							kind: "cardsInPlay",
							query: { categories: ["minion"] }
						},
						amount: 0
					}
				},
				{
					field: "repConditions",
					mode: "add",
					value: {
						kind: "atMost",
						of: {
							kind: "threatOn",
							query: { categories: ["mainScheme"] }
						},
						amount: 0
					}
				},
				{
					field: "repConditions",
					mode: "add",
					value: {
						kind: "atMost",
						of: { kind: "defeatedIdentities" },
						amount: 0
					}
				},
				{
					field: "repTokens",
					mode: "set",
					value: { kind: "accelerationTokensInPlay" }
				},
				{
					field: "repPlayers",
					mode: "set",
					value: { kind: "playersInScenario" }
				}
			]
		}
	}, {
		id: "sm.reputation.mark",
		text: "… then mark that number of nodes (starting at the topmost unmarked node, and marking each subsequent node going down the track).",
		citation: "MC27 p. 22",
		step: {
			kind: "betweenGames",
			ops: [
				{
					kind: "setField",
					field: "reputationBefore",
					value: field("reputation")
				},
				{
					kind: "if",
					when: {
						kind: "not",
						of: {
							kind: "valueAtLeast",
							value: field("repTokens"),
							amount: field("repPlayers")
						}
					},
					then: [{
						kind: "addToField",
						field: "repConditions",
						value: constant(1)
					}]
				},
				{
					kind: "addToField",
					field: "reputation",
					value: {
						kind: "sum",
						of: [{
							kind: "clampAtZero",
							of: field("repVictoryPoints")
						}, field("repConditions")]
					}
				},
				{
					kind: "if",
					when: crossed(1),
					then: [
						{
							kind: "forEachSeat",
							ops: [
								{
									kind: "random",
									slot: "shieldTechDealt",
									count: 3,
									from: {
										kind: "campaignSet",
										encounterSetId: SHIELD_TECH_SET,
										excludeGranted: true
									}
								},
								{
									kind: "choose",
									slot: "shieldTech",
									chooser: "eachSeat",
									optional: true,
									from: {
										kind: "values",
										of: {
											kind: "choice",
											slot: "shieldTechDealt"
										}
									}
								},
								{
									kind: "if",
									when: {
										kind: "choiceMade",
										slot: "shieldTech"
									},
									then: [{
										kind: "grantCard",
										seat: "self",
										card: {
											kind: "choice",
											slot: "shieldTech"
										},
										permanence: "campaign"
									}, {
										kind: "setField",
										field: "shieldTech",
										seat: "self",
										value: {
											kind: "choice",
											slot: "shieldTech"
										}
									}]
								}
							]
						},
						{
							kind: "random",
							slot: "osborn1",
							from: {
								kind: "campaignSet",
								encounterSetId: OSBORN_TECH_SET
							}
						},
						{
							kind: "appendToList",
							field: "osbornTech",
							value: {
								kind: "choice",
								slot: "osborn1"
							}
						},
						{
							kind: "appendToList",
							field: "reputationSetups",
							value: constant("sm.rep.node1.penalty")
						}
					]
				},
				{
					kind: "if",
					when: crossed(5),
					then: [{
						kind: "appendToList",
						field: "reputationSetups",
						value: constant("sm.rep.node5.reward")
					}, {
						kind: "appendToList",
						field: "reputationSetups",
						value: constant("sm.rep.node5.penalty")
					}]
				},
				{
					kind: "if",
					when: crossed(9),
					then: [{
						kind: "forEachSeat",
						ops: [
							{
								kind: "choose",
								slot: "aspectAdvantage",
								chooser: "eachSeat",
								from: {
									kind: "collection",
									filter: {}
								}
							},
							{
								kind: "grantCard",
								seat: "self",
								card: {
									kind: "choice",
									slot: "aspectAdvantage"
								},
								permanence: "campaign",
								copies: "maximum"
							},
							{
								kind: "setField",
								field: "aspectAdvantage",
								seat: "self",
								value: {
									kind: "choice",
									slot: "aspectAdvantage"
								}
							}
						]
					}, {
						kind: "appendToList",
						field: "reputationSetups",
						value: constant("sm.rep.node9.penalty")
					}]
				},
				{
					kind: "if",
					when: crossed(13),
					then: [
						SHIELD_TECH_ENHANCED_AT_SETUP,
						{
							kind: "appendToList",
							field: "reputationSetups",
							value: constant(NODE13_SETUP)
						},
						{
							kind: "random",
							slot: "osborn13",
							from: {
								kind: "campaignSet",
								encounterSetId: OSBORN_TECH_SET
							}
						},
						{
							kind: "appendToList",
							field: "osbornTech",
							value: {
								kind: "choice",
								slot: "osborn13"
							}
						}
					]
				},
				{
					kind: "if",
					when: crossed(17),
					then: [
						{
							kind: "forEachSeat",
							ops: [{
								kind: "choose",
								slot: "planningAhead",
								chooser: "eachSeat",
								from: { kind: "ownDeck" }
							}, {
								kind: "setField",
								field: "planningAhead",
								seat: "self",
								value: {
									kind: "choice",
									slot: "planningAhead"
								}
							}]
						},
						{
							kind: "appendToList",
							field: "reputationSetups",
							value: constant("sm.rep.node17.reward")
						},
						{
							kind: "appendToList",
							field: "reputationSetups",
							value: constant("sm.rep.node17.penalty")
						}
					]
				},
				{
					kind: "if",
					when: crossed(21),
					then: [
						{
							kind: "appendToList",
							field: "reputationSetups",
							value: constant("sm.rep.node21.reward.set-aside")
						},
						{
							kind: "appendToList",
							field: "reputationSetups",
							value: constant("sm.rep.node21.reward")
						},
						{
							kind: "random",
							slot: "osborn21",
							from: {
								kind: "campaignSet",
								encounterSetId: OSBORN_TECH_SET
							}
						},
						{
							kind: "appendToList",
							field: "osbornTech",
							value: {
								kind: "choice",
								slot: "osborn21"
							}
						}
					]
				},
				{
					kind: "if",
					when: crossed(25),
					then: [
						{
							kind: "appendToList",
							field: "reputationSetups",
							value: constant("sm.rep.node25.reward.set-aside")
						},
						{
							kind: "appendToList",
							field: "reputationSetups",
							value: constant("sm.rep.node25.reward")
						},
						{
							kind: "appendToList",
							field: "reputationSetups",
							value: constant("sm.rep.node25.penalty")
						}
					]
				}
			]
		}
	}],
	conditionalInstructions: {
		"sm.rep.node1.penalty": {
			id: "sm.rep.node1.penalty",
			text: "Setup: Shuffle each card recorded in the \"Osborn Tech\" section of the campaign log into the encounter deck.",
			citation: "MC27 p. 22",
			step: {
				kind: "inGame",
				window: DEFAULT_CAMPAIGN_WINDOW,
				effects: [moveCards(campaignLogCards("osbornTech"), "encounterDeckShuffle")]
			}
		},
		"sm.rep.node5.reward": {
			id: "sm.rep.node5.reward",
			text: "During the Resolve Mulligans step of game setup, each player may take 1 additional mulligan.",
			citation: "MC27 p. 22 (RRG 1.8 p. 67 erratum)",
			step: {
				kind: "inGame",
				window: "beforeStartingHands",
				effects: [grantAdditionalMulligans(1)]
			}
		},
		"sm.rep.node5.penalty": {
			id: "sm.rep.node5.penalty",
			text: "Setup: Place 1[per_hero] threat on the main scheme.",
			citation: "MC27 p. 22",
			step: {
				kind: "inGame",
				window: DEFAULT_CAMPAIGN_WINDOW,
				effects: [placeThreat(perHero(1), each(query(["mainScheme"])))]
			}
		},
		"sm.rep.node9.penalty": {
			id: "sm.rep.node9.penalty",
			text: "Setup: In player order, each player must search the encounter deck and discard pile for a minion, then put that minion into play engaged with themself. (Shuffle.) For each player who did not put a minion into play this way, deal that player 1 facedown encounter card.",
			citation: "MC27 p. 22",
			step: {
				kind: "inGame",
				window: DEFAULT_CAMPAIGN_WINDOW,
				effects: [forEachPlayer(eachPlayer, [
					chooseCards("node9minion", encounterCards(["deck", "discard"], { categories: ["minion"] }), {
						min: 1,
						max: 1,
						chooser: thatPlayer
					}),
					shuffleEncounterDeck(),
					ifThen(choiceFoundNothing(), dealEncounterCard(thatPlayer), [putIntoPlay(chosen("node9minion"), thatPlayer), engage(chosen("node9minion"), thatPlayer)])
				])]
			}
		},
		[NODE13_SETUP]: {
			id: NODE13_SETUP,
			text: "Setup: Each player flips their \"Campaign - S.H.I.E.L.D. Tech\" upgrade to its Enhanced side.",
			citation: "MC27 p. 22",
			step: {
				kind: "inGame",
				window: DEFAULT_CAMPAIGN_WINDOW,
				effects: SHIELD_TECH.map(({ id }) => flipCard(each(query([], {
					printedId: id,
					flipped: false
				}))))
			}
		},
		"sm.rep.node17.reward": {
			id: "sm.rep.node17.reward",
			text: "Setup: Each player searches their deck and discard pile for 1 copy of the card recorded in their \"Planning Ahead\" section of the campaign log, then adds that card to their hand. (Shuffle.)",
			citation: "MC27 p. 22",
			step: {
				kind: "inGame",
				window: DEFAULT_CAMPAIGN_WINDOW,
				effects: [forEachPlayer(eachPlayer, [moveCards(zone(["deck", "discard"], thatPlayer, { filter: inCampaignLogField("planningAhead", thatPlayer) }), "hand"), shuffleDeck(thatPlayer)])]
			}
		},
		"sm.rep.node17.penalty": {
			id: "sm.rep.node17.penalty",
			text: "Setup: The first player must search the encounter deck and discard pile for a scenario-specific side scheme, then reveal it. Place 1[per_hero] threat on that side scheme. (Shuffle.)",
			citation: "MC27 p. 22",
			step: {
				kind: "inGame",
				window: DEFAULT_CAMPAIGN_WINDOW,
				effects: [
					chooseCards("node17scheme", encounterCards(["deck", "discard"], {
						categories: ["sideScheme"],
						scenarioSpecific: true
					}), {
						min: 1,
						max: 1,
						chooser: firstPlayer
					}),
					revealCard(chosen("node17scheme"), firstPlayer),
					placeThreat(perHero(1), chosen("node17scheme")),
					shuffleEncounterDeck()
				]
			}
		},
		"sm.rep.node21.reward.set-aside": bringIntoGame("sm.rep.node21.reward.set-aside", "MC27 p. 22", HELICARRIER, "a Helicarrier support for each player", true),
		"sm.rep.node21.reward": eachPlayerMayPutIntoPlay("sm.rep.node21.reward", "Setup: Each player may search their collection for a Helicarrier support (Core Set 92) and put it into play under their control.", "Helicarrier", "support"),
		"sm.rep.node25.reward.set-aside": bringIntoGame("sm.rep.node25.reward.set-aside", "MC27 p. 22", SYMBIOTE_SUIT, "a Symbiote Suit upgrade for each player", true),
		"sm.rep.node25.reward": eachPlayerMayPutIntoPlay("sm.rep.node25.reward", "Setup: Each player may search their collection for a Symbiote Suit upgrade (Sinister Motives 191) and put it into play under their control.", "Symbiote Suit", "upgrade"),
		"sm.rep.node25.penalty": {
			id: "sm.rep.node25.penalty",
			text: "Setup: Deal 1 facedown encounter card to each player.",
			citation: "MC27 p. 22",
			step: {
				kind: "inGame",
				window: DEFAULT_CAMPAIGN_WINDOW,
				effects: [forEachPlayer(eachPlayer, dealEncounterCard(thatPlayer))]
			}
		}
	},
	logUpgrades: SM_LOG_UPGRADES,
	graph: {
		kind: "linear",
		nodes: [
			{
				id: "sandman",
				label: "Scenario #1 - Sandman",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("sandman")
				},
				composition: [composeCampaignSets("sm.s1", "MC27 p. 9")],
				setup: [
					putPublicOutcryIntoPlay("sm.s1.setup.public-outcry", "MC27 p. 9"),
					shuffleSmearCampaign("sm.s1.setup.smear-campaign", "MC27 p. 9"),
					communityServicePick("sm.s1", "MC27 p. 9", false),
					communityServiceShuffleIn("sm.s1.setup.community-service", "MC27 p. 9")
				],
				victory: [communityServiceRecord("sm.s1.victory.community-service", "MC27 p. 9"), hpRecord("sm.s1.victory.hp", "MC27 p. 9")]
			},
			{
				id: "venom",
				label: "Scenario #2 - Venom",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("venom")
				},
				composition: [composeCampaignSets("sm.s2", "MC27 p. 11")],
				setup: [
					putPublicOutcryIntoPlay("sm.s2.setup.public-outcry", "MC27 p. 11"),
					shuffleSmearCampaign("sm.s2.setup.smear-campaign", "MC27 p. 11"),
					communityServicePick("sm.s2", "MC27 p. 11", true),
					communityServiceShuffleIn("sm.s2.setup.community-service", "MC27 p. 11"),
					hpSet("sm.s2.setup.hp-set", "MC27 p. 11"),
					optionalPrintedHeal("sm.s2.setup.heal", "MC27 p. 11", 1),
					{
						id: "sm.s2.setup.boost-cards",
						text: "Expert Campaign Only: Place 1 facedown boost card on each identity.",
						citation: "MC27 p. 11",
						whenModes: { expertCampaign: true },
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [forEachPlayer(eachPlayer, giveBoostCard(identityOf(thatPlayer)))]
						}
					}
				],
				victory: [communityServiceRecord("sm.s2.victory.community-service", "MC27 p. 11"), hpRecord("sm.s2.victory.hp", "MC27 p. 11")]
			},
			{
				id: "mysterio",
				label: "Scenario #3 - Mysterio",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("mysterio")
				},
				composition: [composeCampaignSets("sm.s3", "MC27 p. 13"), bringIntoGame("sm.s3.composition.venom", "MC27 p. 13", VENOM_ALLY, "the Venom (190) ally", false)],
				setup: [
					putVenomIntoPlay("sm.s3.setup.venom", "MC27 p. 13"),
					putPublicOutcryIntoPlay("sm.s3.setup.public-outcry", "MC27 p. 13"),
					shuffleSmearAndSnitches("sm.s3.setup.smear-and-snitches", "MC27 p. 13"),
					communityServicePick("sm.s3", "MC27 p. 13", true),
					communityServiceShuffleIn("sm.s3.setup.community-service", "MC27 p. 13"),
					hpSet("sm.s3.setup.hp-set", "MC27 p. 13"),
					optionalPrintedHeal("sm.s3.setup.heal", "MC27 p. 13", 2),
					{
						id: "sm.s3.setup.shuffle-top-2",
						text: "Expert Campaign Only: In player order, each player must shuffle the top 2 cards of the encounter deck into their deck.",
						citation: "MC27 p. 13",
						whenModes: { expertCampaign: true },
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [forEachPlayer(eachPlayer, moveCards(encounterCards(["deck"], void 0, 2), "deckShuffle"))]
						}
					}
				],
				victory: [
					communityServiceRecord("sm.s3.victory.community-service", "MC27 p. 13"),
					{
						id: "sm.s3.victory.waking-nightmare",
						text: "Count the total number of Illusion cards in all player decks. Record that number in the \"Waking Nightmare\" section.",
						citation: "MC27 p. 13",
						step: {
							kind: "record",
							writes: [{
								field: "wakingNightmare",
								mode: "set",
								value: {
									kind: "count",
									of: {
										kind: "cardsInPlayerDecks",
										query: { trait: ILLUSION }
									}
								}
							}]
						}
					},
					hpRecord("sm.s3.victory.hp", "MC27 p. 13")
				]
			},
			{
				id: "sinister-six",
				label: "Scenario #4 - The Sinister Six",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("sinister-six")
				},
				composition: [composeCampaignSets("sm.s4", "MC27 p. 15"), bringIntoGame("sm.s4.composition.venom", "MC27 p. 15", VENOM_ALLY, "the Venom (190) ally", false)],
				setup: [
					putVenomIntoPlay("sm.s4.setup.venom", "MC27 p. 15"),
					putPublicOutcryIntoPlay("sm.s4.setup.public-outcry", "MC27 p. 15"),
					shuffleSmearAndSnitches("sm.s4.setup.smear-and-snitches", "MC27 p. 15"),
					communityServicePick("sm.s4", "MC27 p. 15", true),
					communityServiceShuffleIn("sm.s4.setup.community-service", "MC27 p. 15"),
					{
						id: "sm.s4.setup.waking-nightmare-threat",
						text: "Place threat on the Light at the End side scheme equal to the number recorded in the \"Waking Nightmare\" section of the campaign log.",
						citation: "MC27 p. 15",
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [placeThreat(campaignLogValue("wakingNightmare"), named("Light at the End"))]
						}
					},
					hpSet("sm.s4.setup.hp-set", "MC27 p. 15"),
					optionalPrintedHeal("sm.s4.setup.heal", "MC27 p. 15", 2)
				],
				victory: [
					communityServiceRecord("sm.s4.victory.community-service", "MC27 p. 15"),
					{
						id: "sm.s4.victory.last-ones-standing",
						text: "In the \"Last Ones Standing\" section, record the name of each villain in play.",
						citation: "MC27 p. 15",
						step: {
							kind: "record",
							writes: [{
								field: "lastOnesStanding",
								mode: "set",
								value: {
									kind: "cardsInPlay",
									query: { categories: ["villain"] }
								}
							}]
						}
					},
					hpRecord("sm.s4.victory.hp", "MC27 p. 15")
				]
			},
			{
				id: "venom-goblin",
				label: "Scenario #5 - Venom Goblin",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("venom-goblin")
				},
				composition: [composeCampaignSets("sm.s5", "MC27 p. 17")],
				setup: [
					putPublicOutcryIntoPlay("sm.s5.setup.public-outcry", "MC27 p. 17"),
					shuffleSmearCampaign("sm.s5.setup.smear-campaign", "MC27 p. 17"),
					{
						id: "sm.s5.setup.sinister-assault",
						text: "Search the \"Sinister Assault\" (158-163) modular set for each minion with the same name as a villain's name recorded in the \"Last Ones Standing\" section of the campaign log. Shuffle each of those minions into the encounter deck.",
						citation: "MC27 p. 17",
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [moveCards(campaignLogCards("lastOnesStanding", {
								byName: true,
								filter: query("minion", inEncounterSet(SINISTER_ASSAULT_SET))
							}), "encounterDeckShuffle")]
						}
					},
					hpSet("sm.s5.setup.hp-set", "MC27 p. 17"),
					optionalPrintedHeal("sm.s5.setup.heal", "MC27 p. 17", 3),
					{
						id: "sm.s5.setup.extra-threat",
						text: "Expert Campaign Only: Place 1[per_hero] additional threat on each main scheme.",
						citation: "MC27 p. 17",
						whenModes: { expertCampaign: true },
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [placeThreat(perHero(1), each(query(["mainScheme"])))]
						}
					}
				],
				victory: [{
					id: "sm.s5.victory.win",
					text: "You win the campaign!",
					citation: "MC27 p. 17",
					step: {
						kind: "betweenGames",
						ops: []
					}
				}, {
					id: "sm.s5.victory.final-score",
					text: "Optional: In the \"Final Reputation Score\" section of the campaign log, record a value equal to the number of nodes marked on the reputation track.",
					citation: "MC27 p. 17",
					step: {
						kind: "betweenGames",
						ops: [{
							kind: "setField",
							field: "finalReputationScore",
							value: field("reputation")
						}]
					}
				}],
				defeat: [{
					id: "sm.s5.defeat.lose-campaign",
					text: "Expert Campaign Only: If the players lose this game, Venom Goblin takes control of New York City and the players lose the campaign.",
					citation: "MC27 p. 17",
					whenModes: { expertCampaign: true },
					step: {
						kind: "betweenGames",
						ops: [{
							kind: "endCampaign",
							result: "lost"
						}]
					}
				}]
			}
		]
	}
};
// ../cards/src/campaigns/trors.ts
/**
* The Rise of Red Skull (MC10) — the first `CampaignDefinition` (docs/campaign-mode-design.md §11 step 7).
*
* Source of truth: `docs/campaign-modes/markdown/mc10_the_rise_of_red_skull.md` (the primary rulebook conversion,
* cited below as "MC10 p. N") and `docs/campaign-modes/log-sheets/mc10_the_rise_of_red_skull_campaign-log.pdf`
* (transcribed into that same markdown's "Campaign Log Sheet Reference" section). Every `CampaignInstruction`
* carries the citation of the printed bullet it encodes, in the order that bullet is printed on its page.
*
* This file is plain data — the same discipline `packages/engine/src/testing/campaign.ts`'s synthetic fixture and
* `packages/content/src/data/trors/campaign.ts`'s `Campaign` record both already use — rather than a builder
* layer, because a `CampaignDefinition` is small enough (five linear nodes) that plain object literals read at
* least as clearly as calls into a bespoke builder API would, and the engine's own types catch every shape error.
*
* ---------------------------------------------------------------------------------------------------------------
* WHAT THIS BOX ASKED OF THE FOUNDATION. Writing it found six gaps, all now closed in `@mc/engine` (this file is
* content, so none of them is worked around here):
*
* - `CampaignChoiceSource` `campaignSet`/`perSeatSet` take a `filter`, because the `hydra_camp` set holds two
*   unrelated four-card pools offered by different scenarios — the TECH upgrades (MC10 p. 5) and the "Basic"
*   Condition upgrades (MC10 p. 7). Both choices below are that filter plus `excludeGranted`.
* - `CampaignGameQuery` `cardsTuckedUnder` reads the cards under a host card, which no in-play selection can see
*   (RRG 1.8 "Tuck"): Zola's "record the name of each ally underneath [Hydra Prison]" (MC10 p. 12).
* - `CampaignOp` `random` takes `optional`, for "each player **may** add 1 random obligation" (MC10 p. 7, p. 10,
*   p. 12, p. 15): the players decide whether, never which.
* - `CampaignPredicate` `choiceMade` reads whether a seat took an optional choice or declined it, and a `flag`
*   written from nothing is now *unchecked* rather than checked — the polarity every "may" below depends on.
* - `deck.ts` exempts a campaign grant from two refusals it applied unconditionally: a `specificTo.kind ===
*   "scenario"` card (MC10 p. 10's rescued Captive allies, added to decks by instruction) and an `obligation`
*   (MC10 p. 17, "they have player-card backs because they are meant to be added to player decks"). Both stay
*   illegal as ordinary deckbuilding choices.
*
* ---------------------------------------------------------------------------------------------------------------
* TWO READINGS WORTH KNOWING ABOUT.
*
* 1. **The obligation draw reads one shared set, not four numbered ones.** MC10 p. 17 prints four numbered Expert
*    Campaign Sets and says "they must take that card from the set that matches their player number", which is
*    `CampaignChoiceSource.perSeatSet`. `@mc/content`'s `TRORS_CAMPAIGN` has no `perSeatSetIds`: the ingested data
*    is one `expcamp` set holding 4 copies of each obligation rather than four per-seat sets (see that record's own
*    note). Drawing from the one set is the same draw — the four sets are identical — but it is a `campaignSet`
*    source until the data is split, and it is the one place this file is not literally what p. 17 says.
* 2. **Each seat's own "Basic" upgrade is identified by the card, not by the seat.** `setGrantFace` flips a card's
*    face wherever it was granted; `excludeGranted` on the p. 7 choice means at most one seat can hold each of the
*    four upgrades, so "that player's upgrade" and "that card" name the same grant.
*/
/** MC10 p. 5's Experimental Weapons deck: "EXPERIMENTAL. WEAPON." (04072–04075). */
var EXPERIMENTAL = trait("EXPERIMENTAL");
/** Laser Rifle, Energy Shield, Power Gauntlets, Exo-Suit: one copy each in the set. */
var EXPERIMENTAL_WEAPON_IDS = [
	"04072",
	"04073",
	"04074",
	"04075"
];
/** MC10 p. 10's Taskmaster-set allies: "CAPTIVE. HERO FOR HIRE." (04097–04100). */
var CAPTIVE = trait("CAPTIVE");
/** MC10 p. 5's four campaign upgrades: "TECH." (04155–04158). */
var TECH = trait("TECH");
/** MC10 p. 7's four campaign upgrades: "CONDITION." (04159a–04162a), each with an "Improved" side. */
var CONDITION = trait("CONDITION");
/** The two campaign-specific sets `TRORS_CAMPAIGN.campaignSetIds` names: the upgrades, and the obligations. */
var HYDRA_CAMPAIGN_SET = encounterSetId("hydra_camp");
var EXPERT_CAMPAIGN_SET = encounterSetId("expcamp");
/** MC10 p. 12's Zola-set side scheme the allies are imprisoned beneath. */
var HYDRA_PRISON = {
	categories: ["sideScheme"],
	name: "Hydra Prison"
};
/**
* MC10 p. 12: "replace their 'Basic' Condition upgrade with its 'Improved' side." Each upgrade's other face has
* its own printed name, which is what a `CampaignGrant.face` records, so the pairing is card data this file names
* once (the coverage test checks every pair against `@mc/content`'s `flipSide.name`).
*/
var IMPROVED_SIDES = [
	["04159a", "Improved Thwart Upgrade"],
	["04160a", "Improved Attack Upgrade"],
	["04161a", "Improved Defense Upgrade"],
	["04162a", "Improved Recovery Upgrade"]
];
/**
* The replacement itself, one branch per upgrade: which face a grant is on is a printed *name*, and the four
* upgrades have four different ones, so the branch that knows which card this seat recorded is the branch that
* knows what to call its other side. `fieldContains` reads the seat's own "Basic Upgrade" column.
*/
var improveOps = () => IMPROVED_SIDES.map(([id, face]) => ({
	kind: "if",
	when: {
		kind: "fieldContains",
		field: "basicUpgrade",
		value: id,
		seat: "self"
	},
	then: [{
		kind: "setGrantFace",
		card: {
			kind: "const",
			value: id
		},
		face
	}]
}));
/**
* "Expert Campaign Only: Each player may add 1 random obligation from their expert campaign set to their deck to
* heal their identity to its full hit point value." Printed identically on MC10 p. 7, p. 10, p. 12 and p. 15.
*
* Two instructions for one printed sentence, because its halves are on opposite sides of the game boundary: the
* draw and the deck addition happen between games (no `GameState` exists), while "heal their identity to its full
* hit point value" is an effect inside the game that is about to be set up. `healedByObligation` is the per-seat
* bridge between them, cleared first so that last scenario's acceptance cannot heal this one. The heal is printed
* — and therefore resolved — *after* the previous bullet has set that seat's hit points to its recorded remaining
* value (MC10 p. 17's persistent damage), so it overwrites it, which is exactly what "to its full hit point
* value" buys.
*/
function obligationSetup(prefix, citation) {
	return [{
		id: `${prefix}.obligation`,
		text: "Expert Campaign Only: Each player may add 1 random obligation from their expert campaign set to their deck to heal their identity to its full hit point value.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "forEachSeat",
				ops: [
					{
						kind: "clearField",
						field: "healedByObligation",
						seat: "self"
					},
					{
						kind: "random",
						slot: "obligation",
						optional: true,
						from: {
							kind: "campaignSet",
							encounterSetId: EXPERT_CAMPAIGN_SET
						}
					},
					{
						kind: "if",
						when: {
							kind: "choiceMade",
							slot: "obligation"
						},
						then: [
							{
								kind: "grantCard",
								seat: "self",
								card: {
									kind: "choice",
									slot: "obligation"
								},
								permanence: "campaign"
							},
							{
								kind: "appendToList",
								field: "obligations",
								seat: "self",
								value: {
									kind: "choice",
									slot: "obligation"
								}
							},
							{
								kind: "setField",
								field: "healedByObligation",
								seat: "self",
								value: {
									kind: "const",
									value: true
								}
							}
						]
					}
				]
			}]
		}
	}, {
		id: `${prefix}.obligation-heal`,
		text: "(The heal half of the same sentence: each player who added an obligation begins this scenario at their full hit point value.)",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [forEachPlayer(eachPlayer, ifThen(campaignLogIsSet("healedByObligation", true, { seat: thatPlayer }), heal(damageOn(identityOf(thatPlayer)), identityOf(thatPlayer))))]
		}
	}];
}
/**
* "Shuffle each EXPERIMENTAL attachment recorded in the campaign log into the encounter deck" (MC10 pp. 7, 10, 12,
* 15). The Experimental Weapons set belongs only to the Crossbones scenario, so a later scenario's game holds no copy
* of a recorded weapon until one is brought in: the between-games step sets each recorded card aside (RRG 1.8 "Set
* Aside", p. 39), and the in-game step then finds it there and shuffles it into the encounter deck. Without the first
* step the selector matched nothing and every recorded weapon was silently left out of scenarios 2 to 5.
*/
function experimentalSetup(prefix, citation) {
	return [{
		id: `${prefix}.experimental-gather`,
		text: "(The gathering half of the next bullet: set aside each EXPERIMENTAL attachment recorded in the campaign log.)",
		citation,
		step: {
			kind: "betweenGames",
			ops: EXPERIMENTAL_WEAPON_IDS.map((id) => ({
				kind: "if",
				when: {
					kind: "fieldContains",
					field: "experimental",
					value: id
				},
				then: [{
					kind: "setAsideCards",
					cards: [{
						kind: "const",
						value: id
					}]
				}]
			}))
		}
	}, {
		id: `${prefix}.experimental`,
		text: "Shuffle each EXPERIMENTAL attachment recorded in the campaign log into the encounter deck.",
		citation,
		step: {
			kind: "inGame",
			window: DEFAULT_CAMPAIGN_WINDOW,
			effects: [moveCards(campaignLogCards("experimental"), "encounterDeckShuffle")]
		}
	}];
}
/**
* Printed identically on scenarios 2–5's SETUP list (MC10 p. 7, p. 10, p. 12, p. 15) — not on scenario 1's, which
* has nothing recorded yet to search for or shuffle in. Kept as one factory rather than `everyNodeSetup` (design
* §4's "instructions appended to *every* node's setup") because scenario 1 does not print this block: the four
* boxes MC50/MC45 use `everyNodeSetup` for genuinely print it on every scenario's page, and this box does not.
*
* All four printed bullets, in printed order; the second is `experimentalSetup`'s pair and the fourth is
* `obligationSetup`'s (see their own comments for why one sentence is two instructions). Scenario 5 prints the same four plus two of its own, so it lists them itself.
*/
function repeatedSetup(prefix, citation) {
	return [
		{
			id: `${prefix}.setup-keyword`,
			text: "Each player searches their deck for all cards with the setup keyword and puts them into play.",
			citation,
			step: {
				kind: "inGame",
				window: DEFAULT_CAMPAIGN_WINDOW,
				effects: []
			}
		},
		...experimentalSetup(prefix, citation),
		{
			id: `${prefix}.hp-set`,
			text: "Expert Campaign Only: Set each player's hit points to their remaining hit point value recorded in the campaign log for the previous scenario.",
			citation,
			whenModes: { expertCampaign: true },
			step: {
				kind: "inGame",
				window: "beforeScenarioSetup",
				effects: [forEachPlayer(eachPlayer, setRemainingHitPoints(campaignLogValue("remainingHp", { seat: thatPlayer }), identityOf(thatPlayer)))]
			}
		},
		...obligationSetup(prefix, citation)
	];
}
/**
* Printed identically after every scenario's victory bullets (MC10 p. 5, p. 7, p. 10, p. 12): "Record each
* identity's remaining hit points in the campaign log, as well as any cards added to their deck." Only the
* hit-points half needs its own write — "as well as any cards added to their deck" is already satisfied by
* whichever earlier victory instruction of *this same scenario* recorded that card (MC10 p. 3's general rule,
* "When a card is added to a player's deck this way, write that card's title in the matching field of the campaign
* log"), so there is nothing left for this bullet to write beyond the hit-point value itself.
*/
function hpRecordVictory(id, citation) {
	return {
		id,
		text: "Expert Campaign Only: Record each identity's remaining hit points in the campaign log, as well as any cards added to their deck.",
		citation,
		whenModes: { expertCampaign: true },
		step: {
			kind: "record",
			writes: [{
				field: "remainingHp",
				seat: "each",
				mode: "set",
				value: { kind: "remainingHitPointsCappedAtBase" }
			}]
		}
	};
}
var TRORS_CAMPAIGN_DEFINITION = {
	campaignId: TRORS_CAMPAIGN.id,
	version: "1",
	logFields: [
		{
			id: "remainingHp",
			label: "Remaining hit points",
			scope: "perSeat",
			type: {
				kind: "number",
				min: 0
			},
			whenModes: { expertCampaign: true },
			citation: "MC10 p. 17"
		},
		{
			id: "experimental",
			label: "Experimental Weapons added to encounter deck",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC10 p. 5"
		},
		{
			id: "delayCounters",
			label: "Number of delay counters on main scheme",
			scope: "shared",
			type: {
				kind: "number",
				min: 0
			},
			citation: "MC10 p. 7"
		},
		{
			id: "engagedWithEnemy",
			label: "Players engaged with minions",
			scope: "perSeat",
			type: { kind: "flag" },
			citation: "MC10 p. 12"
		},
		{
			id: "rescuedAllies",
			label: "Rescued Allies",
			scope: "perSeat",
			type: { kind: "cardList" },
			citation: "MC10 p. 10"
		},
		{
			id: "techUpgrade",
			label: "Tech Upgrade",
			scope: "perSeat",
			type: { kind: "cardRef" },
			citation: "MC10 p. 5"
		},
		{
			id: "basicUpgrade",
			label: "Basic Upgrade",
			scope: "perSeat",
			type: {
				kind: "cardRef",
				withFace: true
			},
			citation: "MC10 p. 7"
		},
		{
			id: "obligations",
			label: "Obligations",
			scope: "perSeat",
			type: { kind: "cardList" },
			whenModes: { expertCampaign: true },
			citation: "MC10 p. 17"
		},
		{
			id: "healedByObligation",
			label: "Healed by an obligation this scenario",
			scope: "perSeat",
			type: { kind: "flag" },
			whenModes: { expertCampaign: true },
			citation: "MC10 p. 17"
		},
		{
			id: "hydraPrison",
			label: "Hydra Prison still in play",
			scope: "shared",
			type: { kind: "flag" },
			citation: "MC10 p. 12"
		},
		{
			id: "heroForm",
			label: "In hero form",
			scope: "perSeat",
			type: { kind: "flag" },
			citation: "MC10 p. 12"
		},
		{
			id: "imprisonedAllies",
			label: "Allies left in Hydra Prison",
			scope: "shared",
			type: { kind: "cardList" },
			citation: "MC10 p. 12"
		}
	],
	loss: {
		retry: "byInstruction",
		retryBaseline: "nodeStart",
		citation: "MC10 p. 3"
	},
	elimination: {
		id: "mc10.elimination.rejoin",
		text: "Expert Campaign Only: If a player is defeated during a scenario that their teammates go on to win, the defeated player does not participate in any of the victory steps for that scenario. However, they can rejoin their teammates for the next scenario by adding an obligation to their deck during setup to restore their identity to full hit points.",
		citation: "MC10 p. 17; maintainer decision 2026-09-23 (obligation required, not optional; no FFG ruling)",
		whenModes: { expertCampaign: true },
		rejoinAtPrintedHitPoints: { field: "remainingHp" },
		rejoinGrant: {
			from: {
				kind: "campaignSet",
				encounterSetId: EXPERT_CAMPAIGN_SET
			},
			appendToField: "obligations"
		}
	},
	graph: {
		kind: "linear",
		nodes: [
			{
				id: "crossbones",
				label: "Scenario #1 - Crossbones",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("crossbones")
				},
				setup: [{
					id: "mc10.s1.setup.identity",
					text: "Each player records their identity in the campaign log found on the back cover of this rulebook. Players cannot switch identities during a campaign.",
					citation: "MC10 p. 5",
					step: {
						kind: "betweenGames",
						ops: []
					}
				}],
				victory: [
					{
						id: "mc10.s1.victory.tech",
						text: "Each player chooses one of the TECH upgrades from the Hydra Campaign set and adds it to their deck.",
						citation: "MC10 p. 5",
						step: {
							kind: "betweenGames",
							ops: [{
								kind: "forEachSeat",
								ops: [
									{
										kind: "choose",
										slot: "tech",
										chooser: "eachSeat",
										from: {
											kind: "campaignSet",
											encounterSetId: HYDRA_CAMPAIGN_SET,
											excludeGranted: true,
											filter: { traits: [TECH] }
										}
									},
									{
										kind: "grantCard",
										seat: "self",
										card: {
											kind: "choice",
											slot: "tech"
										},
										permanence: "campaign"
									},
									{
										kind: "setField",
										field: "techUpgrade",
										seat: "self",
										value: {
											kind: "choice",
											slot: "tech"
										}
									}
								]
							}]
						}
					},
					{
						id: "mc10.s1.victory.experimental",
						text: "Record the name of each EXPERIMENTAL attachment that entered the game in the campaign log.",
						citation: "MC10 p. 5",
						step: {
							kind: "record",
							writes: [{
								field: "experimental",
								mode: "append",
								value: {
									kind: "cardsThatEnteredPlay",
									query: { trait: EXPERIMENTAL },
									distinct: true
								}
							}]
						}
					},
					hpRecordVictory("mc10.s1.victory.hp", "MC10 p. 5")
				]
			},
			{
				id: "absorbing-man",
				label: "Scenario #2 - Absorbing Man",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("absorbing-man")
				},
				setup: repeatedSetup("mc10.s2.setup", "MC10 p. 7"),
				victory: [
					{
						id: "mc10.s2.victory.delay",
						text: "Record the number of delay counters on the main scheme in the campaign log.",
						citation: "MC10 p. 7",
						step: {
							kind: "record",
							writes: [{
								field: "delayCounters",
								mode: "set",
								value: {
									kind: "countersOn",
									query: { categories: ["mainScheme"] },
									counter: "delay"
								}
							}]
						}
					},
					{
						id: "mc10.s2.victory.basic",
						text: "Each player may choose one of the “Basic” Condition upgrades in the Campaign set, attach it to their identity, and add it to their deck in the campaign log.",
						citation: "MC10 p. 7",
						step: {
							kind: "betweenGames",
							ops: [{
								kind: "forEachSeat",
								ops: [{
									kind: "choose",
									slot: "basic",
									chooser: "eachSeat",
									optional: true,
									from: {
										kind: "campaignSet",
										encounterSetId: HYDRA_CAMPAIGN_SET,
										excludeGranted: true,
										filter: { traits: [CONDITION] }
									}
								}, {
									kind: "if",
									when: {
										kind: "choiceMade",
										slot: "basic"
									},
									then: [{
										kind: "grantCard",
										seat: "self",
										card: {
											kind: "choice",
											slot: "basic"
										},
										permanence: "campaign"
									}, {
										kind: "setField",
										field: "basicUpgrade",
										seat: "self",
										value: {
											kind: "choice",
											slot: "basic"
										}
									}]
								}]
							}]
						}
					},
					hpRecordVictory("mc10.s2.victory.hp", "MC10 p. 7")
				]
			},
			{
				id: "taskmaster",
				label: "Scenario #3 - Taskmaster",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("taskmaster")
				},
				setup: repeatedSetup("mc10.s3.setup", "MC10 p. 10"),
				victory: [
					{
						id: "mc10.s3.victory.rescued-record",
						text: "Each player who rescued one or more allies from the Taskmaster encounter set adds those allies to their deck and records their names in the campaign log.",
						citation: "MC10 p. 10",
						step: {
							kind: "record",
							writes: [{
								field: "rescuedAllies",
								seat: "each",
								mode: "append",
								value: {
									kind: "cardsThatEnteredPlay",
									query: {
										trait: CAPTIVE,
										controller: "you"
									},
									distinct: true,
									orTakenIntoHand: true
								}
							}]
						}
					},
					{
						id: "mc10.s3.victory.rescued-grant",
						text: "(The deck-addition half of the same sentence: each rescued ally recorded above is added to that player's deck for the rest of the campaign.)",
						citation: "MC10 p. 10",
						step: {
							kind: "betweenGames",
							ops: [{
								kind: "grantCard",
								seat: "self",
								card: {
									kind: "field",
									field: "rescuedAllies",
									seat: "self"
								},
								permanence: "campaign"
							}]
						}
					},
					hpRecordVictory("mc10.s3.victory.hp", "MC10 p. 10")
				]
			},
			{
				id: "zola",
				label: "Scenario #4 - Zola",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("zola")
				},
				setup: repeatedSetup("mc10.s4.setup", "MC10 p. 12"),
				victory: [
					{
						id: "mc10.s4.victory.engaged",
						text: "Each player engaged with an enemy records they are engaged with an enemy in the campaign log.",
						citation: "MC10 p. 12",
						step: {
							kind: "record",
							writes: [{
								field: "engagedWithEnemy",
								seat: "each",
								mode: "set",
								value: { kind: "isEngagedWithEnemy" }
							}]
						}
					},
					{
						id: "mc10.s4.victory.prison",
						text: "If the Hydra Prison side scheme is still in play, record the name of each ally underneath it in the campaign log.",
						citation: "MC10 p. 12",
						step: {
							kind: "record",
							writes: [{
								field: "hydraPrison",
								mode: "set",
								value: {
									kind: "atLeast",
									of: {
										kind: "cardsInPlay",
										query: HYDRA_PRISON
									},
									amount: 1
								}
							}, {
								field: "imprisonedAllies",
								mode: "append",
								value: {
									kind: "cardsTuckedUnder",
									under: HYDRA_PRISON,
									query: { categories: ["ally"] }
								}
							}]
						}
					},
					{
						id: "mc10.s4.victory.prison-remove",
						text: "Those allies cannot be included in any deck for the remainder of the campaign.",
						citation: "MC10 p. 12",
						step: {
							kind: "betweenGames",
							ops: [{
								kind: "removeFromCampaign",
								cards: [{
									kind: "field",
									field: "imprisonedAllies"
								}]
							}]
						}
					},
					{
						id: "mc10.s4.victory.hero-form",
						text: "(The reading half of the next bullet: each player records whether they were in hero form when the game ended.)",
						citation: "MC10 p. 12",
						step: {
							kind: "record",
							writes: [{
								field: "heroForm",
								seat: "each",
								mode: "set",
								value: {
									kind: "atLeast",
									of: {
										kind: "cardsInPlay",
										query: {
											categories: ["hero"],
											controller: "you"
										}
									},
									amount: 1
								}
							}]
						}
					},
					{
						id: "mc10.s4.victory.improved",
						text: "If the Hydra Prison side scheme is not in play, each player in hero form may replace their “Basic” Condition upgrade with its “Improved” side.",
						citation: "MC10 p. 12",
						when: {
							kind: "not",
							of: {
								kind: "fieldIsSet",
								field: "hydraPrison"
							}
						},
						step: {
							kind: "betweenGames",
							ops: [{
								kind: "forEachSeat",
								ops: [{
									kind: "if",
									when: {
										kind: "and",
										of: [{
											kind: "fieldIsSet",
											field: "heroForm",
											seat: "self"
										}, {
											kind: "fieldIsSet",
											field: "basicUpgrade",
											seat: "self"
										}]
									},
									then: [{
										kind: "choose",
										slot: "improve",
										chooser: "eachSeat",
										optional: true,
										from: {
											kind: "values",
											of: {
												kind: "field",
												field: "basicUpgrade",
												seat: "self"
											}
										}
									}, {
										kind: "if",
										when: {
											kind: "choiceMade",
											slot: "improve"
										},
										then: improveOps()
									}]
								}]
							}]
						}
					},
					hpRecordVictory("mc10.s4.victory.hp", "MC10 p. 12")
				]
			},
			{
				id: "red-skull",
				label: "Scenario #5 - Red Skull",
				scenario: {
					kind: "fixed",
					scenarioId: scenarioId("red-skull")
				},
				setup: [
					{
						id: "mc10.s5.setup.setup-keyword",
						text: "Each player searches their deck for all cards with the setup keyword and puts them into play.",
						citation: "MC10 p. 15",
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: []
						}
					},
					...experimentalSetup("mc10.s5.setup", "MC10 p. 15"),
					{
						id: "mc10.s5.setup.delay-threat-standard",
						text: "Place X threat counters on the main scheme, where X is the number of delay counters recorded in the campaign log.",
						citation: "MC10 p. 15",
						whenModes: { expertCampaign: false },
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [placeThreat(campaignLogValue("delayCounters"), theMainScheme)]
						}
					},
					{
						id: "mc10.s5.setup.delay-threat-expert",
						text: "Place X[per_hero] threat counters on the main scheme instead, where X is the number of delay counters recorded in the campaign log, if you are playing an expert campaign.",
						citation: "MC10 p. 15",
						whenModes: { expertCampaign: true },
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [forEachPlayer(eachPlayer, placeThreat(campaignLogValue("delayCounters"), theMainScheme))]
						}
					},
					{
						id: "mc10.s5.setup.hp",
						text: "Expert Campaign Only: Set each player's hit points to their remaining hit point value recorded in the campaign log for the previous scenario.",
						citation: "MC10 p. 15",
						whenModes: { expertCampaign: true },
						step: {
							kind: "inGame",
							window: "beforeScenarioSetup",
							effects: [forEachPlayer(eachPlayer, setRemainingHitPoints(campaignLogValue("remainingHp", { seat: thatPlayer }), identityOf(thatPlayer)))]
						}
					},
					...obligationSetup("mc10.s5.setup", "MC10 p. 15"),
					{
						id: "mc10.s5.setup.engaged-deal-card",
						text: "Expert Campaign Only: Each player who was recorded as being engaged with an enemy deals themselves an encounter card.",
						citation: "MC10 p. 15",
						whenModes: { expertCampaign: true },
						step: {
							kind: "inGame",
							window: DEFAULT_CAMPAIGN_WINDOW,
							effects: [forEachPlayer(eachPlayer, ifThen(campaignLogIsSet("engagedWithEnemy", true, { seat: thatPlayer }), dealEncounterCard(thatPlayer)))]
						}
					}
				],
				victory: [{
					id: "mc10.s5.victory.win",
					text: "Hydra is defeated and the players win the campaign! Turn the page to read the conclusion.",
					citation: "MC10 p. 15",
					step: {
						kind: "betweenGames",
						ops: []
					}
				}],
				defeat: [{
					id: "mc10.s5.defeat.lose-campaign",
					text: "Expert Campaign Only: If the players lose this game, Red Skull conquers the world and the players lose the campaign.",
					citation: "MC10 p. 15",
					whenModes: { expertCampaign: true },
					step: {
						kind: "betweenGames",
						ops: [{
							kind: "endCampaign",
							result: "lost"
						}]
					}
				}]
			}
		]
	}
};
// ../cards/src/campaigns/structure.ts
/** Every `field: string` a value reads or writes, found structurally so no step shape has to be enumerated. */
function fieldsIn(value, found = /* @__PURE__ */ new Set()) {
	if (Array.isArray(value)) {
		for (const item of value) fieldsIn(item, found);
		return found;
	}
	if (value !== null && typeof value === "object") {
		const record = value;
		if (typeof record.field === "string") found.add(record.field);
		for (const v of Object.values(record)) fieldsIn(v, found);
	}
	return found;
}
/**
* Every literal card id a value names ("cardId" / "cardIds" keys), found the same structural way. A `kind: "cards"`
* choice source is left out when `skipOptionLists` is set: it lists the options of a choice, which a box may spell as
* plain words (`"accept"`) rather than card ids.
*/
function cardIdsIn(value, found = /* @__PURE__ */ new Set(), skipOptionLists = false) {
	if (Array.isArray(value)) {
		for (const item of value) cardIdsIn(item, found, skipOptionLists);
		return found;
	}
	if (value !== null && typeof value === "object") {
		const record = value;
		if (skipOptionLists && record.kind === "cards") return found;
		for (const [key, v] of Object.entries(record)) {
			if (key === "cardId" && typeof v === "string") found.add(v);
			if (key === "cardIds" && Array.isArray(v)) {
				for (const id of v) if (typeof id === "string") found.add(id);
			}
			cardIdsIn(v, found, skipOptionLists);
		}
	}
	return found;
}
/** Every object with this `kind` anywhere in a value, found structurally (the same walk `fieldsIn` does). */
function opsOfKind(value, kind, found = []) {
	if (Array.isArray(value)) {
		for (const item of value) opsOfKind(item, kind, found);
		return found;
	}
	if (value !== null && typeof value === "object") {
		const record = value;
		if (record.kind === kind) found.push(record);
		for (const v of Object.values(record)) opsOfKind(v, kind, found);
	}
	return found;
}
/**
* Every instruction a definition holds: each node's composition, setup, victory and defeat, the every-node blocks, the
* loss policy's every-node defeat block and the conditional instructions. Works on a `linear` or `choice` graph.
*/
function campaignInstructionsOf(definition) {
	const input = definition;
	if (!isObj(input)) return [];
	const graph = isObj(input.graph) ? input.graph : {};
	const loss = isObj(input.loss) ? input.loss : {};
	const conditional = isObj(input.conditionalInstructions) ? Object.values(input.conditionalInstructions) : [];
	return [
		...objList(input.everyNodeSetup),
		...objList(input.everyNodeVictory),
		...objList(input.logUpgrades),
		...objList(loss.everyNodeDefeat),
		...conditional.filter(isObj),
		...graph.kind === "choice" ? objList(graph.beforeChoice) : [],
		...objList(graph.nodes).flatMap((node) => [
			...objList(node.composition),
			...objList(node.setup),
			...objList(node.victory),
			...objList(node.defeat)
		])
	];
}
var isObj = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
/** The objects of a list; anything else (absent, a string, null entries) is an empty list or skipped. */
var objList = (value) => Array.isArray(value) ? value.filter(isObj) : [];
var errorText = (error) => error instanceof Error ? error.message : String(error);
/**
* The generic problems of a campaign definition, as sentences: the shape the engine reads, ids unique, every log field a
* step reads or writes declared and written in a way its type allows, every conditional instruction filed under its own
* id, every in-game effect and node rule passing the DSL's validator (which includes `campaignLog` read checks), and
* every scenario and literal card id resolving. Never throws, whatever the input (a pack's campaign is untrusted JSON):
* a definition it cannot read comes back as problems.
*/
function campaignDefinitionProblems(definition, context) {
	try {
		return definitionProblems(definition, context);
	} catch (error) {
		return [`could not be checked: ${errorText(error)}`];
	}
}
var FIELD_KINDS = [
	"number",
	"flag",
	"cardList",
	"cardRef",
	"choice",
	"strikeList",
	"cardState",
	"instructionList",
	"text"
];
/** The kinds `append` accepts without the log throwing (`appended` in the engine's `campaign/log.ts`). */
var LIST_KINDS = [
	"cardList",
	"instructionList",
	"strikeList"
];
/** What a card id looks like: a base code (`01001`, `01001a`) or a custom one (`x.pack.01`). Other strings may be words. */
var LOOKS_LIKE_CARD = /^(?:x\.|\d{5}[a-z]?$)/;
/** A list that must hold only objects (instructions, nodes, fields); a problem sentence when it does not. */
function listShape(where, value, problems) {
	if (value !== void 0 && (!Array.isArray(value) || !value.every(isObj))) problems.push(`${where} must be a list of objects`);
}
function definitionProblems(definition, context) {
	const problems = [];
	const input = definition;
	if (!isObj(input)) return ["definition must be a JSON object"];
	if (typeof input.campaignId !== "string" || input.campaignId === "") problems.push("definition needs a campaignId");
	if (typeof input.version !== "string" || input.version === "") problems.push("definition needs a version");
	if (!Array.isArray(input.logFields)) problems.push("logFields must be a list");
	const graph = input.graph;
	if (!isObj(graph) || !Array.isArray(graph.nodes) || graph.nodes.length === 0) problems.push("graph needs at least one node");
	const loss = input.loss;
	if (!isObj(loss) || loss.retry !== "free" && loss.retry !== "byInstruction") problems.push("loss.retry must be \"free\" or \"byInstruction\"");
	else if (loss.retryBaseline !== "nodeStart" && loss.retryBaseline !== "keepLog") problems.push("loss.retryBaseline must be \"nodeStart\" or \"keepLog\"");
	listShape("logFields", input.logFields, problems);
	listShape("everyNodeSetup", input.everyNodeSetup, problems);
	listShape("everyNodeVictory", input.everyNodeVictory, problems);
	listShape("logUpgrades", input.logUpgrades, problems);
	for (const upgrade of objList(input.logUpgrades)) if (!isObj(upgrade.step) || upgrade.step.kind !== "betweenGames") problems.push(`log upgrade "${String(upgrade.id)}" must be a betweenGames step`);
	if (isObj(loss)) listShape("loss.everyNodeDefeat", loss.everyNodeDefeat, problems);
	const conditional = input.conditionalInstructions;
	if (conditional !== void 0 && !isObj(conditional)) problems.push("conditionalInstructions must be an object of instructions by id");
	else if (!Object.values(conditional ?? {}).every(isObj)) problems.push("conditionalInstructions must hold instruction objects");
	if (isObj(graph) && Array.isArray(graph.nodes)) {
		listShape("graph.nodes", graph.nodes, problems);
		for (const node of objList(graph.nodes)) for (const key of [
			"composition",
			"setup",
			"victory",
			"defeat"
		]) listShape(`node "${String(node.id)}": ${key}`, node[key], problems);
	}
	if (problems.length > 0 || !isObj(graph)) return problems;
	const nodes = objList(graph.nodes);
	const nodeIds = /* @__PURE__ */ new Set();
	for (const node of nodes) {
		if (typeof node.id !== "string" || node.id === "") {
			problems.push("every node needs an id");
			continue;
		}
		if (nodeIds.has(node.id)) problems.push(`node id "${node.id}" is used twice`);
		nodeIds.add(node.id);
		if (typeof node.label !== "string" || node.label === "") problems.push(`node "${node.id}" needs a label`);
		if (!Array.isArray(node.setup) || !Array.isArray(node.victory)) problems.push(`node "${node.id}" needs setup and victory lists (empty is fine)`);
		const scenario = node.scenario;
		if (!isObj(scenario)) problems.push(`node "${node.id}" needs a scenario`);
		else if (scenario.kind === "fixed" && !context.isScenarioId(String(scenario.scenarioId))) problems.push(`node "${node.id}": scenario "${String(scenario.scenarioId)}" is not a scenario the game has`);
	}
	const fieldKinds = /* @__PURE__ */ new Map();
	for (const field of objList(input.logFields)) {
		if (typeof field.id !== "string" || field.id === "") {
			problems.push("every log field needs an id");
			continue;
		}
		const at = `log field "${field.id}"`;
		if (fieldKinds.has(field.id)) problems.push(`log field id "${field.id}" is used twice`);
		if (field.scope !== "shared" && field.scope !== "perSeat") problems.push(`${at}: bad scope`);
		if (typeof field.label !== "string" || field.label === "") problems.push(`${at} needs a label`);
		const type = field.type;
		if (!isObj(type) || typeof type.kind !== "string" || !FIELD_KINDS.includes(type.kind)) {
			problems.push(`${at} needs a type of kind ${FIELD_KINDS.join(", ")}`);
			fieldKinds.set(field.id, "");
			continue;
		}
		fieldKinds.set(field.id, type.kind);
		if (type.kind === "choice" || type.kind === "strikeList") {
			const options = type.options;
			if (!Array.isArray(options) || options.length === 0 || !options.every((o) => typeof o === "string")) problems.push(`${at}: a ${type.kind} field needs an options list of strings`);
		}
		if (type.kind === "cardState" && (!Array.isArray(type.cardIds) || !type.cardIds.every((c) => typeof c === "string"))) problems.push(`${at}: a cardState field needs a cardIds list`);
		for (const bound of ["min", "max"]) if (type.kind === "number" && type[bound] !== void 0 && typeof type[bound] !== "number") problems.push(`${at}: ${bound} must be a number`);
	}
	const conditionalEntries = Object.entries(isObj(conditional) ? conditional : {});
	const conditionalKeys = new Set(conditionalEntries.map(([key]) => key));
	for (const [key, instruction] of conditionalEntries) if (!isObj(instruction) || instruction.id !== key) problems.push(`conditionalInstructions key "${key}" must be the id of the instruction filed under it`);
	const ids = /* @__PURE__ */ new Set();
	for (const instruction of campaignInstructionsOf(definition)) {
		if (typeof instruction.id !== "string" || instruction.id === "") {
			problems.push("every instruction needs an id");
			continue;
		}
		const at = `instruction "${instruction.id}"`;
		if (ids.has(instruction.id)) problems.push(`${at}: id is used twice`);
		ids.add(instruction.id);
		for (const field of ["text", "citation"]) if (typeof instruction[field] !== "string" || instruction[field] === "") problems.push(`${at}: needs ${field === "text" ? "its printed text" : "a citation"}`);
		const step = instruction.step;
		if (!isObj(step) || step.kind !== "inGame" && step.kind !== "betweenGames" && step.kind !== "record") {
			problems.push(`${at}: step.kind must be inGame, betweenGames or record`);
			continue;
		}
		for (const field of fieldsIn([step, instruction.when], /* @__PURE__ */ new Set())) if (!fieldKinds.has(field)) problems.push(`${at}: reads or writes log field "${field}", which is not declared`);
		for (const node of opsOfKind([step, instruction.when], "nodeResolved")) if (!nodeIds.has(String(node.nodeId))) problems.push(`${at}: names node "${String(node.nodeId)}", which is not one`);
		for (const node of opsOfKind([step, instruction.when], "nodeProgress")) if (typeof node.node !== "string" || !nodeIds.has(node.node)) problems.push(`${at}: nodeProgress names node "${String(node.node)}", which is not one`);
		for (const card of cardIdsIn(step, /* @__PURE__ */ new Set(), true)) if (!context.isCardId(card)) problems.push(`${at}: names card "${card}", which the game does not have`);
		if (step.kind === "betweenGames" && !Array.isArray(step.ops)) problems.push(`${at}: a betweenGames step needs a list of ops`);
		if (step.kind === "record" && !Array.isArray(step.writes)) problems.push(`${at}: a record step needs a list of writes`);
		for (const problem of writeProblems(step, fieldKinds, conditionalKeys, context)) problems.push(`${at}: ${problem}`);
		if (step.kind === "inGame") {
			if (!Array.isArray(step.effects)) {
				problems.push(`${at}: an inGame step needs a list of effects`);
				continue;
			}
			try {
				for (const problem of validateDefinition(action(...step.effects))) problems.push(`${at}: ${problem}`);
			} catch (error) {
				problems.push(`${at}: effects could not be checked: ${errorText(error)}`);
			}
		}
	}
	for (const field of fieldsIn([input.elimination, loss], /* @__PURE__ */ new Set())) if (!fieldKinds.has(field)) problems.push(`policy reads log field "${field}", which is not declared`);
	for (const node of nodes) {
		const specs = node.scenarioRuleSpecs;
		if (specs === void 0) continue;
		if (!Array.isArray(specs)) {
			problems.push(`node "${String(node.id)}": scenarioRuleSpecs must be a list`);
			continue;
		}
		try {
			const rules = {
				trigger: {
					kind: "constant",
					rules: specs
				},
				effects: []
			};
			for (const problem of validateDefinition(rules)) problems.push(`node "${String(node.id)}" scenarioRuleSpecs: ${problem}`);
		} catch (error) {
			problems.push(`node "${String(node.id)}": scenarioRuleSpecs could not be checked: ${errorText(error)}`);
		}
	}
	return problems;
}
/**
* What the runner would throw on, read off one step ahead of time (the engine's `campaign/log.ts` `combine` and
* `campaign/ops.ts`): a write whose mode its field's type cannot take, a between-games write to a `cardState` field, an
* instruction list naming an id `conditionalInstructions` lacks, and card choices and grants naming cards that do not
* exist.
*/
function writeProblems(step, fieldKinds, conditionalKeys, context) {
	const problems = [];
	const kindOf = (op) => typeof op.field === "string" ? fieldKinds.get(op.field) : void 0;
	const listedIds = (op) => {
		const value = op.value;
		if (kindOf(op) !== "instructionList" || !isObj(value) || value.kind !== "const") return;
		const ids = Array.isArray(value.value) ? value.value : [value.value];
		for (const id of ids) if (typeof id === "string" && !conditionalKeys.has(id)) problems.push(`instruction list "${String(op.field)}" names "${id}", which is not a conditionalInstructions key`);
	};
	for (const op of opsOfKind(step, "setField")) {
		if (kindOf(op) === "cardState") problems.push(`setField writes cardState field "${String(op.field)}", which between-games steps cannot write`);
		listedIds(op);
	}
	for (const op of opsOfKind(step, "addToField")) {
		const kind = kindOf(op);
		if (kind !== void 0 && kind !== "number") problems.push(`addToField needs a number field, "${String(op.field)}" is a ${kind} field`);
	}
	for (const op of opsOfKind(step, "appendToList")) {
		const kind = kindOf(op);
		if (kind !== void 0 && !LIST_KINDS.includes(kind)) problems.push(`appendToList needs a cardList, instructionList or strikeList field, "${String(op.field)}" is ${kind}`);
		listedIds(op);
	}
	for (const op of opsOfKind(step, "strike")) {
		const kind = kindOf(op);
		if (kind !== void 0 && kind !== "strikeList") problems.push(`strike needs a strikeList field, "${String(op.field)}" is a ${kind} field`);
	}
	if (step.kind === "record" && Array.isArray(step.writes)) for (const write of step.writes.filter(isObj)) {
		const kind = kindOf(write);
		if (kind === void 0) continue;
		const name = String(write.field);
		const mode = write.mode;
		if (mode === "add" && kind !== "number") problems.push(`an add write needs a number field, "${name}" is a ${kind} field`);
		else if (mode === "append" && !LIST_KINDS.includes(kind)) problems.push(`an append write needs a list field, "${name}" is a ${kind} field`);
		else if (mode === "strike" && kind !== "strikeList") problems.push(`a strike write needs a strikeList field, "${name}" is a ${kind} field`);
		else if (mode !== "set" && mode !== "add" && mode !== "append" && mode !== "strike") problems.push(`write to "${name}" has an unknown mode "${String(mode)}"`);
		const value = write.value;
		if (kind === "cardState" && !(mode === "set" && isObj(value) && value.kind === "cardStateOf")) problems.push(`cardState field "${name}" can only be set from a cardStateOf query`);
	}
	const grantSlots = /* @__PURE__ */ new Set();
	for (const grant of opsOfKind(step, "grantCard")) {
		for (const slot of opsOfKind(grant.card, "choice")) if (typeof slot.slot === "string") grantSlots.add(slot.slot);
		for (const constant of opsOfKind(grant.card, "const")) if (typeof constant.value === "string" && !context.isCardId(constant.value)) problems.push(`grantCard names card "${constant.value}", which the game does not have`);
	}
	const draws = [...opsOfKind(step, "choose"), ...opsOfKind(step, "random")];
	for (let grew = true; grew;) {
		grew = false;
		for (const draw of draws) {
			if (typeof draw.slot !== "string" || !grantSlots.has(draw.slot)) continue;
			for (const slot of opsOfKind(draw.from, "choice")) if (typeof slot.slot === "string" && !grantSlots.has(slot.slot)) {
				grantSlots.add(slot.slot);
				grew = true;
			}
		}
	}
	for (const draw of draws) {
		const reachesGrant = typeof draw.slot === "string" && grantSlots.has(draw.slot);
		for (const source of opsOfKind(draw.from, "cards")) {
			const ids = Array.isArray(source.cardIds) ? source.cardIds.filter((id) => typeof id === "string") : [];
			for (const id of ids) if ((reachesGrant || LOOKS_LIKE_CARD.test(id)) && !context.isCardId(id)) problems.push(`a cards choice (slot "${String(draw.slot)}") names "${id}", which the game does not have`);
		}
	}
	return problems;
}
// ../cards/src/campaigns/modular-picks.ts
/**
* `modularPickProblem` for a game played inside a campaign: a set the box's `Campaign.prohibited.encounterSetIds` bars
* is never a modular pick there, whatever the scenario would otherwise allow. Shadowland's Black Flower (MC65 p. 5:
* "Cards from the Black Flower modular set are required by some Campaign Instructions, so it cannot be included as a
* modular set in any scenario while playing the campaign") is a modular set of Shadows in the Night and Shadow
* Labyrinth on its own, so a picker that filters by `modularPickProblem` alone offers it; the campaign picker asks
* this. Returns the reason, or null when the set may be picked.
*/
function campaignModularPickProblem(campaign, scenario, setId, encounterSets) {
	if (campaign.prohibited?.encounterSetIds?.some((id) => id === setId)) return `${setId} cannot be a modular set in any scenario while playing the ${campaign.name} campaign`;
	return modularPickProblem(scenario, setId, encounterSets);
}
// ../cards/src/campaigns/index.ts
/** Every campaign this build ships a `CampaignDefinition` for, keyed by `CampaignId`. */
var CAMPAIGNS = {
	trors: TRORS_CAMPAIGN_DEFINITION,
	gmw: GMW_CAMPAIGN_DEFINITION,
	mts: MTS_CAMPAIGN_DEFINITION,
	sm: SM_CAMPAIGN_DEFINITION,
	mut_gen: MUT_GEN_CAMPAIGN_DEFINITION,
	mojo: MOJO_CAMPAIGN_DEFINITION,
	next_evol: NEXT_EVOL_CAMPAIGN_DEFINITION,
	aoa: AOA_CAMPAIGN_DEFINITION,
	aos: AOS_CAMPAIGN_DEFINITION,
	fne: FNE_CAMPAIGN_DEFINITION,
	shadowland: SHADOWLAND_CAMPAIGN_DEFINITION
};
/** A campaign's definition by id, or `undefined` if this build has not shipped one yet (design §9.1's file list). */
var campaignDefinitionOf = (id) => CAMPAIGNS[id];
export { indexById as A, playableStarterDeckSetup as C, holdsAspectCard as D, parseMarvelCdbDeckJsonText as E, splitTitleSuffix as F, MAX_IMPORT_TEXT_LENGTH as I, MAX_MARVELCDB_RESPONSE_LENGTH as L, normalizeName as M, resolveTitleCopies as N, cardMatchesToken as O, splitByQuantityInSet as P, CATALOG_CARD_COUNT as R, playableScenario as S, parseMarvelCdbDeckJson as T, isBaseEncounterSetId as _, campaignInstructionsOf as a, randomCivilWarScenario as b, mojoModularSetPicks as c, AOA_NOT_DEFEATED as d, AOA_OVERSEERS as f, customScenarioProblems as g, customModularSetChoices as h, campaignDefinitionProblems as i, indexByName as j, describeCandidates as k, AOA_DEFEATED as l, communityDecks as m, campaignDefinitionOf as n, opsOfKind as o, AOA_PROTECT_THE_PROFESSOR as p, campaignModularPickProblem as r, cardsOfComposedSets as s, CAMPAIGNS as t, AOA_MISSIONS as u, isBaseScenarioId as v, isNotReadyCard as w, PLAYABLE_DEPS as x, playableScenarioWithCustom as y, CATALOG_REPRINTS as z };
