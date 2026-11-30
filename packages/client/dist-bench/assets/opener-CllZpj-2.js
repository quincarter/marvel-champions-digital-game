import { a as issueVillainOf, n as choiceIssueNumberOf, r as currentNodeIdOf, t as awaitsIssuePick } from "./campaign-issue-pick-CS2gvvwT.js";
import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { a as issueStoryFor, c as storyFor, i as issueNumberOf, o as lineForRoster } from "./story-BYbBQe1z.js";
import { a as campaignFrame, c as drawPicture, d as speechBubble, f as villainPicture, i as campaignCoverPicture, l as heroPicture, n as artboardPicture, s as captionBox, t as artNote } from "./campaign-chrome-CWcGWpa0.js";
import { lt as CAMPAIGN_RECORDS, n as campaignService, t as appSession } from "./session-DZB5jeGQ.js";
import { S as typeRole, a as accent, b as surface, f as ink, s as dotGrid } from "./tokens-73oS1jOt.js";
import { n as PAGE_ART_ALPHA } from "./campaign-fade-color-CRhKLZyF.js";
import { a as resolveComicBeats, c as SpotlightAutoPan, d as drawComicReaderStep, i as prevComicBeat, o as visibleComicBeats, r as nextComicBeat, s as CinematicDriver, t as comicReaderViewOf } from "./comic-reader-model-DZTuBWNC.js";
import { l as textStyle, n as cssOf } from "./theme-Cwdm7LOU.js";
import { n as onTap } from "./tap-Dadqy6dX.js";
import { _ as label, d as dashedRect, n as McButton, p as fitText, v as paintDotGrid } from "./widgets-BW_6LTr4.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { t as bindExtraInput } from "./extra-input-DVu6WJ6l.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as createHints, r as skipHint, t as advanceHint } from "./pad-hints-BhO-DCf_.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/ui/campaign-pane.ts
/** The campaign's box art, or its final villain's where the box has none. */
function boxArtOf(campaignId) {
	const finale = CAMPAIGN_RECORDS[campaignId]?.scenarioIds.at(-1);
	return campaignCoverPicture(campaignId) ?? (finale ? villainPicture(finale) : null);
}
/**
* The box art faded across a whole campaign page, under everything drawn after it, unless `Settings.fadedCampaignArt`
* is off. Call it first, on the page's own ground. Pale enough for the page's ink text to stay readable, so a page
* needs no paper panels of its own (`view/campaign-fade-color.ts` proves the contrast). `onArtReady` is as for
* `drawCampaignPaneGround`.
*/
function drawCampaignPageArt(scene, campaignId, onArtReady) {
	if (!appSession().settings.fadedCampaignArt) return;
	const { width, height } = scene.scale.gameSize;
	drawPicture(scene, boxArtOf(campaignId), {
		x: 0,
		y: 0,
		width,
		height
	}, onArtReady, {
		focusY: .2,
		alpha: PAGE_ART_ALPHA
	});
}
// src/view/campaign-opener-model.ts
function panelViewOf(panel, index, revealed, rosterIdentityIds) {
	if (!revealed) return {
		index,
		revealed: false,
		isNext: false,
		art: null,
		caption: null,
		lines: [],
		sfx: null
	};
	const lines = panel.lines.map((line) => lineForRoster(line, rosterIdentityIds)).filter((line) => line !== null);
	return {
		index,
		revealed: true,
		isNext: false,
		art: panel.art,
		caption: panel.caption ?? null,
		lines,
		sfx: panel.sfx ?? null
	};
}
/**
* `revealedCount` is how many of `story.opener` panels are shown (1..panels.length, never 0 — the first panel is
* revealed on entry, matching the design's opening state).
*/
function openerViewOf(story, issueNumber, issueTotal, rosterIdentityIds, revealedCount) {
	const total = story.opener.length;
	const clamped = Math.max(1, Math.min(revealedCount, total));
	const panels = story.opener.map((panel, index) => panelViewOf(panel, index, index < clamped, rosterIdentityIds));
	const nextIndex = clamped < total ? clamped : -1;
	const withNext = panels.map((panel) => panel.index === nextIndex ? {
		...panel,
		isNext: true
	} : panel);
	const allRevealed = clamped >= total;
	return {
		issueLabel: `ISSUE #${issueNumber} OF ${issueTotal}`,
		title: story.title,
		panels: withNext,
		ctaLabel: allRevealed ? "SUIT UP ▸" : `TAP TO CONTINUE ${clamped}/${total}`,
		allRevealed
	};
}
// src/scenes/campaign/opener.ts
/**
* C03 — the issue opener: a header (issue number, the issue's Bangers title, "SKIP ▸▸"), three tap-through comic
* panels (stacked on phone), and a bottom CTA that reveals the next panel or, once every panel is up, leaves for
* the Briefing. All copy is `campaign/story.ts`'s (`issueStoryFor`); this scene only sequences the reveal
* (`view/campaign-opener-model.ts`) and draws what it returns.
*
* A box told as full comic pages (`CampaignStory.pages` set, GMW today) instead uses the page-based comic reader
* (`ui/comic-reader.ts` over `view/comic-reader-model.ts`) for any issue that names `comicBeats` — detected from the
* story's own data, never `campaignId`, so a later page-based box picks this up for free. An issue with no
* `comicBeats` (every MC10 issue, and any GMW issue not yet given a page split) keeps the three-panel opener below
* untouched.
*
* Two entries (`routes.ts`'s `CampaignOpenerData`):
*  - The run's own issue (`data.nodeId` absent): a composed attempt's node, else `record.position.nextNodeId`
*    (`currentNodeIdOf`). Skip/finish go to Briefing.
*  - A reread of a finished issue (`data.nodeId` + `data.returnTo`, Run's "Reread issue #2"): the same panels, then
*    back to `returnTo` instead of Briefing — nothing here needs to know it's a reread beyond that one branch.
*  - A read from Extras (`data.campaignId` + `data.nodeId` + `data.returnTo`, no `runId`): the same panels with no run
*    behind them, so the box's own cast (`CampaignStory.castIdentityIds`) stands in for the roster and the issue is
*    numbered by its place in the story.
*/
/**
* The floor every text-wrap width is clamped to before it reaches Phaser. `Text.setWordWrapWidth` (and the
* `wordWrap.width` option `captionBox`/`speechBubble` pass through to it) throws "wordWrapWidth < a single
* character" once the number reaches zero or goes negative — found resizing the browser window with this screen
* open, where a resize event can land mid-transition with a panel rect narrower than its own padding for one frame.
*/
var MIN_WRAP_WIDTH = 40;
var CampaignOpenerScene = class extends __webpack_exports__default.Scene {
	#data;
	/** What the panels are read against: the run's box and roster, or (read from Extras) the box's own cast. */
	#reading = null;
	/** The run's next issue, when this is a run's opener rather than a reread. */
	#nextNodeId = null;
	#story = null;
	#issueNumber = 1;
	#issueTotal = 1;
	#revealed = 1;
	/** Set only when the story is page-based and this issue names `comicBeats` — see the class doc comment. */
	#comicSteps = [];
	#comicCurrent = 0;
	/**
	* The guided view's own camera pan (a lettered page, `art/README.md`'s "guided view" over MC10's official
	* pages): the panel it's panning *from* and how far along, while a tween is in flight. `null` once the tween
	* finishes (or under reduced motion, where a step never tweens at all) — `#drawComicReader` then draws the
	* current panel at rest. Ignored entirely for an unlettered page (GMW's own reader is unaffected).
	*/
	#panTweenFrom = null;
	#panTweenProgress = 1;
	#panTween = null;
	/** The spotlight (unlettered) reader's own within-beat pan — see `ui/comic-reader.ts`'s `SpotlightAutoPan`. */
	#spotPan = null;
	/** A cinematic page's own continuous camera (`ComicPage.cinematic`, MTS) — see `ui/comic-reader.ts`'s
	* `CinematicDriver`. Always constructed (cheap, idle) so `#advanceComic`/`#backComic` can check
	* `isSettling()` regardless of whether the current page is cinematic. */
	#cinematic = new CinematicDriver(() => this.#draw());
	#buttons = [];
	#route = null;
	#hints = null;
	/** One stable callback for the page art's load (`ui/campaign-pane.ts`), so repeat waiters fold into one. */
	#redrawArt = () => {
		if (this.sys.isActive()) this.#draw();
	};
	constructor() {
		super(SCENES.campaignOpener);
	}
	init(data) {
		this.#data = data;
		this.#route = null;
		this.#reading = null;
		this.#nextNodeId = null;
		this.#story = null;
		this.#revealed = 1;
		this.#comicSteps = [];
		this.#comicCurrent = 0;
		this.#panTweenFrom = null;
		this.#panTweenProgress = 1;
		this.#panTween = null;
	}
	create() {
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.scale.on("resize", this.#draw, this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => this.scale.off("resize", this.#draw, this));
		this.#hints = createHints(this);
		const onArrow = (event) => {
			if (this.#comicSteps.length === 0) return;
			if (event.key === "ArrowRight") {
				event.preventDefault();
				this.#advanceComic();
			} else if (event.key === "ArrowLeft") {
				event.preventDefault();
				this.#backComic();
			}
		};
		this.input.keyboard?.on("keydown", onArrow);
		bindExtraInput(this, { intents: {
			right: () => {
				if (this.#comicSteps.length > 0) this.#advanceComic();
			},
			left: () => {
				if (this.#comicSteps.length > 0) this.#backComic();
			}
		} });
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off("keydown", onArrow));
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => this.#panTween?.stop());
		this.#spotPan = new SpotlightAutoPan(this, () => this.#draw());
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => this.#spotPan?.destroy());
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => this.#cinematic.destroy());
		this.#load();
		fadeScreenIn(this);
	}
	async #load() {
		if (this.#data.runId === void 0) {
			this.events.once(__webpack_exports__default.Scenes.Events.CREATE, () => this.#loadFromStory());
			return;
		}
		const service = campaignService();
		const record = await service.load(this.#data.runId);
		if (!this.sys.isActive()) return;
		if (!record) {
			goToScreen(this, SCENES.campaignSaga);
			return;
		}
		if (this.#data.finale) {
			this.#reading = {
				campaignId: record.campaignId,
				rosterIds: record.seats.map((seat) => seat.identityCardId)
			};
			this.#startFinaleReading();
			return;
		}
		const nodeId = this.#data.nodeId ?? currentNodeIdOf(record);
		if (!nodeId) {
			const choosing = awaitsIssuePick(service.definitionFor(record), record);
			goToScreen(this, choosing ? SCENES.campaignBriefing : SCENES.campaignDossier, { runId: record.id });
			return;
		}
		this.#reading = {
			campaignId: record.campaignId,
			rosterIds: record.seats.map((seat) => seat.identityCardId)
		};
		this.#nextNodeId = currentNodeIdOf(record);
		const definition = service.definitionFor(record);
		this.#startReading(nodeId, definition.graph.nodes.map((node) => node.id), definition.graph.kind === "choice" ? choiceIssueNumberOf(record, nodeId) : void 0, issueVillainOf(record, nodeId));
	}
	/** Extras' read: no run, so the story itself numbers the issue and its own cast is the roster. */
	#loadFromStory() {
		const campaignId = this.#data.campaignId;
		const story = campaignId ? storyFor(campaignId) : void 0;
		if (!campaignId || !story || !this.#data.nodeId) {
			this.#leave();
			return;
		}
		this.#reading = {
			campaignId,
			rosterIds: story.castIdentityIds
		};
		this.#startReading(this.#data.nodeId, story.issues.map((issue) => issue.nodeId));
	}
	/** The box's finale page, read beat by beat: a stand-in issue carries the finale's headline and beats. */
	#startFinaleReading() {
		const campaignId = this.#reading.campaignId;
		const story = storyFor(campaignId);
		const beats = story?.finale.comicBeats;
		if (!story || !story.pages || !beats || beats.length === 0) {
			this.#leave();
			return;
		}
		this.#story = {
			nodeId: "finale",
			title: story.finale.headline,
			villain: "",
			blurb: "",
			recap: "",
			opener: [],
			comicBeats: beats,
			stageLines: {},
			briefing: {
				speaker: { kind: "narrator" },
				text: ""
			},
			rewindTaunt: "",
			teaser: ""
		};
		this.#issueNumber = story.issues.length;
		this.#issueTotal = story.issues.length;
		this.#comicSteps = resolveComicBeats(story.pages, beats);
		this.#comicCurrent = 0;
		this.#cinematic.reset();
		this.#draw();
	}
	/** `villain`: the one the run's log names for this issue, for a conditional comic (`IssueStory.comicFor`). */
	#startReading(nodeId, nodeIds, issueNumber, villain = null) {
		const campaignId = this.#reading.campaignId;
		this.#story = issueStoryFor(campaignId, nodeId);
		if (!this.#story) {
			this.#leave();
			return;
		}
		this.#issueNumber = issueNumber ?? issueNumberOf(nodeIds, nodeId);
		this.#issueTotal = nodeIds.length;
		const pages = storyFor(campaignId)?.pages;
		const beats = this.#story.comicFor?.(villain) ?? this.#story.comicBeats;
		this.#comicSteps = beats && pages ? resolveComicBeats(pages, beats) : [];
		appSession().music?.playVillainTheme(nodeId);
		this.#comicCurrent = 0;
		this.#panTween?.stop();
		this.#panTween = null;
		this.#panTweenFrom = null;
		this.#panTweenProgress = 1;
		this.#cinematic.reset();
		this.#draw();
	}
	#nodeId() {
		return this.#data.nodeId ?? this.#nextNodeId;
	}
	/** Skip, the last panel's CTA, or the auto-advance — always the same place: onward to Briefing or back to a reread's `returnTo`. */
	#leave() {
		this.scale.off("resize", this.#draw, this);
		const returnTo = this.#data.returnTo;
		if (returnTo) goToScreen(this, returnTo.key, returnTo.data);
		else if (this.#data.runId !== void 0) goToScreen(this, SCENES.campaignBriefing, { runId: this.#data.runId });
		else goToScreen(this, SCENES.title);
	}
	#reveal() {
		const total = this.#story?.opener.length ?? 1;
		if (this.#revealed >= total) {
			this.#leave();
			return;
		}
		this.#revealed += 1;
		this.#draw();
	}
	/**
	* The comic reader's own "NEXT ▸" / tap-anywhere / "→" action: advance a beat, or leave on the last one. A
	* cinematic page's own settle/crossfade (`ui/comic-reader.ts`'s `CinematicDriver`) never blocks this — a tap that
	* lands while the camera is still moving between two panels (or two pages) jumps that move straight to its own
	* end instead of queuing a beat change on top of it; the beat itself only advances on the *next* tap, once the
	* camera has somewhere to actually settle. The within-beat reveal pan (`isSettling()` doesn't count it) never
	* blocks either way — advancing mid-reveal just starts the next beat's own settle from wherever it had gotten to.
	*/
	#advanceComic() {
		if (this.#cinematic.isSettling()) {
			this.#cinematic.skipAhead();
			this.#draw();
			return;
		}
		const steps = this.#visibleSteps();
		const total = steps.length;
		if (this.#comicCurrent >= total - 1) {
			this.#leave();
			return;
		}
		const fromPanel = steps[this.#comicCurrent]?.beat.panel ?? null;
		const fromPage = steps[this.#comicCurrent]?.page.file ?? null;
		this.#comicCurrent = nextComicBeat(this.#comicCurrent, total);
		this.#startPanTween(fromPanel, fromPage);
	}
	/** "◂ BACK" / "←": one beat back, clamped at the first — never leaves the screen. Same "skip the move, don't
	* queue one on top of it" door as `#advanceComic`. */
	#backComic() {
		if (this.#cinematic.isSettling()) {
			this.#cinematic.skipAhead();
			this.#draw();
			return;
		}
		const steps = this.#visibleSteps();
		const fromPanel = steps[this.#comicCurrent]?.beat.panel ?? null;
		const fromPage = steps[this.#comicCurrent]?.page.file ?? null;
		this.#comicCurrent = prevComicBeat(this.#comicCurrent);
		this.#startPanTween(fromPanel, fromPage);
	}
	/**
	* The steps this run's own reading area can actually show right now (`view/comic-reader-model.ts`'s
	* `visibleComicBeats` — drops a `wideOnly` beat, a closing "pull back to the whole page" beat say, on a true
	* phone's own narrow reading area). Recomputed from `#comicSteps`' full list against the *current*
	* `isPhoneWidth` every time it's asked for, rather than cached alongside it, so resizing across the phone
	* breakpoint mid-read (or a reread on a different device) always reflects the reading area actually on screen.
	*/
	#visibleSteps() {
		const { phone } = campaignFrame(this);
		return visibleComicBeats(this.#comicSteps, !phone);
	}
	/**
	* Starts (or skips) the guided view's camera pan from the panel just left to the one now current. Only a
	* lettered page tweens at all — an unlettered page's reader (GMW) always draws at rest, matching its own
	* behavior before this existed. Under reduced motion the step is instant (no tween, one redraw at the new
	* panel) rather than a fast version of the same animation.
	*/
	#startPanTween(fromPanel, fromPage) {
		this.#panTween?.stop();
		this.#panTween = null;
		const step = this.#visibleSteps()[this.#comicCurrent];
		const lettered = step?.page.lettered === true;
		const samePage = fromPage !== null && fromPage === step?.page.file;
		if (!lettered || !samePage || !fromPanel || appSession().settings.reducedMotion) {
			this.#panTweenFrom = null;
			this.#panTweenProgress = 1;
			this.#draw();
			return;
		}
		this.#panTweenFrom = fromPanel;
		this.#panTweenProgress = 0;
		const state = { t: 0 };
		this.#panTween = this.tweens.add({
			targets: state,
			t: 1,
			duration: 450,
			ease: "Sine.easeInOut",
			onUpdate: () => {
				this.#panTweenProgress = state.t;
				this.#draw();
			},
			onComplete: () => {
				this.#panTweenFrom = null;
				this.#panTween = null;
				this.#draw();
			}
		});
		this.#draw();
	}
	#draw() {
		if (!this.sys.isActive()) return;
		const reading = this.#reading;
		const story = this.#story;
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		this.#hints?.reset();
		destroyChildren(this);
		if (!reading || !story) return;
		const { width, height, phone } = campaignFrame(this);
		const rosterIds = reading.rosterIds;
		if (this.#comicSteps.length > 0) {
			this.#drawComicReader(reading.campaignId, width, height, phone, rosterIds);
			return;
		}
		const view = openerViewOf(story, this.#issueNumber, this.#issueTotal, rosterIds, this.#revealed);
		this.add.rectangle(0, 0, width, height, surface.paper.hex).setOrigin(0, 0);
		drawCampaignPageArt(this, reading.campaignId, this.#redrawArt);
		const headerPad = phone ? 16 : 24;
		const stops = /* @__PURE__ */ new Map();
		const skipRect = {
			x: width - headerPad - (phone ? 78 : 96),
			y: 14,
			width: phone ? 78 : 96,
			height: 30
		};
		const skipButton = new McButton(this, {
			kind: "secondary",
			label: "SKIP ▸▸",
			type: typeRole.label,
			rect: skipRect,
			onClick: () => this.#leave()
		});
		this.#buttons.push(skipButton);
		skipHint(this.#hints, skipButton, "paper");
		stops.set("skip", {
			rect: skipRect,
			activate: () => this.#leave()
		});
		label(this, headerPad, 14, view.issueLabel, typeRole.label, surface.ink.hex, ink.label);
		const title = this.add.text(headerPad, 26, view.title.toUpperCase(), textStyle({
			...typeRole.barTitle,
			size: phone ? 26 : 36
		}, surface.ink.hex)).setOrigin(0, 0);
		fitText(title, skipRect.x - headerPad - 12, phone ? 26 : 36);
		const headerBottom = Math.max(26 + title.height, 60) + 12;
		const actionBarHeight = phone ? 68 : 88;
		const panelsTop = headerBottom;
		const panelsBottom = height - actionBarHeight;
		const panelsRect = {
			x: 0,
			y: panelsTop,
			width,
			height: Math.max(0, panelsBottom - panelsTop)
		};
		if (phone) this.#drawPanelsStacked(panelsRect, view.panels, headerPad, stops);
		else this.#drawPanelsRow(panelsRect, view.panels, headerPad, stops);
		this.add.rectangle(0, height - actionBarHeight, width, actionBarHeight, surface.ink.hex).setOrigin(0, 0);
		const ctaPad = phone ? 12 : 16;
		const ctaRect = {
			x: phone ? ctaPad : width - ctaPad - 425,
			y: height - actionBarHeight + (actionBarHeight - 62) / 2,
			width: phone ? width - ctaPad * 2 : Math.min(425, width - ctaPad * 2),
			height: 62
		};
		const ctaButton = new McButton(this, {
			kind: view.allRevealed ? "primary" : "onInk",
			label: view.ctaLabel,
			type: typeRole.barTitle,
			rect: ctaRect,
			onClick: () => this.#reveal()
		});
		this.#buttons.push(ctaButton);
		advanceHint(this.#hints, ctaButton, "ink");
		stops.set("cta", {
			rect: ctaRect,
			activate: () => this.#reveal()
		});
		const tapZone = this.add.zone(0, 0, width, height - actionBarHeight).setOrigin(0, 0).setInteractive();
		onTap(tapZone, () => this.#reveal(), "opener:page");
		this.children.sendToBack(tapZone);
		this.#route = this.#route ?? this.#newRoute();
		this.#route.set(["skip", "cta"], stops);
	}
	/**
	* B, Start and View all leave the page (the comic reader's SKIP), as on a scenario's one-shot comic; A with nothing
	* focused takes the screen's main button (reveal the next panel, turn the page).
	*/
	#newRoute() {
		return new FocusRoute(this, {
			onCancel: () => this.#leave(),
			onPause: () => this.#leave(),
			onView: () => this.#leave(),
			primary: () => this.#comicSteps.length > 0 ? "next" : "cta"
		});
	}
	#drawPanelsRow(rect, panels, gap, stops) {
		const weights = [
			1,
			1.5,
			1.15
		];
		const total = weights.reduce((sum, w) => sum + w, 0);
		const innerGap = gap * .6;
		const usable = rect.width - gap * 2 - innerGap * (panels.length - 1);
		let x = rect.x + gap;
		panels.forEach((panel, index) => {
			const w = usable * (weights[index] ?? 1) / total;
			this.#drawPanel(panel, {
				x,
				y: rect.y,
				width: w,
				height: rect.height
			}, stops);
			x += w + innerGap;
		});
	}
	#drawPanelsStacked(rect, panels, gap, stops) {
		const innerGap = 12;
		const panelHeight = Math.max(120, (rect.height - gap - innerGap * (panels.length - 1)) / panels.length);
		let y = rect.y;
		panels.forEach((panel) => {
			this.#drawPanel(panel, {
				x: gap,
				y,
				width: rect.width - gap * 2,
				height: panelHeight
			}, stops);
			y += panelHeight + innerGap;
		});
	}
	/**
	* The page-based comic reader (`ui/comic-reader.ts`): ink header with the issue title and "PAGE N · PANEL M ·
	* BEAT X OF Y", the current page spot-lit panel by panel, a beat-progress dot row, and an ink action bar with
	* "◂ BACK" (once past the first beat) and the reader's own "NEXT ▸"/"SUIT UP ▸" CTA.
	*/
	#drawComicReader(campaignId, width, height, phone, rosterIds) {
		const story = this.#story;
		const steps = visibleComicBeats(this.#comicSteps, !phone);
		const view = comicReaderViewOf(steps, this.#comicCurrent, rosterIds);
		const stops = /* @__PURE__ */ new Map();
		this.add.rectangle(0, 0, width, height, surface.ink.hex).setOrigin(0, 0);
		if (!this.#data.finale) drawCampaignPageArt(this, campaignId, this.#redrawArt);
		const headerPad = phone ? 16 : 24;
		const skipRect = {
			x: width - headerPad - (phone ? 78 : 96),
			y: 14,
			width: phone ? 78 : 96,
			height: 30
		};
		const skipButton = new McButton(this, {
			kind: "onInk",
			label: "SKIP ▸▸",
			type: typeRole.label,
			rect: skipRect,
			onClick: () => this.#leave()
		});
		this.#buttons.push(skipButton);
		skipHint(this.#hints, skipButton, "ink");
		stops.set("skip", {
			rect: skipRect,
			activate: () => this.#leave()
		});
		label(this, headerPad, 14, this.#data.finale ? "FINALE" : `ISSUE #${this.#issueNumber} OF ${this.#issueTotal}`, typeRole.label, surface.paper.hex, ink.label);
		const title = this.add.text(headerPad, 26, story.title.toUpperCase(), textStyle({
			...typeRole.barTitle,
			size: phone ? 22 : 30
		}, surface.paper.hex)).setOrigin(0, 0);
		fitText(title, skipRect.x - headerPad - 12, phone ? 22 : 30);
		const counter = this.add.text(headerPad, 26 + title.height + 4, `${view.step.pageLabel} · ${view.step.beatLabel}${view.step.credit ? `
${view.step.credit}` : ""}`, textStyle(typeRole.label, surface.paper.hex, ink.secondary)).setOrigin(0, 0).setLetterSpacing(1);
		const headerBottom = Math.max(counter.y + counter.height, 60) + 12;
		const actionBarHeight = phone ? 68 : 88;
		const dotsHeight = 22;
		const readingBottom = height - actionBarHeight - dotsHeight;
		const readingRect = {
			x: 0,
			y: headerBottom,
			width,
			height: Math.max(0, readingBottom - headerBottom)
		};
		const tween = this.#panTweenFrom ? {
			fromPanel: this.#panTweenFrom,
			progress: this.#panTweenProgress
		} : void 0;
		const reducedMotion = appSession().settings.reducedMotion;
		const spotPan = this.#spotPan?.progressFor(view.step, {
			width: readingRect.width,
			height: readingRect.height
		}, reducedMotion);
		const cinematic = {
			driver: this.#cinematic,
			reducedMotion
		};
		drawComicReaderStep(this, readingRect, campaignId, view.step, () => this.#draw(), tween, spotPan, cinematic);
		this.#drawBeatDots(width, height - actionBarHeight - dotsHeight / 2, steps.length);
		this.add.rectangle(0, height - actionBarHeight, width, actionBarHeight, surface.ink.hex).setOrigin(0, 0);
		const ctaPad = phone ? 12 : 16;
		const barY = height - actionBarHeight;
		const ctaHeight = 62;
		const ctaY = barY + (actionBarHeight - ctaHeight) / 2;
		const hasBack = !view.isFirst;
		const backWidth = hasBack ? phone ? 64 : 110 : 0;
		const backGap = hasBack ? 10 : 0;
		const ctaRect = phone ? {
			x: ctaPad + backWidth + backGap,
			y: ctaY,
			width: width - ctaPad * 2 - backWidth - backGap,
			height: ctaHeight
		} : {
			x: width - ctaPad - Math.min(425, width - ctaPad * 2 - backWidth - backGap),
			y: ctaY,
			width: Math.min(425, width - ctaPad * 2 - backWidth - backGap),
			height: ctaHeight
		};
		const nextButton = new McButton(this, {
			kind: "primary",
			label: this.#data.finale && view.isLast ? "DONE ▸" : view.ctaLabel,
			type: typeRole.barTitle,
			rect: ctaRect,
			onClick: () => this.#advanceComic()
		});
		this.#buttons.push(nextButton);
		advanceHint(this.#hints, nextButton, "ink");
		stops.set("next", {
			rect: ctaRect,
			activate: () => this.#advanceComic()
		});
		if (hasBack) {
			const backRect = {
				x: ctaPad,
				y: ctaY,
				width: backWidth,
				height: ctaHeight
			};
			this.#buttons.push(new McButton(this, {
				kind: "onInk",
				label: "◂ BACK",
				type: typeRole.label,
				rect: backRect,
				onClick: () => this.#backComic()
			}));
			stops.set("back", {
				rect: backRect,
				activate: () => this.#backComic()
			});
		}
		const tapZone = this.add.zone(0, 0, width, height - actionBarHeight).setOrigin(0, 0).setInteractive();
		onTap(tapZone, () => this.#advanceComic(), "opener:comic-page");
		this.children.sendToBack(tapZone);
		this.#route = this.#route ?? this.#newRoute();
		this.#route.set(hasBack ? [
			"back",
			"next",
			"skip"
		] : ["next", "skip"], stops);
	}
	/** The beat-progress dot row between the page and the action bar — current beat lit, the rest dim. `total` is
	* the current reading area's own visible step count (`visibleComicBeats`), not the story's full list. */
	#drawBeatDots(width, y, total) {
		if (total <= 1) return;
		const dotSize = 8;
		const totalWidth = total * dotSize + (total - 1) * 10;
		let x = width / 2 - totalWidth / 2 + dotSize / 2;
		for (let index = 0; index < total; index += 1) {
			const active = index === this.#comicCurrent;
			this.add.circle(x, y, dotSize / 2, active ? accent.heroRed.hex : surface.paper.hex, active ? 1 : .3);
			x += 18;
		}
	}
	#drawPanel(panel, rect, stops) {
		const g = this.add.graphics();
		if (!panel.revealed) {
			g.fillStyle(surface.paper.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
			paintDotGrid(this, rect, "paper", dotGrid.onPaper);
			dashedRect(g, rect, 2);
			const hintText = panel.isNext ? "TAP ▸" : "…";
			this.add.text(rect.x + rect.width / 2, rect.y + rect.height / 2, hintText, textStyle(typeRole.label, surface.ink.hex, panel.isNext ? ink.secondary : ink.meta)).setOrigin(.5).setFontSize(16);
			if (panel.isNext) {
				const zone = this.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0).setInteractive();
				onTap(zone, () => this.#reveal(), `opener:panel:${panel.index}`);
				stops.set(`panel:${panel.index}`, {
					rect,
					activate: () => this.#reveal()
				});
			}
			return;
		}
		g.fillStyle(surface.parchment.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
		g.lineStyle(3, surface.ink.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
		const textWidth = Math.max(MIN_WRAP_WIDTH, rect.width - 20);
		let y = rect.y + 10;
		if (panel.caption) {
			const { rect: capRect } = captionBox(this, rect.x + 10, y, Math.max(MIN_WRAP_WIDTH, textWidth - 10), panel.caption);
			y = capRect.y + capRect.height + 10;
		}
		const fillsPanel = panel.art?.kind === "villain" || panel.art?.kind === "hero" || panel.art?.kind === "artboard" && this.#artboard(panel.art.name) !== null;
		const artBottom = fillsPanel ? rect.y + rect.height - 10 : Math.max(y, rect.y + rect.height * (panel.lines.length > 0 ? .55 : .75));
		const artRect = {
			x: rect.x + 10,
			y,
			width: Math.max(0, rect.width - 20),
			height: Math.max(0, artBottom - y)
		};
		if (panel.art && artRect.height > 20 && artRect.width > 20) this.#drawArt(panel, artRect);
		if (fillsPanel && panel.lines.length > 0) {
			const overlapWidth = Math.max(MIN_WRAP_WIDTH, textWidth * .75);
			let bottom = rect.y + rect.height - 14;
			for (const line of [...panel.lines].reverse()) {
				const speaker = line.speaker.kind === "hero" || line.speaker.kind === "npc" ? line.speaker.name : void 0;
				const options = {
					...speaker ? { speaker } : {},
					tail: "none",
					size: 14
				};
				const probe = speechBubble(this, -1e4, -1e4, overlapWidth, line.text, options);
				const bubbleHeight = probe.rect.height;
				for (const object of probe.objects) object.destroy();
				const bubbleY = bottom - bubbleHeight;
				speechBubble(this, rect.x + rect.width - 10 - overlapWidth, bubbleY, overlapWidth, line.text, options);
				bottom = bubbleY - 8;
			}
		} else {
			let lineY = artBottom + 10;
			for (const line of panel.lines) {
				if (lineY > rect.y + rect.height - 24) break;
				const speaker = line.speaker.kind === "hero" || line.speaker.kind === "npc" ? line.speaker.name : void 0;
				const { rect: bubbleRect } = speechBubble(this, rect.x + 10, lineY, textWidth, line.text, {
					...speaker ? { speaker } : {},
					tail: "none",
					size: 12
				});
				lineY = bubbleRect.y + bubbleRect.height + 8;
			}
		}
		if (panel.sfx) this.add.text(rect.x + rect.width - 12, rect.y + 12, panel.sfx, textStyle({
			...typeRole.barTitle,
			size: 22
		}, accent.heroRed.hex)).setOrigin(1, 0).setAngle(-6);
	}
	#artboard(name) {
		return this.#reading ? artboardPicture(this.#reading.campaignId, name) : null;
	}
	#drawArt(panel, rect) {
		const art = panel.art;
		if (!art) return;
		if (art.kind === "note") {
			artNote(this, rect, art.text);
			return;
		}
		if (!this.#reading) return;
		if (art.kind === "artboard") {
			if (!drawPicture(this, this.#artboard(art.name), rect, () => this.#draw(), {
				focusY: art.focusY ?? .4,
				...art.focusX === void 0 ? {} : { focusX: art.focusX }
			})) artNote(this, rect, art.text);
			return;
		}
		if (art.kind === "villain") {
			const scenarioId = this.#nodeId() ?? "";
			const picture = villainPicture(scenarioId);
			if (!drawPicture(this, picture, rect, () => this.#draw(), { focusY: .3 })) artNote(this, rect, `Panel art: ${this.#story?.villain ?? "villain"}`);
		} else {
			const picture = heroPicture(art.identityId);
			if (!drawPicture(this, picture, rect, () => this.#draw(), { focusY: .15 })) artNote(this, rect, "Panel art: hero");
		}
	}
};
export { CampaignOpenerScene };
