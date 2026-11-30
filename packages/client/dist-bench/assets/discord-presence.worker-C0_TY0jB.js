// src/sync/save-data-changed.ts
const listeners = /* @__PURE__ */ new Set();
/** Tells listeners that save data changed. A listener that throws never breaks the write that called this. */
function notifySaveDataChanged(reason) {
	for (const listener of [...listeners]) try {
		listener(reason);
	} catch {}
}
// src/engine/campaign-token.ts
/** The token a stored row carries now (revision 0 and no id for a row stored before tokens existed, or no row). */
function tokenOf(row) {
	return {
		revision: row?.revision ?? 0,
		...row?.writeId !== void 0 ? { writeId: row.writeId } : {}
	};
}
/** Whether two tokens name the same write: the same revision AND the same id (both absent counts as the same). */
const sameToken = (a, b) => a.revision === b.revision && a.writeId === b.writeId;
/** A fresh write id, unique across devices. */
function newWriteId() {
	return globalThis.crypto.randomUUID();
}
/** `row` as sync and exports carry it: without this device's token. */
function withoutLocalToken(row) {
	const { revision: _revision, writeId: _writeId, ...rest } = row;
	return rest;
}
/**
* `row` stamped as a new write over `previous` (the row being replaced, or null): its own token, if any, is dropped, then the
* revision advances from `previous` and a fresh id is set. Used by every path that replaces a campaign row.
*/
function stampedWrite(row, previous) {
	return {
		...withoutLocalToken(row),
		revision: (previous?.revision ?? 0) + 1,
		writeId: newWriteId()
	};
}
// src/engine/campaign-storage.ts
function packSummaryOf(pack, campaignId) {
	const nodes = pack.packs.flatMap((runtime) => runtime.campaigns ?? []).find((campaign) => campaign.id === campaignId)?.definition.graph.nodes ?? [];
	return {
		id: pack.id,
		version: pack.version,
		name: pack.name,
		nodeCount: nodes.length,
		nodeIds: nodes.map((node) => node.id)
	};
}
/** A custom hero's name from the packs the run carries (`heroPacks`, then the campaign's own), or undefined. */
function customIdentityNameOf(record, identityId) {
	if (!identityId.startsWith("x.")) return void 0;
	for (const pack of [...record.heroPacks ?? [], ...record.pack?.packs ?? []]) {
		const card = pack.cards.find((candidate) => candidate.id === identityId);
		if (card) return card.name;
	}
}
/** Shared so both storages project a `CampaignRecord` down to a `CampaignSummary` identically. */
function summaryOf(record) {
	return {
		id: record.id,
		campaignId: record.campaignId,
		recordSchema: record.recordSchema,
		schema: record.schema,
		definitionVersion: record.definitionVersion,
		name: record.name,
		box: record.box,
		status: record.status,
		modes: record.modes,
		position: record.position,
		seats: record.seats.map((seat) => {
			const name = customIdentityNameOf(record, seat.identityCardId);
			return {
				seatNumber: seat.seatNumber,
				identityCardId: seat.identityCardId,
				...name ? { identityName: name } : {}
			};
		}),
		createdAt: record.createdAt,
		updatedAt: record.updatedAt,
		...record.adjusted === true ? { adjusted: true } : {},
		...record.pack ? { pack: packSummaryOf(record.pack, record.campaignId) } : {}
	};
}
// src/engine/idb-campaign-storage.ts
const DB_NAME = "mc-campaigns";
const DB_VERSION = 1;
const STORE = "campaigns";
function settle(request) {
	return new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error ?? /* @__PURE__ */ new Error("IndexedDB request failed"));
	});
}
function committed(transaction) {
	return new Promise((resolve, reject) => {
		transaction.oncomplete = () => resolve();
		transaction.onerror = () => reject(transaction.error ?? /* @__PURE__ */ new Error("IndexedDB transaction failed"));
		transaction.onabort = () => reject(transaction.error ?? /* @__PURE__ */ new Error("IndexedDB transaction aborted"));
	});
}
var IdbCampaignStorage = class {
	#factory;
	#db = null;
	/** `factory` is injectable so a test can hand in a fresh fake database per case, as the other storages do. */
	constructor(factory = indexedDB) {
		this.#factory = factory;
	}
	async create(record) {
		const transaction = (await this.#open()).transaction(STORE, "readwrite");
		const done = committed(transaction);
		const stored = stampedWrite(record, null);
		transaction.objectStore(STORE).add(stored);
		await done;
		notifySaveDataChanged("campaign");
		return stored;
	}
	async put(record) {
		const transaction = (await this.#open()).transaction(STORE, "readwrite");
		const done = committed(transaction);
		const store = transaction.objectStore(STORE);
		const stored = stampedWrite(record, await settle(store.get(record.id)));
		store.put(stored);
		await done;
		notifySaveDataChanged("campaign");
		return stored;
	}
	async putIfRevision(record, expected) {
		const transaction = (await this.#open()).transaction(STORE, "readwrite");
		const done = committed(transaction);
		const store = transaction.objectStore(STORE);
		const current = await settle(store.get(record.id));
		if (!current || !sameToken(tokenOf(current), expected)) {
			await done;
			return {
				status: "conflict",
				current: current ?? null
			};
		}
		const stored = stampedWrite(record, current);
		store.put(stored);
		await done;
		notifySaveDataChanged("campaign");
		return {
			status: "ok",
			record: stored
		};
	}
	async load(id) {
		const transaction = (await this.#open()).transaction(STORE, "readonly");
		const done = committed(transaction);
		const found = await settle(transaction.objectStore(STORE).get(id));
		await done;
		return found ?? null;
	}
	async list() {
		const transaction = (await this.#open()).transaction(STORE, "readonly");
		const done = committed(transaction);
		const all = await settle(transaction.objectStore(STORE).getAll());
		await done;
		return all.sort((a, b) => b.updatedAt - a.updatedAt).map(summaryOf);
	}
	async setStatus(id, status) {
		const transaction = (await this.#open()).transaction(STORE, "readwrite");
		const done = committed(transaction);
		const store = transaction.objectStore(STORE);
		const record = await settle(store.get(id));
		if (record) store.put(stampedWrite({
			...record,
			status
		}, record));
		await done;
		notifySaveDataChanged("campaign");
	}
	#open() {
		this.#db ??= new Promise((resolve, reject) => {
			const request = this.#factory.open(DB_NAME, DB_VERSION);
			request.onupgradeneeded = () => {
				const db = request.result;
				if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
			};
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error ?? /* @__PURE__ */ new Error("could not open the campaigns database"));
		});
		return this.#db;
	}
};
// src/site/site-urls.ts
/**
* Where things live once the site moves to Cloudflare (docs/custom-content-packs.md §4.1): the landing page at the
* domain's top level, the game on its own subdomain. Both pages under `site/` read every address from here, so a
* different subdomain is a one-line change.
*/
const SITE_DOMAIN = "champions-digital-game.com";
/**
* The game's new home. `marvel.` names the game, so another game or content line can take its own subdomain later
* (the owner, 2026-11-14).
*/
const GAME_URL = `https://marvel.${SITE_DOMAIN}/`;
/** The landing page's downloads section: every installer, easier to find than on the GitHub release page. */
const DOWNLOADS_URL = `${`https://${SITE_DOMAIN}/`}#download`;
// src/view/discord-presence.ts
/**
* What the game tells Discord it is doing (Rich Presence, desktop app only): a pure model from a small snapshot of the
* app's state to the activity the Rust side sets (`discord_set_activity`). The snapshot is gathered by
* `platform/discord-presence.ts` from the scene manager and the session store; nothing here reads either, so the
* wording is tested without a canvas or an engine.
*
* Text style: `details` is the headline ("One-off game · Spider-Man vs Rhino", "Campaign · The Mad Titan's Shadow ·
* vs Thanos", "In the menus"), `state` the second line ("Round 3 · Hero form · Expert", "Villain phase", "Building a
* deck"). Discord shows strings of 2 to 128 characters, so every string is clipped here, never cut by the Rust side.
*/
/** Where the deployed game (which carries every card scan under `/card-art/`) lives, with no trailing slash. */
const PRESENCE_SITE_URL = GAME_URL.replace(/\/$/, "");
/** The page "Get the game" opens: the website's downloads section, friendlier than the GitHub release page. */
const PRESENCE_DOWNLOAD_URL = DOWNLOADS_URL;
/** The asset key of the game's logo in the Discord application's Rich Presence art. */
const PRESENCE_LOGO_KEY = "logo";
const PRESENCE_APP_NAME = "Marvel Champions Digital Edition";
const MAX_TEXT = 128;
const MAX_LABEL = 32;
/** Discord's own limit on a button's URL. */
const MAX_URL = 512;
const SEPARATOR = " · ";
/** `text` cut to `max` characters (whole code points) with an ellipsis. */
function clipText(text, max = MAX_TEXT) {
	const points = [...text.trim()];
	if (points.length <= max) return points.join("");
	return `${points.slice(0, max - 1).join("").trimEnd()}…`;
}
/** Discord rejects a string under 2 characters; absent is better than refused. */
const text = (value, max = MAX_TEXT) => {
	const clipped = clipText(value ?? "", max);
	return [...clipped].length >= 2 ? clipped : void 0;
};
/** "Spider-Man", "Spider-Man +2": the lead hero and how many sit beside them. */
function heroesLabel(heroes) {
	const [lead, ...rest] = heroes;
	if (lead === void 0) return "";
	return rest.length === 0 ? lead : `${lead} +${rest.length}`;
}
/** An address in the app's card art as the public URL Discord can fetch, or null when there is none. */
function publicArtUrl(url) {
	if (!url) return null;
	if (/^https:\/\//i.test(url)) return url;
	if (url.startsWith("/")) return `${PRESENCE_SITE_URL}${url}`;
	return null;
}
const join = (...parts) => parts.filter((part) => typeof part === "string" && part !== "").join(SEPARATOR);
const PHASE_WORDS = {
	setup: "Setting up the table",
	player: null,
	villain: "Villain phase"
};
function gameDetails(game) {
	const hero = heroesLabel(game.heroes);
	const versus = game.villain ? `vs ${game.villain}` : "";
	if (game.kind === "campaign") return join("Campaign", game.campaignName, versus);
	return join("One-off game", hero && game.villain ? `${hero} vs ${game.villain}` : hero || versus);
}
function gameState(game) {
	const plural = (n) => `${n} round${n === 1 ? "" : "s"}`;
	if (game.result === "win") return game.villain ? `Won against ${game.villain} in ${plural(game.round)}` : "Won";
	if (game.result === "loss") return game.villain ? `Lost to ${game.villain}` : "Lost";
	if (game.result === "conceded") return game.villain ? `Conceded against ${game.villain}` : "Conceded";
	if (game.result === "tie") return game.villain ? `Tied against ${game.villain}` : "Tied";
	if (game.phase === "setup") return join(PHASE_WORDS.setup, game.difficulty);
	const phase = game.phase === "villain" ? PHASE_WORDS.villain : game.heroes.length === 1 && game.form ? game.form === "hero" ? "Hero form" : "Alter-ego form" : null;
	return join(`Round ${Math.max(1, game.round)}`, phase, game.difficulty);
}
const MENU_STATES = {
	menus: void 0,
	deck: "Building a deck",
	setup: "Setting up a game"
};
/** The state line with " · N watching" on its end: the game's own words give way, so the count is never the part cut. */
function stateWithWatchers(state, watchers) {
	if (watchers <= 0) return text(state);
	const suffix = `${SEPARATOR}${watchers} watching`;
	return text(`${clipText(state, MAX_TEXT - [...suffix].length)}${suffix}`);
}
/** The activity for a snapshot, or null when there is nothing to show. */
function presenceOf(snapshot) {
	if (snapshot === null) return null;
	const base = {
		startTimestamp: snapshot.startedAt,
		buttons: [{
			label: clipText("Get the game", MAX_LABEL),
			url: PRESENCE_DOWNLOAD_URL
		}]
	};
	const logo = {
		largeImage: PRESENCE_LOGO_KEY,
		largeText: PRESENCE_APP_NAME
	};
	const { game } = snapshot;
	if ((snapshot.screen === "game" || snapshot.screen === "gameOver") && game) {
		const villainArt = publicArtUrl(game.villainArt);
		const heroArt = publicArtUrl(game.heroArt);
		const caption = join(game.villain, game.villainStage);
		const heroes = heroesLabel(game.heroes);
		const live = snapshot.live && snapshot.live.watchUrl.length <= MAX_URL ? snapshot.live : null;
		return withoutUndefined({
			...base,
			...live ? { buttons: [...base.buttons, {
				label: clipText("Watch live", MAX_LABEL),
				url: live.watchUrl
			}] } : {},
			details: text(gameDetails(game)),
			state: stateWithWatchers(gameState(game), live?.watchers ?? 0),
			largeImage: villainArt ?? "logo",
			largeText: text(villainArt ? caption : PRESENCE_APP_NAME),
			...heroArt && villainArt ? {
				smallImage: heroArt,
				smallText: text(heroes)
			} : {},
			...heroArt && !villainArt ? {
				largeImage: heroArt,
				largeText: text(heroes)
			} : {}
		});
	}
	if (snapshot.screen === "campaign") return withoutUndefined({
		...base,
		...logo,
		details: text(join("Campaign", snapshot.campaignName)),
		state: "Between missions"
	});
	const screen = snapshot.screen === "menus" || snapshot.screen === "deck" || snapshot.screen === "setup";
	return withoutUndefined({
		...base,
		...logo,
		details: "In the menus",
		state: screen ? MENU_STATES[snapshot.screen] : void 0
	});
}
function withoutUndefined(activity) {
	return Object.fromEntries(Object.entries(activity).filter(([, value]) => value !== void 0));
}
/** The activity as a comparison key: equal keys need no new `discord_set_activity`. A new game starts a new timestamp. */
function presenceKey(activity) {
	return activity === null ? "" : JSON.stringify(activity);
}
// src/scenes/keys.ts
/**
* Scene keys. Screens replace one another; overlays run in parallel over Board
* (`scene.launch`), so the board stays alive underneath (PLAN.md Phase 4).
*/
const SCENES = {
	boot: "Boot",
	title: "Title",
	scenarioSelect: "ScenarioSelect",
	seats: "Seats",
	setup: "Setup",
	setupDeal: "SetupDeal",
	scenarioIntro: "ScenarioIntro",
	board: "Board",
	/** A shared replay's versus screen (`scenes/replay-versus.ts`, #858): villain against heroes, before the board. */
	replayVersus: "ReplayVersus",
	gameOver: "GameOver",
	decks: "Decks",
	deckBuilder: "DeckBuilder",
	deckCheck: "DeckCheck",
	campaignSaga: "CampaignSaga",
	campaignCover: "CampaignCover",
	/** Galaxy's Most Wanted only (issue #609): Play as normal or Rebalance the campaign, between the Cover and the Roster. */
	campaignBalanced: "CampaignBalanced",
	campaignRoster: "CampaignRoster",
	campaignOpener: "CampaignOpener",
	campaignBriefing: "CampaignBriefing",
	/** A Market-shaped pending choice mid-Briefing (`scenes/campaign/market.ts`'s own doc comment on the bounce). */
	campaignMarket: "CampaignMarket",
	campaignAftermath: "CampaignAftermath",
	campaignRewind: "CampaignRewind",
	campaignRun: "CampaignRun",
	campaignIssue: "CampaignIssue",
	campaignDossier: "CampaignDossier",
	campaignFinale: "CampaignFinale",
	campaignDeckEdit: "CampaignDeckEdit",
	/** MC16 p. 5's Expert deck freeze (`scenes/campaign/deck-edit.ts` routes here in place of `deckBuilder`). */
	campaignFrozenDeck: "CampaignFrozenDeck",
	/** Extras (`scenes/extras.ts`): the comics, artwork, hero and villain files and the soundtrack, opened by play. */
	extras: "Extras",
	/** Every achievement, the player's rank and lifetime points (`scenes/trophy-room.ts`), reached from Title and Extras. */
	trophyRoom: "TrophyRoom",
	playerStats: "PlayerStats",
	/** Past games (`scenes/past-games.ts`, #706): finished games to watch, share or export, reached from Title. */
	pastGames: "PastGames",
	/** Play online (`scenes/online.ts`, #880): Host a room or Join one by its code. */
	online: "Online",
	/** A room's lobby (`scenes/room-lobby.ts`, #880): people, seats, host controls and chat before the game. */
	roomLobby: "RoomLobby",
	/** The room's deck picker (`scenes/room-deck-picker.ts`, #880): choose a deck from this device for a seat. */
	roomDeckPicker: "RoomDeckPicker",
	/** Art & Credits (`scenes/credits.ts`): who made the art, music and card scans, reached from Extras. */
	credits: "Credits",
	/** The Mod Store (`scenes/mod-store.ts`): browse, install, update and remove community packs, reached from Extras. */
	modStore: "ModStore",
	/** One rulebook as plain text (`scenes/extras-reader.ts`), reached from Extras' Rulebooks tab. */
	extrasReader: "ExtrasReader",
	sideStoryReader: "SideStoryReader",
	/** `McTermText`/`McTooltip` dev demo (guided mode G3b, `docs/guided-mode.md` §4): `?screen=termtext` only, never reached in-game. */
	termTextDemo: "TermTextDemo",
	/** `McGuideCallout` dev demo (guided mode G4a, `docs/guided-mode.md` §4): `?screen=guidecallout` only, never reached in-game. */
	guideCalloutDemo: "GuideCalloutDemo",
	/** `McGuidePanel` dev demo (guided mode G4b, `docs/guided-mode.md` §4): `?screen=guidepanel` only, never reached in-game. */
	guidePanelDemo: "GuidePanelDemo",
	/** `McGuideSpotlight`/`McGuideTag` dev demo (guided mode G4c, `docs/guided-mode.md` §4): `?screen=board&guidedemo=1` only, never reached in-game. Launched over a live Board, not standalone — see `scenes/boot.ts`. */
	guideSpotlightDemo: "GuideSpotlightDemo",
	/** The first-run "New to the fight?" chooser (guided mode G6a, `docs/guided-mode.md` §4): `BootScene` on first launch (`isFirstLaunch(guidePrefs())`), or `?screen=chooser`. */
	guideChooser: "GuideChooser",
	/** "How to win" (guided mode G6b, `docs/guided-mode.md` §4): the tutorial's lesson 1, shown as its own screen
	* before the game starts. Reached from the chooser's "Learn as you play", Settings' "Play the tutorial", or
	* `?screen=howtowin`. */
	howToWin: "HowToWin",
	/** The "How to play" learning hub (guided mode G6c, `docs/guided-mode.md` §4): the five tutorial lessons, the
	* four aspect lessons (G10c) and the rules reference, each showing done/next. Reached from Title's own menu
	* button, Settings' "Play the tutorial", the round debrief's "Replay a lesson", or `?screen=howtoplay`. */
	howToPlay: "HowToPlay",
	/** A "New in this box" page (guided mode §3.14, `scenes/new-in-box.ts`): one box's new glossary entries and Try-it lessons, opened from the How to play hub. */
	newInBox: "NewInBox",
	/** The Civil War scenario builder (docs/phase7-wave10-client.md section 2, `scenes/civil-war-builder.ts`): reached from Scenario select's "Customize" button and "Build your own" tile, or `?screen=civil-war-builder` in dev. */
	civilWarBuilder: "CivilWarBuilder",
	/** The per-aspect lesson page (guided mode G10c, `docs/guided-mode.md` §4): what an aspect is for, when to pick
	* it, its signature Core Set cards and a "Try it" hand-off (G10d). Reached from `?screen=aspect&aspect=<id>`
	* today; the "How to play" hub (G6c) and the aspect chips' "Aspects ▸" link wire into it as a follow-up. */
	aspectLesson: "AspectLesson",
	/** The round debrief (guided mode G8, `docs/guided-mode.md` §4): lesson checklist, "Worth remembering", "New
	* on your board", the guide-level control, Replay a lesson and Round N+1 ▸. Launched over the Board (`scenes/
	* round-debrief.ts`'s own `showRoundDebrief`); wiring it to fire at the end of a tutorial round is a separate
	* follow-up. `?screen=debrief` for QA. */
	roundDebrief: "RoundDebriefOverlay",
	choice: "ChoiceOverlay",
	inspect: "InspectOverlay",
	/** "Cards in this modular set" (`scenes/set-cards.ts`): any screen opens it over itself; below Inspect. */
	setCards: "SetCardsOverlay",
	villainPhase: "VillainPhaseOverlay",
	/** Launched over the Board by its own MENU/≡ chrome button or Escape (`scenes/pause.ts`). */
	pause: "PauseOverlay",
	/** Launched over Pause (`scenes/rules.ts`); docs/phase4-screen-gaps.md §3 "W4". */
	rules: "RulesOverlay",
	/**
	* Reachable from Pause and, once Title's rewrite (W2) adds a button for it, from
	* Title too (`scenes/settings.ts`'s own doc comment is that button's entry point).
	*/
	settings: "SettingsOverlay",
	/** Settings ▸ Unlocks (`scenes/unlocks.ts`): unlock everything, or one hero at a time. Launched over Settings. */
	unlocks: "UnlocksOverlay",
	/** Settings ▸ Controls (`scenes/controls.ts`): the controller drawn for the active family, and the keyboard's keys. */
	controls: "ControlsOverlay",
	/** Settings ▸ Save data (`scenes/save-data.ts`): export or import every local save. Launched over Settings. */
	saveData: "SaveDataOverlay",
	/** Save data ▸ Sync across devices (`scenes/sync-data.ts`): set up, join, link, unlink. Launched over Save data. */
	syncData: "SyncDataOverlay",
	/** "Which copy do you want?" (`scenes/sync-conflict.ts`): a game both devices changed, over whatever screen is up. */
	syncConflict: "SyncConflictOverlay",
	/** The Install for Steam script's update, with its progress (`scenes/steam-update.ts`). */
	steamUpdate: "SteamUpdateOverlay",
	/** Device sync's watcher (`scenes/sync-prompt.ts`): opens the conflict prompt and shows "Checking your other devices…". */
	syncPrompt: "SyncPrompt",
	/** The one-time "Set up cross-device sync?" question (`scenes/sync-setup-prompt.ts`), launched over Title. */
	syncSetupPrompt: "SyncSetupPromptOverlay",
	/** The one-time "Drawing without WebGL" notice (`scenes/renderer-notice.ts`), launched over Title on the Canvas fallback. */
	rendererNotice: "RendererNoticeOverlay",
	/** The one-time "Share your results?" question for the global win rates (`scenes/global-ask-prompt.ts`), launched over Title. */
	globalStatsPrompt: "GlobalStatsPromptOverlay",
	/** The note that follows its "Not now" (`scenes/sync-setup-prompt.ts`): where to set sync up later. */
	syncSetupNotice: "SyncSetupNotice",
	/** "Unlock this by hand?" (`scenes/unlock-confirm.ts`), over whichever screen is spending champion points. */
	unlockConfirm: "UnlockConfirmOverlay",
	/** "Cards that can't be played" (`scenes/name-conflict.ts`): a same-name clash between seated heroes and decks, over either seat screen. */
	nameConflict: "NameConflictOverlay",
	/** "Your name" for online play (`scenes/online-name.ts`, #880): asked once, changed in Settings. */
	onlineName: "OnlineNameOverlay",
	/** In-game room chat (`scenes/room-chat.ts`, #881): a compact sheet over a room game's board. */
	roomChat: "RoomChatOverlay",
	/** The host's "give this hero to…" picker for an away or vacated seat (`scenes/room-give.ts`, #881). */
	roomGive: "RoomGiveOverlay",
	/** Epic Multiplayer (issue #882): the tables sheet, rename, host and hero pickers (`scenes/epic-sheet.ts`). */
	epicSheet: "EpicSheetOverlay",
	/** The room host's game mode picker: three boxes of cards and an info panel (`scenes/room-mode-picker.ts`). */
	roomModePicker: "RoomModePickerOverlay",
	/** Civil War Competitive's result sheet: each team's result and the tie-break panel (`scenes/competitive-over.ts`, #883). */
	competitiveOver: "CompetitiveOverOverlay",
	/** Concede in a Civil War Competitive game: the team's forfeit or leaving alone (`scenes/competitive-concede.ts`, #883). */
	competitiveConcede: "CompetitiveConcedeOverlay",
	/** The Choosing Sides reward: the leader's basic cards a team earned (`scenes/choosing-sides.ts`, #883). */
	choosingSides: "ChoosingSidesOverlay",
	/** A seated guest's "Ask for a change" note to the host (`scenes/room-ask.ts`, #881). */
	roomAsk: "RoomAskOverlay",
	/** "Rejoining room ABC123…" / "Resuming your game…" while a reload reconnects (`scenes/rejoin.ts`). */
	rejoin: "RejoinOverlay",
	/** A deck's options (`scenes/deck-actions-sheet.ts`, #958): a tapped deck on a phone or tablet, over Decks & Collection. */
	deckActions: "DeckActionsSheet",
	/** The search cheat sheet (`scenes/search-help-sheet.ts`), over the deck builder. */
	searchHelp: "SearchHelpSheet",
	/** The pack or wave picker (`scenes/pool-pick-sheet.ts`, #977), over the deck builder. */
	poolPick: "PoolPickSheet",
	/** "Manual adjust" (`scenes/manual-adjust.ts`, #791): correct the table by hand, over Pause. */
	manualAdjust: "ManualAdjustOverlay",
	/** "End your turn? You can still: …" (`scenes/end-turn-confirm.ts`), over the Board. */
	endTurnConfirm: "EndTurnConfirmOverlay",
	/** "Only one option" (`scenes/option-notice.ts`, #412): a choose-one that took its only option, over the Board. */
	optionNotice: "OptionNoticeOverlay",
	/** The replay transport (`scenes/replay-transport.ts`, #693): play, step, seek and exit, over the Board while a replay is watched. */
	replayTransport: "ReplayTransportOverlay",
	/** The Mod Store's heads-up (`scenes/mod-notice.ts`): Deadpool and Spider-Man on mod risk, over the store. */
	/** "In-progress games" full screen (`scenes/games-list.ts`): the phone's version of the Title's list, over Title. */
	gamesList: "GamesListOverlay",
	/** "Resume the tutorial at lesson N?" (guided mode §3.12, `scenes/tutorial-resume-confirm.ts`), over Title. */
	tutorialResumeConfirm: "TutorialResumeConfirmOverlay",
	/** Guided mode's "Hold on!" safety net (`scenes/hold-on.ts`, docs/guided-mode.md §4 G9b), over the Board. */
	holdOn: "HoldOnOverlay",
	/** Dev-only click-through entry point for the "Hold on!" overlay (`scenes/hold-on-demo.ts`). */
	holdOnDemo: "HoldOnDemoScene",
	/** One Extras file or picture (`scenes/extras-viewer.ts`), launched over Extras. */
	extrasViewer: "ExtrasViewerOverlay",
	/** C04: a villain's stage flip told as a comic splash, launched over the Board in a campaign game. */
	campaignBeat: "CampaignBeatOverlay",
	/** A Team-Up's full picture, shown once over the Board the first time the pair is active (`scenes/team-up-splash.ts`). */
	teamUpSplash: "TeamUpSplashOverlay",
	/** What a Team-Up gives the table, opened from its badge (`scenes/team-up-info.ts`). */
	teamUpInfo: "TeamUpInfoOverlay",
	/** Baron Zemo's evidence: the envelopes, the faceup cards and the combination grid (`scenes/evidence.ts`), over the Board. */
	evidence: "EvidenceOverlay",
	/** A pile fanned out: every card in your discard (or the encounter discard) at once (`scenes/pile-view.ts`). */
	pileView: "PileViewOverlay",
	/** The cards left in your deck or the encounter deck, with counts and never in order (`scenes/deck-left.ts`). */
	deckLeft: "DeckLeftOverlay",
	/** Every scheme in play fanned out from the table's scheme stack (`scenes/scheme-fan.ts`, Stack schemes). */
	schemeFan: "SchemeFanOverlay",
	/** Background soundtrack controller running across screen transitions. */
	music: "MusicScene",
	/** "Report an issue" (#176, `scenes/report-issue.ts`): copy or download the log, a screenshot tip, a GitHub link. */
	reportIssue: "ReportIssueOverlay",
	/** The Report button (`scenes/report-button.ts`): a bug icon in a screen's top bar, drawn above every overlay. */
	reportButton: "ReportButton",
	/** The music button (#191, `scenes/music-button.ts`): a note beside the Report button, announcing each new song. */
	musicButton: "MusicButton",
	/** The card language button (#337, `scenes/language-button.ts`): a globe and "EN"/"ES", beside the music button. */
	languageButton: "LanguageButton",
	/** The dark mode toggle (#459, `scenes/theme-button.ts`): a moon or a sun at the top of every screen. */
	themeButton: "ThemeButton",
	/** What the language button opens (`scenes/language-popup.ts`): the language list, or "Other languages" on a native install. */
	languagePopup: "LanguagePopupOverlay",
	/** The music player (#191, `scenes/music-player.ts`), opened from the music button. */
	musicPlayer: "MusicPlayerOverlay",
	/** The note that drops in when power saving mode turns on or off (`scenes/power-saving-notice.ts`). */
	powerSavingNotice: "PowerSavingNotice",
	/** The "Achievement unlocked" popup (`scenes/achievement-toast.ts`), hidden except while one shows. */
	achievementToast: "AchievementToast",
	/** The "Controller connected" toast (`scenes/pad-toast.ts`): runs only while it shows. */
	padToast: "PadToast",
	/** The room's "joined" / "left" toasts (#880, `scenes/room-toast.ts`): runs only while one shows. */
	roomToast: "RoomToast",
	/** The "Building your stats" toast (`scenes/backfill-toast.ts`, #529): runs only while older games are filled in. */
	backfillToast: "BackfillToast"
};
SCENES.reportButton, SCENES.musicButton, SCENES.languageButton, SCENES.themeButton, SCENES.powerSavingNotice, SCENES.achievementToast, SCENES.padToast, SCENES.roomToast, SCENES.backfillToast, SCENES.syncPrompt, SCENES.syncSetupNotice;
// src/view/discord-presence-screen.ts
/**
* Which screen family the scenes up now make, for Discord Rich Presence. Pure and worker-safe: the presence worker
* (`workers/discord-presence.worker.ts`) keeps the set of up scenes and asks this.
*/
const GAME_SCREENS = /* @__PURE__ */ new Set([SCENES.board]);
const SETUP_SCREENS = /* @__PURE__ */ new Set([
	SCENES.scenarioSelect,
	SCENES.seats,
	SCENES.setup,
	SCENES.setupDeal,
	SCENES.scenarioIntro,
	SCENES.civilWarBuilder
]);
const DECK_SCREENS = /* @__PURE__ */ new Set([
	SCENES.decks,
	SCENES.deckBuilder,
	SCENES.deckCheck,
	SCENES.campaignDeckEdit,
	SCENES.campaignFrozenDeck
]);
const CAMPAIGN_SCREENS = /* @__PURE__ */ new Set([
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
	SCENES.campaignFinale
]);
/** True for a scene whose start data may name a campaign (`campaignId` or `runId`). */
function namesCampaign(key) {
	return CAMPAIGN_SCREENS.has(key) || DECK_SCREENS.has(key);
}
/** The screen family for the scenes up now, the most specific first (Game over, the table, then the rest). */
function screenOf(active) {
	if (active.includes(SCENES.gameOver)) return "gameOver";
	if (active.some((key) => GAME_SCREENS.has(key))) return "game";
	if (active.some((key) => CAMPAIGN_SCREENS.has(key))) return "campaign";
	if (active.some((key) => DECK_SCREENS.has(key))) return "deck";
	if (active.some((key) => SETUP_SCREENS.has(key))) return "setup";
	return "menus";
}
// src/view/discord-presence-pack-art.ts
/**
* Local copies of `@mc/content`'s `packIdOfCardCode` and `resolvePackCardImage`: a value import of `@mc/content` would
* bundle all of its card data into the presence worker. `discord-presence-pack-art.test.ts` checks the copies agree.
*/
function packIdOfCode(code) {
	if (!code.startsWith("x.")) return void 0;
	const end = code.indexOf(".", 2);
	return end > 2 ? code.slice(2, end) : void 0;
}
function packImagePathOf(languages, code, wanted, has) {
	if (!languages) return void 0;
	for (const lang of wanted === languages.base ? [wanted] : [wanted, languages.base]) {
		const path = `cards/${lang}/${code}.webp`;
		if (languages.available.includes(lang) && has(path)) return path;
	}
}
const isRecord = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
/** Reads the cached store catalog (`mc-pack-catalog`) loosely: only what presence needs, and nothing on bad input. */
function packBasesOf(catalogJson) {
	const bases = /* @__PURE__ */ new Map();
	if (!catalogJson) return bases;
	let data;
	try {
		data = JSON.parse(catalogJson);
	} catch {
		return bases;
	}
	if (!isRecord(data) || !Array.isArray(data.packs)) return bases;
	for (const entry of data.packs) {
		if (!isRecord(entry) || typeof entry.id !== "string" || entry.withdrawn === true || !isRecord(entry.versions)) continue;
		for (const [version, info] of Object.entries(entry.versions)) {
			if (!isRecord(info)) continue;
			const { base, zipSha256 } = info;
			if (typeof base === "string" && /^https:\/\//i.test(base) && typeof zipSha256 === "string") bases.set(`${entry.id}@${version}`, {
				base: base.endsWith("/") ? base : `${base}/`,
				zipSha256: zipSha256.toLowerCase()
			});
		}
	}
	return bases;
}
/**
* The public URL of a custom card's picture: the first of `codes` (best first, as `packPictureCodes` gives them) that
* the installed pack has in `lang` (English by default: presence is public, read by anyone) or its base language,
* under the store's base URL for that pack version. Null when the pack is not loaded, the store does not list its
* version, the install's bytes are not the store's, or it has no such picture.
*
* `trustUnrecorded`: whether an install with no recorded checksum (written before #840) counts as the store's. In a
* release build every install came from the production catalog, verified by that checksum, so it does; a dev build may
* have installed from a local catalog, so it does not.
*/
function publicPackArtUrl(codes, packs, bases, trustUnrecorded = false, lang = "en") {
	for (const code of codes ?? []) {
		const id = packIdOfCode(code);
		const pack = id === void 0 ? void 0 : packs.get(id);
		if (!pack) continue;
		const listed = bases.get(`${pack.id}@${pack.version}`);
		if (!listed) continue;
		if (!(pack.zipSha256 === void 0 ? trustUnrecorded : pack.zipSha256.toLowerCase() === listed.zipSha256)) continue;
		const path = packImagePathOf(pack.languages, code, lang, (candidate) => pack.files.has(candidate));
		if (path !== void 0) return `${listed.base}${path.split("/").map(encodeURIComponent).join("/")}`;
	}
	return null;
}
// src/view/discord-presence-tracker.ts
/**
* The presence worker's brain: keeps the scenes up, the table's summary and the setting, and decides when Discord
* hears something. Pure over injected clock and timers, so the debounce and dedupe are tested without a worker.
*
* A change schedules one trailing look a second later (so a burst is one send); the look builds the activity and emits
* it only when it differs from the last one emitted. Turning the setting off clears at once.
*/
const PRESENCE_DEBOUNCE_MS = 1e3;
var PresenceTracker = class {
	#deps;
	#names = {};
	#enabled;
	#scenes = /* @__PURE__ */ new Map();
	#game = null;
	#timer = null;
	#lastKey = "";
	#menuSince;
	#gameSince;
	#gameKey = "";
	#wasInGame = false;
	#runNames = /* @__PURE__ */ new Map();
	#packs = /* @__PURE__ */ new Map();
	#packBases = /* @__PURE__ */ new Map();
	#trustUnrecorded = false;
	#live = null;
	constructor(deps, enabled = true) {
		this.#deps = deps;
		this.#enabled = enabled;
		this.#menuSince = this.#gameSince = Math.floor(deps.now() / 1e3);
	}
	setCampaignNames(names) {
		this.#names = names;
	}
	/** The loaded packs and the store's base URLs, for a mod card's public picture (issue #840). */
	setPackArt(packs, bases, trustUnrecorded = false) {
		this.#packs = new Map(packs.map((pack) => [pack.id, pack]));
		this.#packBases = bases;
		this.#trustUnrecorded = trustUnrecorded;
		this.#schedule();
	}
	sceneUp(key, data = {}) {
		this.#scenes.set(key, data);
		this.#schedule();
	}
	sceneDown(key) {
		this.#scenes.delete(key);
		this.#schedule();
	}
	/** The live room's link and watcher count (null while there is no room), from the live-room worker (#876). */
	setLive(live) {
		this.#live = live;
		this.#schedule();
	}
	setGame(game, gameKey) {
		this.#game = {
			game,
			key: gameKey
		};
		this.#schedule();
	}
	setEnabled(on) {
		this.#enabled = on;
		if (on) this.#schedule();
		else this.clear();
	}
	/** Clears the activity now (setting off, page going away). */
	clear() {
		this.#cancel();
		this.#send(null);
	}
	/** The last `emit` did not reach Discord: a later identical activity must go out again. */
	sendFailed() {
		this.#lastKey = "\0failed";
	}
	#cancel() {
		if (this.#timer !== null) this.#deps.clearTimer(this.#timer);
		this.#timer = null;
	}
	#schedule() {
		if (!this.#enabled || this.#timer !== null) return;
		this.#timer = this.#deps.setTimer(() => {
			this.#timer = null;
			this.#send(this.#compute());
		}, PRESENCE_DEBOUNCE_MS);
	}
	#send(activity) {
		const key = presenceKey(activity);
		if (key === this.#lastKey) return;
		this.#lastKey = key;
		this.#deps.emit(activity);
	}
	#campaignName() {
		for (const [key, data] of this.#scenes) {
			if (!namesCampaign(key)) continue;
			const direct = data.campaignId ? this.#names[data.campaignId] : void 0;
			if (direct) return direct;
			const { runId } = data;
			if (!runId || !this.#deps.runCampaignName) continue;
			const known = this.#runNames.get(runId);
			if (known !== void 0) {
				if (known) return known;
				continue;
			}
			this.#runNames.set(runId, "");
			this.#deps.runCampaignName(runId).then((record) => {
				if (!record) return;
				this.#runNames.set(runId, this.#names[record.campaignId] ?? record.name);
				this.#schedule();
			}).catch(() => void 0);
		}
		return null;
	}
	/** A mod villain's or hero's picture, from the Mod Store's public copy when the game has no URL for it. */
	#withPackArt(game) {
		const villainArt = game.villainArt ?? publicPackArtUrl(game.villainArtCodes, this.#packs, this.#packBases, this.#trustUnrecorded);
		const heroArt = game.heroArt ?? publicPackArtUrl(game.heroArtCodes, this.#packs, this.#packBases, this.#trustUnrecorded);
		return {
			...game,
			villainArt,
			heroArt
		};
	}
	#compute() {
		if (!this.#enabled) return null;
		const now = Math.floor(this.#deps.now() / 1e3);
		let screen = screenOf([...this.#scenes.keys()]);
		if ((screen === "game" || screen === "gameOver") && !this.#game) screen = "menus";
		const inGame = screen === "game" || screen === "gameOver";
		if (inGame && this.#game) {
			if (this.#game.key !== this.#gameKey) {
				this.#gameKey = this.#game.key;
				this.#gameSince = now;
			}
		} else if (this.#wasInGame) this.#menuSince = now;
		this.#wasInGame = inGame;
		const game = inGame && this.#game ? this.#game.game : null;
		const campaignName = game?.campaignId ? this.#names[game.campaignId] ?? null : null;
		return presenceOf({
			screen,
			startedAt: inGame ? this.#gameSince : this.#menuSince,
			campaignName: screen === "campaign" ? this.#campaignName() : null,
			game: game ? {
				...this.#withPackArt(game),
				campaignName
			} : null,
			live: inGame ? this.#live : null
		});
	}
};
// src/workers/discord-presence.worker.ts
/**
* The Discord presence worker: holds the scenes up, the table's summary (sent by the engine worker over a port) and
* the debounce/dedupe (`view/discord-presence-tracker.ts`), and posts back only the activity the main thread should
* `invoke`. The main thread's whole part is forwarding events here and making that one call.
*/
const worker = self;
let storage = null;
let gamePort = null;
/** Tells the engine worker whether to compute the table's summary at all (nothing is sealed or sent while off). */
const setEnabled = (on) => {
	tracker.setEnabled(on);
	gamePort?.postMessage({
		kind: "enabled",
		on
	});
};
const tracker = new PresenceTracker({
	now: () => Date.now(),
	setTimer: (run, ms) => setTimeout(run, ms),
	clearTimer: (handle) => clearTimeout(handle),
	emit: (activity) => worker.postMessage({
		kind: "activity",
		activity
	}),
	runCampaignName: async (runId) => {
		storage ??= new IdbCampaignStorage();
		const record = await storage.load(runId);
		return record ? {
			campaignId: record.campaignId,
			name: record.name
		} : null;
	}
}, false);
worker.addEventListener("message", (event) => {
	const message = event.data;
	switch (message.kind) {
		case "init":
			tracker.setCampaignNames(message.campaignNames);
			if (message.gamePort) {
				gamePort = message.gamePort;
				message.gamePort.addEventListener("message", (e) => {
					if (e.data.kind === "game") tracker.setGame(e.data.game, e.data.gameKey);
				});
				message.gamePort.start();
			}
			if (message.livePort) {
				message.livePort.addEventListener("message", (e) => {
					if (e.data.kind !== "live") return;
					const { watchUrl, watchers } = e.data.status;
					tracker.setLive(watchUrl ? {
						watchUrl,
						watchers
					} : null);
				});
				message.livePort.start();
			}
			setEnabled(message.enabled);
			return;
		case "sceneUp":
			tracker.sceneUp(message.key, {
				campaignId: message.campaignId,
				runId: message.runId
			});
			return;
		case "sceneDown":
			tracker.sceneDown(message.key);
			return;
		case "enabled":
			setEnabled(message.on);
			return;
		case "packArt":
			tracker.setPackArt(message.packs, packBasesOf(message.catalog), message.trustUnrecorded);
			return;
		case "clear":
			tracker.clear();
			return;
		case "sendFailed":
			tracker.sendFailed();
			return;
	}
});
