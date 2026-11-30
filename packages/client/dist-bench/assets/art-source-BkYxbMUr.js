import { n as announceLanguageChange } from "./language-change-FOdj55m0.js";
// src/art/card-language.ts
/**
* Which language a build's card scans are printed in (issue #337).
*
* Every build has a **build language** (`MC_CARD_LANG`, default English): `assets/card-art-locales/<lang>/` is laid
* over the English scans when the build copies them (`vite-card-art.ts`), and every card the language's set lacks
* keeps its English scan, decided then and there. The app at runtime never falls back by itself.
*
* A native installer carries its build language only: the desktop shell embeds `dist/` in its executable, and two sets
* would pass GitHub's 2 GiB limit on a release asset. So each language is its own installer. The web has no such
* limit, so its build carries every language (`MC_CARD_LANGS`), each already resolved, and the player picks one at
* runtime (`Settings.cardLanguage`, `art-source.ts`'s `setArtLanguage`).
*
* Plain data with no imports, so `vite-card-art.ts` can read the list in Node too.
*/
/** The languages a build can be made in. English is the base every other language falls back to. */
var CARD_LANGUAGES = ["en", "es"];
/** Each language's own name, as a player looks for it in a list. */
var CARD_LANGUAGE_NAMES = {
	en: "English",
	es: "Español"
};
function isCardLanguage(value) {
	return CARD_LANGUAGES.includes(value);
}
/** The language this bundle was built in. Under Vitest, which doesn't run Vite's `define`, English. */
function cardLanguage() {
	return isCardLanguage("en") ? "en" : "en";
}
/**
* Every language whose scans this bundle carries, its build language first: just that one in a native installer, all
* of `CARD_LANGUAGES` on the web.
*/
function availableCardLanguages() {
	const carried = "en,es".split(",").filter(isCardLanguage);
	const build = cardLanguage();
	return [build, ...carried.filter((lang) => lang !== build)];
}
/**
* The language a player who never picked one starts in: the first of the browser's languages (`navigator.languages`,
* `es-MX` counts as `es`) that this bundle carries, else the build language.
*/
function preferredCardLanguage(browserLanguages, available = availableCardLanguages()) {
	for (const tag of browserLanguages) {
		const lang = tag.toLowerCase().split("-")[0] ?? "";
		if (isCardLanguage(lang) && available.includes(lang)) return lang;
	}
	return available[0] ?? "en";
}
/**
* The language a release asset is built in, from its name (`scripts/lib/release-collector.mjs` puts it after the
* version: `MarvelChampions-0.37.0-EN-Windows-x64-Setup.exe`, `MarvelChampions-0.37.0-ES-Android.apk`). An asset
* without that tag is English, as every release before Spanish was.
*/
function assetLanguage(name) {
	const tag = /^MarvelChampions-[^-]+-([A-Z]{2})-/.exec(name)?.[1]?.toLowerCase();
	if (tag === void 0) return "en";
	return isCardLanguage(tag) ? tag : null;
}
// src/art/balanced-scans.ts
var entry = (scan, gate, variant = "") => ({
	scan,
	id: variant === "" ? scan : `${scan}-${variant}`,
	path: `bundles/cards/${scan}-balanced${variant === "" ? "" : `-${variant}`}.png`,
	gate
});
var BALANCED_SCANS = [
	entry("16070", "always"),
	entry("16071", "always"),
	entry("16072", "always"),
	entry("16073a", { toggle: "spacePirates" }),
	entry("16073b", { toggle: "spacePirates" }),
	entry("16093", "always"),
	entry("16106a", { toggle: "kreeSupremacy" }),
	entry("16106a", { toggleOff: "kreeSupremacy" }, "nokree"),
	entry("16106b", "always"),
	entry("16107b", "always"),
	entry("16142", { toggle: "milanoExhausted" })
];
var BALANCED_SCAN_STEMS = new Set(BALANCED_SCANS.map((entry) => entry.scan));
// src/art/art-source.ts
/** The URL prefix every scan is served under. `vite-card-art.ts` imports this, so the two cannot drift. */
var CARD_ART_ROUTE = "/card-art/";
/**
* How a custom pack card (`x.<pack>.…`) finds its picture. `pack-art.ts` registers itself here when it loads, rather
* than this module importing it: `vite-card-art.ts` imports this module at config time in plain Node, which can't
* load the pack code's `@mc/content` imports.
*/
var packArtResolver;
function setPackArtResolver(resolver) {
	packArtResolver = resolver;
}
var houseRuleFaces;
function setHouseRuleFaceSource(source) {
	houseRuleFaces = source;
}
/**
* The house rules whose rebuilt faces show now: the trait rules the current game carries (`art/house-rule-art.ts` sets
* it while a game screen is up, and clears it after). Empty otherwise, so every other screen shows the printed cards.
*/
var shownHouseRules = [];
function setShownHouseRules(rules) {
	shownHouseRules = rules;
}
/** The GMW Fixes pack whose faces stand in for the Balanced scans, in a Balanced game with that pack installed. */
var balancedFacePack = () => shownBalanced.size > 0 ? houseRuleFaces?.packEnabling("balanced") : void 0;
/**
* Where a language's scans are served: the build language's at `CARD_ART_ROUTE`, any other language the bundle
* carries (the web build, `card-language.ts`) at `/card-art-<lang>/`. Each folder is already resolved to English where
* the language has no scan, so the app never falls back by itself.
*/
function cardArtRouteFor(lang) {
	return lang === cardLanguage() ? CARD_ART_ROUTE : `/card-art-${lang}/`;
}
/** The language card faces are drawn in (`Settings.cardLanguage`); the build language until the session applies it. */
var artLanguage = cardLanguage();
/**
* Switches the card faces to `lang` and announces it (`language-change.ts`), so every screen redraws in it. A language
* this bundle doesn't carry (a setting synced from the web to a native install) draws the build language instead.
*/
function setArtLanguage(requested) {
	const lang = availableCardLanguages().includes(requested) ? requested : cardLanguage();
	if (lang === artLanguage) return;
	artLanguage = lang;
	announceLanguageChange();
}
function artLanguageNow() {
	return artLanguage;
}
/**
* The stand-ins this player has earned and switched on (`progression/earned-items.ts`); any other stand-in draws as
* its card back. Set by `applyEarnedItems` (`progression/progression.ts`) as progress and settings change.
*/
var shownStandIns = /* @__PURE__ */ new Set();
function setShownStandIns(kinds) {
	shownStandIns = kinds;
}
/**
* The promo pictures this player has earned and chosen (`art/promo-art.ts`), by the normal scan each stands in for. Set
* by `applyEarnedItems` (`progression/progression.ts`). Empty in the build, so `allArtFor` lists the normal scans.
*/
var shownPromos = /* @__PURE__ */ new Map();
function setShownPromos(promos) {
	shownPromos = promos;
}
/**
* The normal scans a Balanced Galaxy's Most Wanted game shows an edited version of (`art/balanced-scans.ts`, issue
* #609), by file stem. Set when such a game starts or resumes and cleared when it ends (`session.ts`); empty otherwise,
* so `allArtFor` lists the normal scans. A Balanced scan wins over a promo for the same card.
*/
var shownBalanced = /* @__PURE__ */ new Set();
function setShownBalancedScans(scans) {
	shownBalanced = scans;
}
/** The stem of the normal scan a Balanced picture stands in for, or null when this picture is not a Balanced one. */
function balancedScanOf(art) {
	const found = art ? /\/bundles\/cards\/(\w+)-balanced(?:-(\w+))?\.png$/.exec(art.url) : null;
	if (found) return found[2] ? `${found[1]}-${found[2]}` : found[1];
	const pack = balancedFacePack();
	const rebuilt = art && pack ? /^art:pack:([^@]+)@[^/]+\/cards\/[^/]+\/(\w+)\.webp$/.exec(art.key) : null;
	return rebuilt && rebuilt[1] === pack && shownBalanced.has(rebuilt[2]) ? rebuilt[2] : null;
}
/** The ATKs the Drone pictures print; a Drone's ATK outside them shows the nearest one. */
var DRONE_STAND_IN_ATKS = [
	1,
	2,
	3,
	4
];
/** The art for one face, or null when the content has no reference for it. */
function artFor(card, face) {
	if (face.kind === "back") return face.standIn && shownStandIns.has(face.standIn.kind) ? standInArt(face.standIn) : CARD_BACKS[face.back];
	if (!card) return null;
	if (card.id.startsWith("x.")) {
		for (const code of packPictureCodes(card, face)) {
			const art = packArtResolver?.(code, artLanguage);
			if (art) return art;
		}
		return null;
	}
	const local = localRefFor(card, face);
	if (local) return promoOrFace(`${local}.png`);
	const upstream = imageRefFor(card, face);
	return upstream ? promoOrFace(upstream) : null;
}
/**
* The MarvelCDB code of the printed face `face` shows: the stem of its scan (`01001b` for Spider-Man's alter-ego side,
* a stage's own lettered scan), which is how the localized text table is keyed (`view/card-text.ts`, issue #391). Null
* for a card back and for a custom card, whose pictures are its pack's own.
*/
function printedFaceCodeOf(card, face) {
	if (!card || face.kind === "back" || card.id.startsWith("x.")) return null;
	const ref = localRefFor(card, face) ?? imageRefFor(card, face);
	if (!ref) return card.id;
	return ref.slice(ref.lastIndexOf("/") + 1).replace(/\.\w+$/, "");
}
/**
* The pack picture codes to try for a custom card's face, best first. A pack ships `cards/<lang>/<code>.webp` per printed
* picture: the card's own code for its front (a hero identity's hero face), and the sibling `...b` code for the back
* (the alter-ego face, a double-sided card's flip side). A card whose code does not end in `a` has no sibling, so every
* face is its one picture; a missing back picture falls back to the front.
*/
function packPictureCodes(card, face) {
	if (face.kind === "villainStage" || face.kind === "mainSchemeStage") return stagePictureCodes(card, face);
	const id = card.id;
	return (face.kind === "alterEgo" && card.type === "hero_identity" || face.kind === "flipSide" && "flipSide" in card && !!card.flipSide) && id.endsWith("a") ? [`${id.slice(0, -1)}b`, id] : [id];
}
/**
* The pack picture codes for a villain stage or a main scheme stage and side, best first: the stage's own lettered
* picture (`01`, `01b`, `01c`; `02a` ... `02f`), then the card's own code. A local copy of `packStagePictureCodes`
* (`@mc/content`), which this module cannot import at runtime (`vite-card-art.ts` loads it in plain Node);
* `pack-art-faces.test.ts` checks the two agree.
*/
function stagePictureCodes(card, face) {
	const id = card.id;
	let index = -1;
	if (face.kind === "villainStage" && card.type === "villain") index = card.sides.slice(0, face.sideIndex).reduce((n, side) => n + side.stages.length, 0) + face.stageIndex;
	else if (face.kind === "mainSchemeStage" && card.type === "main_scheme") index = face.stageIndex * 2 + (face.side === "B" ? 1 : 0);
	const lettered = /[a-z]$/.test(id);
	if (index < 0 || index === 0 && !lettered) return [id];
	const own = `${lettered ? id.slice(0, -1) : id}${String.fromCharCode(97 + index)}`;
	return own === id ? [id] : [own, id];
}
/** The promo picture chosen for this scan, else the scan. A promo is the same picture in every card language. */
function promoOrFace(refPath) {
	const scan = refPath.slice(refPath.lastIndexOf("/") + 1).replace(/\.\w+$/, "");
	const balanced = BALANCED_SCANS.find((entry) => entry.scan === scan && shownBalanced.has(entry.id));
	const pack = balancedFacePack();
	if (balanced) return (pack && balanced.id === scan ? houseRuleFaces.face(pack, scan, artLanguage) : null) ?? faceSource(balanced.path);
	if (pack && !BALANCED_SCANS.some((entry) => entry.scan === scan)) {
		const rebuilt = houseRuleFaces.face(pack, scan, artLanguage);
		if (rebuilt) return rebuilt;
	}
	for (const { id, version } of shownHouseRules) {
		const rebuilt = houseRuleFaces?.face(id, scan, artLanguage, version);
		if (rebuilt) return rebuilt;
	}
	return shownPromos.get(scan) ?? faceSource(refPath);
}
/**
* The local-scan key for a face, when the content carries one. Only the pieces
* the schema gives an `ArtRef` are reachable here: the card itself and a hero
* identity's two faces.
*/
function localRefFor(card, face) {
	if (card.type === "hero_identity") {
		if (face.kind === "hero") return card.hero.art;
		if (face.kind === "alterEgo") return card.alterEgo.art;
		if (face.kind === "heroForm") return card.additionalHeroForms?.[face.index - 1]?.art ?? card.hero.art;
	}
	return "art" in card ? card.art : void 0;
}
/**
* A main scheme stage's [A, B] scans. Core's data keeps the aggregate scan as the B side (`01097.png`, "97B") and the
* linked `...b.png` as the A side, and says so in its tests. Later packs' ingestion kept the same field names but
* their files are named by the printed face: `stage.image` is `32063a.png` (stamped "1A", with the Contents/Setup
* text) and `aSide.image` is `32063b.png` (stamped "1B", with the threat and the Forced Response). Read by field
* name, those draw the setup side as the face in play. A pair whose stems differ only in a trailing a / b is crossed
* that way, so it is read by its letter; everything else is read by field.
*/
function mainSchemeScans(stage) {
	const withA = /^(.*)a\.\w+$/.exec(String(stage.image ?? ""));
	const withB = /^(.*)b\.\w+$/.exec(String(stage.aSide.image ?? ""));
	return withA !== null && withB !== null && withA[1] === withB[1] ? [stage.image, stage.aSide.image] : [stage.aSide.image, stage.image];
}
function imageRefFor(card, face) {
	switch (face.kind) {
		case "hero": return card.type === "hero_identity" ? card.hero.image ?? card.images?.front : card.images?.front;
		case "alterEgo": return card.type === "hero_identity" ? card.alterEgo.image ?? card.images?.back : card.images?.front;
		case "heroForm": return card.type === "hero_identity" ? card.additionalHeroForms?.[face.index - 1]?.image ?? card.hero.image ?? card.images?.front : card.images?.front;
		case "villainStage":
			if (card.type !== "villain") return card.images?.front;
			return (card.sides[face.sideIndex] ?? card.sides[0])?.stages[face.stageIndex]?.image ?? card.images?.front;
		case "mainSchemeStage": {
			if (card.type !== "main_scheme") return card.images?.front;
			const stage = card.stages[face.stageIndex] ?? card.stages[0];
			if (!stage) return card.images?.front;
			const [aImage, bImage] = mainSchemeScans(stage);
			return (face.side === "A" ? aImage : bImage) ?? card.images?.front;
		}
		case "flipSide": return "flipSide" in card && card.flipSide ? card.flipSide.image ?? card.images?.back ?? card.images?.front : card.images?.front;
		default: return card.images?.front;
	}
}
/**
* The face to ask `artFor` for when there is no live instance to say which one is showing —
* a pool-scope browsing thumbnail (Rules reference's Glossary "All rules" scope and Card list
* tab, Inspect opened on a bare `cardId`) rather than a card on the table.
*
* `{ kind: "front" }` is the right default for the ordinary case (`CardImages.front`, most of the
* pool), but three card types never carry a top-level `images.front` at all — a villain's and a
* main scheme's own picture lives per-stage/per-side instead, and a hero identity's is per-form —
* so asking those for `"front"` always resolves to nothing and the tile falls back to its
* generated frame forever, tap or no tap (the actual bug behind "art only appears after a tap":
* `artFor` never had a picture to hand back for these three types, in the glossary grid, the Card
* list grid, or the very Inspect sheet a tap opens, not a redraw/virtualization problem at all).
* This picks the first face each of those types *does* have an image for instead.
*/
function defaultFaceFor(card) {
	if (!card) return { kind: "front" };
	if (card.type === "hero_identity") return { kind: "hero" };
	if (card.type === "villain") return {
		kind: "villainStage",
		sideIndex: 0,
		stageIndex: 0
	};
	if (card.type === "main_scheme") return {
		kind: "mainSchemeStage",
		stageIndex: 0,
		side: "A"
	};
	return { kind: "front" };
}
/**
* A path and its texture key. The key is the path with the separators flattened
* so it reads in a texture dump; the path itself is already unique per face.
*/
function source(refPath) {
	const clean = refPath.replace(/^\/+/, "");
	return {
		key: `art:${clean}`,
		url: `${CARD_ART_ROUTE}${clean}`
	};
}
/**
* A card face's scan in the language faces are drawn in (`setArtLanguage`). Its texture key names a language other
* than the build's, so a switch never draws a texture loaded in the other language.
*/
function faceSource(refPath) {
	const base = source(refPath);
	if (artLanguage === cardLanguage()) return base;
	return {
		key: `art:${artLanguage}:${base.key.slice(4)}`,
		url: base.url.replace(CARD_ART_ROUTE, cardArtRouteFor(artLanguage))
	};
}
/**
* The three card backs, from `assets/card-art/` like every other scan. They are
* not `ImageRef`s: no card names them, because in the physical game the back is
* a property of the deck a card came from, not of the card.
*/
var CARD_BACKS = {
	player: source("bundles/cards/marvel-player-back.webp"),
	encounter: source("bundles/cards/marvel-encounter-back.webp"),
	villain: source("bundles/cards/marvel-villain-back.webp")
};
/** The picture for a stand-in, from `assets/card-art/stand-ins/`. */
function standInArt(standIn) {
	const lo = DRONE_STAND_IN_ATKS[0];
	const hi = DRONE_STAND_IN_ATKS[DRONE_STAND_IN_ATKS.length - 1];
	return source(`stand-ins/ultron-drone-atk-${Math.min(hi, Math.max(lo, Math.round(standIn.atk)))}.webp`);
}
/** A promo printing's picture of a normal scan, from `assets/card-art/promos/`. */
function promoArtOf(scan, printing) {
	return source(`promos/${scan}-${printing}.webp`);
}
/** Every stand-in picture, for the build to carry alongside the card backs. */
var STAND_IN_ART = DRONE_STAND_IN_ATKS.map((atk) => standInArt({
	kind: "ultronDrone",
	atk
}));
/** The path under `assets/card-art/` (and under `/card-art/` when served) an `ArtSource` names. */
function artPathOf(art) {
	return art.url.replace(/^\/card-art(-[a-z]{2})?\//, "");
}
/**
* Every picture this card can ever ask for, across all of its printed faces —
* both faces of an identity, every stage of every side of a villain, the A and
* B side of every main scheme stage, a flip side, and the plain front (which a
* list or Inspect may ask of any card).
*
* It asks `artFor` rather than reading the refs itself, so it is by
* construction the same answer the table gets. The build uses it to decide
* which scans go into `dist/` (`vite-card-art.ts`); deduplicated by texture key.
*/
function allArtFor(card) {
	const faces = [{ kind: "front" }];
	if (card.type === "hero_identity") {
		faces.push({ kind: "hero" }, { kind: "alterEgo" });
		card.additionalHeroForms?.forEach((_, i) => faces.push({
			kind: "heroForm",
			index: i + 1
		}));
	}
	if (card.type === "villain") card.sides.forEach((side, sideIndex) => side.stages.forEach((_, stageIndex) => faces.push({
		kind: "villainStage",
		sideIndex,
		stageIndex
	})));
	if (card.type === "main_scheme") card.stages.forEach((_, stageIndex) => faces.push({
		kind: "mainSchemeStage",
		stageIndex,
		side: "A"
	}, {
		kind: "mainSchemeStage",
		stageIndex,
		side: "B"
	}));
	if ("flipSide" in card && card.flipSide) faces.push({ kind: "flipSide" });
	const byKey = /* @__PURE__ */ new Map();
	for (const face of faces) {
		const art = artFor(card, face);
		if (art) byKey.set(art.key, art);
	}
	for (const art of [...byKey.values()]) {
		const stem = /([^/]+?)(\.\w+)?$/.exec(artPathOf(art))?.[1] ?? "";
		if (!BALANCED_SCAN_STEMS.has(stem)) continue;
		for (const entry of BALANCED_SCANS) {
			if (entry.scan !== stem) continue;
			const balanced = faceSource(entry.path);
			byKey.set(balanced.key, balanced);
		}
	}
	if (card.type === "hero_identity" && card.separatedIdentity) {
		const { heroCardOtherSide, alterEgoCardOtherSide } = card.separatedIdentity;
		for (const side of [heroCardOtherSide, alterEgoCardOtherSide]) {
			if (!side.image) continue;
			const art = promoOrFace(side.image);
			byKey.set(art.key, art);
		}
	}
	return [...byKey.values()];
}
/** Whether this picture is a stand-in (`StandIn`): a hidden card's picture with something to look at, worth a hover. */
var isStandInArt = (art) => art !== null && STAND_IN_ART.some((standIn) => standIn.key === art.key);
/** Whether this picture is a card back or a stand-in: what a hidden card draws, so no fallback may print its name. */
var isHiddenArt = (art) => art !== null && (Object.values(CARD_BACKS).some((back) => back.key === art.key) || isStandInArt(art));
export { cardLanguage as A, setShownStandIns as C, CARD_LANGUAGE_NAMES as D, CARD_LANGUAGES as E, preferredCardLanguage as M, assetLanguage as O, setShownPromos as S, BALANCED_SCANS as T, setArtLanguage as _, allArtFor as a, setShownBalancedScans as b, artPathOf as c, defaultFaceFor as d, isHiddenArt as f, promoArtOf as g, printedFaceCodeOf as h, STAND_IN_ART as i, isCardLanguage as j, availableCardLanguages as k, balancedScanOf as l, packPictureCodes as m, CARD_BACKS as n, artFor as o, isStandInArt as p, DRONE_STAND_IN_ATKS as r, artLanguageNow as s, CARD_ART_ROUTE as t, cardArtRouteFor as u, setHouseRuleFaceSource as v, standInArt as w, setShownHouseRules as x, setPackArtResolver as y };
