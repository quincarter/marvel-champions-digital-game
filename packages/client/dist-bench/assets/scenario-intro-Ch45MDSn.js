import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { c as campaignRulebookPageFor, i as CAMPAIGN_ART } from "./hero-art-B0d4E6cL.js";
import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { n as introArtFor, t as ART_CATALOG } from "./scenario-art-C13ueZXn.js";
import { t as scenarioIntroFor } from "./scenario-intros-BwO-Peld.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { S as typeRole, b as surface, f as ink } from "./tokens-73oS1jOt.js";
import { a as campaignFrame } from "./campaign-chrome-CWcGWpa0.js";
import { a as resolveComicBeats, i as prevComicBeat, l as drawComicLettering, n as introCtaLabelOf, r as nextComicBeat, t as comicReaderViewOf, u as drawComicReaderPicture } from "./comic-reader-model-DZTuBWNC.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { t as GlyphHints } from "./glyph-hints-EN0xHyr5.js";
import { n as onTap } from "./tap-Dadqy6dX.js";
import { l as textStyle, n as cssOf } from "./theme-Cwdm7LOU.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { _ as label, n as McButton, p as fitText } from "./widgets-BW_6LTr4.js";
import { t as bindExtraInput } from "./extra-input-DVu6WJ6l.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/scenario-intro.ts
/**
* A one-off scenario's intro (`campaign/scenario-intros.ts`): its artboard read beat by beat — the camera pans and
* zooms from one crop to the next, then the reader's own caption, SFX and speech bubbles letter the beat — before
* the deal. The same guided comic reader a campaign issue opens on (`ui/comic-reader.ts`), without a run behind it.
*
* Reached from Table setup once the game has started, so leaving (the last beat's "SUIT UP ▸", SKIP, or Escape)
* goes wherever that screen would have: the deal & mulligan while the game is still in setup, else the Board.
*/
/** Slower than a campaign page's 450 ms: one picture, so each move is a camera move and should read as one. */
var PAN_MS = 700;
var ScenarioIntroScene = class extends __webpack_exports__default.Scene {
	#intro = null;
	#steps = [];
	#current = 0;
	#panFrom = null;
	#panProgress = 1;
	#panTween = null;
	#buttons = [];
	#route = null;
	constructor() {
		super(SCENES.scenarioIntro);
	}
	init(data) {
		this.#intro = scenarioIntroFor(data.scenarioId);
		const page = this.#intro?.page;
		this.#steps = page ? resolveComicBeats([page], page.beats.map((_, beatIndex) => ({
			page: page.file,
			beatIndex
		}))) : [];
		this.#current = 0;
		this.#panFrom = null;
		this.#panProgress = 1;
		this.#panTween = null;
		this.#route = null;
	}
	/** The Start glyph on SKIP, for a pad or keyboard. */
	#hints = null;
	create() {
		if (!this.#intro || this.#steps.length === 0) {
			this.#leave();
			return;
		}
		this.cameras.main.setBackgroundColor(cssOf(surface.ink.hex));
		appSession().music?.playVillainTheme(this.#intro.scenarioId);
		this.scale.on("resize", this.#draw, this);
		this.#hints = new GlyphHints(this);
		const onArrow = (event) => {
			if (event.key === "ArrowRight") {
				event.preventDefault();
				this.#advance();
			} else if (event.key === "ArrowLeft") {
				event.preventDefault();
				this.#back();
			}
		};
		this.input.keyboard?.on("keydown", onArrow);
		bindExtraInput(this, { intents: {
			right: () => {
				this.#advance();
			},
			left: () => {
				this.#back();
			}
		} });
		const unsubscribeLanguage = onLanguageChange(() => {
			if (this.sys.isActive()) this.#draw();
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			unsubscribeLanguage();
			this.scale.off("resize", this.#draw, this);
			this.input.keyboard?.off("keydown", onArrow);
			this.#panTween?.stop();
			this.#hints?.dispose();
			this.#hints = null;
		});
		this.events.once(__webpack_exports__default.Scenes.Events.CREATE, () => this.#draw());
		fadeScreenIn(this);
	}
	/** Where Table setup would have gone: the deal while the game is still in setup, else the Board. */
	#leave() {
		this.scale.off("resize", this.#draw, this);
		const phase = appSession().store.state.game?.step.phase;
		goToScreen(this, phase === "setup" ? SCENES.setupDeal : SCENES.board);
	}
	#advance() {
		if (this.#current >= this.#steps.length - 1) {
			this.#leave();
			return;
		}
		const from = this.#steps[this.#current].beat.panel;
		this.#current = nextComicBeat(this.#current, this.#steps.length);
		this.#pan(from);
	}
	#back() {
		if (this.#current === 0) return;
		const from = this.#steps[this.#current].beat.panel;
		this.#current = prevComicBeat(this.#current);
		this.#pan(from);
	}
	/** Pans the camera from `from` to the current beat's crop; instant under reduced motion. */
	#pan(from) {
		this.#panTween?.stop();
		this.#panTween = null;
		if (appSession().settings.reducedMotion) {
			this.#panFrom = null;
			this.#panProgress = 1;
			this.#draw();
			return;
		}
		this.#panFrom = from;
		this.#panProgress = 0;
		const state = { t: 0 };
		this.#panTween = this.tweens.add({
			targets: state,
			t: 1,
			duration: PAN_MS,
			ease: "Sine.easeInOut",
			onUpdate: () => {
				this.#panProgress = state.t;
				this.#draw();
			},
			onComplete: () => {
				this.#panFrom = null;
				this.#panTween = null;
				this.#draw();
			}
		});
		this.#draw();
	}
	#draw() {
		if (!this.sys.isActive()) return;
		const intro = this.#intro;
		if (!intro) return;
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		destroyChildren(this);
		this.#hints?.reset();
		const { width, height, phone } = campaignFrame(this);
		const { game } = appSession().store.state;
		const rosterIds = game?.players.map((player) => game.instances[player.identity.instanceId]?.cardId ?? "") ?? [];
		const view = comicReaderViewOf(this.#steps, this.#current, rosterIds);
		const stops = /* @__PURE__ */ new Map();
		window.__mcScenarioIntroDebug = {
			beat: () => this.#current,
			beats: () => this.#steps.length,
			lines: () => view.step.lines.map((l) => ({
				speaker: l.speaker.kind,
				text: l.text
			}))
		};
		this.add.rectangle(0, 0, width, height, surface.ink.hex).setOrigin(0, 0);
		const headerPad = phone ? 16 : 24;
		const skipRect = {
			x: width - headerPad - (phone ? 78 : 96),
			y: 14,
			width: phone ? 78 : 96,
			height: 30
		};
		const skip = new McButton(this, {
			kind: "onInk",
			label: t("scenario.skip"),
			type: typeRole.label,
			rect: skipRect,
			onClick: () => this.#leave()
		});
		this.#buttons.push(skip);
		this.#hints?.button(skip, ["pause"], "ink");
		stops.set("skip", {
			rect: skipRect,
			activate: () => this.#leave()
		});
		label(this, headerPad, 14, t("scenario.oneShot"), typeRole.label, surface.paper.hex, ink.label);
		const title = this.add.text(headerPad, 26, intro.title.toUpperCase(), textStyle({
			...typeRole.barTitle,
			size: phone ? 22 : 30
		}, surface.paper.hex)).setOrigin(0, 0);
		fitText(title, skipRect.x - headerPad - 12, phone ? 22 : 30);
		const headerBottom = Math.max(title.y + title.height, 60) + 12;
		const actionBarHeight = phone ? 68 : 88;
		const dotsHeight = 22;
		const readingRect = {
			x: 0,
			y: headerBottom,
			width,
			height: Math.max(0, height - actionBarHeight - dotsHeight - headerBottom)
		};
		const panning = this.#panFrom !== null && this.#panProgress < 1;
		const tween = panning ? {
			fromPanel: this.#panFrom,
			progress: this.#panProgress
		} : void 0;
		const { lit } = drawComicReaderPicture(this, readingRect, this.#pictureFor(intro), view.step, () => this.#draw(), tween);
		if (lit && !panning) drawComicLettering(this, readingRect, lit, view.step);
		this.#drawDots(width, height - actionBarHeight - dotsHeight / 2);
		const barY = height - actionBarHeight;
		this.add.rectangle(0, barY, width, actionBarHeight, surface.ink.hex).setOrigin(0, 0);
		const ctaPad = phone ? 12 : 16;
		const ctaHeight = phone ? 52 : 62;
		const ctaY = barY + (actionBarHeight - ctaHeight) / 2;
		const hasBack = !view.isFirst;
		const backWidth = hasBack ? phone ? 64 : 110 : 0;
		const backGap = hasBack ? 10 : 0;
		const ctaWidth = phone ? width - ctaPad * 2 - backWidth - backGap : Math.min(425, width - ctaPad * 2 - backWidth - backGap);
		const ctaRect = {
			x: width - ctaPad - ctaWidth,
			y: ctaY,
			width: ctaWidth,
			height: ctaHeight
		};
		this.#buttons.push(new McButton(this, {
			kind: "primary",
			label: introCtaLabelOf(view.isLast, artLanguageNow()),
			type: typeRole.barTitle,
			rect: ctaRect,
			onClick: () => this.#advance()
		}));
		stops.set("next", {
			rect: ctaRect,
			activate: () => this.#advance()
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
				label: t("scenario.backCaps"),
				type: typeRole.label,
				rect: backRect,
				onClick: () => this.#back()
			}));
			stops.set("back", {
				rect: backRect,
				activate: () => this.#back()
			});
		}
		const tapZone = this.add.zone(0, 0, width, barY).setOrigin(0, 0).setInteractive();
		onTap(tapZone, () => this.#advance(), "scenario-intro:page");
		this.children.sendToBack(tapZone);
		this.#route = this.#route ?? new FocusRoute(this, {
			onCancel: () => this.#leave(),
			onPause: () => this.#leave(),
			onView: () => this.#leave(),
			primary: () => "next"
		});
		this.#route.set(hasBack ? [
			"back",
			"next",
			"skip"
		] : ["next", "skip"], stops);
	}
	/** The intro's own picture: a scenario's own artboard, or the box's rulebook page (`ScenarioIntro.art`). */
	#pictureFor(intro) {
		return intro.art.kind === "rulebook" ? campaignRulebookPageFor(CAMPAIGN_ART, intro.art.campaignId, intro.art.page) : introArtFor(ART_CATALOG, intro.scenarioId);
	}
	#drawDots(width, y) {
		const total = this.#steps.length;
		if (total <= 1) return;
		const size = 8;
		let x = width / 2 - (total * size + (total - 1) * 10) / 2 + size / 2;
		for (let index = 0; index < total; index += 1) {
			this.add.circle(x, y, size / 2, surface.paper.hex, index === this.#current ? 1 : .3);
			x += 18;
		}
	}
};
export { ScenarioIntroScene };
