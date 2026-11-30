const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/settings-search-B4-sQ8HH.js","assets/deck-search-BIRMHXTh.js","assets/art-source-BkYxbMUr.js","assets/language-change-FOdj55m0.js","assets/translate-7QrPtBxA.js","assets/es-BWBBODjg.js","assets/controls-rows-CWwK1_D1.js","assets/input-shortcuts-BDd0Axu9.js","assets/input-glyph-model-Bok7nXPn.js","assets/pad-layer-bindings-CBUsQovO.js","assets/pad-family-D_HkGtTP.js","assets/pool-H7vPnMc2.js","assets/src-CjKF1qqL.js","assets/src-DScCXzM6.js","assets/setup-DwgtlrGq.js","assets/campaign-BkCTHFs4.js","assets/src-Bd5ah3Vu.js","assets/setup-B2CYFpGG.js","assets/core-z89V8WXK.js","assets/deadly-contraptions-D6uU7icy.js","assets/setup-DBR9_Mxt.js","assets/wave11-DRQrzolw.js","assets/cards-DaRWqPGn.js","assets/scenario-options-ieT5nTSj.js","assets/pack-registry-v1TXLJl5.js","assets/pad-layers-DOSOlqOe.js","assets/progression-guide-BmmkNL3C.js","assets/unlocks-CShbzcl5.js","assets/packs-Cx7JSjdH.js","assets/story-BYbBQe1z.js","assets/hero-names-Ca-JpI-O.js","assets/campaign-storage-CWlS0x0x.js","assets/game-storage-DtGzLCd2.js","assets/app-version-Bfkgcw2n.js","assets/room-seats-Cux08ftV.js","assets/room-play-DUOxtgzl.js","assets/rules-reference-B2qmc0io.js","assets/new-in-box-model-sPZAM-62.js","assets/layout-DGbpO-ga.js","assets/tokens-73oS1jOt.js","assets/save-data-model-VtjobiSa.js","assets/save-file-DTKmYj8o.js","assets/save-transfer-model-C7fqJqX7.js","assets/transfer-crypto-CDXswlv2.js","assets/sync-model-BOIMIeob.js","assets/sync-status-C3nU6mIV.js","assets/transfer-config-C9eU-U5f.js","assets/global-stats-ui-Cuy38Dcg.js","assets/player-stats-model-BG1toRls.js","assets/past-games-model-CbjeXuze.js","assets/version-CV8y2rRT.js","assets/aspect-stamp-CfxuPBrd.js","assets/continue-label-Wy4wmbIM.js","assets/deck-insights-D6XcfBGN.js","assets/unlocks-model-OJujmMci.js","assets/aspects-r_ZbQDO6.js","assets/tutorial-lessons-DysqgprR.js"])))=>i.map(i=>d[i]);
import { B as BlockStyles, C as c, G as i$1, H as ScrollerStyles, J as b, K as A, W as BaseStyles, X as i, z as PressSurfaceStyles } from "./dom-ring-DIjOu6gq.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { S as powerSavingState, _ as screenEnvironment, f as knownHardware, h as drawsAtScreenDensity, l as hardwareSummaryOf, u as recommendedScreenOf, x as powerSavingOn, y as canReadPowerSaving } from "./session-DZB5jeGQ.js";
import { k as availableCardLanguages } from "./art-source-BkYxbMUr.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { g as steamInstallRowTitle, h as steamInstallRowDetail } from "./summary-backfill-CYIi3Kq0.js";
import { n as seatNoRewind } from "./seat-context-C_y0C3I0.js";
import { t as EARNED_ITEMS } from "./earned-items-BY3HUmF8.js";
import { p as unlocks } from "./progression-CQTdvYyC.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { a as padAvailable } from "./input-device-Dd1CTaHi.js";
import { a as knownRefreshInfo, c as couchBaseSize } from "./screen-settings-CqjeaOsQ.js";
import { a as desktopMonitor, o as hasDesktopWindow, s as onHandheldLinux, u as resolutionOptionsFor } from "./desktop-window-DvvZzwYs.js";
import { a as knownSteamInstall, t as knownSteamAdd } from "./steam-add-x6ayJ9f5.js";
import { d as saveDataRowTitle, u as saveDataRowDetail } from "./save-data-model-VtjobiSa.js";
import { i as powerSavingRowOf } from "./power-saving-notice-Cy3EEVej.js";
import { n as knownMixerVolume, t as followsWindowsMixer } from "./app-volume-s-6nvkwl.js";
import { A as manualAdjustRowInfoOf, B as nextSettingsAfterCustomPlacement, D as heroArtRowInfoOf, E as guideRowInfoOf, F as nextSettingsAfterAchievementPopupTime, G as nextSettingsAfterFadeColor, H as nextSettingsAfterDeckSignature, I as nextSettingsAfterCardHover, J as nextSettingsAfterInspectCard, L as nextSettingsAfterCardLanguage, M as nextGuidePrefsAfterRow, N as nextSettingsAfterAchievementPopupPlace, O as inspectCardRowInfoOf, P as nextSettingsAfterAchievementPopupSize, R as nextSettingsAfterCardSize, S as gameVolumeRowInfoOf, T as guideRowDetailOf, V as nextSettingsAfterDeckListOnOpen, W as nextSettingsAfterEffectsVolume, X as nextSettingsAfterPlayAreaOrder, Y as nextSettingsAfterMusicVolume, _ as effectsVolumeRowInfoOf, a as cardLanguageRowInfoOf, b as fadedCampaignArtRowInfoOf, c as couchModeRowInfoOf, ct as renderScaleRowShown, d as deckCopyLimitsRowInfoOf, dt as settingsRowInfoOf, f as deckListOnOpenRowInfoOf, ft as showPreconDecksRowInfoOf, g as earnedItemRowInfoOf, gt as villainRowInfoOf, h as displayModeRowInfoOf, ht as undoPastTurnRowInfoOf, i as cardHoverRowInfoOf, it as nextSettingsAfterVillainRow, j as musicVolumeRowInfoOf, k as liveWatchRowInfoOf, l as customPlacementRowInfoOf, lt as resolutionRowInfoOf, m as discordRowInfoOf, mt as tokenMotionRowInfoOf, n as achievementPopupSizeRowInfoOf, nt as nextSettingsAfterTokenMotion, o as cardSizeRowInfoOf, ot as playAreaOrderRowInfoOf, p as deckSignatureRowInfoOf, q as nextSettingsAfterHeroArt, r as achievementPopupTimeRowInfoOf, rt as nextSettingsAfterUndoPastTurn, st as renderScaleRowInfoOf, t as achievementPopupPlaceRowInfoOf, tt as nextSettingsAfterToggle, u as customUnlockedRowInfoOf, v as extraModularSetsRowInfoOf, w as guideLevelSearchDetail, x as frameRateRowInfoOf, y as fadeColorRowInfoOf } from "./settings-rows-CjKjObel.js";
import { d as unlocksSummaryOf } from "./unlocks-model-OJujmMci.js";
import { t as switchRow } from "./switch-row-BenSlhwv.js";
// src/components/pause/shared/pause-type.styles.ts
/** Pause's own type scale, over the shared layers: a small capitals label. */
var PauseTypeStyles = i`
  .label {
    font-size: var(--mc-small-11, 11px);
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }
`;
// src/components/search-results/search-link-row.ts
/** `text` with the matched ranges wrapped in `<mark>` (an underline and a tint: the match is never colour alone). */
function marked(text, ranges) {
	if (!ranges || ranges.length === 0) return text;
	const parts = [];
	let at = 0;
	for (const { start, end } of ranges) {
		if (start < at || end > text.length || end <= start) continue;
		if (start > at) parts.push(text.slice(at, start));
		parts.push(b`<mark>${text.slice(start, end)}</mark>`);
		at = end;
	}
	if (at < text.length) parts.push(text.slice(at));
	return parts;
}
/**
* A row that opens something, on the shared `mc-link-row`: a Quick reference row (an ink row, a title over its
* detail, a chevron), a compact cell that shares the Reference toggle's line (its title alone), or a search result (a
* flat line: the title with what matched marked, the place it was found, the detail, a chevron). A tap raises the
* row's action; a row with no target yet is dimmed, takes no chevron and does nothing.  The screen (Pause, Settings) only maps its input here:
* the press, the focus stop and the look are the shared row's.
*/
function searchLinkRow(row) {
	const trail = row.disabled || row.variant === "compact" ? b`<span slot="trail"></span>` : A;
	if (row.variant === "result") return b`<mc-link-row
      tone="flat"
      class="result"
      .stop=${row.stop}
      .action=${row.action}
      ?disabled=${row.disabled ?? false}
      >${trail}
      <div class="top">
        <span class="result-title">${marked(row.title, row.titleRanges)}</span>
        ${row.place ? b`<span class="place">${row.place}</span>` : A}
      </div>
      <span class="result-detail">${marked(row.detail, row.detailRanges)}</span></mc-link-row
    >`;
	return b`<mc-link-row
    tone="ink"
    ?compact=${row.variant === "compact"}
    .heading=${row.title}
    .detail=${row.variant === "compact" ? "" : row.detail}
    .stop=${row.stop}
    .action=${row.action}
    ?disabled=${row.disabled ?? false}
    >${trail}</mc-link-row
  >`;
}
// src/components/search-results/search-link-row.styles.ts
/** What a section that draws `searchLinkRow` rows styles: a search result's slotted words and its match marks. */
var SearchLinkRowStyles = i`
  mc-link-row {
    min-width: 0;
  }
  mc-link-row .top {
    display: flex;
    align-items: baseline;
    gap: 12px;
  }
  mc-link-row .result-title {
    flex: 1;
    min-width: 0;
    font-size: var(--mc-small-12, 14px);
    font-weight: 700;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  mc-link-row .result-detail {
    display: block;
    margin-top: 3px;
    font-size: var(--mc-small-10, 10px);
    line-height: 1.3;
    opacity: 0.75;
  }
  mc-link-row .place {
    flex: none;
    max-width: 45%;
    font-size: var(--mc-small-10, 10px);
    opacity: 0.6;
    text-align: right;
  }
  mc-link-row mark {
    background: color-mix(in srgb, var(--mc-fill-caution) 45%, transparent);
    color: inherit;
    text-decoration: underline;
  }
`;
// src/components/search-results/mc-search-results/mc-search-results.styles.ts
var McSearchResultsStyles = [
	BaseStyles,
	BlockStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	PauseTypeStyles,
	SearchLinkRowStyles,
	i`
    :host {
      color: var(--mc-text-paper);
    }
    .note {
      margin: 14px 0 6px;
      font-size: var(--mc-small-12, 12px);
      line-height: 1.4;
      opacity: 0.8;
    }
    .heading {
      margin: 12px 0 2px;
      font-size: var(--mc-small-11, 11px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.75;
    }
    .choice {
      padding: 8px 0 10px;
    }
    .choice-title {
      font-size: var(--mc-small-12, 12px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.75;
    }
    .choice-detail {
      margin: 3px 0 8px;
      font-size: var(--mc-small-10, 10px);
      line-height: 1.3;
      opacity: 0.8;
    }
  `
];
// src/components/search-results/mc-search-results/McSearchResults.ts
/**
* # Search results
* What the search found, in groups (Settings, Rules, Reference, More): a Settings switch or choice that can be changed in
* place, and rows that open their page with what matched marked. While the worker has not answered, or when nothing
* matches, a line says so above the groups. The page scrolls it, on the ink ground the pane turns while searching.
*
* Focus stops: `result:<id>`, `result:<id>:<value>` for a choice's cells.
*
* @element mc-pause-results
* @prop input - The answer (`SearchResultsInput`).
* Presses are not raised here: each row carries the `action` its owner gave it, so the screen that composes this list (Pause,
* Settings) reads them through its own relay and the list knows neither screen's events.
*/
var McSearchResults = class McSearchResults extends i$1 {
	static styles = McSearchResultsStyles;
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	/** A row's identity: a switch's or link's stop (`result:<id>`), a choice's own id; never a translated word. */
	static rowKey(result) {
		return result.kind === "choice" ? `choice:${result.row.id}` : result.row.stop;
	}
	#row(result) {
		switch (result.kind) {
			case "switch": {
				const r = result.row;
				return switchRow({
					stop: r.stop,
					title: r.title,
					detail: r.detail,
					state: r.state,
					on: r.on,
					mode: r.unavailable ? "unavailable" : "editable",
					action: r.action
				});
			}
			case "choice": return b`<div class="choice">
          <div class="choice-title">${result.row.title}</div>
          ${result.row.detail ? b`<div class="choice-detail">${result.row.detail}</div>` : A}
          <mc-segments .options=${result.row.options} look=${result.row.look}></mc-segments>
        </div>`;
			case "link": return searchLinkRow(result.row);
		}
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`${input.note ? b`<p class="note">${input.note}</p>` : A}
    ${c(input.groups, (group) => group.id, (group) => b`<section class="group">
          <h3 class="heading">${group.title}</h3>
          ${c(group.rows, (row) => McSearchResults.rowKey(row), (row) => this.#row(row))}
        </section>`)}`;
	}
};
// src/components/search-results/mc-search-results/mc-search-results.ts
if (!customElements.get("mc-search-results")) customElements.define("mc-search-results", McSearchResults);
// src/view/settings-search-client.ts
var spawnSettingsSearchWorker = () => {
	if (typeof Worker === "undefined") return null;
	try {
		return new Worker(new URL(
			/* @vite-ignore */
			"/assets/settings-search.worker-my49E5TJ.js",
			"" + import.meta.url
		), {
			type: "module",
			name: "mc-settings-search"
		});
	} catch {
		return null;
	}
};
var SettingsSearchClient = class {
	#factory;
	#worker = null;
	#started = false;
	#local = null;
	#input = null;
	#latest = 0;
	#pending = null;
	constructor(factory = spawnSettingsSearchWorker) {
		this.#factory = factory;
	}
	#start() {
		if (this.#started) return this.#worker;
		this.#started = true;
		const worker = this.#factory();
		if (!worker) return null;
		worker.onmessage = ({ data }) => {
			if (data.requestId !== this.#latest) return;
			const pending = this.#pending;
			this.#pending = null;
			pending?.done(data.results);
		};
		worker.onerror = () => {
			worker.terminate();
			this.#worker = null;
			const pending = this.#pending;
			this.#pending = null;
			if (pending) this.#searchHere(pending.query, this.#latest, pending.done);
		};
		this.#worker = worker;
		return worker;
	}
	#host() {
		this.#local ??= __vitePreload(async () => {
			const { SettingsSearchHost: Host } = await import("./settings-search-B4-sQ8HH.js");
			return { SettingsSearchHost: Host };
		}, __vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56])).then(({ SettingsSearchHost: Host }) => {
			const host = new Host();
			if (this.#input) host.index(this.#input);
			return host;
		});
		return this.#local;
	}
	#searchHere(query, requestId, done) {
		this.#host().then((host) => {
			if (requestId === this.#latest) done(host.search(query));
		});
	}
	/** What is searched from now on. */
	index(input) {
		this.#input = input;
		const worker = this.#start();
		if (worker) worker.postMessage({
			type: "index",
			input
		});
		else if (this.#local) this.#local.then((host) => host.index(input));
	}
	/** Calls `done` with the matches, best first, unless a newer `search` or a `cancel` has come since. */
	search(query, done) {
		const requestId = ++this.#latest;
		const worker = this.#start();
		if (!worker) {
			this.#searchHere(query, requestId, done);
			return;
		}
		this.#pending = {
			query,
			done
		};
		worker.postMessage({
			type: "query",
			requestId,
			query
		});
	}
	/** Drops any answer still on its way (the query was cleared). */
	cancel() {
		this.#latest++;
		this.#pending = null;
	}
	destroy() {
		this.cancel();
		this.#worker?.terminate();
		this.#worker = null;
	}
};
// src/view/pause-search.ts
var withSettings = (next) => (state, value) => value === void 0 ? state : {
	...state,
	settings: next(state.settings, value)
};
/**
* Every Settings row Pause's search can find, in no order (the ranking orders them): those it can change in place
* with what a press does, and the rest as rows that open Settings. Rows that need the screen or the desktop window
* (Screen, Window, Couch mode, Game volume, Discord, Steam) are left out: Settings itself has them, and they are found there.
*/
function pauseSettingRowsOf(settings, guide, env) {
	const rows = [];
	const toggle = (row) => {
		rows.push({
			id: row.id,
			title: row.title,
			detail: row.unavailable ?? row.detail,
			control: {
				kind: "toggle",
				on: row.on,
				...row.unavailable !== void 0 ? { unavailable: row.unavailable } : {}
			},
			apply: (state, _value, dpr) => ({
				...state,
				settings: nextSettingsAfterToggle(state.settings, row.id, dpr)
			})
		});
	};
	for (const row of [
		...settingsRowInfoOf(settings, env.powerSaving),
		deckCopyLimitsRowInfoOf(settings),
		showPreconDecksRowInfoOf(settings),
		extraModularSetsRowInfoOf(settings),
		fadedCampaignArtRowInfoOf(settings),
		customUnlockedRowInfoOf(settings),
		manualAdjustRowInfoOf(settings),
		...earnedItemRowInfoOf(settings, env.earned)
	]) toggle(row);
	const choice = (id, info, next) => {
		rows.push({
			id,
			title: info.title,
			detail: info.detail,
			control: {
				kind: "choice",
				options: info.options,
				selected: info.selected
			},
			apply: withSettings((s, v) => next(s, v))
		});
	};
	choice("card-size", cardSizeRowInfoOf(settings), nextSettingsAfterCardSize);
	choice("undo-past-turn", undoPastTurnRowInfoOf(settings), nextSettingsAfterUndoPastTurn);
	choice("play-area-order", playAreaOrderRowInfoOf(settings), nextSettingsAfterPlayAreaOrder);
	choice("token-motion", tokenMotionRowInfoOf(settings), nextSettingsAfterTokenMotion);
	choice("deck-signature", deckSignatureRowInfoOf(settings), nextSettingsAfterDeckSignature);
	choice("deck-list-on-open", deckListOnOpenRowInfoOf(settings), nextSettingsAfterDeckListOnOpen);
	choice("card-hover", cardHoverRowInfoOf(settings), nextSettingsAfterCardHover);
	choice("inspect-card", inspectCardRowInfoOf(settings), nextSettingsAfterInspectCard);
	choice("card-language", cardLanguageRowInfoOf(settings), nextSettingsAfterCardLanguage);
	choice("fade-color", fadeColorRowInfoOf(settings), nextSettingsAfterFadeColor);
	choice("hero-art", heroArtRowInfoOf(settings, env.promoShown), nextSettingsAfterHeroArt);
	choice("custom-placement", customPlacementRowInfoOf(settings), nextSettingsAfterCustomPlacement);
	choice("music-volume", musicVolumeRowInfoOf(settings, env.mixer), nextSettingsAfterMusicVolume);
	choice("effects-volume", effectsVolumeRowInfoOf(settings), nextSettingsAfterEffectsVolume);
	choice("achievement-popup-time", achievementPopupTimeRowInfoOf(settings), nextSettingsAfterAchievementPopupTime);
	choice("achievement-popup-place", achievementPopupPlaceRowInfoOf(settings), nextSettingsAfterAchievementPopupPlace);
	choice("achievement-popup-size", achievementPopupSizeRowInfoOf(settings), nextSettingsAfterAchievementPopupSize);
	const villain = villainRowInfoOf(settings);
	const villainNext = (id) => (s, v) => nextSettingsAfterVillainRow(s, id, v);
	choice("villain-auto", villain.autoAdvance, villainNext("villain-auto"));
	choice("villain-flip-speed", villain.flipSpeed, villainNext("villain-flip-speed"));
	choice("villain-speed", villain.beatSpeed, villainNext("villain-speed"));
	for (const [id, row] of [
		["villain-hold", villain.hold],
		["villain-flip", villain.flip],
		["villain-dock", villain.dock]
	]) rows.push({
		id,
		title: row.title,
		detail: row.detail,
		control: {
			kind: "toggle",
			on: row.on
		},
		apply: (state) => ({
			...state,
			settings: nextSettingsAfterVillainRow(state.settings, id)
		})
	});
	for (const row of guideRowInfoOf(guide)) if (row.kind === "segmented") rows.push({
		id: row.id,
		title: row.title,
		detail: guideLevelSearchDetail(),
		control: {
			kind: "choice",
			options: row.options,
			selected: row.selected
		},
		apply: (state, value) => value === void 0 ? state : {
			...state,
			guide: nextGuidePrefsAfterRow(state.guide, "guide-level", value)
		}
	});
	else if (row.kind === "toggle") rows.push({
		id: row.id,
		title: row.title,
		detail: guideRowDetailOf(row),
		control: {
			kind: "toggle",
			on: row.on
		},
		apply: (state) => ({
			...state,
			guide: nextGuidePrefsAfterRow(state.guide, row.id)
		})
	});
	else rows.push({
		id: row.id,
		title: row.title,
		detail: guideRowDetailOf(row),
		control: { kind: "open" }
	});
	return rows;
}
var groupTitleOf = (id) => id === "settings" ? t("settings.title") : id === "rules" ? t("pause.group.rules") : id === "reference" ? t("pause.reference") : t("pause.group.more");
function groupOf(entry) {
	switch (entry.target.kind) {
		case "setting": return "settings";
		case "rules": return "rules";
		case "pause": return "reference";
		default: return "more";
	}
}
/**
* The ranked results in their groups: Settings first (the reason to search Pause mid-game is usually a setting), then
* Rules, Pause's own Reference rows, and the pages under Settings. Each group keeps the ranking's order; an empty group
* is left out. The Rules group is kept even when empty, for the row that opens the glossary on the query.
*/
function groupPauseResults(results) {
	return [
		"settings",
		"rules",
		"reference",
		"more"
	].flatMap((id) => {
		const inGroup = results.filter((result) => groupOf(result.entry) === id);
		if (inGroup.length === 0 && id !== "rules") return [];
		return [{
			id,
			title: groupTitleOf(id),
			results: inGroup
		}];
	});
}
/**
* What is typed in Pause's search and the worker's answer for it. An answer only ever belongs to the query it was asked
* for: typing again drops the last answer at once (the sheet says it is searching), so a result for an older query is
* never drawn or pressed under a newer one. `reindex` sends what the rows say now and asks again for what is typed, so a
* setting changed from the results reads as it is now.
*/
var PauseSearchSession = class {
	#client;
	#input;
	#onAnswer;
	#query = "";
	#answer = null;
	/** The query the list on screen was last answered for, kept through `setQuery` dropping the answer itself. */
	#lastAnswered = null;
	/**
	* `onAnswer` is told whether the answer is for a new query (a list to read from its top) or a fresh answer for the
	* same one after `reindex` (the same list, where the player was).
	*/
	constructor(client, input, onAnswer) {
		this.#client = client;
		this.#input = input;
		this.#onAnswer = onAnswer;
	}
	get query() {
		return this.#query;
	}
	/** True with something typed: the results have the sheet. */
	get searching() {
		return this.#query.trim() !== "";
	}
	/** The answer for what is typed now; null while it is on its way, and with nothing typed. */
	get results() {
		return this.#answer !== null && this.#answer.query === this.#query ? this.#answer.results : null;
	}
	setQuery(query) {
		this.#query = query;
		if (!this.searching) {
			this.#client.cancel();
			this.#answer = null;
			this.#lastAnswered = null;
			return;
		}
		if (this.#answer?.query !== query) this.#answer = null;
		this.#ask();
	}
	/** Sends what the rows say now, and asks again for what is typed. The answer on screen stays until the new one. */
	reindex() {
		this.#client.index(this.#input());
		if (this.searching) this.#ask();
	}
	#ask() {
		const query = this.#query;
		this.#client.search(query, (results) => {
			if (query !== this.#query) return;
			this.#answer = {
				query,
				results
			};
			const newQuery = this.#lastAnswered !== query;
			this.#lastAnswered = query;
			this.#onAnswer(newQuery);
		});
	}
};
// src/view/settings-sections.ts
/**
* How the standalone Settings screen (`scenes/settings.ts`) groups its rows into labeled sections (issue #169): one
* place that says which setting sits under which heading, in draw order, so the scene only draws and a test can check
* that every setting shows up exactly once. Pure data: the scene still owns each row's control.
*/
/**
* The sections, top to bottom. `guideRowIds` is the Guide group's rows in draw order (`guideRowInfoOf`), which grows
* with the hint warnings. `cardHover` is false off desktop, where there is no mouse popover to size. `gameVolume` is
* true in the Windows desktop app, whose own entry in the Windows volume mixer it sets (#243). The Music and Effects
* volumes show everywhere: a device's own volume moves both together, never one against the other. `desktopWindow` is
* true only in the desktop app, the one build that can change its own window; the Window section is left out elsewhere.
*/
function settingsSectionsOf(input) {
	return [
		{
			id: "gameplay",
			title: t("settings.section.gameplay"),
			items: [
				"confirm-end-turn",
				"not-offered-notices",
				"same-name-conflict",
				"deck-signature",
				"deck-copy-limits",
				"deck-list-on-open",
				"show-precon-decks",
				"extra-modular-sets"
			]
		},
		{
			id: "cards-left",
			title: t("settings.section.cardsLeft"),
			items: [
				"deck-counts-hero",
				"deck-counts-encounter",
				"deck-boost-average"
			]
		},
		{
			id: "villain",
			title: t("settings.section.villain"),
			items: [
				"villain-auto",
				"villain-hold",
				"villain-flip",
				"villain-flip-speed",
				"villain-speed",
				"villain-dock"
			]
		},
		{
			id: "cards",
			title: t("settings.section.cards"),
			items: [
				"card-size",
				"large-schemes",
				"scheme-stack",
				"scheme-fan-background",
				"threat-meter-style",
				"play-area-order",
				"hero-art",
				...input.cardLanguage ? ["card-language"] : [],
				...input.cardHover ? ["card-hover"] : [],
				...input.inspectCard ? ["inspect-card"] : [],
				"hover-hero",
				"hover-villain",
				"large-card-text"
			]
		},
		...input.desktopWindow ? [{
			id: "window",
			title: t("settings.section.window"),
			items: [
				"display-mode",
				"resolution",
				...input.steamDeck ? ["steam-deck"] : []
			]
		}] : [],
		...input.screenSettings ? [{
			id: "screen",
			title: t("settings.section.screen"),
			items: ["render-scale", "frame-rate"]
		}] : [],
		{
			id: "motion",
			title: t("settings.section.motion"),
			items: [
				...input.couchMode ? ["couch-mode"] : [],
				...input.powerSaving ? ["power-saving"] : [],
				"dark-mode",
				"reduced-motion",
				"token-motion",
				"sharper-text",
				"faded-campaign-art",
				"fade-color"
			]
		},
		{
			id: "sound",
			title: t("settings.section.sound"),
			items: [
				"sound",
				...input.gameVolume ? ["game-volume"] : [],
				"music-volume",
				"effects-volume",
				"music-shuffle"
			]
		},
		{
			id: "guide",
			title: t("settings.section.guide"),
			items: input.guideRowIds
		},
		{
			id: "more",
			title: t("settings.section.more"),
			items: [
				"unlocks",
				"stats",
				"save-data",
				...input.controls === false ? [] : ["controls"],
				...input.discord ? ["discord-presence"] : [],
				"live-watch",
				"online-name",
				...input.steamInstall ? ["steam-install"] : [],
				...input.steamAdd ? ["steam-add"] : [],
				"rules"
			]
		},
		{
			id: "achievements",
			title: t("settings.section.achievements"),
			items: [
				"achievement-popup-time",
				"achievement-popup-place",
				"achievement-popup-size"
			]
		},
		{
			id: "custom",
			title: t("settings.section.custom"),
			items: ["custom-placement", "custom-unlocked"]
		},
		...input.cheats === false ? [] : [{
			id: "cheats",
			title: t("settings.section.cheats"),
			items: ["undo-past-turn", "manual-adjust"]
		}],
		{
			id: "earned",
			title: t("settings.section.earned"),
			items: EARNED_ITEMS.map((item) => item.id)
		}
	];
}
/** Which sections each tab shows, left to right. Labels stay short ("Game", not "Gameplay"). Sound has a tab of its own where the rail has room for six (#243); a phone's narrow rail keeps five, with Sound under Display. A tab with two sections heads each one; a tab with one doesn't repeat its own name. */
var TAB_SECTIONS = [
	{
		id: "gameplay",
		label: "settings.tab.gameplay",
		sections: [
			"gameplay",
			"cards-left",
			"villain"
		]
	},
	{
		id: "cards",
		label: "settings.tab.cards",
		sections: ["cards"]
	},
	{
		id: "display",
		label: "settings.tab.display",
		sections: [
			"window",
			"screen",
			"motion"
		]
	},
	{
		id: "sound",
		label: "settings.tab.sound",
		sections: ["sound"]
	},
	{
		id: "guide",
		label: "settings.tab.guide",
		sections: ["guide"]
	},
	{
		id: "more",
		label: "settings.tab.more",
		sections: [
			"more",
			"achievements",
			"custom",
			"cheats",
			"earned"
		]
	}
];
/** The Settings panel's tabs (owner, 2026-10-16: one tab at a time instead of one long scroll), built from `settingsSectionsOf`'s sections. */
function settingsTabsOf(input) {
	const sections = settingsSectionsOf(input);
	const soundTab = input.soundTab !== false;
	return TAB_SECTIONS.filter((tab) => soundTab || tab.id !== "sound").map((tab) => ({
		id: tab.id,
		label: t(tab.label),
		sections: [...tab.sections, ...!soundTab && tab.id === "display" ? ["sound"] : []].flatMap((id) => sections.filter((s) => s.id === id))
	}));
}
// src/scenes/settings-env.ts
/** The Unlocks row's own id: a door to `scenes/unlocks.ts`, drawn after the Table toggles and only on Settings. */
var UNLOCKS_ROW = "unlocks";
/** The Save data row's own id: a door to `scenes/save-data.ts`, right after Unlocks. */
var SAVE_DATA_ROW = "save-data";
var STATS_ROW = "stats";
var statsRowDetail = () => t("settings.stats.detail");
/** The Rules reference row: a door to `scenes/rules.ts`'s glossary, right after Save data (owner, 2026-10-01). */
var RULES_ROW = "rules";
var rulesRowTitle = () => t("settings.rules.title");
var rulesRowDetail = () => t("settings.rules.detail");
/** The Steam Deck row (SteamOS and Bazzite only): back to the display a Deck starts with. */
var steamDeckDetail = () => t("settings.steamDeck.detail");
/** The Controls row: a door to `scenes/controls.ts`, the drawn controller and the keyboard's keys. */
var CONTROLS_ROW = "controls";
var controlsRowDetail = () => t("settings.controls.detail");
/** The narrowest tab cell that still shows "Display" and "Sound" whole (#243). */
var SOUND_TAB_MIN_CELL = 64;
/** The width of the tab rail: the panel is at most 640px (`views/settings`), less its margins and its gutters. */
var settingsTabsWidth = (screenWidth) => Math.min(640, screenWidth - 32) - 32;
/**
* The size couch mode divides, from the real window (couch mode shrinks the game's own size, which must not hide the
* row that undoes it): the fixed resolution when one is set, else the window.
*/
function couchBaseOf(game) {
	return couchBaseSize(game) ?? {
		width: window.innerWidth,
		height: window.innerHeight
	};
}
/** The Couch mode row: any build with a choice besides Off on this window (a phone has none), and while it is on. */
function couchModeShown(game, settings) {
	return settings.couchMode !== "off" || couchModeRowInfoOf(settings, couchBaseOf(game)).options.length > 1;
}
/** The phone apps show Controls only once a controller is connected (the owner, 2026-10-24). */
function controlsShown() {
	return detectPlatform() !== "capacitor" || padAvailable();
}
/** The Screen section: every build, unless `?renderscale=off`. */
function screenSettingsShown() {
	const env = screenEnvironment();
	return drawsAtScreenDensity(env.search);
}
/** What the Screen rows recommend for this device's hardware. */
function screenAdviceOf() {
	const hardware = knownHardware();
	const recommended = recommendedScreenOf(hardware);
	return {
		...recommended,
		tier: t(`settings.tier.${recommended.tier}`),
		summary: hardwareSummaryOf(hardware)
	};
}
/**
* The words of the Settings rows that depend on this device or its window (Screen, Window, Couch mode, Game volume,
* Discord, Steam, power saving) and of its doors (Unlocks, Your stats, Save data, Controls, Rules reference), as Settings
* draws them (`scenes/settings.ts` `#itemsOf`, from the same row info). Pause's search finds these and opens Settings on
* them; it has no control of its own for them. A row this device does not show is simply not in Settings' tabs, which is
* what decides whether it is found.
*/
function settingsDeviceRowsFor(game, width, height, settings) {
	const rows = [];
	const add = (id, row) => {
		rows.push([id, {
			title: row.title,
			detail: row.detail
		}]);
	};
	add("game-volume", gameVolumeRowInfoOf(knownMixerVolume() ?? 100));
	add("card-language", cardLanguageRowInfoOf(settings));
	add("power-saving", powerSavingRowOf(settings, powerSavingState().detected));
	if (screenSettingsShown()) {
		const screen = {
			width,
			height,
			devicePixelRatio: globalThis.devicePixelRatio || 1
		};
		const advice = screenAdviceOf();
		const scale = renderScaleRowInfoOf(settings, screen, advice);
		if (renderScaleRowShown(scale)) add("render-scale", scale);
		add("frame-rate", frameRateRowInfoOf(settings, knownRefreshInfo()?.maxRefreshRate ?? null, powerSavingOn(), advice));
	}
	add("couch-mode", couchModeRowInfoOf(settings, couchBaseOf(game)));
	if (hasDesktopWindow()) {
		const monitor = desktopMonitor();
		const sizes = monitor === null ? [] : resolutionOptionsFor(monitor, settings.displayMode);
		add("display-mode", displayModeRowInfoOf(settings));
		add("resolution", resolutionRowInfoOf(settings, sizes, monitor, monitor?.displayModes !== void 0));
		const discord = discordRowInfoOf(settings);
		add(discord.id, {
			title: discord.title,
			detail: discord.unavailable ?? discord.detail
		});
	}
	add("live-watch", liveWatchRowInfoOf(settings));
	add("steam-deck", {
		title: "Steam Deck",
		detail: steamDeckDetail()
	});
	add("steam-install", {
		title: steamInstallRowTitle(),
		detail: steamInstallRowDetail()
	});
	add("steam-add", {
		title: t("steamAdd.row.title"),
		detail: t("steamAdd.row.detail")
	});
	add(UNLOCKS_ROW, {
		title: t("settings.unlocks.title"),
		detail: unlocksSummaryOf(unlocks())
	});
	add(STATS_ROW, {
		title: t("settings.stats.title"),
		detail: statsRowDetail()
	});
	add(SAVE_DATA_ROW, {
		title: saveDataRowTitle(),
		detail: saveDataRowDetail()
	});
	add(CONTROLS_ROW, {
		title: t("settings.controls.title"),
		detail: controlsRowDetail()
	});
	add(RULES_ROW, {
		title: rulesRowTitle(),
		detail: rulesRowDetail()
	});
	return rows;
}
/** The tabs Settings shows on this device at `width` by `height`. */
function settingsTabsFor(game, width, height, settings, guideRows) {
	return settingsTabsOf({
		guideRowIds: guideRows.map((row) => row.id),
		cardHover: formFactorFor(width, height) === "desktop",
		cardLanguage: availableCardLanguages().length > 1,
		inspectCard: formFactorFor(width, height) === "phone",
		gameVolume: followsWindowsMixer(),
		soundTab: settingsTabsWidth(width) / 6 >= SOUND_TAB_MIN_CELL,
		couchMode: couchModeShown(game, settings),
		desktopWindow: hasDesktopWindow(),
		discord: hasDesktopWindow(),
		steamInstall: knownSteamInstall()?.canUpdate === true,
		steamAdd: knownSteamAdd()?.canAdd === true,
		steamDeck: onHandheldLinux(),
		powerSaving: canReadPowerSaving(detectPlatform(), globalThis.navigator?.userAgent ?? "") || powerSavingState().detected,
		screenSettings: screenSettingsShown(),
		controls: controlsShown(),
		cheats: !seatNoRewind()
	});
}
export { searchLinkRow as C, SearchLinkRowStyles as S, steamDeckDetail as _, UNLOCKS_ROW as a, pauseSettingRowsOf as b, couchBaseOf as c, rulesRowTitle as d, screenAdviceOf as f, statsRowDetail as g, settingsTabsFor as h, STATS_ROW as i, couchModeShown as l, settingsDeviceRowsFor as m, RULES_ROW as n, controlsRowDetail as o, screenSettingsShown as p, SAVE_DATA_ROW as r, controlsShown as s, CONTROLS_ROW as t, rulesRowDetail as u, PauseSearchSession as v, PauseTypeStyles as w, SettingsSearchClient as x, groupPauseResults as y };
