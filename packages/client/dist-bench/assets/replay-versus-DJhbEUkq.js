import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { o as replayErrorKey } from "./replay-files-DVXnqWkd.js";
import { i as villainPictureOf, n as heroPictureOf, t as heroFocusOf } from "./matchup-pictures-DrmV4fB5.js";
import { o as cardFaces } from "./lazy-text-Co7sUOnp.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { _ as signal, a as accent, b as surface } from "./tokens-73oS1jOt.js";
import { r as bangers } from "./campaign-chrome-CWcGWpa0.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { l as textStyle, n as cssOf } from "./theme-Cwdm7LOU.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { t as afterWallMs } from "./wall-timer-BN9eh7Tq.js";
import { n as PAST_GAME_NAMES } from "./game-label-names-Q7auDcyv.js";
import { n as renderLiveArtThumb } from "./roster-panel-DVK73Q2v.js";
import { i as watchReplay } from "./replay-entry-yGhpnQCE.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { i as sceneLoader, o as needed } from "./scene-loader-THBwn5d4.js";
// src/view/replay-matchup.ts
/** The replay's villain and heroes, named from the pool (and from the game's own packs, for a custom hero or villain). */
function replayMatchupOf(config, base) {
	const names = config.packs && config.packs.length > 0 && base.forPacks ? base.forPacks(config.packs) : base;
	const heroes = config.players.flatMap((player) => {
		const identity = "identityCardId" in player ? player.identityCardId : names.starterIdentity(player.starterDeckId);
		if (!identity) return [];
		return [{
			cardId: identity,
			name: names.identityName(identity) ?? identity
		}];
	});
	return {
		scenarioId: config.scenarioId,
		villain: {
			cardId: names.scenarioCardId(config.scenarioId) ?? null,
			name: names.scenarioName(config.scenarioId) ?? config.scenarioId
		},
		heroes
	};
}
/**
* Where everything goes on a `width` x `height` screen with `heroCount` heroes. Wide: villain left, heroes right. Tall:
* villain on top, heroes below. One or two heroes sit side by side; three or four in two rows.
*/
function versusLayout(width, height, heroCount) {
	const wide = width >= height;
	const count = Math.max(1, heroCount);
	const villain = wide ? {
		x: 0,
		y: 0,
		width: Math.floor(width / 2) - 3,
		height
	} : {
		x: 0,
		y: 0,
		width,
		height: Math.floor(height / 2) - 3
	};
	const side = wide ? {
		x: villain.width + 6,
		y: 0,
		width: width - villain.width - 6,
		height
	} : {
		x: 0,
		y: villain.height + 6,
		width,
		height: height - villain.height - 6
	};
	const cols = count <= 2 ? count : 2;
	const rows = Math.ceil(count / cols);
	const rowHeight = (side.height - 6 * (rows - 1)) / rows;
	const heroes = Array.from({ length: count }, (_, index) => {
		const row = Math.floor(index / cols);
		const inRow = row === rows - 1 ? count - row * cols : cols;
		const col = index - row * cols;
		const each = (side.width - 6 * (inRow - 1)) / inRow;
		const x = Math.round(side.x + col * (each + 6));
		const y = Math.round(side.y + row * (rowHeight + 6));
		return {
			x,
			y,
			width: Math.round(side.x + col * (each + 6) + each) - x,
			height: Math.round(side.y + row * (rowHeight + 6) + rowHeight) - y
		};
	});
	const versus = wide ? {
		x: villain.width + 3,
		y: Math.round(height / 2)
	} : {
		x: Math.round(width / 2),
		y: villain.height + 3
	};
	const versusSize = Math.round(Math.max(44, Math.min(120, Math.min(width, height) * .16)));
	const lift = Math.round(versusSize * .6);
	const heroNameLifts = heroes.map((_, index) => wide && rows > 1 && index === 0 ? lift : 0);
	const reach = versusSize * 2.2;
	const heroArtDrops = heroes.map((hero) => Math.abs(hero.y - versus.y) < versusSize && hero.x < versus.x + reach && hero.x + hero.width > versus.x - reach ? Math.round(versusSize * .7) : 0);
	return {
		wide,
		villain,
		heroes,
		versus,
		versusSize,
		villainNameLift: wide ? 0 : lift,
		heroNameLifts,
		heroArtDrops
	};
}
// src/scenes/replay-versus.ts
/**
* The versus screen every replay opens on (issue #858): before the board, the villain on one side and the heroes on
* the other with VERSUS between them, like an old fighting game's match intro, so a replay reads as a replay and not a
* table in play. It holds for a moment (`VERSUS_HOLD_MS`) while the replay is put on the session, then the board comes
* up; a tap, click, Enter, Space or A ends the hold early (the board still waits for the replay to be ready).
*
* Reached from Boot's loading screen for a shared replay's link (`ui/replay-link-loading.ts`), and from every other
* Watch through `introReplay` (`scenes/replay-entry.ts`). If the replay can't be put on the board, the screen it was
* opened from comes back (Title says why).
*/
/** How long the matchup stays up at least (wall clock), unless a press ends it early. */
var VERSUS_HOLD_MS = 3e3;
/** Width over height of the hero and villain pictures (751 x 1063 and the like). */
var PORTRAIT_ASPECT = .71;
/** In a wide tile, at least this much of a picture's height stays in view, from its top (heads are mostly up there). */
var MIN_VISIBLE_HEIGHT = .6;
var ReplayVersusScene = class extends __webpack_exports__default.Scene {
	#matchup = null;
	#packs = void 0;
	#thumbs = [];
	#intro = true;
	/** Shut down: nothing more to draw. (`sys.isActive()` is still false while `create` runs.) */
	#gone = false;
	/** What #draw put up last, for the exit: the villain's side, the heroes', VERSUS, and which way they split. */
	#shown = null;
	/** The exit is playing: no redraw. */
	#leaving = false;
	constructor() {
		super(SCENES.replayVersus);
	}
	create(data = {}) {
		const host = data.host;
		const config = host?.info?.config;
		if (!host || !config || replayMatchupOf(config, PAST_GAME_NAMES).heroes.length === 0) {
			host?.dispose();
			this.#fail(data.returnTo ?? SCENES.title, "replay.error.damaged");
			return;
		}
		this.#gone = false;
		this.#leaving = false;
		this.#shown = null;
		this.#matchup = replayMatchupOf(config, PAST_GAME_NAMES);
		this.#packs = config.packs;
		this.#intro = !appSession().settings.reducedMotion;
		this.cameras.main.setBackgroundColor(cssOf(surface.ink.hex));
		this.scale.on("resize", this.#draw, this);
		const offBaked = cardFaces(this).onBaked(() => {
			for (const thumb of this.#thumbs) thumb.refresh();
		});
		let skip = () => void 0;
		const hold = new Promise((resolve) => {
			const cancel = afterWallMs(VERSUS_HOLD_MS, resolve);
			skip = () => {
				cancel();
				resolve();
			};
		});
		this.input.on(__webpack_exports__default.Input.Events.POINTER_DOWN, () => skip());
		for (const key of [
			"keydown-ENTER",
			"keydown-SPACE",
			"keydown-ESC"
		]) this.input.keyboard?.on(key, () => skip());
		this.input.gamepad?.on("down", () => skip());
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#gone = true;
			this.scale.off("resize", this.#draw, this);
			offBaked();
			skip();
			this.#thumbs = [];
		});
		this.#draw();
		fadeScreenIn(this);
		appSession().music?.playEffect("versus-whoosh");
		this.#toBoard(host, hold, data.returnTo ?? SCENES.title);
	}
	/**
	* The board's code first (its chunk and companions): if it can't load, the replay never goes on the session and
	* Title says why, rather than this screen fading into a board that never starts. Then the replay, then the board.
	*/
	async #toBoard(host, hold, returnTo) {
		const loader = sceneLoader();
		try {
			if (loader) await Promise.all(needed(SCENES.board).map((key) => loader.load(key)));
		} catch {
			host.dispose();
			if (this.sys.isActive()) this.#fail(returnTo, "replay.link.offline");
			return;
		}
		if (!this.sys.isActive()) return host.dispose();
		try {
			await watchReplay(this, host, returnTo, hold, () => this.#reveal());
		} catch (cause) {
			if (!this.sys.isActive()) return;
			const replayProblem = replayErrorKey(cause);
			this.#fail(returnTo, replayProblem);
		}
	}
	/**
	* The way out is the way in, reversed: the board starts underneath, the two sides spread apart off their own edges,
	* VERSUS flies up and away, and the whoosh plays again. Under reduced motion the board just replaces it.
	*/
	#reveal() {
		const shown = this.#shown;
		this.#leaving = true;
		this.scene.launch(SCENES.board, {});
		this.scene.bringToTop();
		this.input.enabled = false;
		this.cameras.main.setBackgroundColor("rgba(0,0,0,0)");
		if (!shown || appSession().settings.reducedMotion) {
			this.scene.stop();
			return;
		}
		appSession().music?.playEffect("versus-whoosh");
		const { width, height } = this.scale.gameSize;
		const away = (objects, dx, dy) => {
			for (const object of objects) this.tweens.add({
				targets: object,
				x: object.x + dx,
				y: object.y + dy,
				duration: 480,
				ease: "Cubic.easeIn"
			});
		};
		away(shown.villain, shown.wide ? -width : 0, shown.wide ? 0 : -height);
		away(shown.heroes, shown.wide ? width : 0, shown.wide ? 0 : height);
		this.tweens.add({
			targets: shown.versus,
			y: -shown.versus.height,
			alpha: 0,
			duration: 420,
			ease: "Back.easeIn"
		});
		afterWallMs(520, () => {
			if (!this.#gone) this.scene.stop();
		});
	}
	/** Back where the replay was opened from. Title says why; the other screens get no word (rare: the file opened). */
	#fail(returnTo, replayProblem) {
		if (returnTo === SCENES.title) goToScreen(this, SCENES.title, { replayProblem });
		else goToScreen(this, returnTo, {});
	}
	#draw() {
		const matchup = this.#matchup;
		if (!matchup || this.#gone || this.#leaving) return;
		this.tweens.killAll();
		destroyChildren(this);
		this.#thumbs = [];
		const { width, height } = this.scale.gameSize;
		const layout = versusLayout(width, height, matchup.heroes.length);
		const intro = this.#intro;
		this.#intro = false;
		const villainUrl = villainPictureOf(matchup.scenarioId, matchup.villain.cardId, this.#packs);
		const villain = this.#side(layout.villain, villainUrl, matchup.villain.name, accent.heroRed.hex, layout.villainNameLift);
		const heroes = matchup.heroes.map((hero, index) => this.#side(layout.heroes[index], heroPictureOf(hero.cardId ?? "", this.#packs), hero.name, signal.cost.hex, layout.heroNameLifts[index] ?? 0, layout.heroArtDrops[index] ?? 0, .15, hero.cardId ? heroFocusOf(hero.cardId) : null));
		const versus = this.add.text(layout.versus.x, layout.versus.y, t("replay.versus"), {
			...textStyle(bangers(layout.versusSize), signal.caution.hex),
			stroke: cssOf(surface.ink.hex),
			strokeThickness: Math.max(6, Math.round(layout.versusSize / 9))
		}).setOrigin(.5).setAngle(-8).setDepth(10);
		this.#shown = {
			villain,
			heroes: heroes.flat(),
			versus,
			wide: layout.wide
		};
		if (!intro) return;
		const from = (objects, dx, dy) => {
			for (const object of objects) {
				const { x, y } = object;
				object.x = x + dx;
				object.y = y + dy;
				this.tweens.add({
					targets: object,
					x,
					y,
					duration: 420,
					ease: "Cubic.easeOut"
				});
			}
		};
		from(villain, layout.wide ? -width / 2 : 0, layout.wide ? 0 : -height / 2);
		from(heroes.flat(), layout.wide ? width / 2 : 0, layout.wide ? 0 : height / 2);
		versus.setScale(3).setAlpha(0);
		this.tweens.add({
			targets: versus,
			scale: 1,
			alpha: 1,
			delay: 380,
			duration: 260,
			ease: "Back.easeOut"
		});
	}
	/** One side's picture, darkened at the foot under its name, with a colored edge. Returns what it drew. */
	#side(rect, url, name, edge, inset = 0, artDrop = 0, focusY = .15, focus = null) {
		const objects = [];
		const back = this.add.graphics();
		back.fillStyle(signal.spent.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
		objects.push(back);
		let size = Math.round(Math.max(12, Math.min(28, rect.width / 10, rect.height / 9)));
		const label = this.add.text(0, 0, name.toUpperCase(), textStyle(bangers(size), surface.paper.hex)).setOrigin(.5, 1).setAlign("center").setWordWrapWidth(rect.width - 16, true);
		while (size > 11 && (label.height > size * 2.2 || label.width > rect.width - 16)) {
			size -= 2;
			label.setFontSize(size);
		}
		const plateHeight = Math.round(label.height + 12);
		const plateTop = rect.y + rect.height - inset - plateHeight;
		label.setPosition(rect.x + rect.width / 2, plateTop + plateHeight - 6);
		if (url) {
			const art = {
				...rect,
				y: rect.y + artDrop,
				height: plateTop - rect.y - artDrop
			};
			if (focus) {
				const thumb = renderLiveArtThumb(this, art, url, focusY, "cover", focus);
				this.#thumbs.push(thumb);
				objects.push(thumb.object);
			} else if (art.width > art.height) {
				const backdrop = renderLiveArtThumb(this, art, url, focusY);
				backdrop.object.setAlpha(.3);
				const wholeWidth = Math.min(art.width, Math.round(art.height * PORTRAIT_ASPECT / MIN_VISIBLE_HEIGHT));
				const slot = {
					...art,
					x: Math.round(art.x + (art.width - wholeWidth) / 2),
					width: wholeWidth
				};
				const whole = renderLiveArtThumb(this, slot, url, .1);
				this.#thumbs.push(backdrop, whole);
				objects.push(backdrop.object, whole.object);
			} else {
				const thumb = renderLiveArtThumb(this, art, url, focusY);
				this.#thumbs.push(thumb);
				objects.push(thumb.object);
			}
		}
		const plate = this.add.graphics();
		plate.fillStyle(surface.ink.hex, 1).fillRect(rect.x, plateTop, rect.width, rect.y + rect.height - plateTop);
		plate.lineStyle(6, edge, 1).strokeRect(rect.x + 3, rect.y + 3, rect.width - 6, rect.height - 6);
		objects.push(plate);
		this.children.bringToTop(label);
		objects.push(label);
		return objects;
	}
};
export { ReplayVersusScene };
