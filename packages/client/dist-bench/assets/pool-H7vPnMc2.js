import { A as WAVE5_SCENARIOS, Aa as VISION_PACK, At as FNE_PACK, Ba as NEBU_PACK, Bi as MUT_GEN_PACK, Bo as SCW_CYCLE, Bt as HERCULES_PACK, C as WAVE3_STARTER_DECKS, Cn as BP_CYCLE, Co as GMW_CYCLE, Ct as JJ_PACK, D as WAVE4_STARTER_DECKS, Di as PHOENIX_CYCLE, Dr as X23_PACK, Ds as MSM_PACK, Dt as FNE_SCENARIOS, E as WAVE4_SCENARIOS, Er as X23_CYCLE, Es as MSM_CYCLE, Et as FNE_STARTER_DECKS, F as WAVE6_STARTER_DECKS, Fa as WARM_PACK, Fo as TRORS_CYCLE, Ft as WONDER_MAN_PACK, G as WAVE9_ENCOUNTER_SETS, Ga as MTS_CYCLE, Go as QSV_CYCLE, Gr as NEXT_EVOL_CYCLE, Gt as SYNTHEZOID_PACK, H as WAVE8_SCENARIOS, Hs as GOB_PACK, Io as TRORS_PACK, Is as TWC_CYCLE, J as IRON_FIST_STARTER_DECKS, Js as CORE_ENCOUNTER_SETS, K as WAVE9_SCENARIOS, Ka as MTS_PACK, Ki as SPDR_CYCLE, Ko as QSV_PACK, Kr as NEXT_EVOL_PACK, Ks as CORE_STARTER_DECKS, L as WAVE7_ENCOUNTER_SETS, Li as MUT_GEN_SCENARIOS, Ln as AOS_CYCLE, Ls as TWC_PACK, Mr as ANGEL_CYCLE, Ms as CAP_PACK, N as WAVE6_ENCOUNTER_SETS, Ni as CYCLOPS_CYCLE, Nr as ANGEL_PACK, Oi as PHOENIX_PACK, Oo as TOAFK_CYCLE, Pa as WARM_CYCLE, Pc as trait, Pi as CYCLOPS_PACK, Pt as WONDER_MAN_CYCLE, Q as IRON_FIST_PACK, Qi as SPIDERHAM_PACK, Qr as ROGUE_PACK, R as WAVE7_SCENARIOS, Rn as AOS_PACK, Rr as PSYLOCKE_CYCLE, S as WAVE3_SCENARIOS, Si as WOLV_PACK, Ss as THOR_PACK, St as JJ_CYCLE, T as WAVE4_ENCOUNTER_SETS, Ta as HOOD_PACK, U as WAVE8_STARTER_DECKS, Un as MAGNETO_CYCLE, V as WAVE8_ENCOUNTER_SETS, Vo as SCW_PACK, Vs as GOB_CYCLE, Wn as MAGNETO_PACK, Ws as poolVersionOf, Wt as SYNTHEZOID_CYCLE, Xa as RON_CYCLE, Xn as NCRAWLER_PACK, Xo as WSP_CYCLE, Xs as CORE_PACK, Xt as CW_CYCLE, Yn as NCRAWLER_CYCLE, Ys as CORE_CYCLE, Z as IRON_FIST_CYCLE, Za as RON_PACK, Zi as SPIDERHAM_CYCLE, Zo as WSP_PACK, Zr as ROGUE_CYCLE, Zt as CW_PACK, _ as WAVE2_ENCOUNTER_SETS, _o as STLD_PACK, _s as BKW_PACK, _t as LUKE_CAGE_PACK, a as WAVE10_ENCOUNTER_SETS, ba as VALK_PACK, br as DEADPOOL_CYCLE, ca as NOVA_PACK, cn as WINTER_CYCLE, cr as ICEMAN_PACK, ct as SHADOWLAND_SCENARIOS, do as GAM_CYCLE, ds as DRS_CYCLE, dt as SHADOWLAND_PACK, et as ELEKTRA_STARTER_DECKS, fo as GAM_PACK, fs as DRS_PACK, gi as STORM_PACK, go as STLD_CYCLE, gs as BKW_CYCLE, gt as LUKE_CAGE_CYCLE, h as WAVE1_STARTER_DECKS, ha as SM_PACK, hi as STORM_CYCLE, hr as AOA_PACK, ii as GAMBIT_PACK, it as ELEKTRA_PACK, j as WAVE5_STARTER_DECKS, js as CAP_CYCLE, k as WAVE5_ENCOUNTER_SETS, ka as VISION_CYCLE, ko as TOAFK_PACK, kt as FNE_CYCLE, l as WAVE11_ENCOUNTER_SETS, li as MOJO_CYCLE, ln as WINTER_PACK, m as WAVE1_SCENARIOS, ma as SM_CYCLE, mn as FALCON_PACK, mr as AOA_CYCLE, na as IRONHEART_CYCLE, nn as TT_CYCLE, no as VNM_PACK, nr as JUBILEE_PACK, ns as ANT_PACK, o as WAVE10_SCENARIOS, oo as DRAX_CYCLE, os as HLK_CYCLE, p as WAVE1_ENCOUNTER_SETS, pn as FALCON_CYCLE, pt as LUKE_CAGE_STARTER_DECKS, q as WAVE9_STARTER_DECKS, qi as SPDR_PACK, qs as CORE_SCENARIOS, r as PLAYABLE_CARDS, ra as IRONHEART_PACK, ri as GAMBIT_CYCLE, rn as TT_PACK, rt as ELEKTRA_CYCLE, s as WAVE10_STARTER_DECKS, sa as NOVA_CYCLE, si as MOJO_SCENARIOS, so as DRAX_PACK, sr as ICEMAN_CYCLE, ss as HLK_PACK, to as VNM_CYCLE, tr as JUBILEE_CYCLE, ts as ANT_CYCLE, ui as MOJO_PACK, ut as SHADOWLAND_CYCLE, v as WAVE2_SCENARIOS, vn as SILK_CYCLE, wa as HOOD_CYCLE, wn as BP_PACK, wo as GMW_PACK, x as WAVE3_ENCOUNTER_SETS, xi as WOLV_CYCLE, xr as DEADPOOL_PACK, xs as THOR_CYCLE, y as WAVE2_STARTER_DECKS, ya as VALK_CYCLE, yn as SILK_PACK, yt as JJ_STARTER_DECKS, z as WAVE7_STARTER_DECKS, za as NEBU_CYCLE, zi as MUT_GEN_CYCLE, zr as PSYLOCKE_PACK, zt as HERCULES_CYCLE } from "./src-CjKF1qqL.js";
import { S as playableScenario, h as customModularSetChoices, x as PLAYABLE_DEPS, y as playableScenarioWithCustom } from "./src-DScCXzM6.js";
import { b as UNSCRIPTED_ENCOUNTER_SET_IDS, u as PLAYABLE_SCENARIO_RECORDS } from "./setup-B2CYFpGG.js";
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
// src/packs/custom-content-prefs.ts
var CUSTOM_PLACEMENT_VALUES = [
	"bottom",
	"top",
	"mixed"
];
var prefs = {
	placement: "bottom",
	unlocked: true
};
function customContentPrefsNow() {
	return prefs;
}
/** Sets them; true when anything changed. */
function setCustomContentPrefs(next) {
	if (next.placement === prefs.placement && next.unlocked === prefs.unlocked) return false;
	prefs = {
		placement: next.placement,
		unlocked: next.unlocked
	};
	return true;
}
// ../content/src/schema/house-rules.ts
/**
* Which face of an official card a printed face code names: a card's own code is its front (a hero identity's hero
* face), and the `b` sibling of a hero identity whose code ends in `a` is its alter-ego face (`14001b` is Pietro
* Maximoff, the back of `14001a`). Undefined when the code names no card in `cardsById`, or a face this module does not
* change (a double-sided card's flip side, a three-sided identity's inside form).
*/
function officialFaceOfCode(code, cardsById) {
	const own = cardsById.get(code);
	if (own) return "traits" in own || own.type === "hero_identity" ? {
		card: own,
		side: "front"
	} : void 0;
	if (!code.endsWith("b")) return void 0;
	const front = cardsById.get(`${code.slice(0, -1)}a`);
	return front?.type === "hero_identity" ? {
		card: front,
		side: "alterEgo"
	} : void 0;
}
/** `printed` plus each of `added` it lacks, in order (traits compare in their normalized ALL CAPS form). */
var withTraits = (printed, added) => {
	const out = [...printed];
	for (const name of added) {
		const normalized = trait(name);
		if (!out.includes(normalized)) out.push(normalized);
	}
	return out;
};
/**
* `cards` with each addition's traits added to the face its code names (`officialFaceOfCode`). Additions only: a trait
* the face already has is not doubled, and nothing is ever removed. An addition whose code names no card here is
* ignored (the pack's validation refuses one against the base game). Returns `cards` itself when nothing changes, so a
* caller's cache keyed on the array stays valid.
*/
function applyTraitAdditions(cards, additions) {
	if (additions.length === 0) return cards;
	const byId = new Map(cards.map((card) => [card.id, card]));
	const changed = /* @__PURE__ */ new Map();
	for (const addition of additions) {
		const found = officialFaceOfCode(addition.code, byId);
		if (!found) continue;
		const card = changed.get(found.card.id) ?? found.card;
		let next;
		if (card.type === "hero_identity") next = found.side === "alterEgo" ? {
			...card,
			alterEgo: {
				...card.alterEgo,
				traits: withTraits(card.alterEgo.traits, addition.traits)
			}
		} : {
			...card,
			hero: {
				...card.hero,
				traits: withTraits(card.hero.traits, addition.traits)
			}
		};
		else if ("traits" in card) next = {
			...card,
			traits: withTraits(card.traits, addition.traits)
		};
		else continue;
		changed.set(card.id, next);
	}
	if (changed.size === 0) return cards;
	return cards.map((card) => changed.get(card.id) ?? card);
}
var PICTURE_STEM = /\/([0-9]{5}[a-z]?)\.(?:png|jpe?g|webp)$/;
var BY_PICTURE = /* @__PURE__ */ new WeakMap();
/**
* The official card each printed picture code belongs to: its own id, and the stem of every scan its record points at
* (`/bundles/cards/16107b.png` is a main scheme's stage 2B, `01001b` an alter-ego). A house rule's rebuilt face is
* filed under one of these. Cached per `cards` array.
*/
function officialCardsByPictureCode(cards) {
	let found = BY_PICTURE.get(cards);
	if (found) return found;
	const map = /* @__PURE__ */ new Map();
	for (const card of cards) map.set(card.id, card);
	for (const card of cards) {
		const visit = (node) => {
			if (typeof node === "string") {
				const match = PICTURE_STEM.exec(node);
				if (match && !map.has(match[1])) map.set(match[1], card);
			} else if (Array.isArray(node)) for (const item of node) visit(item);
			else if (typeof node === "object" && node !== null) for (const value of Object.values(node)) visit(value);
		};
		visit(card);
	}
	found = map;
	BY_PICTURE.set(cards, found);
	return found;
}
/**
* The picture codes a `balanced` mode pack (GMW Fixes) may rebuild: the Balanced campaign cards, which are the scans of
* the client's `art/balanced-scans.ts` (a test there checks the two agree) plus 16107a, the fixed scheme's stage whose
* text is unchanged. A mode pack shows no other face.
*/
var BALANCED_FACE_CODES = /* @__PURE__ */ new Set([
	"16070",
	"16071",
	"16072",
	"16073a",
	"16073b",
	"16093",
	"16106a",
	"16106b",
	"16107a",
	"16107b",
	"16142"
]);
/**
* Whether a house rule may show a rebuilt face for picture `code`: a trait addition's own face (`code` is a listed
* addition, a hero identity's alter-ego `b` included), or, for `enablesMode: "balanced"`, a Balanced campaign card.
* Any other official card keeps its printed face.
*/
function houseRuleMayRebuild(rule, code) {
	if (rule.traitAdditions?.some((addition) => addition.code === code)) return true;
	return rule.enablesMode === "balanced" && BALANCED_FACE_CODES.has(code);
}
// ../mod-sdk/src/game.ts
/**
* The engine's deps with a pack's abilities added: what the client does when it wires an installed pack into a game
* (docs/custom-content-packs.md §7.4), and what a pack's own tests do. A pack ability that shadows one the deps already
* have is an error (`validatePack` rejects it too), never a silent override.
*/
function gameDepsWithPack(base, pack) {
	for (const id of Object.keys(pack.abilities)) if (Object.hasOwn(base.abilities, id)) throw new Error(`pack ability ${id} is already defined by the base game`);
	return {
		...base,
		abilities: {
			...base.abilities,
			...pack.abilities
		}
	};
}
/** The card pool with a pack's cards added, for `GameSetupConfig.cards` / `coreScenario`'s `cardPool`. */
function cardPoolWithPack(pool, pack) {
	const known = new Set(pool.map((card) => card.id));
	for (const card of pack.cards) if (known.has(card.id)) throw new Error(`pack card ${card.id} is already in the pool`);
	return [...pool, ...pack.cards];
}
/** The pack's scenario records (validated by `validatePack`), for a scenario picker. */
function packScenarioRecords(packs) {
	return packs.flatMap((pack) => pack.scenarios ?? []);
}
/** The pack's encounter set records: display names for its sets, and the choices for a modular pick. */
function packEncounterSetRecords(packs) {
	return packs.flatMap((pack) => pack.encounterSets ?? []);
}
/** The cards, encounter sets and scenarios of `packs`, as the cards package's custom-content seam takes them. */
function customContentOfPacks(packs) {
	return {
		cards: packs.flatMap((pack) => pack.cards),
		encounterSets: packEncounterSetRecords(packs),
		scenarios: packScenarioRecords(packs)
	};
}
/**
* The pack encounter sets that may be a modular pick at `scenario` (a base scenario record or a pack's), by the same
* rules a base modular set follows: not the scenario's own set, a nemesis set, a Standard or Expert set, or one that
* holds another scenario's villain.
*/
function packModularSetChoices(scenario, packs) {
	return customModularSetChoices(scenario, customContentOfPacks(packs));
}
/**
* The setup config for a game at `scenarioId`, a base scenario or one of `packs`', with the packs' cards in the card
* pool and their modular sets allowed among `options.modularSetIds` (mixed with base ones). Run it with
* `gameDepsWithPacks(PLAYABLE_DEPS, packs)`. Seats may be a base precon (`{ starterDeckId }`) or a pack hero's explicit
* identity and deck. Throws a sentence for a choice the scenario does not allow.
*/
function scenarioWithPacks(scenarioId, options, packs) {
	return playableScenarioWithCustom(scenarioId, options, customContentOfPacks(packs));
}
/**
* The pack's campaign records (`PackCampaign`, validated by `validatePack`; docs/custom-content-packs.md §11.10), for a
* campaign picker: the display fields, the content record (`record.scenarioIds`, `record.campaignSetIds`), the optional
* story and cover art, and the engine definition. A client lists them beside the base boxes and plays one through the
* same campaign service, with `packCampaignDefinitionOf` as its `definitionOf`.
*/
function packCampaignRecords(packs) {
	return packs.flatMap((pack) => pack.campaigns ?? []);
}
/** The engine definition of the pack campaign with this id, or `undefined` (the base game's boxes are not looked up here). */
function packCampaignDefinitionOf(packs, campaignId) {
	return packCampaignRecords(packs).find((campaign) => campaign.id === campaignId)?.definition;
}
/**
* What the campaign runner reads besides the log (`resolveBetweenGames`, `applyCampaignResult`): the card pool a choice
* draws from, here `pool` (the client's base pool) with the packs' cards added. Pack campaigns have no numbered
* per-seat sets, so `perSeatSetIds` is absent.
*/
function campaignDepsWithPacks(pool, packs) {
	return { pool: cardPoolWithPacks(pool, packs) };
}
/** `cardPoolWithPack` for several packs. */
function cardPoolWithPacks(pool, packs) {
	return packs.reduce((all, pack) => cardPoolWithPack(all, pack), pool);
}
// src/packs/pack-runtime.ts
/**
* What an installed pack becomes at run time (docs/custom-content-packs.md §7.4): one plain-data `PackRuntime` (cards,
* abilities and precon decks, all JSON), and the pure functions that merge a list of them into the card pool, the
* engine's deps and a game's seats. No store, no worker and no DOM here, so the engine worker, the loader and the tests
* all use the same code. Validation (`pack-load.ts`) stays out of this file so the engine worker does not bundle it.
*/
/** Whether a pack is a house rule (changes official cards, adds none). */
var isHouseRulePack = (pack) => pack.houseRule !== void 0;
/** The loaded house rules a game's setup can switch on per game: the ones that add traits (not those enabling a mode). */
function setupHouseRules(packs) {
	return packs.filter((pack) => (pack.houseRule?.traitAdditions?.length ?? 0) > 0 && !pack.houseRule?.enablesMode);
}
/** The loaded pack whose house rule enables `mode` (`balanced`: the GMW Fixes pack), if one is installed and loaded. */
function packEnablingMode(packs, mode) {
	return packs.find((pack) => pack.houseRule?.enablesMode === mode);
}
/**
* `base` with every pack's cards added, then every house rule's trait additions applied (§11.11: the engine reads an
* added trait as a printed one). Throws if a pack card is already in the pool. `houseRules: false` leaves the house
* rules out: the app's browsing pool (`currentPool`) shows the cards as printed, and only a game that switched a rule
* on carries it.
*/
function poolWithPacks(base, packs, houseRules = true) {
	const pool = packs.reduce((all, pack) => cardPoolWithPack(all, pack), base);
	if (!houseRules) return pool;
	return packs.reduce((all, pack) => applyTraitAdditions(all, pack.houseRule?.traitAdditions ?? []), pool);
}
/** `base` with every pack's abilities added; throws if a pack ability shadows one the game already has. */
function depsWithPacks(base, packs) {
	return packs.reduce((deps, pack) => gameDepsWithPack(deps, pack), base);
}
/** Every pack precon, by deck id. The first pack to name an id wins; `loadActivePacks` refuses a second one. */
function packDecks(packs) {
	const decks = /* @__PURE__ */ new Map();
	for (const pack of packs) for (const deck of pack.decks) if (!decks.has(deck.id)) decks.set(deck.id, deck);
	return decks;
}
/**
* Seats with a pack precon's id turned into the deck it names (`@mc/cards`' scenario builders only know the base game's
* starter decks); every other seat is untouched. `deckId` keeps the precon as the seat's attribution key. A base game
* starter deck always wins: an id in `baseDeckIds` is never taken from a pack, so a pack cannot swap what a base precon deals.
*/
function seatsWithPackDecks(players, packs, baseDeckIds = /* @__PURE__ */ new Set()) {
	const decks = packDecks(packs);
	return players.map((seat) => {
		if (!("starterDeckId" in seat) || baseDeckIds.has(seat.starterDeckId)) return seat;
		const deck = decks.get(seat.starterDeckId);
		if (!deck) return seat;
		return {
			identityCardId: deck.identityCardId,
			aspects: deck.aspects,
			deck: deck.cards.flatMap(({ cardId, quantity }) => Array.from({ length: quantity }, () => cardId)),
			deckId: seat.starterDeckId
		};
	});
}
/** The loaded packs that own a scenario id or any of the encounter set ids: how a game that picks one carries its pack. */
function packsOwningContent(scenarioId, setIds, packs) {
	const wanted = new Set(setIds);
	return packs.filter((pack) => (pack.scenarios ?? []).some((scenario) => scenario.id === scenarioId) || (pack.encounterSets ?? []).some((set) => wanted.has(set.id)));
}
/** The packs a set of seats draws on: a pack's precon, its hero identity, or any of its cards in a built deck. */
function packsUsedBySeats(players, packs) {
	return packs.filter((pack) => {
		const codes = new Set(pack.cards.map((card) => card.id));
		const decks = new Set(pack.decks.map((deck) => deck.id));
		return players.some((seat) => "starterDeckId" in seat ? decks.has(seat.starterDeckId) : codes.has(seat.identityCardId) || seat.deck.some((code) => codes.has(code)));
	});
}
/** `used` plus every pack they need, transitively, in `loaded`'s order (a pack's requirements load before it). */
function withRequiredPacks(used, loaded) {
	const wanted = new Set(used.map((pack) => pack.id));
	const byId = new Map(loaded.map((pack) => [pack.id, pack]));
	for (const queue = [...wanted]; queue.length > 0;) for (const id of byId.get(queue.pop())?.requires ?? []) if (!wanted.has(id) && byId.has(id)) {
		wanted.add(id);
		queue.push(id);
	}
	return loaded.filter((pack) => wanted.has(pack.id));
}
// src/packs/custom-placement.ts
/** The shelf every custom pack shares when it is not mixed in. */
var CUSTOM_SHELF_ID = "custom-packs";
var CUSTOM_SHELF_NAME = "Custom packs";
/**
* `official` (one entry per official pack, with its wave) plus an entry for each code of each custom pack: on a shared
* "Custom packs" shelf after the last wave ("bottom") or before the first ("top"), or ("mixed") on the shelf of the wave
* the pack names, after that wave's own packs. A pack mixed in that names no wave, or one the game does not know, goes
* on the bottom shelf.
*/
function placeHeroShelfPacks(official, packs, placement) {
	if (packs.length === 0) return official;
	const orders = official.map((pack) => pack.cycleOrder);
	const last = Math.max(0, ...orders) + 1;
	const first = Math.min(0, ...orders) - 1;
	const ownShelf = (code) => ({
		code,
		cycleId: CUSTOM_SHELF_ID,
		cycleName: CUSTOM_SHELF_NAME,
		cycleOrder: placement === "top" ? first : last
	});
	return [...official, ...packs.flatMap((pack) => {
		const wave = placement === "mixed" && pack.wave ? official.find((one) => one.cycleId === pack.wave) : void 0;
		return [.../* @__PURE__ */ new Set([pack.id, ...pack.codes])].map((code) => wave ? {
			code,
			cycleId: wave.cycleId,
			cycleName: wave.cycleName,
			cycleOrder: wave.cycleOrder,
			releaseDate: "9999"
		} : ownShelf(code));
	})];
}
/**
* The scenario list's shelves, in order, and which shelf a pack scenario goes on. Scenario shelves are per official
* product: a pack's scenario mixed in goes on the last product of the wave it names; otherwise on "Custom packs", first
* or last.
*/
function placeScenarioShelves(officialPacks, placement) {
	const codes = officialPacks.map((pack) => pack.code);
	const order = placement === "top" ? [CUSTOM_SHELF_ID, ...codes] : [...codes, CUSTOM_SHELF_ID];
	const lastOfWave = /* @__PURE__ */ new Map();
	for (const pack of officialPacks) lastOfWave.set(pack.cycleId, pack.code);
	return {
		order,
		shelfOf: (wave) => placement === "mixed" && wave ? lastOfWave.get(wave) ?? "custom-packs" : CUSTOM_SHELF_ID
	};
}
// src/content/pool-cards.ts
/**
* The app pool's card list, on its own.
*
* `pool.ts` is the one place the app's pool is defined, but it also pulls in
* `@mc/cards` (the whole ability registry and, through it, the engine). The
* build needs only *which cards exist* to decide which scans to bundle
* (`vite-card-art.ts`), so the list lives here and `pool.ts` re-exports it:
* still one definition, importable without the rules engine.
*/
/** Every card the app knows about: Core, wave 1, cycle 1, cycle 2 and cycle 3. */
var POOL_CARDS = PLAYABLE_CARDS;
// src/content/pool.ts
/**
* The one card pool this app runs: Core, wave 1 and cycles 1 to 10's shipped-so-far packs (cycle 10: the Civil War box and the Wonder Man and Hercules packs)
* (PLAN.md Phase 7). Every scene, the deck screens and the engine worker read the app's pool from here
* — never from `@mc/content`'s `CORE_*` exports or `@mc/cards`' `CORE_DEPS`
* directly — so the client can only ever run one pool at a time and adding a
* later wave is a one-file change.
*
* `playableScenario` is the app's scenario builder: it hands a scenario to
* its own wave's builder (Core's, wave 1's, cycle 1's, cycle 2's, cycle 3's or cycle 4's) and widens the game's
* card pool to every playable card, so any deck can sit at any scenario.
*/
/** Every card in `POOL_CARDS`, by id — the one lookup every setup screen needs (a scenario's villain/main scheme, a deck's identity, a seat's hero). Built once, from the pool alone, so no screen keeps its own copy. */
var CARDS_BY_ID = new Map(POOL_CARDS.map((card) => [card.id, card]));
/** Every encounter set the app's pool knows (Core's plus every wave 1 and cycle 1 pack's), for a screen that names one (a scenario's own sets, a modular set picker, an encounter deck preview). `WAVE1_ENCOUNTER_SETS` and `WAVE2_ENCOUNTER_SETS` deliberately exclude Core's own sets (`@mc/content`'s own doc comment), so all three are combined here. */
var POOL_ENCOUNTER_SETS = [
	...CORE_ENCOUNTER_SETS,
	...WAVE1_ENCOUNTER_SETS,
	...WAVE2_ENCOUNTER_SETS,
	...WAVE3_ENCOUNTER_SETS,
	...WAVE4_ENCOUNTER_SETS,
	...WAVE5_ENCOUNTER_SETS,
	...WAVE6_ENCOUNTER_SETS,
	...WAVE7_ENCOUNTER_SETS,
	...WAVE8_ENCOUNTER_SETS,
	...WAVE9_ENCOUNTER_SETS.filter((set) => !UNSCRIPTED_ENCOUNTER_SET_IDS.has(set.id)),
	...WAVE10_ENCOUNTER_SETS.filter((set) => !UNSCRIPTED_ENCOUNTER_SET_IDS.has(set.id)),
	...WAVE11_ENCOUNTER_SETS.filter((set) => !UNSCRIPTED_ENCOUNTER_SET_IDS.has(set.id))
];
/**
* The five Core modular encounter sets a table setup may pick between
* (docs/phase4-screen-gaps.md §5): every other Core encounter set is a
* villain's own set, a nemesis set, or a difficulty set (Standard/Expert), not
* a modular a scenario picks at setup. Wave 1's own scenarios (Green Goblin's
* Risky Business/Mutagen Formula) each recommend a set of their own
* ("power_drain", "goblin_gimmicks") that isn't one of these five — those stay
* pickable too, via `view/modular-sets.ts`'s `modularSetCandidatesFor`, which
* adds a scenario's own recommended set(s) to this fixed list rather than
* replacing it.
*/
var CORE_MODULAR_SET_IDS = [
	"bomb_scare",
	"masters_of_evil",
	"under_attack",
	"legions_of_hydra",
	"the_doomsday_chair"
];
/** Every ability script for `POOL_CARDS` (Core's own scripts included — every wave's registry starts from `CORE_ABILITIES`). */
var POOL_DEPS = PLAYABLE_DEPS;
var BASE_VIEW = {
	packs: [],
	cards: POOL_CARDS,
	cardsById: CARDS_BY_ID,
	deps: POOL_DEPS
};
var view = BASE_VIEW;
/**
* The pool and deps with `packs` added (the base ones, untouched, for none). Throws if a pack shadows a base card or
* ability. A game's view (`poolViewOfPacks`) applies its house rules' trait additions; the app's browsing view
* (`currentPool`) passes `houseRules: false`, so installing a house rule never changes a card outside a game that has it on.
*/
function poolViewWithPacks(packs, houseRules = true) {
	if (packs.length === 0) return BASE_VIEW;
	const cards = poolWithPacks(POOL_CARDS, packs, houseRules);
	return {
		packs,
		cards,
		cardsById: new Map(cards.map((card) => [card.id, card])),
		deps: depsWithPacks(POOL_DEPS, packs)
	};
}
var VIEWS = /* @__PURE__ */ new WeakMap();
/**
* `poolViewWithPacks` cached per `packs` array, so the engine worker and the main thread's game scenes build a game's merged
* pool and deps once, not per command or per frame. The one derivation both sides use for an existing game.
*/
function poolViewOfPacks(packs) {
	if (!packs || packs.length === 0) return BASE_VIEW;
	let view = VIEWS.get(packs);
	if (!view) {
		view = poolViewWithPacks(packs);
		VIEWS.set(packs, view);
	}
	return view;
}
/**
* The pool the app runs right now: `POOL_CARDS` plus the cards of every installed pack that loaded
* (`packs/active-packs.ts`), or `POOL_CARDS` itself when none did. The deck builder, pickers and anything that names a
* card read this, not `POOL_CARDS`, wherever a pack's card could appear. Cached until the loaded packs change.
*/
function currentPool() {
	return currentPoolView().cards;
}
/** `currentPool()` by card id. */
function currentCardsById() {
	return currentPoolView().cardsById;
}
/** The engine deps for `currentPool()`, with every loaded pack's abilities merged in. */
function currentDeps() {
	return currentPoolView().deps;
}
/** `POOL_VERSION`, plus every loaded pack's id and version: what a cache of anything derived from `currentPool()` is keyed by. */
function currentPoolKey() {
	const packs = loadedPacks();
	return packs.length === 0 ? POOL_VERSION : `${POOL_VERSION}+${packs.map((pack) => `${pack.id}@${pack.version}`).join(",")}`;
}
var STARTER_VIEWS = /* @__PURE__ */ new WeakMap();
/**
* Every precon the app offers right now: `POOL_STARTER_DECKS` plus the precons of every loaded pack (a pack deck never
* takes a base deck's id, `active-packs.ts`), or `POOL_STARTER_DECKS` itself when no pack is loaded. The same array until
* the loaded packs change, so what is cached against it stays valid.
*/
function currentStarterDecks() {
	const packs = loadedPacks();
	if (packs.length === 0) return POOL_STARTER_DECKS;
	let decks = STARTER_VIEWS.get(packs);
	if (!decks) {
		decks = [...POOL_STARTER_DECKS, ...packs.flatMap((pack) => pack.decks)];
		STARTER_VIEWS.set(packs, decks);
	}
	return decks;
}
var SHELF_VIEWS = /* @__PURE__ */ new WeakMap();
/**
* `POOL_HERO_SHELF_PACKS` plus one entry per loaded pack's code, where the player's custom content placement puts it
* (`packs/custom-placement.ts`): on the shared "Custom packs" shelf after the last wave or before the first, or beside
* the wave the pack names. A pack hero's precon so lands on a shelf instead of being dropped as a pack the roster does
* not know.
*/
function currentHeroShelfPacks(placement = customContentPrefsNow().placement) {
	const packs = loadedPacks();
	if (packs.length === 0) return POOL_HERO_SHELF_PACKS;
	let views = SHELF_VIEWS.get(packs);
	if (!views) {
		views = /* @__PURE__ */ new Map();
		SHELF_VIEWS.set(packs, views);
	}
	let shelf = views.get(placement);
	if (!shelf) {
		shelf = placeHeroShelfPacks(POOL_HERO_SHELF_PACKS, packs.filter((pack) => !isHouseRulePack(pack)).map((pack) => ({
			id: pack.id,
			codes: pack.decks.map((deck) => deck.packCode),
			...pack.wave ? { wave: pack.wave } : {}
		})), placement);
		views.set(placement, shelf);
	}
	return shelf;
}
var SCENARIO_VIEWS = /* @__PURE__ */ new WeakMap();
var SET_VIEWS = /* @__PURE__ */ new WeakMap();
/**
* `POOL_SCENARIOS` plus the scenarios of every loaded pack (`packScenarioRecords`), or `POOL_SCENARIOS` itself when no pack
* brings one. The same array until the loaded packs change. The scenario picker reads this (a game in progress reads
* `game-deps.ts`'s `gameScenarios()`, from its own packs); the base game's own tables (achievements, unlocks, stats) keep `POOL_SCENARIOS`.
*/
function currentScenarios() {
	const packs = loadedPacks();
	const own = packScenarioRecords(packs);
	if (own.length === 0) return POOL_SCENARIOS;
	let scenarios = SCENARIO_VIEWS.get(packs);
	if (!scenarios) {
		scenarios = [...POOL_SCENARIOS, ...own];
		SCENARIO_VIEWS.set(packs, scenarios);
	}
	return scenarios;
}
/** `POOL_ENCOUNTER_SETS` plus every loaded pack's encounter sets (names for its sets, and the pack's modular picks). */
function currentEncounterSets() {
	const packs = loadedPacks();
	const own = packEncounterSetRecords(packs);
	if (own.length === 0) return POOL_ENCOUNTER_SETS;
	let sets = SET_VIEWS.get(packs);
	if (!sets) {
		sets = [...POOL_ENCOUNTER_SETS, ...own];
		SET_VIEWS.set(packs, sets);
	}
	return sets;
}
/** Whether `scenarioId` is one a loaded pack brings (not a base game scenario). */
function isPackScenario(scenarioId) {
	return packScenarioRecords(loadedPacks()).some((scenario) => scenario.id === scenarioId);
}
/** Whether `setId` is an encounter set a loaded pack brings. */
function isPackEncounterSet(setId) {
	return packEncounterSetRecords(loadedPacks()).some((set) => set.id === setId);
}
function currentPoolView() {
	const packs = loadedPacks();
	if (view.packs !== packs && !(packs.length === 0 && view === BASE_VIEW)) {
		try {
			view = poolViewWithPacks(packs, false);
		} catch {
			view = BASE_VIEW;
		}
		view = {
			...view,
			packs
		};
	}
	return view;
}
/** Every scenario, Core first (Rhino, Klaw, Ultron), then wave 1 (Risky Business, Mutagen Formula, Breakout), then cycle 1 (The Rise of Red Skull's five, and Kang), then cycle 2 (The Galaxy's Most Wanted's five), then cycle 3 (The Mad Titan's Shadow's five, and The Hood). */
var POOL_SCENARIOS = [
	...CORE_SCENARIOS,
	...WAVE1_SCENARIOS,
	...WAVE2_SCENARIOS,
	...WAVE3_SCENARIOS,
	...WAVE4_SCENARIOS,
	...WAVE5_SCENARIOS,
	...MUT_GEN_SCENARIOS,
	...MOJO_SCENARIOS,
	...WAVE7_SCENARIOS,
	...WAVE8_SCENARIOS,
	...PLAYABLE_SCENARIO_RECORDS.filter((scenario) => WAVE9_SCENARIOS.some((s) => s.id === scenario.id)),
	...PLAYABLE_SCENARIO_RECORDS.filter((scenario) => WAVE10_SCENARIOS.some((s) => s.id === scenario.id)),
	...FNE_SCENARIOS,
	...SHADOWLAND_SCENARIOS
];
/** Every starter deck, Core's six precons first, then the six wave 1 hero packs', then cycle 1's six, then cycle 2's six (Groot, Rocket Raccoon, Star-Lord, Gamora, Drax, Venom), then cycle 3's six (Spectrum, Adam Warlock, Nebula, War Machine, Vision, Valkyrie). */
var POOL_STARTER_DECKS = [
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
	...FNE_STARTER_DECKS,
	...JJ_STARTER_DECKS,
	...LUKE_CAGE_STARTER_DECKS,
	...ELEKTRA_STARTER_DECKS,
	...IRON_FIST_STARTER_DECKS
];
/**
* This build's pool version — bumps whenever `POOL_CARDS` changes shape, which retires an older save/deck against it.
* It is a hash of the card data (`poolVersionOf`), not a hand-kept number: wave 9 (cycle 9: `aos`, `bp`, `silk`, `falcon`,
* `winter`, `tt`) moved it once, when its cards joined `PLAYABLE_CARDS`. Trickster Takeover's scripts landing later on
* this unreleased branch changes no card data, so it needs no second bump; un-gating its sets (`playable/unscripted.ts`)
* never touches the pool either.
*/
var POOL_VERSION = poolVersionOf(POOL_CARDS);
/**
* Every physical product's own display name, by `Pack.code` (`Scenario.packCode`) — Core, all eight wave 1
* packs and all six cycle 1 packs, not only the ones that define a scenario today, so a Title row naming a future scenario pack's own product
* doesn't need this list touched again. `@mc/content` has no aggregated "every pack" export yet (PLAN.md Phase 7:
* each pack module exports its own `*_PACK` constant), so this is that aggregate, scoped to what the app's pool
* actually knows.
*/
var POOL_PACKS = [
	CORE_PACK,
	GOB_PACK,
	TWC_PACK,
	CAP_PACK,
	MSM_PACK,
	THOR_PACK,
	BKW_PACK,
	DRS_PACK,
	HLK_PACK,
	TRORS_PACK,
	TOAFK_PACK,
	ANT_PACK,
	WSP_PACK,
	QSV_PACK,
	SCW_PACK,
	GMW_PACK,
	STLD_PACK,
	GAM_PACK,
	DRAX_PACK,
	VNM_PACK,
	RON_PACK,
	MTS_PACK,
	NEBU_PACK,
	WARM_PACK,
	VISION_PACK,
	HOOD_PACK,
	VALK_PACK,
	SM_PACK,
	NOVA_PACK,
	IRONHEART_PACK,
	SPIDERHAM_PACK,
	SPDR_PACK,
	MUT_GEN_PACK,
	CYCLOPS_PACK,
	PHOENIX_PACK,
	WOLV_PACK,
	STORM_PACK,
	MOJO_PACK,
	GAMBIT_PACK,
	ROGUE_PACK,
	NEXT_EVOL_PACK,
	PSYLOCKE_PACK,
	ANGEL_PACK,
	X23_PACK,
	DEADPOOL_PACK,
	AOA_PACK,
	ICEMAN_PACK,
	JUBILEE_PACK,
	NCRAWLER_PACK,
	MAGNETO_PACK,
	AOS_PACK,
	BP_PACK,
	SILK_PACK,
	FALCON_PACK,
	WINTER_PACK,
	TT_PACK,
	CW_PACK,
	SYNTHEZOID_PACK,
	WONDER_MAN_PACK,
	HERCULES_PACK,
	FNE_PACK,
	JJ_PACK,
	LUKE_CAGE_PACK,
	ELEKTRA_PACK,
	IRON_FIST_PACK,
	SHADOWLAND_PACK
];
/** A pack's own display name ("The Wrecking Crew") by its code ("twc"), falling back to the code itself if the pool ever names one this list doesn't have. */
function packNameOf(code) {
	return POOL_PACKS.find((pack) => pack.code === code)?.name ?? loadedPacks().find((pack) => pack.id === code)?.name ?? code;
}
/**
* `POOL_PACKS`, reshaped into what `view/roster-shelves.ts`'s `cycleShelvesOf` needs to group the hero roster into
* one shelf per release wave instead of one per pack (the "Take your seats" screen, docs/phase4-screen-gaps.md
* §3 W2b superseded by the maintainer's 2026-09-23 call): each pack's own `cycleId`/`Cycle.order`/`releaseDate`,
* nothing hand-curated per hero or pack name.
*/
var POOL_HERO_SHELF_PACKS = [
	[CORE_PACK, CORE_CYCLE],
	[GOB_PACK, GOB_CYCLE],
	[TWC_PACK, TWC_CYCLE],
	[CAP_PACK, CAP_CYCLE],
	[MSM_PACK, MSM_CYCLE],
	[THOR_PACK, THOR_CYCLE],
	[BKW_PACK, BKW_CYCLE],
	[DRS_PACK, DRS_CYCLE],
	[HLK_PACK, HLK_CYCLE],
	[TRORS_PACK, TRORS_CYCLE],
	[TOAFK_PACK, TOAFK_CYCLE],
	[ANT_PACK, ANT_CYCLE],
	[WSP_PACK, WSP_CYCLE],
	[QSV_PACK, QSV_CYCLE],
	[SCW_PACK, SCW_CYCLE],
	[GMW_PACK, GMW_CYCLE],
	[STLD_PACK, STLD_CYCLE],
	[GAM_PACK, GAM_CYCLE],
	[DRAX_PACK, DRAX_CYCLE],
	[VNM_PACK, VNM_CYCLE],
	[RON_PACK, RON_CYCLE],
	[MTS_PACK, MTS_CYCLE],
	[NEBU_PACK, NEBU_CYCLE],
	[WARM_PACK, WARM_CYCLE],
	[VISION_PACK, VISION_CYCLE],
	[HOOD_PACK, HOOD_CYCLE],
	[VALK_PACK, VALK_CYCLE],
	[SM_PACK, SM_CYCLE],
	[NOVA_PACK, NOVA_CYCLE],
	[IRONHEART_PACK, IRONHEART_CYCLE],
	[SPIDERHAM_PACK, SPIDERHAM_CYCLE],
	[SPDR_PACK, SPDR_CYCLE],
	[MUT_GEN_PACK, MUT_GEN_CYCLE],
	[CYCLOPS_PACK, CYCLOPS_CYCLE],
	[PHOENIX_PACK, PHOENIX_CYCLE],
	[WOLV_PACK, WOLV_CYCLE],
	[STORM_PACK, STORM_CYCLE],
	[MOJO_PACK, MOJO_CYCLE],
	[GAMBIT_PACK, GAMBIT_CYCLE],
	[ROGUE_PACK, ROGUE_CYCLE],
	[NEXT_EVOL_PACK, NEXT_EVOL_CYCLE],
	[PSYLOCKE_PACK, PSYLOCKE_CYCLE],
	[ANGEL_PACK, ANGEL_CYCLE],
	[X23_PACK, X23_CYCLE],
	[DEADPOOL_PACK, DEADPOOL_CYCLE],
	[AOA_PACK, AOA_CYCLE],
	[ICEMAN_PACK, ICEMAN_CYCLE],
	[JUBILEE_PACK, JUBILEE_CYCLE],
	[NCRAWLER_PACK, NCRAWLER_CYCLE],
	[MAGNETO_PACK, MAGNETO_CYCLE],
	[AOS_PACK, AOS_CYCLE],
	[BP_PACK, BP_CYCLE],
	[SILK_PACK, SILK_CYCLE],
	[FALCON_PACK, FALCON_CYCLE],
	[WINTER_PACK, WINTER_CYCLE],
	[TT_PACK, TT_CYCLE],
	[CW_PACK, CW_CYCLE],
	[SYNTHEZOID_PACK, SYNTHEZOID_CYCLE],
	[WONDER_MAN_PACK, WONDER_MAN_CYCLE],
	[HERCULES_PACK, HERCULES_CYCLE],
	[FNE_PACK, FNE_CYCLE],
	[JJ_PACK, JJ_CYCLE],
	[LUKE_CAGE_PACK, LUKE_CAGE_CYCLE],
	[ELEKTRA_PACK, ELEKTRA_CYCLE],
	[IRON_FIST_PACK, IRON_FIST_CYCLE],
	[SHADOWLAND_PACK, SHADOWLAND_CYCLE]
].map(([pack, cycle]) => ({
	code: pack.code,
	cycleId: cycle.id,
	cycleName: cycle.name,
	cycleOrder: cycle.order,
	...pack.releaseDate !== void 0 ? { releaseDate: pack.releaseDate } : {}
}));
/** The app's one scenario builder: Core, wave 1, cycle 1, cycle 2, cycle 3 and cycle 4 scenarios alike. */
var buildScenario = playableScenario;
/**
* `buildScenario` for a game the loaded packs touch: a pack's own scenario, or a pack's modular set picked at any
* scenario, is built by the SDK's `scenarioWithPacks`; anything else is `buildScenario` exactly as before. For the setup
* screen's preview; a started game builds the same way in `engine/session-core.ts` from the packs its config carries.
*/
function buildScenarioWithLoadedPacks(scenarioId, rawOptions) {
	const packs = loadedPacks();
	const options = packs.length > 0 && rawOptions.players ? {
		...rawOptions,
		players: seatsWithPackDecks(rawOptions.players, packs, new Set(POOL_STARTER_DECKS.map((deck) => deck.id)))
	} : rawOptions;
	return packsOwningContent(scenarioId, [
		...options.modularSetIds ?? [],
		...options.extraModularSetIds ?? [],
		...options.houseModularSetIds ?? []
	], packs).length > 0 ? scenarioWithPacks(scenarioId, options, packs) : playableScenario(scenarioId, options);
}
export { packsOwningContent as A, packScenarioRecords as B, poolViewOfPacks as C, placeScenarioShelves as D, CUSTOM_SHELF_ID as E, campaignDepsWithPacks as F, officialCardsByPictureCode as G, BALANCED_FACE_CODES as H, packCampaignDefinitionOf as I, customContentPrefsNow as J, officialFaceOfCode as K, packCampaignRecords as L, seatsWithPackDecks as M, setupHouseRules as N, isHouseRulePack as O, withRequiredPacks as P, packEncounterSetRecords as R, packNameOf as S, POOL_CARDS as T, applyTraitAdditions as U, scenarioWithPacks as V, houseRuleMayRebuild as W, setCustomContentPrefs as Y, currentPoolKey as _, POOL_HERO_SHELF_PACKS as a, isPackEncounterSet as b, POOL_STARTER_DECKS as c, buildScenarioWithLoadedPacks as d, currentCardsById as f, currentPool as g, currentHeroShelfPacks as h, POOL_ENCOUNTER_SETS as i, packsUsedBySeats as j, packEnablingMode as k, POOL_VERSION as l, currentEncounterSets as m, CORE_MODULAR_SET_IDS as n, POOL_PACKS as o, currentDeps as p, CUSTOM_PLACEMENT_VALUES as q, POOL_DEPS as r, POOL_SCENARIOS as s, CARDS_BY_ID as t, buildScenario as u, currentScenarios as v, poolViewWithPacks as w, isPackScenario as x, currentStarterDecks as y, packModularSetChoices as z };
