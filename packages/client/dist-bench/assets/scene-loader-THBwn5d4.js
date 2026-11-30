import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as SCENE_LOADERS } from "./scene-table-nuCi_0g7.js";
// src/scenes/scene-order.ts
/**
* The pure parts of lazy-loaded screens (`scenes/scene-loader.ts` does the Phaser side): the canonical draw order,
* which scenes are registered up front, which sheets a screen needs registered before it starts, the order the idle
* preload walks, and the queue that walks it. Nothing here imports Phaser or a scene module, so it is cheap to test.
*/
/**
* Every scene in draw order, bottom to top: the order `main.ts` used to register them in. A scene added after boot is
* slotted back into this order (`insertionIndex`), so a lazily loaded overlay still draws above the screen it opens
* over and the chrome scenes still draw above everything (#176, #191).
*/
var SCENE_ORDER = [
	SCENES.boot,
	SCENES.title,
	SCENES.scenarioSelect,
	SCENES.seats,
	SCENES.setup,
	SCENES.setupDeal,
	SCENES.scenarioIntro,
	SCENES.replayVersus,
	SCENES.board,
	SCENES.decks,
	SCENES.deckBuilder,
	SCENES.deckCheck,
	SCENES.campaignSaga,
	SCENES.campaignCover,
	SCENES.campaignBalanced,
	SCENES.campaignRoster,
	SCENES.campaignOpener,
	SCENES.campaignBriefing,
	SCENES.campaignMarket,
	SCENES.campaignAftermath,
	SCENES.campaignRewind,
	SCENES.campaignRun,
	SCENES.campaignIssue,
	SCENES.campaignDossier,
	SCENES.campaignFinale,
	SCENES.campaignDeckEdit,
	SCENES.campaignFrozenDeck,
	SCENES.extras,
	SCENES.extrasReader,
	SCENES.sideStoryReader,
	SCENES.trophyRoom,
	SCENES.pastGames,
	SCENES.online,
	SCENES.roomLobby,
	SCENES.roomDeckPicker,
	SCENES.credits,
	SCENES.modStore,
	SCENES.termTextDemo,
	SCENES.guideCalloutDemo,
	SCENES.holdOnDemo,
	SCENES.guidePanelDemo,
	SCENES.guideSpotlightDemo,
	SCENES.guideChooser,
	SCENES.howToWin,
	SCENES.howToPlay,
	SCENES.newInBox,
	SCENES.civilWarBuilder,
	SCENES.aspectLesson,
	SCENES.replayTransport,
	SCENES.choice,
	SCENES.setCards,
	SCENES.inspect,
	SCENES.villainPhase,
	SCENES.gameOver,
	SCENES.pause,
	SCENES.rules,
	SCENES.settings,
	SCENES.controls,
	SCENES.playerStats,
	SCENES.unlocks,
	SCENES.unlockConfirm,
	SCENES.nameConflict,
	SCENES.onlineName,
	SCENES.roomChat,
	SCENES.roomAsk,
	SCENES.roomGive,
	SCENES.epicSheet,
	SCENES.roomModePicker,
	SCENES.competitiveOver,
	SCENES.competitiveConcede,
	SCENES.choosingSides,
	SCENES.rejoin,
	SCENES.deckActions,
	SCENES.searchHelp,
	SCENES.poolPick,
	SCENES.saveData,
	SCENES.syncData,
	SCENES.manualAdjust,
	SCENES.endTurnConfirm,
	SCENES.optionNotice,
	SCENES.gamesList,
	SCENES.tutorialResumeConfirm,
	SCENES.holdOn,
	SCENES.roundDebrief,
	SCENES.campaignBeat,
	SCENES.teamUpSplash,
	SCENES.teamUpInfo,
	SCENES.evidence,
	SCENES.pileView,
	SCENES.deckLeft,
	SCENES.schemeFan,
	SCENES.extrasViewer,
	SCENES.music,
	SCENES.themeButton,
	SCENES.powerSavingNotice,
	SCENES.syncSetupPrompt,
	SCENES.globalStatsPrompt,
	SCENES.rendererNotice,
	SCENES.achievementToast,
	SCENES.padToast,
	SCENES.roomToast,
	SCENES.backfillToast,
	SCENES.steamUpdate,
	SCENES.syncConflict,
	SCENES.syncPrompt,
	SCENES.syncSetupNotice,
	SCENES.languagePopup,
	SCENES.languageButton,
	SCENES.musicPlayer,
	SCENES.musicButton,
	SCENES.reportIssue,
	SCENES.reportButton
];
/** Scenes that exist from the first frame: Boot, Title, the music controller and the chrome (`main.ts`). */
var EAGER_SCENES = [
	SCENES.boot,
	SCENES.title,
	SCENES.music,
	SCENES.themeButton,
	SCENES.powerSavingNotice,
	SCENES.achievementToast,
	SCENES.languagePopup,
	SCENES.languageButton,
	SCENES.musicPlayer,
	SCENES.musicButton,
	SCENES.reportIssue,
	SCENES.reportButton
];
/** Scenes only a `?screen=` dev jump reaches; a production build has no loader for them. */
var DEV_ONLY_SCENES = /* @__PURE__ */ new Set([
	SCENES.termTextDemo,
	SCENES.guideCalloutDemo,
	SCENES.holdOnDemo,
	SCENES.guidePanelDemo,
	SCENES.guideSpotlightDemo
]);
var BOARD_SHEETS = [
	SCENES.choice,
	SCENES.setCards,
	SCENES.inspect,
	SCENES.villainPhase,
	SCENES.gameOver,
	SCENES.pause,
	SCENES.rules,
	SCENES.settings,
	SCENES.unlocks,
	SCENES.unlockConfirm,
	SCENES.saveData,
	SCENES.syncData,
	SCENES.manualAdjust,
	SCENES.endTurnConfirm,
	SCENES.optionNotice,
	SCENES.holdOn,
	SCENES.roundDebrief,
	SCENES.campaignBeat,
	SCENES.teamUpSplash,
	SCENES.teamUpInfo,
	SCENES.evidence,
	SCENES.pileView,
	SCENES.deckLeft,
	SCENES.schemeFan
];
/**
* Scenes that must be registered before a screen starts, because the screen (or a sheet it opens) reads them with
* `scene.get(key)` straight after launching them (`settings.ts` waits on the Unlocks sheet's shutdown, the Board on the
* villain phase's create), or lays them out against each other. Everything a screen only launches or brings to the top
* is deferred by the loader on its own and needs no entry here.
*/
var COMPANIONS = {
	[SCENES.board]: BOARD_SHEETS,
	[SCENES.pause]: [
		SCENES.settings,
		SCENES.rules,
		SCENES.unlocks,
		SCENES.saveData,
		SCENES.syncData,
		SCENES.unlockConfirm
	],
	[SCENES.settings]: [
		SCENES.controls,
		SCENES.unlocks,
		SCENES.saveData,
		SCENES.syncData,
		SCENES.rules,
		SCENES.unlockConfirm,
		SCENES.onlineName
	],
	[SCENES.online]: [
		SCENES.onlineName,
		SCENES.optionNotice,
		SCENES.rejoin
	],
	[SCENES.saveData]: [SCENES.syncData],
	[SCENES.syncSetupPrompt]: [SCENES.syncData],
	[SCENES.setupDeal]: [SCENES.choice, SCENES.inspect],
	[SCENES.setup]: [
		SCENES.setCards,
		SCENES.inspect,
		SCENES.nameConflict
	],
	[SCENES.seats]: [
		SCENES.setCards,
		SCENES.inspect,
		SCENES.nameConflict
	],
	[SCENES.deckBuilder]: [SCENES.searchHelp, SCENES.poolPick],
	[SCENES.decks]: [SCENES.deckActions],
	[SCENES.nameConflict]: [SCENES.inspect],
	[SCENES.villainPhase]: [
		SCENES.choice,
		SCENES.inspect,
		SCENES.pause
	],
	[SCENES.choice]: [SCENES.inspect]
};
/** The scenes (the key and its companions) that have to be registered before `key` can start. */
function needed(key) {
	return [key, ...COMPANIONS[key] ?? []];
}
/**
* Where a scene added at the end of the manager's list should go to sit in canonical order: just below the first
* scene that is meant to draw above it. `current` is the manager's scene keys, bottom to top, without `key`.
*/
function insertionIndex(current, key, order = SCENE_ORDER) {
	const rank = order.indexOf(key);
	if (rank === -1) return current.length;
	const above = current.findIndex((other) => {
		return order.indexOf(other) > rank;
	});
	return above === -1 ? current.length : above;
}
/**
* The idle preload walks the screens a player is likely to open next first (the New game flow, Decks, Campaign,
* Extras), then everything else in draw order.
*/
var PRELOAD_FIRST = [
	SCENES.scenarioSelect,
	SCENES.guideChooser,
	SCENES.decks,
	SCENES.campaignSaga,
	SCENES.extras,
	SCENES.seats,
	SCENES.setup,
	SCENES.settings,
	SCENES.howToPlay,
	SCENES.board
];
function preloadOrder(loadable, order = SCENE_ORDER) {
	const wanted = new Set(loadable);
	const first = PRELOAD_FIRST.filter((key) => wanted.has(key));
	const firstSet = new Set(first);
	return [...first, ...order.filter((key) => wanted.has(key) && !firstSet.has(key))];
}
/**
* Walks `keys` one at a time, each in its own idle slot: `load` runs, and only when it settles is the next slot asked
* for, so two chunks never evaluate back to back in one task. A key `done` already reports true for is skipped
* without waiting for a slot (a tap loaded it first).
*/
var IdlePreloader = class {
	#queue;
	#load;
	#schedule;
	#done;
	#started = false;
	constructor(options) {
		this.#queue = [...options.keys];
		this.#load = options.load;
		this.#schedule = options.schedule;
		this.#done = options.done;
	}
	get remaining() {
		return this.#queue.length;
	}
	start() {
		if (this.#started) return;
		this.#started = true;
		this.#next();
	}
	#next() {
		while (this.#queue.length > 0 && this.#done(this.#queue[0])) this.#queue.shift();
		if (this.#queue.length === 0) return;
		this.#schedule(() => {
			const key = this.#queue.shift();
			if (key === void 0) return;
			const settled = () => this.#next();
			if (this.#done(key)) settled();
			else this.#load(key).then(settled, settled);
		});
	}
};
/** `requestIdleCallback` where there is one; WebKit lacks it, so a short timer stands in. */
function idleSlot(run) {
	const w = globalThis;
	if (typeof w.requestIdleCallback === "function") w.requestIdleCallback(run, { timeout: 4e3 });
	else setTimeout(run, 250);
}
// src/scenes/scene-loader.ts
/** The keys that load on demand. */
var LAZY_SCENE_KEYS = Object.keys(SCENE_LOADERS);
/** Plugins with a `start` waiting on a chunk, so `goToScreen` can ignore a second tap during the wait. */
var startPending = /* @__PURE__ */ new WeakSet();
function isStartPending(plugin) {
	return startPending.has(plugin);
}
var installed = null;
/** The loader `installSceneLoader` made, or null before it ran (and in tests). */
function sceneLoader() {
	return installed;
}
function installSceneLoader(game, ScenePlugin) {
	const manager = game.scene;
	const loading = /* @__PURE__ */ new Map();
	const isRegistered = (key) => manager.getScene(key) !== null;
	const isLazy = (key) => typeof key === "string" && key in SCENE_LOADERS;
	const missing = (keys) => keys.filter((key) => isLazy(key) && !isRegistered(key));
	const register = (key, scene) => {
		if (isRegistered(key)) return;
		manager.add(key, scene, false);
		const added = manager.getScene(key);
		if (!added) return;
		const list = manager.scenes;
		list.splice(list.indexOf(added), 1);
		list.splice(insertionIndex(list.map((other) => other.sys.settings.key), key), 0, added);
	};
	const load = (key) => {
		if (isRegistered(key)) return Promise.resolve();
		const loader = SCENE_LOADERS[key];
		if (!loader) return Promise.resolve();
		let pending = loading.get(key);
		if (!pending) {
			pending = loader().then((scene) => register(key, scene)).finally(() => loading.delete(key));
			loading.set(key, pending);
		}
		return pending;
	};
	let waiting = 0;
	let tail = Promise.resolve();
	const defer = (keys, run, onSettled) => {
		waiting++;
		tail = tail.then(() => Promise.all(keys.map(load))).then(() => void 0, (error) => console.error("[mc] loading a screen failed:", error)).then(() => {
			try {
				run();
			} catch (error) {
				console.error("[mc] a deferred scene call failed:", error);
			}
		}).finally(() => {
			waiting--;
			onSettled?.();
		});
	};
	const proto = ScenePlugin.prototype;
	const wrap = (name) => {
		const original = proto[name];
		proto[name] = function(key, ...rest) {
			const target = key === void 0 && name === "start" ? this.key : key;
			if (typeof target === "string") {
				const keys = name === "bringToTop" ? [target] : needed(target);
				if (waiting > 0 || missing(keys).length > 0) {
					if (name === "start") startPending.add(this);
					defer(keys, () => original.call(this, key, ...rest), name === "start" ? () => startPending.delete(this) : void 0);
					return this;
				}
			}
			return original.call(this, key, ...rest);
		};
	};
	for (const name of [
		"start",
		"launch",
		"run",
		"switch",
		"bringToTop"
	]) wrap(name);
	for (const name of ["start", "run"]) {
		const original = manager[name].bind(manager);
		manager[name] = (key, data) => {
			const keys = typeof key === "string" ? missing(needed(key)) : [];
			if (keys.length > 0) {
				Promise.all(keys.map(load)).then(() => original(key, data));
				return manager;
			}
			return original(key, data);
		};
	}
	installed = {
		load,
		isRegistered
	};
	return installed;
}
/**
* Loads the screens nobody has asked for yet, one per idle slot, likeliest-next first. Call once Title has drawn.
*/
function startIdlePreload(loader) {
	const preloader = new IdlePreloader({
		keys: preloadOrder(LAZY_SCENE_KEYS.filter((key) => !EAGER_SCENES.includes(key) && !DEV_ONLY_SCENES.has(key))),
		load: (key) => loader.load(key),
		schedule: idleSlot,
		done: (key) => loader.isRegistered(key)
	});
	preloader.start();
	return preloader;
}
export { startIdlePreload as a, sceneLoader as i, installSceneLoader as n, needed as o, isStartPending as r, LAZY_SCENE_KEYS as t };
