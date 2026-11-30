import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { B as BlockStyles, C as c, G as i$1, H as ScrollerStyles, J as b, K as A, S as glyphLabelShift, U as InkTextStyles, W as BaseStyles, X as i, _ as McPress, a as focusStopsOf, f as mountElement, i as collectStops, r as bindStopFocus, t as domFocusRing, w as CardWatchController, y as flipOffset, z as PressSurfaceStyles } from "./dom-ring-DIjOu6gq.js";
import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { t as SetTypeStyles } from "./mc-set-tile-EXDl_GxH.js";
import { S as packNameOf, d as buildScenarioWithLoadedPacks, f as currentCardsById, g as currentPool, i as POOL_ENCOUNTER_SETS, l as POOL_VERSION, m as currentEncounterSets, p as currentDeps, v as currentScenarios } from "./pool-H7vPnMc2.js";
import { d as defaultFaceFor, n as CARD_BACKS, o as artFor, s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { b as cardTextReady, x as localizedFaceOf } from "./log-lines-BpMwm75_.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
import { c as setSheetFor, d as difficultyCardsFor, f as gameSummaryRowsOf, h as whatsInThereRowsOf, i as effectiveSetIds, l as blindWhatsInThereRows, m as tableSetupPreviewOf, n as builderViewOf, p as nemesisStandbyOf, u as compositionRowsOf } from "./civil-war-builder-model-Ba_iX_d5.js";
import { $ as toggleModularSet, B as effectiveModularSetIds, D as toggleTowerDefenseSetupDamage, E as toSessionConfig, F as scenarioOfDraft, G as modularDealBlockOf, H as houseSetCount, I as setupOptionRowsOf, J as modularSectionsFor, K as modularGroupsOf, L as splitOptionRows, N as draftModes, O as towerDefenseSetupDamagePerHero, P as offerOf, Q as requiredEncounterSetsFor, V as groupStartsOpen, W as modularCardLabel, X as pickedSetCount, Y as modularSetOptionsFor, Z as requiredCardLabel, _ as setFirstPlayerIndex, c as hasTowerDefenseSetupDamageOption, d as rerollSeed, et as houseModularAllowed, g as setDifficulty, it as modularHeaderRightLabel, j as applySetupOption, nt as withHouseModularSetIds, q as modularPickRangeFor, tt as houseModularSetIdsOf, w as setSeed, x as setModularSetIds } from "./setup-draft-DtQ6zPy2.js";
import { r as deckStorage, t as appSession } from "./session-DZB5jeGQ.js";
import { i as tokenMotionFrame, n as effectiveTokenMotion, r as tokenMotionDurationMs } from "./first-player-token-motion-B-dETJe5.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import { t as rebuildOnPackChange } from "./pack-redraw-CxvlcjR_.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { l as refreshPackArt, t as PackLeases } from "./pack-art-B4J1_eE9.js";
import { i as onLanguageChange, r as onArtChange } from "./language-change-FOdj55m0.js";
import { l as resetHoverCards, t as HoverPreview, u as screenHoverArea } from "./card-hover-preview-CFsrLbyE.js";
import { t as CardEvents } from "./card-events-CVmxKsGk.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import "./input-DMPENlYx.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { n as rollFirstPlayerIndex, t as parseSeed } from "./seed-DO1nJUFA.js";
import { r as liveWatchDefault } from "./live-watch-D67-b6K5.js";
import { I as cardHoverFactor, J as tableRulesOf } from "./input-shortcuts-BDd0Axu9.js";
import { t as reportRoomSetup } from "./room-setup-report-BamsR_hd.js";
import { c as keepRoomDraft, l as leaveRoomSetup, m as roomSetupActive } from "./room-table-setup-C-U6VIJJ.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { t as SET_CARDS_ACTION_EVENT } from "./set-cards-0aPXyu1K.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as bindTextFieldEscape } from "./text-field-escape-DFcB3uix.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as installedSetupHouseRules } from "./game-packs-BubFS9oL.js";
import { T as noteDeckFeat, d as refreshUnlocks, p as unlocks } from "./progression-CQTdvYyC.js";
import { a as hasSetAsideModularChoice, o as hoodModularSetOptionsFor, s as toggleHoodIncludedSet } from "./game-label-names-Q7auDcyv.js";
import { a as villainArtFor, n as introArtFor, t as ART_CATALOG } from "./scenario-art-C13ueZXn.js";
import { t as scenarioIntroFor } from "./scenario-intros-BwO-Peld.js";
import { t as corePlayerForSeat } from "./deck-seat-Cd7OGEFd.js";
import { t as seatableDeckOptionsOf } from "./seatable-decks-BZHiajJ1.js";
import { t as blindRevealOf } from "./civil-war-blind-Bu3a_911.js";
import { Lt as scenarioDetailOf } from "./room-Dz31bzXh.js";
import { y as difficultyLabelOf } from "./session-core-nZsStAzY.js";
import { t as heroPictureOf } from "./hero-picture-CEFXGkZa.js";
import { a as setFacesOf, t as cardsBySet } from "./civil-war-builder-art-D7F8ERpz.js";
import { r as hasRandomChosenVillain } from "./foe-words-1gIsln3S.js";
import { t as padGlyphsShown } from "./seats-paging-B4_RClSe.js";
// src/components/table-setup/shared/setup-events.types.ts
/**
* What the Set up the table elements raise: one `mc-setup` event, bubbling and composed, whose detail says what the
* player changed. The scene listens on the page element and turns each into a change to the draft. One name for all of
* them so the panel region can hold them back while its scene is not taking input (`GUARDED_EVENTS`).
*/
var SETUP_EVENT = "mc-setup";
/** The event for `detail`, ready to dispatch. */
var setupEvent = (detail) => new CustomEvent(SETUP_EVENT, {
	detail,
	bubbles: true,
	composed: true
});
// src/components/table-setup/shared/setup-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against SetupEventDetail). */
var SETUP_FEATURE = defineFeature(SETUP_EVENT, {
	back: {},
	difficulty: { id: ["string"] },
	option: { action: ["string"] },
	"sets-sheet": {},
	"tower-defense": {},
	"modular-toggle": { id: ["string"] },
	"modular-random": {},
	"modular-cards": { id: ["string"] },
	"hood-toggle": { id: ["string"] },
	"edit-scenario": {},
	"group-toggle": {
		id: ["string"],
		open: ["boolean"]
	},
	"seat-pick": { index: ["number"] },
	"seat-roll": {},
	reroll: {},
	watch: {},
	deal: {},
	"seed-input": { value: ["string"] },
	"seed-focus": { focused: ["boolean"] }
});
// src/components/table-setup/shared/setup-relay.ts
/** What a pressed action means to the screen (null: nothing). */
function setupDetailOf(action) {
	if (typeof action === "string") return {
		type: "option",
		action
	};
	if (typeof action === "object" && action !== null && "type" in action) return action;
	return null;
}
/** Relays the controls' presses inside `host` as `mc-setup`. */
var setupRelay = (host) => new FeatureRelay(host, SETUP_FEATURE, { detailOf: setupDetailOf });
// src/components/table-setup/mc-setup-deal-bar/mc-setup-deal-bar.styles.ts
var McSetupDealBarStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	SetTypeStyles,
	i`
    :host {
      display: flex;
      flex-direction: column;
      gap: 8px;
      color: var(--mc-text-paper);
    }
    .status {
      font-size: 13px;
      line-height: 1.3;
    }
    .line {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ctl {
      position: relative;
    }
    .deal {
      --chip-height: 56px;
      --chip-size: 28px;
      --chip-fill: var(--mc-fill-red);
      --chip-color: var(--mc-text-paper);
      --chip-line: var(--mc-fill-red);
    }
    /* The pinned footer of the compact page: ink, the summary line, then Deal with a paper outline round it. */
    :host([mode="phone"]) {
      background: var(--mc-fill-ink);
      padding: 8px 16px 14px;
      gap: 6px;
    }
    mc-check-row {
      --mc-check-row-height: 44px;
    }
    :host([mode="phone"]) .deal {
      --chip-line: var(--mc-fill-red);
      outline: 1.5px solid var(--mc-text-paper);
      outline-offset: 1.5px;
      margin: 3px;
    }
  `
];
// src/components/table-setup/mc-setup-deal-bar/McSetupDealBar.ts
/**
* # Setup deal bar
* The one red action of Set up the table, "Deal it out" (in a room "Back to the room"), with the status line over it. On
* the compact page it is the pinned ink footer and also carries the one summary line. It waits (dimmed, no press) while the
* game is being made or something blocks the deal; it also holds the watch toggle just above Deal, always in view (not down a scrolling body or a clipped sidebar); a blocked deal says why as the button's tooltip and in the summary line.
*
* @element mc-setup-deal-bar
* @prop input - What it shows (`DealBarInput`).
* @attr mode - wide | phone.
* @fires mc-setup - `deal`.
*/
var McSetupDealBar = class extends i$1 {
	static styles = McSetupDealBarStyles;
	static properties = {
		input: { attribute: false },
		mode: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.input = null;
		this.mode = "wide";
		setupRelay(this);
	}
	render() {
		const input = this.input;
		if (!input) return A;
		const label = input.starting ? t("tableSetup.dealing") : input.room ? t("room.setupDone") : t("tableSetup.deal");
		const waiting = input.starting || input.blocked !== null;
		return b`${this.mode === "phone" ? b`<div class="label line">${input.footerLine}</div>` : A}
      ${input.watch ? b`<mc-check-row
              onink
              .stop=${"watch"}
              name=${t("tableSetup.watch")}
              ?checked=${input.watch.checked}
              .action=${{ type: "watch" }}
            ></mc-check-row>` : A}
      ${input.status.length > 0 ? b`<div class="status">${input.status}</div>` : A}
      <div class="ctl" style=${`--mc-label-shift:${glyphLabelShift(input.glyph)}px`}>
        <mc-chip
          class="deal"
          .stop=${"deal-it-out"}
          label=${label}
          ?disabled=${waiting}
          title=${input.blocked ?? ""}
          .action=${{ type: "deal" }}
        ></mc-chip>
        <mc-glyph-hint .glyph=${input.glyph}></mc-glyph-hint>
      </div>`;
	}
};
// src/components/table-setup/mc-setup-deal-bar/mc-setup-deal-bar.ts
if (!customElements.get("mc-setup-deal-bar")) customElements.define("mc-setup-deal-bar", McSetupDealBar);
// src/view/difficulty-sets.ts
/** The encounter set a Standard/Expert chip action stands for: `standardSet:default` is the Core Set's own set. */
function difficultySetIdOfAction(action) {
	const match = /^(standard|expert)Set:(.+)$/.exec(action);
	if (!match) return null;
	return match[2] === "default" ? match[1] : match[2];
}
var kindOfRow = (row) => row.id === "expertSet" ? "expert" : "standard";
/** The line under the chips: what the set is, in a few words (its Cards sheet says where each version comes from). */
function difficultySetLine(row) {
	return kindOfRow(row) === "expert" ? "Added on top in Expert mode." : "Encounter cards shuffled into every game.";
}
/**
* The sheet's sections: every set the rows offer (Standard I, II, III; in Expert mode the Expert sets after them), each
* headed by its chip's name ("Standard II"), marked when it is the chosen one, and noting where it comes from and how many cards it has.
*/
function difficultySetSections(rows, productOf, cardCountOf) {
	return rows.flatMap((row) => {
		if (row.control.kind !== "groups") return [];
		const kind = kindOfRow(row) === "expert" ? "Expert" : "Standard";
		return (row.control.groups[0]?.chips ?? []).flatMap((chip) => {
			const setId = difficultySetIdOfAction(chip.action);
			if (!setId) return [];
			return [{
				setId,
				heading: `${kind} ${chip.label}${chip.selected ? " · chosen" : ""}`,
				note: `From ${productOf(setId)} · ${cardCountOf(setId)} cards`,
				chosen: chip.selected
			}];
		});
	});
}
/** The sheet's line under its title: what these sets are and how to choose one. */
function difficultySetsSubtitle(rows) {
	return rows.some((row) => kindOfRow(row) === "expert") ? "Every game shuffles one Standard set into the encounter deck, and Expert mode adds one Expert set on top. Pick each with its I / II / III buttons." : "Every game shuffles one Standard set into the encounter deck. Pick which with the I / II / III buttons.";
}
// src/scenes/table-setup/text/rules-es.ts
/**
* Spanish for the words Set up the table's view models print in English (difficulty cards, setup options, the modular
* labels, the composition rows, the summary). The terms are the official Spanish reference guide's
* (`docs/rules/es/mc_guia_de_referencia_es_2019.md`): Esbirros, Planes secundarios, Traiciones, Accesorios, Oleada,
* Obligaciones, Amenaza, Plan principal, Archienemigo, mazo de Encuentros.
*
* `translate` in `lt.ts` applies these to one phrase at a time: a phrase that matches an exact entry or a pattern is
* replaced whole; one that matches none is left as it is (the name tables in `lt.ts` still rename sets and cards in it).
*/
/** Whole phrases. */
var EXACT_ES = {
	Standard: "Estándar",
	Chosen: "Elegido",
	Expert: "Experto",
	Extreme: "Extremo",
	"Standard set": "Conj. estándar",
	"Expert set": "Conj. experto",
	"Encounter cards shuffled into every game.": "Se baraja en todas las partidas.",
	"Added on top in Expert mode.": "Se añade encima en modo Experto.",
	"Heroic level": "Nivel heroico",
	Skirmish: "Escaramuza",
	Off: "No",
	"On · the scenario's own skirmish rule": "Sí · la regla de escaramuza del escenario",
	"Main scheme": "Plan principal",
	Villain: "Villano",
	"Starting threat": "Amenaza inicial",
	"Encounter deck": "Mazo de Encuentros",
	Obligations: "Obligaciones",
	"Obligations (shuffled in)": "Obligaciones (barajadas)",
	"Nemesis sets": "Conjuntos de Archienemigo",
	"Added set": "Conjunto añadido",
	"Set aside": "Apartado",
	Heroes: "Héroes",
	"Table rule": "Regla de mesa",
	"Hero and ally of one name": "Héroe y aliado del mismo nombre",
	Minions: "Esbirros",
	"Side schemes": "Planes secundarios",
	Treacheries: "Traiciones",
	Attachments: "Accesorios",
	"Surge cards": "Cartas de Oleada",
	none: "ninguna",
	"Gene Pool threat": "Amenaza de Gene Pool",
	"Easier start: begin at Apocalypse (I)": "Inicio más fácil: empezar en Apocalypse (I)",
	"On · begins at stage I": "Sí · empieza en la etapa I",
	"Off · begins at stage II": "No · empieza en la etapa II",
	"On · changes official cards this game": "Sí · cambia cartas oficiales en esta partida",
	"Off · cards as printed": "No · cartas como están impresas",
	"Set-aside modular set": "Conjunto modular apartado",
	"Chosen at random": "Elegido al azar",
	Recommended: "Recomendado",
	"Your pick": "Tu elección",
	"Chosen · drawn when the game is dealt": "Elegido · se saca al repartir la partida",
	"Clears your picks": "Borra tus elecciones",
	"Chosen · not counted": "Elegido · no cuenta",
	"Optional · not counted": "Opcional · no cuenta",
	"Chosen · extra": "Elegido · extra",
	"Other side": "Otro bando",
	"Registration sets": "Conjuntos del Registro",
	"Resistance sets": "Conjuntos de la Resistencia",
	"Custom packs": "Packs personalizados",
	Promo: "Promo",
	Other: "Otros",
	"none used": "ninguno usado",
	"one joins at random at setup": "uno se une al azar al preparar",
	"none shuffled in": "ninguno barajado",
	"house rule: add more": "regla de la casa: añadir más",
	minions: "esbirros",
	hidden: "oculto"
};
var numbers = new Intl.NumberFormat("es");
/** A count in Spanish digits (a thousands separator from 10 000 up) with its noun. */
var plural = (n, one, other) => `${numbers.format(Number(n))} ${n === "1" ? one : other}`;
/** Patterns, tried in order on one phrase. */
var RULES_ES = [
	[/^Standard encounter set only\. Starts at stage (\S+)\.$/, (s) => `Solo el conjunto de Encuentros estándar. Empieza en la etapa ${s}.`],
	[/^Expert set added\. Starts at stage (\S+)\.$/, (s) => `Se añade el conjunto experto. Empieza en la etapa ${s}.`],
	[/^Every villain's A and B version in play\. Starts at stage (\S+)\.$/, (s) => `Las versiones A y B de cada Villano en juego. Empieza en la etapa ${s}.`],
	[/^(\d+) extra encounter cards? each$/, (n) => `${plural(n, "carta de Encuentro extra", "cartas de Encuentro extra")} cada uno`],
	[/^Only stage (\S+)$/, (s) => `Solo la etapa ${s}`],
	[/^(\d+) per player$/, (n) => `${n} por jugador`],
	[/^Player (\d+)'s main scheme$/, (n) => `Plan principal del jugador ${n}`],
	[/^(\d+) of (\d+)$/, (a, b) => `${a} de ${b}`],
	[/^House pick · (\d+) of (\d+)$/, (a, b) => `Elección de la casa · ${a} de ${b}`],
	[/^Random \((.+)\)$/, (name) => `Al azar (${name})`],
	[/^House rule: (.+)$/, (name) => `Regla de la casa: ${name}`],
	[/^Set-aside modular set (\d+)$/, (n) => `Conjunto modular apartado ${n}`],
	[/^Heroic (\d+)$/, (n) => `Heroico ${n}`],
	[/^Required by (.+) · (\d+) cards?$/, (villain, n) => `Lo exige ${villain} · ${plural(n, "carta", "cartas")}`],
	[/^(\d+) cards?$/, (n) => plural(n, "carta", "cartas")],
	[/^(\d+) sets?$/, (n) => plural(n, "conjunto", "conjuntos")],
	[/^(\d+) required$/, (n) => plural(n, "requerido", "requeridos")],
	[/^(\d+) of (\d+) chosen(?:, or pick Random)?$/, (a, b) => `${a} de ${b} elegidos`],
	[/^(\d+) chosen$/, (n) => plural(n, "elegido", "elegidos")],
	[/^(\d+) random$/, (n) => `${n} al azar`],
	[/^(\d+) set aside at random$/, (n) => `${n} apartados al azar`],
	[/^(\d+) set aside, chosen$/, (n) => `${n} apartados, elegidos`],
	[/^(\d+) chosen, (\d+) needed or pick Random$/, (a, b) => `${a} elegidos, ${b} necesarios o elige Al azar`],
	[/^\+ (\d+) extra \(house rule\)$/, (n) => `+ ${n} extra (regla de la casa)`],
	[/^(\S+) HP across (both|\d+) stages$/, (hp, n) => `${hp} de Vida en ${n === "both" ? "ambas" : n} etapas`],
	[/^(\S+) HP$/, (hp) => `${hp} de Vida`],
	[/^(\S+) threat · accel (\d+)$/, (t, a) => `${t} de Amenaza · acelera ${a}`],
	[/^(\d+) \((\d+) \/ player\)$/, (a, b) => `${a} (${b} / jugador)`],
	[/^(\d+) cards \+ 1 set$/, (n) => `${n} cartas + 1 conjunto`],
	[/^(\d+) shuffled in$/, (n) => `${n} barajadas`],
	[/^(\d+) held back$/, (n) => `${n} apartados`],
	[/^(\d+) villains$/, (n) => `${n} Villanos`],
	[/^(.+) deck \(set apart\)$/, (name) => `Mazo de ${name.toLowerCase()} (aparte)`],
	[/^(.+) deck$/, (name) => `Mazo de ${name.toLowerCase()}`],
	[/^Stage (\S+)$/, (s) => `Etapa ${s}`],
	[/^(.+?)(?:'s)? nemesis cards are set aside, not in the deck\.$/, (names) => `Las cartas de Archienemigo de ${y(names)} están apartadas, no en el mazo.`],
	[/^(.+?)(?:'s)? nemesis cards stay out of the deck until an obligation pulls them in\.$/, (names) => `Las cartas de Archienemigo de ${y(names)} quedan fuera del mazo hasta que una Obligación las incorpore.`],
	[/^Rhino$/, () => "Rino"]
];
/** "A and B" in Spanish. */
function y(names) {
	return names.replace(/ and /g, " y ");
}
// src/scenes/table-setup/text/lt.ts
/**
* `lt`: Set up the table's text in the app language. The view models print English; in Spanish each phrase goes through
* the guide's terms (`rules-es.ts`) and, where a phrase names a card set, a product, a villain or a hero, through the
* Spanish names the card data has (`content/set-names-es.ts`, the card text table). English is returned untouched.
*/
var setNames = null;
var packNames = null;
var loading = null;
/** Brings in the set and product names (a data module, loaded only for Spanish); true once they are in. */
function loadSetupNames() {
	if (artLanguageNow() === "en" || setNames) return Promise.resolve(true);
	loading ??= __vitePreload(() => import("./set-names-es-BeIvypz5.js").then((m) => {
		setNames = m.SET_NAMES_ES;
		packNames = m.PACK_NAMES_ES;
		return true;
	}, () => {
		loading = null;
		return false;
	}), []);
	return loading;
}
/** Names the generated tables spell the Standard/Expert way the app does not: the app's own words win. */
var SKIP = /* @__PURE__ */ new Set([
	"Standard",
	"Expert",
	"Standard II",
	"Standard III",
	"Expert II",
	"Villain"
]);
var cardNames = null;
/** Villain and hero names in Spanish, longest first (so "Captain Marvel" is not eaten by a shorter name). */
function names() {
	const cards = currentCardsById();
	const ready = cardTextReady("es");
	if (cardNames?.cards === cards && cardNames.ready === ready && cardNames.sets === (setNames !== null)) return cardNames.list;
	const found = /* @__PURE__ */ new Map();
	if (ready) for (const card of cards.values()) {
		if (card.type !== "hero_identity" && card.type !== "villain") continue;
		const es = localizedFaceOf(card.id, "es")?.n;
		if (es && es !== card.name && !found.has(card.name)) found.set(card.name, es);
	}
	for (const table of [setNames, packNames]) for (const [en, es] of Object.entries(table ?? {})) if (!SKIP.has(en) && !found.has(en)) found.set(en, es);
	const list = [...found].sort((a, b) => b[0].length - a[0].length);
	cardNames = {
		cards,
		ready,
		sets: setNames !== null,
		list
	};
	return list;
}
var escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** `text` through an exact entry or a pattern, whole; null when it matches none. */
function matched(text) {
	const exact = EXACT_ES[text];
	if (exact !== void 0) return exact;
	for (const [pattern, make] of RULES_ES) {
		const match = pattern.exec(text);
		if (match) return renamed(make(...match.slice(1)));
	}
	return null;
}
/** One piece of a phrase around its dots: matched, else with its names renamed. */
var phrase = (text) => matched(text) ?? renamed(text);
function renamed(text) {
	let out = text;
	for (const [en, es] of names()) {
		if (!out.includes(en)) continue;
		out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escape(en)}(?![\\p{L}\\p{N}])`, "gu"), es);
	}
	return out;
}
/** `text` in the app language. */
function lt(text) {
	if (artLanguageNow() === "en" || text.length === 0) return text;
	return matched(text) ?? text.split(" · ").map(phrase).join(" · ");
}
// src/components/table-setup/mc-setup-difficulty/mc-setup-difficulty.styles.ts
var McSetupDifficultyStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	SetTypeStyles,
	i`
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .cards {
      display: grid;
      grid-template-columns: repeat(var(--slots, 3), minmax(0, 1fr));
      gap: 12px;
    }
    .cards mc-press-card {
      min-height: 76px;
    }
    .cards .name {
      --name-size: 18px;
    }
    .cards .meta {
      margin-top: 4px;
    }
    .strip {
      display: flex;
      gap: 2px;
    }
    .strip mc-chip {
      flex: 1;
      --chip-size: 17px;
    }
    .sets {
      background: var(--mc-fill-card);
      border: 1.5px solid color-mix(in srgb, var(--mc-line-ink) 70%, transparent);
      padding: 8px 10px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }
    .sets.active {
      border: 4px solid var(--mc-fill-red);
    }
    .setrow {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .setrow .who {
      flex: 0 1 112px;
      min-width: 0;
    }
    .setrow .name {
      --name-size: 16px;
    }
    .chips {
      flex: 1;
      display: flex;
      gap: 6px;
      justify-content: flex-end;
    }
    .chips mc-chip {
      flex: 1 1 0;
      min-width: 0;
      max-width: 80px;
    }
    .opts {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px 12px;
    }
    .opts > .span2 {
      grid-column: 1 / -1;
    }
    :host([mode="phone"]) .opts {
      grid-template-columns: 1fr;
      gap: 10px;
    }
    .tdmeta {
      margin-top: 4px;
    }
  `
];
// src/components/table-setup/mc-setup-difficulty/McSetupDifficulty.ts
/**
* # Setup difficulty section
* The Difficulty section of Set up the table: the difficulty cards (a segment strip on a phone), the Standard / Expert set
* choices folded into the row's spare slot, the setup-option cards under it and Tower Defense's toggle. It draws what its
* `input` says; everything the player does is raised as `mc-setup` events (`difficulty`, `option`, `sets-sheet`,
* `tower-defense`) by the controls it is made of.
*
* @element mc-setup-difficulty
* @prop input - What it shows (`DifficultyInput`).
* @attr mode - wide | phone.
* @attr onink - The ground is ink: the heading is drawn in paper.
* @fires mc-setup - `SetupEventDetail`.
*/
var McSetupDifficulty = class extends i$1 {
	static styles = McSetupDifficultyStyles;
	static properties = {
		input: { attribute: false },
		mode: {
			type: String,
			reflect: true
		},
		onink: { type: Boolean }
	};
	constructor() {
		super();
		this.input = null;
		this.mode = "wide";
		this.onink = false;
		setupRelay(this);
	}
	#setsCard(rows) {
		return b`<div class="sets ${rows.some((r) => r.active) ? "active" : ""}">
      ${c(rows.map((row, index) => ({
			row,
			index
		})), ({ row }) => row.id, ({ row, index }) => {
			if (row.control.kind !== "groups") return A;
			return b`<div class="setrow">
            <div class="who">
              <div class="name">${row.name}</div>
              ${index === 0 ? b`<mc-chip
                      link
                      label=${t("tableSetup.cards")}
                      .action=${{ type: "sets-sheet" }}
                    ></mc-chip>` : A}
            </div>
            <div class="chips">
              ${c(row.control.groups[0].chips, (chip) => `option:${chip.action}`, (chip) => b`<mc-chip
                    .stop=${`option:${chip.action}`}
                    label=${chip.label}
                    ?selected=${chip.selected}
                    .action=${chip.action}
                  ></mc-chip>`)}
            </div>
          </div>`;
		})}
      ${rows.length === 1 ? b`<div class="label">${lt(difficultySetLine(rows[0]))}</div>` : A}
    </div>`;
	}
	#cards(input) {
		const slots = Math.max(3, input.cards.length + (input.setChoices.length > 0 ? 1 : 0));
		return b`<div class="cards" style=${`--slots:${slots}`}>
      ${c(input.cards, (card) => card.id, (card) => b`<mc-press-card
            .stop=${`difficulty:${card.id}`}
            ?selected=${input.selected === card.id}
            .action=${{
			type: "difficulty",
			id: card.id
		}}
          >
            <div class="name">${card.name}</div>
            <div class="meta">${card.description}</div>
          </mc-press-card>`)}
      ${input.setChoices.length > 0 ? this.#setsCard(input.setChoices) : A}
    </div>`;
	}
	#strip(input) {
		return b`<div class="strip">
      ${c(input.cards, (card) => card.id, (card) => b`<mc-chip
            .stop=${`difficulty:${card.id}`}
            label=${card.name}
            ?selected=${input.selected === card.id}
            .action=${{
			type: "difficulty",
			id: card.id
		}}
          ></mc-chip>`)}
    </div>`;
	}
	#towerDefense(input, phone) {
		const td = input.towerDefense;
		if (!td.offered) return A;
		const meta = t(td.on ? "tableSetup.td.on" : "tableSetup.td.off", { n: td.perHero });
		const action = { type: "tower-defense" };
		return phone ? b`<mc-check-row
          .stop=${"towerDefenseSetupDamage"}
          name=${t("tableSetup.td.name")}
          meta=${meta}
          ?checked=${td.on}
          .action=${action}
        ></mc-check-row>` : b`<mc-press-card class="span2" .stop=${"towerDefenseSetupDamage"} ?selected=${td.on} .action=${action}>
          <div class="name">${t("tableSetup.td.name")}</div>
          <div class="meta tdmeta">${meta}</div>
        </mc-press-card>`;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		const phone = this.mode === "phone";
		return b`
      <mc-section-heading label=${t("tableSetup.difficulty")} ?onink=${this.onink}></mc-section-heading>
      ${phone ? this.#strip(input) : this.#cards(input)}
      ${phone && input.setChoices.length > 0 ? this.#setsCard(input.setChoices) : A}
      <div class="opts">
        ${c(input.optionRows, (row) => row.id, (row) => b`<mc-option-card class=${row.span === 2 ? "span2" : ""} .row=${row}></mc-option-card>`)}
        ${this.#towerDefense(input, phone)}
      </div>
    `;
	}
};
// src/components/table-setup/mc-setup-difficulty/mc-setup-difficulty.ts
if (!customElements.get("mc-setup-difficulty")) customElements.define("mc-setup-difficulty", McSetupDifficulty);
// src/components/table-setup/mc-setup-encounter/mc-setup-encounter.styles.ts
var McSetupEncounterStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	SetTypeStyles,
	i`
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .panels {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
    .panel {
      background: var(--mc-fill-card);
      border: 1.5px solid color-mix(in srgb, var(--mc-line-ink) 45%, transparent);
      color: var(--mc-text-ink);
      padding: 8px 10px 10px;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    :host([mode="phone"]) .panel {
      border: 2.5px solid var(--mc-line-ink);
      padding: 10px 12px;
    }
    .nemesis {
      background: var(--mc-fill-parchment);
    }
    .title {
      margin-bottom: 4px;
    }
    .row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      font-size: 14px;
      line-height: 1.3;
    }
    .row-label {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .count {
      font-weight: 700;
    }
    .row.red {
      color: var(--mc-text-red);
    }
    hr {
      width: 100%;
      height: 1px;
      border: 0;
      margin: 6px 0;
      background: color-mix(in srgb, var(--mc-line-ink) 45%, transparent);
    }
    .sentence {
      font-size: 14px;
      line-height: 1.3;
    }
    .quiet {
      opacity: 0.7;
    }
    .foot {
      margin-top: auto;
      padding-top: 8px;
    }
  `
];
// src/components/table-setup/mc-setup-encounter/McSetupEncounter.ts
/**
* # Setup encounter deck section
* The encounter deck section ("the encounter deck you're building"): Composition (the obligations row in red), What's in
* there and the parchment nemesis panel side by side when wide; one bordered panel on a phone. Read-only: it draws
* `EncounterInput` and raises no events. The panels take the height their rows need; the page scrolls.
*
* @element mc-setup-encounter
* @prop input - What it shows (`EncounterInput`).
* @attr mode - wide | phone.
* @attr onink - The ground is ink: the heading is drawn in paper.
*/
var McSetupEncounter = class extends i$1 {
	static styles = McSetupEncounterStyles;
	static properties = {
		input: { attribute: false },
		mode: {
			type: String,
			reflect: true
		},
		onink: { type: Boolean }
	};
	constructor() {
		super();
		this.input = null;
		this.mode = "wide";
		this.onink = false;
	}
	/** One count row: its label (red for obligations) at the left, the number at the right. */
	#rows(rows) {
		return rows.map((row) => b`<div class="row ${row.red ? "red" : ""}">
          <span class="row-label">${row.label}</span><span class="count">${row.shown ?? String(row.count)}</span>
        </div>`);
	}
	#panel(title, rows) {
		return b`<div class="panel">
      <div class="label title">${title}</div>
      ${this.#rows(rows)}
    </div>`;
	}
	#nemesis(input) {
		const nemesis = input.nemesis;
		return b`<div class="panel nemesis">
      <div class="label title">${t("tableSetup.nemesisHeld")}</div>
      ${nemesis ? b`<div class="sentence">${nemesis.sentence}</div>
              <div class="label foot">${t("tableSetup.standby", { n: nemesis.totalCards })}</div>` : b`<div class="sentence quiet">${t("tableSetup.nemesisNone")}</div>`}
    </div>`;
	}
	#phone(input) {
		const both = input.composition.length > 0 && input.whatsInThere.length > 0;
		return b`<div class="panel">
      ${this.#rows(input.composition)}${both ? b`<hr />` : A}${this.#rows(input.whatsInThere)}
      ${input.nemesis ? b`<div class="label foot">${t("tableSetup.standby", { n: input.nemesis.totalCards })}</div>` : A}
    </div>`;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		const phone = this.mode === "phone";
		return b`<mc-section-heading
        label=${t(phone ? "tableSetup.encounterShort" : "tableSetup.encounter")}
        right=${phone ? "" : t("tableSetup.encounterCount", { n: input.deckSize })}
        ?onink=${this.onink}
      ></mc-section-heading>
      ${phone ? this.#phone(input) : b`<div class="panels">
              ${this.#panel(t("tableSetup.composition"), input.composition)}
              ${this.#panel(t("tableSetup.whatsInThere"), input.whatsInThere)} ${this.#nemesis(input)}
            </div>`}`;
	}
};
// src/components/table-setup/mc-setup-encounter/mc-setup-encounter.ts
if (!customElements.get("mc-setup-encounter")) customElements.define("mc-setup-encounter", McSetupEncounter);
// src/view/civil-war-table-summary.ts
/**
* Table setup's modular section for a Civil War scenario (docs/phase7-wave10-client.md 2.10, task C8): a read-only
* summary of the build in place of the fixed-count picker, with one "Edit scenario" control that returns to the builder.
* The words are the builder's own review lines (`BuilderView.summary`), not re-derived here, so a blind build is masked
* exactly as the builder masks it ("Stage 2: hidden", "Modular sets: 4 hidden").
*/
/** The focus stop / tile id of the Edit control (`modular:<id>` on Table setup). */
var EDIT_SCENARIO_ID = "civil-war-edit";
var summarySectionTitle = () => t("civilWar.yourScenario");
/** The summary for the draft, or null when it is not a Civil War scenario (or the build is not readable). */
function civilWarTableSummaryOf(draft, ctx) {
	if (!draft.civilWar) return null;
	const offer = ctx.offer ?? offerOf(draft);
	const view = builderViewOf(draft, {
		...ctx,
		offer
	});
	if (!view) return null;
	const [build = "", ...rest] = view.summary;
	return {
		build,
		rows: rest.map((line, index) => {
			const at = line.indexOf(": ");
			return at < 0 ? {
				id: `row${index}`,
				label: t("civilWar.summaryBuild"),
				value: line
			} : {
				id: `row${index}`,
				label: line.slice(0, at),
				value: line.slice(at + 2)
			};
		}),
		editLabel: t("civilWar.editScenario"),
		setCount: effectiveSetIds(draft, offer).length
	};
}
// src/components/table-setup/mc-setup-modulars/mc-setup-modulars.styles.ts
var McSetupModularsStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	SetTypeStyles,
	i`
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    mc-section-heading mc-chip {
      flex: none;
      width: 90px;
      --chip-height: 30px;
      --chip-size: 13px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(var(--tile-min, 280px), 1fr));
      gap: 8px;
    }
    .grid > .group-label {
      grid-column: 1 / -1;
      margin-top: 6px;
    }
    .list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .required {
      background: var(--mc-fill-ink);
      color: var(--mc-text-paper);
      padding: 8px 10px;
      min-height: 58px;
    }
    .required .name {
      --name-size: 15px;
    }
    .required .label {
      margin-top: 4px;
    }
    .info {
      background: var(--mc-fill-card);
      border: 1.5px solid color-mix(in srgb, var(--mc-line-ink) 70%, transparent);
      padding: 8px 10px;
      min-height: 58px;
    }
    .info .name {
      --name-size: 15px;
    }
    .info .label {
      margin-top: 4px;
    }
    .group-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      min-height: 44px;
      padding: 0 4px;
    }
    .group-row .label {
      opacity: 1;
      font-size: var(--mc-small-11, 11px);
    }
    mc-set-tile {
      --tile-height: 66px;
    }
    :host([mode="phone"]) mc-set-tile {
      --tile-height: 64px;
    }
    .hood {
      margin-top: 8px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .hood-tile .name {
      --name-size: 15px;
    }
    .hood-tile .label {
      margin-top: 4px;
    }
  `
];
// src/components/table-setup/mc-setup-modulars/McSetupModulars.ts
/**
* # Setup modular sets section
* The Modular sets section: the header with its Random draw, the picker (the scenario's required set(s), then every
* candidate under its group's label; a Civil War build's read-only summary in its place) and The Hood's own set-aside
* sets. Wide: a grid of set tiles. Phone: a list where each labeled group is a Show / Hide row. It draws what `input` says;
* the tiles (`mc-set-tile`, neutral: its `mc-set-tile` event is mapped here to `modular-toggle` and `modular-cards`) and controls raise `mc-setup` events
* `modular-random`, `hood-toggle`, `edit-scenario`, `group-toggle`).
*
* @element mc-setup-modulars
* @prop input - What it shows (`ModularsInput`).
* @attr mode - wide | phone.
* @attr onink - The ground is ink: headings are drawn in paper.
* @fires mc-setup - `SetupEventDetail`.
*/
var McSetupModulars = class extends i$1 {
	static styles = McSetupModularsStyles;
	static properties = {
		input: { attribute: false },
		mode: {
			type: String,
			reflect: true
		},
		onink: { type: Boolean }
	};
	constructor() {
		super();
		this.input = null;
		this.mode = "wide";
		this.onink = false;
		setupRelay(this);
	}
	#tileOf(input, option) {
		const barred = option.disabledReason !== null;
		return {
			id: option.id,
			name: option.name,
			label: lt(modularCardLabel(option)),
			selected: option.selected,
			barred,
			dim: barred && !option.selected,
			picture: option.kind === "random" ? null : input.pictures.get(option.id) ?? null
		};
	}
	/** The neutral tile's `toggle` and `cards` are this screen's `modular-toggle` and `modular-cards`. */
	#tileSaid = (event) => {
		event.stopPropagation();
		const { type, id } = event.detail;
		this.dispatchEvent(setupEvent({
			type: type === "toggle" ? "modular-toggle" : "modular-cards",
			id
		}));
	};
	#tile(input, option) {
		return b`<mc-set-tile
      .tile=${this.#tileOf(input, option)}
      .mode=${this.mode}
      @mc-set-tile=${this.#tileSaid}
    ></mc-set-tile>`;
	}
	#requiredWide(input) {
		return input.required.map((set) => b`<div class="required">
          <div class="name">${set.name}</div>
          <div class="label">${lt(requiredCardLabel(input.villainName, set.cardCount))}</div>
        </div>`);
	}
	#requiredPhone(input) {
		return input.required.map((set) => b`<mc-check-row
          locked
          name=${set.name}
          meta=${t("tableSetup.requiredBy", { villain: input.villainName })}
        ></mc-check-row>`);
	}
	/** A Civil War build's summary lines and its "Edit scenario" control, in place of the picker. */
	#summary(input, phone) {
		const cw = input.cw;
		const edit = { type: "edit-scenario" };
		const stop = `modular:${EDIT_SCENARIO_ID}`;
		const rows = cw.rows.map((row) => phone ? b`<mc-check-row name=${row.label} meta=${row.value} locked></mc-check-row>` : b`<div class="info">
            <div class="name">${row.label}</div>
            <div class="label">${row.value}</div>
          </div>`);
		const control = phone ? b`<mc-press-card .stop=${stop} .action=${edit}><div class="name">${cw.editLabel}</div></mc-press-card>` : b`<mc-press-card .stop=${stop} selected .action=${edit}>
          <div class="name">${cw.editLabel}</div>
        </mc-press-card>`;
		return b`<div class=${phone ? "list" : "grid"}>${rows}${control}</div>`;
	}
	/** The wide picker: required tiles, then each labeled group's tiles under its label with the group's count. */
	#grid(input) {
		const out = [];
		let next = 0;
		for (const section of modularSectionsFor(input.required.length, input.options)) {
			if (section.id === "required") {
				next += section.itemCount;
				continue;
			}
			if (section.label) out.push(b`<div class="label group-label">${section.label}</div>`);
			for (const option of input.options.slice(next - input.required.length, next - input.required.length + section.itemCount)) out.push(this.#tile(input, option));
			next += section.itemCount;
		}
		return b`<div class="grid">${this.#requiredWide(input)}${out}</div>`;
	}
	/** The phone's picker: the locked required rows, then a Show / Hide row per labeled group and its tiles while it is open. */
	#list(input) {
		const groups = new Map(modularGroupsOf(input.options).map((group) => [group.id, group]));
		const open = (group) => input.openGroups.get(group.id) ?? groupStartsOpen(group);
		const rows = [];
		const announced = /* @__PURE__ */ new Set();
		for (const option of input.options) {
			const group = groups.get(option.groupId);
			if (group && !announced.has(group.id)) {
				announced.add(group.id);
				rows.push(this.#groupRow(group, open(group)));
			}
			if (!group || open(group)) rows.push(this.#tile(input, option));
		}
		return b`<div class="list">${this.#requiredPhone(input)}${rows}</div>`;
	}
	#groupRow(group, open) {
		const chosen = group.selectedCount > 0 ? t("tableSetup.chosen", { n: group.selectedCount }) : "";
		return b`<mc-press-card
      .stop=${`modulargroup:${group.id}`}
      .action=${{
			type: "group-toggle",
			id: group.id,
			open: !open
		}}
    >
      <div class="group-row">
        <span class="label">${group.label} · ${tPlural("tableSetup.sets", group.count)}${chosen}</span>
        <span class="label">${t(open ? "tableSetup.hide" : "tableSetup.show")}</span>
      </div>
    </mc-press-card>`;
	}
	#hoodTile(option) {
		const label = option.included ? t("tableSetup.hoodIn", { label: lt(modularCardLabel({
			selected: true,
			cardCount: option.cardCount,
			descriptor: option.descriptor
		})) }) : t("tableSetup.hoodAside", { cards: tPlural("tableSetup.cardsN", option.cardCount) });
		const action = {
			type: "hood-toggle",
			id: option.id
		};
		return this.mode === "phone" ? b`<mc-check-row
          .stop=${`hoodSet:${option.id}`}
          name=${option.name}
          meta=${label}
          ?checked=${option.included}
          .action=${action}
        ></mc-check-row>` : b`<mc-press-card
          class="hood-tile"
          .stop=${`hoodSet:${option.id}`}
          ?selected=${option.included}
          .action=${action}
        >
          <div class="name">${option.name}</div>
          <div class="label">${label}</div>
        </mc-press-card>`;
	}
	#hood(input, phone) {
		if (input.hood.length === 0) return A;
		const included = input.hood.filter((option) => option.included).length;
		const right = phone ? t("tableSetup.hoodChoose") : t("tableSetup.hoodCount", {
			included,
			total: input.hood.length
		});
		return b`<div class="hood">
      <mc-section-heading label=${t("tableSetup.hoodTitle")} right=${right} ?onink=${this.onink}></mc-section-heading>
      <div class=${phone ? "list" : "grid"}>
        ${c(input.hood, (option) => option.id, (option) => this.#hoodTile(option))}
      </div>
    </div>`;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		const phone = this.mode === "phone";
		return b`
      <mc-section-heading
        label=${input.cw ? summarySectionTitle() : t("tableSetup.modular")}
        right=${input.right}
        ?onink=${this.onink}
      >
        ${input.randomSets ? b`<mc-chip
                .stop=${"modular:random-draw"}
                label=${t("tableSetup.random")}
                .action=${{ type: "modular-random" }}
              ></mc-chip>` : A}
      </mc-section-heading>
      ${input.cw ? this.#summary(input, phone) : phone ? this.#list(input) : this.#grid(input)}
      ${this.#hood(input, phone)}
    `;
	}
};
// src/components/table-setup/mc-setup-modulars/mc-setup-modulars.ts
if (!customElements.get("mc-setup-modulars")) customElements.define("mc-setup-modulars", McSetupModulars);
// src/components/table-setup/mc-setup-seat/mc-setup-seat.styles.ts
var McSetupSeatStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	SetTypeStyles,
	i`
    :host {
      container-type: inline-size;
      min-width: 0;
      position: relative;
    }
    .card {
      height: 100%;
      min-height: var(--seat-height, 60px);
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 6px 6px 10px;
      background: var(--mc-fill-card);
      border: 1.5px solid color-mix(in srgb, var(--mc-line-ink) 60%, transparent);
    }
    :host([selected]) .card {
      border-color: var(--mc-line-ink);
    }
    /* Where the first player token rests: an empty ring on everyone else, the token itself on the first player. */
    .spot {
      flex: none;
      position: relative;
      width: 30px;
      height: 30px;
    }
    .spot::before {
      content: "";
      position: absolute;
      inset: 2px;
      border-radius: 50%;
      border: 1.5px solid color-mix(in srgb, var(--mc-line-ink) 60%, transparent);
    }
    :host([selected]) .spot::before {
      display: none;
    }
    ::slotted(mc-first-player-token) {
      position: absolute;
      inset: -5px;
      width: auto;
      height: auto;
    }
    .avatar {
      flex: none;
      width: 48px;
      height: 48px;
    }
    .avatar mc-picture-tile {
      display: block;
      width: 100%;
      height: 100%;
    }
    .text {
      flex: 1;
      min-width: 0;
    }
    .text .name {
      --name-size: 14px;
    }
    .text .label {
      margin-top: 4px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    /* The phone's chip: YOU / S2 over the hero's name, an ink fill when first player, the token on its top right corner. */
    :host([mode="phone"]) .card {
      min-height: 56px;
      justify-content: center;
      text-align: center;
      padding: 4px;
      border: 2.5px solid var(--mc-line-ink);
    }
    :host([mode="phone"][selected]) .card {
      background: var(--mc-fill-ink);
      color: var(--mc-text-paper);
    }
    :host([mode="phone"]) .spot {
      position: absolute;
      top: -10px;
      right: -8px;
      width: 34px;
      height: 34px;
      z-index: 1;
    }
    :host([mode="phone"]) .spot::before {
      display: none;
    }
    :host([mode="phone"]) .avatar {
      display: none;
      width: 44px;
      height: 44px;
    }
    @container (min-width: 160px) {
      :host([mode="phone"]) .avatar {
        display: block;
      }
    }
    :host([mode="phone"]) .text .name {
      --name-size: 15px;
    }
  `
];
// src/components/table-setup/mc-setup-seat/McSetupSeat.ts
/**
* # Setup seat
* One seat of the table, itself the control that makes it first player: the hero's picture, its name and "First player" /
* "Seat N" (wide), or a compact chip (phone) with "YOU" / "S2" over the hero's name. It leaves a `token` slot, the spot
* where the first player token rests: the seating section puts the token into the first player's slot. A mouse over the
* hero's picture raises the card hover for the identity card (`watchCard`).
*
* @element mc-setup-seat
* @prop input - The seat and its picture (`SeatInput`).
* @attr mode - wide | phone.
* @attr selected - It holds the first player token.
* @prop action - What a tap raises (`mc-pressed`).
* @slot token - The first player token, when this seat holds it.
*/
var McSetupSeat = class extends McPress {
	static styles = McSetupSeatStyles;
	static properties = {
		...McPress.properties,
		input: { attribute: false },
		mode: {
			type: String,
			reflect: true
		},
		selected: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.input = null;
		this.mode = "wide";
		this.selected = false;
		new CardWatchController(this, ".avatar", () => {
			const id = this.input?.seat.identityCardId;
			return id ? { cardId: id } : null;
		});
	}
	willUpdate(changed) {
		if (changed.has("input")) this.selected = this.input?.seat.selected ?? false;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		const { seat, picture } = input;
		const phone = this.mode === "phone";
		return b`<div class="card">
      <span class="spot"><slot name="token"></slot></span>
      <div class="avatar">
        <mc-picture-tile .picture=${picture} frame="1.5" ground="ink"></mc-picture-tile>
      </div>
      <div class="text">
        <div class="name">${phone ? seat.chipLabel : seat.name}</div>
        <div class="label">${phone ? seat.name : seat.meta}</div>
      </div>
    </div>`;
	}
};
// src/components/table-setup/mc-setup-seat/mc-setup-seat.ts
if (!customElements.get("mc-setup-seat")) customElements.define("mc-setup-seat", McSetupSeat);
// src/dom/reconnect-update.ts
/**
* # Reconnect update
* A reactive controller for an element whose `updated()` reconciles something it removes on disconnect (an imperative
* child, an observer): reattaching the same instance with unchanged properties schedules no update of its own, so this
* asks for one, and `updated()` restores what the disconnect dropped. The same lifecycle `NearViewController` follows.
*/
var ReconnectUpdate = class {
	#host;
	constructor(host) {
		this.#host = host;
		host.addController(this);
	}
	hostConnected() {
		if (this.#host.hasUpdated) this.#host.requestUpdate();
	}
};
var REST = {
	x: 0,
	y: 0
};
/** The flight from `from` (an offset from the resting place) to rest, or null for an instant style or no move. */
function flightFrom(style, from) {
	if (!from) return null;
	const durationMs = tokenMotionDurationMs(style, from, REST);
	if (durationMs <= 0) return null;
	return {
		frames: Array.from({ length: 33 }, (_, i) => tokenMotionFrame(style, from, REST, i / 32)),
		durationMs
	};
}
// src/components/table-setup/mc-setup-seating/mc-setup-seating.styles.ts
var McSetupSeatingStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	SetTypeStyles,
	i`
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    mc-section-heading mc-chip {
      flex: none;
      width: 90px;
      --chip-height: 30px;
      --chip-size: 13px;
    }
    .seats {
      display: grid;
      grid-template-columns: repeat(var(--seats, 2), minmax(0, 1fr));
      gap: 10px;
    }
    :host([mode="phone"]) .seats {
      gap: 6px;
    }
    mc-setup-seat {
      --seat-height: 60px;
    }
    .random {
      --chip-height: 56px;
      --chip-size: 12px;
      --chip-border: dashed;
      --chip-fill: transparent;
      --chip-line: var(--mc-line-ink);
    }
    .note {
      font-size: 13px;
      line-height: 1.3;
    }
  `
];
// src/components/table-setup/mc-setup-seating/McSetupSeating.ts
var TOKEN_URL = `/assets/first-player-token.svg`;
/** Whether the player (or the system) asks for less motion: the token then fades in at its new seat. */
var prefersLess = () => appSession().settings.reducedMotion || (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
/**
* # Setup seating section
* The Seating section: one seat (`mc-setup-seat`) per seated deck and a Random control (on the header line when wide, a
* dashed cell in the row on a phone). The first player token (`mc-first-player-token`) is one element that this section
* moves into the first player's `token` slot; when the first player changes it flies FLIP-style from the old seat to the
* new one (a rect is read only for that). The token takes no press: the seat under it is the control. In a room the
* players bring their own heroes, so only a note about the seats shows.
*
* @element mc-setup-seating
* @prop input - What it shows (`SeatingInput`).
* @attr mode - wide | phone.
* @attr onink - The ground is ink: the heading is drawn in paper.
* @fires mc-setup - `seat-pick` `{ index }`, `seat-roll`.
*/
var McSetupSeating = class extends i$1 {
	static styles = McSetupSeatingStyles;
	static properties = {
		input: { attribute: false },
		mode: {
			type: String,
			reflect: true
		},
		onink: { type: Boolean }
	};
	#token = null;
	/** Where the token was drawn just before this update, for the flight to its new seat. */
	#before = null;
	#index = null;
	/** Bumped by every placement and by a detach: a flight waiting on a seat's render flies only while it is still the newest. */
	#placement = 0;
	constructor() {
		super();
		this.input = null;
		this.mode = "wide";
		this.onink = false;
		setupRelay(this);
		new ReconnectUpdate(this);
	}
	willUpdate() {
		this.#before = this.#token?.isConnected ? this.#token.getBoundingClientRect() : null;
	}
	updated(_changed) {
		this.#placeToken();
	}
	disconnectedCallback() {
		this.#placement++;
		this.#token?.rest();
		this.#token?.remove();
		this.#token = null;
		this.#index = null;
		super.disconnectedCallback();
	}
	#seatElements() {
		return [...this.renderRoot.querySelectorAll("mc-setup-seat")];
	}
	/** Moves the token into the first player's slot, and flies it from where it was when that is another seat. */
	async #placeToken() {
		const placement = ++this.#placement;
		if (!this.isConnected) return;
		const input = this.input;
		const seats = this.#seatElements();
		const at = input && !input.room ? input.seats.findIndex((seat) => seat.selected) : -1;
		const target = at >= 0 ? seats[at] : void 0;
		if (!target || !input) {
			this.#token?.rest();
			this.#token?.remove();
			this.#index = null;
			return;
		}
		const token = this.#token ?? (() => {
			const made = document.createElement("mc-first-player-token");
			made.src = TOKEN_URL;
			made.label = t("tableSetup.firstTokenLabel");
			made.slot = "token";
			return this.#token = made;
		})();
		token.label = t("tableSetup.firstTokenLabel");
		const before = this.#before;
		const moved = this.#index !== null && this.#index !== at;
		this.#index = at;
		if (token.parentElement === target) return;
		target.append(token);
		if (!moved || !before) return;
		await target.updateComplete;
		if (placement !== this.#placement || !this.isConnected || token.parentElement !== target) return;
		const after = token.getBoundingClientRect();
		const style = effectiveTokenMotion(appSession().settings);
		const reduced = prefersLess() && style !== "instant";
		token.fly(reduced ? null : flightFrom(style, flipOffset(before, after)), reduced);
	}
	/** What an e2e reads: which seat holds the token, its drawn body (its flight transform included), its resting box and whether it flies. */
	probe() {
		const token = this.#token;
		if (!token?.isConnected || this.#index === null) return null;
		const body = token.renderRoot.querySelector(".token");
		return {
			index: this.#index,
			drawn: body ?? token,
			at: token,
			flying: token.flying
		};
	}
	render() {
		const input = this.input;
		if (!input) return A;
		const phone = this.mode === "phone";
		const heading = t(phone ? "tableSetup.firstPlayerHead" : "tableSetup.seating");
		if (input.room) return b`<mc-section-heading label=${heading} ?onink=${this.onink}></mc-section-heading>
        <div class="note">${tPlural("room.setup.seatsNote", input.seats.length)}</div>`;
		const random = b`<mc-chip
      class=${phone ? "random" : ""}
      .stop=${"first-player:random"}
      label=${t("tableSetup.random")}
      .action=${{ type: "seat-roll" }}
    ></mc-chip>`;
		return b`<mc-section-heading label=${heading} ?onink=${this.onink}>
        ${phone ? A : random}
      </mc-section-heading>
      <div class="seats" style=${`--seats:${input.seats.length + (phone ? 1 : 0)}`}>
        ${c(input.seats, (seat) => seat.index, (seat) => b`<mc-setup-seat
              .stop=${`first-player:${seat.index}`}
              .mode=${this.mode}
              .input=${{
			seat,
			picture: input.pictures.get(seat.index) ?? null
		}}
              .action=${{
			type: "seat-pick",
			index: seat.index
		}}
            ></mc-setup-seat>`)}
        ${phone ? random : A}
      </div>`;
	}
};
// src/components/table-setup/mc-setup-seating/mc-setup-seating.ts
if (!customElements.get("mc-setup-seating")) customElements.define("mc-setup-seating", McSetupSeating);
// src/components/table-setup/mc-setup-summary/mc-setup-summary.styles.ts
var McSetupSummaryStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	SetTypeStyles,
	i`
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
      color: var(--mc-text-paper);
    }
    :host([mode="phone"]) {
      color: var(--mc-text-ink);
    }
    .rows {
      display: flex;
      flex-direction: column;
      gap: 3px;
      margin-bottom: 6px;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
    }
    .row .label {
      flex: none;
    }
    .row .value {
      min-width: 0;
      text-align: right;
      font-weight: 700;
      font-size: 14px;
    }
    hr {
      width: 100%;
      border: 0;
      height: 1px;
      margin: 0;
      background: color-mix(in srgb, var(--mc-text-paper) 45%, transparent);
    }
    .seed {
      display: flex;
      gap: 10px;
      align-items: stretch;
    }
    .seed mc-text-field {
      flex: 1;
      min-width: 0;
      height: 44px;
    }
    .seed mc-chip {
      flex: none;
      width: 90px;
      --chip-size: 13px;
      --chip-fill: var(--mc-fill-ink);
      --chip-color: var(--mc-text-paper);
      --chip-line: var(--mc-text-paper);
    }
    .help {
      font-size: 13px;
      line-height: 1.3;
      opacity: 0.8;
    }
    .villain {
      flex: 1 1 200px;
      min-height: 120px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .villain mc-picture-tile {
      flex: 1;
      min-height: 0;
      display: block;
    }
    .villain .pic {
      flex: 1;
      min-height: 0;
      display: flex;
    }
    .villain .pic mc-picture-tile {
      width: 100%;
    }
    /* The phone's seed row: a parchment card with the name, a caption, the field and Reroll. */
    .seedcard {
      background: var(--mc-fill-parchment);
      border: 2.5px solid var(--mc-line-ink);
      padding: 8px 12px 12px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .seedcard .name {
      --name-size: 15px;
    }
    .seedcard .seed mc-chip {
      --chip-line: var(--mc-line-ink);
    }
    :host([mode="phone"]) .seedcard {
      margin-top: 0;
    }
  `
];
// src/components/table-setup/mc-setup-summary/McSetupSummary.ts
/** The rows the engine's summary has: any more are not shown. */
var SUMMARY_ROWS = 7;
/**
* # Setup summary section
* The "game you'll get" section: the engine's own summary of the game being set up (label over value, paper on ink), the
* shuffle seed with Reroll and the villain's picture. On a phone it is the seed card. The watch toggle and the one red
* action, Deal it out, are the deal bar's (`mc-setup-deal-bar`), pinned together. The seed field's text and caret are the scene's: it raises `seed-input` and `seed-focus` and is handed the text back.
*
* @element mc-setup-summary
* @prop input - What it shows (`SummaryInput`).
* @attr mode - wide (the ink sidebar) | phone (paper, in the page's flow).
* @fires mc-setup - `seed-input`, `seed-focus`, `reroll`.
*/
var McSetupSummary = class extends i$1 {
	static styles = McSetupSummaryStyles;
	static properties = {
		input: { attribute: false },
		mode: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.input = null;
		this.mode = "wide";
		setupRelay(this);
		new CardWatchController(this, ".villain .pic", () => {
			const id = this.input?.villain?.cardId;
			return id ? { cardId: id } : null;
		});
	}
	/** The scene's hand on the field: Enter on the seed stop puts the caret in it. */
	focusSeed() {
		this.renderRoot.querySelector("mc-text-field")?.focusInput();
	}
	/** Takes the caret out of the field (a pad's B, A or Start). */
	blurSeed() {
		this.renderRoot.querySelector("mc-text-field")?.blurInput();
	}
	#typed = (event) => {
		event.stopPropagation();
		this.dispatchEvent(setupEvent({
			type: "seed-input",
			value: event.detail.value
		}));
	};
	#focused = (event) => {
		event.stopPropagation();
		this.dispatchEvent(setupEvent({
			type: "seed-focus",
			focused: event.detail.focused
		}));
	};
	#seed(input) {
		return b`<div class="seed">
      <mc-text-field
        data-stop="seed"
        .value=${input.seedText}
        placeholder=${t("tableSetup.seedPlaceholder")}
        @mc-input=${this.#typed}
        @mc-field-focus=${this.#focused}
      ></mc-text-field>
      <mc-chip .stop=${"reroll"} label=${t("tableSetup.reroll")} .action=${{ type: "reroll" }}></mc-chip>
    </div>`;
	}
	#villain(input) {
		const villain = input.villain;
		if (!villain) return A;
		return b`<div class="villain">
      <div class="label">${t("tableSetup.villain", { name: villain.name })}</div>
      <div class="pic"><mc-picture-tile .picture=${villain.picture} frame="2" ground="ink"></mc-picture-tile></div>
    </div>`;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		if (this.mode === "phone") return b`<mc-section-heading label=${t("tableSetup.seed")}></mc-section-heading>
        <div class="seedcard">
          <div class="name">${t("tableSetup.seed")}</div>
          <div class="label">${t("tableSetup.seedCaption")}</div>
          ${this.#seed(input)}
        </div>`;
		return b`<mc-section-heading label=${t("tableSetup.summary")} onink></mc-section-heading>
      <div class="rows">
        ${input.rows.slice(0, SUMMARY_ROWS).map((row) => b`<div class="row">
                <span class="label">${row.label}</span><span class="value">${row.value}</span>
              </div>`)}
      </div>
      <hr />
      ${this.#seed(input)}
      <div class="help">${t("tableSetup.seedHelp")}</div>
      ${this.#villain(input)}`;
	}
};
// src/components/table-setup/mc-setup-summary/mc-setup-summary.ts
if (!customElements.get("mc-setup-summary")) customElements.define("mc-setup-summary", McSetupSummary);
// src/views/table-setup/mc-table-setup-page/responsive.styles.ts
/**
* How the page lays itself out for each mode the scene sets from the screen's width (`mode`): wide is the paper body
* beside the ink sidebar; phone (also a tablet in portrait) is one scrolling paper page between the top bar and the
* pinned deal footer. Every rule is flow, grid or flex with native scrolling.
*/
var ResponsiveStyles = i`
  :host([mode="wide"]) .body {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 300px;
    grid-template-rows: minmax(0, 1fr);
    min-height: 0;
    flex: 1;
  }
  :host([mode="wide"]) .main {
    padding: 24px;
    gap: 20px;
  }
  :host([mode="wide"]) .side {
    margin: 24px 24px 24px 0;
    padding: 18px 16px 16px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-height: 0;
    overflow: hidden;
  }
  /* The summary scrolls when the screen is short; the deal bar under it stays in view and is no part of that scroller. */
  :host([mode="wide"]) .side mc-setup-summary {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
  }
  :host([mode="phone"]) .body {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
  }
  :host([mode="phone"]) .main {
    flex: 1;
    padding: 12px 16px 16px;
    gap: 14px;
  }
`;
// src/views/table-setup/mc-table-setup-page/mc-table-setup-page.styles.ts
var TableSetupPageStyles = [i`
    :host {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      box-sizing: border-box;
      font-family: var(--mc-font-body);
      color: var(--mc-text-ink);
      background-color: var(--mc-fill-paper);
      background-image: radial-gradient(
        circle,
        color-mix(in srgb, var(--mc-fill-ink) 10%, transparent) 1px,
        transparent 1.2px
      );
      background-size: 6px 6px;
      -webkit-font-smoothing: antialiased;
    }
    *,
    *::before,
    *::after {
      box-sizing: inherit;
    }
    /* The page's one scroller: the sections' own rows scroll with it, so no control sits over a scrolling region. */
    .main {
      display: flex;
      flex-direction: column;
      min-width: 0;
      min-height: 0;
      overflow-y: auto;
      overflow-x: clip;
      overscroll-behavior: contain;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: thin;
    }
    .main > * {
      flex: none;
    }
    :host([mode="phone"]) {
      background-image: none;
    }
  `, ResponsiveStyles];
// src/views/table-setup/mc-table-setup-page/mc-table-setup-page.ts
/**
* # Set up the table (page)
* Step 4 of 4: the whole screen, composed of its sections and nothing else. Difficulty, Modular sets, Seating and the
* encounter deck run down a natively scrolling body; the game summary (the seed, the watch toggle, the villain) and the
* deal bar sit in the ink sidebar beside it (wide) or follow the body, with the deal bar pinned as the footer (phone,
* which a tablet in portrait is too). It decides nothing: every change is the sections' own `mc-setup` event, which
* bubbles through it to the scene.
*
* @element mc-table-setup-page
* @prop input - What it shows (`TableSetupPageInput`).
* @attr mode - wide | phone, set by the scene from the screen's width.
* @fires mc-setup - `SetupEventDetail`, from the sections.
*/
var McTableSetupPage = class extends i$1 {
	static styles = TableSetupPageStyles;
	static properties = {
		input: { attribute: false },
		mode: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.input = null;
		this.mode = "wide";
	}
	/** The body's scroller (the modular tiles move in it), for the focus route and the e2e hook. */
	get scroller() {
		return this.renderRoot.querySelector(".main");
	}
	get #seating() {
		return this.renderRoot.querySelector("mc-setup-seating");
	}
	get #summary() {
		return this.renderRoot.querySelector("mc-setup-summary");
	}
	/** Where the first player token is and is drawn now (what an e2e reads). */
	tokenProbe() {
		return this.#seating?.probe() ?? null;
	}
	/** Puts the caret in the seed field. */
	focusSeed() {
		this.#summary?.focusSeed();
	}
	/** Takes the caret out of the seed field. */
	blurSeed() {
		this.#summary?.blurSeed();
	}
	render() {
		const input = this.input;
		if (!input) return A;
		const mode = this.mode;
		const difficulty = b`<mc-setup-difficulty .input=${input.difficulty} .mode=${mode}></mc-setup-difficulty>`;
		const modulars = b`<mc-setup-modulars .input=${input.modulars} .mode=${mode}></mc-setup-modulars>`;
		const seating = b`<mc-setup-seating .input=${input.seating} .mode=${mode}></mc-setup-seating>`;
		const encounter = b`<mc-setup-encounter .input=${input.encounter} .mode=${mode}></mc-setup-encounter>`;
		const summary = b`<mc-setup-summary .input=${input.summary} .mode=${mode}></mc-setup-summary>`;
		const deal = b`<mc-setup-deal-bar .input=${input.deal} .mode=${mode}></mc-setup-deal-bar>`;
		const phoneBar = mode === "phone";
		const bar = b`<mc-top-bar
      class="bar"
      ?compact=${phoneBar}
      .heading=${t("tableSetup.title")}
      .right=${t(phoneBar ? "tableSetup.stepShort" : "tableSetup.step")}
      .backLabel=${phoneBar ? "◂" : t("tableSetup.back")}
      .backName=${t("tableSetup.back")}
      .backGlyph=${hintGlyphOf(input.backGlyph)}
      @mc-press=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(setupEvent({ type: "back" }));
		}}
    ></mc-top-bar>`;
		if (mode === "phone") return b`${bar}
        <div class="body">
          <div class="main">${difficulty}${modulars}${seating}${summary}${encounter}</div>
          ${deal}
        </div>`;
		return b`${bar}
      <div class="body">
        <div class="main">${difficulty}${modulars}${seating}${encounter}</div>
        <aside class="side">${summary}${deal}</aside>
      </div>`;
	}
};
if (!customElements.get("mc-table-setup-page")) customElements.define("mc-table-setup-page", McTableSetupPage);
// src/progression/progression-scope.ts
function progressionScope() {
	const open = unlocks();
	return {
		isCycleOpen: (cycleId) => open.waveLock(cycleId) === null,
		officialPrintAndPlay: open.officialPrintAndPlay
	};
}
// src/view/modular-random.ts
/** Whether the scenario offers the Random button: it takes modular sets and has no pool of its own. */
function offersRandomModularSets(scenario, playerCount) {
	if (scenario.modularSetPool) return false;
	return modularPickRangeFor(scenario, playerCount).max > 0;
}
/**
* `count` sets drawn without repeats from the sets the table could pick by hand, or null when the scenario offers no
* Random button or has too few candidates. `random` returns a number in [0, 1), like `Math.random`.
*/
function randomModularSetIds(draft, scenario, cardsById, random = Math.random, context = {}) {
	const playerCount = draft.seats.length;
	if (!offersRandomModularSets(scenario, playerCount)) return null;
	const count = modularPickRangeFor(scenario, playerCount).max;
	const pool = modularSetOptionsFor(setModularSetIds(draft, []), scenario, cardsById, context).filter((option) => option.kind === "set" && option.disabledReason === null).map((option) => option.id);
	if (pool.length < count) return null;
	const picks = [];
	const left = [...pool];
	while (picks.length < count) {
		const index = Math.min(left.length - 1, Math.floor(random() * left.length));
		picks.push(left.splice(index, 1)[0]);
	}
	return picks;
}
/** The draft with its modular picks replaced by a random draw, or unchanged when the scenario offers no draw. */
function withRandomModularSets(draft, scenario, cardsById, random = Math.random, context = {}) {
	const picks = randomModularSetIds(draft, scenario, cardsById, random, context);
	return picks ? setModularSetIds(draft, picks) : draft;
}
// src/scenes/table-setup/changes.ts
function applySetupEvent(h, event) {
	/** Applies a draft change, then redraws. */
	const change = (next) => {
		h.setDraft(next(h.draft()));
		h.redraw();
	};
	switch (event.type) {
		case "back": return h.back();
		case "difficulty": return change((d) => setDifficulty(d, event.id));
		case "option": return change((d) => applySetupOption(d, event.action, void 0, installedSetupHouseRules(), progressionScope()));
		case "sets-sheet": return h.openSetsSheet();
		case "tower-defense": return change(toggleTowerDefenseSetupDamage);
		case "modular-toggle":
			change((d) => toggleModularSet(d, h.scenario(), event.id, void 0, h.allowMoreModular()));
			return reportRoomSetup("modular", h.draft().scenarioId);
		case "modular-random": return change((d) => withRandomModularSets(d, h.scenario(), currentCardsById(), Math.random, { scope: progressionScope() }));
		case "modular-cards": return h.openSetCards(event.id);
		case "hood-toggle": return change((d) => toggleHoodIncludedSet(d, h.scenario(), event.id));
		case "edit-scenario": return h.editScenario();
		case "group-toggle":
			h.openGroups().set(event.id, event.open);
			return h.redraw();
		case "seat-pick": return change((d) => setFirstPlayerIndex(d, event.index));
		case "seat-roll": return change((d) => setFirstPlayerIndex(d, rollFirstPlayerIndex(d.seed, d.seats.length)));
		case "reroll":
			h.setDraft(rerollSeed(h.draft()));
			h.rerolled(h.draft().seed);
			return h.redraw();
		case "watch": return h.toggleWatch();
		case "deal": return h.deal();
		case "seed-input": return h.seedInput(event.value);
		case "seed-focus": return h.seedFocus(event.focused);
	}
}
// src/scenes/table-setup/deal.ts
/** "Deal it out": starts the engine on the draft, then routes to the deal (or the scenario's intro), or back to a fix. */
async function dealIt(h) {
	if (h.blocked !== null) return;
	if (parseSeed(h.seedText) === null) return h.status("seed");
	if (roomSetupActive()) {
		keepRoomDraft(h.draft);
		h.leaving();
		h.stopRedraw();
		goToScreen(h.scene, SCENES.roomLobby);
		return;
	}
	h.working(true);
	const { store } = appSession();
	const config = toSessionConfig(h.draft, h.players, currentScenarios().find((s) => s.id === h.draft.scenarioId), tableRulesOf(appSession().settings));
	await store.start(h.watchable ? {
		...config,
		watchable: true
	} : config);
	if (!h.scene.sys.isActive()) return;
	if (store.state.status === "failed") {
		h.working(false);
		const problem = store.state.setupError;
		if (problem?.code === "illegal_deck") {
			const seat = problem.illegalDecks[0];
			h.stopRedraw();
			goToScreen(h.scene, SCENES.decks, {
				focusDeckId: (seat ? h.draft.seats[seat.seatIndex] : void 0) ?? null,
				message: seat?.problems[0]?.message ?? store.state.error ?? t("decks.stats.notLegal")
			});
			return;
		}
		h.status(store.state.error ?? "setup failed");
		return;
	}
	const seated = new Set(h.draft.seats);
	if (h.deckOptions.some((o) => seated.has(o.deck.id) && o.deck.source.kind === "userBuilt") && noteDeckFeat("playedBuilt")) refreshUnlocks().catch(() => false);
	h.stopRedraw();
	const scenarioId = h.draft.scenarioId;
	if (scenarioIntroFor(scenarioId) && introArtFor(ART_CATALOG, scenarioId)) {
		goToScreen(h.scene, SCENES.scenarioIntro, { scenarioId });
		return;
	}
	goToScreen(h.scene, SCENES.setupDeal);
}
// src/scenes/table-setup/dev-hook.ts
var HOOK = "__mcTableSetupDebug";
function installDevHook(input) {
	const { model: m } = input;
	window[HOOK] = {
		stops: () => [...input.stops()].map(([key, stop]) => ({
			key,
			...typeof stop.rect === "function" ? stop.rect() : stop.rect
		})),
		options: () => m.modularOptions.map((o) => ({
			id: o.id,
			kind: o.kind,
			name: o.name,
			selected: o.selected
		})),
		picks: () => [...effectiveModularSetIds(m.draft, m.scenario)],
		difficulty: () => m.draft.difficulty,
		firstPlayer: () => m.seats.find((s) => s.selected)?.index ?? null,
		modularViewport: input.viewport,
		/** Brings a stop into view in the page's scroller. */
		reveal: (key) => input.stops().get(key)?.ensureVisible?.(),
		modularHeader: () => m.modularRight,
		encounterDeckSize: () => m.encounterDeckSize,
		watchable: input.watchable,
		hoverShown: input.hover,
		summary: () => m.summaryRows.map((r) => [r.label, r.value]),
		firstPlayerToken: input.token
	};
}
function clearDevHook() {
	delete window[HOOK];
}
// src/scenes/table-setup/text/localize-model.ts
/** The view model with its words in the app language (`lt`): English passes through unchanged. */
var chip = (c) => ({
	...c,
	label: lt(c.label)
});
function row(r) {
	const control = r.control.kind === "stepper" ? {
		...r.control,
		down: chip(r.control.down),
		up: chip(r.control.up),
		valueLabel: lt(r.control.valueLabel)
	} : r.control.kind === "groups" ? {
		...r.control,
		groups: r.control.groups.map((g) => ({
			...g,
			...g.label ? { label: lt(g.label) } : {},
			chips: g.chips.map(chip)
		}))
	} : r.control;
	return {
		...r,
		name: lt(r.name),
		meta: lt(r.meta),
		control
	};
}
function localizeModel(m) {
	if (artLanguageNow() === "en") return m;
	return {
		...m,
		villainName: lt(m.villainName),
		difficultyCards: m.difficultyCards.map((c) => ({
			...c,
			name: lt(c.name),
			description: lt(c.description)
		})),
		setChoices: m.setChoices.map(row),
		optionRows: m.optionRows.map(row),
		allOptionRows: m.allOptionRows.map(row),
		requiredSets: m.requiredSets.map((r) => ({
			...r,
			name: lt(r.name)
		})),
		modularOptions: m.modularOptions.map((o) => ({
			...o,
			name: lt(o.name),
			groupLabel: o.groupLabel === null ? null : lt(o.groupLabel),
			disabledReason: o.disabledReason === null ? null : lt(o.disabledReason)
		})),
		hoodOptions: m.hoodOptions.map((o) => ({
			...o,
			name: lt(o.name)
		})),
		cw: m.cw ? {
			...m.cw,
			rows: m.cw.rows.map((r) => ({
				...r,
				label: lt(r.label),
				value: lt(r.value)
			})),
			build: lt(m.cw.build)
		} : null,
		compositionRows: m.compositionRows.map((r) => ({
			...r,
			label: lt(r.label),
			...r.shown ? { shown: lt(r.shown) } : {}
		})),
		whatsInThereRows: m.whatsInThereRows.map((r) => ({
			...r,
			label: lt(r.label),
			...r.shown ? { shown: lt(r.shown) } : {}
		})),
		nemesis: m.nemesis ? {
			...m.nemesis,
			sentence: lt(m.nemesis.sentence)
		} : null,
		summaryRows: m.summaryRows.map((r) => ({
			label: lt(r.label),
			value: lt(r.value)
		})),
		modularRight: lt(m.modularRight),
		seats: m.seats.map((s) => ({
			...s,
			name: lt(s.name)
		}))
	};
}
// src/scenes/table-setup/model.ts
/** Every encounter set's printed name, for the Standard and Expert chips. */
var POOL_SET_NAMES = new Map(POOL_ENCOUNTER_SETS.map((set) => [set.id, set.name]));
var scenarioOf = (draft) => scenarioOfDraft(draft, currentScenarios().find((s) => s.id === draft.scenarioId));
var deckOptionsOf = (saved) => seatableDeckOptionsOf(saved, currentPool(), POOL_VERSION, currentDeps());
function seatCellsOf(draft, options) {
	return draft.seats.map((deckId, index) => {
		const option = options.find((o) => o.deck.id === deckId);
		const first = draft.firstPlayerIndex === index || draft.firstPlayerIndex === null && index === 0;
		return {
			index,
			name: option?.identityName ?? "?",
			meta: first ? t("tableSetup.firstPlayer") : t("tableSetup.seatN", { n: index + 1 }),
			chipLabel: index === 0 ? t("tableSetup.you") : t("tableSetup.seatShort", { n: index + 1 }),
			identityCardId: option?.deck.identityCardId,
			selected: first
		};
	});
}
function buildModel(draft, saved) {
	const settings = appSession().settings;
	const scenario = scenarioOf(draft);
	const deckOptions = deckOptionsOf(saved);
	const players = roomSetupActive() ? deckOptions.filter((o) => o.seatable && o.deck.source.kind === "precon").slice(0, draft.seats.length).map((option) => corePlayerForSeat(option)) : draft.seats.map((deckId) => deckOptions.find((o) => o.deck.id === deckId)).filter((o) => o !== void 0).map((option) => corePlayerForSeat(option, draft.deckSwaps));
	const cards = currentCardsById();
	const cw = civilWarTableSummaryOf(draft, {
		cards,
		scenarios: currentScenarios(),
		encounterSets: POOL_ENCOUNTER_SETS
	});
	const requiredSets = cw ? [] : requiredEncounterSetsFor(scenario, cards);
	const modularOptions = cw ? [] : modularSetOptionsFor(draft, scenario, cards, {
		scope: progressionScope(),
		allowMore: settings.allowExtraModularSets
	});
	let dealBlocked = cw ? null : modularDealBlockOf(draft, scenario);
	const allOptionRows = setupOptionRowsOf(draft, POOL_SET_NAMES, void 0, installedSetupHouseRules(), progressionScope());
	const { setChoices, cards: optionRows } = splitOptionRows(allOptionRows);
	const hoodOptions = hasSetAsideModularChoice(scenario) ? hoodModularSetOptionsFor(draft, scenario, cards) : [];
	let compositionRows = [];
	let whatsInThereRows = [];
	let nemesis = null;
	let summaryRows = [];
	let encounterDeckSize = 0;
	let preview = null;
	let startStage;
	if (players.length > 0 && dealBlocked === null) {
		const options = toSessionConfig(draft, players, currentScenarios().find((s) => s.id === scenario.id), tableRulesOf(settings));
		let config = null;
		try {
			config = buildScenarioWithLoadedPacks(draft.scenarioId, options);
		} catch (error) {
			dealBlocked = error instanceof Error ? error.message : String(error);
		}
		if (config) {
			startStage = config.villainStartStageIndex;
			preview = tableSetupPreviewOf(config, scenario, draft.difficulty, cards, currentEncounterSets(), void 0, blindRevealOf(options, null), options.modes?.skirmish?.villainVersion);
			compositionRows = compositionRowsOf(preview.encounterDeck);
			whatsInThereRows = whatsInThereRowsOf(preview.encounterDeck);
			if (options.blind) whatsInThereRows = blindWhatsInThereRows(whatsInThereRows);
			nemesis = roomSetupActive() ? null : nemesisStandbyOf(preview.encounterDeck);
			summaryRows = gameSummaryRowsOf(preview, tableRulesOf(settings));
			encounterDeckSize = preview.encounterDeckSize;
		}
	}
	return {
		draft,
		scenario,
		villainName: scenarioDetailOf(scenario, cards, currentEncounterSets()).displayName,
		players,
		deckOptions,
		cw,
		requiredSets,
		modularOptions,
		dealBlocked,
		allOptionRows,
		setChoices,
		optionRows,
		towerDefense: hasTowerDefenseSetupDamageOption(scenario),
		hoodOptions,
		compositionRows,
		whatsInThereRows,
		nemesis,
		summaryRows,
		encounterDeckSize,
		preview,
		difficultyCards: difficultyCardsFor(scenario, draft.difficulty === "standard" && draft.easierStart ? startStage : void 0),
		modularRight: cw ? cw.build : modularHeaderRightLabel(scenario, requiredSets.length, draft.seats.length, pickedSetCount(modularOptions), settings.allowExtraModularSets && houseModularAllowed(scenario) ? houseSetCount(modularOptions) : null),
		pickedCount: cw ? cw.setCount : pickedSetCount(modularOptions) + houseSetCount(modularOptions),
		randomSets: !cw && offersRandomModularSets(scenario, draft.seats.length),
		seats: seatCellsOf(draft, deckOptions)
	};
}
/** The view model for the draft, with its words in the app language. */
var tableModelOf = (draft, saved) => localizeModel(buildModel(draft, saved));
// src/scenes/table-setup/footer-line.ts
/**
* The phone footer's one line: why the game cannot be dealt yet, or the villain at its stage ("Stage II", never a bare
* numeral beside the difficulty, which read as the Standard set chip), the difficulty, the heroes and the modular sets.
*/
function footerLineOf(facts) {
	if (facts.blocked) return facts.blocked;
	if (facts.stage === null) return `${facts.villainName} · ${facts.difficulty}`;
	return [
		t("tableSetup.villainStage", {
			name: facts.villainName,
			stage: facts.stage
		}),
		facts.difficulty,
		tPlural("tableSetup.heroes", facts.heroes),
		tPlural("tableSetup.modulars", facts.modulars)
	].join(" · ");
}
// src/scenes/table-setup/pictures.ts
/** The modular tiles' pictures: the set's most recognizable card, framed from the top. */
var PICTURE_FOCUS = {
	x: .5,
	y: .12
};
var facesBySet = /* @__PURE__ */ new WeakMap();
/** A set's most recognizable card, or null for a set with no cards on hand (cached per card pool). */
function faceOf(setId) {
	const cards = currentCardsById();
	let cache = facesBySet.get(cards);
	if (!cache) facesBySet.set(cards, cache = /* @__PURE__ */ new Map());
	if (!cache.has(setId)) cache.set(setId, setFacesOf(cardsBySet(cards).get(setId) ?? [], 1)[0] ?? null);
	return cache.get(setId) ?? null;
}
var withRetry = (source, retry) => retry === void 0 ? source : {
	...source,
	retry
};
/** Each candidate set's picture, by set id (the Random chip and a set with no cards have none). */
function setPicturesOf(options, leases) {
	const out = /* @__PURE__ */ new Map();
	for (const option of options) {
		if (option.kind === "random") continue;
		const face = faceOf(option.id);
		if (!face) continue;
		const held = leases.image(artFor(currentCardsById().get(face.cardId), face.face));
		out.set(option.id, {
			source: withRetry({
				src: held.src,
				cover: PICTURE_FOCUS
			}, held.retry),
			cardId: face.cardId,
			face: face.face
		});
	}
	return out;
}
/** Each seat's hero picture, by seat index. */
function seatPicturesOf(seats, leases) {
	const out = /* @__PURE__ */ new Map();
	for (const seat of seats) {
		const identity = seat.identityCardId ? currentCardsById().get(seat.identityCardId) : void 0;
		const pic = heroPictureOf(identity, leases);
		out.set(seat.index, withRetry({
			src: pic.src,
			cover: pic.cover
		}, pic.retry));
	}
	return out;
}
/** The villain this table faces: its artwork, else its stage I card; the encounter card back for a villain drawn at random. */
function villainOf(scenario, name, leases) {
	const villainId = scenario.villainCardId;
	const cover = {
		x: .5,
		y: .12
	};
	if (hasRandomChosenVillain(scenario)) return {
		name,
		picture: {
			src: CARD_BACKS.encounter.url,
			cover
		},
		cardId: null
	};
	const bundled = villainArtFor(ART_CATALOG, scenario.id, () => 0)?.url;
	const held = bundled ? { src: bundled } : leases.image(artFor(currentCardsById().get(villainId), {
		kind: "villainStage",
		sideIndex: 0,
		stageIndex: 0
	}));
	return {
		name,
		picture: withRetry({
			src: held.src,
			cover
		}, held.retry),
		cardId: villainId
	};
}
// src/scenes/table-setup/page-input.ts
/** The Back and Deal buttons' control heights, for the glyphs hung on them. */
var BACK_HEIGHT = 44;
var DEAL_HEIGHT = 56;
function pageInputOf(m, s, leases, glyphs, wide) {
	const { draft } = m;
	const modes = draftModes(draft);
	const difficulty = difficultyLabelOf({
		difficulty: draft.difficulty,
		...modes ? { modes } : {}
	});
	const room = roomSetupActive();
	return {
		difficulty: {
			cards: m.difficultyCards,
			selected: draft.difficulty,
			setChoices: m.setChoices,
			optionRows: m.optionRows,
			towerDefense: {
				offered: m.towerDefense,
				on: draft.towerDefenseSetupDamage,
				perHero: towerDefenseSetupDamagePerHero(draft.difficulty, draft.heroicLevel)
			}
		},
		modulars: {
			cw: m.cw,
			villainName: m.villainName,
			required: m.requiredSets,
			options: m.modularOptions,
			hood: m.hoodOptions,
			randomSets: m.randomSets,
			right: m.modularRight,
			openGroups: s.openGroups,
			pictures: setPicturesOf(m.modularOptions, leases)
		},
		seating: {
			seats: m.seats,
			room,
			pictures: seatPicturesOf(m.seats, leases)
		},
		encounter: {
			composition: m.compositionRows,
			whatsInThere: m.whatsInThereRows,
			nemesis: m.nemesis,
			deckSize: m.encounterDeckSize
		},
		summary: {
			rows: m.summaryRows,
			seedText: s.seedText,
			villain: m.cw ? null : villainOf(m.scenario, m.villainName, leases)
		},
		deal: {
			starting: s.starting,
			room,
			blocked: m.dealBlocked,
			status: s.status || (m.dealBlocked ?? ""),
			glyph: padGlyphsShown(glyphs.snapshot) ? glyphs.glyph("deal", ["pause"], "ink", DEAL_HEIGHT) : void 0,
			watch: room ? null : { checked: s.watchable },
			footerLine: footerLineOf({
				villainName: m.villainName,
				stage: m.preview?.villainStageLabel ?? null,
				difficulty: lt(difficulty ?? ""),
				heroes: m.players.length,
				modulars: m.pickedCount,
				blocked: m.dealBlocked
			})
		},
		backGlyph: wide ? glyphs.glyph("back", ["cancel"], "ink", BACK_HEIGHT) : void 0
	};
}
// src/scenes/table-setup/set-sheets.ts
/** The product a Standard or Expert set comes from ("Core Set", "The Hood"), by the set's own pack. */
var setProductName = (setId) => {
	const code = POOL_ENCOUNTER_SETS.find((set) => set.id === setId)?.packCodes[0];
	return code ? packNameOf(code) : setId;
};
/** One set's cards, with "Add this set" / "Remove this set" at the sheet's foot. */
function openSetCards(scene, model, setId) {
	const option = model?.modularOptions.find((o) => o.id === setId);
	if (!option) return;
	scene.scene.launch(SCENES.setCards, {
		setId,
		action: {
			label: t(option.selected ? "tableSetup.removeSet" : "tableSetup.addSet"),
			enabled: !(option.disabledReason !== null && !option.selected)
		},
		from: SCENES.setup
	});
	scene.scene.bringToTop(SCENES.setCards);
}
/** "Cards" on a Standard/Expert set row: one sheet with every set the rows offer, each under where it comes from. */
function openSetsSheet(scene, model) {
	const rows = model?.setChoices ?? [];
	const ctx = {
		cards: currentCardsById(),
		encounterSets: currentEncounterSets()
	};
	const sections = difficultySetSections(rows, setProductName, (id) => setSheetFor(ctx, id).totalCards);
	if (sections.length === 0) return;
	scene.scene.launch(SCENES.setCards, {
		setId: sections[0].setId,
		title: t(rows.length > 1 ? "tableSetup.setsBoth" : "tableSetup.setsStandard"),
		subtitle: difficultySetsSubtitle(rows),
		sections,
		from: SCENES.setup
	});
	scene.scene.bringToTop(SCENES.setCards);
}
// src/scenes/table-setup/stop-order.ts
/**
* The pad and keyboard route's order through Set up the table's focus stops: the page's stops in document order (Back,
* the difficulties, the option cards, Tower Defense, the modular sets, The Hood's, the seats, the seed, Reroll, the watch
* toggle, Deal it out), except that "Random" for the first player comes after the last seat, as the route always had it.
*/
var FIRST_PLAYER = "first-player:";
var RANDOM = `${FIRST_PLAYER}random`;
function stopOrderOf(keys) {
	const without = keys.filter((key) => key !== RANDOM);
	if (without.length === keys.length) return keys;
	let at = -1;
	without.forEach((key, i) => {
		if (key.startsWith(FIRST_PLAYER)) at = i;
	});
	if (at < 0) return keys;
	return [
		...without.slice(0, at + 1),
		RANDOM,
		...without.slice(at + 1)
	];
}
// src/scenes/table-setup/zoom.ts
/** What to enlarge for the focus stop `key` (null: a stop with no picture), read live from the page. */
function zoomTargetOf(page, key, rectOf, area) {
	if (!key?.startsWith("modular:") || !area) return null;
	const host = (collectStops(page).find((s) => s.key === key)?.element.getRootNode())?.host;
	const picture = host?.tile?.picture;
	const pic = host?.shadowRoot?.querySelector(".pic");
	if (!picture || !pic) return null;
	return {
		id: picture.cardId,
		rect: rectOf(pic),
		area,
		plain: { ...picture.face ? { face: picture.face } : {} }
	};
}
// src/scenes/table-setup.ts
/**
* Set up the table (step 4 of 4): difficulty, the modular sets, seating and first player, the encounter deck being built,
* the game you will get, the seed, and the one red action, "Deal it out", which starts the engine. A thin scene over one
* custom element, `mc-table-setup-page` (`views/table-setup/`), built of section elements (`components/table-setup/`): it
* holds the draft, sets the page's properties from the view model, turns the page's `mc-setup` events into changes to the
* draft, owns the focus route and the card hover popover, and deals. The setup deal animation that follows is its own
* scene (`setup-deal.ts`) and stays Phaser.
*/
/** From this width the page is the wide layout (the ink sidebar beside the body); below it, the phone's single page. */
var WIDE_FROM = 900;
var TableSetupScene = class extends __webpack_exports__default.Scene {
	#draft;
	#saved = [];
	#seedText = "";
	/** "Let people watch this game" (#876): starts from the Always allow setting; sent on the config at Deal it out. */
	#watchable = liveWatchDefault();
	#starting = false;
	#leaving = false;
	#alive = false;
	#status = "";
	#seedFocused = false;
	#openGroups = /* @__PURE__ */ new Map();
	#model = null;
	#region = null;
	#page = null;
	#cards = null;
	#hover = null;
	#route = null;
	#glyphs;
	#stops = /* @__PURE__ */ new Map();
	/** Counts draws, so a draw that was overtaken while the page rendered does not wire stale stops. */
	/** Every draw's settle: only a settled, current draw of an open scene is wired. */
	#turns = new SceneRender(() => this.#alive);
	#leases = new PackLeases();
	constructor() {
		super(SCENES.setup);
	}
	init(data) {
		this.#watchable = liveWatchDefault();
		this.#draft = data.draft;
		this.#seedText = String(data.draft.seed);
	}
	create() {
		this.#alive = true;
		this.#turns.reopen();
		this.#starting = false;
		this.#leaving = false;
		this.#status = "";
		this.#seedFocused = false;
		this.#saved = [];
		this.#openGroups = /* @__PURE__ */ new Map();
		this.#stops = /* @__PURE__ */ new Map();
		reportRoomSetup("table", this.#draft.scenarioId);
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		appSession().music?.playTitle();
		rebuildOnPackChange(this, () => this.#compose());
		this.scale.on("resize", this.#compose, this);
		const artOff = onArtChange(() => this.#alive && this.#compose());
		const languageOff = onLanguageChange(() => this.#alive && this.#compose());
		resetHoverCards(this);
		this.#glyphs = new ControlGlyphs(this, () => this.#compose());
		this.#mountPage();
		this.game.events.on(SET_CARDS_ACTION_EVENT, this.#onSetCardsAction, this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#alive = false;
			this.#turns.close();
			artOff();
			languageOff();
			this.#glyphs.dispose();
			this.#cards?.destroy();
			this.#cards = null;
			this.#hover?.destroy();
			this.#hover = null;
			this.game.events.off(SET_CARDS_ACTION_EVENT, this.#onSetCardsAction, this);
			this.scale.off("resize", this.#compose, this);
			this.#leases.dispose();
			this.#region = null;
			this.#page = null;
			clearDevHook();
		});
		bindTextFieldEscape(this, () => this.#seedFocused ? {
			focused: true,
			blur: () => this.#page?.blurSeed()
		} : null, () => this.scene.isActive(SCENES.inspect) || this.scene.isActive(SCENES.setCards));
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			blocked: () => this.scene.isActive(SCENES.inspect) || this.scene.isActive(SCENES.setCards) || this.#seedFocused,
			onCancel: () => this.#back(),
			onInspectZoom: (zooming) => this.#setZoom(zooming),
			zoomEnabled: () => cardHoverFactor(appSession().settings.cardHoverScale) !== null,
			primary: () => this.#stops.has("deal-it-out") && !this.#starting && !this.#leaving ? "deal-it-out" : null
		});
		this.#compose();
		loadSetupNames().then((ok) => ok && this.#alive && this.#compose());
		fadeScreenIn(this);
		deckStorage().list().then((decks) => {
			if (!this.sys.isActive()) return;
			this.#saved = decks;
			this.#compose();
		});
	}
	/** Mounts the page once: its events become draft changes, its card pictures reach the hover popover and Inspect. */
	#mountPage() {
		const { region, element } = mountElement(this, "mc-table-setup-page", this.#full());
		this.#region = region;
		this.#page = element;
		element.addEventListener("mc-setup", (e) => {
			if (!this.#leaving) applySetupEvent(this.#changes, e.detail);
		});
		element.addEventListener("mc-image-error", (e) => {
			const { key, src } = e.detail;
			if (key !== void 0) refreshPackArt(key, src ?? void 0);
		});
		bindStopFocus(element, (key) => this.#route?.focusKey(key));
		this.#cards = new CardEvents(region);
		this.#cards.onInspect = (cardId, face) => this.#inspect(cardId, face);
		this.#hover = new HoverPreview(this, {
			cardIds: () => this.#cards?.hovered() ?? /* @__PURE__ */ new Map(),
			area: (pointer) => screenHoverArea(this, pointer)
		});
		region.forwardMouseMoves(() => this.#hover?.suppress());
		region.setHoles(() => {
			const popover = this.#hover?.shownRect;
			return popover ? [popover] : [];
		});
	}
	#full() {
		const { width, height } = this.scale.gameSize;
		return {
			x: 0,
			y: 0,
			width,
			height
		};
	}
	#mode() {
		return this.scale.gameSize.width >= WIDE_FROM ? "wide" : "phone";
	}
	/** What the page's events change in the screen: the draft, the seed field's text, the watch choice, where to go. */
	#changes = {
		draft: () => this.#draft,
		setDraft: (draft) => this.#draft = draft,
		scenario: () => scenarioOf(this.#draft),
		allowMoreModular: () => appSession().settings.allowExtraModularSets,
		redraw: () => this.#compose(),
		openGroups: () => this.#openGroups,
		rerolled: (seed) => {
			this.#seedText = String(seed);
			this.#status = "";
		},
		toggleWatch: () => {
			this.#watchable = !this.#watchable;
			this.#compose();
		},
		openSetCards: (setId) => openSetCards(this, this.#model, setId),
		openSetsSheet: () => openSetsSheet(this, this.#model),
		editScenario: () => {
			this.scale.off("resize", this.#compose, this);
			goToScreen(this, SCENES.civilWarBuilder, {
				draft: this.#draft,
				step: 5
			});
		},
		deal: () => void this.#deal(),
		back: () => this.#back(),
		seedInput: (value) => this.#seedInput(value),
		seedFocus: (focused) => this.#seedFocused = focused
	};
	#back() {
		if (this.#starting || this.#leaving) return;
		this.#leaving = true;
		this.scale.off("resize", this.#compose, this);
		if (roomSetupActive()) {
			leaveRoomSetup();
			goToScreen(this, SCENES.roomLobby);
			return;
		}
		goToScreen(this, SCENES.seats, { draft: this.#draft });
	}
	/** The seed field's text: digits only, nine at most; the field is set straight if it held a character it cannot take. */
	#seedInput(value) {
		const digits = value.replace(/\D/g, "").slice(0, 9);
		this.#seedText = digits;
		const parsed = parseSeed(digits);
		if (parsed !== null) this.#draft = setSeed(this.#draft, parsed);
		const status = digits.length > 0 && parsed === null ? t("tableSetup.seedError") : "";
		if (status !== this.#status || digits !== value) {
			this.#status = status;
			this.#compose();
		}
	}
	/** Sets the page's properties from the draft, then, once it has rendered, hands the route its stops and the hover its cards. */
	#compose() {
		const page = this.#page;
		if (!this.#alive || this.#leaving || !page) return;
		if (!appSession().settings.allowExtraModularSets && houseModularSetIdsOf(this.#draft).length > 0) this.#draft = withHouseModularSetIds(this.#draft, []);
		const mode = this.#mode();
		const m = tableModelOf(this.#draft, this.#saved);
		this.#model = m;
		this.#region?.setRect(this.#full());
		resetHoverCards(this);
		this.#leases.begin();
		this.#glyphs.reset();
		page.mode = mode;
		page.input = pageInputOf(m, {
			seedText: this.#seedText,
			watchable: this.#watchable,
			starting: this.#starting,
			status: this.#status,
			openGroups: this.#openGroups
		}, this.#leases, this.#glyphs, mode === "wide");
		this.#glyphs.settled();
		this.#leases.end();
		this.#turns.render(page, () => this.#wire(m));
	}
	/** After a render: the route's stops (live rects, from the page's own `data-stop` parts), the hover and the dev hook. */
	#wire(m) {
		const page = this.#page;
		const region = this.#region;
		if (!page || !region) return;
		const rectOf = (target) => region.rectOf(target);
		this.#stops = focusStopsOf(page, rectOf);
		this.#route?.set(stopOrderOf([...this.#stops.keys()]), this.#stops);
		this.#hover?.onDraw();
		installDevHook({
			model: m,
			stops: () => this.#stops,
			viewport: () => page.scroller ? rectOf(page.scroller) : null,
			watchable: () => this.#watchable,
			hover: () => this.#hover?.shownKey ?? null,
			token: () => {
				const probe = page.tokenProbe();
				if (!probe) return null;
				const drawn = rectOf(probe.drawn);
				const at = rectOf(probe.at);
				return {
					index: probe.index,
					x: drawn.x + drawn.width / 2,
					y: drawn.y + drawn.height / 2,
					at: {
						x: at.x + at.width / 2,
						y: at.y + at.height / 2
					},
					flying: probe.flying
				};
			}
		});
	}
	/** A hold or right-click on a card picture: the card's own Inspect sheet. */
	#inspect(cardId, face) {
		const card = currentCardsById().get(cardId);
		if (!card) return;
		this.scene.launch(SCENES.inspect, { card: {
			cardId,
			face: face ?? defaultFaceFor(card)
		} });
		this.scene.bringToTop(SCENES.inspect);
	}
	/** Hold Y: the focused modular tile's picture enlarged beside it, following the focus while held. */
	#setZoom(zooming) {
		if (!zooming) return this.#hover?.unpin();
		this.#hover?.pin(() => {
			const page = this.#page;
			const region = this.#region;
			if (!page || !region) return null;
			const area = screenHoverArea(this, this.input.activePointer);
			return zoomTargetOf(page, this.#route?.focused, (target) => region.rectOf(target), area);
		});
	}
	/** The sheet's "Add this set" / "Remove this set": the same toggle a tap on the tile makes. */
	#onSetCardsAction(setId) {
		if (!this.sys.isActive()) return;
		applySetupEvent(this.#changes, {
			type: "modular-toggle",
			id: setId
		});
	}
	async #deal() {
		const m = this.#model;
		if (!m || this.#starting || this.#leaving) return;
		await dealIt({
			scene: this,
			draft: this.#draft,
			seedText: this.#seedText,
			players: m.players,
			deckOptions: m.deckOptions,
			watchable: this.#watchable,
			blocked: m.dealBlocked,
			working: (on) => {
				this.#starting = on;
				this.#compose();
			},
			leaving: () => this.#leaving = true,
			stopRedraw: () => this.scale.off("resize", this.#compose, this),
			status: (text) => {
				this.#status = text === "seed" ? t("tableSetup.seedError") : text;
				this.#compose();
			}
		});
	}
};
export { TableSetupScene };
