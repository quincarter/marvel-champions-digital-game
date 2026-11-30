import { C as setShownStandIns, S as setShownPromos } from "./art-source-BkYxbMUr.js";
import { a as promoArtByScan, i as PROMO_SETS, n as earnedItemIdsOf, o as promoFaceArt, r as shownStandInsOf, s as winCardOf } from "./earned-items-BY3HUmF8.js";
import { b as parsePackAchievements } from "./packs-Cx7JSjdH.js";
import { t as guidePrefs } from "./guide-store-BNm0s3vv.js";
import { i as watchedCount } from "./watch-history-Jv1zIOcC.js";
import { t as ASPECT_GUIDES } from "./aspects-r_ZbQDO6.js";
import { t as TUTORIAL_LESSONS } from "./tutorial-lessons-DysqgprR.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { lt as CAMPAIGN_RECORDS, n as campaignService, r as deckStorage, t as appSession } from "./session-DZB5jeGQ.js";
import { t as notifySaveDataChanged } from "./save-data-changed-uh6zJI-g.js";
import "./src-CjKF1qqL.js";
import { t as IdbPackStore } from "./pack-store-D24Yf28V.js";
import { n as onLoadedPacksChange, t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
import { c as POOL_STARTER_DECKS, o as POOL_PACKS, s as POOL_SCENARIOS, t as CARDS_BY_ID } from "./pool-H7vPnMc2.js";
import { n as isAdjustedCampaign } from "./campaign-storage-CWlS0x0x.js";
import { a as isCompetitiveSave, c as isLessonSave, i as isAdjustedSave, s as isCustomSave } from "./game-storage-DtGzLCd2.js";
import { a as mySeatIndexesOf, i as multiplayerFactsOf, n as mergeRoomGames, o as progressCount, r as multiplayerDef, t as countsForAchievements } from "./room-seats-Cux08ftV.js";
import { t as ART_CATALOG } from "./scenario-art-C13ueZXn.js";
import { i as CAMPAIGN_ART, t as HERO_ART } from "./hero-art-B0d4E6cL.js";
import { r as SIDE_STORY_ART, t as SIDE_STORIES } from "./side-stories-MX-wMtsK.js";
import { r as TEAM_UP_ART } from "./team-up-art-DvWSinwI.js";
import { t as TITLE_ART } from "./title-art-BtbCBIWf.js";
import { t as MUSIC_CATALOG } from "./music-catalog-BUwvw1-q.js";
import { c as storyFor, l as SHADOWLAND_COMIC_CREDIT, t as SAGA_VOLUMES, u as SHADOWLAND_EXTRAS } from "./story-BYbBQe1z.js";
import { t as BOOKS } from "./books-B4olIkoi.js";
import { _ as scenarioCycleOf, a as UNLOCK_CAMPAIGNS, b as villainLabelOf, c as Unlocks, g as sameProgress, i as POINTS, l as devUnlockAllFrom, m as progressOf, n as MAX_FRIENDS_WIN_POINTS, o as UNLOCK_HEROES, p as parseUnlockPrefs, r as NO_PROGRESS, s as UNLOCK_WAVES, t as DEFAULT_UNLOCK_PREFS } from "./unlocks-CShbzcl5.js";
import { t as cardDisplayName } from "./hero-names-Ca-JpI-O.js";
// src/view/how-to-play-model.ts
/**
* "How to play" (guided mode G6c part 1, `docs/guided-mode.md` §4): the learning hub Title's own menu opens, plus
* Settings' "Play the tutorial", the round debrief's "Replay a lesson" and the chips' "Aspects ▸" once G10c lands.
* Pure data plus a pure layout, the same split as `guide-chooser-model.ts`/`how-to-win-model.ts`.
*
* **Three modules**, each reading done/next state straight from the live `GuidePrefs` (`guide/guide-store.ts`)
* rather than any second copy of progress:
* - **THE BASICS**: the tutorial's real five lessons (`guide/tutorial-lessons.ts` `TUTORIAL_LESSONS`), each ✓ done
*   or "Next" — the first one not in `prefs.tutorial.lessonsDone` is the recommended one.
* - **ASPECTS**: the four playable aspects from `guide/aspects.ts` `ASPECT_GUIDES` (Basic is skipped — it has a
*   tip card, not a lesson, per §5.4's own table), each with its tagline and a done mark from
*   `prefs.aspectLessonsDone`. §5.4's `'Pool` isn't in `ASPECT_GUIDES` yet either, so nothing extra is needed here
*   to skip it.
* - **REFERENCE**: rules reference and glossary — one row, no progress state.
*
* `howToPlayModules` never throws on missing content the way `how-to-win-model.ts` does for the tutorial matchup:
* every row here is drawn from data (`TUTORIAL_LESSONS`, `ASPECT_GUIDES`) that already exists at build time, so a
* missing lesson or aspect would be a real bug caught by `tutorial-lessons.test.ts`/`aspects.test.ts`, not
* something this screen needs to guard against a second time.
*
* **Layout is two parts.** `howToPlayHeaderLayout` sizes the fixed header (Back ×, title) — never scrolled.
* `howToPlayContentLayout` sizes everything below it in *content space*: `x` absolute (screen space, already
* inset by the scene's own padding), `y` measured from the content's own top (0) — the same convention
* `McScrollRegion` (`ui/scroll-region.ts`) documents for every other scrolling screen in this app (Settings,
* Table setup). The scene wraps that in a `McScrollRegion` viewport starting just below the header, so a short
* phone screen scrolls the modules while the header stays put, and a tall desktop window shows the whole thing
* with no scrollbar at all (`McScrollRegion` clamps its own offset to 0 when the content already fits).
*/
/**
* The hub's modules, built from the live `GuidePrefs` — no second progress record. `boxPages` is the unlocked
* "New in this box" pages (`view/new-in-box-model.ts#boxPages`); the scene passes the player's own unlocks.
*/
function howToPlayModules(prefs, boxPages = []) {
	let recommendedLessonIndex = null;
	const lessons = TUTORIAL_LESSONS.map((lesson, index) => {
		const done = prefs.tutorial.lessonsDone.includes(lesson.id);
		const recommended = !done && recommendedLessonIndex === null;
		if (recommended) recommendedLessonIndex = index;
		const title = t(`howToPlay.lesson.${lesson.id}`);
		return {
			id: lesson.id,
			index: index + 1,
			title,
			done,
			recommended
		};
	});
	const aspects = ASPECT_GUIDES.filter((guide) => guide.aspect !== "basic").map((guide) => ({
		aspect: guide.aspect,
		name: t(`aspect.${guide.aspect}`),
		tagline: t(`howToPlay.tagline.${guide.aspect}`),
		done: prefs.aspectLessonsDone.includes(guide.aspect)
	}));
	return {
		lessons,
		recommendedLessonIndex,
		aspects,
		reference: {
			title: t("howToPlay.referenceTitle"),
			detail: t("howToPlay.referenceDetail")
		},
		boxes: boxPages.map((page) => ({
			id: page.id,
			title: page.title,
			summary: page.summary
		}))
	};
}
/**
* How much of How to Play is done: the five basics lessons and every aspect's Try it, the rows the hub marks ✓. What
* the "Studying Like Doctor Strange" achievement counts (`progression/achievements.ts`).
*/
function howToPlayProgressOf(prefs) {
	const modules = howToPlayModules(prefs);
	const rows = [...modules.lessons, ...modules.aspects];
	return {
		done: rows.filter((row) => row.done).length,
		total: rows.length
	};
}
/** The lesson `"Continue learning ▸"` starts — the recommended one, or lesson 1 again once every lesson is done. */
function continueLearningLesson(modules) {
	return modules.lessons[modules.recommendedLessonIndex ?? 0];
}
/** Focus order: close, every lesson row, every aspect row, reference, every box row, then Continue learning. */
function howToPlayFocusOrder(modules) {
	return [
		"close",
		...modules.lessons.map((lesson) => `lesson:${lesson.id}`),
		...modules.aspects.map((aspect) => `aspect:${aspect.aspect}`),
		"reference",
		...modules.boxes.map((box) => `box:${box.id}`),
		"continue-learning"
	];
}
// src/progression/mod-installs.ts
/**
* The mods this player has ever installed (docs/custom-content-packs.md §11.12), for the "install a mod" achievements.
* An uninstalled pack leaves nothing in the saves, so each install is noted once and kept ("ever"), like the deck
* feats (`deck-feats.ts`). Stored as `{ <pack id>: <pack kind> }` in `localStorage` (`mc-mod-installs`); it syncs
* with the other progress keys. Plain data in, plain data out: it never touches base progression or points.
*/
var NO_MOD_INSTALLS = {};
var KEY$1 = "mc-mod-installs";
/** A sane ceiling on what a hand-edited or synced record may hold. */
var MAX_ENTRIES = 500;
/** What has been noted so far; empty when storage is unreadable or the record is not the expected shape. */
function readModInstalls() {
	try {
		const raw = globalThis.localStorage?.getItem(KEY$1);
		const parsed = raw ? JSON.parse(raw) : null;
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return NO_MOD_INSTALLS;
		const out = {};
		for (const [id, kind] of Object.entries(parsed)) {
			if (Object.keys(out).length >= MAX_ENTRIES) break;
			if (typeof kind === "string") out[id] = kind;
		}
		return out;
	} catch {
		return NO_MOD_INSTALLS;
	}
}
/**
* Notes the installed packs `{ id, kind }` for good. True when any was new (and the record was written). A pack
* already noted keeps its first kind.
*/
function noteModInstalls(installed) {
	const have = readModInstalls();
	const fresh = installed.filter((pack) => !Object.hasOwn(have, pack.id));
	if (fresh.length === 0) return false;
	try {
		const next = { ...have };
		for (const pack of fresh) next[pack.id] = pack.kind;
		globalThis.localStorage?.setItem(KEY$1, JSON.stringify(next));
		notifySaveDataChanged("progress");
	} catch {}
	return true;
}
// src/progression/deck-feats.ts
/**
* The deck building feats an achievement reads (the owner, 2026-10-21): a deck built and saved, a saved deck changed
* and saved again, and a game started with a deck the player built. Saved decks can be deleted and a game's save does
* not say which deck a seat came from, so each is noted once, when it happens, and kept ("ever"), like "Unlock
* everything" (`progression.ts`).
*/
var NO_DECK_FEATS = {
	built: false,
	edited: false,
	playedBuilt: false
};
var KEY = "mc-deck-feats";
/** What has been noted so far; all false when storage is unreadable. */
function readDeckFeats() {
	try {
		const raw = globalThis.localStorage?.getItem(KEY);
		const parsed = raw ? JSON.parse(raw) : null;
		if (!parsed || typeof parsed !== "object") return NO_DECK_FEATS;
		const record = parsed;
		return {
			built: record.built === true,
			edited: record.edited === true,
			playedBuilt: record.playedBuilt === true
		};
	} catch {
		return NO_DECK_FEATS;
	}
}
/** Notes a feat for good. True when it was new. */
function noteDeckFeat(feat) {
	const feats = readDeckFeats();
	if (feats[feat]) return false;
	try {
		globalThis.localStorage?.setItem(KEY, JSON.stringify({
			...feats,
			[feat]: true
		}));
		notifySaveDataChanged("progress");
	} catch {}
	return true;
}
// src/progression/hero-quotes.ts
/**
* Each hero's line, the name of the achievement for playing a game as them (`progression/achievements.ts`, "played-*";
* the owner, 2026-10-20). Keyed by the hero's name in `UNLOCK_HEROES`; a test fails when a hero has none, so a new hero
* brings its line with it. The owner picked Captain America's, Thor's, Iron Man's, She-Hulk's and T'Challa's; the
* rest are catchphrases and famous lines from the comics and films, kept short.
*/
var HERO_QUOTES = {
	"Spider-Man (Peter Parker)": "With Great Power Comes Great Responsibility",
	"Captain Marvel": "Higher, Further, Faster",
	"She-Hulk": "I Object!",
	"Iron Man": "I Am Iron Man",
	"Black Panther (T'Challa)": "Wakanda Forever!",
	"Captain America": "I Can Do This All Day",
	"Ms. Marvel": "Embiggen!",
	Thor: "Another!",
	"Black Widow": "I've Got Red in My Ledger",
	"Doctor Strange": "Dormammu, I've Come to Bargain",
	Hulk: "Hulk Smash!",
	Hawkeye: "I Never Miss",
	"Spider-Woman": "Venom Blast!",
	"Ant-Man": "Is It Too Late to Change the Name?",
	Wasp: "Time to Sting!",
	Quicksilver: "You Didn't See That Coming?",
	"Scarlet Witch": "Chaos Magic at My Command",
	Groot: "I Am Groot",
	"Rocket Raccoon": "Ain't No Thing Like Me, Except Me",
	"Star-Lord": "Star-Lord, Legendary Outlaw",
	Gamora: "Deadliest Woman in the Galaxy",
	Drax: "Nothing Goes Over My Head",
	Venom: "We Are Venom",
	Spectrum: "Pure Light, Pure Power",
	"Adam Warlock": "The Soul Gem Guides Me",
	Nebula: "I Just Wanted a Sister",
	"War Machine": "Heavy Ordnance, Coming Through",
	Vision: "A Thing Isn't Beautiful Because It Lasts",
	Valkyrie: "Valhalla Can Wait",
	"Ghost-Spider": "Not Everyone Gets to Be Spider-Man",
	"Spider-Man (Miles Morales)": "Anyone Can Wear the Mask",
	Nova: "Nova Corps, Reporting In",
	Ironheart: "Genius, Not a Sidekick",
	"Spider-Ham": "That's All, Folks!",
	"SP//dr Suit": "Synchronization Complete",
	Colossus: "Fastball Special!",
	Shadowcat: "Walls Are Just Suggestions",
	Cyclops: "To Me, My X-Men!",
	Phoenix: "I Am Fire and Life Incarnate",
	Wolverine: "I'm the Best There Is at What I Do",
	Storm: "Do You Know What Happens to a Toad Struck by Lightning?",
	Gambit: "The Ragin' Cajun Deals the Cards",
	Rogue: "Sugah, You Don't Wanna Touch Me",
	Cable: "I Didn't Come Back in Time to Lose",
	Domino: "Lucky Me",
	Psylocke: "Meet My Psychic Knife",
	Angel: "Wings of an Archangel",
	"X-23": "Claws Out",
	Deadpool: "Maximum Effort!",
	Bishop: "I Came from the Future to Stop This",
	Magik: "Welcome to Limbo",
	Iceman: "Chill Out",
	Jubilee: "Fireworks Time!",
	Nightcrawler: "Bamf!",
	Magneto: "Magneto Was Right",
	"Maria Hill": "Agents, Report",
	"Nick Fury": "The Avengers Initiative",
	"Black Panther (Shuri)": "What Are Those?!",
	Silk: "Spider-Sense, Times Two",
	Falcon: "On Your Left",
	"Winter Soldier": "Till the End of the Line",
	Tigra: "Wrong Kind of Cat",
	Hulkling: "Kree, Skrull and All Hero",
	"Wonder Man": "Lights, Camera, Ionic Action!",
	Hercules: "The Prince of Power Has Arrived!",
	Daredevil: "The Man Without Fear",
	Echo: "I See What You're Going to Do",
	"Jessica Jones": "Alias Investigations",
	"Luke Cage": "Sweet Christmas!",
	Elektra: "Killer Instinct",
	"Iron Fist": "I Am the Immortal Iron Fist"
};
// src/progression/achievements-epic-competitive.ts
/**
* The Epic Multiplayer, Civil War Competitive and Watching and hosting achievements (#909,
* docs/multiplayer-achievements-plan.md, families `epic`, `competitive` and `hosting`). Definitions use
* `multiplayerDef` from `room-seats.ts`; `achievements.ts` concatenates this list into `ACHIEVEMENTS`.
*
* Every summary counter (`boosts`, `endState`, `competitive`) is optional: an older save without one earns nothing
* from it. Competitive games reach only the competitive achievements, through `competitiveRows`; a game this device
* played with seats on both teams (hot seat) earns none of them (the owner's provisional call).
*/
/** Mangog and the door card that a remote basic power can defeat or clear (`tt`). */
var MANGOG_ID = "55041";
var DOOR_ID = "55046";
/** Captain America's leader card (`cw`): the card "No, You Move!" redirects an attack onto. */
var CAPTAIN_AMERICA_LEADER_ID = "56137";
var COMPETITIVE_LEADERS = [
	"iron-man",
	"captain-marvel",
	"captain-america",
	"spider-woman"
];
var VETERAN_WINS = 5;
var HOST_GAMES = 10;
var THREE_TABLES = 3;
var epicOf = (row) => row.config.epic;
var isEpicRow = (row) => epicOf(row) !== void 0 || row.roomPlay?.mode === "epic";
var epicRows = (facts) => facts.rows.filter(isEpicRow);
var anyEpic = (facts, test) => epicRows(facts).some(test) ? 1 : 0;
var remoteDefeatBy = (row, cardId, power) => {
	const counters = row.summary?.boosts;
	if (!counters) return false;
	return row.mySeats.some((seat) => (counters.seats[seat]?.remoteDefeats ?? []).some((d) => d.cardId === cardId && d.power === power));
};
/** Null without a summary, and when this device held both teams' seats (hot seat) or neither. */
function myTeamGame(row) {
	const competitive = row.summary?.competitive;
	if (!competitive) return null;
	const mine = competitive.teams.filter((team) => team.playerIds.some((id) => row.mySeats.some((seat) => seat === id)));
	if (mine.length !== 1) return null;
	const team = mine[0];
	const teams = row.config.competitive?.teams ?? [];
	const firstSeat = Math.min(...team.playerIds.map((id) => Number(id.slice(1)) - 1));
	let start = 0;
	let leaderScenario;
	for (const t of teams) {
		if (firstSeat >= start && firstSeat < start + t.playerCount) leaderScenario = t.leaderScenarioId;
		start += t.playerCount;
	}
	return {
		row,
		teamId: team.teamId,
		side: team.side,
		won: team.result === "win",
		conditions: team.conditions,
		tieBroken: competitive.tieBreak?.applied === true && competitive.tieBreak.decidedBy !== null,
		leader: leaderScenario?.replace(/^(registration|resistance)-/, "") ?? null
	};
}
var myTeamGames = (facts) => facts.competitiveRows.flatMap((row) => {
	const game = myTeamGame(row);
	return game ? [game] : [];
});
var isStandardOrEpicRoom = (row) => row.roomPlay?.mode === "standard" || row.roomPlay?.mode === "epic";
var flag$1 = (on) => progressCount(on ? 1 : 0, 1);
var EPIC_COMPETITIVE_ACHIEVEMENTS = [
	multiplayerDef({
		id: "epic-finished",
		name: "Pod Person",
		description: "Finish an Epic Multiplayer game.",
		family: "epic",
		points: 50,
		measure: (facts) => flag$1(epicRows(facts).length > 0)
	}),
	multiplayerDef({
		id: "epic-loki-final-blow",
		name: "Shatter the Illusion",
		description: "Be the table that lands the final blow on the shared Loki in an Epic Multiplayer game.",
		family: "epic",
		points: 150,
		measure: (facts) => flag$1(anyEpic(facts, (row) => {
			const end = row.summary?.endState;
			return end?.groupId != null && end.lokiDefeatedByGroup === end.groupId;
		}) === 1)
	}),
	multiplayerDef({
		id: "epic-mangog-remote",
		name: "Mangog Hunter",
		description: "Defeat Mangog with a remote attack from another table in an Epic Multiplayer game.",
		family: "epic",
		points: 100,
		measure: (facts) => flag$1(anyEpic(facts, (row) => remoteDefeatBy(row, MANGOG_ID, "attack")) === 1)
	}),
	multiplayerDef({
		id: "epic-door-remote",
		name: "Door Stop",
		description: "Clear a door with a remote thwart from another table in an Epic Multiplayer game.",
		family: "epic",
		points: 100,
		measure: (facts) => flag$1(anyEpic(facts, (row) => remoteDefeatBy(row, DOOR_ID, "thwart")) === 1)
	}),
	multiplayerDef({
		id: "epic-three-tables",
		name: "Tables Turned",
		description: "Win an Epic Multiplayer game with three or more tables in the pod.",
		family: "epic",
		points: 150,
		measure: (facts) => flag$1(anyEpic(facts, (row) => row.won && (epicOf(row)?.groupsInGame ?? row.roomPlay?.epic?.tables ?? 0) >= THREE_TABLES) === 1)
	}),
	multiplayerDef({
		id: "competitive-both-sides",
		name: "Pick a Side",
		description: "Play a Civil War Competitive game on the Registration side and one on the Resistance side.",
		family: "competitive",
		points: 50,
		showProgress: true,
		measure: (facts) => progressCount(new Set(myTeamGames(facts).flatMap((g) => g.side ? [g.side] : [])).size, 2)
	}),
	multiplayerDef({
		id: "competitive-leader-down",
		name: "Leader Down",
		description: "Defeat the enemy leader in a Civil War Competitive game.",
		family: "competitive",
		points: 100,
		measure: (facts) => flag$1(myTeamGames(facts).some((g) => g.conditions.includes("enemyLeaderDefeated")))
	}),
	multiplayerDef({
		id: "competitive-tie-break",
		name: "Tie-Breaker",
		description: "Win a Civil War Competitive game that the tie-break decided.",
		family: "competitive",
		points: 100,
		measure: (facts) => flag$1(myTeamGames(facts).some((g) => g.won && g.tieBroken))
	}),
	multiplayerDef({
		id: "competitive-no-you-move",
		name: "No, You Move!",
		description: "Have the enemy leader's attack on your team moved onto Captain America in a Civil War Competitive game.",
		family: "competitive",
		points: 50,
		measure: (facts) => flag$1(myTeamGames(facts).some((g) => (g.row.summary?.boosts?.leaderRedirects[g.teamId] ?? []).includes(CAPTAIN_AMERICA_LEADER_ID)))
	}),
	multiplayerDef({
		id: "competitive-veteran",
		name: "Civil War Veteran",
		description: `Win ${VETERAN_WINS} Civil War Competitive games with each of the four leaders.`,
		family: "competitive",
		points: 250,
		showProgress: true,
		measure: (facts) => {
			const wins = myTeamGames(facts).filter((g) => g.won);
			const current = COMPETITIVE_LEADERS.reduce((sum, leader) => sum + Math.min(VETERAN_WINS, wins.filter((g) => g.leader === leader).length), 0);
			return progressCount(current, COMPETITIVE_LEADERS.length * VETERAN_WINS);
		}
	}),
	multiplayerDef({
		id: "watch-to-end",
		name: "Front Row Seat",
		description: "Watch a friend's live game through to the end.",
		family: "hosting",
		points: 25,
		measure: (facts) => progressCount(facts.watched, 1)
	}),
	multiplayerDef({
		id: "host-10",
		name: "Game Night Host",
		description: `Host ${HOST_GAMES} finished online games.`,
		family: "hosting",
		points: 100,
		showProgress: true,
		measure: (facts) => progressCount(facts.hostedRows.filter(isStandardOrEpicRoom).length, HOST_GAMES)
	})
];
// src/progression/achievements-feats.ts
/**
* The one-game feats (#909, docs/multiplayer-achievements-plan.md, family `feats`). Definitions use `multiplayerDef`
* from `room-seats.ts`; `achievements.ts` concatenates this list into `ACHIEVEMENTS`.
*
* Every feat reads the finished games that count (`facts.rows`), for the seats this device held: a game played alone
* has every seat mine, a room game only its own. A counter missing from an older summary earns nothing.
*/
/** My seats' feat counters in a row; empty when the summary has none (an older save). */
var featsOf = (row) => {
	const feats = row.summary?.feats;
	if (!feats) return [];
	return row.mySeats.flatMap((seat) => {
		const found = feats[seat];
		return found ? [found] : [];
	});
};
var boostsOf = (row) => {
	const seats = row.summary?.boosts?.seats;
	if (!seats) return [];
	return row.mySeats.flatMap((seat) => {
		const found = seats[seat];
		return found ? [found] : [];
	});
};
var mySeatIds = (row) => new Set(row.mySeats);
var myWinners = (row) => (row.summary?.endState?.winners ?? []).filter((w) => mySeatIds(row).has(w.playerId));
var sum = (values) => values.reduce((a, b) => a + b, 0);
var best = (values) => values.reduce((a, b) => Math.max(a, b), 0);
/** A one-time feat: earned when any counted game passes `test`. */
var feat = (id, name, description, points, test, extra = {}) => multiplayerDef({
	id,
	name,
	description,
	family: "feats",
	points,
	...extra,
	measure: (facts) => ({
		current: facts.rows.some(test) ? 1 : 0,
		target: 1
	})
});
/** A feat that needs a win as well. */
var wonWith = (test) => (row) => row.won && test(row);
var FEATS_ACHIEVEMENTS = [
	feat("feat-full-health", "Not a Scratch", "Win with one of your heroes at full hit points.", 100, wonWith((row) => myWinners(row).some((w) => w.hitPoints !== null && w.hitPoints === w.maxHitPoints))),
	feat("feat-over-printed-hp", "Plenty to Spare", "Win with one of your heroes above the hit points printed on its card.", 100, wonWith((row) => myWinners(row).some((w) => w.hitPoints !== null && w.hitPoints > w.printedHitPoints))),
	feat("feat-surrounded", "Surrounded", "Have 3 or more minions engaged with one of your heroes at once.", 50, (row) => best(featsOf(row).map((f) => f.maxEngagedMinions)) >= 3),
	feat("feat-clean-sweep", "Clean Sweep", "Win with no minions left in play.", 50, wonWith((row) => row.summary?.endState?.minionsInPlayAtEnd === 0)),
	feat("feat-case-closed", "Case Closed", "Win with no side schemes left in play.", 50, wonWith((row) => row.summary?.endState?.sideSchemesInPlayAtEnd === 0)),
	feat("feat-overkill-5", "Overkill", "Deal 5 or more damage beyond what an enemy had left in one hit.", 100, (row) => best(featsOf(row).map((f) => f.maxExcess)) >= 5),
	feat("feat-minions-8", "Bloodthirsty", "Defeat 8 or more minions in one game.", 100, (row) => sum(featsOf(row).map((f) => f.minionsDefeated)) >= 8),
	feat("feat-trophy-case", "Trophy Case", "Finish a game with 3 or more cards in the victory display.", 100, (row) => (row.summary?.endState?.victoryDisplayCount ?? 0) >= 3),
	feat("chain-reaction", "Chain Reaction", "Reveal 3 encounter cards in a row, each one surging into the next.", 0, (row) => best(featsOf(row).map((f) => f.maxSurgeChain)) >= 3, {
		rewardPackId: "pack-chain-reaction",
		family: "funny"
	}),
	feat("feat-deck-reset-2", "Deck Goes Brrr", "Run your deck out and reset it twice in one game.", 50, (row) => best(featsOf(row).map((f) => f.deckResets)) >= 2),
	feat("feat-stun-defeat", "Stop, Drop and Punch", "Stun a minion and defeat it in the same turn.", 50, (row) => sum(featsOf(row).map((f) => f.stunDefeats)) >= 1),
	feat("feat-pacifist", "Pacifist", "Win without your heroes defeating a single minion.", 150, wonWith((row) => {
		const feats = featsOf(row);
		return feats.length > 0 && sum(feats.map((f) => f.minionsDefeated)) === 0;
	})),
	feat("feat-big-spender", "Big Spender", "Pay 6 or more resources for one card.", 50, (row) => best(featsOf(row).map((f) => f.maxPaidForOneCard)) >= 6),
	feat("feat-full-supports", "Saving It for Later", "Win with 2 or more of your supports still holding all their uses.", 100, wonWith((row) => {
		const mine = mySeatIds(row);
		return sum((row.summary?.endState?.seats ?? []).filter((s) => mine.has(s.playerId)).map((s) => s.fullUsesSupports)) >= 2;
	})),
	feat("feat-ally-final-blow", "Giant Slayer", "Win with an ally dealing the villain's last damage.", 100, wonWith((row) => {
		const summary = row.summary;
		const blow = summary?.finalBlowCardId;
		if (!summary || !blow) return false;
		const seats = summary.seats ?? [];
		return row.mySeatIndexes.some((i) => seats[i]?.identityCardId === summary.finalBlowBy) && row.mySeatIndexes.some((i) => (seats[i]?.allyDamage?.[blow] ?? 0) > 0);
	})),
	feat("feat-tough-as-nails", "Tough as Nails", "Win without any of your heroes dropping below half their hit points.", 150, wonWith((row) => {
		const feats = featsOf(row);
		return feats.length > 0 && feats.every((f) => !f.fellBelowHalf);
	})),
	feat("feat-villain-phase-win", "Come at Me, Bro", "Win during the villain phase.", 100, wonWith((row) => row.summary?.endState?.endPhase === "villain")),
	feat("feat-lucky-charm", "Lucky Charm", "Have 3 attacks in a row against you where every boost card is blank.", 50, (row) => best(boostsOf(row).map((b) => b.luckyStreakMax)) >= 3),
	feat("cursed-boosts", "Cursed", "Have 2 or more boost cards with 3 or more icons turn up against you in one game.", 0, (row) => sum(boostsOf(row).map((b) => b.bigBoosts)) >= 2, {
		rewardPackId: "pack-cursed",
		family: "funny"
	}),
	feat("feat-own-obligation", "Not Today, Life", "Remove your own hero's obligation from the game.", 50, (row) => featsOf(row).some((f) => f.ownObligationRemoved))
];
// src/progression/achievements-together.ts
var roomRows = (f) => f.rows.filter((row) => row.roomPlay !== void 0);
var once = (earned) => progressCount(earned ? 1 : 0, 1);
/** A counter summed over this device's seats in one game; 0 when the summary carries none. */
var mine = (row, counter) => row.mySeats.reduce((sum, seat) => sum + (row.summary?.together?.[seat]?.[counter] ?? 0), 0);
/** One game where this device's seats reached `target` of a counter between them. */
var inOneGame = (counter, target) => (f) => once(f.rows.some((row) => mine(row, counter) >= target));
var BEST_FRIEND_WINS = 10;
var STRICT_WINS = 5;
var CHAT_SENT = 50;
var TOGETHER_ACHIEVEMENTS = [
	multiplayerDef({
		id: "room-four-players",
		name: "Assemble!",
		description: "Win a game in a room with four players.",
		family: "together",
		points: 100,
		measure: (f) => once(roomRows(f).some((row) => row.won && row.config.players.length === 4))
	}),
	multiplayerDef({
		id: "room-tag-team-10",
		name: "Tag Team",
		description: "Win 10 room games with the same friend.",
		family: "together",
		points: 150,
		showProgress: true,
		measure: (f) => {
			const wins = /* @__PURE__ */ new Map();
			for (const row of roomRows(f)) {
				if (!row.won) continue;
				for (const friend of new Set(row.roomPlay?.friends ?? [])) wins.set(friend, (wins.get(friend) ?? 0) + 1);
			}
			return progressCount(Math.max(0, ...wins.values()), BEST_FRIEND_WINS);
		}
	}),
	multiplayerDef({
		id: "room-takeover-away",
		name: "No One Left Behind",
		description: "Win a room game after taking over the seat of a player who stepped away.",
		family: "together",
		points: 100,
		measure: (f) => once(roomRows(f).some((row) => row.won && row.roomPlay?.tookOver.some((t) => t.reason === "away")))
	}),
	multiplayerDef({
		id: "room-takeover-left",
		name: "I Got This",
		description: "Win a room game after taking over the seat of a player who left the room.",
		family: "together",
		points: 100,
		measure: (f) => once(roomRows(f).some((row) => row.won && row.roomPlay?.tookOver.some((t) => t.reason === "left")))
	}),
	multiplayerDef({
		id: "room-chat-50",
		name: "Talk It Out",
		description: "Send 50 chat messages in room games.",
		family: "together",
		points: 50,
		showProgress: true,
		measure: (f) => progressCount(roomRows(f).reduce((sum, row) => sum + (row.roomPlay?.chatSent ?? 0), 0), CHAT_SENT)
	}),
	multiplayerDef({
		id: "room-strict-5",
		name: "Strict Rules Club",
		description: "Win 5 room games played with Strict rules.",
		family: "together",
		points: 100,
		showProgress: true,
		measure: (f) => progressCount(roomRows(f).filter((row) => row.won && row.roomPlay?.strict).length, STRICT_WINS)
	}),
	multiplayerDef({
		id: "together-avenge-me",
		name: "Avenge Me!",
		description: "Win a game after one of your heroes was defeated.",
		family: "together",
		points: 50,
		measure: (f) => once(f.rows.some((row) => row.won && row.mySeatIndexes.some((i) => row.summary?.seats?.[i]?.defeated === true)))
	}),
	multiplayerDef({
		id: "together-upgrade-given",
		name: "It's Dangerous to Go Alone",
		description: "Play an upgrade onto another player's hero.",
		family: "together",
		points: 50,
		measure: inOneGame("upgradesGiven", 1)
	}),
	multiplayerDef({
		id: "together-oops",
		name: "Oops, That One's Yours",
		description: "Put a minion into play that then attacks another player's hero.",
		family: "funny",
		rewardPackId: "pack-oops-thats-yours",
		points: 0,
		measure: inOneGame("oopsMinions", 1)
	}),
	multiplayerDef({
		id: "together-get-behind-me",
		name: "Get Behind Me!",
		description: "Cancel a treachery that was revealed for another player.",
		family: "together",
		points: 50,
		measure: inOneGame("cancelledForOthers", 1)
	}),
	multiplayerDef({
		id: "together-human-shield",
		name: "Human Shield",
		description: "Defend another player three times in one game.",
		family: "together",
		points: 50,
		measure: inOneGame("defendedForOthers", 3)
	}),
	multiplayerDef({
		id: "together-combat-medic",
		name: "Combat Medic",
		description: "Heal 6 damage from other players' heroes in one game.",
		family: "together",
		points: 50,
		measure: inOneGame("healedOthers", 6)
	}),
	multiplayerDef({
		id: "together-alliance-paid",
		name: "Assemble the Wallets",
		description: "Play a card that two or more players paid for together.",
		family: "together",
		points: 50,
		measure: inOneGame("multiPayerPlays", 1)
	}),
	multiplayerDef({
		id: "together-kill-steal",
		name: "Kill Steal",
		description: "Defeat a minion that is engaged with another player.",
		family: "together",
		points: 25,
		measure: inOneGame("killSteals", 1)
	}),
	multiplayerDef({
		id: "together-care-package",
		name: "Care Package",
		description: "Make other players draw 5 cards in one game.",
		family: "together",
		points: 50,
		measure: inOneGame("drewForOthers", 5)
	}),
	multiplayerDef({
		id: "together-sticky-fingers",
		name: "Sticky Fingers",
		description: "Take a card from another player's deck or discard pile.",
		family: "together",
		points: 50,
		measure: inOneGame("takenFromOthers", 1)
	}),
	multiplayerDef({
		id: "together-friendly-fire",
		name: "Friendly Fire",
		description: "Defeat a side scheme whose damage lands on a friend's hero who was already low.",
		family: "funny",
		rewardPackId: "pack-friendly-fire",
		points: 0,
		measure: inOneGame("friendlyFire", 1)
	})
];
// ../../art/extras/kingpin-transferred.jpg?url
var kingpin_transferred_default = "/assets/kingpin-transferred-CcdotggX.jpg";
// ../../art/extras/psylocke-and-angel.png?url
var psylocke_and_angel_default = "/assets/psylocke-and-angel-BDuyGRIk.png";
// src/art/extras-art.ts
function parseExtrasArt(files) {
	return Object.keys(files).sort().flatMap((path) => {
		const underArt = path.slice(path.lastIndexOf("art/extras/") + 11);
		if (underArt.includes("/")) return [];
		return [{
			key: `extras-art:${underArt}`,
			url: files[path]
		}];
	});
}
var EXTRAS_ART = parseExtrasArt(/* @__PURE__ */ Object.assign({
	"../../../../art/extras/kingpin-transferred.jpg": kingpin_transferred_default,
	"../../../../art/extras/psylocke-and-angel.png": psylocke_and_angel_default
}));
var SMALL_WORDS = /* @__PURE__ */ new Set([
	"a",
	"an",
	"and",
	"at",
	"for",
	"in",
	"of",
	"on",
	"or",
	"the",
	"to",
	"vs"
]);
/** "psylocke-and-angel.png" → "Psylocke and Angel": title case, small words lowercase unless first. */
function extrasArtTitle(key) {
	return (key.split(/[/:]/).at(-1) ?? key).replace(/\.[^.]+$/, "").split(/[-_\s]+/).filter(Boolean).map((word, i) => i > 0 && SMALL_WORDS.has(word.toLowerCase()) ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}
// src/progression/team-up-trophies.ts
var TEAM_UP_TROPHIES = [
	{
		slug: "angel-psylocke",
		heroes: ["Angel", "Psylocke"],
		name: "Wings and Blades"
	},
	{
		slug: "ant-man-wasp",
		heroes: ["Ant-Man", "Wasp"],
		name: "Small Talk"
	},
	{
		slug: "black-panther-shuri-black-panther-t-challa",
		heroes: ["Black Panther (T'Challa)", "Black Panther (Shuri)"],
		name: "Two Panthers, One Throne"
	},
	{
		slug: "black-widow-winter-soldier",
		heroes: ["Black Widow", "Winter Soldier"],
		name: "Cold War Sweethearts"
	},
	{
		slug: "cable-deadpool",
		heroes: ["Cable", "Deadpool"],
		name: "Worst Roommates in Any Timeline"
	},
	{
		slug: "captain-america-winter-soldier",
		heroes: ["Captain America", "Winter Soldier"],
		name: "Till the End of the Line"
	},
	{
		slug: "cindy-moon-peter-parker",
		heroes: ["Spider-Man (Peter Parker)", "Silk"],
		name: "Bitten by the Same Spider"
	},
	{
		slug: "colossus-shadowcat",
		heroes: ["Colossus", "Shadowcat"],
		name: "Through Walls, Two Ways"
	},
	{
		slug: "colossus-wolverine",
		heroes: ["Colossus", "Wolverine"],
		name: "Fastball Special"
	},
	{
		slug: "cyclops-phoenix",
		heroes: ["Cyclops", "Phoenix"],
		name: "Summers Vacation"
	},
	{
		slug: "daredevil-echo",
		heroes: ["Daredevil", "Echo"],
		name: "Hell's Kitchen Patrol"
	},
	{
		slug: "gambit-rogue",
		heroes: ["Gambit", "Rogue"],
		name: "Hands Off, Chère"
	},
	{
		slug: "gamora-nebula",
		heroes: ["Gamora", "Nebula"],
		name: "Sisters, Eventually"
	},
	{
		slug: "groot-rocket-raccoon",
		heroes: ["Groot", "Rocket Raccoon"],
		name: "We Are Groot"
	},
	{
		slug: "gwen-stacy-miles-morales",
		heroes: ["Ghost-Spider", "Spider-Man (Miles Morales)"],
		name: "Different Earths, Same Web"
	},
	{
		slug: "hercules-thor",
		heroes: ["Hercules", "Thor"],
		name: "Olympus Meets Asgard"
	},
	{
		slug: "iron-man-war-machine",
		heroes: ["Iron Man", "War Machine"],
		name: "Two Suits, One Tab"
	},
	{
		slug: "jubilee-wolverine",
		heroes: ["Jubilee", "Wolverine"],
		name: "Mall Rat and the Old Man"
	},
	{
		slug: "maria-hill-nick-fury",
		heroes: ["Maria Hill", "Nick Fury"],
		name: "Director's Cut"
	},
	{
		slug: "phoenix-storm",
		heroes: ["Phoenix", "Storm"],
		name: "Omega-Level Girls' Night"
	},
	{
		slug: "quicksilver-scarlet-witch",
		heroes: ["Quicksilver", "Scarlet Witch"],
		name: "Twin Trouble"
	}
];
/** The trophy's id, which its Extras picture opens with. */
var teamUpTrophyId = (trophy) => `teamup-${trophy.slug}`;
/** "Thor and She-Hulk". */
var teamUpPairLabel = (trophy) => trophy.heroes.join(" and ");
// src/progression/extras.ts
var NO_EXTRAS_PROGRESS = {
	playedHeroIds: [],
	playedScenarioIds: [],
	wonScenarioIds: [],
	lostScenarioIds: [],
	reachedIssues: [],
	startedCampaignIds: [],
	wonCampaignIds: [],
	earnedAchievementIds: [],
	heroWins: {},
	scenarioWins: {},
	cardWins: {},
	wonGameIds: []
};
/**
* The save statuses of a game that has ended. An `active` game is still being played, however many are (#276), so it
* opens nothing yet: Game over announces the files a game opens when it ends. `incompatible` never loads.
*/
/** `tie`: a competitive game (issue #883), played and neither won nor lost. */
var ENDED = /* @__PURE__ */ new Set([
	"won",
	"lost",
	"tie",
	"abandoned"
]);
var unique = (ids) => [...new Set(ids)].sort();
/** How many of `games` name each id, each game counted once for an id; sorted, so two tallies compare equal as JSON. */
function tally(games) {
	const counts = /* @__PURE__ */ new Map();
	for (const ids of games) for (const id of new Set(ids)) counts.set(id, (counts.get(id) ?? 0) + 1);
	return Object.fromEntries([...counts].sort(([a], [b]) => a < b ? -1 : 1));
}
var issueKey = (campaignId, nodeId) => `${campaignId}/${nodeId}`;
/** A seat's hero: its identity card, or its precon's. Null for a precon this build doesn't know. */
function identityOfSeat(seat) {
	if ("identityCardId" in seat && typeof seat.identityCardId === "string") return seat.identityCardId;
	if ("starterDeckId" in seat && typeof seat.starterDeckId === "string") {
		const deck = POOL_STARTER_DECKS.find((candidate) => candidate.id === seat.starterDeckId);
		return deck ? deck.identityCardId : null;
	}
	return null;
}
/** Progress from the same two storage listings `progressOf` (`unlocks.ts`) reads. */
function extrasProgressOf(saves, allCampaigns, earnedAchievementIds = []) {
	const campaigns = allCampaigns.filter((run) => run.pack === void 0 && !isAdjustedCampaign(run));
	const ended = mergeRoomGames(saves).filter((save) => ENDED.has(save.status) && !isLessonSave(save) && !isCustomSave(save) && !isAdjustedSave(save) && save.roomPlay?.cheats !== true);
	const isMine = (save, index) => save.roomPlay ? save.roomPlay.mySeats.includes(`p${index + 1}`) : save.config.room === void 0;
	/** The heroes of the seats this device held (every seat, outside a room row). */
	const myHeroes = (save) => save.config.players.filter((_, index) => isMine(save, index)).map(identityOfSeat).filter((id) => id !== null);
	const results = ended.filter((save) => !isCompetitiveSave(save));
	const won = results.filter((save) => save.status === "won");
	return {
		playedHeroIds: unique(ended.flatMap(myHeroes)),
		playedScenarioIds: unique(ended.map((save) => save.config.scenarioId)),
		wonScenarioIds: unique(won.map((save) => save.config.scenarioId)),
		lostScenarioIds: unique(results.filter((save) => save.status === "lost").map((save) => save.config.scenarioId)),
		reachedIssues: unique(campaigns.flatMap((run) => [...Object.keys(run.position.resolved).map((nodeId) => issueKey(run.campaignId, nodeId)), ...run.position.nextNodeId ? [issueKey(run.campaignId, run.position.nextNodeId)] : []])),
		startedCampaignIds: unique(campaigns.map((run) => run.campaignId)),
		wonCampaignIds: unique(campaigns.filter((run) => run.status === "won").map((run) => run.campaignId)),
		earnedAchievementIds: unique(earnedAchievementIds),
		heroWins: tally(won.map(myHeroes)),
		scenarioWins: tally(won.map((save) => [save.config.scenarioId])),
		cardWins: tally(won.map((save) => (save.summary?.seats ?? []).filter((_, index) => isMine(save, index)).flatMap((seat) => seat.deck.map(winCardOf)))),
		wonGameIds: unique(won.flatMap((save) => save.id ? [save.id] : []))
	};
}
/**
* `progress` with one more ended game, for Game over to say what it opened before storage has caught up. A
* concession is stored as `abandoned`: played, but neither won nor lost.
*/
function withEndedGame(progress, game) {
	const counted = game.gameId != null && progress.wonGameIds.includes(game.gameId);
	const plusWin = (counts, ids) => game.result === "win" && !counted ? {
		...counts,
		...Object.fromEntries(ids.map((id) => [id, (counts[id] ?? 0) + 1]))
	} : counts;
	return {
		...progress,
		heroWins: plusWin(progress.heroWins, game.heroIds),
		scenarioWins: plusWin(progress.scenarioWins, [game.scenarioId]),
		cardWins: plusWin(progress.cardWins, [...new Set((game.deckCardIds ?? []).map(winCardOf))]),
		playedHeroIds: unique([...progress.playedHeroIds, ...game.heroIds]),
		playedScenarioIds: unique([...progress.playedScenarioIds, game.scenarioId]),
		wonScenarioIds: game.result === "win" ? unique([...progress.wonScenarioIds, game.scenarioId]) : progress.wonScenarioIds,
		lostScenarioIds: game.result === "loss" ? unique([...progress.lostScenarioIds, game.scenarioId]) : progress.lostScenarioIds
	};
}
/** How many entries, and pictures inside already-open entries, `after` opens that `before` hadn't. */
function extrasNewsBetween(before, after) {
	let count = 0;
	for (const entry of Object.values(EXTRAS_ENTRIES).flat()) {
		if (!after.isOpen(entry.unlock)) continue;
		if (!before.isOpen(entry.unlock)) {
			count += 1;
			continue;
		}
		count += after.openSlides(entry.content).length - before.openSlides(entry.content).length;
	}
	return count;
}
/** `short` is a phone's tab label, where eight tabs share 390px: four letters each. */
var EXTRAS_TABS = [
	{
		id: "stories",
		label: "Stories",
		short: "Tale"
	},
	{
		id: "side",
		label: "Side Stories",
		short: "Side"
	},
	{
		id: "books",
		label: "Rulebooks",
		short: "Rule"
	},
	{
		id: "heroes",
		label: "Heroes",
		short: "Hero"
	},
	{
		id: "villains",
		label: "Villains",
		short: "Foes"
	},
	{
		id: "art",
		label: "Artwork",
		short: "Art"
	},
	{
		id: "promos",
		label: "Promos",
		short: "Card"
	},
	{
		id: "music",
		label: "Music",
		short: "Song"
	}
];
var cardName = (id) => CARDS_BY_ID.get(id)?.name ?? id;
/** A hero's name, told apart from a second hero of that name (Spider-Man, Miles Morales). */
var heroName = (id) => {
	const card = CARDS_BY_ID.get(id);
	return card ? cardDisplayName(card) : id;
};
var packName = (code) => POOL_PACKS.find((pack) => pack.code === code)?.name ?? code;
var campaignName = (campaignId) => SAGA_VOLUMES.find((volume) => volume.campaignId === campaignId)?.name ?? campaignId;
/**
* What a scenario-keyed hint calls the scenario: its own name when its villain is chosen per game (`villainOptions`: a
* random draw in Shadowland's Dark Protégé, a player's pick in Fear No Evil) or the box's win is not a villain's defeat
* (Shadow Labyrinth is won on the scheme), where "Beat <villain>" would name a card the player may never meet. Null
* keeps the villain's label.
*/
function scenarioNamedHint(scenarioId) {
	const scenario = POOL_SCENARIOS.find((s) => s.id === scenarioId);
	if (!scenario) return null;
	return scenario.villainOptions || scenario.packCode === "shadowland" ? scenario.name : null;
}
/** How to open something, in the same "Beat Rhino" voice as the unlock path's own hints. `wins` is how far along it is. */
function unlockHint(unlock, wins = null) {
	const soFar = wins === null || !("wins" in unlock) ? "" : `${wins}/${unlock.wins}: `;
	switch (unlock.kind) {
		case "heroWins": return `${soFar}${t("extras.hint.heroWins", {
			wins: unlock.wins,
			hero: heroName(unlock.identityCardId)
		})}`;
		case "scenarioWins": {
			const names = unlock.scenarioIds.map((id) => scenarioNamedHint(id));
			return names.every((name) => name !== null) ? `${soFar}${t("extras.hint.scenarioWinsNamed", {
				names: names.join(t("extras.hint.or")),
				wins: unlock.wins
			})}` : `${soFar}${t("extras.hint.scenarioWinsBeat", {
				villain: villainLabelOf(unlock.scenarioIds[0]),
				wins: unlock.wins
			})}`;
		}
		case "cardWins": return `${soFar}${t("extras.hint.cardWins", {
			wins: unlock.wins,
			card: cardName(unlock.cardIds[0])
		})}`;
		case "always": return t("extras.hint.always");
		case "heroPlayed": return t("extras.hint.heroPlayed", { hero: cardName(unlock.identityCardId) });
		case "scenarioPlayed": {
			const named = scenarioNamedHint(unlock.scenarioId);
			return named ? t("extras.hint.scenarioPlayedNamed", { scenario: named }) : t("extras.hint.scenarioPlayedVillain", { villain: villainLabelOf(unlock.scenarioId) });
		}
		case "scenarioWon": {
			const named = scenarioNamedHint(unlock.scenarioId);
			return named ? t("extras.hint.scenarioWonNamed", { scenario: named }) : t("extras.hint.scenarioWonVillain", { villain: villainLabelOf(unlock.scenarioId) });
		}
		case "scenarioLost": {
			const named = scenarioNamedHint(unlock.scenarioId);
			return named ? t("extras.hint.scenarioLostNamed", { scenario: named }) : t("extras.hint.scenarioLostVillain", { villain: villainLabelOf(unlock.scenarioId) });
		}
		case "packWon": return t("extras.hint.packWon", { pack: packName(unlock.packCode) });
		case "packLost": return t("extras.hint.packLost", { pack: packName(unlock.packCode) });
		case "anyWin": return t("extras.hint.anyWin");
		case "anyLoss": return t("extras.hint.anyLoss");
		case "issueReached": return unlock.issue <= 1 ? t("extras.hint.campaignStart", { campaign: campaignName(unlock.campaignId) }) : t("extras.hint.issueReached", {
			issue: unlock.issue,
			campaign: campaignName(unlock.campaignId)
		});
		case "campaignStarted": return t("extras.hint.campaignStart", { campaign: campaignName(unlock.campaignId) });
		case "campaignWon": {
			const name = campaignName(unlock.campaignId);
			return t(name.startsWith("The ") ? "unlock.completeCampaignThe" : "unlock.completeCampaign", { campaign: name });
		}
		case "achievement": return t("extras.hint.achievement", { achievement: ACHIEVEMENTS.find((a) => a.id === unlock.achievementId)?.name ?? unlock.achievementId });
		case "any": return unlock.of.length > 0 ? unlockHint(unlock.of[0]) : t("extras.hint.always");
	}
}
/** The one answer to "is this open?" for the Extras screen. */
var Extras = class {
	progress;
	/** Settings ▸ Unlocks' "Unlock everything", or `?unlock=all`: every extra is open. */
	everything;
	#sets;
	constructor(progress, options = {}) {
		this.progress = progress;
		this.everything = options.everything ?? false;
		this.#sets = {
			heroes: new Set(progress.playedHeroIds),
			played: new Set(progress.playedScenarioIds),
			won: new Set(progress.wonScenarioIds),
			lost: new Set(progress.lostScenarioIds),
			issues: new Set(progress.reachedIssues),
			started: new Set(progress.startedCampaignIds),
			completed: new Set(progress.wonCampaignIds),
			achievements: new Set(progress.earnedAchievementIds)
		};
	}
	isOpen(unlock) {
		if (this.everything) return true;
		const s = this.#sets;
		switch (unlock.kind) {
			case "always": return true;
			case "heroPlayed": return s.heroes.has(unlock.identityCardId);
			case "scenarioPlayed": return s.played.has(unlock.scenarioId);
			case "scenarioWon": return s.won.has(unlock.scenarioId);
			case "scenarioLost": return s.lost.has(unlock.scenarioId);
			case "packWon": return scenariosOfPack(unlock.packCode).some((id) => s.won.has(id));
			case "packLost": return scenariosOfPack(unlock.packCode).some((id) => s.lost.has(id));
			case "anyWin": return s.won.size > 0;
			case "anyLoss": return s.lost.size > 0;
			case "issueReached": return s.issues.has(issueKey(unlock.campaignId, unlock.nodeId)) || s.completed.has(unlock.campaignId);
			case "campaignStarted": return s.started.has(unlock.campaignId);
			case "campaignWon": return s.completed.has(unlock.campaignId);
			case "achievement": return s.achievements.has(unlock.achievementId);
			case "any": return unlock.of.some((one) => this.isOpen(one));
			case "heroWins":
			case "scenarioWins":
			case "cardWins": return this.winsToward(unlock) >= unlock.wins;
		}
	}
	/** The wins so far toward a promo card; null for anything else. */
	winsToward(unlock) {
		const { heroWins, scenarioWins, cardWins } = this.progress;
		if (unlock.kind === "heroWins") return heroWins[unlock.identityCardId] ?? 0;
		if (unlock.kind === "scenarioWins") return unlock.scenarioIds.reduce((sum, id) => sum + (scenarioWins[id] ?? 0), 0);
		if (unlock.kind === "cardWins") return cardWins[winCardOf(unlock.cardIds[0])] ?? 0;
		return null;
	}
	/** A gallery's slides the player has opened, in order. */
	openSlides(content) {
		return content.kind === "gallery" ? content.slides.filter((slide) => this.isOpen(slide.unlock)) : [];
	}
	/** How many of a tab's entries are open, for the tab's "3/17" count. */
	countOf(entries) {
		return {
			open: entries.filter((entry) => this.isOpen(entry.unlock)).length,
			total: entries.length
		};
	}
};
var scenariosOfPack = (packCode) => POOL_SCENARIOS.filter((scenario) => scenario.packCode === packCode).map((s) => s.id);
/** The soundtrack's song titles, by the track's path under `music/` (the names in `music/soundtrack/`). */
var TRACK_TITLES = {
	"title/main-title.mp3": "Main Title",
	"gameplay/default-in-battle.mp3": "To Battle We Assemble",
	"outcomes/victory.mp3": "Victory Fanfare",
	"outcomes/defeat.mp3": "Sorrowful Defeat",
	"scenarios/rhino/battle.mp3": "Nothing Stops the Rhino",
	"scenarios/rhino/villain-loses.mp3": "The Rhino Has Fallen",
	"scenarios/rhino/villain-wins.mp3": "The Rhino Prevails",
	"scenarios/klaw/battle.mp3": "The Sound of Vibranium",
	"scenarios/klaw/villain-loses.mp3": "Silence, at Last",
	"scenarios/klaw/villain-wins.mp3": "Master of Sound",
	"scenarios/risky-business/battle.mp3": "Hostile Takeover",
	"scenarios/risky-business/villain-loses.mp3": "Stock in Freefall",
	"scenarios/risky-business/villain-wins.mp3": "Osborn Always Wins",
	"scenarios/mutagen-formula/battle.mp3": "Pumpkin Bombs Over Manhattan",
	"scenarios/mutagen-formula/villain-loses.mp3": "The Glider Goes Down",
	"scenarios/mutagen-formula/villain-wins.mp3": "A City of Goblins",
	"scenarios/ultron/battle.mp3": "Endless Drones",
	"scenarios/ultron/villain-loses.mp3": "Signal Lost",
	"scenarios/ultron/villain-wins.mp3": "Humanity Obsolete",
	"scenarios/crossbones/battle.mp3": "Concrete Engagement",
	"scenarios/crossbones/villain-loses.mp3": "When the Siege Breaks",
	"scenarios/crossbones/villain-wins.mp3": "Calculated Finality",
	"scenarios/red-skull/battle.mp3": "Hail the Skull",
	"scenarios/red-skull/villain-loses.mp3": "Cut Off One Head",
	"scenarios/red-skull/villain-wins.mp3": "The Cube Is His",
	"scenarios/taskmaster/battle.mp3": "Photographic Reflexes",
	"scenarios/taskmaster/villain-loses.mp3": "Class Dismissed",
	"scenarios/taskmaster/villain-wins.mp3": "Lesson Learned",
	"scenarios/brotherhood-of-badoon/battle.mp3": "The Brotherhood Descends",
	"scenarios/infiltrate-the-museum/battle.mp3": "Rows of Silent Glass",
	"scenarios/escape-the-museum/battle.mp3": "The Keeper's Iron Maze",
	"scenarios/nebula/battle.mp3": "Daughter of the Titan",
	"scenarios/ronan-the-accuser/battle.mp3": "The Accuser's Verdict",
	"scenarios/ebony-maw/battle.mp3": "Whispers of the Maw",
	"scenarios/ebony-maw/villain-loses.mp3": "After the Final Stand",
	"scenarios/ebony-maw/villain-wins.mp3": "Kneel for the Mad Titan",
	"scenarios/tower-defense/battle.mp3": "The Tower Besieged",
	"scenarios/tower-defense/villain-loses.mp3": "The Last Banner",
	"scenarios/tower-defense/villain-wins.mp3": "Under Their Heel",
	"scenarios/thanos/battle.mp3": "The Unyielding Decree",
	"scenarios/thanos/villain-loses.mp3": "A Realm Restored",
	"scenarios/thanos/villain-wins.mp3": "The Universe Halved",
	"scenarios/hela/battle.mp3": "Cathedral of Frozen Steel",
	"scenarios/hela/villain-loses.mp3": "The Sun Claims the Valley",
	"scenarios/hela/villain-wins.mp3": "Crown of Cold",
	"scenarios/loki/battle.mp3": "The False King's March",
	"scenarios/loki/villain-loses.mp3": "The Trickster Unmasked",
	"scenarios/loki/villain-wins.mp3": "Asgard Kneels",
	"scenarios/the-hood/battle.mp3": "The Syndicate Rises",
	"scenarios/the-hood/villain-loses.mp3": "The Syndicate Scatters",
	"scenarios/the-hood/villain-wins.mp3": "A Cloak Over the City",
	"scenarios/sandman/battle.mp3": "The City Turns to Sand",
	"scenarios/sandman/villain-loses.mp3": "The Tide Goes Out",
	"scenarios/sandman/villain-wins.mp3": "Buried in the Sand",
	"scenarios/venom/battle.mp3": "The Symbiote Hungers",
	"scenarios/venom/villain-loses.mp3": "The Symbiote Severed",
	"scenarios/venom/villain-wins.mp3": "We Are Venom",
	"scenarios/mysterio/battle.mp3": "Smoke and Mirrors",
	"scenarios/mysterio/villain-loses.mp3": "The Illusion Shattered",
	"scenarios/mysterio/villain-wins.mp3": "The Final Curtain",
	"scenarios/sinister-six/battle.mp3": "Six Against One",
	"scenarios/sinister-six/villain-loses.mp3": "The Six Are Scattered",
	"scenarios/sinister-six/villain-wins.mp3": "Sinister Victory",
	"scenarios/venom-goblin/battle.mp3": "The Host Consumed",
	"scenarios/venom-goblin/villain-loses.mp3": "The Goblin Grounded",
	"scenarios/venom-goblin/villain-wins.mp3": "The City Falls to the Goblin",
	"scenarios/sabretooth/battle.mp3": "The Savage Hunt",
	"scenarios/sabretooth/villain-loses.mp3": "The Beast Declawed",
	"scenarios/sabretooth/villain-wins.mp3": "The Predator's Prize",
	"scenarios/mansion-attack/battle.mp3": "The Mansion Under Siege",
	"scenarios/mansion-attack/villain-loses.mp3": "The Mansion Stands",
	"scenarios/mansion-attack/villain-wins.mp3": "The Mansion Falls",
	"scenarios/project-wideawake/battle.mp3": "Sentinels Over the City",
	"scenarios/project-wideawake/villain-loses.mp3": "Where the Tide Turns",
	"scenarios/project-wideawake/villain-wins.mp3": "March of the Iron Heel",
	"scenarios/master-mold/battle.mp3": "The Sentinel Foundry",
	"scenarios/master-mold/villain-loses.mp3": "The Last Sentinel Falls",
	"scenarios/master-mold/villain-wins.mp3": "A World Remade in Steel",
	"scenarios/magneto/battle.mp3": "Master of Magnetism",
	"scenarios/magneto/villain-loses.mp3": "The Asteroid Falls Silent",
	"scenarios/magneto/villain-wins.mp3": "The Age of Magnetism",
	"scenarios/magog/battle.mp3": "The Arena Gate",
	"scenarios/magog/villain-loses.mp3": "The Champion Dethroned",
	"scenarios/magog/villain-wins.mp3": "The Crowd Roars for MaGog",
	"scenarios/spiral/battle.mp3": "Six Blades, One Waltz",
	"scenarios/spiral/villain-loses.mp3": "The Music Stops",
	"scenarios/spiral/villain-wins.mp3": "The Last Dance Is Hers",
	"scenarios/mojo/battle.mp3": "Tyrant's Prime Time",
	"scenarios/mojo/villain-loses.mp3": "The Show Is Cancelled",
	"scenarios/mojo/villain-wins.mp3": "Renewed for Another Season",
	"scenarios/morlock-siege/battle.mp3": "Beneath the City",
	"scenarios/morlock-siege/villain-loses.mp3": "The Morlocks Stand",
	"scenarios/morlock-siege/villain-wins.mp3": "Teeth in the Tunnel",
	"scenarios/unus/battle.mp3": "Force of Will",
	"scenarios/unus/villain-loses.mp3": "Barrier Broken",
	"scenarios/unus/villain-wins.mp3": "The Unbreakable Barrier",
	"scenarios/on-the-run/battle.mp3": "The Hunt for Hope",
	"scenarios/on-the-run/villain-loses.mp3": "Iron Ascent",
	"scenarios/on-the-run/villain-wins.mp3": "Iron Monolith",
	"scenarios/juggernaut/battle.mp3": "Head of Steam",
	"scenarios/juggernaut/villain-loses.mp3": "The Unstoppable Falls",
	"scenarios/juggernaut/villain-wins.mp3": "Crushed Beneath Momentum",
	"scenarios/mister-sinister/battle.mp3": "The Essex Experiments",
	"scenarios/mister-sinister/villain-loses.mp3": "Shattered Genome",
	"scenarios/mister-sinister/villain-wins.mp3": "Perfect Specimen",
	"scenarios/stryfe/battle.mp3": "Tomorrow's Tyrant",
	"scenarios/stryfe/villain-loses.mp3": "Break the Timeline",
	"scenarios/stryfe/villain-wins.mp3": "A Future Stolen",
	"campaigns/trors/finale.mp3": "The Skull Shattered",
	"campaigns/trors/interlude.mp3": "Following Hydra's Trail",
	"campaigns/gmw/finale.mp3": "Saviors of the Galaxy",
	"campaigns/gmw/interlude.mp3": "Adrift Among the Stars",
	"campaigns/mts/finale.mp3": "The Gauntlet Falls Silent",
	"campaigns/mts/interlude.mp3": "The Quiet Before Titan",
	"campaigns/sm/finale.mp3": "Friendly Neighborhood Heroes",
	"campaigns/sm/interlude.mp3": "Between Patrols",
	"campaigns/mut_gen/finale.mp3": "Where We Begin Again",
	"campaigns/mut_gen/interlude.mp3": "Back at the Mansion",
	"campaigns/mojo/finale.mp3": "Exit, Stage Left",
	"campaigns/mojo/interlude.mp3": "The Seven O'Clock Smile",
	"campaigns/next_evol/finale.mp3": "Hope for Tomorrow",
	"campaigns/next_evol/interlude.mp3": "Regroup at Graymalkin",
	"packs/gmw/villain-loses.mp3": "Saviors of the Galaxy",
	"packs/gmw/villain-wins.mp3": "The Unending Reign",
	"scenarios/four-horsemen/battle.mp3": "Riders of Ruin",
	"scenarios/four-horsemen/villain-wins.mp3": "The Horsemen Triumph",
	"scenarios/four-horsemen/villain-loses.mp3": "The Last Rider Falls",
	"scenarios/apocalypse/battle.mp3": "Survival of the Fittest",
	"scenarios/apocalypse/villain-wins.mp3": "Age of Apocalypse",
	"scenarios/apocalypse/villain-loses.mp3": "Evolution Denied",
	"scenarios/dark-beast/battle.mp3": "Twisted Evolution",
	"scenarios/dark-beast/villain-wins.mp3": "The Experiment Succeeds",
	"scenarios/dark-beast/villain-loses.mp3": "The Laboratory Falls",
	"scenarios/en-sabah-nur/battle.mp3": "The First Mutant",
	"scenarios/en-sabah-nur/villain-wins.mp3": "A World Remade",
	"scenarios/en-sabah-nur/villain-loses.mp3": "The End of Eternity",
	"campaigns/aoa/finale.mp3": "Dawn of a New Age",
	"campaigns/aoa/interlude.mp3": "Apocalypse on the Horizon",
	"campaigns/aos/finale.mp3": "Agents Assembled",
	"campaigns/aos/interlude.mp3": "Briefing on the Helicarrier",
	"campaigns/fne/finale.mp3": "The Neighborhood Breathes Again",
	"campaigns/fne/interlude.mp3": "Hell's Kitchen After Dark",
	"campaigns/shadowland/finale.mp3": "The Shadow Lifts",
	"campaigns/shadowland/interlude.mp3": "Before the Tower",
	"scenarios/black-widow/battle.mp3": "Red Room Protocol",
	"scenarios/black-widow/villain-loses.mp3": "Cover Blown",
	"scenarios/black-widow/villain-wins.mp3": "The Widow's Bite",
	"scenarios/batroc/battle.mp3": "The Leaper's Gambit",
	"scenarios/batroc/villain-loses.mp3": "Contract Canceled",
	"scenarios/batroc/villain-wins.mp3": "Paid in Full",
	"scenarios/modok/battle.mp3": "Designed Only for Killing",
	"scenarios/modok/villain-loses.mp3": "System Failure at A.I.M.",
	"scenarios/modok/villain-wins.mp3": "A Superior Intellect",
	"scenarios/thunderbolts/battle.mp3": "Justice, Like Lightning",
	"scenarios/thunderbolts/villain-loses.mp3": "Masks Off",
	"scenarios/thunderbolts/villain-wins.mp3": "Heroes in Name Only",
	"scenarios/baron-zemo/battle.mp3": "The Baron's Design",
	"scenarios/baron-zemo/villain-loses.mp3": "The Mole Exposed",
	"scenarios/baron-zemo/villain-wins.mp3": "Thirteenth Baron Triumphant",
	"scenarios/enchantress/battle.mp3": "The Hypnotic Gaze",
	"scenarios/enchantress/villain-loses.mp3": "The Spell Is Broken",
	"scenarios/enchantress/villain-wins.mp3": "All Hearts Are Hers",
	"scenarios/god-of-lies/battle.mp3": "A Thousand Lokis",
	"scenarios/god-of-lies/villain-loses.mp3": "The Last Illusion Fades",
	"scenarios/god-of-lies/villain-wins.mp3": "Mischief Managed the World",
	"scenarios/registration-iron-man/battle.mp3": "Registration Day",
	"scenarios/registration-iron-man/villain-wins.mp3": "Negative Zone Lockdown",
	"scenarios/registration-iron-man/villain-loses.mp3": "The Armor Stands Down",
	"scenarios/resistance-captain-america/battle.mp3": "Not Without a Fight",
	"scenarios/resistance-captain-america/villain-wins.mp3": "The Shield Falls",
	"scenarios/resistance-captain-america/villain-loses.mp3": "Standing Down Together",
	"scenarios/resistance-spider-woman/battle.mp3": "Gone Underground",
	"scenarios/resistance-spider-woman/villain-wins.mp3": "Caught in the Web",
	"scenarios/resistance-spider-woman/villain-loses.mp3": "Neighborhood Watch",
	"scenarios/art-museum-heist/battle.mp3": "Gallery After Hours",
	"scenarios/art-museum-heist/villain-wins.mp3": "The Masterpiece Walks",
	"scenarios/art-museum-heist/villain-loses.mp3": "Returned to the Wall",
	"scenarios/the-getaway/battle.mp3": "Floor It",
	"scenarios/the-getaway/villain-wins.mp3": "Clean Getaway",
	"scenarios/the-getaway/villain-loses.mp3": "End of the Road",
	"scenarios/protection-racket/battle.mp3": "Pay Up or Else",
	"scenarios/protection-racket/villain-wins.mp3": "The Whole Block Pays",
	"scenarios/protection-racket/villain-loses.mp3": "Open for Business",
	"scenarios/the-raft-breakout/battle.mp3": "Riot on the Raft",
	"scenarios/the-raft-breakout/villain-wins.mp3": "Every Cell Open",
	"scenarios/the-raft-breakout/villain-loses.mp3": "The Raft Holds",
	"scenarios/stop-the-presses/battle.mp3": "Ink and Gunfire",
	"scenarios/stop-the-presses/villain-wins.mp3": "The Story Dies Tonight",
	"scenarios/stop-the-presses/villain-loses.mp3": "Extra! Extra!",
	"scenarios/kingpin/battle.mp3": "The King of Hell's Kitchen",
	"scenarios/kingpin/villain-wins.mp3": "Long Live the Kingpin",
	"scenarios/kingpin/villain-loses.mp3": "The Kingdom Falls",
	"scenarios/shadows-in-the-night/battle.mp3": "Midnight Belongs to the Hand",
	"scenarios/shadows-in-the-night/villain-wins.mp3": "Swallowed by the Dark",
	"scenarios/shadows-in-the-night/villain-loses.mp3": "First Light on the Rooftops",
	"scenarios/shadow-labyrinth/battle.mp3": "Labyrinth of Blades",
	"scenarios/shadow-labyrinth/villain-wins.mp3": "No Way Out",
	"scenarios/shadow-labyrinth/villain-loses.mp3": "The Way Out Found",
	"scenarios/heart-of-shadow/battle.mp3": "The Beast at the Heart",
	"scenarios/heart-of-shadow/villain-wins.mp3": "Shadowland Rises",
	"scenarios/heart-of-shadow/villain-loses.mp3": "The Darkness Driven Out",
	"scenarios/breakout/battle.mp3": "Four Against the World",
	"scenarios/breakout/villain-wins.mp3": "Wrecked",
	"scenarios/breakout/villain-loses.mp3": "Back Behind Bars",
	"scenarios/kang/battle.mp3": "Conqueror of All Tomorrows",
	"scenarios/kang/villain-wins.mp3": "History Belongs to Kang",
	"scenarios/kang/villain-loses.mp3": "Time Runs Out",
	"scenarios/absorbing-man/battle.mp3": "Whatever He Touches",
	"scenarios/absorbing-man/villain-wins.mp3": "Ball and Chain",
	"scenarios/absorbing-man/villain-loses.mp3": "Nothing Left to Absorb",
	"scenarios/zola/battle.mp3": "The Bio-Fanatic",
	"scenarios/zola/villain-wins.mp3": "A Mind That Cannot Die",
	"scenarios/zola/villain-loses.mp3": "The Screen Goes Dark",
	"scenarios/registration-captain-marvel/battle.mp3": "Chain of Command",
	"scenarios/registration-captain-marvel/villain-wins.mp3": "Grounded by Order",
	"scenarios/registration-captain-marvel/villain-loses.mp3": "Clear Skies Again",
	"scenarios/registration-she-hulk/battle.mp3": "Objection Overruled",
	"scenarios/registration-she-hulk/villain-wins.mp3": "Case Closed",
	"scenarios/registration-she-hulk/villain-loses.mp3": "Verdict Reversed",
	"scenarios/resistance-vision/battle.mp3": "Phase Shift",
	"scenarios/resistance-vision/villain-wins.mp3": "Density Absolute",
	"scenarios/resistance-vision/villain-loses.mp3": "A Synthetic Heart"
};
/** "music:scenarios/rhino/battle.mp3" → "scenarios/rhino/battle.mp3". */
var trackPath = (track) => track.key.replace(/^music:/, "");
/** A title for a track the table above doesn't name yet: "Rhino — Battle". */
function fallbackTitle(path) {
	const parts = path.split("/");
	const words = (parts.at(-1) ?? path).replace(/\.[^.]+$/, "").replace(/-/g, " ");
	const slot = words.charAt(0).toUpperCase() + words.slice(1);
	if (parts.length < 3) return slot;
	return `${parts[0] === "scenarios" ? villainLabelOf(parts[1]) : parts[1].toUpperCase()} — ${slot}`;
}
/** A track's song title, as the jukebox and the music player name it: "Nothing Stops the Rhino". */
function trackTitleOf(track) {
	const path = trackPath(track);
	return TRACK_TITLES[path] ?? fallbackTitle(path);
}
/** Every track the game plays, where it plays and what opens it, in the catalog's own order. */
function slottedTracks(catalog) {
	const out = [];
	for (const track of catalog.title) out.push({
		track,
		where: "Title screen",
		unlock: { kind: "always" }
	});
	for (const track of catalog.gameplay) out.push({
		track,
		where: "Any battle",
		unlock: { kind: "always" }
	});
	for (const [scenarioId, slots] of catalog.scenarios) {
		const villain = villainLabelOf(scenarioId);
		for (const track of slots.battle) out.push({
			track,
			where: `Battle · ${villain}`,
			unlock: {
				kind: "scenarioPlayed",
				scenarioId
			}
		});
		for (const track of slots["villain-loses"]) out.push({
			track,
			where: `Victory · ${villain}`,
			unlock: {
				kind: "scenarioWon",
				scenarioId
			}
		});
		for (const track of slots["villain-wins"]) out.push({
			track,
			where: `Defeat · ${villain}`,
			unlock: {
				kind: "scenarioLost",
				scenarioId
			}
		});
	}
	for (const [campaignId, slots] of catalog.campaigns) {
		const name = campaignName(campaignId);
		for (const track of slots.battle) out.push({
			track,
			where: `Battle · ${name}`,
			unlock: {
				kind: "campaignStarted",
				campaignId
			}
		});
		for (const track of slots.interlude) out.push({
			track,
			where: `Interlude · ${name}`,
			unlock: {
				kind: "campaignStarted",
				campaignId
			}
		});
		for (const track of slots.finale) out.push({
			track,
			where: `Finale · ${name}`,
			unlock: {
				kind: "campaignWon",
				campaignId
			}
		});
	}
	for (const [packCode, slots] of catalog.packs) {
		const name = packName(packCode);
		const played = {
			kind: "any",
			of: scenariosOfPack(packCode).map((scenarioId) => ({
				kind: "scenarioPlayed",
				scenarioId
			}))
		};
		for (const track of slots.battle) out.push({
			track,
			where: `Battle · ${name}`,
			unlock: played
		});
		for (const track of slots["villain-loses"]) out.push({
			track,
			where: `Victory · ${name}`,
			unlock: {
				kind: "packWon",
				packCode
			}
		});
		for (const track of slots["villain-wins"]) out.push({
			track,
			where: `Defeat · ${name}`,
			unlock: {
				kind: "packLost",
				packCode
			}
		});
	}
	for (const track of catalog.outcomes.victory) out.push({
		track,
		where: "Any victory",
		unlock: { kind: "anyWin" }
	});
	for (const track of catalog.outcomes.defeat) out.push({
		track,
		where: "Any defeat",
		unlock: { kind: "anyLoss" }
	});
	return out;
}
/**
* The jukebox: one entry per song. A song filed in several slots (the same file as a campaign's finale and a pack's
* victory theme) is listed once, open when any of its slots is, and names every place it plays.
*/
function musicEntriesOf(catalog = MUSIC_CATALOG) {
	const bySong = /* @__PURE__ */ new Map();
	for (const slotted of slottedTracks(catalog)) {
		const title = trackTitleOf(slotted.track);
		bySong.set(title, [...bySong.get(title) ?? [], slotted]);
	}
	return [...bySong].map(([title, slots]) => ({
		id: `music:${title}`,
		tab: "music",
		title,
		subtitle: slots.map((slot) => slot.where).join(" · "),
		thumb: null,
		unlock: slots.length === 1 ? slots[0].unlock : {
			kind: "any",
			of: slots.map((slot) => slot.unlock)
		},
		content: {
			kind: "track",
			track: slots[0].track
		}
	}));
}
/** Every campaign issue with a story, box by box in Saga order, issue by issue. */
function storyEntriesOf() {
	return SAGA_VOLUMES.flatMap((volume) => {
		const story = storyFor(volume.campaignId);
		if (!story) return [];
		return story.issues.map((issue, index) => {
			const number = index + 1;
			const thumb = ART_CATALOG.scenarios.get(issue.nodeId)?.villain[0] ?? CAMPAIGN_ART.covers.get(volume.campaignId) ?? null;
			return {
				id: `story:${volume.campaignId}/${issue.nodeId}`,
				tab: "stories",
				title: issue.title,
				subtitle: `${volume.name} · Issue #${number} · ${issue.villain}`,
				thumb,
				unlock: {
					kind: "issueReached",
					campaignId: volume.campaignId,
					nodeId: issue.nodeId,
					issue: number
				},
				content: {
					kind: "issue",
					campaignId: volume.campaignId,
					nodeId: issue.nodeId
				}
			};
		});
	});
}
/** Every side story whose pages are in `art/side-stories/`, opened by its achievement and read in the comic reader. */
function sideStoryEntriesOf(stories = SIDE_STORIES, art = SIDE_STORY_ART) {
	return stories.flatMap((story) => {
		const pages = art.get(story.id) ?? [];
		if (pages.length === 0) return [];
		return [{
			id: `side:${story.id}`,
			tab: "side",
			title: story.title,
			subtitle: story.subtitle,
			thumb: pages[0],
			unlock: {
				kind: "achievement",
				achievementId: story.achievementId
			},
			content: {
				kind: "comic",
				storyId: story.id
			}
		}];
	});
}
/** A card's traits and flavor as a hero or villain file's lines, skipping whatever the card doesn't print. */
function faceLines(face) {
	const lines = [];
	const traits = (face.traits ?? []).map((t) => `${t}`).join(" · ");
	if (face.faceName) lines.push(traits ? `${face.faceName} — ${traits}` : face.faceName);
	if (face.flavor) lines.push(face.flavor);
	return lines;
}
/** Every hero in the pool, in pool order: their artwork, and both faces' names, traits and flavor. */
function heroEntriesOf() {
	return UNLOCK_HEROES.map((hero) => {
		const found = CARDS_BY_ID.get(hero.identityCardId);
		const card = found?.type === "hero_identity" ? found : void 0;
		const unlock = {
			kind: "heroPlayed",
			identityCardId: hero.identityCardId
		};
		const pictures = HERO_ART.heroes.get(hero.identityCardId) ?? [];
		return {
			id: `hero:${hero.identityCardId}`,
			tab: "heroes",
			title: hero.name,
			subtitle: card?.alterEgo?.faceName ?? "",
			thumb: pictures[0] ?? null,
			unlock,
			content: {
				kind: "gallery",
				slides: pictures.map((picture) => ({
					picture,
					caption: hero.name,
					unlock
				})),
				lines: [...card?.hero ? faceLines(card.hero) : [], ...card?.alterEgo ? faceLines(card.alterEgo) : []]
			}
		};
	});
}
/** Every scenario in the pool, in pool order: the villain's artwork and its victory and defeat scenes. */
function villainEntriesOf() {
	return POOL_SCENARIOS.filter((scenario) => scenario.packCode !== "shadowland").map((scenario) => {
		const scenarioId = scenario.id;
		const villain = CARDS_BY_ID.get(scenario.villainCardId);
		const name = villain?.name ?? scenario.name;
		const art = ART_CATALOG.scenarios.get(scenarioId);
		const played = {
			kind: "scenarioPlayed",
			scenarioId
		};
		const slides = [
			...(art?.villain ?? []).map((picture) => ({
				picture,
				caption: name,
				unlock: played
			})),
			...(art?.["villain-loses"] ?? []).map((picture) => ({
				picture,
				caption: `${name} falls`,
				unlock: {
					kind: "scenarioWon",
					scenarioId
				}
			})),
			...(art?.["villain-wins"] ?? []).map((picture) => ({
				picture,
				caption: `${name} wins`,
				unlock: {
					kind: "scenarioLost",
					scenarioId
				}
			}))
		];
		const traits = ((villain?.type === "villain" ? villain.sides[0]?.stages[0] : void 0)?.traits ?? []).join(" · ");
		return {
			id: `villain:${scenarioId}`,
			tab: "villains",
			title: name,
			subtitle: name === scenario.name ? packName(scenario.packCode) : scenario.name,
			thumb: art?.villain[0] ?? null,
			unlock: played,
			content: {
				kind: "gallery",
				slides,
				lines: [...traits ? [traits] : [], `Scenario: ${scenario.name} (${packName(scenario.packCode)})`]
			}
		};
	});
}
/** One picture as its own gallery entry. */
function pictureEntry(id, title, subtitle, picture, unlock, lines = []) {
	return {
		id,
		tab: "art",
		title,
		subtitle,
		thumb: picture,
		unlock,
		content: {
			kind: "gallery",
			slides: [{
				picture,
				caption: title,
				unlock
			}],
			lines
		}
	};
}
/** "wallpaper-4-wide.webp" → "Wallpaper 4 wide". */
function pictureTitle(key) {
	const stem = (key.split(/[/:]/).at(-1) ?? key).replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
	return stem.charAt(0).toUpperCase() + stem.slice(1);
}
/** The loose pictures of `art/extras/`, always open, titled from the file name. */
function extrasArtEntriesOf(pictures) {
	return pictures.map((picture) => pictureEntry(`art:${picture.key}`, extrasArtTitle(picture.key), "Extra", picture, { kind: "always" }));
}
/** The title wallpapers, the loose extras, the generic victory and defeat scenes, and each campaign box's cover. */
function artEntriesOf() {
	return [
		...TITLE_ART.map((picture) => pictureEntry(`art:${picture.key}`, pictureTitle(picture.key), "Title screen", picture, { kind: "always" })),
		...extrasArtEntriesOf(EXTRAS_ART),
		...ART_CATALOG.outcomes.victory.map((picture) => pictureEntry(`art:${picture.key}`, "Victory", "Any victory", picture, { kind: "anyWin" })),
		...ART_CATALOG.outcomes.defeat.map((picture) => pictureEntry(`art:${picture.key}`, "Defeat", "Any defeat", picture, { kind: "anyLoss" })),
		...SAGA_VOLUMES.flatMap((volume) => {
			const cover = CAMPAIGN_ART.covers.get(volume.campaignId);
			return cover ? [pictureEntry(`art:${cover.key}`, volume.name, `Campaign cover · ${volume.boxCode}`, cover, {
				kind: "campaignStarted",
				campaignId: volume.campaignId
			})] : [];
		}),
		...shadowlandArtEntriesOf(),
		...teamUpArtEntriesOf()
	];
}
/** Each trophy pair's full picture, opened by its trophy. A pair without one has no entry. */
function teamUpArtEntriesOf(trophies = TEAM_UP_TROPHIES, art = TEAM_UP_ART.pairs) {
	return trophies.flatMap((trophy) => {
		const picture = art.get(trophy.slug)?.splash;
		return picture ? [pictureEntry(`art:${picture.key}`, teamUpPairLabel(trophy), "Team-up art", picture, {
			kind: "achievement",
			achievementId: teamUpTrophyId(trophy)
		})] : [];
	});
}
/** Shadowland's panels and comic pages, each opened by the scenario win (or the campaign win) it belongs to. */
function shadowlandArtEntriesOf() {
	return SHADOWLAND_EXTRAS.flatMap((extra) => {
		const picture = extra.kind === "page" ? CAMPAIGN_ART.pages.get(`shadowland/${extra.file}`) : CAMPAIGN_ART.artboards.get(`shadowland/${extra.file}`)?.[0];
		const lines = extra.kind === "page" ? [SHADOWLAND_COMIC_CREDIT] : [];
		return picture ? [pictureEntry(`art:${picture.key}`, extra.title, extra.subtitle, picture, extra.unlock, lines)] : [];
	});
}
/** One tile per promo set; its file holds each face it was printed for. */
function promoEntriesOf() {
	return PROMO_SETS.map((set) => {
		const pictures = set.faces.map((face) => {
			const art = promoFaceArt(set, face);
			return {
				picture: {
					key: `extras:${art.key}`,
					url: art.url
				},
				caption: face.caption,
				unlock: set.earn
			};
		});
		return {
			id: `promo:${set.id}`,
			tab: "promos",
			title: set.title,
			subtitle: set.subtitle,
			thumb: pictures[0].picture,
			unlock: set.earn,
			content: {
				kind: "gallery",
				slides: pictures,
				lines: ["Used in place of the normal card wherever it is drawn. Only the picture changes: the rules stay the same."],
				promoSetId: set.id
			}
		};
	});
}
/**
* The rulebooks, always open. A campaign rulebook wears its box's cover, or its final villain until the box ships a
* cover; the Rules Reference wears the Core Set box.
*/
function bookEntriesOf() {
	const coreBox = TITLE_ART.find((picture) => picture.key.includes("box-core-set")) ?? null;
	return BOOKS.map((book) => {
		const finalScenario = book.campaignId ? CAMPAIGN_RECORDS[book.campaignId]?.scenarioIds.at(-1) : void 0;
		const thumb = book.campaignId ? CAMPAIGN_ART.covers.get(book.campaignId) ?? (finalScenario ? ART_CATALOG.scenarios.get(finalScenario)?.villain[0] : void 0) ?? null : book.id === "book:rrg" ? coreBox : null;
		return {
			id: book.id,
			tab: "books",
			title: book.title,
			subtitle: book.subtitle,
			thumb,
			unlock: { kind: "always" },
			content: {
				kind: "book",
				bookId: book.id
			}
		};
	});
}
/** Every extra, by tab. Built once: the catalogs are build-time globs and the pool never changes at runtime. */
var EXTRAS_ENTRIES = {
	stories: storyEntriesOf(),
	side: sideStoryEntriesOf(),
	books: bookEntriesOf(),
	heroes: heroEntriesOf(),
	villains: villainEntriesOf(),
	art: artEntriesOf(),
	promos: promoEntriesOf(),
	music: musicEntriesOf()
};
// src/progression/mod-achievements.ts
/**
* Achievements for mods (docs/custom-content-packs.md §11.12). Owner decisions (2026-11-13): mod achievements, built in
* or defined by a pack, are worth NO points, so mods never move rank or lifetime points.
*
* Custom-content games earn nothing in base progression (`isCustomSave`), so base `factsOf` skips them. These facts are
* read from the same save rows, separately: they see every finished (won or lost) real game, custom or not, and feed only
* the Mods family. A game's `config.packs` carries the packs it was played with, so everything is read from the saves:
* nothing stored but which mods were ever installed (`mod-installs.ts`). Pure: no storage, no Phaser.
*/
var isRecord = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
/** The packs a save carries, read loosely. */
function embeddedPacksOf(save) {
	const out = [];
	for (const pack of save.config.packs ?? []) {
		if (!isRecord(pack) || typeof pack.id !== "string") continue;
		const list = (value) => Array.isArray(value) ? value.filter(isRecord) : [];
		out.push({
			id: pack.id,
			name: typeof pack.name === "string" ? pack.name : pack.id,
			scenarioIds: new Set(list(pack.scenarios).flatMap((s) => typeof s.id === "string" ? [s.id] : [])),
			deckIdentities: new Map(list(pack.decks).flatMap((d) => typeof d.id === "string" && typeof d.identityCardId === "string" ? [[d.id, d.identityCardId]] : [])),
			achievements: parsePackAchievements(pack.achievements)
		});
	}
	return out;
}
/** A custom card code: `x.<pack-id>.<number>`. */
var isCustomCode = (code) => code.startsWith("x.");
/** The identity each seat plays: a built seat names it, a pack precon seat names its deck, which names it. */
function seatIdentities(save, packs) {
	return save.config.players.flatMap((seat) => {
		if ("identityCardId" in seat && typeof seat.identityCardId === "string") return [seat.identityCardId];
		if ("starterDeckId" in seat && typeof seat.starterDeckId === "string") for (const pack of packs) {
			const id = pack.deckIdentities.get(seat.starterDeckId);
			if (id !== void 0) return [id];
		}
		return [];
	});
}
var isExpertSave = (save) => !save.config.modes?.skirmish && (save.config.difficulty === "expert" || save.config.difficulty === "extreme" || save.config.modes?.expert === true);
function modGameOf(save) {
	const packs = embeddedPacksOf(save);
	const identities = seatIdentities(save, packs);
	const houseRules = (Array.isArray(save.config.houseRules) ? save.config.houseRules : []).filter((rule) => typeof rule === "string");
	return {
		save,
		won: save.status === "won",
		packs,
		identities,
		communityHeroes: new Set(identities.filter(isCustomCode)),
		communityVillain: packs.some((pack) => pack.scenarioIds.has(save.config.scenarioId)),
		houseRules,
		expert: isExpertSave(save)
	};
}
/** The pack id of the house rule Lost Traits (`content-packs/community/lost-traits-bf`). */
var LOST_TRAITS_PACK_ID = "lost-traits-bf";
/**
* Finished, real games: a won or lost row that is not a Try-it lesson. Custom content counts here; a competitive game
* (issue #883) does not, being played only, never won or lost.
*/
var finishedGames = (saves) => saves.filter((s) => !isLessonSave(s) && !isAdjustedSave(s) && !isCompetitiveSave(s) && (s.status === "won" || s.status === "lost")).map(modGameOf);
modFactsOf({
	saves: [],
	campaigns: []
});
function modFactsOf(history) {
	const games = finishedGames(history.saves);
	const wins = games.filter((g) => g.won);
	const communityWin = (g) => g.communityHeroes.size > 0 || g.communityVillain;
	const installed = history.mods?.installed ?? {};
	return {
		installed: new Set(Object.keys(installed)),
		installedKinds: new Set(Object.values(installed)),
		playedCommunityHero: games.some((g) => g.communityHeroes.size > 0),
		wonCommunityHero: wins.some((g) => g.communityHeroes.size > 0),
		wonCommunityVillain: wins.some((g) => g.communityVillain),
		wonCommunityHeroVsVillain: wins.some((g) => g.communityHeroes.size > 0 && g.communityVillain),
		communityWins: wins.filter(communityWin).length,
		wonCommunityHeroIds: new Set(wins.flatMap((g) => [...g.communityHeroes])),
		wonCommunityCampaign: history.campaigns.some((c) => c.status === "won" && c.pack !== void 0 && !isAdjustedCampaign(c)),
		playedHouseRule: games.some((g) => g.houseRules.length > 0),
		wonHouseRule: wins.some((g) => g.houseRules.length > 0),
		wonLostTraits: wins.some((g) => g.houseRules.includes(LOST_TRAITS_PACK_ID)),
		playedTwoCommunityHeroes: games.some((g) => g.communityHeroes.size >= 2),
		expertCommunityWin: wins.some((g) => g.expert && communityWin(g))
	};
}
var flag = (on) => ({
	current: on ? 1 : 0,
	target: 1
});
var count$1 = (current, target) => ({
	current: Math.min(current, target),
	target
});
/** The pack kinds the store lists: "one of each" needs them all. */
var MOD_KINDS = [
	"hero",
	"scenario",
	"modular",
	"campaign",
	"art",
	"house-rule"
];
/** Built-in mod achievements, in the Trophy Room's order. All are worth no points. */
var MOD_ACHIEVEMENT_ROWS = [
	{
		id: "mods-install-1",
		name: "Fan Service",
		description: "Install your first mod from the Mod Store.",
		showProgress: false,
		measure: (f) => flag(f.installed.size >= 1)
	},
	{
		id: "mods-install-5",
		name: "Longbox Hoarder",
		description: "Install 5 mods.",
		showProgress: true,
		measure: (f) => count$1(f.installed.size, 5)
	},
	{
		id: "mods-install-10",
		name: "The Whole Back Issue Bin",
		description: "Install 10 mods.",
		showProgress: true,
		measure: (f) => count$1(f.installed.size, 10)
	},
	{
		id: "mods-install-every-kind",
		name: "One of Each, Please",
		description: "Install one mod of every kind: hero, scenario, modular set, campaign, art and house rule.",
		showProgress: true,
		measure: (f) => count$1(MOD_KINDS.filter((k) => f.installedKinds.has(k)).length, MOD_KINDS.length)
	},
	{
		id: "mods-play-hero",
		name: "Guest Star",
		description: "Finish a game with a community hero seated.",
		showProgress: false,
		measure: (f) => flag(f.playedCommunityHero)
	},
	{
		id: "mods-win-hero",
		name: "Fan Favorite",
		description: "Win a game with a community hero.",
		showProgress: false,
		measure: (f) => flag(f.wonCommunityHero)
	},
	{
		id: "mods-win-villain",
		name: "New Kid in the Rogues' Gallery",
		description: "Beat the villain of a community scenario.",
		showProgress: false,
		measure: (f) => flag(f.wonCommunityVillain)
	},
	{
		id: "mods-win-hero-vs-villain",
		name: "Original Cast Only",
		description: "Win with a community hero against a community scenario's villain.",
		showProgress: false,
		measure: (f) => flag(f.wonCommunityHeroVsVillain)
	},
	{
		id: "mods-win-campaign",
		name: "Fan Fiction, Canon",
		description: "Win a community campaign.",
		showProgress: false,
		measure: (f) => flag(f.wonCommunityCampaign)
	},
	{
		id: "mods-two-heroes",
		name: "Crossover Event",
		description: "Finish a game with two community heroes seated.",
		showProgress: false,
		measure: (f) => flag(f.playedTwoCommunityHeroes)
	},
	{
		id: "mods-house-rule",
		name: "House Rules Apply",
		description: "Finish a game with a house rule switched on.",
		showProgress: false,
		measure: (f) => flag(f.playedHouseRule)
	},
	{
		id: "mods-lost-traits-win",
		name: "Lost and Found",
		description: "Win a game with the Lost Traits house rule on.",
		showProgress: false,
		measure: (f) => flag(f.wonLostTraits)
	},
	{
		id: "mods-expert-win",
		name: "Hard Mode, Mod Mode",
		description: "Win on Expert with a community hero, or against a community scenario.",
		showProgress: false,
		measure: (f) => flag(f.expertCommunityWin)
	},
	{
		id: "mods-wins-5",
		name: "Mod Squad",
		description: "Win 5 games with community content: a community hero or a community scenario.",
		showProgress: true,
		measure: (f) => count$1(f.communityWins, 5)
	},
	{
		id: "mods-heroes-3",
		name: "Expanded Roster",
		description: "Win with 3 different community heroes.",
		showProgress: true,
		measure: (f) => count$1(f.wonCommunityHeroIds.size, 3)
	}
];
/** The id a pack's achievement has everywhere in the game: scoped by its pack. */
var packAchievementId = (packId, localId) => `pack:${packId}/${localId}`;
/** Whether a finished game counts toward `when`'s filters. */
function matchesFilters(when, game, packId) {
	if (when.hero !== void 0 && !game.identities.includes(when.hero)) return false;
	if (when.villain !== void 0 && game.save.config.scenarioId !== when.villain) return false;
	if (when.expert === true && !game.expert) return false;
	if (when.houseRule !== void 0 && !game.houseRules.includes(packId)) return false;
	return true;
}
/** How far a pack achievement is, from the finished games that carry the pack (and the campaigns it ran). */
function measurePackAchievement(achievement, packId, games, campaigns) {
	const when = achievement.when;
	if (when.campaignWon !== void 0) return {
		progress: flag(campaigns.some((c) => c.status === "won" && !isAdjustedCampaign(c) && isRecord(c.pack) && c.pack.id === packId && c.campaignId === when.campaignWon)),
		showProgress: false
	};
	const mine = games.filter((g) => g.packs.some((p) => p.id === packId) && matchesFilters(when, g, packId));
	const wins = mine.filter((g) => g.won).length;
	if (when.gamesWon !== void 0) return {
		progress: count$1(wins, when.gamesWon),
		showProgress: when.gamesWon > 1
	};
	if (when.gamesPlayed !== void 0) return {
		progress: count$1(mine.length, when.gamesPlayed),
		showProgress: when.gamesPlayed > 1
	};
	if (when.win === true) return {
		progress: flag(wins > 0),
		showProgress: false
	};
	return {
		progress: flag(mine.length > 0),
		showProgress: false
	};
}
/**
* The pack achievements to list and measure: every achievement of an installed pack (earned or not), and, for a pack
* no longer installed, the ones already earned from it, read from the copy its games embedded (`earned persists`).
*/
function packAchievementsOf(history) {
	const games = finishedGames(history.saves);
	const sources = /* @__PURE__ */ new Map();
	const embedded = /* @__PURE__ */ new Map();
	for (const game of games) for (const pack of game.packs) if (pack.achievements.length > 0) {
		embedded.set(pack.id, pack.achievements);
		sources.set(pack.id, {
			id: pack.id,
			name: pack.name,
			achievements: pack.achievements,
			installed: false
		});
	}
	for (const pack of history.packs ?? []) sources.set(pack.id, pack);
	const out = [];
	for (const source of sources.values()) {
		const current = new Set(source.achievements.map((a) => a.id));
		const dropped = source.installed ? (embedded.get(source.id) ?? []).filter((a) => !current.has(a.id)) : [];
		for (const achievement of [...source.achievements, ...dropped]) {
			const { progress, showProgress } = measurePackAchievement(achievement, source.id, games, history.campaigns);
			const earned = progress.current >= progress.target;
			if ((!source.installed || dropped.includes(achievement)) && !earned) continue;
			out.push({
				id: packAchievementId(source.id, achievement.id),
				packId: source.id,
				packName: source.name,
				name: achievement.name,
				description: achievement.description,
				showProgress,
				progress
			});
		}
	}
	return out;
}
// src/progression/achievements.ts
/**
* Achievements: a long, attainable list derived from the save history, and the rank that lifetime points earn
* (docs/achievements.md).
*
* **Nothing is stored.** Like champion points (`unlocks.ts`), every achievement is read from the `mc-saves` and
* `mc-campaigns` rows the results history and the Saga shelf already read. Only `won`/`lost` rows of real games count
* (a Try-it lesson, `isLessonSave`, never does).
*
* **Points (owner, 2026-10-20: A).** Achievement points add to the champion points total that unlocks spend. The funny
* "for trying" achievements give none; each names a reward pack instead. Rank reads LIFETIME points earned, never the
* balance after spending, and rank 9 needs every achievement, scenario and campaign first.
*
* **The game summary.** A loss's reason, heroes defeated, a winning hero's hit points and allies played come from the
* `summary` a save row gains when its game ends (`engine/game-summary.ts`). A save without one (older, or ended
* before it existed) simply doesn't count toward those. `tracked: false` is kept for an achievement whose data the
* rows can't hold at all: it never reports progress and is skipped from the earned counts (none is untracked now).
*
* Pure: no storage, no Phaser.
*/
/** The Trophy Room's grouping order. */
var ACHIEVEMENT_FAMILIES = [
	{
		id: "wins",
		label: "Battles won"
	},
	{
		id: "villains",
		label: "Villains"
	},
	{
		id: "doppelgangers",
		label: "Doppelgangers"
	},
	{
		id: "archenemies",
		label: "Arch-enemies"
	},
	{
		id: "campaigns",
		label: "Boxes and campaigns"
	},
	{
		id: "heroes",
		label: "Heroes"
	},
	{
		id: "expert",
		label: "Expert and Heroic"
	},
	{
		id: "feats",
		label: "Feats"
	},
	{
		id: "together",
		label: "Playing together"
	},
	{
		id: "epic",
		label: "Epic Multiplayer"
	},
	{
		id: "competitive",
		label: "Civil War Competitive"
	},
	{
		id: "hosting",
		label: "Watching and hosting"
	},
	{
		id: "decks",
		label: "Deck building"
	},
	{
		id: "teamups",
		label: "Team-up stories"
	},
	{
		id: "funny",
		label: "The funny ones"
	},
	{
		id: "mods",
		label: "Mods"
	}
];
var NO_HISTORY = {
	saves: [],
	campaigns: []
};
var isExpert = (save) => !save.config.modes?.skirmish && (save.config.difficulty === "expert" || save.config.difficulty === "extreme" || save.config.modes?.expert === true);
var seatAspects = (seat) => {
	if ("aspects" in seat && Array.isArray(seat.aspects)) return seat.aspects;
	if ("starterDeckId" in seat) return POOL_STARTER_DECKS.find((d) => d.id === seat.starterDeckId)?.aspects ?? [];
	return [];
};
/** The last scenario of each campaign: the finale a solo win is a feat against. */
var FINALES = new Map(UNLOCK_CAMPAIGNS.flatMap((c) => {
	const finale = CAMPAIGN_RECORDS[c.campaignId]?.scenarioIds.at(-1);
	return finale ? [[c.campaignId, finale]] : [];
}));
function factsOf(history) {
	const savesOnce = mergeRoomGames(history.saves);
	const real = savesOnce.filter((s) => !isLessonSave(s) && !isCustomSave(s) && !isAdjustedSave(s) && !isCompetitiveSave(s) && countsForAchievements(s));
	const wonSaves = real.filter((s) => s.status === "won");
	const lostSaves = real.filter((s) => s.status === "lost");
	const mySeats = (s) => s.roomPlay === void 0 ? s.config.players : mySeatIndexesOf(s).map((i) => s.config.players[i]);
	const heroesOf = (s) => mySeats(s).map(identityOfSeat).filter((id) => id !== null);
	const myWinners = (s) => {
		const mine = new Set(heroesOf(s));
		return (s.summary?.winners ?? []).filter((w) => s.roomPlay === void 0 || mine.has(w.identityCardId));
	};
	const defeatedOf = (s) => s.roomPlay !== void 0 && s.summary?.seats ? mySeatIndexesOf(s).filter((i) => s.summary?.seats?.[i]?.defeated === true).length : s.summary?.heroesDefeated ?? 0;
	const campaigns = history.campaigns.filter((c) => c.status === "won" && c.pack === void 0 && !isAdjustedCampaign(c));
	return {
		wins: wonSaves.length,
		losses: lostSaves.length,
		wonScenarios: new Set(wonSaves.map((s) => s.config.scenarioId)),
		expertWonScenarios: new Set(wonSaves.filter(isExpert).map((s) => s.config.scenarioId)),
		wonHeroes: new Set(wonSaves.flatMap(heroesOf)),
		wonAspects: new Set(wonSaves.flatMap((s) => mySeats(s).flatMap(seatAspects))),
		wonCampaigns: new Set(campaigns.map((c) => c.campaignId)),
		expertWonCampaigns: new Set(campaigns.filter((c) => c.modes?.campaign?.expertCampaign === true).map((c) => c.campaignId)),
		balancedWonCampaigns: new Set(campaigns.filter((c) => c.modes?.campaign?.balanced === true).map((c) => c.campaignId)),
		heroicWins: wonSaves.filter((s) => (s.config.modes?.heroic ?? 0) > 0).length,
		fastWins: wonSaves.filter((s) => s.round !== void 0 && s.round <= 2).length,
		fourPlayerWins: wonSaves.filter((s) => s.config.players.length === 4).length,
		soloWonScenarios: new Set(wonSaves.filter((s) => s.config.players.length === 1).map((s) => s.config.scenarioId)),
		round1Losses: lostSaves.filter((s) => s.round === 1).length,
		wonTables: wonSaves.map((s) => new Set(heroesOf(s))),
		wonMatchups: new Set(wonSaves.flatMap((s) => heroesOf(s).map((hero) => `${s.config.scenarioId}|${hero}`))),
		heroesDefeated: real.reduce((sum, s) => sum + defeatedOf(s), 0),
		schemeLosses: lostSaves.filter((s) => s.summary?.lossReason === "schemeCompleted").length,
		oneHitPointWinners: new Set(wonSaves.flatMap((s) => myWinners(s).filter((w) => w.hitPoints === 1 && w.inHeroForm).map((w) => w.identityCardId))),
		noAllyWins: wonSaves.filter((s) => s.summary != null && s.summary.alliesPlayed === 0).length,
		howToPlay: history.howToPlay ?? null,
		finalBlows: new Set(wonSaves.flatMap((s) => s.summary?.finalBlowBy && (s.roomPlay === void 0 || heroesOf(s).includes(s.summary.finalBlowBy)) ? [`${s.config.scenarioId}|${s.summary.finalBlowBy}`] : [])),
		playedHeroes: new Set([...wonSaves, ...lostSaves].flatMap(heroesOf)),
		unlockedEverything: history.unlockedEverything === true,
		decks: history.decks ?? NO_DECK_FEATS,
		seatCountsPlayed: new Set([...wonSaves, ...lostSaves].map((s) => s.config.players.length)),
		teamUpsPlayed: real.reduce((sum, s) => sum + (s.summary?.teamUpsPlayed ?? 0), 0),
		mods: modFactsOf(history),
		multiplayer: multiplayerFactsOf(savesOnce, (s) => isLessonSave(s) || isCustomSave(s), history.watched ?? 0)
	};
}
var count = (current, target) => ({
	current: Math.min(current, target),
	target
});
var allOf = (ids, have) => count(ids.filter((id) => have.has(id)).length, ids.length);
function def(fields) {
	return {
		tracked: true,
		showProgress: false,
		points: 0,
		...fields
	};
}
var scenarioIds = POOL_SCENARIOS.map((s) => s.id);
var campaignIds = UNLOCK_CAMPAIGNS.map((c) => c.campaignId);
var heroIds = UNLOCK_HEROES.map((h) => h.identityCardId);
var heroIdNamed = (name) => UNLOCK_HEROES.find((h) => h.name === name)?.identityCardId;
var WIN_TIERS = [
	[
		1,
		25,
		"First Blood",
		"Win your first battle."
	],
	[
		5,
		50,
		"Getting the Hang of It",
		"Win 5 battles."
	],
	[
		10,
		75,
		"Double Digits",
		"Win 10 battles."
	],
	[
		25,
		100,
		"Regular Hero",
		"Win 25 battles."
	],
	[
		50,
		150,
		"Fifty Ways to Win",
		"Win 50 battles."
	],
	[
		100,
		250,
		"Centurion of Justice",
		"Win 100 battles."
	],
	[
		250,
		500,
		"Is There Anyone Left to Punch?",
		"Win 250 battles."
	]
];
var aspectsList = [
	"aggression",
	"justice",
	"leadership",
	"protection"
];
var aspectNames = {
	aggression: "Fists First",
	justice: "Order in the Court",
	leadership: "Natural Born Leader",
	protection: "Shield Up"
};
var wavesWithScenarios = UNLOCK_WAVES.map((wave) => ({
	wave,
	scenarios: POOL_SCENARIOS.filter((s) => scenarioCycleOf(s) === wave.cycleId).map((s) => s.id),
	heroes: UNLOCK_HEROES.filter((h) => h.cycleId === wave.cycleId).map((h) => h.identityCardId)
})).filter((w) => w.scenarios.length > 0 || w.heroes.length > 0);
var beatenBy = (m, f) => m.scenarioIds.some((id) => f.wonMatchups.has(`${id}|${m.heroId}`));
/**
* Every scenario whose own villain carries a hero's name (#615), found from the cards, so a new box needs no row. A
* villain drawn per game (Shadowland's Daredevil) is left out: the save does not record the draw.
*/
var DOPPELGANGERS = POOL_SCENARIOS.flatMap((s) => {
	const name = CARDS_BY_ID.get(s.villainCardId)?.name;
	const heroId = name === void 0 ? void 0 : heroIdNamed(name);
	return name !== void 0 && heroId ? [{
		heroId,
		scenarioIds: [s.id],
		name
	}] : [];
});
/** Each hero's arch-enemy, from the list on #615: the hero, the foe, the foe's scenarios and the trophy's name. */
var ARCH_ENEMIES = [
	[
		"Spider-Man (Peter Parker)",
		"the Green Goblin",
		[
			"risky-business",
			"mutagen-formula",
			"venom-goblin"
		],
		"Grounded, Mr. Osborn"
	],
	[
		"Black Panther (T'Challa)",
		"Klaw",
		["klaw"],
		"A Sound Defeat"
	],
	[
		"Iron Man",
		"Ultron",
		["ultron"],
		"Have You Tried Turning It Off?"
	],
	[
		"Black Widow",
		"Taskmaster",
		["taskmaster"],
		"Clearing the Ledger"
	],
	[
		"Winter Soldier",
		"Crossbones",
		["crossbones"],
		"Bucky Breaks Bones"
	],
	[
		"Gamora",
		"Nebula",
		["nebula"],
		"Sibling Rivalry"
	],
	[
		"Drax",
		"Thanos",
		["thanos"],
		"The Destroyer Delivers"
	],
	[
		"Thor",
		"Loki",
		["loki", "god-of-lies"],
		"Get Help"
	],
	[
		"Captain America",
		"the Red Skull",
		["red-skull"],
		"Hail No"
	],
	[
		"Wolverine",
		"Sabretooth",
		["sabretooth"],
		"Snikt Happens"
	],
	[
		"Cable",
		"Stryfe",
		["stryfe"],
		"Send in the Clone"
	],
	[
		"Daredevil",
		"Kingpin",
		["kingpin"],
		"Kitchen's Closed, Fisk"
	]
].flatMap(([hero, foe, scenarioIds, name]) => {
	const heroId = heroIdNamed(hero);
	return heroId ? [{
		heroId,
		scenarioIds,
		hero,
		foe,
		name
	}] : [];
});
var hulk = heroIdNamed("Hulk") ?? "10001a";
var thor = heroIdNamed("Thor");
var sheHulk = heroIdNamed("She-Hulk");
/** A multiplayer module's definition as an `AchievementDef`, its `measure` reading `Facts.multiplayer`. */
function multiplayerAchievement({ measure, ...fields }) {
	return def({
		...fields,
		measure: (f) => measure(f.multiplayer)
	});
}
var ACHIEVEMENTS = [
	...WIN_TIERS.map(([target, points, name, description]) => def({
		id: `wins-${target}`,
		name,
		description,
		family: "wins",
		points,
		showProgress: target > 1,
		measure: (f) => count(f.wins, target)
	})),
	...POOL_SCENARIOS.map((s) => {
		const id = s.id;
		const villain = villainLabelOf(id);
		return def({
			id: `beat-${id}`,
			name: `Down Goes ${villain}`,
			description: `Beat ${villain}.`,
			family: "villains",
			points: 25,
			measure: (f) => count(f.wonScenarios.has(id) ? 1 : 0, 1)
		});
	}),
	def({
		id: "ultron-drone",
		name: "Drone On",
		description: "Win a game against Ultron.",
		family: "villains",
		points: 25,
		measure: (f) => count(f.wonScenarios.has("ultron") ? 1 : 0, 1)
	}),
	...wavesWithScenarios.filter((w) => w.scenarios.length > 1).map(({ wave, scenarios }) => def({
		id: `box-villains-${wave.cycleId}`,
		name: `Box Cleared: ${wave.name}`,
		description: `Beat every villain in ${wave.name}.`,
		family: "villains",
		points: 100,
		showProgress: true,
		measure: (f) => allOf(scenarios, f.wonScenarios)
	})),
	def({
		id: "every-villain",
		name: "Rogues' Gallery, Closed",
		description: "Beat every villain in the game.",
		family: "villains",
		points: 500,
		showProgress: true,
		measure: (f) => allOf(scenarioIds, f.wonScenarios)
	}),
	...DOPPELGANGERS.map((d) => def({
		id: `doppelganger-${d.scenarioIds[0]}`,
		name: `Seeing Double: ${d.name}`,
		description: `Beat the villain ${d.name} with the hero ${d.name} seated.`,
		family: "doppelgangers",
		points: 50,
		measure: (f) => count(beatenBy(d, f) ? 1 : 0, 1)
	})),
	def({
		id: "doppelganger-all",
		name: "Hall of Mirrors",
		description: "Earn every Seeing Double trophy.",
		family: "doppelgangers",
		points: 200,
		showProgress: true,
		measure: (f) => count(DOPPELGANGERS.filter((d) => beatenBy(d, f)).length, DOPPELGANGERS.length)
	}),
	...ARCH_ENEMIES.map((a) => def({
		id: `archenemy-${a.heroId}`,
		name: a.name,
		description: `Beat ${a.foe} with ${a.hero} seated.`,
		family: "archenemies",
		points: 50,
		measure: (f) => count(beatenBy(a, f) ? 1 : 0, 1)
	})),
	def({
		id: "archenemy-all",
		name: "Every Score Settled",
		description: "Earn every other Arch-enemy trophy.",
		family: "archenemies",
		points: 200,
		showProgress: true,
		measure: (f) => count(ARCH_ENEMIES.filter((a) => beatenBy(a, f)).length, ARCH_ENEMIES.length)
	}),
	...UNLOCK_CAMPAIGNS.flatMap((c) => [def({
		id: `campaign-${c.campaignId}`,
		name: `The Whole Saga: ${c.name}`,
		description: `Complete the ${c.name} campaign.`,
		family: "campaigns",
		points: 100,
		measure: (f) => count(f.wonCampaigns.has(c.campaignId) ? 1 : 0, 1)
	}), def({
		id: `campaign-expert-${c.campaignId}`,
		name: `No Mercy: ${c.name}`,
		description: `Complete the ${c.name} campaign as an Expert Campaign.`,
		family: "campaigns",
		points: 150,
		measure: (f) => count(f.expertWonCampaigns.has(c.campaignId) ? 1 : 0, 1)
	})]),
	def({
		id: "campaign-gmw-balanced",
		name: "The Galaxy Is Unfair",
		description: "Complete The Galaxy's Most Wanted campaign on the Balanced house rule.",
		family: "campaigns",
		points: 100,
		measure: (f) => count(f.balancedWonCampaigns.has("gmw") ? 1 : 0, 1)
	}),
	def({
		id: "every-campaign",
		name: "Binge-Watched the Multiverse",
		description: "Complete every campaign.",
		family: "campaigns",
		points: 500,
		showProgress: true,
		measure: (f) => allOf(campaignIds, f.wonCampaigns)
	}),
	...UNLOCK_HEROES.map((h) => def({
		id: `hero-${h.identityCardId}`,
		name: `Suited Up: ${h.name}`,
		description: `Win a game with ${h.name}.`,
		family: "heroes",
		points: 25,
		measure: (f) => count(f.wonHeroes.has(h.identityCardId) ? 1 : 0, 1)
	})),
	...UNLOCK_HEROES.map((h) => def({
		id: `played-${h.identityCardId}`,
		name: `"${HERO_QUOTES[h.name] ?? `Suiting Up as ${h.name}`}"`,
		description: `Play a game as ${h.name}, win or lose.`,
		family: "heroes",
		points: 10,
		measure: (f) => count(f.playedHeroes.has(h.identityCardId) ? 1 : 0, 1)
	})),
	...wavesWithScenarios.filter((w) => w.heroes.length > 1).map(({ wave, heroes }) => def({
		id: `box-heroes-${wave.cycleId}`,
		name: `Full Roster: ${wave.name}`,
		description: `Win with every hero of ${wave.name}.`,
		family: "heroes",
		points: 100,
		showProgress: true,
		measure: (f) => allOf(heroes, f.wonHeroes)
	})),
	...[[
		10,
		100,
		"Ten Capes",
		"Win with 10 different heroes."
	], [
		25,
		250,
		"A Closet Full of Capes",
		"Win with 25 different heroes."
	]].map(([target, points, name, description]) => def({
		id: `heroes-${target}`,
		name,
		description,
		family: "heroes",
		points,
		showProgress: true,
		measure: (f) => count(heroIds.filter((id) => f.wonHeroes.has(id)).length, target)
	})),
	def({
		id: "heroes-all",
		name: "Gotta Suit Them All",
		description: "Win with every hero in the game.",
		family: "heroes",
		points: 500,
		showProgress: true,
		measure: (f) => allOf(heroIds, f.wonHeroes)
	}),
	...aspectsList.map((aspect) => def({
		id: `aspect-${aspect}`,
		name: aspectNames[aspect],
		description: `Win a game with a ${aspect[0].toUpperCase()}${aspect.slice(1)} deck.`,
		family: "heroes",
		points: 50,
		measure: (f) => count(f.wonAspects.has(aspect) ? 1 : 0, 1)
	})),
	def({
		id: "first-expert",
		name: "Hard Mode, Unlocked",
		description: "Win a game on Expert.",
		family: "expert",
		points: 100,
		measure: (f) => count(f.expertWonScenarios.size > 0 ? 1 : 0, 1)
	}),
	...wavesWithScenarios.filter((w) => w.scenarios.length > 1).map(({ wave, scenarios }) => def({
		id: `box-expert-${wave.cycleId}`,
		name: `Expert Witness: ${wave.name}`,
		description: `Win on Expert against every villain of ${wave.name}.`,
		family: "expert",
		points: 150,
		showProgress: true,
		measure: (f) => allOf(scenarios, f.expertWonScenarios)
	})),
	def({
		id: "first-heroic",
		name: "Turn It Up to Eleven",
		description: "Win a Heroic game.",
		family: "expert",
		points: 150,
		measure: (f) => count(f.heroicWins > 0 ? 1 : 0, 1)
	}),
	def({
		id: "feat-fast-win",
		name: "Gone in Sixty Seconds",
		description: "Win in round 1 or 2.",
		family: "feats",
		points: 150,
		measure: (f) => count(f.fastWins > 0 ? 1 : 0, 1)
	}),
	def({
		id: "feat-how-to-play",
		name: "Studying Like Doctor Strange",
		description: "Finish all of How to Play: the five basics lessons and every aspect's Try it.",
		family: "feats",
		points: 50,
		showProgress: true,
		measure: (f) => f.howToPlay && f.howToPlay.total > 0 ? count(f.howToPlay.done, f.howToPlay.total) : null
	}),
	...(() => {
		const ironMan = heroIdNamed("Iron Man");
		return ironMan ? [def({
			id: "iron-man-thanos",
			name: "I Love You 3000",
			description: "Deal the final blow to Thanos as Iron Man.",
			family: "feats",
			points: 100,
			measure: (f) => count(f.finalBlows.has(`thanos|${ironMan}`) ? 1 : 0, 1)
		})] : [];
	})(),
	def({
		id: "feat-four-players",
		name: "Too Many Cooks",
		description: "Win a four-player game.",
		family: "feats",
		points: 100,
		measure: (f) => count(f.fourPlayerWins > 0 ? 1 : 0, 1)
	}),
	...UNLOCK_CAMPAIGNS.flatMap((c) => {
		const finale = FINALES.get(c.campaignId);
		return finale ? [def({
			id: `feat-solo-finale-${c.campaignId}`,
			name: `Lone Wolf: ${c.name}`,
			description: `Win solo against the finale of ${c.name} (${villainLabelOf(finale)}).`,
			family: "feats",
			points: 150,
			measure: (f) => count(f.soloWonScenarios.has(finale) ? 1 : 0, 1)
		})] : [];
	}),
	def({
		id: "feat-one-hit-point",
		name: "Cutting It Close",
		description: "Win with a hero at exactly 1 hit point.",
		family: "feats",
		points: 150,
		measure: (f) => count(f.oneHitPointWinners.size > 0 ? 1 : 0, 1)
	}),
	def({
		id: "feat-no-allies",
		name: "I Work Alone",
		description: "Win without playing a single ally.",
		family: "feats",
		points: 150,
		measure: (f) => count(f.noAllyWins > 0 ? 1 : 0, 1)
	}),
	def({
		id: "deck-built",
		name: "Some Assembly Required",
		description: "Build a deck in the deck builder and save it.",
		family: "decks",
		points: 25,
		measure: (f) => count(f.decks.built ? 1 : 0, 1)
	}),
	def({
		id: "deck-played-built",
		name: "Taking It for a Spin",
		description: "Deal a game with a deck you built.",
		family: "decks",
		points: 25,
		measure: (f) => count(f.decks.playedBuilt ? 1 : 0, 1)
	}),
	def({
		id: "deck-edited",
		name: "Mark II",
		description: "Change a deck you already saved and save it again. (Every suit needs a second draft.)",
		family: "decks",
		points: 25,
		measure: (f) => count(f.decks.edited ? 1 : 0, 1)
	}),
	...[
		[
			1,
			"Solo Act",
			"Finish a game with one seat filled."
		],
		[
			2,
			"Dynamic Duo",
			"Finish a game with two seats filled."
		],
		[
			3,
			"Three's Company",
			"Finish a game with three seats filled."
		],
		[
			4,
			"Avengers Assemble!",
			"Finish a game with all four seats filled."
		]
	].map(([seats, name, description]) => def({
		id: `seats-${seats}`,
		name,
		description,
		family: "feats",
		points: 25,
		measure: (f) => count(f.seatCountsPlayed.has(seats) ? 1 : 0, 1)
	})),
	def({
		id: "teamup-first-card",
		name: "Better Together",
		description: "Play your first Team-Up card (counted when the game ends).",
		family: "teamups",
		points: 50,
		measure: (f) => count(f.teamUpsPlayed > 0 ? 1 : 0, 1)
	}),
	def({
		id: "worthy-of-a-second-date",
		name: "Worthy of a Second Date?",
		description: "Win a game with Thor and She-Hulk seated together. Opens their side story in Extras.",
		family: "teamups",
		points: 150,
		measure: (f) => count(thor && sheHulk && f.wonTables.some((table) => table.has(thor) && table.has(sheHulk)) ? 1 : 0, 1)
	}),
	...TEAM_UP_TROPHIES.flatMap((trophy) => {
		const [a, b] = trophy.heroes.map(heroIdNamed);
		return a && b ? [def({
			id: teamUpTrophyId(trophy),
			name: trophy.name,
			description: `Win a game with ${teamUpPairLabel(trophy)} seated together. Opens their art in Extras.`,
			family: "teamups",
			points: 50,
			measure: (f) => count(f.wonTables.some((table) => table.has(a) && table.has(b)) ? 1 : 0, 1)
		})] : [];
	}),
	...[
		[
			10,
			"glutton-for-punishment",
			"Glutton for Punishment",
			"Lose 10 games."
		],
		[
			50,
			"professional-punching-bag",
			"Professional Punching Bag",
			"Lose 50 games."
		],
		[
			100,
			"thanos-sends-his-regards",
			"Thanos Sends His Regards",
			"Lose 100 games."
		]
	].map(([target, pack, name, description]) => def({
		id: `losses-${target}`,
		name,
		description,
		family: "funny",
		rewardPackId: `pack-${pack}`,
		showProgress: true,
		measure: (f) => count(f.losses, target)
	})),
	def({
		id: "unlock-everything",
		name: "Sometimes You Gotta Run Before You Can Walk",
		description: "Turn on \"Unlock everything\" in Settings and skip the climb. (Tony Stark)",
		family: "funny",
		rewardPackId: "pack-run-before-you-walk",
		measure: (f) => count(f.unlockedEverything ? 1 : 0, 1)
	}),
	def({
		id: "round-one-loss",
		name: "Speedrun (Wrong Direction)",
		description: "Lose on round 1.",
		family: "funny",
		rewardPackId: "pack-speedrun-wrong-direction",
		measure: (f) => count(f.round1Losses > 0 ? 1 : 0, 1)
	}),
	def({
		id: "defeated-25",
		name: "Respawn Pending",
		description: "Have your heroes defeated 25 times.",
		family: "funny",
		rewardPackId: "pack-respawn-pending",
		showProgress: true,
		measure: (f) => count(f.heroesDefeated, 25)
	}),
	def({
		id: "defeated-100",
		name: "Respawn Pending II: The Respawning",
		description: "Have your heroes defeated 100 times.",
		family: "funny",
		rewardPackId: "pack-respawn-pending-2",
		showProgress: true,
		measure: (f) => count(f.heroesDefeated, 100)
	}),
	def({
		id: "scheme-losses-10",
		name: "Read the Room",
		description: "Lose to the main scheme completing 10 times.",
		family: "funny",
		rewardPackId: "pack-read-the-room",
		showProgress: true,
		measure: (f) => count(f.schemeLosses, 10)
	}),
	def({
		id: "hulk-one-hit-point",
		name: "Gamma-Ray Overdose",
		description: "Win with Hulk at 1 hit point.",
		family: "funny",
		rewardPackId: "pack-gamma-ray-overdose",
		measure: (f) => count(f.oneHitPointWinners.has(hulk) ? 1 : 0, 1)
	}),
	...[
		...TOGETHER_ACHIEVEMENTS,
		...EPIC_COMPETITIVE_ACHIEVEMENTS,
		...FEATS_ACHIEVEMENTS
	].map(multiplayerAchievement),
	...MOD_ACHIEVEMENT_ROWS.map((row) => def({
		id: row.id,
		name: row.name,
		description: row.description,
		family: "mods",
		showProgress: row.showProgress,
		measure: (f) => row.measure(f.mods)
	}))
];
/**
* The achievements packs define (`PackManifest.achievements`, §11.12) as definitions, in pack order: 0 points, family
* "mods", the id scoped by the pack. Measured from the saves, so what a pack earned stays earned after it is removed.
*/
function packAchievementDefs(history) {
	return packAchievementsOf({
		...history,
		packs: history.mods?.packs ?? []
	}).map((read) => ({
		def: {
			id: read.id,
			name: read.name,
			description: read.description,
			family: "mods",
			points: 0,
			tracked: true,
			showProgress: read.showProgress,
			measure: () => read.progress,
			pack: {
				id: read.packId,
				name: read.packName
			}
		},
		earned: read.progress.current >= read.progress.target,
		progress: read.showProgress ? read.progress : null
	}));
}
/** Every achievement against the history, in definition order, then the achievements packs define. */
function achievementStatuses(history) {
	const facts = factsOf(history);
	return [...ACHIEVEMENTS.map((d) => {
		const measured = d.tracked ? d.measure(facts) : null;
		return {
			def: d,
			earned: measured !== null && measured.current >= measured.target,
			progress: measured !== null && d.showProgress ? measured : null
		};
	}), ...packAchievementDefs(history)];
}
/** The definition of an achievement by id: a built-in one, else one a pack defines (read from `history`). */
function achievementDefOf(id, history) {
	return ACHIEVEMENTS.find((a) => a.id === id) ?? packAchievementDefs(history).find((status) => status.def.id === id)?.def;
}
ACHIEVEMENTS.filter((a) => !a.tracked).map((a) => a.id);
/** Points the earned achievements add to the champion points total. */
function achievementPointsOf(history) {
	return achievementStatuses(history).reduce((sum, s) => sum + (s.earned ? s.def.points : 0), 0);
}
/** First wins, first Expert wins and campaigns: the existing champion points (`Unlocks.points().earned`). */
function basePointsOf(history) {
	const progress = progressOf(history.saves, history.campaigns);
	return new Unlocks({
		progress,
		prefs: DEFAULT_UNLOCK_PREFS
	}).points().earned;
}
/** Lifetime points earned: champion points from firsts plus achievement points. Spending never lowers it. */
function lifetimePointsOf(history) {
	return basePointsOf(history) + achievementPointsOf(history);
}
/** Points the multiplayer work (#909) added to what can be earned: its three achievement modules and the friends bonus. */
var MULTIPLAYER_POINTS = [
	...TOGETHER_ACHIEVEMENTS,
	...EPIC_COMPETITIVE_ACHIEVEMENTS,
	...FEATS_ACHIEVEMENTS
].reduce((sum, a) => sum + (a.points ?? 0), 0) + MAX_FRIENDS_WIN_POINTS;
/** Every point there is to earn: every first win and Expert win, every campaign, every achievement. */
var MAX_LIFETIME_POINTS = POOL_SCENARIOS.length * (POINTS.firstWin + POINTS.firstExpertWin) + UNLOCK_CAMPAIGNS.length * (POINTS.campaign + POINTS.expertCampaign) + ACHIEVEMENTS.reduce((sum, a) => sum + a.points, 0) + MAX_FRIENDS_WIN_POINTS;
/** Everything there was to earn before the multiplayer points; the base the middle ranks are still measured from. */
var LEGACY_MAX_LIFETIME_POINTS = MAX_LIFETIME_POINTS - MULTIPLAYER_POINTS;
/**
* Titles are placeholders (docs/achievements.md). Thresholds are fractions of `MAX_LIFETIME_POINTS` so the last rank
* needs everything; rank 2 is one first win, so a new player ranks up in the first session.
*
* #909: ranks 3 to 8 are fractions of `LEGACY_MAX_LIFETIME_POINTS`, not of the new max, so the multiplayer achievements
* (and the friends bonus) never raise a threshold and nobody drops a rank. Only the last rank grows: it needs it all.
*/
var RANK_TITLES = [
	"Sidekick in Training",
	"Neighborhood Watch",
	"Costumed Vigilante",
	"Street-Level Legend",
	"Avengers Reserve",
	"Team Leader",
	"Living Legend",
	"Cosmic Powerhouse",
	"Ultimate Champion"
];
var RANK_FRACTIONS = [
	0,
	0,
	.03,
	.08,
	.18,
	.33,
	.52,
	.76,
	1
];
var roundTo50 = (n) => Math.round(n / 50) * 50;
var RANKS = RANK_TITLES.map((title, i) => ({
	rank: i + 1,
	title,
	threshold: i === 0 ? 0 : i === 1 ? POINTS.firstWin : i === 8 ? MAX_LIFETIME_POINTS : roundTo50(LEGACY_MAX_LIFETIME_POINTS * RANK_FRACTIONS[i])
}));
/** The highest rank `lifetimePoints` reaches. */
function rankOf(lifetimePoints) {
	let held = RANKS[0];
	for (const r of RANKS) if (lifetimePoints >= r.threshold) held = r;
	return held;
}
function rankProgressOf(lifetimePoints) {
	const rank = rankOf(lifetimePoints);
	const next = RANKS[rank.rank] ?? null;
	if (!next) return {
		rank,
		next: null,
		into: 0,
		span: 0,
		fraction: 1
	};
	const into = lifetimePoints - rank.threshold;
	const span = next.threshold - rank.threshold;
	return {
		rank,
		next,
		into,
		span,
		fraction: span > 0 ? Math.min(1, into / span) : 1
	};
}
// src/progression/progress-compute.ts
/**
* The progress math `refreshUnlocks` runs on every visit to Title and Extras, as one pure function of what it reads
* (issue #722): achievement statuses, Extras progress, unlock progress and points, from the saves, the campaign runs
* and the decks. The progress worker (`workers/progress.worker.ts`) runs it off the main thread, and the main thread
* runs it as the fallback where there is no worker. Its result is plain data, small whatever the number of saves: the
* main thread never holds the history it was measured from.
*/
/** The history the achievements are measured from. */
function historyOf(inputs, reads) {
	return {
		saves: reads.saves,
		campaigns: reads.campaigns,
		howToPlay: inputs.howToPlay,
		unlockedEverything: inputs.unlockedEverything,
		watched: inputs.watched,
		decks: {
			...inputs.deckFeats,
			built: inputs.deckFeats.built || reads.decksBuilt
		},
		mods: inputs.mods
	};
}
/** Everything `refreshUnlocks` works out, from what it read. */
function computeProgress(inputs, reads) {
	const history = historyOf(inputs, reads);
	const statuses = achievementStatuses(history);
	const earnedIds = statuses.filter((status) => status.earned).map((status) => status.def.id);
	return {
		earnedIds,
		measured: statuses.map((status) => ({
			id: status.def.id,
			earned: status.earned,
			progress: status.progress
		})),
		extrasProgress: extrasProgressOf(reads.saves, reads.campaigns, earnedIds),
		progress: progressOf(reads.saves, reads.campaigns),
		achievementPoints: achievementPointsOf(history),
		lifetimePoints: lifetimePointsOf(history)
	};
}
/**
* The achievement statuses for the Trophy Room and the toast, from a result: every definition (the built-in ones and
* the packs' own, which only need the main-thread inputs) with what the result measured for it.
*/
function statusesOf(inputs, measured) {
	const byId = new Map(measured.map((one) => [one.id, one]));
	return achievementStatuses(definitionsHistoryOf(inputs)).map((status) => {
		const one = byId.get(status.def.id);
		return one ? {
			def: status.def,
			earned: one.earned,
			progress: one.progress
		} : {
			...status,
			earned: false
		};
	});
}
/** A history with no saves or runs: enough to list every definition, the packs' included. */
function definitionsHistoryOf(inputs) {
	return historyOf(inputs, {
		saves: [],
		campaigns: [],
		decksBuilt: false
	});
}
// src/progression/progress-client.ts
/** How long a refresh waits on a worker that answers nothing before computing on the main thread instead. */
var PROGRESS_WORKER_TIMEOUT_MS = 4e3;
var worker;
var ready = false;
/** How many messages the worker has sent: a worker still answering is busy, not stuck. */
var answers = 0;
var nextId = 1;
var pending = /* @__PURE__ */ new Map();
function progressWorker() {
	if (worker !== void 0) return worker;
	worker = null;
	if (typeof Worker === "undefined" || typeof indexedDB === "undefined") return null;
	try {
		const made = new Worker(new URL(
			/* @vite-ignore */
			"/assets/progress.worker-CFRTgByZ.js",
			"" + import.meta.url
		), {
			type: "module",
			name: "mc-progress"
		});
		made.onmessage = (event) => {
			answers++;
			if (event.data.ready) {
				ready = true;
				return;
			}
			pending.get(event.data.id)?.(event.data.result);
			pending.delete(event.data.id);
		};
		made.onerror = () => retire();
		worker = made;
	} catch {
		worker = null;
	}
	return worker;
}
/** Stops using the worker: everything waiting on it, and every later refresh, computes on the main thread. */
function retire() {
	const retired = worker;
	worker = null;
	ready = false;
	retired?.terminate();
	for (const settle of pending.values()) settle(null);
	pending.clear();
}
/** The progress result computed in the worker, or null when the main thread should compute it itself. */
function progressOffMain(inputs, saves) {
	const computer = progressWorker();
	if (!computer) return Promise.resolve(null);
	const id = nextId++;
	const startedAt = Date.now();
	return new Promise((resolve) => {
		let heard = answers;
		let timer;
		const expire = () => {
			const starting = !ready && Date.now() - startedAt < 2e4;
			if (worker === computer && (starting || answers !== heard)) {
				heard = answers;
				timer = setTimeout(expire, PROGRESS_WORKER_TIMEOUT_MS);
				return;
			}
			pending.delete(id);
			resolve(null);
			if (worker === computer) retire();
		};
		timer = setTimeout(expire, PROGRESS_WORKER_TIMEOUT_MS);
		pending.set(id, (result) => {
			clearTimeout(timer);
			resolve(result);
		});
		try {
			computer.postMessage({
				id,
				inputs,
				saves
			});
		} catch {
			clearTimeout(timer);
			pending.delete(id);
			resolve(null);
		}
	});
}
// src/progression/progression.ts
/**
* The app's one `Unlocks` (`unlocks.ts`): progress read from the game and campaign stores, the player's own
* unlock preferences, and the `?unlock=all` dev param.
*
* Screens read `unlocks()` synchronously while drawing and call `refreshUnlocks()` when they open; Boot awaits one
* refresh before Title (for up to six seconds, #871), so the first screen a player sees already knows what they have earned. A refresh returns
* whether anything changed, so a screen redraws only when it has to.
*
* The preferences live in `localStorage` (`mc-unlocks`), not IndexedDB: a few bytes read once at startup. Where
* `localStorage` is missing or throws (Vitest, a locked-down webview), they fall back to the defaults for the
* session.
*/
var PREFS_KEY = "mc-unlocks";
/** Set once "Unlock everything" has been on, for the achievement that names it (kept after it is turned off). */
var UNLOCKED_EVERYTHING_KEY = "mc-unlocked-everything";
function unlockedEverythingEver(on) {
	try {
		if (on && globalThis.localStorage?.getItem(UNLOCKED_EVERYTHING_KEY) !== "1") {
			globalThis.localStorage?.setItem(UNLOCKED_EVERYTHING_KEY, "1");
			notifySaveDataChanged("progress");
		}
		return on || globalThis.localStorage?.getItem(UNLOCKED_EVERYTHING_KEY) === "1";
	} catch {
		return on;
	}
}
function readPrefs() {
	try {
		return parseUnlockPrefs(globalThis.localStorage?.getItem(PREFS_KEY) ?? null);
	} catch {
		return parseUnlockPrefs(null);
	}
}
function writePrefs(prefs) {
	try {
		globalThis.localStorage?.setItem(PREFS_KEY, JSON.stringify({
			version: 2,
			...prefs
		}));
		notifySaveDataChanged("progress");
	} catch {}
}
var devUnlockAll = typeof location !== "undefined" && devUnlockAllFrom(location.search);
var progress = NO_PROGRESS;
/** What the main thread passed to the last refresh (prefs, packs): the definitions are listed from it. */
var progressInputs = null;
/** Each achievement as the last refresh measured it. */
var measured = [];
var statusesCache = null;
/** Refreshes started, and the newest one whose result is in. */
var refreshesStarted = 0;
var refreshApplied = 0;
/** Bumped by every refresh that changed the unlocks, so a refresh can tell whether another one changed them meanwhile. */
var unlocksVersion = 0;
/** Ids earned as of the last refresh, in definition order; null until a refresh has read the stores. */
var earnedIds = null;
/** Told after each refresh whose result is applied (`onProgressRead`). */
var readListeners = /* @__PURE__ */ new Set();
/**
* Calls `listener` after every refresh whose result is applied, with whether the unlocks changed. For a screen that
* may be up before the read it needs lands: Boot goes on to Title after a few seconds without it (#871), and its read
* can land after Title's own. Returns the unsubscribe.
*/
function onProgressRead(listener) {
	readListeners.add(listener);
	return () => readListeners.delete(listener);
}
function progressRead(changed) {
	for (const listener of [...readListeners]) listener(changed);
	return changed;
}
var achievementPoints = 0;
var lifetimePoints = 0;
var prefs = null;
var current = null;
var extrasProgress = NO_EXTRAS_PROGRESS;
var currentExtras = null;
onLoadedPacksChange(() => void refreshUnlocks().catch(() => false));
function unlocks() {
	prefs ??= readPrefs();
	current ??= new Unlocks({
		progress,
		prefs,
		devUnlockAll,
		achievementPoints
	});
	return current;
}
/**
* Every achievement as of the last refresh, earned or not, with its progress: what the Trophy Room lists. Measured off
* the main thread where it can be (issue #722), so the main thread holds the result, never the save history.
*/
function achievementStatusesNow() {
	statusesCache ??= progressInputs ? statusesOf(progressInputs, measured) : achievementStatuses(NO_HISTORY);
	return statusesCache;
}
/** One achievement's definition, a pack's own included (what the "Achievement unlocked" toast shows). */
function achievementDefNow(id) {
	return achievementDefOf(id, progressInputs ? definitionsHistoryOf(progressInputs) : NO_HISTORY);
}
/**
* The achievements earned as of the last refresh, in definition order (what the "Achievement unlocked" popup compares
* against what it has announced), or null before any refresh has read the stores, so a failed first read never
* passes for "nothing earned".
*/
function earnedAchievementIds() {
	return earnedIds;
}
/** Lifetime champion points as of the last refresh: what rank reads, never lowered by spending. */
function lifetimeChampionPoints() {
	return lifetimePoints;
}
/** What the Extras screen may show (`extras.ts`), from the same reads; everything is open while `unlocks()` says so. */
function extras() {
	currentExtras ??= new Extras(extrasProgress, { everything: unlocks().everything });
	return currentExtras;
}
/** One read-only handle on the pack store for the install record: it only lists, the Mod Store has its own. */
var modInstallStore;
function modInstalls() {
	if (typeof indexedDB === "undefined") return Promise.resolve([]);
	modInstallStore ??= new IdbPackStore();
	return modInstallStore.list();
}
/**
* Re-reads progress from storage. True when the unlocks changed since this refresh started, by this read or by another
* that landed meanwhile (#871: Boot's read can land while a screen's own is in flight, and that screen drew before
* either); Extras progress is refreshed by the same read, and the Extras screen redraws after it regardless.
*/
async function refreshUnlocks() {
	const refresh = ++refreshesStarted;
	const versionAtStart = unlocksVersion;
	const saves = await appSession().store.listSaves();
	const installedPacks = await modInstalls().catch(() => []);
	noteModInstalls(installedPacks.map((pack) => ({
		id: pack.id,
		kind: pack.manifest.kind
	})));
	const inputs = {
		howToPlay: howToPlayProgressOf(guidePrefs()),
		unlockedEverything: unlockedEverythingEver((prefs ?? readPrefs()).unlockAll),
		watched: watchedCount(),
		deckFeats: readDeckFeats(),
		mods: {
			installed: readModInstalls(),
			packs: [...loadedPacks().map((pack) => ({
				id: pack.id,
				name: pack.name,
				achievements: pack.achievements ?? [],
				installed: true
			})), ...installedPacks.filter((pack) => !loadedPacks().some((one) => one.id === pack.id)).map((pack) => ({
				id: pack.id,
				name: pack.manifest.name,
				achievements: parsePackAchievements(pack.manifest.achievements),
				installed: true
			}))]
		}
	};
	const result = await progressOffMain(inputs, saves) ?? await progressOnMain(inputs, saves);
	if (refresh < refreshApplied) return unlocksVersion !== versionAtStart;
	refreshApplied = refresh;
	progressInputs = inputs;
	measured = result.measured;
	statusesCache = null;
	earnedIds = result.earnedIds;
	if (JSON.stringify(result.extrasProgress) !== JSON.stringify(extrasProgress)) {
		extrasProgress = result.extrasProgress;
		currentExtras = null;
	}
	lifetimePoints = result.lifetimePoints;
	const next = result.progress;
	const nextAchievementPoints = result.achievementPoints;
	if (sameProgress(next, progress) && nextAchievementPoints === achievementPoints) {
		applyEarnedItems();
		progressRead(false);
		return unlocksVersion !== versionAtStart;
	}
	progress = next;
	achievementPoints = nextAchievementPoints;
	current = null;
	currentExtras = null;
	unlocksVersion++;
	applyEarnedItems();
	return progressRead(true);
}
/** The fallback: the same reads and math as the progress worker, on the main thread. */
async function progressOnMain(inputs, saves) {
	const [campaigns, savedDecks] = await Promise.all([campaignService().storage.list().catch(() => []), deckStorage().list().catch(() => [])]);
	return computeProgress(inputs, {
		saves,
		campaigns,
		decksBuilt: savedDecks.some((deck) => deck.source.kind === "userBuilt")
	});
}
/**
* Device sync wrote `mc-unlocks` (or `mc-unlocked-everything`): forgets the cached preferences and what is built from
* them, so `unlocks()` and the next `setUnlockPrefs` start from what is stored. Call `refreshUnlocks()` after for progress.
*/
function dropUnlockCaches() {
	prefs = null;
	current = null;
	currentExtras = null;
}
/** The earned items this player has (`earned-items.ts`): their achievements, from the same reads as `unlocks()`. */
function earnedItems() {
	return earnedItemIdsOf((id) => earnedIds?.includes(id) ?? false, unlocks().everything, PROMO_SETS.some((set) => extras().isOpen(set.earn)));
}
/** The promo sets this player has earned. */
function earnedPromoSets() {
	return PROMO_SETS.filter((set) => extras().isOpen(set.earn));
}
/** The promo sets to draw: earned, picked, and promo card art switched on. */
function shownPromoSets() {
	const { promoArt, promoArtOn } = appSession().settings;
	return promoArtOn ? earnedPromoSets().filter((set) => promoArt.includes(set.id)) : [];
}
/** Tells the art which earned pictures to draw: call after progress, unlock preferences or settings change. */
function applyEarnedItems() {
	setShownStandIns(shownStandInsOf(earnedItems(), appSession().settings));
	setShownPromos(promoArtByScan(shownPromoSets()));
}
/** Saves new preferences and applies them at once. */
function setUnlockPrefs(next) {
	prefs = next;
	current = null;
	currentExtras = null;
	writePrefs(next);
	applyEarnedItems();
	if (next.unlockAll) refreshUnlocks().catch(() => false);
}
export { unlockHint as C, howToPlayFocusOrder as D, continueLearningLesson as E, howToPlayModules as O, trackTitleOf as S, noteDeckFeat as T, EXTRAS_ENTRIES as _, earnedAchievementIds as a, extrasNewsBetween as b, extras as c, refreshUnlocks as d, setUnlockPrefs as f, rankProgressOf as g, ACHIEVEMENT_FAMILIES as h, dropUnlockCaches as i, lifetimeChampionPoints as l, ACHIEVEMENTS as m, achievementStatusesNow as n, earnedItems as o, unlocks as p, applyEarnedItems as r, earnedPromoSets as s, achievementDefNow as t, onProgressRead as u, EXTRAS_TABS as v, withEndedGame as w, identityOfSeat as x, Extras as y };
