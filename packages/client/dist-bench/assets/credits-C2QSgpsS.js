import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { G as i$1, J as b, K as A, V as ThemeStyles, X as i, a as focusStopsOf, f as mountElement, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { t as clipToView } from "./focus-list-B8ctrRKt.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/components/credits/shared/credits-events.types.ts
/**
* What the Art & Credits page says to its scene: one `mc-credits` event (bubbles and composed), listed in
* `GUARDED_EVENTS` so the region holds it back while the scene is not taking input.
*/
var CREDITS_EVENT = "mc-credits";
function creditsEvent(detail) {
	return new CustomEvent(CREDITS_EVENT, {
		detail,
		bubbles: true,
		composed: true
	});
}
// src/views/credits/mc-credits-page/mc-credits-page.styles.ts
var McCreditsPageStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    --gutter: 24px;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  :host([phone]) {
    --gutter: 16px;
  }
  .bar {
    flex: none;
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    padding: 12px var(--gutter) var(--gutter);
  }
  mc-credits-list {
    display: block;
    height: 100%;
  }
  @media (prefers-reduced-motion: reduce) {
    * {
      transition: none !important;
      animation: none !important;
    }
  }
`;
// src/views/credits/mc-credits-page/McCreditsPage.ts
/**
* # Art & Credits (page)
* The whole screen as one element that only composes: the ink top bar (Back and the title) over `mc-credits-list`, the
* read-only scrolling list of the fan-project notice and who made what. Nothing in the list is a control, so a swipe that
* lifts over a row fires nothing. The scene mounts it, sets `model` and hears `mc-credits`.
*
* Needs `@mc/ui` defined (`mc-top-bar`, `mc-credits-list`).
*
* @element mc-credits-page
* @prop model - `CreditsPageModel`.
* @attr phone - Set from the model: the phone's bar and gutters.
* @fires mc-credits - `{ type: "back" }`.
*/
var McCreditsPage = class extends i$1 {
	static styles = [ThemeStyles, McCreditsPageStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.phone = false;
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
	}
	/** The list's scrolling element, for paging, the right stick and keeping a focused entry in view. */
	get scroller() {
		return this.renderRoot.querySelector("mc-credits-list")?.scroller ?? null;
	}
	/** The element drawn for row `index`, for the focus ring. */
	rowElement(index) {
		return this.renderRoot.querySelector("mc-credits-list")?.rowElement(index) ?? null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-top-bar
        class="bar"
        .heading=${m.bar.title}
        .backLabel=${m.bar.backLabel}
        .backGlyph=${m.bar.backGlyph}
        ?compact=${m.phone}
        @mc-press=${() => this.dispatchEvent(creditsEvent({ type: "back" }))}
      ></mc-top-bar>
      <div class="body"><mc-credits-list .rows=${m.rows} ?phone=${m.phone}></mc-credits-list></div>`;
	}
};
// src/views/credits/mc-credits-page/mc-credits-page.ts
if (!customElements.get("mc-credits-page")) customElements.define("mc-credits-page", McCreditsPage);
// src/content/credits.ts
var FAN_PROJECT_NOTICE = "This is a fan-made, non-commercial project. Marvel Champions: The Card Game, its card text, artwork and characters are the intellectual property of Fantasy Flight Games and Marvel.";
var CREDITS_INTRO = [FAN_PROJECT_NOTICE, "No art, music or card text here is licensed to you by this project. Each piece stays with the people and companies named below, under their own terms."];
var CREDIT_GROUPS = [
	{
		id: "game",
		title: "The game"
	},
	{
		id: "card-art",
		title: "Card art and rulebooks"
	},
	{
		id: "hero-villain-art",
		title: "Hero, villain and title art"
	},
	{
		id: "story",
		title: "Story and comic pages"
	},
	{
		id: "music",
		title: "Music and sound"
	},
	{
		id: "tools",
		title: "Tools and libraries"
	}
];
var FFG_MARVEL = "Marvel Champions is Fantasy Flight Games'. Artwork and characters (c) Marvel.";
var MARVEL = "(c) Marvel. Used in this fan project; no ownership is claimed.";
var ARTIST_NOT_RECORDED = "The artist and original source are not recorded yet.";
var CREDITS = [
	{
		id: "game",
		group: "game",
		title: "Marvel Champions: Digital Edition",
		shownIn: "The whole game",
		credit: "Built by Quin Carter, with code from Francisco Merchan Cordero. Open source under the GNU AGPL-3.0 (code only).",
		notice: "The AGPL covers this project's code, not Marvel's or Fantasy Flight Games' material.",
		url: "https://github.com/quincarter/marvel-champions-digital-game"
	},
	{
		id: "watchers",
		group: "game",
		title: "The Watchers: bug reporters",
		shownIn: "Thanks only",
		credit: "PermaKarma, Zack Burnley, dwballance and Joelstrd, and everyone who reported a bug or asked for a feature.",
		notice: "Thank you."
	},
	{
		id: "controller-pictures",
		group: "game",
		title: "Controller pictures",
		shownIn: "Settings ▸ Controls",
		credit: "Switch: \"nintendo switch\" by Sweet Farm, The Noun Project (CC BY 3.0). PlayStation: \"Gaming Console Vector, Video Game Controller\" by Uttam Das, Vecteezy (free licence, attribution required; editorial use only). Xbox: \"Xbox One controller\" by Akshay Kumar, ArtStation.",
		notice: "The controllers are Microsoft's, Sony's and Nintendo's designs and trademarks; no ownership is claimed.",
		url: "https://thenounproject.com/icon/694749/",
		folders: ["packages/client/public/assets/controllers"]
	},
	{
		id: "controller-button-icons",
		group: "game",
		title: "Controller button icons",
		shownIn: "Controller button hints",
		credit: "Xbox: \"Xbox Controller Icons Free\" by Alric Monteiro. PlayStation: \"PlayStation Controller Icons\" by Antoine Plu. Switch: \"Switch Button Icons [Essential pack]\" by Gioele Casazza. All from Figma Community, CC BY 4.0, recolored to match the game.",
		notice: "The controllers are Microsoft's, Sony's and Nintendo's designs and trademarks; no ownership is claimed, and the icon makers are not affiliated with them.",
		url: "https://www.figma.com/community/file/1271153059120916114/xbox-controller-icons-free",
		folders: ["packages/client/src/ui/pad-glyphs"]
	},
	{
		id: "original-game",
		group: "game",
		title: "Marvel Champions: The Card Game",
		shownIn: "Every rule, card and scenario",
		credit: "Designed by Michael Boggs, Nate French and Caleb Grace. Published by Fantasy Flight Games (Asmodee) under license from Marvel. The Rules Reference, FAQ and errata are theirs.",
		notice: FFG_MARVEL,
		url: "https://www.fantasyflightgames.com/en/products/marvel-champions-the-card-game/"
	},
	{
		id: "card-data",
		group: "game",
		title: "Card data and community rulings",
		shownIn: "Deck lists, deck import, rulings text",
		credit: "MarvelCDB (marvelcdb.com) for card data and deck import; Hall of Heroes (hallofheroeslcg.com) for rulings transcriptions, keyword lists and card references. Community sites, never the rules authority.",
		notice: "Card text is (c) Fantasy Flight Games and Marvel.",
		url: "https://marvelcdb.com"
	},
	{
		id: "card-scans",
		group: "card-art",
		title: "Card scans",
		shownIn: "Every card face, hover preview and inspect view",
		credit: "Card images from Hall of Heroes and MarvelCDB, fetched by the project's content scripts, and the owner's own scans. The promo cards in Extras are scans of FFG's official promos, and they and Shadowland's scans were shared by u/Ok-Replacement-9793 on Reddit. Each card's illustrator is printed on the card itself; the artists are Fantasy Flight Games' and Marvel's commissioned illustrators.",
		notice: FFG_MARVEL,
		url: "https://hallofheroeslcg.com",
		folders: ["assets/card-art"]
	},
	{
		id: "card-scans-balanced",
		group: "card-art",
		title: "Balanced card scans",
		shownIn: "The Galaxy's Most Wanted cards a Balanced run changes, in English and Spanish",
		credit: "The edited Collector, Grand Collection, Nebula's Ship, Interception Imminent, Take What Is Mine and Milano scans for the Balanced house rule, made by bluefireF5ran (github.com/bluefireF5ran), from fixes by Gideon's Gaming.",
		notice: FFG_MARVEL,
		url: "https://github.com/bluefireF5ran"
	},
	{
		id: "card-scans-elektra-iron-fist",
		group: "card-art",
		title: "Elektra and Iron Fist card scans",
		shownIn: "Every Elektra and Iron Fist hero pack card, in English and Spanish",
		credit: "The English and Spanish scans of the Elektra and Iron Fist hero packs, contributed by bluefireF5ran (github.com/bluefireF5ran).",
		notice: FFG_MARVEL,
		url: "https://github.com/bluefireF5ran"
	},
	{
		id: "card-scans-es",
		group: "card-art",
		title: "Spanish card scans",
		shownIn: "Every card face in the Spanish build, wherever a Spanish scan exists",
		credit: "Spanish card images from alaintxu's mc-ocr project (github.com/alaintxu/mc-ocr), fetched by the project's content scripts. Cards without a Spanish scan show the English one.",
		notice: FFG_MARVEL,
		url: "https://github.com/alaintxu/mc-ocr",
		folders: ["assets/card-art-locales/es"]
	},
	...[
		[
			"trors",
			"The Rise of Red Skull",
			"mc10_the_rise_of_red_skull_rules_web.pdf"
		],
		[
			"gmw",
			"The Galaxy's Most Wanted",
			"mc16_galaxys_most_wanted_rules_website-compressed.pdf"
		],
		[
			"mts",
			"The Mad Titan's Shadow",
			"mc21_the_mad_titans_shadow_rulebook-compressed.pdf"
		],
		[
			"sm",
			"Sinister Motives",
			"mc27_sinister_motives_rules_v5-compressed.pdf"
		],
		[
			"mut_gen",
			"Mutant Genesis",
			"mc32_mutant_genesis_rulebook_v5-compressed.pdf"
		],
		[
			"next_evol",
			"NeXt Evolution",
			"mc40_next_evolution_rulebook-web.pdf"
		],
		[
			"aoa",
			"Age of Apocalypse",
			"mc45_age_of_apocalypse_rulebook.pdf"
		],
		[
			"aos",
			"Agents of S.H.I.E.L.D.",
			"mc50_rulebook-web.pdf"
		],
		[
			"fne",
			"Fear No Evil",
			"mc60_rulebook-web.pdf"
		]
	].map(([id, name, pdf]) => ({
		id: `rulebook-${id}`,
		group: "card-art",
		title: `${name}: rulebook comic pages`,
		shownIn: "Scenario intros and campaign stories (where that box's pages are wired in)",
		credit: `The comic pages printed in the ${name} campaign rulebook (${pdf}), rendered from the official PDF. Fantasy Flight Games / Marvel. The page artists are credited in the rulebook itself.`,
		notice: FFG_MARVEL,
		folders: [`art/campaigns/${id}/rulebook`]
	})),
	{
		id: "hero-art",
		group: "hero-villain-art",
		title: "Hero pictures",
		shownIn: "Take your seats (hero select), Extras artwork",
		credit: `One picture per hero identity. ${ARTIST_NOT_RECORDED} Elektra's picture is signed "END '15" with colors by Skipper, and Iron Fist's is signed Fritz Casas; both names are read from the signatures and not confirmed.`,
		notice: FFG_MARVEL,
		folders: ["art/heroes"],
		gap: true
	},
	{
		id: "villain-art",
		group: "hero-villain-art",
		title: "Villain pictures and scenario intros",
		shownIn: "Scenario select, Game Over, one-off scenario intros, Extras artwork",
		credit: `Villain, victory and defeat pictures for each scenario, and the intro artboards. ${ARTIST_NOT_RECORDED}`,
		notice: FFG_MARVEL,
		folders: ["art/scenarios", "art/outcomes"],
		gap: true
	},
	{
		id: "teamup-art",
		group: "hero-villain-art",
		title: "Team-Up splash pictures and badges",
		shownIn: "The Board, the first time a Team-Up becomes active",
		credit: `One splash and one badge per Team-Up pair. ${ARTIST_NOT_RECORDED} The Iron Fist and Luke Cage picture carries no signature; its artist is unknown.`,
		notice: FFG_MARVEL,
		folders: ["art/teamups"],
		gap: true
	},
	{
		id: "pack-art",
		group: "hero-villain-art",
		title: "Pack covers and promo pictures",
		shownIn: "Pack shelf headers (when a cover is in place)",
		credit: `Pack covers and promo pictures. ${ARTIST_NOT_RECORDED}`,
		notice: FFG_MARVEL,
		folders: ["art/packs"],
		gap: true
	},
	{
		id: "title-art",
		group: "hero-villain-art",
		title: "Title screen pictures",
		shownIn: "The Title screen (one at random) and Extras artwork",
		credit: `Box art, promotional art and wallpapers, among them the Core Set box, the Back to Basics back cover, the Mutant Genesis X-Men, the Rise of Apocalypse and the Spider-Verse team. Hercules is by Bruno Frenda (ArtStation); the artists and sources of the others are not recorded yet.`,
		notice: FFG_MARVEL,
		folders: ["art/title"],
		gap: true
	},
	{
		id: "extras-art",
		group: "hero-villain-art",
		title: "Extras artwork shelf",
		shownIn: "Extras, Artwork tab (Psylocke and Angel, and the pictures opened by play)",
		credit: `Always-open pictures such as Psylocke and Angel. ${ARTIST_NOT_RECORDED}`,
		notice: FFG_MARVEL,
		folders: ["art/extras"],
		gap: true
	},
	{
		id: "vazquez-gmw",
		group: "story",
		title: "The Galaxy's Most Wanted: comic pages",
		shownIn: "Campaign comic reader",
		credit: "Six fan-made Guardians of the Galaxy comic storyboards by Joey Vazquez, drawn for this campaign.",
		notice: "Characters (c) Marvel. Pages (c) Joey Vazquez.",
		folders: ["art/campaigns/gmw/pages"]
	},
	{
		id: "vazquez-mts",
		group: "story",
		title: "The Mad Titan's Shadow: comic pages",
		shownIn: "Campaign comic reader",
		credit: "Six fan-made Marvel Champions comic storyboards by Joey Vazquez, drawn for this campaign.",
		notice: "Characters (c) Marvel. Pages (c) Joey Vazquez.",
		folders: ["art/campaigns/mts/pages"]
	},
	{
		id: "vazquez-sm",
		group: "story",
		title: "Sinister Motives: comic pages",
		shownIn: "Campaign comic reader",
		credit: "Eight fan-made Marvel Champions comic storyboards by Joey Vazquez, drawn for this campaign.",
		notice: "Characters (c) Marvel. Pages (c) Joey Vazquez.",
		folders: ["art/campaigns/sm/pages"]
	},
	{
		id: "campaign-covers",
		group: "story",
		title: "Campaign covers and story pictures",
		shownIn: "Saga tiles, campaign covers, story panels, the MojoMania pages",
		credit: `Cover and single-picture story art for the campaign boxes, including the MojoMania broadcast and X-Babies pages. ${ARTIST_NOT_RECORDED}`,
		notice: FFG_MARVEL,
		folders: ["art/campaigns"],
		gap: true
	},
	{
		id: "fne-art-heist",
		group: "story",
		title: "Fear No Evil: issue comics",
		shownIn: "Every Fear No Evil issue opener, built from the scenario and its villain",
		credit: "The owner's modular comic pack (2026-10-20): AI-edited adaptations of comic panels, plus AI-generated environment plates, villain inserts and the Final Showdown pages, made with an AI image tool; not exact comic panels. Art Museum Heist and The Getaway: built from panels of Black Cat (2019) #1 (Marvel Comics), written by Jed MacKay, art by Travel Foreman, Mike Dowling and Nao Fuji, cover by J. Scott Campbell. Protection Racket: mostly from panels of Daredevil (2019) #17 (Marvel Comics), written by Chip Zdarsky, art by Jorge Fornés, cover by Julian Totino Tedesco. The Raft Breakout: from New Avengers (2004) #1-3 (Marvel Comics), written by Brian Michael Bendis, pencils by David Finch, inks by Danny Miki, Mark Morales, Allen Martinez and Victor Olazaba, colors by Frank D'Armata. Stop the Presses!: from Devil's Reign (2021-2022) (Marvel Comics), written by Chip Zdarsky, art and covers by Marco Checchetto.",
		notice: MARVEL,
		folders: ["art/campaigns/fne/pages"]
	},
	{
		id: "fne-villain-outcomes",
		group: "story",
		title: "Fear No Evil: villain outcome scenes",
		shownIn: "Game Over after a Fear No Evil game, by the villain faced; Kingpin's transfer in Extras",
		credit: "Eight text-free outcome pictures (Hammerhead, Bullseye, Purple Man, Typhoid Mary, Kingpin) the owner supplied, generated with an AI image tool. Imagined outcomes, not comic panels.",
		notice: MARVEL,
		folders: ["art/villains"]
	},
	{
		id: "shadowland-comic",
		group: "story",
		title: "Shadowland (2010): comic pages",
		shownIn: "Shadowland campaign story (the aftermath reads between issues); Extras artwork",
		credit: "Six lettered pages from Marvel's Shadowland (2010) #1-5, the possessed Daredevil and the Hand (the owner, 2026-10-20), some from #5. Written by Andy Diggle; pencils by Billy Tan. The issue each page comes from is not recorded.",
		url: "https://www.marvel.com/comics/series/9934/shadowland_2010",
		notice: MARVEL,
		folders: ["art/campaigns/shadowland"]
	},
	{
		id: "shadowland-panels",
		group: "story",
		title: "Shadowland (MC65) story panels",
		shownIn: "Shadowland campaign cover, issue openers and scenario tile; Extras artwork",
		credit: "Five panel pictures of Marvel Champions: Shadowland (MC65) promotional art, from the foot of Hall of Heroes' Shadowland page (the owner, 2026-10-20). The artist is not recorded yet.",
		gap: true,
		notice: MARVEL,
		url: "https://hallofheroeslcg.com/shadowland/"
	},
	{
		id: "avengers-11",
		group: "story",
		title: "Avengers (2018) #11, \"Worthy of a Second Date?\": four pages",
		shownIn: "Extras ▸ Side Stories, opened by the Worthy of a Second Date? achievement",
		credit: "Marvel Comics, released December 12, 2018 (cover-dated January 2019). Written by Jason Aaron; pencils by Cory Smith, Ed McGuinness and Karl Kesel; cover by Ed McGuinness. Pages 6, 11, 16 and 17. Inkers, colorist and letterer are not listed in the owner's library entry, so they are not recorded yet.",
		notice: MARVEL,
		url: "https://www.marvel.com/comics/issue/67768/avengers_2018_11",
		folders: ["art/side-stories"],
		gap: true
	},
	{
		id: "soundtrack",
		group: "music",
		title: "Soundtrack",
		shownIn: "Title, gameplay, scenario and campaign themes, the Extras jukebox",
		credit: "Original instrumental music generated with Google Gemini from prompts written for this project (the owner, 2026-10-20): no vocals, and not modeled on any existing theme.",
		notice: "AI-generated music made with Google Gemini, under Google's terms for generated content; no human composer is credited. Not licensed to you by this project.",
		folders: ["music"]
	},
	{
		id: "sfx",
		group: "music",
		title: "Sound effects",
		shownIn: "Card plays, attacks, thwarts, hand refills, Extras and achievement unlocks",
		credit: "Short royalty-free sounds gathered from assorted free sound libraries online (the owner, 2026-10-20). The \"Achievement unlocked\" sound is \"Level Complete\" by Universfield (Pixabay).",
		notice: "Royalty-free sounds, used under each library's own license."
	},
	{
		id: "phaser",
		group: "tools",
		title: "Phaser 4 and rexUI",
		shownIn: "Every screen",
		credit: "Phaser by Phaser Studio (MIT). phaser4-rex-plugins (rexUI) by Rex Rainbow (MIT).",
		notice: "MIT licensed.",
		url: "https://phaser.io"
	},
	{
		id: "shells",
		group: "tools",
		title: "Tauri, Capacitor and Vite",
		shownIn: "The desktop, phone and web builds",
		credit: "Tauri (MIT or Apache-2.0), Capacitor by Ionic (MIT), Vite (MIT).",
		notice: "Open source under their own licenses."
	},
	{
		id: "fonts",
		group: "tools",
		title: "Fonts",
		shownIn: "Headings, body and numbers",
		credit: "Bangers by Vernon Adams, IBM Plex Mono by IBM, Public Sans by the U.S. Web Design System, all via Fontsource.",
		notice: "SIL Open Font License 1.1."
	},
	{
		id: "champions-icons",
		group: "tools",
		title: "Champions icon font",
		shownIn: "Attachment chips on the board (removal cost)",
		credit: "Champions icon font (two versions, ChampionsIcons and ChampionsIcons2), shared by BluefireF5ran (community); source and licence not recorded yet.",
		notice: "Source and licence not recorded.",
		gap: true
	}
];
// src/content/credits-es.ts
var CREDITS_ES = {
	game: {
		shownIn: "Todo el juego",
		credit: "Creado por Quin Carter, con código de Francisco Merchan Cordero. Código abierto bajo la GNU AGPL-3.0 (solo el código).",
		notice: "La AGPL cubre el código de este proyecto, no el material de Marvel ni de Fantasy Flight Games."
	},
	watchers: {
		shownIn: "Solo agradecimientos",
		credit: "PermaKarma, Zack Burnley, dwballance y Joelstrd, y todas las personas que han informado de un error o han pedido una función.",
		notice: "Gracias."
	},
	"controller-pictures": {
		shownIn: "Opciones ▸ Controles",
		credit: "Switch: \"nintendo switch\" de Sweet Farm, The Noun Project (CC BY 3.0). PlayStation: \"Gaming Console Vector, Video Game Controller\" de Uttam Das, Vecteezy (licencia gratuita, se exige atribución; solo uso editorial). Xbox: \"Xbox One controller\" de Akshay Kumar, ArtStation.",
		notice: "Los mandos son diseños y marcas comerciales de Microsoft, Sony y Nintendo; no se reclama ninguna propiedad."
	},
	"controller-button-icons": {
		shownIn: "Indicaciones de los botones del mando",
		credit: "Xbox: \"Xbox Controller Icons Free\" de Alric Monteiro. PlayStation: \"PlayStation Controller Icons\" de Antoine Plu. Switch: \"Switch Button Icons [Essential pack]\" de Gioele Casazza. Todos de Figma Community, CC BY 4.0, con los colores adaptados al juego.",
		notice: "Los mandos son diseños y marcas comerciales de Microsoft, Sony y Nintendo; no se reclama ninguna propiedad, y los autores de los iconos no están afiliados a ellas."
	},
	"original-game": {
		shownIn: "Cada regla, carta y escenario",
		credit: "Diseñado por Michael Boggs, Nate French y Caleb Grace. Publicado por Fantasy Flight Games (Asmodee) bajo licencia de Marvel. La Referencia de reglas, las preguntas frecuentes (FAQ) y las erratas son suyas.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"card-data": {
		shownIn: "Listas de mazos, importación de mazos y textos de aclaraciones de reglas",
		credit: "MarvelCDB (marvelcdb.com) para los datos de las cartas y la importación de mazos; Hall of Heroes (hallofheroeslcg.com) para las transcripciones de aclaraciones de reglas, las listas de palabras clave y las referencias de cartas. Son sitios de la comunidad, nunca la autoridad sobre las reglas.",
		notice: "El texto de las cartas es (c) Fantasy Flight Games y Marvel."
	},
	"card-scans": {
		shownIn: "Cada cara de carta, la vista previa al pasar el cursor y la vista de Examinar",
		credit: "Imágenes de cartas de Hall of Heroes y MarvelCDB, descargadas por los scripts de contenido del proyecto, y escaneos propios del propietario del proyecto. Las cartas promocionales de Extras son escaneos de las cartas promocionales oficiales de FFG; esos escaneos y los de Shadowland los compartió u/Ok-Replacement-9793 en Reddit. El ilustrador de cada carta figura impreso en la propia carta; los artistas son ilustradores contratados por Fantasy Flight Games y Marvel.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"card-scans-balanced": {
		shownIn: "Las cartas de The Galaxy's Most Wanted que cambia una partida Equilibrada, en inglés y en español",
		credit: "Los escaneos editados de Collector, Grand Collection, Nebula's Ship, Interception Imminent, Take What Is Mine y Milano para la regla de la casa Equilibrada, hechos por bluefireF5ran (github.com/bluefireF5ran) a partir de las correcciones de Gideon's Gaming.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"card-scans-elektra-iron-fist": {
		shownIn: "Todas las cartas de los packs de héroe de Elektra e Iron Fist, en inglés y en español",
		credit: "Los escaneos en inglés y en español de los packs de héroe de Elektra e Iron Fist, aportados por bluefireF5ran (github.com/bluefireF5ran).",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"card-scans-es": {
		shownIn: "Cada cara de carta en la versión en español, siempre que exista un escaneo en español",
		credit: "Imágenes de cartas en español del proyecto mc-ocr de alaintxu (github.com/alaintxu/mc-ocr), descargadas por los scripts de contenido del proyecto. Las cartas sin escaneo en español muestran el escaneo en inglés.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"rulebook-trors": {
		shownIn: "Introducciones de escenarios e historias de campaña (donde las páginas de esa caja están integradas)",
		credit: "Las páginas de cómic impresas en el reglamento de campaña de The Rise of Red Skull (mc10_the_rise_of_red_skull_rules_web.pdf), renderizadas a partir del PDF oficial. Fantasy Flight Games / Marvel. Los artistas de las páginas aparecen acreditados en el propio reglamento.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"rulebook-gmw": {
		shownIn: "Introducciones de escenarios e historias de campaña (donde las páginas de esa caja están integradas)",
		credit: "Las páginas de cómic impresas en el reglamento de campaña de The Galaxy's Most Wanted (mc16_galaxys_most_wanted_rules_website-compressed.pdf), renderizadas a partir del PDF oficial. Fantasy Flight Games / Marvel. Los artistas de las páginas aparecen acreditados en el propio reglamento.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"rulebook-mts": {
		shownIn: "Introducciones de escenarios e historias de campaña (donde las páginas de esa caja están integradas)",
		credit: "Las páginas de cómic impresas en el reglamento de campaña de The Mad Titan's Shadow (mc21_the_mad_titans_shadow_rulebook-compressed.pdf), renderizadas a partir del PDF oficial. Fantasy Flight Games / Marvel. Los artistas de las páginas aparecen acreditados en el propio reglamento.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"rulebook-sm": {
		shownIn: "Introducciones de escenarios e historias de campaña (donde las páginas de esa caja están integradas)",
		credit: "Las páginas de cómic impresas en el reglamento de campaña de Sinister Motives (mc27_sinister_motives_rules_v5-compressed.pdf), renderizadas a partir del PDF oficial. Fantasy Flight Games / Marvel. Los artistas de las páginas aparecen acreditados en el propio reglamento.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"rulebook-mut_gen": {
		shownIn: "Introducciones de escenarios e historias de campaña (donde las páginas de esa caja están integradas)",
		credit: "Las páginas de cómic impresas en el reglamento de campaña de Mutant Genesis (mc32_mutant_genesis_rulebook_v5-compressed.pdf), renderizadas a partir del PDF oficial. Fantasy Flight Games / Marvel. Los artistas de las páginas aparecen acreditados en el propio reglamento.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"rulebook-next_evol": {
		shownIn: "Introducciones de escenarios e historias de campaña (donde las páginas de esa caja están integradas)",
		credit: "Las páginas de cómic impresas en el reglamento de campaña de NeXt Evolution (mc40_next_evolution_rulebook-web.pdf), renderizadas a partir del PDF oficial. Fantasy Flight Games / Marvel. Los artistas de las páginas aparecen acreditados en el propio reglamento.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"rulebook-aoa": {
		shownIn: "Introducciones de escenarios e historias de campaña (donde las páginas de esa caja están integradas)",
		credit: "Las páginas de cómic impresas en el reglamento de campaña de Age of Apocalypse (mc45_age_of_apocalypse_rulebook.pdf), renderizadas a partir del PDF oficial. Fantasy Flight Games / Marvel. Los artistas de las páginas aparecen acreditados en el propio reglamento.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"rulebook-aos": {
		shownIn: "Introducciones de escenarios e historias de campaña (donde las páginas de esa caja están integradas)",
		credit: "Las páginas de cómic impresas en el reglamento de campaña de Agents of S.H.I.E.L.D. (mc50_rulebook-web.pdf), renderizadas a partir del PDF oficial. Fantasy Flight Games / Marvel. Los artistas de las páginas aparecen acreditados en el propio reglamento.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"rulebook-fne": {
		shownIn: "Introducciones de escenarios e historias de campaña (donde las páginas de esa caja están integradas)",
		credit: "Las páginas de cómic impresas en el reglamento de campaña de Fear No Evil (mc60_rulebook-web.pdf), renderizadas a partir del PDF oficial. Fantasy Flight Games / Marvel. Los artistas de las páginas aparecen acreditados en el propio reglamento.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"hero-art": {
		shownIn: "Toma asiento (selección de héroe) e ilustraciones de Extras",
		credit: "Una imagen por cada identidad de héroe. Todavía no constan el artista ni la fuente original. La imagen de Elektra está firmada \"END '15\", con color de Skipper, y la de Iron Fist está firmada por Fritz Casas; ambos nombres se han leído de las firmas y no están confirmados.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"villain-art": {
		shownIn: "Selección de escenario, Fin de la partida, introducciones de escenarios sueltos e ilustraciones de Extras",
		credit: "Imágenes de villano, de victoria y de derrota de cada escenario, y las ilustraciones de introducción. Todavía no constan el artista ni la fuente original.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"teamup-art": {
		shownIn: "El tablero, la primera vez que se activa una carta de Equipo",
		credit: "Una imagen de presentación y una insignia por cada pareja de Equipo. Todavía no constan el artista ni la fuente original. La imagen de Iron Fist y Luke Cage no lleva firma; se desconoce su artista.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"pack-art": {
		shownIn: "Encabezados de la estantería de packs (cuando hay una portada)",
		credit: "Portadas de packs e imágenes promocionales. Todavía no constan el artista ni la fuente original.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"title-art": {
		shownIn: "La pantalla de Título (una al azar) e ilustraciones de Extras",
		credit: "Arte de caja, arte promocional y fondos de pantalla, entre ellos la caja del Core Set, la contraportada de Back to Basics, los X-Men de Mutant Genesis, Rise of Apocalypse y el equipo de Spider-Verse. Hercules es de Bruno Frenda (ArtStation); todavía no constan los artistas ni las fuentes de los demás.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"extras-art": {
		shownIn: "Extras, pestaña Ilustraciones (Psylocke y Angel, y las imágenes que se desbloquean jugando)",
		credit: "Imágenes siempre disponibles, como Psylocke y Angel. Todavía no constan el artista ni la fuente original.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"vazquez-gmw": {
		shownIn: "Lector de cómics de la campaña",
		credit: "Seis guiones gráficos de cómic de Guardians of the Galaxy hechos por un fan, obra de Joey Vazquez, dibujados para esta campaña.",
		notice: "Personajes (c) Marvel. Páginas (c) Joey Vazquez."
	},
	"vazquez-mts": {
		shownIn: "Lector de cómics de la campaña",
		credit: "Seis guiones gráficos de cómic de Marvel Champions hechos por un fan, obra de Joey Vazquez, dibujados para esta campaña.",
		notice: "Personajes (c) Marvel. Páginas (c) Joey Vazquez."
	},
	"vazquez-sm": {
		shownIn: "Lector de cómics de la campaña",
		credit: "Ocho guiones gráficos de cómic de Marvel Champions hechos por un fan, obra de Joey Vazquez, dibujados para esta campaña.",
		notice: "Personajes (c) Marvel. Páginas (c) Joey Vazquez."
	},
	"campaign-covers": {
		shownIn: "Losetas de saga, portadas de campaña, paneles de historia y las páginas de MojoMania",
		credit: "Ilustraciones de portada y de imagen única de la historia para las cajas de campaña, incluidas las páginas de la emisión de MojoMania y de los X-Babies. Todavía no constan el artista ni la fuente original.",
		notice: "Marvel Champions pertenece a Fantasy Flight Games. Ilustraciones y personajes (c) Marvel."
	},
	"fne-art-heist": {
		shownIn: "Cada apertura de número de Fear No Evil, construida a partir del escenario y su villano",
		credit: "El pack modular de cómics del propietario del proyecto (2026-10-20): adaptaciones editadas con IA de viñetas de cómic, además de fondos de escenario, inserciones de villanos y las páginas de Final Showdown generados con IA, hechos con una herramienta de imágenes por IA; no son viñetas exactas de los cómics. Art Museum Heist y The Getaway: a partir de viñetas de Black Cat (2019) #1 (Marvel Comics), guion de Jed MacKay, dibujo de Travel Foreman, Mike Dowling y Nao Fuji, portada de J. Scott Campbell. Protection Racket: en su mayoría a partir de viñetas de Daredevil (2019) #17 (Marvel Comics), guion de Chip Zdarsky, dibujo de Jorge Fornés, portada de Julian Totino Tedesco. The Raft Breakout: a partir de New Avengers (2004) #1-3 (Marvel Comics), guion de Brian Michael Bendis, lápices de David Finch, tintas de Danny Miki, Mark Morales, Allen Martinez y Victor Olazaba, color de Frank D'Armata. Stop the Presses!: a partir de Devil's Reign (2021-2022) (Marvel Comics), guion de Chip Zdarsky, dibujo y portadas de Marco Checchetto.",
		notice: "(c) Marvel. Se usa en este proyecto de fans; no se reclama ninguna propiedad."
	},
	"fne-villain-outcomes": {
		shownIn: "Fin de la partida tras una partida de Fear No Evil, según el villano al que te hayas enfrentado; el traslado de Kingpin en Extras",
		credit: "Ocho imágenes de desenlace sin texto (Hammerhead, Bullseye, Purple Man, Typhoid Mary, Kingpin) aportadas por el propietario del proyecto y generadas con una herramienta de imágenes por IA. Desenlaces imaginados, no viñetas de cómic.",
		notice: "(c) Marvel. Se usa en este proyecto de fans; no se reclama ninguna propiedad."
	},
	"shadowland-comic": {
		shownIn: "Historia de la campaña Shadowland (las secuelas se leen entre números) e ilustraciones de Extras",
		credit: "Seis páginas rotuladas de Shadowland (2010) #1-5 de Marvel, con el Daredevil poseído y la Mano (el propietario del proyecto, 2026-10-20), algunas del #5. Guion de Andy Diggle; lápices de Billy Tan. No consta de qué número procede cada página.",
		notice: "(c) Marvel. Se usa en este proyecto de fans; no se reclama ninguna propiedad."
	},
	"shadowland-panels": {
		shownIn: "Portada de la campaña Shadowland, aperturas de número y loseta de escenario; ilustraciones de Extras",
		credit: "Cinco imágenes de viñetas del arte promocional de Marvel Champions: Shadowland (MC65), tomadas del pie de la página de Shadowland de Hall of Heroes (el propietario del proyecto, 2026-10-20). Todavía no consta el artista.",
		notice: "(c) Marvel. Se usa en este proyecto de fans; no se reclama ninguna propiedad."
	},
	"avengers-11": {
		shownIn: "Extras ▸ Historias paralelas, desbloqueadas con el logro Worthy of a Second Date?",
		credit: "Marvel Comics, publicado el 12 de diciembre de 2018 (con fecha de portada de enero de 2019). Guion de Jason Aaron; lápices de Cory Smith, Ed McGuinness y Karl Kesel; portada de Ed McGuinness. Páginas 6, 11, 16 y 17. Los entintadores, el colorista y el rotulista no figuran en la entrada de la biblioteca del propietario del proyecto, así que todavía no constan.",
		notice: "(c) Marvel. Se usa en este proyecto de fans; no se reclama ninguna propiedad."
	},
	soundtrack: {
		shownIn: "Temas del Título, de la partida, de los escenarios y de las campañas, y la gramola de Extras",
		credit: "Música instrumental original generada con Google Gemini a partir de indicaciones escritas para este proyecto (el propietario del proyecto, 2026-10-20): sin voces y sin basarse en ningún tema existente.",
		notice: "Música generada con IA mediante Google Gemini, sujeta a las condiciones de Google para el contenido generado; no se acredita a ningún compositor humano. Este proyecto no te concede ninguna licencia sobre ella."
	},
	sfx: {
		shownIn: "Cartas jugadas, ataques, intervenciones, reposición de la mano, Extras y logros desbloqueados",
		credit: "Sonidos breves libres de derechos reunidos de varias bibliotecas de sonidos gratuitas en línea (el propietario del proyecto, 2026-10-20). El sonido de \"Logro desbloqueado\" es \"Level Complete\" de Universfield (Pixabay).",
		notice: "Sonidos libres de derechos, usados bajo la licencia propia de cada biblioteca."
	},
	phaser: {
		shownIn: "Todas las pantallas",
		credit: "Phaser de Phaser Studio (MIT). phaser4-rex-plugins (rexUI) de Rex Rainbow (MIT).",
		notice: "Con licencia MIT."
	},
	shells: {
		shownIn: "Las versiones de escritorio, móvil y web",
		credit: "Tauri (MIT o Apache-2.0), Capacitor de Ionic (MIT), Vite (MIT).",
		notice: "Código abierto bajo sus propias licencias."
	},
	fonts: {
		shownIn: "Títulos, cuerpo de texto y números",
		credit: "Bangers de Vernon Adams, IBM Plex Mono de IBM y Public Sans del U.S. Web Design System, todas a través de Fontsource.",
		notice: "SIL Open Font License 1.1."
	},
	"champions-icons": {
		shownIn: "Etiquetas de las cartas adjuntas en el tablero (coste para retirarlas)",
		credit: "Fuente de iconos Champions (dos versiones, ChampionsIcons y ChampionsIcons2), compartida por BluefireF5ran (comunidad); todavía no constan su origen ni su licencia.",
		notice: "No constan el origen ni la licencia."
	}
};
// src/view/credits-model.ts
/**
* The Art & Credits screen (`scenes/credits.ts`) as plain data: the fan-project notice, then one section per group of
* `content/credits.ts`, each entry a row, worded in the player's language. The screen's own words, the notices and the
* group titles come from `i18n/`; each entry's place, credit and notice in Spanish from `content/credits-es.ts`
* (names, titles, URLs and licence identifiers stay as written). An entry's title is the work's or the source's name. Rows are read-only text, so a phone swipe that lifts over one fires nothing (CLAUDE.md, no
* tap on finger lift).
*/
var GROUP_TITLES = {
	game: "credits.group.game",
	"card-art": "credits.group.cardArt",
	"hero-villain-art": "credits.group.heroVillainArt",
	story: "credits.group.story",
	music: "credits.group.music",
	tools: "credits.group.tools"
};
/** The notices several entries share, and the intro lines, by their English text. */
var SHARED_TEXT = /* @__PURE__ */ new Map([
	[FAN_PROJECT_NOTICE, "credits.intro.fanProject"],
	[CREDITS_INTRO[1], "credits.intro.terms"],
	[FFG_MARVEL, "credits.notice.ffgMarvel"],
	[MARVEL, "credits.notice.marvel"],
	[ARTIST_NOT_RECORDED, "credits.notice.artistNotRecorded"]
]);
/** `text` in the player's language when it is one of the shared lines, else as written. */
var translated = (text) => {
	const key = SHARED_TEXT.get(text);
	return key ? t(key) : text;
};
/** An entry's place, credit and notice in the player's language. */
function wordsOf(entry) {
	return (artLanguageNow() === "es" ? CREDITS_ES[entry.id] : void 0) ?? {
		shownIn: entry.shownIn,
		credit: translated(entry.credit),
		notice: translated(entry.notice)
	};
}
var shownInLabelOf = (entry) => t("credits.shownIn", { where: wordsOf(entry).shownIn });
function creditsRowsOf() {
	const rows = CREDITS_INTRO.map((text) => ({
		kind: "notice",
		text: translated(text)
	}));
	for (const group of CREDIT_GROUPS) {
		const entries = CREDITS.filter((entry) => entry.group === group.id);
		if (entries.length === 0) continue;
		rows.push({
			kind: "section",
			id: group.id,
			title: t(GROUP_TITLES[group.id]),
			count: String(entries.length)
		});
		for (const entry of entries) rows.push({
			kind: "entry",
			entry,
			title: entry.title,
			lines: [
				{
					text: shownInLabelOf(entry),
					tone: "small"
				},
				{
					text: wordsOf(entry).credit,
					tone: "body"
				},
				{
					text: wordsOf(entry).notice,
					tone: "small"
				},
				...entry.url ? [{
					text: entry.url,
					tone: "small"
				}] : []
			]
		});
	}
	return rows;
}
// src/scenes/credits.ts
/**
* Art & Credits: the fan-project notice and then who made the card scans, art, comics, music and tools, in one
* scrolling list (`content/credits.ts`, worded and ordered by `view/credits-model.ts`). Reached from Extras; Back
* returns there.
*
* **The screen is one custom element**, `mc-credits-page` (`views/credits/`): the ink `mc-top-bar` over `@mc/ui`'s
* `mc-credits-list`. Read-only: no row is a control and no web address opens from here, so a swipe that ends over a row
* can fire nothing (CLAUDE.md, no tap on finger lift); the only press is the bar's Back. A pad or keyboard walks the
* entries (each a focus stop that does nothing on A; the list follows the ring). An entry whose artist or source the
* repo does not record says so in its credit line, in words.
*
* This scene mounts the page, sets its `model` and keeps what is a decision: the focus route (its ring drawn in the
* panel layer, `dom/dom-ring.ts`), the glyph on Back, paging and the way back to Extras.
*/
/** How far a page (Page Up / Down, a shoulder button) scrolls, as a share of the list's height. */
var PAGE = .85;
var CreditsScene = class extends __webpack_exports__default.Scene {
	#render = new SceneRender(() => this.#alive);
	#route = null;
	#alive = false;
	#glyphs;
	#mounted = null;
	#stamp = 0;
	constructor() {
		super(SCENES.credits);
	}
	create() {
		this.#render.reopen();
		this.#alive = true;
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		const { width, height } = this.scale.gameSize;
		const mounted = mountElement(this, "mc-credits-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#mounted = mounted;
		mounted.element.addEventListener("mc-credits", (event) => {
			if (event.detail.type === "back") this.#back();
		});
		this.#glyphs = new ControlGlyphs(this, () => this.#draw());
		this.#route = new FocusRoute(this, {
			onCancel: () => this.#back(),
			onPage: (direction) => this.#scrollBy(direction * this.#pageHeight()),
			onHomeEnd: (edge) => this.#scroller()?.scrollTo({ top: edge === "home" ? 0 : Number.MAX_SAFE_INTEGER }),
			onScroll: (_dx, dy) => this.#scrollBy(dy),
			ring: domFocusRing
		});
		const offLanguage = onLanguageChange(() => this.#draw());
		this.scale.on("resize", this.#draw, this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#render.close();
			this.#alive = false;
			offLanguage();
			this.scale.off("resize", this.#draw, this);
			this.#glyphs.dispose();
			this.#mounted = null;
		});
		this.#draw();
		fadeScreenIn(this);
	}
	#back() {
		this.scale.off("resize", this.#draw, this);
		goToScreen(this, SCENES.extras);
	}
	#scroller() {
		return this.#mounted?.element.scroller ?? null;
	}
	#scrollBy(dy) {
		this.#scroller()?.scrollBy({ top: dy });
	}
	#pageHeight() {
		return (this.#scroller()?.clientHeight ?? 0) * PAGE;
	}
	#draw() {
		const mounted = this.#mounted;
		if (!this.#alive || !mounted) return;
		const { region, element } = mounted;
		const { width, height } = this.scale.gameSize;
		const form = formFactorFor(width, height);
		const phone = form === "phone" || form === "phoneLandscape";
		const stamp = ++this.#stamp;
		this.#glyphs.reset();
		const back = phone ? "◂" : t("credits.back");
		const title = t("credits.title");
		const glyph = this.#glyphs.glyph("back", ["cancel"], "ink", 44);
		this.#glyphs.settled();
		const rows = creditsRowsOf();
		region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		element.model = {
			phone,
			bar: {
				title,
				backLabel: back,
				backGlyph: hintGlyphOf(glyph)
			},
			rows: rows.map((row) => row.kind === "entry" ? {
				kind: "entry",
				title: row.title,
				lines: row.lines
			} : row)
		};
		this.#render.render(element, () => {
			if (stamp !== this.#stamp || !this.#alive) return;
			this.#syncStops(rows);
		});
	}
	/** The route's stops: Back, then each entry (a stop that does nothing on A), the list following the ring. */
	#syncStops(rows) {
		const mounted = this.#mounted;
		if (!mounted || !this.#route) return;
		const { region, element } = mounted;
		const stops = new Map(focusStopsOf(element, (target) => region.rectOf(target)));
		const order = stops.has("back") ? ["back"] : [];
		const view = () => {
			const scroller = this.#scroller();
			return scroller ? region.rectOf(scroller) : {
				x: 0,
				y: 0,
				width: 0,
				height: 0
			};
		};
		rows.forEach((row, index) => {
			if (row.kind === "section") return;
			const key = `row:${index}`;
			order.push(key);
			const found = () => element.rowElement(index);
			stops.set(key, {
				rect: () => {
					const row = found();
					return row ? clipToView(region.rectOf(row), view()) : view();
				},
				view,
				activate: () => void 0,
				ensureVisible: () => found()?.scrollIntoView({ block: "nearest" })
			});
		});
		this.#route.set(order, stops);
	}
};
export { CreditsScene };
