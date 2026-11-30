const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/core-iIW_76d8.js","assets/core-BmCth7or.js","assets/start-tutorial-CYJVAdsu.js","assets/start-tutorial-BTDlHklG.js","assets/session-DZB5jeGQ.js","assets/pool-H7vPnMc2.js","assets/src-CjKF1qqL.js","assets/src-DScCXzM6.js","assets/setup-DwgtlrGq.js","assets/campaign-BkCTHFs4.js","assets/src-Bd5ah3Vu.js","assets/setup-B2CYFpGG.js","assets/core-z89V8WXK.js","assets/deadly-contraptions-D6uU7icy.js","assets/setup-DBR9_Mxt.js","assets/wave11-DRQrzolw.js","assets/cards-DaRWqPGn.js","assets/scenario-options-ieT5nTSj.js","assets/pack-registry-v1TXLJl5.js","assets/campaign-storage-CWlS0x0x.js","assets/decks-BO4Ly5jq.js","assets/packs-Cx7JSjdH.js","assets/pad-family-D_HkGtTP.js","assets/translate-7QrPtBxA.js","assets/art-source-BkYxbMUr.js","assets/language-change-FOdj55m0.js","assets/es-BWBBODjg.js","assets/game-deps-B_0NJ16s.js","assets/deck-search-BIRMHXTh.js","assets/log-lines-BpMwm75_.js","assets/preload-helper-BhofnfyO.js","assets/hero-names-Ca-JpI-O.js","assets/names-Bs13_Idf.js","assets/foe-words-1gIsln3S.js","assets/platform-gHsC5gzk.js","assets/game-packs-BubFS9oL.js","assets/save-data-changed-uh6zJI-g.js","assets/session-core-nZsStAzY.js","assets/game-storage-DtGzLCd2.js","assets/app-version-Bfkgcw2n.js","assets/hidden-reverse-OYP4jsIK.js","assets/team-outcome-ZLUncJd6.js","assets/game-record-Ct8Uw8l3.js","assets/record-together-BEyVKPiQ.js","assets/payment-verdict-B20P-zRR.js","assets/version-CV8y2rRT.js","assets/summary-backfill-CYIi3Kq0.js","assets/room-play-DUOxtgzl.js","assets/session-store-Br3D6ePJ.js","assets/seat-context-C_y0C3I0.js","assets/room-state-DjyPSKJY.js","assets/highlights-Ps3aF7yr.js","assets/input-shortcuts-BDd0Axu9.js","assets/color-scheme-CdFQ4fsx.js","assets/guide-store-BNm0s3vv.js","assets/guide-prefs-CzNMKVzA.js","assets/tutorial-lessons-DysqgprR.js","assets/tutorial-config-Bic_Y3Z3.js","assets/start-mechanic-tryit-D7k3cpBB.js","assets/start-mechanic-tryit-D4B4Gqu2.js","assets/start-aspect-tryit-DrKcCZeC.js","assets/start-aspect-tryit-CFivmmMC.js"])))=>i.map(i=>d[i]);
import { A as tapped, B as BlockStyles, C as c, G as i$1, J as b, K as A, R as PressHostStyles, S as glyphLabelShift, U as InkTextStyles, W as BaseStyles, X as i, Y as w, _ as McPress, a as focusStopsOf, f as mountElement, h as svgOpTemplate, r as bindStopFocus, t as domFocusRing, v as PRESS_EVENT } from "./dom-ring-DIjOu6gq.js";
import { T as sceneOpen, a as maybeShowRendererNotice } from "./input-DMPENlYx.js";
import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, b as surface, d as hit, s as dotGrid } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
import { i as openExternal, n as detectPlatform, r as isNativeShell } from "./platform-gHsC5gzk.js";
import { t as CLIENT_VERSION } from "./version-CV8y2rRT.js";
import { i as onColorSchemeChange, t as colorScheme } from "./color-scheme-CdFQ4fsx.js";
import { T as POOL_CARDS, r as POOL_DEPS, s as POOL_SCENARIOS } from "./pool-H7vPnMc2.js";
import "./src-CjKF1qqL.js";
import { Di as abilityRefsOf } from "./setup-DwgtlrGq.js";
import { R as CATALOG_CARD_COUNT, z as CATALOG_REPRINTS } from "./src-DScCXzM6.js";
import "./src-Bd5ah3Vu.js";
import { S as powerSavingState, b as onPowerSavingChange, t as appSession } from "./session-DZB5jeGQ.js";
import { A as cardLanguage, D as CARD_LANGUAGE_NAMES, O as assetLanguage, s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as notifySaveDataChanged } from "./save-data-changed-uh6zJI-g.js";
import { v as withoutDeckNames } from "./session-core-nZsStAzY.js";
import { a as UPDATE_RESTART_ID, c as channelBadgeOf, d as updateActions, f as STEAM_UPDATE_CLOSED, i as UPDATE_DISMISS_ID, o as appVersionText, s as buildCommit } from "./summary-backfill-CYIi3Kq0.js";
import { r as isFirstLaunch } from "./guide-prefs-CzNMKVzA.js";
import { a as setGuideRunLevelOverride, t as guidePrefs } from "./guide-store-BNm0s3vv.js";
import { t as TUTORIAL_LESSONS } from "./tutorial-lessons-DysqgprR.js";
import { a as earnedAchievementIds, d as refreshUnlocks, g as rankProgressOf, l as lifetimeChampionPoints, p as unlocks, u as onProgressRead } from "./progression-CQTdvYyC.js";
import { r as ensurePictureLoaded, t as coverFit } from "./pictures-WLbUCBA8.js";
import { a as titleArtSizeOf, i as pickTitleArtFor, t as TITLE_ART } from "./title-art-BtbCBIWf.js";
import { n as SCENES, t as CHROME_SCENES } from "./keys-cAzz-xfx.js";
import { n as LANDING_URL, r as OLD_SITE_URL } from "./site-urls-DNRKsixW.js";
import { t as clearWatchAddress } from "./watch-link-CF0-_aDw.js";
import { r as releaseGameAddress, t as clearGameAddress } from "./game-address-cNskcKla.js";
import { r as rollSeed } from "./seed-DO1nJUFA.js";
import { A as withSeatOne, l as initialSetupDraft } from "./setup-draft-DtQ6zPy2.js";
import { o as ADJUSTED_LOG_LINE } from "./replay-host-Blb0ZhWZ.js";
import { t as continueLabelOf } from "./continue-label-Wy4wmbIM.js";
import { t as GAME_LABEL_NAMES } from "./game-label-names-Q7auDcyv.js";
import { t as syncServiceUrl } from "./transfer-config-C9eU-U5f.js";
import { o as SAVED_DATABASES } from "./save-file-DTKmYj8o.js";
import { i as openReplay, o as replayErrorKey } from "./replay-files-DVXnqWkd.js";
import { r as languageCodeOf } from "./language-button-DwFagrJs.js";
import { t as leaveRoomAtTitle } from "./live-watch-D67-b6K5.js";
import { i as holdScreenFor, n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { v as paintDotGrid } from "./widgets-BW_6LTr4.js";
import { t as inputDevice } from "./input-device-Dd1CTaHi.js";
import { i as drawnDensity } from "./screen-settings-CqjeaOsQ.js";
import { i as setReportSlot } from "./primary-activation-WIr1W3fm.js";
import { a as FocusRoute, d as setMusicSlot, i as CHROME_THEME_STOP, n as CHROME_MUSIC_STOP, r as CHROME_REPORT_STOP, t as CHROME_LANGUAGE_STOP } from "./focus-route-BXQuLvGr.js";
import { a as onPackUpdateCount, c as openReportIssue, n as badgeTextOf, o as packUpdateCount, r as checkPackUpdates, t as CHECK_INTERVAL_MS, u as setChromeDrawnByDom } from "./pack-updates-D-pxuOYS.js";
import { t as SYNC_NOW_STOP } from "./mc-sync-chip-BMdpepUi.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { c as quitToDesktop, o as hasDesktopWindow } from "./desktop-window-DvvZzwYs.js";
import { l as steamInstall, o as onSteamInstallChange, r as steamAdd, s as quitForSteamUpdate } from "./steam-add-x6ayJ9f5.js";
import { p as parseReceiveFragment } from "./transfer-crypto-CDXswlv2.js";
import { c as parseLinkFragment } from "./sync-status-C3nU6mIV.js";
import { s as musicSlotBeside } from "./music-player-B0w8UwS4.js";
import { l as titleMenuFocusOrder } from "./screen-focus-Bmm8sjJZ.js";
import { a as shouldShowGamesList, o as playPlatformMarkOf, r as gameRowsOf } from "./games-list-model-C5OtCj-6.js";
import { n as BETA_TAG_TEXT } from "./beta-tag-DID-bXLI.js";
import { t as formatCount } from "./number-format-xQjwX8ve.js";
import { r as rankTitleOf } from "./trophy-room-model-DGVw2Xdm.js";
import { o as readConsent, r as finishedIdsOf, u as wasAsked } from "./global-consent-DAJNIse5.js";
import { a as shouldAskGlobal } from "./global-ask-D-4ePsxE.js";
import { a as shouldShowSyncSetupPrompt, c as syncPromptAnswered, g as titleIsTopScene, i as markSyncPromptSeen, l as syncPromptSeen, n as hasProgressKeys } from "./sync-setup-prompt-CALtQZ0m.js";
import { n as introReplay } from "./replay-entry-yGhpnQCE.js";
import { d as settle, l as open, r as loadSyncCode } from "./sync-credentials-ztWRIsXJ.js";
import { a as enterBuilder, d as setBuilderOrigin, n as CIVIL_WAR_TITLE_LABEL, r as civilWarTitleEntryOf, t as CIVIL_WAR_CYCLE_ID } from "./civil-war-entry-DkOD3Z3C.js";
import { t as logLineWords } from "./pause-log-window-BDeakoKn.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { n as setupMetrics } from "./setup-metrics-AqnKm5nj.js";
import { t as powerSavingFooterOf } from "./power-saving-notice-Cy3EEVej.js";
import { t as fetchLiveRooms } from "./live-rooms-By0-dh0h.js";
import { n as readyUpdateVersion, r as selfUpdateInfo, t as lastUpdateFailed } from "./self-update-Begn029v.js";
import { t as tutorialResumeDecisionFor } from "./tutorial-resume-C3dDGIha.js";
import { n as onSyncApplied } from "./sync-events-D2L_f6vR.js";
import { a as watchSyncChip } from "./sync-chip-watch-CspPa8yl.js";
// ../content/src/data/catalog-codes.ts
/** A printed code without its face letter: `01001a` and `01001b` are both the card `01001`. */
var printedCodeOf = (code) => code.replace(/[a-z]$/, "");
var SCAN_PATH = /\/cards\/(\d{5}[a-z]?)\.png$/;
/**
* Printed cards MarvelCDB has no record of, so the catalog cannot count them: Peni Parker's separate alter-ego card
* (31002, `spdr/provenance.ts`). Its face is drawn from a bundled scan named for its own code, which must not read as a
* card outside the catalog.
*/
var UNLISTED_PRINTED_CODES = /* @__PURE__ */ new Set(["31002"]);
/**
* Every printed card `card` stands for: its own id, plus every face it carries a scan of (a villain's later stages, a
* scheme's back), each as a catalog code — face letters dropped, and a reprint resolved to the card it reprints.
*/
function printedCodesOfCard(card, reprints) {
	const codes = /* @__PURE__ */ new Set();
	const add = (code) => {
		const printed = printedCodeOf(code);
		if (UNLISTED_PRINTED_CODES.has(printed)) return;
		codes.add(reprints[printed] ?? printed);
	};
	if (/^\d{5}[a-z]?$/.test(String(card.id))) add(String(card.id));
	const visit = (value) => {
		if (typeof value === "string") {
			const match = SCAN_PATH.exec(value);
			if (match) add(match[1]);
		} else if (Array.isArray(value)) for (const item of value) visit(item);
		else if (value !== null && typeof value === "object") for (const item of Object.values(value)) visit(item);
	};
	visit(card);
	return codes;
}
// src/components/title/mc-title-banner/mc-title-banner.styles.ts
/** Caution yellow with an ink-on-hue rim: the text on the left, the action buttons after it and the close button at the right. */
var McTitleBannerStyles = i`
  :host {
    display: block;
    container-type: inline-size;
    font-family: var(--mc-font-body);
  }
  .box {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 8px 8px 8px 12px;
    background: var(--mc-fill-caution);
    outline: 2px solid var(--mc-line-ink-on-hue);
    outline-offset: -1px;
    color: var(--mc-text-ink-on-hue);
  }
  .text {
    flex: 1 1 116px;
    min-width: 0;
  }
  .heading,
  .detail {
    font-weight: 800;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .heading {
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1px;
  }
  .detail {
    font-size: var(--mc-small-11, 11px);
  }
  .actions {
    display: flex;
    gap: 8px;
    flex: 0 1 auto;
  }
  mc-button {
    height: 44px;
    min-width: 104px;
    --mc-button-size: 11px;
  }
  .actions mc-button {
    flex: 1 1 104px;
  }
  mc-button.close {
    min-width: 44px;
    width: 44px;
    flex: none;
  }
  .close {
    order: 2;
    margin-left: auto;
  }
  /* A phone: the text and both actions and the close button share one line rather than wrapping the close under them. */
  @container (max-width: 420px) {
    .text {
      flex-basis: 70px;
    }
    mc-button {
      min-width: 84px;
    }
    .actions mc-button {
      flex-basis: 84px;
    }
    mc-button.close {
      min-width: 44px;
    }
  }
`;
// src/components/title/mc-title-banner/McTitleBanner.ts
/**
* # Title banner
* The caution banner: a heading, a detail line, action buttons and a close button. The text and the buttons wrap onto a
* second row on a narrow column. Each button is a focus stop by its key.
*
* @element mc-title-banner
* @prop input - What it says (`TitleBannerInput`).
* @fires mc-press - From a button, keyed by its `data-stop`.
*/
var McTitleBanner = class extends i$1 {
	static styles = McTitleBannerStyles;
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`<div class="box" role="status">
      <div class="text">
        <div class="heading">${input.heading}</div>
        <div class="detail">${input.detail}</div>
      </div>
      <div class="actions">
        ${c(input.buttons, (button) => button.key, (button) => b`<mc-button plain data-stop=${button.key} kind=${button.kind} .label=${button.label}></mc-button>`)}
      </div>
      <mc-button
        class="close"
        plain
        data-stop=${input.dismiss.key}
        kind=${input.dismiss.kind}
        .label=${input.dismiss.label}
      ></mc-button>
    </div>`;
	}
};
// src/components/title/mc-title-banner/mc-title-banner.ts
if (!customElements.get("mc-title-banner")) customElements.define("mc-title-banner", McTitleBanner);
// src/components/title/mc-title-footer/mc-title-footer.styles.ts
/**
* One line: the quiet note at the left, then at the right the links and the build version. Each link is an underlined
* word with a 44px-tall touch target. The note goes where the line is too narrow to hold it with the links.
*/
var McTitleFooterStyles = i`
  :host {
    display: block;
    container-type: inline-size;
    font-family: var(--mc-font-body);
    color: var(--title-text, var(--mc-text-ink));
  }
  .aside {
    text-align: right;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    line-height: 1.2;
    margin-bottom: 4px;
  }
  /* Sync now sits at the right end above the links: where a player looks for the version and what changed. */
  .sync {
    display: flex;
    justify-content: flex-end;
    margin-bottom: 2px;
  }
  .line {
    display: flex;
    align-items: flex-start;
    gap: 10px;
  }
  .note {
    flex: 1;
    min-width: 0;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    line-height: 1.2;
    white-space: nowrap;
    opacity: 0.5;
  }
  .right {
    display: flex;
    margin-left: auto;
    align-items: flex-start;
    gap: 12px;
  }
  .link {
    display: flex;
    align-items: flex-start;
    height: 44px;
    padding: 0 6px;
    margin-right: -6px;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    line-height: 1.2;
    white-space: nowrap;
    cursor: pointer;
    user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  .link span {
    background: linear-gradient(
        color-mix(in srgb, currentColor 60%, transparent),
        color-mix(in srgb, currentColor 60%, transparent)
      )
      bottom / 100% 1px no-repeat;
  }
  /* Not quiet like the version beside it: a player should see at a glance that this is the beta site. */
  .badge {
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    line-height: 1.2;
    white-space: nowrap;
    text-transform: uppercase;
    padding: 1px 5px;
    margin-top: -2px;
    border-radius: 3px;
    color: #ffffff;
    background: var(--mc-fill-red);
  }
  .version {
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    line-height: 1.2;
    white-space: nowrap;
    opacity: 0.5;
  }
  @container (max-width: 440px) {
    .note {
      display: none;
    }
  }
`;
// src/components/title/mc-title-footer/McTitleFooter.ts
/**
* # Title footer
* The footer line: the card-pool note, the release notes link (and Discord where the top row has no room for its icon)
* and the build version, after a badge on a build that isn't the release (the beta site).
* Each link is a focus stop by its key; a tap, and the focus route pressing it, raise
* `mc-pressed` with that key as the action. A link's activation is the shared `tapped()` binding of its own render, so a
* link that goes away (the conditional ones), a changed set of links and a re-attached footer leave nothing bound.
*
* @element mc-title-footer
* @prop input - What it says (`TitleFooterInput`).
* @fires mc-pressed - `PressDetail`, its `action` the link key.
*/
var McTitleFooter = class extends i$1 {
	static styles = McTitleFooterStyles;
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	#press(key) {
		this.dispatchEvent(new CustomEvent(PRESS_EVENT, {
			detail: {
				action: key,
				hold: false
			},
			bubbles: true,
			composed: true
		}));
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`${input.aside ? b`<div class="aside">${input.aside}</div>` : A}
      ${input.sync ? b`<div class="sync"><mc-sync-chip .input=${input.sync}></mc-sync-chip></div>` : A}
      <div class="line">
        <span class="note">${input.note}</span>
        <div class="right">
          ${c(input.links, (link) => link.key, (link) => b`<div
                class="link"
                role="link"
                tabindex="-1"
                data-stop=${link.key}
                ${tapped(() => this.#press(link.key), void 0, { click: true })}
              >
                <span>${link.label}</span>
              </div>`)}
          ${input.badge ? b`<span class="badge">${input.badge}</span>` : A}
          <span class="version">${input.version}</span>
        </div>
      </div>`;
	}
};
// src/components/title/mc-title-footer/mc-title-footer.ts
if (!customElements.get("mc-title-footer")) customElements.define("mc-title-footer", McTitleFooter);
// src/components/title/mc-title-games/mc-title-games.styles.ts
/**
* An ink panel with a paper rim: a heading, then the rows in a natively scrolling list, or the remove question in its
* place. Each row is one whole-row press (resume) with a red Resume button and outlined Watch and Remove buttons along
* its bottom; the buttons sit above the row press area, so a tap on one never also resumes.
*/
var McTitleGamesStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding: 12px;
    gap: 8px;
    background: color-mix(in srgb, var(--mc-fill-ink) 90%, transparent);
    outline: 2px solid var(--mc-line-paper);
    outline-offset: -2px;
    color: var(--mc-text-paper);
    font-family: var(--mc-font-body);
  }
  .heading {
    flex: none;
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 36px;
    font-family: var(--mc-font-display);
    font-size: 18px;
    letter-spacing: 1px;
    line-height: 1.1;
  }
  .heading .text {
    flex: 1;
    min-width: 0;
  }
  .tag {
    flex: none;
    padding: 2px 6px;
    border-radius: 4px;
    background: color-mix(in srgb, var(--mc-fill-red) 28%, transparent);
    outline: 1.5px solid var(--mc-line-red);
    outline-offset: -1.5px;
    font-family: var(--mc-font-mono);
    font-weight: 700;
    font-size: 9px;
    letter-spacing: 1px;
  }
  .hint {
    position: relative;
    flex: none;
    width: 56px;
    height: 24px;
  }
  mc-glyph-hint {
    left: auto;
    right: 0;
  }
  .list {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: thin;
  }
  .row {
    position: relative;
    flex: none;
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 6px 10px;
    padding: 10px;
    background: color-mix(in srgb, var(--mc-fill-paper) 10%, transparent);
    outline: 2px solid color-mix(in srgb, var(--mc-line-paper) 55%, transparent);
    outline-offset: -2px;
  }
  .icon {
    grid-row: 1 / 3;
    width: 24px;
    height: 24px;
    align-self: center;
  }
  .icon svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .name {
    font-weight: 800;
    font-size: 14px;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .detail {
    font-size: 12px;
    line-height: 1.25;
    opacity: 0.8;
  }
  .buttons {
    grid-column: 1 / -1;
    display: flex;
    gap: 8px;
    align-items: center;
  }
  .buttons mc-button {
    position: relative;
    z-index: 2;
    flex: 1 1 0;
    height: 40px;
    --mc-button-size: 13px;
  }
  .buttons mc-button.resume {
    flex: 2 1 0;
  }
  .needs {
    flex: 2 1 0;
    font-weight: 800;
    font-size: 13px;
    line-height: 1.2;
  }
  mc-hit-area {
    inset: 0;
  }
  .ask {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
    background: color-mix(in srgb, var(--mc-fill-paper) 10%, transparent);
    outline: 2px solid color-mix(in srgb, var(--mc-line-paper) 55%, transparent);
    outline-offset: -2px;
  }
  .ask .name {
    font-size: 15px;
  }
  .ask .message {
    font-size: 14px;
    line-height: 1.4;
  }
  .error {
    font-size: 13px;
    color: var(--mc-text-caution);
  }
  .answers {
    margin-top: auto;
    display: flex;
    gap: 8px;
  }
  .answers .keep {
    position: relative;
    flex: 1;
  }
  .answers mc-button {
    height: 44px;
    --mc-button-size: 16px;
  }
  .answers mc-button.remove {
    flex: 1;
  }
`;
// src/components/title/mc-title-games/McTitleGames.ts
/**
* # Title games panel
* The In-progress games panel of a wide Title: a heading, then every game as a row with Resume, Watch and Remove, or the
* "Remove this game?" question in its place. It owns no state: the scene says which game is being asked about, and
* every control is a focus stop (`game:<id>`, `game-watch:<id>`, `game-remove:<id>`, `remove-keep`, `remove-confirm`).
*
* @element mc-title-games
* @prop input - What it shows (`TitleGamesInput`).
* @fires mc-press - From a button, keyed by its `data-stop`.
* @fires mc-pressed - A tap on a row, its `action` the `game:<id>` key.
*/
var McTitleGames = class extends i$1 {
	static styles = McTitleGamesStyles;
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	#row(row, enabled) {
		const blocked = row.needsUpdate !== null;
		return b`<div class="row">
      <mc-hit-area .action=${`game:${row.id}`} ?disabled=${blocked || !enabled}></mc-hit-area>
      ${row.icon ? b`<div class="icon" role="img" aria-label=${row.icon.label}>
              <svg viewBox=${`0 0 ${row.icon.grid} ${row.icon.grid}`} aria-hidden="true">
                ${row.icon.ops.map((op) => svgOpTemplate(op))}
              </svg>
            </div>` : b`<div class="icon"></div>`}
      <div>
        <div class="name">${row.title}</div>
        <div class="detail">${row.detail}</div>
      </div>
      <div class="buttons">
        ${blocked ? b`<div class="needs" data-stop=${`game:${row.id}`}>${row.needsUpdate}</div>` : b`<mc-button
                class="resume"
                plain
                kind="primary"
                data-stop=${`game:${row.id}`}
                .label=${row.resume}
                ?disabled=${!enabled}
              ></mc-button>`}
        ${blocked ? A : b`<mc-button
                plain
                kind="onInk"
                data-stop=${`game-watch:${row.id}`}
                .label=${row.watch}
                ?disabled=${!enabled}
              ></mc-button>`}
        <mc-button
          plain
          kind="onInk"
          data-stop=${`game-remove:${row.id}`}
          .label=${row.remove}
          ?disabled=${!enabled}
        ></mc-button>
      </div>
    </div>`;
	}
	#ask(confirm, enabled) {
		return b`<div class="ask">
      <div class="name">${confirm.title}</div>
      <div class="message">${confirm.message}</div>
      ${confirm.error ? b`<div class="error">${confirm.error}</div>` : A}
      <div class="answers">
        <div class="keep">
          <mc-button
            plain
            kind="onInk"
            data-stop="remove-keep"
            .label=${confirm.keep}
            ?disabled=${!enabled}
          ></mc-button>
          ${confirm.keepGlyph ? b`<mc-glyph-hint .glyph=${confirm.keepGlyph}></mc-glyph-hint>` : A}
        </div>
        <mc-button
          class="remove"
          plain
          kind="primary"
          data-stop="remove-confirm"
          .label=${confirm.remove}
          ?disabled=${!enabled}
        ></mc-button>
      </div>
    </div>`;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`<div class="heading">
        <span class="text">${input.heading}</span>
        ${input.tag ? b`<span class="tag">${input.tag}</span>` : A}
        <span class="hint">${input.hint ? b`<mc-glyph-hint .glyph=${input.hint}></mc-glyph-hint>` : A}</span>
      </div>
      ${input.confirming ? this.#ask(input.confirming, input.enabled) : b`<div class="list">
              ${c(input.rows, (row) => row.id, (row) => this.#row(row, input.enabled))}
            </div>`}`;
	}
};
// src/components/title/mc-title-games/mc-title-games.ts
if (!customElements.get("mc-title-games")) customElements.define("mc-title-games", McTitleGames);
// src/components/title/mc-title-icon-row/mc-title-icon-row.styles.ts
/**
* A right-aligned row of square chrome buttons 8px apart (44px, 40px on a phone); a button with words beside its picture
* is wider (58px, 52px on a phone). The measures are the table top bar slots (`view/language-button.ts`), so the pop-ups
* that anchor to a slot land on the button.
*/
var McTitleIconRowStyles = i`
  :host {
    display: flex;
    flex-direction: row;
    justify-content: flex-end;
    align-items: center;
    gap: 8px;
    --icon-button-size: 44px;
    --wide-width: 58px;
  }
  :host([mode="phone"]) {
    --icon-button-size: 40px;
    --wide-width: 52px;
  }
  mc-icon-button[label] {
    --icon-button-width: var(--wide-width);
  }
`;
// src/components/title/mc-title-icon-row/McTitleIconRow.ts
/**
* # Title icon row
* The top row of chrome icon buttons (store, Discord, theme, language, music, report), composed from `mc-icon-button`.
* Each button is a focus stop by its key and reports the key when pressed.
*
* @element mc-title-icon-row
* @prop input - The buttons (`TitleIconRowInput`).
* @attr mode - wide | phone (reflected): the buttons are 44px, or 40px on a phone.
* @fires mc-pressed - `PressDetail`, its `action` the button key.
*/
var McTitleIconRow = class extends i$1 {
	static styles = McTitleIconRowStyles;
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
	render() {
		const input = this.input;
		if (!input) return A;
		return b`${c(input.buttons, (button) => button.key, (button) => b`<mc-icon-button
          .stop=${button.key}
          .action=${button.key}
          icon=${button.icon}
          name=${button.name}
          label=${button.label ?? A}
          ?lit=${button.lit ?? false}
          badge=${button.badge ?? ""}
          .glyph=${button.glyph ?? null}
        ></mc-icon-button>`)}`;
	}
};
// src/components/title/mc-title-icon-row/mc-title-icon-row.ts
if (!customElements.get("mc-title-icon-row")) customElements.define("mc-title-icon-row", McTitleIconRow);
// src/components/title/mc-title-logo/mc-title-logo.styles.ts
/**
* The caption sits level with the top row of icons, which hang in the `top-end` slot at the right edge. The wordmark is
* Bangers on two lines, sized by the column it stands in (`cqw` of the menu column, `cqh` of its height) and a smaller
* 44px on a phone; a black rule closes the block.
*/
var McTitleLogoStyles = i`
  :host {
    display: block;
    font-family: var(--mc-font-body);
    color: var(--title-text, var(--mc-text-ink));
    --logo-size: clamp(28px, min(72px, calc(100cqw / 7), 10cqh), 72px);
  }
  :host([mode="phone"]) {
    --logo-size: 44px;
  }
  .top {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 6px 8px;
    min-height: var(--icon-button-size, 44px);
  }
  .eyebrow {
    flex: 1 0 auto;
    color: var(--mc-text-red);
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1.6px;
    text-transform: uppercase;
    line-height: 1.2;
  }
  ::slotted(*) {
    margin-left: auto;
  }
  .mark {
    margin: 8px 0 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: var(--logo-size);
    line-height: 0.84;
    letter-spacing: 2px;
    text-transform: uppercase;
  }
  .rule {
    height: 2px;
    margin-top: 12px;
    background: currentColor;
  }
`;
// src/components/title/mc-title-logo/McTitleLogo.ts
/**
* # Title logo
* The logo block: the digital-edition caption in red, the MARVEL CHAMPIONS wordmark and a rule under it. The icon row
* goes in the `top-end` slot, level with the caption.
*
* @element mc-title-logo
* @prop input - The caption (`TitleLogoInput`).
* @attr mode - wide | phone (reflected).
* @slot top-end - The row of icon buttons at the right of the caption.
*/
var McTitleLogo = class extends i$1 {
	static styles = McTitleLogoStyles;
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
	render() {
		const input = this.input;
		if (!input) return A;
		return b`<div class="top">
        <span class="eyebrow">${input.eyebrow}</span>
        <slot name="top-end"></slot>
      </div>
      <h1 class="mark">MARVEL<br />CHAMPIONS</h1>
      <div class="rule"></div>`;
	}
};
// src/components/title/mc-title-logo/mc-title-logo.ts
if (!customElements.get("mc-title-logo")) customElements.define("mc-title-logo", McTitleLogo);
// src/components/title/mc-title-menu-button/mc-title-menu-button.styles.ts
/**
* A menu row is an `mc-button` filling its box with the things a row wears over it: a platform mark, a count badge on
* the top right corner, a small tag at the right end and a press glyph at the left. Each is a picture that takes no
* press, so a tap on it goes to the button under it.
*/
var McTitleMenuButtonStyles = i`
  :host {
    display: block;
    position: relative;
    height: var(--row-height, 44px);
    min-width: 0;
  }
  :host([tall]) {
    height: var(--row-height-tall, 52px);
    --icon-px: 28px;
  }
  mc-button {
    position: absolute;
    inset: 0;
    --mc-button-size: var(--row-size, 16px);
  }
  .over {
    position: absolute;
    pointer-events: none;
  }
  .icon {
    left: 14px;
    top: 50%;
    width: var(--icon-px, 24px);
    height: var(--icon-px, 24px);
    margin-top: calc(var(--icon-px, 24px) / -2);
    color: var(--mc-text-ink);
  }
  :host([kind="primary"]) .icon,
  :host([kind="onInk"]) .icon {
    color: var(--mc-text-paper);
  }
  :host([disabled]) .icon {
    opacity: var(--mc-disabled-alpha, 0.5);
  }
  .icon svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .tip {
    display: none;
    position: absolute;
    left: 14px;
    top: calc(100% + 10px);
    z-index: 5;
    padding: 6px 10px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    white-space: nowrap;
    pointer-events: none;
  }
  @media (hover: hover) {
    :host(:hover) .tip {
      display: block;
    }
  }
  .badge {
    right: -6px;
    top: -6px;
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    height: 20px;
    padding: 0 5px;
    border-radius: 10px;
    background: var(--mc-fill-red);
    outline: 2px solid var(--mc-line-paper);
    outline-offset: -1px;
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: 12px;
    line-height: 1;
    z-index: 3;
  }
  .tag {
    right: 12px;
    top: 50%;
    margin-top: -8px;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 16px;
    border-radius: 4px;
    background: color-mix(in srgb, var(--mc-fill-red) 28%, transparent);
    outline: 1.5px solid var(--mc-line-red);
    outline-offset: -1.5px;
    color: var(--mc-text-paper);
    font-family: var(--mc-font-mono);
    font-weight: 700;
    font-size: 9px;
    letter-spacing: 1px;
  }
  mc-glyph-hint {
    z-index: 3;
  }
`;
// src/components/title/mc-title-menu-button/McTitleMenuButton.ts
/**
* # Title menu button
* One row of the Title menu: an `mc-button` (its own focus stop, by the row key) with a platform mark and its tooltip, a
* count badge, a small tag and a press glyph hung over it. Everything but the button is a picture that takes no press.
*
* @element mc-title-menu-button
* @prop row - What the row says and how it looks (`TitleMenuRow`).
* @attr kind - The skin (reflected from the row).
* @attr tall - The primary height (reflected from the row).
* @attr disabled - Unavailable (reflected from the row).
* @fires mc-press - A tap on an enabled row, from the inner `mc-button` (keyed by its `data-stop`).
*/
var McTitleMenuButton = class extends i$1 {
	static styles = McTitleMenuButtonStyles;
	static properties = {
		row: { attribute: false },
		kind: {
			type: String,
			reflect: true
		},
		tall: {
			type: Boolean,
			reflect: true
		},
		disabled: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.row = null;
		this.kind = "secondary";
		this.tall = false;
		this.disabled = false;
	}
	willUpdate() {
		this.kind = this.row?.kind ?? "secondary";
		this.tall = this.row?.tall ?? false;
		this.disabled = this.row?.disabled ?? false;
	}
	render() {
		const row = this.row;
		if (!row) return A;
		const icon = row.icon;
		const inset = icon ? (row.tall ? 28 : 24) + 22 : 0;
		const style = [
			row.size ? `--mc-button-size:${row.size}px` : "",
			inset ? `--mc-label-inset:${inset}px` : "",
			`--mc-label-shift:${glyphLabelShift(row.glyph ?? void 0)}px`
		].filter(Boolean).join(";");
		return b`<mc-button
        data-stop=${row.key}
        style=${style}
        kind=${row.kind}
        .label=${row.label}
        ?plain=${row.plain ?? true}
        ?display=${row.display ?? false}
        ?wrap=${row.wrap ?? false}
        ?still=${row.glyph?.still ?? false}
        ?disabled=${row.disabled ?? false}
      ></mc-button>
      ${icon ? b`<div class="over icon" role="img" aria-label=${icon.label}>
                <svg viewBox=${`0 0 ${icon.grid} ${icon.grid}`} aria-hidden="true">
                  ${icon.ops.map((op) => svgOpTemplate(op))}
                </svg>
              </div>
              <div class="tip" aria-hidden="true">${icon.label}</div>` : A}
      ${row.tag ? b`<div class="over tag">${row.tag}</div>` : A}
      ${row.badge ? b`<div class="over badge">${row.badge}</div>` : A}
      ${row.glyph ? b`<mc-glyph-hint .glyph=${row.glyph}></mc-glyph-hint>` : A}`;
	}
};
// src/components/title/mc-title-menu-button/mc-title-menu-button.ts
if (!customElements.get("mc-title-menu-button")) customElements.define("mc-title-menu-button", McTitleMenuButton);
// src/components/title/mc-title-menu/mc-title-menu.styles.ts
/**
* Two equal columns 10px apart; a full row spans both and a half row takes one, so Campaign and Play online, Extras and
* Past games, Trophy Room and Your stats, How to play and Mod Store sit in pairs. The rows are 44px (52px for the
* primary ones); the gap between rows is `--menu-gap`, set by the page from the height it has.
*/
var McTitleMenuStyles = i`
  :host {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--menu-gap, 18px) 10px;
    align-content: start;
  }
  mc-title-menu-button[width="full"] {
    grid-column: 1 / -1;
  }
`;
// src/components/title/mc-title-menu/McTitleMenu.ts
/**
* # Title menu
* The Title menu: Continue, the in-progress games row, New game, Decks, Campaign, Play online, Extras, Past games, Trophy
* Room, Your stats, How to play, Mod Store, Settings and Quit, as rows of `mc-title-menu-button`. The page decides which
* rows exist; this lays them out in two columns and owns no state.
*
* @element mc-title-menu
* @prop input - The rows (`TitleMenuInput`).
* @fires mc-press - From a row button, keyed by its `data-stop`.
*/
var McTitleMenu = class extends i$1 {
	static styles = McTitleMenuStyles;
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`${c(input.rows, (row) => row.key, (row) => b`<mc-title-menu-button data-key=${row.key} width=${row.width} .row=${row}></mc-title-menu-button>`)}`;
	}
};
// src/components/title/mc-title-menu/mc-title-menu.ts
if (!customElements.get("mc-title-menu")) customElements.define("mc-title-menu", McTitleMenu);
// src/components/title/mc-title-notice-bar/mc-title-notice-bar.styles.ts
/** An ink strip with a caution rule under it: a caution tag, the message in the display face and the link at the right. */
var McTitleNoticeBarStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	PressHostStyles,
	i`
    :host {
      container-type: inline-size;
      height: var(--notice-height, 40px);
    }
    .bar {
      height: 100%;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 0 12px 2px;
      background: var(--mc-fill-ink);
      border-bottom: 2px solid var(--mc-line-caution);
    }
    .tag {
      flex: none;
      padding: 3px 6px;
      background: var(--mc-fill-caution);
      color: var(--mc-text-ink-on-hue);
      font-weight: 800;
      font-size: var(--mc-small-9, 9px);
      letter-spacing: 1px;
      line-height: 1.2;
    }
    .message {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      color: var(--mc-text-paper);
      font-family: var(--mc-font-display);
      font-size: 18px;
      letter-spacing: 2px;
      line-height: 1.2;
    }
    .link {
      flex: none;
      color: var(--mc-text-paper);
      font-weight: 800;
      font-size: var(--mc-small-11, 11px);
      line-height: 1.25;
      background: linear-gradient(
          color-mix(in srgb, var(--mc-text-paper) 60%, transparent),
          color-mix(in srgb, var(--mc-text-paper) 60%, transparent)
        )
        bottom / 100% 1px no-repeat;
    }
    .short {
      display: none;
    }
    @container (max-width: 480px) {
      .full {
        display: none;
      }
      .short {
        display: inline;
      }
    }
    mc-glyph-hint {
      position: static;
      transform: none;
      flex: none;
    }
    @container (max-width: 560px) {
      mc-glyph-hint {
        display: none;
      }
    }
  `
];
// src/components/title/mc-title-notice-bar/McTitleNoticeBar.ts
/**
* # Title notice bar
* The strip across the top that says what is new, with a link to read more. All of it is one press target. A key or pad
* glyph shows beside the link while the bar has focus, where the strip has room for it.
*
* @element mc-title-notice-bar
* @prop input - What it says (`TitleNoticeInput`).
* @fires mc-pressed - `PressDetail`, its `action` the focus stop's key.
*/
var McTitleNoticeBar = class extends McPress {
	static styles = McTitleNoticeBarStyles;
	static properties = {
		...McPress.properties,
		input: { attribute: false }
	};
	constructor() {
		super();
		this.input = null;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`<div class="bar">
      <span class="tag">${input.tag}</span>
      <span class="message">${input.message}</span>
      ${input.glyph ? b`<mc-glyph-hint .glyph=${input.glyph}></mc-glyph-hint>` : A}
      <span class="link"><span class="full">${input.link}</span><span class="short">${input.linkShort}</span></span>
    </div>`;
	}
};
// src/components/title/mc-title-notice-bar/mc-title-notice-bar.ts
if (!customElements.get("mc-title-notice-bar")) customElements.define("mc-title-notice-bar", McTitleNoticeBar);
// src/components/title/mc-title-promo/mc-title-promo.styles.ts
/**
* A comic caption box: an ink halftone header band with a Bangers title, a pitch, a live chip, a table of four seats
* (the side panel, where there is room) and two buttons, in a 3px ink frame. Borders, not shadows, and no red.
*/
var McTitlePromoStyles = i`
  :host {
    display: block;
    container-type: inline-size;
    position: relative;
    font-family: var(--mc-font-body);
    color: var(--mc-text-ink);
    background: var(--mc-fill-paper);
    outline: 3px solid var(--mc-line-ink);
    outline-offset: -3px;
  }
  .panel {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .band {
    position: relative;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 14px 14px 8px;
    min-height: 44px;
    background-color: var(--mc-fill-ink);
    background-image: radial-gradient(
      circle at 70% 50%,
      color-mix(in srgb, var(--mc-fill-paper) 20%, transparent) 2.4px,
      transparent 2.8px
    );
    background-size: 9px 9px;
    border-bottom: 3px solid var(--mc-line-ink);
    color: var(--mc-text-paper);
  }
  :host([variant="side"]) .band {
    min-height: 112px;
    align-items: flex-end;
  }
  .title {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 26px;
    letter-spacing: 1px;
    line-height: 1.05;
    white-space: pre-line;
  }
  :host([variant="side"]) .title {
    font-size: 40px;
  }
  .chip {
    position: relative;
    flex: none;
    padding: 4px 10px 4px 22px;
    background: var(--mc-fill-paper);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -1px;
    color: var(--mc-text-ink);
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    white-space: nowrap;
  }
  .chip::before {
    content: "";
    position: absolute;
    left: 8px;
    top: 50%;
    width: 8px;
    height: 8px;
    margin-top: -4px;
    border-radius: 50%;
    background: var(--mc-fill-heal);
  }
  .body {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 8px 14px 14px;
    min-height: 0;
  }
  .pitch {
    margin: 0;
    font-size: 15px;
    line-height: 1.2;
  }
  :host([variant="side"]) .pitch {
    font-size: 17px;
  }
  :host([unavailable]) .pitch,
  :host([unavailable]) .seats {
    opacity: 0.5;
  }
  .seats {
    flex: 1;
    min-height: 0;
    display: none;
    width: 100%;
  }
  @container (min-height: 1px) {
    :host([variant="side"]) .seats {
      display: block;
    }
  }
  .buttons {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  :host([variant="art"]) .buttons {
    flex-direction: row;
  }
  :host([variant="art"]) mc-button {
    flex: 1;
  }
  @container (max-width: 330px) {
    :host([variant="art"]) .buttons {
      flex-direction: column;
    }
    :host([variant="art"]) mc-button {
      flex: none;
    }
  }
  mc-button {
    flex: none;
    height: 44px;
    --mc-button-size: 16px;
  }
  :host([variant="side"]) mc-button {
    height: 52px;
  }
`;
// src/components/title/mc-title-promo/McTitlePromo.ts
/** The table of four seats joined by a line, the first filled (you): decoration for the spare room of the side panel. */
var seats = w`<svg class="seats" viewBox="0 0 220 48" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <line x1="28" y1="24" x2="192" y2="24" stroke="var(--mc-line-ink)" stroke-width="3"></line>
  ${[
	0,
	1,
	2,
	3
].map((i) => w`<circle cx=${28 + i * 54.67} cy="24" r="14" fill=${i === 0 ? "var(--mc-fill-ink)" : "var(--mc-fill-paper)"} stroke="var(--mc-line-ink)" stroke-width="3"></circle>`)}
</svg>`;
/**
* # Title promo panel
* The "Play online" feature panel (an entry point only: nothing connects until a choice is made on its screen): a comic
* caption box with the title, a pitch, an "N live" chip and Host / Join buttons, each a focus stop. It dims and its
* buttons are unavailable while offline.
*
* @element mc-title-promo
* @prop input - What it says (`TitlePromoInput`).
* @attr variant - side | art (reflected).
* @attr unavailable - Offline (reflected).
* @fires mc-press - From a button, keyed by its `data-stop`.
*/
var McTitlePromo = class extends i$1 {
	static styles = McTitlePromoStyles;
	static properties = {
		input: { attribute: false },
		variant: {
			type: String,
			reflect: true
		},
		unavailable: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.input = null;
		this.variant = "art";
		this.unavailable = false;
	}
	willUpdate() {
		this.variant = this.input?.variant ?? "art";
		this.unavailable = this.input ? !this.input.available : false;
	}
	/** "PLAY ONLINE!" on one line, or "PLAY" over "ONLINE!" in the side panel. */
	#title(input) {
		const upper = input.title.toUpperCase();
		const cut = upper.lastIndexOf(" ");
		return input.variant === "side" && cut > 0 ? `${upper.slice(0, cut)}\n${upper.slice(cut + 1)}!` : `${upper}!`;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		const chip = input.live ? b`<span class="chip">${input.live}</span>` : A;
		return b`<div class="panel">
      <div class="band">
        <h2 class="title">${this.#title(input)}</h2>
        ${input.variant === "art" ? chip : A}
      </div>
      <div class="body">
        <p class="pitch">${input.pitch}</p>
        ${input.variant === "side" ? b`${chip}${seats}` : A}
        <div class="buttons">
          <mc-button plain data-stop="play-online-host" .label=${input.host} ?disabled=${!input.available}></mc-button>
          <mc-button plain data-stop="play-online-join" .label=${input.join} ?disabled=${!input.available}></mc-button>
        </div>
      </div>
    </div>`;
	}
};
// src/components/title/mc-title-promo/mc-title-promo.ts
if (!customElements.get("mc-title-promo")) customElements.define("mc-title-promo", McTitlePromo);
// src/components/title/mc-title-rank/mc-title-rank.styles.ts
/**
* An ink card (red while a rank-up is announced) with a paper edge: the rank and the points on one line, the rank name,
* a 6px bar with a Hero Red fill and the caption under it. A compact card drops the name line.
*/
var McTitleRankStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	PressHostStyles,
	i`
    :host {
      color: var(--mc-text-paper);
    }
    .plate {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 6px 8px;
      background: color-mix(in srgb, var(--mc-fill-ink) 90%, transparent);
      outline: 2px solid var(--mc-line-paper);
      outline-offset: -1px;
    }
    :host([up]) .plate {
      background: var(--mc-fill-red);
    }
    .first {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-weight: 800;
      font-size: var(--mc-small-9, 9px);
      letter-spacing: 1.2px;
      line-height: 1.2;
    }
    .first span {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .points {
      flex: none;
    }
    .title {
      font-weight: 800;
      font-size: var(--mc-small-11, 11px);
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    mc-progress-bar {
      --mc-progress-height: 6px;
      --mc-progress-border: 1px;
      --mc-progress-inset: 1px;
      --mc-progress-line: var(--mc-line-paper);
      margin-top: 3px;
    }
    .caption {
      font-weight: 800;
      font-size: var(--mc-small-9, 9px);
      letter-spacing: 1.2px;
      line-height: 1.2;
      opacity: 0.6;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  `
];
// src/components/title/mc-title-rank/McTitleRank.ts
/**
* # Title rank card
* The rank card: the rank, the lifetime points and a thin bar to the next rank. A tap opens the Trophy Room (the page
* gives it the stop and action `rank-badge`). Its words are the same at every size; a compact card (a phone strip) is
* one line shorter.
*
* @element mc-title-rank
* @prop input - What it says (`TitleRankInput`).
* @attr up - A rank-up is being announced (reflected).
* @fires mc-pressed - `PressDetail`, its `action` the focus stop key.
*/
var McTitleRank = class extends McPress {
	static styles = McTitleRankStyles;
	static properties = {
		...McPress.properties,
		input: { attribute: false },
		up: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.input = null;
		this.up = false;
	}
	willUpdate() {
		this.up = this.input?.up ?? false;
		if (this.input) this.setAttribute("aria-label", this.input.summary);
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`<div class="plate">
      <div class="first">
        <span class="label">${input.label}</span>
        ${input.points !== null ? b`<span class="points">${input.points}</span>` : A}
      </div>
      ${input.compact ? A : b`<div class="title">${input.title}</div>`}
      ${input.up || input.next === null ? A : b`<mc-progress-bar .fraction=${input.fraction} .label=${input.next}></mc-progress-bar>
              <div class="caption">${input.next}</div>`}
    </div>`;
	}
};
// src/components/title/mc-title-rank/mc-title-rank.ts
if (!customElements.get("mc-title-rank")) customElements.define("mc-title-rank", McTitleRank);
// src/components/title/mc-title-status/mc-title-status.styles.ts
var McTitleStatusStyles = i`
  :host {
    display: block;
    font-family: var(--mc-font-body);
    font-size: 11px;
    line-height: 1.45;
    overflow-wrap: anywhere;
    color: var(--title-text, var(--mc-text-ink));
  }
  :host([kind="problem"]) {
    padding: 6px 10px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-caution);
    text-align: center;
  }
`;
// src/components/title/mc-title-status/McTitleStatus.ts
/**
* # Title status line
* One line of words on the Title, in plain text: a status above the footer, or a problem at the top of the screen. It is
* read out as it appears.
*
* @element mc-title-status
* @prop input - The words and which kind they are (`TitleStatusInput`).
* @attr kind - status | problem (reflected).
*/
var McTitleStatus = class extends i$1 {
	static styles = McTitleStatusStyles;
	static properties = {
		input: { attribute: false },
		kind: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.input = null;
		this.kind = "status";
	}
	willUpdate() {
		this.kind = this.input?.kind ?? "status";
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`<span role="status">${input.text}</span>`;
	}
};
// src/components/title/mc-title-status/mc-title-status.ts
if (!customElements.get("mc-title-status")) customElements.define("mc-title-status", McTitleStatus);
// src/components/title/shared/title.types.ts
/**
* What the Title's elements raise: one `mc-title` event, bubbling and composed, whose detail says which control was
* pressed (its focus stop's key). The scene listens on the page element and maps each key to what it does. One name so
* the panel region can hold the event back while the Title is not taking input (`GUARDED_EVENTS`).
*/
var TITLE_EVENT = "mc-title";
/**
* How the Title page reads its controls' presses (`FeatureRelay`): a pressable element's `mc-pressed` carries its key as
* the `action`, and an `mc-button`'s `mc-press` is keyed by its own `data-stop`.
*/
var TITLE_RELAY = {
	detailOf: (action) => typeof action === "string" && action.length > 0 ? {
		type: "press",
		key: action
	} : null,
	button: (key) => ({
		type: "press",
		key
	})
};
// src/components/title/shared/title.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against TitleEventDetail). */
var TITLE_FEATURE = defineFeature(TITLE_EVENT, { press: { key: ["string"] } });
// src/views/title/mc-title-page/responsive.styles.ts
/**
* The responsive rules the Title page spreads into its `static styles`: the page reads its own height (a size container)
* for the spacing tiers of the old layout, text never shrinks below a legible size and motion follows the system setting.
*/
var TitleResponsiveStyles = i`
  :host {
    --pad: 40px;
    --gap: 18px;
    box-sizing: border-box;
    -webkit-text-size-adjust: 100%;
    text-size-adjust: 100%;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  /* The wide page keeps every row on screen down to a laptop window with Continue and Civil War! showing: the gaps and
     the tall rows give height back before the page has to scroll. */
  @container page (max-height: 959px) {
    :host(:not([mode="phone"])) .page {
      --gap: 14px;
    }
  }
  @container page (max-height: 819px) {
    :host,
    .page {
      --pad: 24px;
    }
    :host(:not([mode="phone"])) .page {
      --gap: 10px;
    }
  }
  @container page (max-height: 779px) {
    :host(:not([mode="phone"])) .page {
      --gap: 6px;
      --wide-row-tall: 44px;
    }
  }
  @container page (max-height: 699px) {
    .page {
      --pad: 12px;
      --gap: 6px;
      --notice-height: 32px;
    }
  }
  @container page (max-height: 599px) {
    .page {
      --gap: 4px;
      --notice-height: 26px;
    }
  }
  :host([mode="phone"]) .page {
    --pad: 16px;
    --gap: 12px;
  }
  @container page (max-height: 880px) {
    :host([mode="phone"]) .page {
      --gap: 6px;
      --row-height-tall: 44px;
      --pad: 10px;
    }
  }
  @container page (max-height: 760px) {
    :host([mode="phone"]) .page {
      --pad: 8px;
    }
  }
  @container page (max-height: 640px) {
    :host([mode="phone"]) .page {
      --gap: 3px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    * {
      transition: none !important;
      animation: none !important;
    }
  }
`;
// src/views/title/mc-title-page/mc-title-page.styles.ts
var TitlePageStyles = [i`
    :host {
      display: block;
      width: 100%;
      height: 100%;
      container: page / size;
      font-family: var(--mc-font-body);
      color: var(--mc-text-ink);
      -webkit-font-smoothing: antialiased;
    }
    /* The page: the notice strip, then the body. Under it, Phaser draws the ink ground and the picture; the art column
       and the phone page are transparent so they show through. */
    .page {
      position: relative;
      display: grid;
      grid-template-rows: auto auto minmax(0, 1fr);
      width: 100%;
      height: 100%;
      --title-text: var(--mc-text-ink);
      --notice-height: 40px;
      /* The menu column, the Play online panel beside it and the gap between: the one place their widths live. The side
         layout's picture track, the logo rule and the two columns all read them, so changing one keeps the picture's
         share right (the contract the canvas shares: view/title-online-panel.ts's ONLINE_SIDE_WIDTH and _GAP). */
      --title-menu-width: 520px;
      --title-promo-width: 300px;
      --title-col-gap: 28px;
      --title-block-width: calc(var(--title-menu-width) + var(--title-col-gap) + var(--title-promo-width));
    }
    .body {
      display: grid;
      grid-template-columns: minmax(0, 45%) 4px minmax(0, 1fr);
      min-height: 0;
    }
    :host([placement="side"]) .body {
      /* The picture keeps the usual 45% on a wide screen and gives way only when the menu block and the panel's padding
         need the room; the block is centred in what is left. */
      grid-template-columns: minmax(
          0,
          min(45%, calc(100% - var(--title-block-width) - 2 * var(--pad) - 4px))
        ) 4px minmax(0, 1fr);
    }
    :host([mode="phone"]) .body {
      display: block;
    }
    .art {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--pad);
      padding: var(--pad);
      min-width: 0;
      min-height: 0;
      overflow: hidden;
      --title-text: var(--mc-text-paper);
    }
    .art > .banner {
      width: min(100%, 520px);
    }
    .art > .games {
      width: min(100%, 520px);
      flex: 0 1 auto;
      min-height: 0;
    }
    .art > .spacer {
      flex: 1 1 0;
      min-height: 0;
    }
    .art > .promo {
      width: min(100%, 440px);
      flex: none;
    }
    .art > .rank {
      width: min(100%, 300px);
      flex: none;
    }
    .divider {
      background: var(--mc-fill-red);
    }
    .menu {
      position: relative;
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr);
      min-width: 0;
      min-height: 0;
      padding: var(--pad) var(--pad) 0;
      background-color: var(--mc-fill-paper);
      background-image: radial-gradient(
        circle,
        color-mix(in srgb, var(--mc-fill-ink) 10%, transparent) 1px,
        transparent 1.2px
      );
      background-size: 6px 6px;
      container: menu / size;
    }
    :host([mode="phone"]) .menu {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: none;
      --title-text: var(--mc-text-paper);
      color: var(--mc-text-paper);
    }
    .banner {
      margin-bottom: var(--gap);
    }
    :host([mode="phone"]) .page {
      --title-text: var(--mc-text-paper);
    }
    .head {
      width: min(100%, var(--title-menu-width));
      margin: 0 auto;
    }
    :host([placement="side"]) .head {
      width: min(100%, var(--title-block-width));
    }
    /* The one scroller: a window too short for every row scrolls everything under the logo rule, the footer included. */
    .scroll {
      display: flex;
      flex-direction: column;
      min-height: 0;
      overflow-y: auto;
      overflow-x: clip;
      overscroll-behavior: contain;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: thin;
      padding-top: var(--gap);
      padding-bottom: var(--pad);
    }
    :host([mode="phone"]) .scroll {
      flex: 1;
    }
    .cols {
      display: grid;
      grid-template-columns: minmax(0, var(--title-menu-width));
      grid-template-rows: auto auto 1fr;
      justify-content: center;
      column-gap: var(--title-col-gap);
      row-gap: var(--gap);
      flex: 1 0 auto;
      width: 100%;
    }
    :host([placement="side"]) .cols {
      grid-template-columns: minmax(0, var(--title-menu-width)) var(--title-promo-width);
    }
    .cols > mc-title-menu {
      --menu-gap: var(--gap);
      --row-height-tall: var(--wide-row-tall, 52px);
    }
    :host([mode="phone"]) .cols > mc-title-menu {
      --row-height-tall: inherit;
    }
    .cols > .promo {
      grid-column: 2;
      grid-row: 1 / 3;
      align-self: start;
      max-height: 440px;
      height: 100%;
    }
    .cols > .rank {
      align-self: end;
    }
    .cols > .foot {
      align-self: end;
      grid-column: 1;
    }
    .cols > .status {
      grid-column: 1;
    }
    /* The replay problem has its own row under the notice bar for the few seconds it is said, so it covers nothing. */
    .problem {
      justify-self: center;
      max-width: calc(100% - 16px);
      margin: 4px 8px;
    }
  `, TitleResponsiveStyles];
// src/views/title/mc-title-page/mc-title-page.ts
/**
* # Title (page)
* The whole Title screen, composed of its sections and nothing else. A wide screen splits in two down a red rule: the
* art column (transparent, so the picture the scene draws under the page shows) holds the banner, the In-progress games
* panel, the Play online caption and the rank card; the paper column holds the logo with its icon row, the menu and
* the footer, with the Play online panel beside the menu where there is room. A phone is one column on an ink ground with
* the banner above the logo and the rank card above the footer. It decides nothing: every press is the one `mc-title`
* event, which bubbles through it to the scene.
*
* @element mc-title-page
* @prop input - What it shows (`TitlePageInput`).
* @attr mode - wide | phone, set by the scene from the screen size.
* @attr placement - side when the Play online panel stands beside the menu (reflected from the input).
* @fires mc-title - `TitleEventDetail`: a control was pressed.
*/
var McTitlePage = class extends i$1 {
	static styles = TitlePageStyles;
	static properties = {
		input: { attribute: false },
		mode: {
			type: String,
			reflect: true
		},
		placement: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.input = null;
		this.mode = "wide";
		this.placement = "none";
		new FeatureRelay(this, TITLE_FEATURE, TITLE_RELAY);
	}
	willUpdate() {
		this.placement = this.input?.promo?.variant ?? "none";
	}
	/** The menu column's scroller: the right stick scrolls it, and a focused stop scrolls into it. */
	get scroller() {
		return this.renderRoot.querySelector(".scroll");
	}
	/** What the scene draws the ink ground and the picture under: the art column, or on a phone the whole page. */
	get artElement() {
		return this.renderRoot.querySelector(".art") ?? this;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		const phone = this.mode === "phone";
		const banner = input.banner ? b`<mc-title-banner class="banner" .input=${input.banner}></mc-title-banner>` : A;
		const rank = b`<mc-title-rank
      class="rank"
      .stop=${"rank-badge"}
      .action=${"rank-badge"}
      .input=${input.rank}
    ></mc-title-rank>`;
		const promo = input.promo ? b`<mc-title-promo class="promo" .input=${input.promo}></mc-title-promo>` : A;
		const side = input.promo?.variant === "side";
		return b`<div class="page">
      ${input.notice ? b`<mc-title-notice-bar
              class="notice"
              .stop=${"release-notice"}
              .action=${"release-notice"}
              .input=${input.notice}
            ></mc-title-notice-bar>` : b`<span></span>`}
      ${input.problem ? b`<mc-title-status class="problem" .input=${input.problem}></mc-title-status>` : b`<span></span>`}
      <div class="body">
        ${phone ? A : b`<aside class="art">
                  ${banner}
                  ${input.games ? b`<mc-title-games class="games" .input=${input.games}></mc-title-games>` : A}
                  <span class="spacer"></span>
                  ${side ? A : promo} ${rank}
                </aside>
                <div class="divider"></div>`}
        <main class="menu">
          ${phone ? banner : A}
          <header class="head">
            <mc-title-logo .mode=${this.mode} .input=${input.logo}>
              <mc-title-icon-row slot="top-end" .mode=${this.mode} .input=${input.icons}></mc-title-icon-row>
            </mc-title-logo>
          </header>
          <div class="scroll">
            <div class="cols">
              <mc-title-menu .input=${input.menu}></mc-title-menu>
              ${side ? promo : A}
              ${input.status ? b`<mc-title-status class="status" .input=${input.status}></mc-title-status>` : A}
              ${phone ? rank : A}
              <mc-title-footer class="foot" .input=${input.footer}></mc-title-footer>
            </div>
          </div>
        </main>
      </div>
    </div>`;
	}
};
if (!customElements.get("mc-title-page")) customElements.define("mc-title-page", McTitlePage);
// src/platform/rank-seen.ts
/**
* The highest rank the Title has shown (docs/achievements.md): kept in `localStorage` under an `mc-*` key, so the
* save-data export carries it, with the storage passed in so the rule is tested without a browser. It only decides
* whether the next Title visit plays the rank-up fanfare (`view/title-rank-badge.ts`).
*/
var RANK_SEEN_KEY = "mc-rank-seen";
var browserStorage$2 = () => {
	try {
		return typeof localStorage === "undefined" ? null : localStorage;
	} catch {
		return null;
	}
};
/** The rank last shown, or null when none was stored (or the store cannot be read, or holds nonsense). */
function lastRankSeen(storage = browserStorage$2()) {
	try {
		const raw = storage?.getItem(RANK_SEEN_KEY);
		const n = raw ? Number.parseInt(raw, 10) : NaN;
		return Number.isInteger(n) && n >= 1 ? n : null;
	} catch {
		return null;
	}
}
function rememberRankSeen(rank, storage = browserStorage$2()) {
	try {
		storage?.setItem(RANK_SEEN_KEY, String(rank));
		notifySaveDataChanged("progress");
	} catch {}
}
// src/save-data/receive-link.ts
/**
* Opening the app from a Send screen's QR code: the link ends in `#receive=ROOM.KEY`. This reads it once at startup
* (the Title screen asks) and clears it, so a reload never reopens Receive and the code doesn't linger in the address
* bar or history. A fragment never goes to a server, which is why the key part can ride in it.
*/
/** The code in a `#receive=` hash, or `null`. Any `#receive=` hash, good or not, is removed from the address. */
function takeReceiveLink(location = globalThis.location, history = globalThis.history) {
	const hash = location.hash;
	if (!/^#?receive=/.test(hash)) return null;
	const code = parseReceiveFragment(hash);
	history.replaceState(history.state, "", `${location.pathname}${location.search}`);
	return code;
}
/**
* The device-sync link in a `#link=ROOM.KEY` hash, or `null`. Any `#link=` hash, good or not, is removed from the
* address, like `#receive=`: the long key must not linger in the address bar or history. Opening it never joins by
* itself: Save data ▸ Sync across devices asks the player first.
*/
function takeSyncLink(location = globalThis.location, history = globalThis.history) {
	const hash = location.hash;
	if (!/^#?link=/.test(hash)) return null;
	const link = parseLinkFragment(hash);
	history.replaceState(history.state, "", `${location.pathname}${location.search}`);
	return link;
}
var PAD = 14;
var GAP = 8;
var DIVIDER = 4;
136 + hit.primary * 2 + GAP + PAD;
/**
* Whether a split screen of `width` x `height` has the room for the side placement, decided from its size alone: the
* art panel keeps at least a third of the width (and 400px) once the menu column, the gap and the panel are in.
*/
function onlineSideFits(width, height, pad, column) {
	if (height < 720) return false;
	return sideArtWidth(width, pad, column) >= Math.max(400, width * .32);
}
/** The art panel's width when the side panel is in: what is left of the screen, never more than the usual 45%. */
function sideArtWidth(width, pad, column) {
	const needed = column + 28 + 300 + pad * 2;
	return Math.min(Math.round(width * .45), width - needed - DIVIDER);
}
/** The "N live" count the panel words, or null to draw nothing (no answer yet, none live, offline). */
var liveCountOf = (rooms) => rooms !== null && rooms > 0 ? rooms : null;
// src/view/title-page-model.ts
/** A platform mark's shapes as drawing ops in its own 24-unit grid, painted in the row text colour. */
function platformIconOps(mark) {
	const ink = "currentColor";
	return mark.shapes.map((shape) => {
		switch (shape.kind) {
			case "ring": return {
				k: "circle",
				cx: shape.cx,
				cy: shape.cy,
				r: shape.r,
				stroke: ink,
				sw: shape.w
			};
			case "ellipse": return {
				k: "path",
				d: `M${shape.cx - shape.rx} ${shape.cy}a${shape.rx} ${shape.ry} 0 1 0 ${shape.rx * 2} 0a${shape.rx} ${shape.ry} 0 1 0 ${-shape.rx * 2} 0`,
				stroke: ink,
				sw: shape.w
			};
			case "line": return {
				k: "line",
				x1: shape.x1,
				y1: shape.y1,
				x2: shape.x2,
				y2: shape.y2,
				stroke: ink,
				sw: shape.w
			};
			case "box": return {
				k: "rect",
				x: shape.x,
				y: shape.y,
				w: shape.width,
				h: shape.height,
				stroke: ink,
				sw: shape.w
			};
			case "fillBox": return {
				k: "rect",
				x: shape.x,
				y: shape.y,
				w: shape.width,
				h: shape.height,
				fill: ink
			};
			case "dot": return {
				k: "circle",
				cx: shape.cx,
				cy: shape.cy,
				r: shape.r,
				fill: ink
			};
		}
	});
}
/** A mark as the row draws it. */
var rowIconOf = (mark) => ({
	grid: 24,
	ops: platformIconOps(mark),
	label: mark.label
});
/** The rank card's words: a full card stacks the rank over its name; a phone strip puts them on one line. */
function rankInputOf(badge, up, compact) {
	const name = up ? up.replace(/^Rank up: /, "") : badge.title;
	const rankUp = t("title.rankUp");
	return {
		compact,
		up: up !== null,
		label: compact ? up ? `${rankUp} · ${name}` : `${badge.rankLabel} · ${badge.title}` : up ? rankUp : badge.rankLabel,
		title: name,
		points: up ? null : badge.pointsLabel,
		next: up ? null : badge.nextLabel,
		fraction: badge.fraction,
		summary: badge.summary
	};
}
/** The Play online panel's words (`view/title-online-panel.ts` placed it; the page does now). */
function promoInputOf(variant, online) {
	const count = online.available ? liveCountOf(online.liveCount) : null;
	return {
		variant,
		title: t("title.playOnline"),
		pitch: online.available ? t("title.online.pitch") : t("title.online.offline"),
		live: count !== null ? t("title.online.live", { count }) : null,
		host: t("online.host"),
		join: t("online.join"),
		available: online.available
	};
}
/** The games panel of a wide Title. */
function gamesInputOf(facts) {
	const rows = facts.games;
	const confirming = facts.removing === null ? null : rows.find((row) => row.id === facts.removing) ?? null;
	return {
		heading: t("title.games.heading", { count: rows.length }),
		tag: BETA_TAG_TEXT,
		hint: facts.glyph("games-panel", ["expand"], "ink", 36, "left"),
		rows: rows.map((row) => {
			const mark = playPlatformMarkOf(row.save.lastPlayedOn);
			return {
				id: row.id,
				title: row.title,
				detail: [row.kicker, row.detail].filter((part) => part !== null).join(" · "),
				...mark ? { icon: rowIconOf(mark) } : {},
				needsUpdate: row.needsUpdate ? t("title.games.needsUpdate") : null,
				resume: t("title.games.resume"),
				watch: t("gamesList.watch"),
				remove: t("title.games.remove")
			};
		}),
		confirming: confirming ? {
			id: confirming.id,
			title: confirming.title,
			message: t("title.games.confirm"),
			keep: t("title.games.keep"),
			remove: t("title.games.remove"),
			error: facts.removeError,
			keepGlyph: facts.glyph("remove-keep", ["cancel"], "ink", 44)
		} : null,
		enabled: !facts.starting && !facts.removeBusy
	};
}
/** The top row of chrome buttons, left to right as drawn. */
function iconButtonsOf(facts) {
	const hung = (key) => facts.focused === key ? facts.glyph(key, ["activate"], facts.mode === "phone" ? "ink" : "paper", 44) : void 0;
	const button = (b) => {
		const glyph = hung(b.key);
		return glyph ? {
			...b,
			glyph
		} : b;
	};
	return [
		...facts.topRowExtras ? [button({
			key: "chrome:mod-store",
			icon: "store",
			name: t("title.icon.store"),
			...facts.packUpdates > 0 ? { badge: badgeTextOf(facts.packUpdates) } : {}
		}), button({
			key: "chrome:discord",
			icon: "discord",
			name: t("title.icon.discord")
		})] : [],
		button({
			key: "chrome:theme",
			icon: facts.theme,
			name: t("title.icon.theme")
		}),
		button({
			key: "chrome:language",
			icon: "globe",
			name: t("title.icon.language"),
			label: facts.languageCode,
			lit: facts.languageOpen
		}),
		button({
			key: "chrome:music",
			icon: "note",
			name: t("title.icon.music"),
			lit: facts.musicOpen
		}),
		button({
			key: "chrome:report",
			icon: "bug",
			name: t("title.icon.report")
		})
	];
}
/** The menu's rows in reading order; a half row sits beside the next half row. */
function menuRowsOf(facts) {
	const kind = facts.mode === "phone" ? "onInk" : "secondary";
	const size = typeRole.menuButton.size;
	const row = (key, label, extra = {}) => ({
		key,
		label,
		kind,
		width: "full",
		plain: true,
		size,
		...extra
	});
	const half = { width: "half" };
	const rows = [];
	if (facts.continue) {
		const { label, mark } = facts.continue;
		rows.push(row("continue", label, {
			kind: "primary",
			tall: true,
			wrap: true,
			disabled: facts.starting,
			...mark ? { icon: rowIconOf(mark) } : {}
		}));
	}
	if (!facts.gamesPanel && facts.games.length > 0) {
		const glyph = facts.glyph("games-row", ["expand"], "ink", 44);
		rows.push(row("games-row", t("title.gamesRow", { count: facts.games.length }), {
			disabled: facts.starting,
			tag: BETA_TAG_TEXT,
			...glyph ? { glyph } : {}
		}));
	}
	rows.push(row("new-game", facts.starting ? t("title.starting") : t("title.newGame"), {
		kind: "primary",
		tall: true,
		plain: false,
		display: true,
		size: typeRole.barTitle.size,
		disabled: facts.starting
	}), row("decks", t("title.decks")));
	if (facts.promo === "none") rows.push(row("campaign", t("title.campaign"), half), row("play-online", t("title.playOnline"), half));
	else rows.push(row("campaign", t("title.campaign")));
	if (facts.civilWar) rows.push(row("civil-war", facts.civilWar.label));
	rows.push(row("extras", t("title.extras"), half), row("past-games", t("title.pastGames"), half), row("trophies", t("title.trophyRoom"), half), row("stats", t("title.yourStats"), half), row("how-to-play", t("title.howToPlay"), half), row("mod-store", t("title.modStore"), {
		...half,
		...facts.packUpdates > 0 ? { badge: badgeTextOf(facts.packUpdates) } : {}
	}), row("settings", t("title.settings")));
	if (facts.quit) rows.push(row("quit", t("title.quit")));
	return rows;
}
/** The whole page's input. */
function titlePageInputOf(facts) {
	const phone = facts.mode === "phone";
	const noticeGlyph = facts.focused === "release-notice" ? facts.glyph("release-notice", ["activate"], "ink", 18) : void 0;
	return {
		notice: facts.notice ? {
			tag: t("title.news.tag"),
			message: t("title.news.text", { version: facts.notice.version }),
			link: t("title.news.link"),
			linkShort: t("title.news.linkShort"),
			glyph: noticeGlyph
		} : null,
		logo: { eyebrow: t("title.eyebrow") },
		icons: { buttons: iconButtonsOf(facts) },
		banner: facts.banner,
		menu: { rows: menuRowsOf(facts) },
		games: facts.gamesPanel && facts.games.length > 0 ? gamesInputOf(facts) : null,
		promo: facts.promo === "none" ? null : promoInputOf(facts.promo, facts.online),
		rank: rankInputOf(facts.rank, facts.rankUp, phone),
		footer: {
			note: facts.footer.cards,
			version: facts.footer.version,
			badge: facts.footer.badge ?? null,
			links: [...facts.footer.discordLink ? [{
				key: "discord",
				label: "Discord ↗"
			}] : [], {
				key: "release-notes",
				label: t("title.releaseNotes")
			}],
			aside: facts.footer.aside,
			sync: facts.footer.sync ?? null
		},
		status: facts.status ? {
			text: facts.status,
			kind: "status"
		} : null,
		problem: facts.problem ? {
			text: facts.problem,
			kind: "problem"
		} : null
	};
}
// src/view/title-rank-badge.ts
/**
* The Title's rank badge as plain data (docs/achievements.md, "Trophy shelf on the Title"): the rank, lifetime points
* and the thin bar to the next rank, plus whether the Title should announce a rank-up. What the rank is, is
* `progression/achievements.ts`'s; this only words it. Like the rest of progression it never touches a game.
*/
function titleRankBadgeOf(lifetimePoints) {
	const progress = rankProgressOf(lifetimePoints);
	const grouped = (n) => formatCount(n);
	const pointsLabel = t("title.rankPoints", { points: grouped(lifetimePoints) });
	const nextLabel = progress.next ? t("title.rankToNext", {
		points: grouped(progress.next.threshold - lifetimePoints),
		name: rankTitleOf(progress.next.rank)
	}) : t("title.rankTop");
	const shortNextLabel = progress.next ? t("title.rankToRank", {
		points: grouped(progress.next.threshold - lifetimePoints),
		n: progress.next.rank
	}) : t("title.rankTop");
	return {
		rankLabel: t("title.rank", { n: progress.rank.rank }),
		title: rankTitleOf(progress.rank.rank),
		pointsLabel,
		fraction: progress.fraction,
		nextLabel,
		shortNextLabel,
		summary: t("title.rankSummary", {
			n: progress.rank.rank,
			name: rankTitleOf(progress.rank.rank),
			points: pointsLabel,
			next: nextLabel
		})
	};
}
/**
* Whether this Title visit should announce a rank-up. `lastSeen` is the rank the previous visit stored, or null when
* none was (first launch, or storage unreadable): that visit only records, so an existing player is not told they
* "ranked up" just because this feature arrived. The stored rank never goes down, so a rank that drops (the history
* was cleared) is not announced again when it is regained.
*/
function rankUpAnnouncementOf(lastSeen, lifetimePoints) {
	const { rank } = rankProgressOf(lifetimePoints);
	if (lastSeen === null) return {
		announce: false,
		text: "",
		remember: rank.rank
	};
	return {
		announce: rank.rank > lastSeen,
		text: rank.rank > lastSeen ? t("title.rankUpNamed", { name: rankTitleOf(rank.rank) }) : "",
		remember: Math.max(lastSeen, rank.rank)
	};
}
// src/sync/sync-available.ts
/**
* Whether online sync is on offer right now, asked before the one-time setup prompt so a player is never invited to
* something that would answer "unavailable": no Worker URL in this build, the Worker switched sync off (503), an older
* Worker with no status route (it answers the GET with a 404 JSON `not-found`), or no network.
*
* The probe is `GET /sync/status` (`@mc/sync-worker/sync-protocol`): no credential, no preflight, answered before any
* rate limiter or space object, so it costs the caller nothing. "Unavailable" is remembered for the page load, so
* Title coming back around does not ask again; "available" is too, so the probe runs once per page load either way.
*/
var PROBE_TIMEOUT_MS = 6e3;
var pageLoad = { unavailable: false };
async function syncIsAvailable(deps = {
	baseUrl: syncServiceUrl(),
	fetch: (...args) => globalThis.fetch(...args)
}, memory = pageLoad) {
	if (memory.unavailable || !deps.baseUrl) return false;
	if (memory.available) return true;
	try {
		const response = await deps.fetch(`${deps.baseUrl}/sync/status`, { signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
		if ((response.status === 200 ? await response.json() : null)?.sync === true) {
			memory.available = true;
			return true;
		}
	} catch {}
	memory.unavailable = true;
	return false;
}
// src/scenes/global-ask-launch.ts
var ALWAYS_UP$1 = /* @__PURE__ */ new Set([
	...CHROME_SCENES,
	SCENES.boot,
	SCENES.music,
	SCENES.reportButton,
	SCENES.musicButton,
	SCENES.languageButton
]);
var checking$1 = false;
/** The question has been put in this page load: with storage that cannot save the answer, it is still asked once. */
var askedThisLoad = false;
function maybeAskGlobalStats(scene, syncAskedThisVisit) {
	if (checking$1 || askedThisLoad || syncAskedThisVisit || wasAsked()) return;
	checking$1 = true;
	run$1(scene, syncAskedThisVisit).catch(() => void 0).finally(() => {
		checking$1 = false;
	});
}
async function run$1(scene, syncAskedThisVisit) {
	const finished = finishedIdsOf(await appSession().store.listSaves()).length;
	if (!shouldAskGlobal({
		consent: readConsent(),
		finishedGames: finished,
		syncAskedThisVisit
	})) return;
	if (!await syncIsAvailable()) return;
	const manager = scene.scene.manager;
	if (manager.isActive(SCENES.globalStatsPrompt)) return;
	const running = manager.getScenes(true).map((other) => other.sys.settings.key);
	if (!scene.sys.isActive() || !titleIsTopScene(running, scene.sys.settings.key, ALWAYS_UP$1)) return;
	if (wasAsked()) return;
	askedThisLoad = true;
	scene.scene.launch(SCENES.globalStatsPrompt);
}
// src/scenes/sync-setup-prompt-launch.ts
/** A check is under way (or the prompt is up) for this page load. */
var checking = false;
function storage() {
	try {
		return globalThis.localStorage ?? null;
	} catch {
		return null;
	}
}
/** How many rows `store` of the database `name` holds; 0 when it can't be read. */
async function rowCount(name, store) {
	try {
		const spec = SAVED_DATABASES.find((database) => database.name === name);
		if (!spec) return 0;
		const db = await open(globalThis.indexedDB, spec);
		try {
			return await settle(db.transaction(store).objectStore(store).count());
		} finally {
			db.close();
		}
	} catch {
		return 0;
	}
}
/**
* Real progress other than games: a decks or campaigns row, or a progress key (`hasProgressKeys`). The chrome's own
* first-launch bookkeeping (`mc-rank-seen`, `mc-achievements-seen`) is not progress.
*/
async function hasOtherSaveData(local) {
	const keys = [];
	for (let i = 0; local && i < local.length; i++) {
		const key = local.key(i);
		if (key) keys.push(key);
	}
	if (hasProgressKeys(keys)) return true;
	return await rowCount("mc-decks", "decks") + await rowCount("mc-campaigns", "campaigns") > 0;
}
/** Scenes that run for the whole session without covering Title. */
var ALWAYS_UP = /* @__PURE__ */ new Set([
	...CHROME_SCENES,
	SCENES.boot,
	SCENES.music,
	SCENES.reportButton,
	SCENES.musicButton,
	SCENES.languageButton
]);
/**
* Decides and launches. Safe to call on every Title visit: it does nothing once the player has answered, while sync is
* on, with no online sync on offer (then it neither shows nor remembers anything, so a later launch asks), or while
* another check or the prompt itself is running. Resolves true when the question is up or is being decided by another
* call, so the global-stats ask (`global-ask-launch.ts`) waits for a later visit.
*/
function maybeShowSyncSetupPrompt(scene) {
	if (checking) return Promise.resolve(true);
	checking = true;
	return run(scene).catch(() => false).finally(() => {
		checking = false;
	});
}
async function run(scene) {
	const local = storage();
	if (syncPromptAnswered(local)) return false;
	if (scene.scene.manager.isActive(SCENES.syncSetupPrompt)) return true;
	const inputs = {
		syncOn: local ? loadSyncCode(local) !== null : false,
		answered: false,
		hasSavedGames: await rowCount("mc-saves", "games") > 0,
		firstLaunchSinceUpdate: !syncPromptSeen(local),
		hasOtherSaveData: await hasOtherSaveData(local)
	};
	if (!shouldShowSyncSetupPrompt(inputs)) return false;
	if (!await syncIsAvailable()) return false;
	const running = scene.scene.manager.getScenes(true).map((other) => other.sys.settings.key);
	if (!scene.sys.isActive() || !titleIsTopScene(running, scene.sys.settings.key, ALWAYS_UP)) return false;
	markSyncPromptSeen(local);
	scene.scene.launch(SCENES.syncSetupPrompt);
	return true;
}
/** The release whose report the bar opens. */
var RELEASE_NOTICE_VERSION = "v1.0.0";
var releaseNoticeText = (version) => `What's new in ${version}`;
releaseNoticeText(RELEASE_NOTICE_VERSION);
/** The tag the bar should name, given GitHub's answer (a version with no `v`, or null when it gave none). */
function noticeVersionOf(latest, followLatest = true) {
	return followLatest && latest !== null ? `v${latest}` : RELEASE_NOTICE_VERSION;
}
// src/view/release-report-link.ts
var SITE_URL = LANDING_URL;
var RELEASE_REPORT_PATH = `releases/${RELEASE_NOTICE_VERSION}/index.html`;
`${SITE_URL}${RELEASE_REPORT_PATH}`;
/** Every report from v0.39.0 on has a Spanish page beside it. */
var SPANISH_REPORT_PATH = `releases/${RELEASE_NOTICE_VERSION}/index.es.html`;
/**
* `pageUrl` is `location.href`; `native` is `isNativeShell()`. A release other than the one this build has a report
* for (`view/release-notice.ts`, following GitHub) opens in the release history, which draws any release. `language`
* is the player's card language, which the report opens in.
*/
function releaseReportUrl(pageUrl, native, version = RELEASE_NOTICE_VERSION, language = "en") {
	if (version !== "v1.0.0") return releaseHistoryUrl(version.replace(/^v/, ""), pageUrl, native, language);
	const path = language === "es" ? SPANISH_REPORT_PATH : RELEASE_REPORT_PATH;
	if (native) return `${SITE_URL}${path}`;
	try {
		return new URL(path, pageUrl).href;
	} catch {
		return `${SITE_URL}${path}`;
	}
}
/**
* The release history page (`public/releases/index.html`), open at one release: where a release with no report here
* goes. Resolved the same way as the report above. `?lang=` carries the language, because a native app opens the page
* in a browser that knows nothing of the app.
*/
function releaseHistoryUrl(version, pageUrl, native, language = "en") {
	const path = `releases/index.html?lang=${language}#v${version}`;
	if (native) return `${SITE_URL}${path}`;
	try {
		return new URL(path, pageUrl).href;
	} catch {
		return `${SITE_URL}${path}`;
	}
}
/**
* Where the Title footer's "Release notes" goes. A packaged app opens its own release. The web build can be ahead of
* the latest published release, whose notes aren't public yet, so it opens the history at its latest.
*/
function releaseNotesPageUrl(version, pageUrl, native, language = "en") {
	return native ? releaseHistoryUrl(version, pageUrl, native, language) : releaseHistoryUrl(version, pageUrl, false, language).split("#")[0];
}
// src/ui/release-notice-bar.ts
/**
* Opens the release report the Title's notice bar (`mc-title-notice-bar`, `view/release-notice.ts`) points at, outside
* the game.
*/
/** Opens the release's report, exactly as the sync screens open their guide. */
function openReleaseReport(version = RELEASE_NOTICE_VERSION) {
	openExternal(releaseReportUrl(globalThis.location?.href ?? "", isNativeShell(), version, artLanguageNow()));
}
// src/view/issue-report.ts
/**
* "Report an issue" (#176): what the report panel (`scenes/report-issue.ts`) copies, downloads and links to, as plain
* data so it can be tested without a browser.
*
* The log is one text file a player can paste into an issue or attach to it: who and where (build, device, screen),
* what happened (the game's own log lines, as the Board's log panel reads them), enough to replay the game exactly
* (the setup and every command, which with the seed reproduce it), and the Ctrl+Shift+D debug snapshot
* (`ui/debug-dump.ts`) for the bugs a refresh erases.
*
* The GitHub link opens the repo's Bug report form with the device details in its Game details box. It carries no log: a URL has a
* length limit and a full game's commands do not fit, so the form asks the player to paste or attach it instead.
*/
var ISSUE_REPO = "quincarter/marvel-champions-digital-game";
/** The repo's other issue forms (`.github/ISSUE_TEMPLATE/`), for a report that is not a bug. */
var FEATURE_REQUEST_URL = `https://github.com/${ISSUE_REPO}/issues/new?template=feature_request.yml`;
var DECK_REQUEST_URL = `https://github.com/${ISSUE_REPO}/issues/new?template=tested_deck_request.yml`;
/** The community Discord, for chat and questions. Bugs and feature ideas still go to the issue forms above. */
var DISCORD_INVITE_URL = "https://discord.gg/tCy5tqu46j";
/** `Español (es)`: the name a player knows the language by, and the code the build and asset names use. */
function cardLanguageLine(lang) {
	return `${CARD_LANGUAGE_NAMES[lang]} (${lang})`;
}
function environmentLines(environment) {
	return [
		`Version: ${environment.version}`,
		`Platform: ${environment.platform} (${environment.formFactor}, ${environment.viewport.width}x${environment.viewport.height})`,
		`Card language: ${cardLanguageLine(environment.cardLanguage)}`,
		...environment.play ? [`Play: ${environment.play}`] : [],
		...environment.display ? [`Display: ${environment.display}`] : [],
		`Screen: ${environment.screens.length > 0 ? environment.screens.join(" > ") : "unknown"}`,
		`Browser: ${environment.userAgent}`,
		`Reported: ${environment.at}`
	];
}
/** The whole log file, as copied to the clipboard or saved. */
function issueReportText(input) {
	const sections = [
		"Marvel Champions: Digital Edition issue report",
		"",
		...environmentLines(input.environment)
	];
	const { game } = input;
	if (game === null) sections.push("", "No game in progress.");
	else sections.push("", "== Game ==", ...input.replayLink ? [`Replay: ${input.replayLink}`] : [], `Seed: ${game.seed ?? "unknown"}`, `Round: ${game.round ?? "unknown"}`, `Step: ${game.step == null ? "unknown" : JSON.stringify(game.step)}`, ...game.adjusted ? [ADJUSTED_LOG_LINE] : [], "", "== Game log (oldest first) ==", ...game.lines.length === 0 ? ["(empty)"] : game.lines.map((line) => `${line.ref}  ${logLineWords(line)}`), "", "== Replay (setup and commands) ==", jsonBlock(JSON.stringify({
		config: withoutDeckNames(game.config),
		commands: game.commands
	})));
	sections.push("", "== Debug snapshot ==", jsonBlock(JSON.stringify(input.snapshot, null, 2)), "");
	return sections.join("\n");
}
/**
* JSON fenced as a Markdown `json` code block, so a log pasted into an issue's text renders as highlighted code
* rather than one long paragraph. The fence is longer than any run of backticks inside, so a card's text can't
* close it early.
*/
function jsonBlock(json) {
	const longestRun = Math.max(0, ...(json.match(/`+/g) ?? []).map((run) => run.length));
	const fence = "`".repeat(Math.max(3, longestRun + 1));
	return `${fence}json\n${json}\n${fence}`;
}
/** `mc-report-2026-10-16-1209.txt`, in the player's own clock. */
function issueReportFileName(at) {
	const two = (value) => String(value).padStart(2, "0");
	return `mc-report-${`${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`}-${two(at.getHours())}${two(at.getMinutes())}.txt`;
}
/**
* The Bug report form's own platform choices (`.github/ISSUE_TEMPLATE/bug_report.yml`'s `platform` dropdown), so the
* form opens with this device already picked.
*/
function issuePlatformOf(environment) {
	const ua = environment.userAgent;
	if (environment.platform === "capacitor") return /iPhone|iPad|iPod/i.test(ua) ? "Mobile app (iOS)" : "Mobile app (Android)";
	if (environment.platform === "tauri") {
		if (/Windows/i.test(ua)) return "Desktop app (Windows)";
		if (/Macintosh|Mac OS X/i.test(ua)) return "Desktop app (macOS)";
		return "Desktop app (Linux)";
	}
	return environment.formFactor === "desktop" ? "Web browser (desktop)" : "Web browser (phone or tablet)";
}
/**
* The repo's Bug report form (blank issues are off), with only its Game details box filled in: the version, the
* platform as the form words it, the device, the screen and the time. Every field the player types or drops an image
* into is left empty, because GitHub can put a prefilled field back to its link value when the form redraws, which
* undid the player's edits and dropped their screenshot uploads (#273).
*/
function newIssueUrl(environment, replayLink = null) {
	const { viewport } = environment;
	return `https://github.com/${ISSUE_REPO}/issues/new?${new URLSearchParams({
		template: "bug_report.yml",
		"game-details": [
			`Version: ${environment.version}`,
			`Platform: ${issuePlatformOf(environment)}`,
			`Card language: ${cardLanguageLine(environment.cardLanguage)}`,
			...environment.play ? [`Play: ${environment.play}`] : [],
			`Device: ${environment.formFactor} ${viewport.width}x${viewport.height}`,
			`Browser: ${environment.userAgent}`,
			`Screen: ${environment.screens.length > 0 ? environment.screens.join(" > ") : "unknown"}`,
			`Reported: ${environment.at}`,
			...replayLink ? [`Replay: ${replayLink}`] : []
		].join("\n")
	}).toString()}`;
}
var ROOM_MODE_NAMES = {
	standard: "Standard",
	epic: "Trickster Takeover Epic Multiplayer",
	competitive: "Civil War Competitive"
};
/**
* The report's Play line, in the Bug report form's words: the online room's mode and this device's part in it (Host,
* Seated guest, or Guest without a seat); outside a room, a live game watched from a link, a replay, or single player.
* `viewing` is what the replay transport has on the board, null when it is not open.
*/
function playLineOf(room, viewing = null) {
	if (room.role === "none") {
		if (viewing === "live") return "Watching someone else's live game, not in an online room";
		if (viewing === "replay") return "Watching a replay, not in an online room";
		return "Single player, not in an online room";
	}
	const part = room.role === "host" ? "Host" : room.mySeats.length > 0 ? "Seated guest" : "Guest without a seat";
	return `Online room, ${ROOM_MODE_NAMES[room.mode]}, ${part}`;
}
function screenshotDeviceOf(userAgent) {
	if (/Android/i.test(userAgent)) return "android";
	if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
	if (/Macintosh|Mac OS X/i.test(userAgent)) return "mac";
	if (/Windows/i.test(userAgent)) return "windows";
	return "other";
}
/** How to take a screenshot on this device, as the panel's first step says it, in the app's language. */
function screenshotTipOf(device) {
	return t(`report.tip.${device}`);
}
// src/scenes/title-draft.ts
/** A fresh New game draft (`newGameDraft`), shared by the Title, the first-run chooser and the room lobby. */
/**
* A fresh New game draft: a new seed, every seat blank and, by default, no villain picked. Nothing is preselected
* (owner, 2026-10-26): Scenario select and Take your seats each wait for the player's pick. `picked` seeds the pool's
* first scenario as the pick, for the two entries that skip Scenario select (Civil War!'s builder, "Play this deck").
* Shared with the first-run chooser (`scenes/guide-chooser.ts`), whose "Hints only" / "No guide" continue straight
* into scenario select.
*/
function newGameDraft(picked = false) {
	return initialSetupDraft({
		scenarioId: POOL_SCENARIOS[0].id,
		seatDeckId: null,
		scenarioPicked: picked,
		seed: rollSeed()
	});
}
// src/scenes/title-actions.ts
/** "New game": a plain one is never a guided run, and the first ever asks "New to the fight?" first. */
function newGame(host) {
	if (host.starting()) return;
	appSession().guidedRun = false;
	appSession().guidedRunKind = void 0;
	setGuideRunLevelOverride(null);
	if (isFirstLaunch(guidePrefs())) {
		host.leave(SCENES.guideChooser);
		return;
	}
	host.leave(SCENES.scenarioSelect, { draft: newGameDraft() });
}
function titleActionsOf(host, gameIds, civilWarScenario) {
	const { feeds, leave } = host;
	const actions = /* @__PURE__ */ new Map();
	const goTo = (scene, data) => () => leave(scene, data);
	const openOnline = (intent) => leave(SCENES.online, intent ? { intent } : void 0);
	const save = feeds.continuable;
	if (save) actions.set("continue", () => host.resume(save));
	actions.set("games-row", host.openGamesList);
	actions.set("new-game", () => newGame(host));
	actions.set("decks", goTo(SCENES.decks));
	actions.set("campaign", goTo(SCENES.campaignSaga));
	actions.set("play-online", () => openOnline());
	actions.set("play-online-host", () => openOnline("host"));
	actions.set("play-online-join", () => openOnline("join"));
	if (civilWarScenario !== null) actions.set("civil-war", () => {
		const entry = enterBuilder("build", newGameDraft(true), civilWarScenario);
		setBuilderOrigin("title");
		leave(SCENES.civilWarBuilder, {
			draft: entry.draft,
			step: entry.step
		});
	});
	actions.set("extras", goTo(SCENES.extras));
	actions.set("past-games", goTo(SCENES.pastGames));
	actions.set("trophies", goTo(SCENES.trophyRoom));
	actions.set("rank-badge", goTo(SCENES.trophyRoom));
	actions.set("stats", goTo(SCENES.playerStats, { from: SCENES.title }));
	actions.set("how-to-play", goTo(SCENES.howToPlay));
	actions.set("mod-store", goTo(SCENES.modStore));
	actions.set("chrome:mod-store", goTo(SCENES.modStore));
	actions.set("settings", () => host.scene.scene.launch(SCENES.settings));
	if (hasDesktopWindow()) actions.set("quit", () => void quitToDesktop());
	const openDiscord = () => openExternal(DISCORD_INVITE_URL);
	actions.set("discord", openDiscord);
	actions.set("chrome:discord", openDiscord);
	actions.set("release-notes", () => openExternal(releaseNotesPageUrl(CLIENT_VERSION, globalThis.location?.href ?? "", isNativeShell(), artLanguageNow())));
	actions.set("release-notice", () => openReleaseReport(feeds.noticeVersion));
	const chrome = (key) => host.scene.scene.manager.getScene(key);
	actions.set(CHROME_THEME_STOP, () => chrome(SCENES.themeButton)?.toggle());
	actions.set(CHROME_LANGUAGE_STOP, () => chrome(SCENES.languageButton)?.toggle(!inputDevice().mouseMoving));
	actions.set(CHROME_MUSIC_STOP, () => chrome(SCENES.musicButton)?.togglePlayer());
	actions.set(CHROME_REPORT_STOP, () => openReportIssue(host.scene));
	for (const id of gameIds) {
		const row = feeds.games.find((game) => game.id === id);
		if (!row) continue;
		actions.set(`game:${id}`, () => host.resume(row));
		actions.set(`game-watch:${id}`, () => host.watch(row));
		actions.set(`game-remove:${id}`, () => {
			feeds.removing = id;
			host.rebuild();
		});
	}
	actions.set("remove-keep", () => {
		feeds.removing = null;
		feeds.removeError = null;
		host.rebuild();
	});
	actions.set("remove-confirm", () => {
		if (feeds.removing !== null) feeds.removeGame(feeds.removing);
	});
	for (const [key, activate] of host.banner?.actions ?? []) actions.set(key, activate);
	return actions;
}
// src/scenes/title-art-layer.ts
/**
* Depth ladder for the title picture: the ink ground and dot grid under it, the picture, then (phone only) the
* legibility scrim, all below the default depth 0. Depth rather than display-list order because the picture arrives
* asynchronously and would otherwise land on top of what is drawn after it.
*/
var GROUND_DEPTH = -3;
var ART_DEPTH = -2;
var SCRIM_DEPTH = -1;
/** The picture the last Title visit showed, so the next visit shows a different one (`pickTitleArt`). */
var lastKey = null;
/** The picture the next visit shows, picked and loaded during this one (`preloadNext`). */
var next = null;
/** The art column's box for a screen of `width` x `height` (to pick a picture by), or null on a phone: the whole screen. */
function artPanelOf(width, height) {
	const { phone, pad } = setupMetrics(width, height);
	if (phone) return null;
	return {
		x: 0,
		y: 0,
		width: onlineSideFits(width, height, pad, 520) ? sideArtWidth(width, pad, 520) : Math.round(width * .45),
		height
	};
}
var TitleArtLayer = class {
	#scene;
	#art = null;
	/** Bumped by every draw, so a picture that finishes loading after a redraw is placed by the current one only. */
	#generation = 0;
	#drawn = "";
	constructor(scene) {
		this.#scene = scene;
	}
	#pick() {
		const { width, height } = this.#scene.scale.gameSize;
		return pickTitleArtFor(TITLE_ART, titleArtSizeOf, artPanelOf(width, height), drawnDensity(), lastKey);
	}
	/** This visit's picture: the one the last visit already loaded for it, else a fresh pick. */
	choose() {
		this.#art = next ?? this.#pick();
		lastKey = this.#art?.key ?? null;
		next = null;
		this.#drawn = "";
	}
	/** Resolves once this visit's picture is loaded (at once when it already is, or there is none). */
	loaded() {
		const art = this.#art;
		return new Promise((resolve) => {
			if (!art || ensurePictureLoaded(this.#scene, art, resolve) !== null) resolve();
		});
	}
	/** Loads the picture the next visit will show, so coming back to the Title does not wait on it. */
	preloadNext() {
		if (!this.#scene.sys.isActive() || next) return;
		next = this.#pick();
		if (next) ensurePictureLoaded(this.#scene, next, () => void 0);
	}
	/** Draws the ground and the picture into `panel`; a no-op while neither the box nor the layout mode changed. */
	draw(panel, phone) {
		const scene = this.#scene;
		const signature = `${panel.x},${panel.y},${panel.width},${panel.height},${phone}`;
		if (signature === this.#drawn) return;
		this.#drawn = signature;
		destroyChildren(scene);
		const { width, height } = scene.scale.gameSize;
		scene.add.rectangle(panel.x, panel.y, panel.width, panel.height, surface.ink.hex).setOrigin(0, 0).setDepth(GROUND_DEPTH);
		paintDotGrid(scene, panel, "ink", dotGrid.onInk).setDepth(GROUND_DEPTH);
		if (phone) scene.add.rectangle(0, 0, width, height, surface.ink.hex, .62).setOrigin(0, 0).setDepth(SCRIM_DEPTH);
		const art = this.#art;
		if (!art) return;
		const generation = ++this.#generation;
		const place = () => {
			if (generation !== this.#generation || !scene.sys.isActive() || !scene.textures.exists(art.key)) return;
			const frame = scene.textures.get(art.key).getSourceImage();
			const fit = coverFit(frame, panel);
			scene.add.image(panel.x + panel.width / 2, panel.y + panel.height / 2, art.key).setScale(fit.scale).setCrop(fit.cropX, fit.cropY, fit.cropWidth, fit.cropHeight).setDepth(ART_DEPTH);
		};
		if (ensurePictureLoaded(scene, art, place) !== null) place();
	}
};
// src/platform/old-save-notice.ts
/**
* The Title's "Looking for your old save?" banner (issue #723). The web game moved from Netlify to its own domain
* (PR #708), and a browser keeps each address's saves apart, so a web player's games stayed at the old address. That
* address now serves the "we have moved" page (`site/moved/`), which reads those saves, downloads them as a save file
* and walks the player through importing it here. The banner points a player who lands at the new address first back
* there.
*
* Only the web game at the new address shows it: the installed apps keep their saves inside the app, and a preview or
* a dev server never had saves at the old address. `?oldsave=1` shows it anywhere on the web, for a screenshot or a
* test. Closing it is remembered in `localStorage` under an `mc-*` key, as the update banner's "not now" is
* (`update-dismissal.ts`), so the save-data export carries it.
*/
var OLD_SAVE_DISMISSED_KEY = "mc-old-save-notice-dismissed";
/** The moved page at the old address, where the save recovery steps are. */
var OLD_SAVE_PAGE_URL = OLD_SITE_URL;
/** The banner's buttons: focus stops and button ids. */
var OLD_SAVE_OPEN_ID = "old-save-open";
var browserStorage$1 = () => {
	try {
		return typeof localStorage === "undefined" ? null : localStorage;
	} catch {
		return null;
	}
};
/** Whether the player closed the banner (a store that cannot be read counts as not closed). */
function isOldSaveNoticeDismissed(storage = browserStorage$1()) {
	try {
		return storage?.getItem(OLD_SAVE_DISMISSED_KEY) === "1";
	} catch {
		return false;
	}
}
/** Remembers that the player closed the banner. */
function dismissOldSaveNotice(storage = browserStorage$1()) {
	try {
		storage?.setItem(OLD_SAVE_DISMISSED_KEY, "1");
	} catch {}
}
/** `?oldsave=1` from a query string: show the banner on any web address. */
function forcedOldSaveNotice(search) {
	const value = new URLSearchParams(search).get("oldsave");
	return value === "1" || value === "on";
}
/** Whether the Title offers the banner: the web game at its new address (or forced), not yet closed. */
function wantsOldSaveNotice(input) {
	if (input.platform !== "web" || input.dismissed) return false;
	return input.host === new URL("https://marvel.champions-digital-game.com/").host || forcedOldSaveNotice(input.search);
}
/** `wantsOldSaveNotice` for this page. */
function oldSaveNoticeWanted(platform) {
	const where = globalThis.location;
	return wantsOldSaveNotice({
		platform,
		host: where?.host ?? "",
		search: where?.search ?? "",
		dismissed: isOldSaveNoticeDismissed()
	});
}
// src/platform/update-dismissal.ts
/**
* The update banner's "not now": the release version a player dismissed, kept in `localStorage` under an `mc-*` key
* (so the save-data export carries it, as it does every other remembered choice) with the storage passed in so the
* rule is tested without a browser. A dismissal is for one release: a newer one is a different version and shows the
* banner again.
*/
var UPDATE_DISMISSED_KEY = "mc-update-dismissed";
var browserStorage = () => {
	try {
		return typeof localStorage === "undefined" ? null : localStorage;
	} catch {
		return null;
	}
};
/** The version last dismissed, or null when none was (or the store cannot be read). */
function dismissedUpdateVersion(storage = browserStorage()) {
	try {
		const raw = storage?.getItem(UPDATE_DISMISSED_KEY);
		return raw ? raw : null;
	} catch {
		return null;
	}
}
/** Remembers that the player dismissed the banner for `version`. */
function dismissUpdate(version, storage = browserStorage()) {
	try {
		storage?.setItem(UPDATE_DISMISSED_KEY, version);
	} catch {}
}
/** Whether the banner for `version` is hidden: only the exact release the player dismissed. */
function isUpdateDismissed(version, dismissed) {
	return dismissed !== null && dismissed === version;
}
// src/scenes/title-banner.ts
/** The saves-stuck banner's Reload button (#871). */
var SAVES_RELOAD_ID = "saves-reload";
var closeButton = {
	key: UPDATE_DISMISS_ID,
	label: "×",
	kind: "secondary"
};
function banner(heading, detail, buttons, close) {
	return {
		input: {
			heading,
			detail,
			buttons: buttons.map(({ key, label, kind }) => ({
				key,
				label,
				kind
			})),
			dismiss: closeButton
		},
		actions: new Map([...buttons.map((b) => [b.key, b.activate]), [UPDATE_DISMISS_ID, close]]),
		stops: buttons.map((b) => b.key)
	};
}
function titleBannerOf(state, on) {
	if (state.savesStuck) return banner(t("title.savesStuck"), t("title.savesStuckDetail"), [{
		key: SAVES_RELOAD_ID,
		kind: "primary",
		label: t("title.savesStuckReload"),
		activate: () => window.location.reload()
	}], on.closeSavesStuck);
	if (state.readyVersion !== null) {
		const version = state.readyVersion;
		const steam = state.steam !== null;
		return banner(t("title.updateReady"), t(steam ? "title.updateReadySteam" : "title.updateReadyDetail", { version }), [{
			key: UPDATE_RESTART_ID,
			kind: "primary",
			label: t(steam ? "title.updateQuit" : "title.updateRestart"),
			activate: () => void quitForSteamUpdate()
		}], () => on.closeReady(version));
	}
	const update = state.update;
	if (!update && state.oldSave) return banner(t("title.oldSave"), t("title.oldSaveDetail"), [{
		key: OLD_SAVE_OPEN_ID,
		kind: "primary",
		label: t("title.oldSaveOpen"),
		activate: () => openExternal(OLD_SAVE_PAGE_URL)
	}], on.closeOldSave);
	if (!update) return null;
	const selfUpdate = state.selfUpdate !== null && update.downloadDigest !== null;
	const actions = updateActions(update, state.steam?.canUpdate === true, selfUpdate);
	return banner(t(state.updateFailed ? "title.updateFailed" : "title.updateAvailable"), t("title.updateVersion", { version: update.version }), actions.map((action) => ({
		key: action.id,
		kind: action.id === "update-notes" ? "secondary" : "primary",
		label: action.label,
		activate: () => action.url !== null ? openExternal(action.url) : on.openUpdate(update, action.id === "update-install")
	})), () => on.closeUpdate(update));
}
/** The update panel: the Steam script's update, or with `installer` the game's own (`platform/self-update.ts`). */
function openSteamUpdate(scene, feeds, update, installer) {
	if (scene.scene.isActive(SCENES.steamUpdate)) return;
	const selfKind = feeds.selfUpdate?.kind ?? "";
	scene.scene.launch(SCENES.steamUpdate, {
		version: update.version,
		fallbackUrl: update.downloadUrl ?? update.notesUrl,
		...installer && update.downloadUrl !== null && update.downloadDigest !== null ? {
			mode: [
				"msi",
				"deb",
				"rpm"
			].includes(selfKind) ? "installer-admin" : "installer",
			installerUrl: update.downloadUrl,
			installerDigest: update.downloadDigest
		} : {}
	});
	scene.game.events.once(STEAM_UPDATE_CLOSED, () => {
		if (scene.sys.isActive()) feeds.checkReady();
	});
}
/** The banner for what `feeds` knows now; its close buttons call `redraw` once the notice is gone. */
function titleBannerFor(scene, feeds, redraw) {
	return titleBannerOf({
		update: feeds.update,
		oldSave: feeds.oldSave,
		readyVersion: feeds.readyVersion,
		savesStuck: feeds.savesStuck,
		steam: feeds.steam,
		selfUpdate: feeds.selfUpdate,
		updateFailed: feeds.updateFailed
	}, {
		closeSavesStuck: () => {
			feeds.savesStuck = false;
			redraw();
		},
		closeReady: (version) => {
			feeds.readyDismissed = version;
			feeds.readyVersion = null;
			redraw();
		},
		closeOldSave: () => {
			dismissOldSaveNotice();
			feeds.oldSave = false;
			redraw();
		},
		closeUpdate: (update) => {
			dismissUpdate(update.version);
			feeds.update = null;
			redraw();
		},
		openUpdate: (update, installer) => openSteamUpdate(scene, feeds, update, installer)
	});
}
// src/view/card-pool-coverage.ts
/**
* The Title menu footer's "N / M cards live" (docs/phase4-screen-gaps.md §3 W2, D01): how much of the whole game a
* player can actually play here.
*
* - M is every card in the game, from the MarvelCDB catalog (`@mc/content`'s `CATALOG_CARD_COUNT`), not just the
*   packs this app has ingested — so the number reads as progress toward the full card pool.
* - N is how many of those printed cards are in the app's playable pool with every ability they reference scripted
*   (`@mc/engine`'s `abilityRefsOf` against the `AbilityRegistry`, the same predicate `unscriptedCards` checks per
*   deck in `view/deck-list-model.ts`). A card with no ability at all needs no script, so it's live as soon as it's
*   in the pool.
*
* Both sides count printed cards (`printedCodesOfCard`): the app folds a villain's stages into one card and MarvelCDB
* lists them apart, so counting app cards would compare different units.
*/
/** The live count per pool and registry: the same pool always gives the same count (issue #722: 19 ms per Title build). */
var counted = /* @__PURE__ */ new WeakMap();
function cardPoolCoverageOf(cards, deps, totalCards = CATALOG_CARD_COUNT) {
	const known = counted.get(cards)?.get(deps);
	if (known !== void 0) return {
		liveCards: known,
		totalCards
	};
	const live = /* @__PURE__ */ new Set();
	for (const card of cards) {
		if (!abilityRefsOf(card).every((ref) => deps.abilities[ref.id] !== void 0)) continue;
		for (const code of printedCodesOfCard(card, CATALOG_REPRINTS)) live.add(code);
	}
	let byDeps = counted.get(cards);
	if (!byDeps) {
		byDeps = /* @__PURE__ */ new WeakMap();
		counted.set(cards, byDeps);
	}
	byDeps.set(deps, live.size);
	return {
		liveCards: live.size,
		totalCards
	};
}
/** "1,065 / 3,678 cards live" (in the language's own grouping) — the footer's own wording, so every caller says it the same way. */
function cardPoolCoverageText(coverage) {
	const count = (n) => formatCount(n);
	return t("title.cardsLive", {
		live: count(coverage.liveCards),
		total: count(coverage.totalCards)
	});
}
// src/scenes/title-facts.ts
/** The Play online panel needs this much height; a shorter wide screen keeps the plain Campaign / Play online pair. */
var PROMO_MIN_HEIGHT = 560;
/** Whether online play can be tried from here: a connection and a service. Anything else reads as unavailable. */
function onlineAvailable() {
	return !(typeof navigator !== "undefined" && navigator.onLine === false) && syncServiceUrl() !== null;
}
function titleFactsOf(source) {
	const { width, height, feeds, glyphs } = source;
	const { phone, pad } = setupMetrics(width, height);
	const mode = phone ? "phone" : "wide";
	const civilWar = civilWarTitleEntryOf(unlocks().waveLock(CIVIL_WAR_CYCLE_ID), POOL_SCENARIOS);
	const games = gameRowsOf(feeds.listed(), GAME_LABEL_NAMES, Date.now());
	const promo = phone || height < PROMO_MIN_HEIGHT ? "none" : onlineSideFits(width, height, pad, 520) ? "side" : "art";
	const online = {
		available: onlineAvailable(),
		liveCount: feeds.liveCount
	};
	if (promo !== "none" && online.available) feeds.askLive();
	const save = feeds.continuable;
	const { detected, applied } = powerSavingState();
	return {
		facts: {
			mode,
			starting: source.starting,
			continue: save ? {
				label: continueLabelOf(save, GAME_LABEL_NAMES),
				mark: playPlatformMarkOf(save.lastPlayedOn)
			} : null,
			games,
			gamesPanel: mode === "wide",
			removing: feeds.removing,
			removeBusy: feeds.removeBusy,
			removeError: feeds.removeError,
			civilWar: civilWar ? { label: CIVIL_WAR_TITLE_LABEL } : null,
			quit: hasDesktopWindow(),
			promo,
			online,
			packUpdates: packUpdateCount(),
			notice: { version: feeds.noticeVersion },
			banner: source.banner?.input ?? null,
			rank: titleRankBadgeOf(lifetimeChampionPoints()),
			rankUp: source.rankUp,
			footer: {
				cards: cardPoolCoverageText(cardPoolCoverageOf(POOL_CARDS, POOL_DEPS)),
				version: appVersionText(CLIENT_VERSION, detectPlatform(), buildCommit(), cardLanguage(), feeds.steam !== null),
				badge: channelBadgeOf(),
				discordLink: mode === "phone",
				aside: powerSavingFooterOf(detected, applied),
				sync: source.sync
			},
			status: source.statusText,
			problem: source.problem,
			focused: source.focused,
			theme: colorScheme() === "light" ? "moon" : "sun",
			languageCode: languageCodeOf(artLanguageNow()),
			languageOpen: source.popups.language,
			musicOpen: source.popups.music,
			topRowExtras: mode === "wide",
			glyph: (key, ids, ground, controlHeight, place) => glyphs.glyph(key, ids, ground, controlHeight, place)
		},
		gameIds: games.map((row) => row.id),
		civilWarScenario: civilWar?.scenarioId ?? null
	};
}
// src/platform/update-check.ts
/**
* "Is there a newer release for this install?", for the native apps.
*
* The desktop and Android builds are downloaded from GitHub releases, not an app store, so nothing tells a player a
* newer one exists. This asks GitHub's public API for the repo's latest published release (drafts and prereleases
* are never "latest", so a release still building is not offered) and offers it only when it is newer than this
* build *and* carries an installer for the platform it is running on. Where the install can tell which installer it
* came from (the desktop shell's `installer_kind` command, `src-tauri/src/lib.rs`), the offer links straight to that
* file; the release page, with its notes and every download, is always the other link. The iOS app is sideloaded
* (issue #874, docs/project/ios-install.md): it can't install an .ipa itself, so its offer is only ever the release
* page, whose download table links the install guide. The web app is redeployed on every merge and never asks.
*
* The API sends `access-control-allow-origin: *`, so this is the webview's own `fetch` in both shells, with no native
* HTTP scope to widen. Unauthenticated calls are limited to 60 an hour per IP; one per launch is far inside that.
*/
var REPO_URL = "https://github.com/quincarter/marvel-champions-digital-game";
var LATEST_RELEASE_API = "https://api.github.com/repos/quincarter/marvel-champions-digital-game/releases/latest";
/**
* Any installer for each platform, as the release workflow names them (scripts/lib/release-collector.mjs),
* e.g. `MarvelChampions-0.21.0-Windows-x64-Setup.exe`).
*/
var OS_INSTALLERS = {
	android: /\.apk$/i,
	ios: /\.ipa$/i,
	windows: /(-setup\.exe|\.msi)$/i,
	macos: /\.dmg$/i,
	linux: /\.(AppImage|deb|rpm)$/i
};
var KIND_INSTALLER = {
	apk: {
		os: "android",
		file: /\.apk$/i
	},
	nsis: {
		os: "windows",
		file: /-setup\.exe$/i
	},
	msi: {
		os: "windows",
		file: /\.msi$/i
	},
	"dmg-aarch64": {
		os: "macos",
		file: /(-AppleSilicon-arm64|_aarch64)\.dmg$/i
	},
	"dmg-x64": {
		os: "macos",
		file: /(-Intel-x64|_x64)\.dmg$/i
	},
	appimage: {
		os: "linux",
		file: /\.AppImage$/i
	},
	deb: {
		os: "linux",
		file: /\.deb$/i
	},
	rpm: {
		os: "linux",
		file: /\.rpm$/i
	}
};
function installOs(platform, userAgent) {
	if (platform === "capacitor") return /android/i.test(userAgent) ? "android" : "ios";
	if (platform !== "tauri") return null;
	if (/windows/i.test(userAgent)) return "windows";
	if (/mac os x|macintosh/i.test(userAgent)) return "macos";
	if (/linux|x11/i.test(userAgent)) return "linux";
	return null;
}
/**
* Android has one installer. iOS has none the app can use: an .ipa has to go through a sideloading tool, so the offer
* is the release page alone. On desktop the shell reports its own (`reported`); anything it reports that isn't an
* installer for `os` is ignored, leaving the release page as the only link.
*/
function installTargetOf(os, reported) {
	if (os === "android") return {
		os,
		kind: "apk"
	};
	if (os === "ios") return {
		os,
		kind: null
	};
	const kind = typeof reported === "string" && Object.hasOwn(KIND_INSTALLER, reported) ? reported : null;
	return {
		os,
		kind: kind !== null && KIND_INSTALLER[kind].os === os ? kind : null
	};
}
/** `[major, minor, patch]` of `1.2.3` or `v1.2.3`, or null for anything else (a pre-release suffix included). */
function parseVersion(text) {
	const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(text.trim());
	return match === null ? null : [
		Number(match[1]),
		Number(match[2]),
		Number(match[3])
	];
}
function isNewerVersion(candidate, current) {
	const a = parseVersion(candidate);
	const b = parseVersion(current);
	if (a === null || b === null) return false;
	for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
	return false;
}
/**
* Reads GitHub's release JSON. Null for a draft, a prerelease, or anything malformed. Only URLs under this repo are
* kept: they are opened outside the game, so a response is not trusted to name any other destination.
*/
function parseLatestRelease(json) {
	if (typeof json !== "object" || json === null) return null;
	const release = json;
	if (release.draft === true || release.prerelease === true) return null;
	const { tag_name: tag, html_url: url } = release;
	if (typeof tag !== "string" || parseVersion(tag) === null || !isRepoUrl(url)) return null;
	const assets = [];
	for (const entry of Array.isArray(release.assets) ? release.assets : []) {
		const { name, browser_download_url: download, digest } = entry ?? {};
		if (typeof name !== "string" || !isRepoUrl(download)) continue;
		assets.push(typeof digest === "string" ? {
			name,
			url: download,
			digest
		} : {
			name,
			url: download
		});
	}
	return {
		version: tag.trim().replace(/^v/, ""),
		url,
		assets
	};
}
function isRepoUrl(url) {
	return typeof url === "string" && url.startsWith(`${REPO_URL}/`);
}
/**
* The update to offer, or null: not newer, or published without an installer for the target's platform. Only
* installers built in this app's card language count (`assetLanguage`), so a Spanish install is offered the Spanish
* download and an English one never is.
*/
function updateFor(release, currentVersion, target, language = cardLanguage()) {
	if (!isNewerVersion(release.version, currentVersion)) return null;
	const assets = release.assets.filter((asset) => assetLanguage(asset.name) === language);
	if (!assets.some((asset) => OS_INSTALLERS[target.os].test(asset.name))) return null;
	const file = target.kind === null ? null : KIND_INSTALLER[target.kind].file;
	const installer = file === null ? void 0 : assets.find((asset) => file.test(asset.name));
	return {
		version: release.version,
		downloadUrl: installer?.url ?? null,
		downloadDigest: installer?.digest ?? null,
		notesUrl: release.url
	};
}
var answered = null;
/**
* Asks once per launch and remembers the answer, so every later Title visit has it at once. Never rejects: offline,
* rate-limited or malformed all mean "nothing to offer", and a failed ask is retried on the next call.
*/
function checkForUpdate() {
	if (answered !== null) return answered;
	const platform = detectPlatform();
	const os = installOs(platform, globalThis.navigator?.userAgent ?? "");
	if (os === null) return answered = Promise.resolve(null);
	const asking = Promise.all([fetchLatestRelease(), platform === "tauri" ? reportedInstallerKind() : null]).then(([release, reported]) => release === null ? null : updateFor(release, CLIENT_VERSION, installTargetOf(os, reported)), () => {
		answered = null;
		return null;
	});
	answered = asking;
	return asking;
}
var latestAsked = null;
/** One ask per launch, shared by the update check and the Title's release notice; a failed ask can be retried. */
function fetchLatestRelease() {
	latestAsked ??= (async () => {
		const response = await fetch(LATEST_RELEASE_API, { headers: { Accept: "application/vnd.github+json" } });
		if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
		return parseLatestRelease(await response.json());
	})().catch((error) => {
		latestAsked = null;
		throw error;
	});
	return latestAsked;
}
/** The newest release on GitHub, without its `v`, or null when GitHub can't say. On every platform; never rejects. */
function latestReleaseVersion() {
	return fetchLatestRelease().then((release) => release?.version ?? null, () => null);
}
/** The desktop shell's own answer to "which installer am I from?"; null if it has none to give. */
async function reportedInstallerKind() {
	try {
		const { invoke } = await __vitePreload(async () => {
			const { invoke } = await import("./core-iIW_76d8.js");
			return { invoke };
		}, __vite__mapDeps([0,1]));
		return await invoke("installer_kind");
	} catch {
		return null;
	}
}
// src/scenes/title-feeds.ts
/** How long the saves read may take before the Title says it has not loaded (#871). A slow phone reads well inside it. */
var SAVES_STUCK_MS = 8e3;
/** How often the Title asks whether a background update download has finished (`checkReady`). */
var READY_CHECK_MS = 2e3;
var TitleFeeds = class TitleFeeds {
	/** The game in progress when the screen opened, if any: looked up asynchronously, the screen draws without it first. */
	continuable = null;
	/** Every game in progress (several can be, #276), newest first, without guided lesson saves. */
	games = [];
	/** The saved games could not be read: the read failed, or is still pending `SAVES_STUCK_MS` in (iOS, #871). */
	savesStuck = false;
	/** The game the list is asking "Remove this game?" about, or null while it lists. */
	removing = null;
	removeBusy = false;
	/** Why the last Remove failed, shown in the question until it is answered again. */
	removeError = null;
	/** A newer release with an installer for this platform (native apps only), once GitHub has answered. */
	update = null;
	/** The web game's "Looking for your old save?" banner, until it is closed. */
	oldSave = false;
	/** The Install for Steam script's record of this install, once read. */
	steam = null;
	/** Whether this install updates itself, once the shell has said. */
	selfUpdate = null;
	/** A downloaded update waiting for the game to restart (or, for the Steam script, to quit), by its version. */
	readyVersion = null;
	/** The ready version whose banner the player closed this visit: the recheck must not bring it back. */
	readyDismissed = null;
	/** The last update was downloaded and the game quit for it, but it did not install (the old game started again). */
	updateFailed = false;
	/** The release the news bar names: the pinned one until GitHub names the latest. */
	noticeVersion = RELEASE_NOTICE_VERSION;
	/** How many public rooms were live when the Title opened (one fetch, never polled), or null before an answer. */
	liveCount = null;
	#liveAsked = false;
	/** Saves reads started, across visits: only the newest one's answer is used. */
	static #savesRead = 0;
	#scene;
	#changed;
	constructor(scene, changed) {
		this.#scene = scene;
		this.#changed = changed;
	}
	/** State from a previous visit must not survive into this one (Phaser reuses the scene instance). */
	reset() {
		this.continuable = null;
		this.games = [];
		this.removing = null;
		this.removeBusy = false;
		this.removeError = null;
		this.savesStuck = false;
		this.readyDismissed = null;
		this.oldSave = oldSaveNoticeWanted(detectPlatform());
	}
	/** The games the list shows: all of them, or none when Continue already is the only one (`shouldShowGamesList`). */
	listed() {
		return shouldShowGamesList(this.games.map((save) => save.id), this.continuable?.id ?? null) ? this.games : [];
	}
	#live() {
		return this.#scene.sys.isActive();
	}
	/**
	* Reads the newest game (Continue) and every game in progress (the list) again. Only the newest read counts: an older one
	* that lands late, or one from an earlier visit, changes nothing. A read that fails, or is still the newest and pending
	* after `SAVES_STUCK_MS`, puts up the Reload banner (#871) rather than a menu with no games on it that looks normal; a
	* read that works takes it down.
	*/
	async refreshSaves() {
		const read = ++TitleFeeds.#savesRead;
		let settled = false;
		this.#scene.time.delayedCall(SAVES_STUCK_MS, () => {
			if (settled || read !== TitleFeeds.#savesRead || this.savesStuck || !this.#live()) return;
			this.savesStuck = true;
			this.#changed();
		});
		const { latest, games, failed } = await appSession().store.titleSaves();
		settled = true;
		if (read !== TitleFeeds.#savesRead || !this.#live()) return;
		this.continuable = latest;
		this.games = games;
		this.savesStuck = failed;
		if (this.removing !== null && !games.some((save) => save.id === this.removing)) this.removing = null;
		this.#changed();
	}
	/** "Remove" confirmed: the game is retired (counts as played, cannot be resumed) and the list reads again. */
	async removeGame(id) {
		if (this.removeBusy) return;
		this.removeBusy = true;
		this.removeError = null;
		this.#changed();
		try {
			await appSession().store.retireSave(id);
			this.removing = null;
		} catch (cause) {
			this.removeError = `Could not remove it: ${cause instanceof Error ? cause.message : String(cause)}`;
		}
		this.removeBusy = false;
		if (!this.#live()) return;
		await this.refreshSaves();
	}
	/** Asks whether a downloaded update is waiting, and shows the banner for it (on arrival, and when the panel closes). */
	checkReady() {
		readyUpdateVersion().then((ready) => {
			const version = ready === this.readyDismissed ? null : ready;
			if (version === this.readyVersion || !this.#live()) return;
			this.readyVersion = version;
			this.#changed();
		});
	}
	/** One fetch of the live rooms when the Online panel is first drawn, never polled; every failure is an empty answer. */
	askLive() {
		if (this.#liveAsked) return;
		this.#liveAsked = true;
		fetchLiveRooms().then((rooms) => {
			if (rooms.length === 0 || !this.#live()) return;
			this.liveCount = rooms.length;
			this.#changed();
		});
	}
	/** Starts every read the screen makes after it opens. The saves read is the scene's (it holds the fade for it). */
	start() {
		const unsubscribeSteam = onSteamInstallChange((install) => {
			if (!this.#live()) return;
			this.steam = install;
			this.#changed();
		});
		this.#scene.events.once("shutdown", unsubscribeSteam);
		steamInstall().then((install) => {
			if (!install || !this.#live()) return;
			this.steam = install;
			this.#changed();
		});
		selfUpdateInfo().then((info) => {
			if (!info || !this.#live()) return;
			this.selfUpdate = info;
			this.#changed();
		});
		this.checkReady();
		if (detectPlatform() === "tauri") this.#scene.time.addEvent({
			delay: READY_CHECK_MS,
			loop: true,
			callback: () => this.checkReady()
		});
		lastUpdateFailed().then((failed) => {
			if (!failed || !this.#live()) return;
			this.updateFailed = true;
			this.#changed();
		});
		latestReleaseVersion().then((latest) => {
			this.noticeVersion = noticeVersionOf(latest);
			if (this.#live()) this.#changed();
		});
		checkForUpdate().then((update) => {
			if (!update || !this.#live() || isUpdateDismissed(update.version, dismissedUpdateVersion())) return;
			this.update = update;
			this.#changed();
		});
	}
};
// src/scenes/title-resume.ts
/**
* Asks how to open `save`, then starts it. `openPlain` opens it as an ordinary game (the guide off); it is called at once
* for a save that is not a guided run.
*/
async function resumeSave(scene, save, openPlain) {
	const decision = tutorialResumeDecisionFor(save, guidePrefs());
	if (decision.kind === "plain") {
		await openPlain();
		return;
	}
	const lessonNumber = decision.kind === "tutorial" ? TUTORIAL_LESSONS.findIndex((lesson) => lesson.id === decision.lessonId) + 1 : -1;
	const title = decision.kind === "tutorial" ? `Resume the tutorial at lesson ${lessonNumber}: ${decision.title}?` : decision.kind === "mechanic" ? "Restart this Try it?" : "Restart this aspect's Try it?";
	const body = decision.kind === "tutorial" ? "Finished lessons stay done. Or open this save as an ordinary game, with the guide off." : "It's a short, one-lesson game — restarting it plays the same opening again. Or open this save as an ordinary game, with the guide off.";
	const resumeLabel = decision.kind === "tutorial" ? "Resume tutorial" : "Restart Try it";
	if (scene.scene.isActive(SCENES.tutorialResumeConfirm)) return;
	scene.scene.launch(SCENES.tutorialResumeConfirm, {
		from: scene.scene.key,
		title,
		body,
		resumeLabel,
		onResume: () => {
			(decision.kind === "tutorial" ? __vitePreload(() => import("./start-tutorial-CYJVAdsu.js").then((m) => m.startTutorialGame({ startAtLesson: decision.lessonId })), __vite__mapDeps([2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57])) : decision.kind === "mechanic" ? __vitePreload(() => import("./start-mechanic-tryit-D7k3cpBB.js").then((m) => m.startMechanicTryItGame(decision.mechanic)), __vite__mapDeps([58,59,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55])) : __vitePreload(() => import("./start-aspect-tryit-DrKcCZeC.js").then((m) => m.startAspectTryItGame(decision.aspect)), __vite__mapDeps([60,61,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55]))).then(() => {
				if (!scene.sys.isActive()) return;
				goToScreen(scene, SCENES.board);
			});
		},
		onContinuePlain: () => void openPlain()
	});
}
// src/scenes/title-world.ts
/** Everything that redraws the page. `savesChanged` is a sync that may have brought in saves from another device (#276). */
function watchTitleWorld(scene, redraw, savesChanged) {
	const live = () => {
		if (scene.sys.isActive()) redraw();
	};
	scene.scale.on("resize", live);
	const off = [
		onPowerSavingChange(live),
		onLanguageChange(live),
		onColorSchemeChange(live),
		onSyncApplied(() => {
			if (scene.sys.isActive()) savesChanged();
		}),
		onPackUpdateCount(live)
	];
	checkPackUpdates();
	const timer = scene.time.addEvent({
		delay: CHECK_INTERVAL_MS,
		loop: true,
		callback: () => void checkPackUpdates()
	});
	const recheck = () => {
		checkPackUpdates();
		live();
	};
	globalThis.addEventListener?.("online", recheck);
	globalThis.addEventListener?.("offline", live);
	return () => {
		timer.remove();
		scene.scale.off("resize", live);
		globalThis.removeEventListener?.("online", recheck);
		globalThis.removeEventListener?.("offline", live);
		for (const unsubscribe of off) unsubscribe();
	};
}
function titleRouteOptions(scene, hooks) {
	return {
		notBelowChrome: ["play-online-host", "play-online-join"],
		barAboveChrome: "release-notice",
		ring: domFocusRing,
		onScroll: (_dx, dy) => hooks.scroller()?.scrollBy({ top: dy }),
		onFocusChange: hooks.focusChanged,
		blocked: () => scene.scene.isActive(SCENES.inspect) || scene.scene.isActive(SCENES.settings) || scene.scene.isActive(SCENES.steamUpdate) || scene.scene.isActive(SCENES.gamesList),
		onExpand: () => {
			if (hooks.starting()) return;
			const stop = hooks.gamesStop();
			if (stop) hooks.focusKey(stop);
		},
		onToggle: () => {
			if (scene.scene.isActive(SCENES.backfillToast)) scene.scene.get(SCENES.backfillToast).dismiss();
		},
		onView: () => {
			if (!hooks.starting()) hooks.trophies();
		}
	};
}
// src/scenes/title.ts
/**
* The Title menu (docs/phase4-screen-gaps.md §3 W2, D01/P01): a real menu, not a setup page. Continue (when a game is in
* progress), New game, Decks & Collection, Campaign, Play online, Extras, Past games, the Trophy Room, Your stats, How to
* play, the Mod Store and Settings, with a footer that has the app's own card-pool coverage and build version.
*
* The screen is one custom element, `mc-title-page` (`views/title/`), composed of the notice bar, the logo, the icon
* row, the menu, the rank card and the footer (and, on a wide screen, the banner, the In-progress games and Play online
* panels). The scene mounts it, hands it what `view/title-page-model.ts` words from the facts gathered
* (`title-facts.ts`), and hears the one `mc-title` event (`title-actions.ts`); the ink ground and the picture under the
* page's art column are Phaser's (`title-art-layer.ts`). Navigation, the focus route and the pop-ups' hand-off stay the
* scene's.
*
* This retires the setup half `TitleScene` used to carry (scenario, difficulty, modular sets, seats, seed): that flow
* lives across `ScenarioSelectScene` → `SeatsScene` → `TableSetupScene`, each reading and writing the one `SetupDraft`
* `New game` hands off to the first of them. Campaign opens The Saga (`scenes/campaign/saga.ts`); Extras
* (`scenes/extras.ts`) opens the comics, artwork, hero and villain files and soundtrack that play has unlocked.
*/
/** How long the rank-up fanfare holds the badge. */
var RANK_UP_MS = 5e3;
/** How long a replay problem stays at the top of Title. */
var REPLAY_PROBLEM_MS = 6e3;
/** How long after Title opens the next visit's picture starts loading: after this visit's own screen has settled. */
var NEXT_ART_PRELOAD_MS = 1500;
/** How often the icon row's place is read again (a web font arriving moves it without any redraw). */
var CHROME_REPLACE_MS = 250;
/** The notice bar spans the window: its focus stop is inset this much so the ring stays on screen. */
var NOTICE_RING_INSET = 6;
var TitleScene = class extends __webpack_exports__default.Scene {
	#feeds = null;
	/** Why the game picked to resume could not be, said above the footer. */
	#statusText = null;
	#starting = false;
	/** "Rank up: <title>" while the badge shows the fanfare (a few seconds after the Title opens), else null. */
	#rankUp = null;
	#route = null;
	#glyphs = null;
	#art = null;
	#stops = /* @__PURE__ */ new Map();
	/** What a key does when the page reports a press on it. */
	#actions = /* @__PURE__ */ new Map();
	/** Why a replay didn't open, and until when it is said. */
	#problem = null;
	#region = null;
	#page = null;
	/** The render turn: a rebuild overtaken while the page rendered, a render that failed to settle, or a shutdown wires nothing. */
	#turns = new SceneRender(() => sceneOpen(this));
	#banner = null;
	#popups = {
		language: false,
		music: false
	};
	#lastReplace = 0;
	/** Device sync's chip above the footer links (`sync/sync-chip-watch.ts`), while the Title is open. */
	#sync = null;
	constructor() {
		super(SCENES.title);
	}
	create(data = {}) {
		leaveRoomAtTitle();
		releaseGameAddress();
		clearGameAddress();
		clearWatchAddress();
		this.#problem = null;
		this.#statusText = null;
		this.#region = null;
		this.#page = null;
		if (data.initialSeatDeckId) {
			const draft = withSeatOne(newGameDraft(), data.initialSeatDeckId);
			const seedDecks = data.initialSeatDeck && data.initialSeatDeck.id === data.initialSeatDeckId ? [data.initialSeatDeck] : [];
			goToScreen(this, SCENES.scenarioSelect, {
				draft,
				seedDecks
			});
			return;
		}
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		const feeds = new TitleFeeds(this, () => this.#rebuild(true));
		this.#turns.reopen();
		this.#feeds = feeds;
		feeds.reset();
		this.#starting = false;
		this.#rankUp = null;
		this.#popups = {
			language: false,
			music: false
		};
		this.#art = new TitleArtLayer(this);
		this.#glyphs = new ControlGlyphs(this, () => this.#rebuild(false));
		this.#mountPage();
		this.#sync = watchSyncChip((chip) => this.#rebuild(chip === null || !this.#stops.has("sync-now")));
		const stopWatching = watchTitleWorld(this, () => this.#rebuild(true), () => void feeds.refreshSaves());
		this.events.on(__webpack_exports__default.Scenes.Events.UPDATE, this.#tick, this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#turns.close();
			stopWatching();
			this.#sync?.stop();
			this.#sync = null;
			this.events.off(__webpack_exports__default.Scenes.Events.UPDATE, this.#tick, this);
			this.#glyphs?.dispose();
			this.#glyphs = null;
			this.#art = null;
			this.#region = null;
			this.#page = null;
			setChromeDrawnByDom(SCENES.title, false);
			setReportSlot(SCENES.title, null);
			setMusicSlot(SCENES.title, null);
		});
		this.#route = new FocusRoute(this, titleRouteOptions(this, {
			scroller: () => this.#page?.scroller ?? null,
			focusChanged: () => this.#rebuild(false),
			starting: () => this.#starting,
			gamesStop: () => [...this.#stops.keys()].find((key) => key.startsWith("game:")) ?? ["games-row", "remove-keep"].find((key) => this.#stops.has(key)),
			focusKey: (key) => this.#route?.focusKey(key),
			trophies: () => this.#actions.get("trophies")?.()
		}));
		setChromeDrawnByDom(SCENES.title, true);
		this.#art.choose();
		appSession().music?.playTitle();
		this.#checkRankUp();
		this.#rebuild(true);
		fadeScreenIn(this);
		holdScreenFor(this, this.#art.loaded());
		this.time.delayedCall(NEXT_ART_PRELOAD_MS, () => this.#art?.preloadNext());
		if (data.replayProblem) this.#replayProblem(t(data.replayProblem));
		const receive = takeReceiveLink();
		if (receive) this.scene.launch(SCENES.settings, { receive });
		const syncLink = takeSyncLink();
		if (syncLink) this.scene.launch(SCENES.settings, { syncLink });
		else if (!receive && !maybeShowRendererNotice(this)) maybeShowSyncSetupPrompt(this).then((asked) => maybeAskGlobalStats(this, asked));
		const unsubscribeProgress = onProgressRead(() => {
			if (!this.sys.isActive()) return;
			this.#checkRankUp();
			this.#rebuild(true);
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, unsubscribeProgress);
		holdScreenFor(this, refreshUnlocks().catch(() => false));
		holdScreenFor(this, feeds.refreshSaves());
		steamAdd();
		feeds.start();
		window.__mcTitleDemo = (patch) => {
			const { status, problem, ...rest } = patch;
			Object.assign(feeds, rest);
			if (status !== void 0) this.#statusText = status;
			if (problem !== void 0) this.#replayProblem(problem);
			this.#rebuild(true);
		};
	}
	/** Mounts the page once; its one event is a press on a control, by the control's focus stop key. */
	#mountPage() {
		const { width, height } = this.scale.gameSize;
		const { region, element } = mountElement(this, "mc-title-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#region = region;
		this.#page = element;
		region.onShown = () => this.#rebuild(true);
		element.addEventListener("mc-title", (event) => {
			if (event.detail.type === "press") this.#actions.get(event.detail.key)?.();
		});
		bindStopFocus(element, (key) => this.#route?.focusKey(key), { visibleOnly: true });
	}
	/** Every frame: the pop-ups' open state lights their buttons, and the icon row's slots follow where it is drawn. */
	#tick(time) {
		const language = this.scene.isActive(SCENES.languagePopup);
		const music = this.scene.isActive(SCENES.musicPlayer);
		if (language !== this.#popups.language || music !== this.#popups.music) {
			this.#popups = {
				language,
				music
			};
			this.#rebuild(false);
		}
		if (time - this.#lastReplace >= CHROME_REPLACE_MS) {
			this.#lastReplace = time;
			this.#placeChrome();
		}
	}
	/**
	* The Report and music buttons' slots are where the page drew them, so the chrome scenes (which paint nothing here)
	* keep the pop-ups, the focus route and the music player anchored to the buttons the player sees. The language and
	* theme slots follow from these two by the same measures the CSS row uses (`view/language-button.ts`).
	*/
	#placeChrome() {
		const rectOf = (key) => {
			const stop = this.#stops.get(key);
			if (!stop) return null;
			return typeof stop.rect === "function" ? stop.rect() : stop.rect;
		};
		const report = rectOf(CHROME_REPORT_STOP);
		const music = rectOf(CHROME_MUSIC_STOP);
		setReportSlot(SCENES.title, report);
		setMusicSlot(SCENES.title, music ?? (report ? musicSlotBeside(report) : null));
	}
	/**
	* The rank-up fanfare (docs/achievements.md): when the Title shows a higher rank than the last visit stored, the badge
	* turns red and reads "Rank up: <name>" for a few seconds, with the short Extras sting. The rank is remembered at once,
	* so a second check (after the refresh) or a redraw never repeats it.
	*/
	#checkRankUp() {
		if (earnedAchievementIds() === null) return;
		const result = rankUpAnnouncementOf(lastRankSeen(), lifetimeChampionPoints());
		rememberRankSeen(result.remember);
		if (!result.announce) return;
		this.#rankUp = result.text;
		appSession().music?.playEffect("extras-unlocked");
		this.time.delayedCall(RANK_UP_MS, () => {
			if (!this.sys.isActive()) return;
			this.#rankUp = null;
			this.#rebuild(false);
		});
	}
	/** Says why a replay didn't open, at the top of the screen, for a few seconds. */
	#replayProblem(text) {
		this.#problem = {
			text,
			until: this.time.now + REPLAY_PROBLEM_MS
		};
		this.#rebuild(false);
		this.time.delayedCall(REPLAY_PROBLEM_MS, () => {
			this.#problem = null;
			if (this.sys.isActive()) this.#rebuild(false);
		});
	}
	/** A game in progress, watched so far as a replay (#693) without resuming it; Exit comes back here. */
	async #watchSaved(save) {
		if (this.#starting) return;
		try {
			const host = await openReplay({
				kind: "stored",
				gameId: save.id
			});
			if (!this.sys.isActive()) return host.dispose();
			await introReplay(this, host, SCENES.title);
		} catch (cause) {
			if (this.sys.isActive()) this.#replayProblem(t(replayErrorKey(cause)));
		}
	}
	/** The phone's "In-progress games (N)" row: the list full screen, over this one. */
	#openGamesList() {
		const feeds = this.#feeds;
		if (!feeds || this.scene.isActive(SCENES.gamesList)) return;
		this.scene.launch(SCENES.gamesList, {
			from: this.scene.key,
			saves: feeds.listed(),
			onResume: (save) => void this.#resume(save),
			onWatch: (save) => void this.#watchSaved(save),
			onChanged: () => void feeds.refreshSaves()
		});
	}
	/**
	* Words the page from the current facts, and (with `wire`) hands the focus route its stops once the page has rendered.
	* A focus move, a pop-up opening or a rank-up redraws the words only: the parts, and so the stops, are the same.
	*/
	#rebuild(wire) {
		const page = this.#page;
		const feeds = this.#feeds;
		const glyphs = this.#glyphs;
		if (!page || !feeds || !glyphs || !this.sys.isActive()) return;
		const { width, height } = this.scale.gameSize;
		this.#banner = titleBannerFor(this, feeds, () => this.#rebuild(true));
		glyphs.reset();
		const { facts, gameIds, civilWarScenario } = titleFactsOf({
			width,
			height,
			feeds,
			glyphs,
			banner: this.#banner,
			starting: this.#starting,
			statusText: this.#statusText,
			problem: this.#problem && this.time.now < this.#problem.until ? this.#problem.text : null,
			rankUp: this.#rankUp,
			focused: this.#route?.focused ?? null,
			popups: this.#popups,
			sync: this.#sync?.chip() ?? null
		});
		page.mode = facts.mode;
		page.input = titlePageInputOf(facts);
		glyphs.settled();
		window.__mcContinuePlatform = facts.continue?.mark?.platform ?? null;
		if (!wire) return;
		this.#region?.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		this.#actions = titleActionsOf({
			scene: this,
			feeds,
			banner: this.#banner,
			leave: (scene, data) => goToScreen(this, scene, data),
			resume: (save) => void this.#resume(save),
			watch: (save) => void this.#watchSaved(save),
			openGamesList: () => this.#openGamesList(),
			rebuild: () => this.#rebuild(true),
			starting: () => this.#starting
		}, gameIds, civilWarScenario);
		this.#actions.set(SYNC_NOW_STOP, () => this.#sync?.syncNow());
		this.#turns.render(page, () => this.#wire(facts.mode === "wide", gameIds, civilWarScenario !== null, facts.promo !== "none"));
	}
	/** After a render: the route's stops (live rects, from the page's own `data-stop` parts), the chrome slots, the ground. */
	#wire(wide, gameIds, civilWar, onlinePanel) {
		const page = this.#page;
		const region = this.#region;
		const feeds = this.#feeds;
		if (!page || !region || !feeds) return;
		const stops = focusStopsOf(page, (target) => region.rectOf(target));
		const notice = stops.get("release-notice");
		if (notice) stops.set("release-notice", {
			...notice,
			rect: () => {
				const r = typeof notice.rect === "function" ? notice.rect() : notice.rect;
				return {
					x: r.x + NOTICE_RING_INSET,
					y: r.y + NOTICE_RING_INSET,
					width: r.width - 12,
					height: r.height - 12
				};
			}
		});
		this.#stops = stops;
		this.#route?.set([
			...stops.has("release-notice") ? ["release-notice"] : [],
			...titleMenuFocusOrder({
				continuable: feeds.continuable !== null,
				civilWar,
				quit: hasDesktopWindow(),
				discord: !wide,
				updateActions: this.#banner?.stops ?? [],
				gameIds: wide ? gameIds : [],
				removeConfirm: wide && feeds.removing !== null && gameIds.includes(feeds.removing),
				gamesRow: !wide && gameIds.length > 0,
				onlinePanel,
				syncNow: stops.has(SYNC_NOW_STOP)
			}),
			"rank-badge",
			...wide ? ["chrome:discord", "chrome:mod-store"] : [],
			CHROME_THEME_STOP,
			CHROME_LANGUAGE_STOP,
			CHROME_MUSIC_STOP,
			CHROME_REPORT_STOP
		], stops);
		this.#placeChrome();
		const { width, height } = this.scale.gameSize;
		const art = region.rectOf(page.artElement);
		this.#art?.draw(wide ? {
			x: art.x,
			y: 0,
			width: art.width,
			height
		} : {
			x: 0,
			y: 0,
			width,
			height
		}, !wide);
	}
	/** Continue on a saved game: a guided run asks first how to open it (`title-resume.ts`); an ordinary one opens at once. */
	async #resume(save) {
		if (this.#starting) return;
		await resumeSave(this, save, () => this.#resumePlain(save.id));
	}
	async #resumePlain(gameId) {
		if (this.#starting) return;
		this.#starting = true;
		this.#rebuild(false);
		const { store } = appSession();
		appSession().guidedRun = false;
		appSession().guidedRunKind = void 0;
		setGuideRunLevelOverride(null);
		await store.resume(gameId);
		if (store.state.status === "failed") {
			this.#starting = false;
			await this.#feeds?.refreshSaves();
			this.#statusText = store.state.error ?? "that game could not be resumed";
			this.#rebuild(false);
			return;
		}
		goToScreen(this, store.state.game?.step.phase === "setup" ? SCENES.setupDeal : SCENES.board);
	}
};
export { FEATURE_REQUEST_URL as a, newIssueUrl as c, screenshotTipOf as d, printedCodeOf as f, DISCORD_INVITE_URL as i, playLineOf as l, newGameDraft as n, issueReportFileName as o, printedCodesOfCard as p, DECK_REQUEST_URL as r, issueReportText as s, TitleScene as t, screenshotDeviceOf as u };
