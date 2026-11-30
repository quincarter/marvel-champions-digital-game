import { t as NO_ROOM } from "./room-state-DjyPSKJY.js";
// src/view/room-lobby-fixture.ts
/**
* A made-up room for the lobby's dev preview (`?screen=room-lobby&as=host|guest`, `scenes/boot-dev-jump.ts`): four seats,
* a pending request, a seat held by someone away and one on another version, a dozen people and enough chat to scroll.
* Screenshots and the e2e specs use it, so no room service has to run. Dev only: a production build never loads it.
*/
var NAMES = [
	"Ava",
	"Ben",
	"Cleo",
	"Dev",
	"Esi",
	"Finn",
	"Gus",
	"Hana",
	"Ivo",
	"Jun",
	"Kai"
];
/** Varied devices for the made-up people (the last one sent none: an older client shows nothing). */
var DEVICES = [
	{
		platform: "android",
		form: "phone"
	},
	{
		platform: "web",
		form: "tablet"
	},
	{
		platform: "macos",
		form: "desktop"
	},
	{
		platform: "ios",
		form: "tablet"
	},
	void 0
];
/** What the preview shows when it is not told otherwise. */
var FIXTURE_TABLE_PLAN = {
	scenarioId: "rhino",
	modularSetIds: ["bomb_scare"],
	difficulty: "standard"
};
function roomLobbyFixture(as, variant = "decks", extras = {}) {
	const host = as === "host";
	const participants = [{
		id: "p0",
		name: host ? "Mara (host)" : "Ava the host",
		role: "host",
		me: host,
		buildMatches: true,
		device: {
			platform: "windows",
			form: "desktop"
		},
		seats: []
	}, ...NAMES.map((name, i) => ({
		id: `p${i + 1}`,
		name,
		role: "watcher",
		me: !host && i === 0,
		buildMatches: i !== 3,
		...DEVICES[i] ? { device: DEVICES[i] } : {},
		seats: i === 0 ? ["s1"] : []
	}))];
	const deck = (hero, heroName, aspect, name, over = {}) => ({
		hero,
		heroName,
		aspects: [aspect],
		name,
		cards: 40,
		mods: [],
		...over
	});
	const open = variant === "open";
	const seats = [
		{
			id: "s1",
			label: "",
			holder: "p1",
			holderName: "Ava",
			holderConnected: true,
			mismatch: false,
			mine: !host,
			player: null,
			takenOver: false,
			away: false,
			requests: [],
			requestedByMe: false,
			deck: open ? null : deck("01001a", "Spider-Man", "justice", "Webs and Justice"),
			deckProblem: variant === "problem" && !host ? {
				code: "illegal",
				reason: "Spider-Man (Justice) needs 40 to 50 cards; this deck has 38."
			} : null
		},
		{
			id: "s2",
			label: "",
			holder: null,
			holderName: null,
			holderConnected: false,
			mismatch: false,
			mine: false,
			player: null,
			takenOver: false,
			away: false,
			requests: open ? [] : [{
				participant: "p2",
				name: "Ben"
			}, {
				participant: "p4",
				name: "Dev"
			}],
			requestedByMe: false,
			deck: open ? null : deck("01019a", "She-Hulk", "aggression", "Smash", { preset: true }),
			deckProblem: null
		},
		{
			id: "s3",
			label: "",
			holder: open ? null : "gone",
			holderName: open ? null : "Cleo",
			holderConnected: false,
			mismatch: false,
			mine: false,
			player: null,
			takenOver: false,
			away: true,
			requests: [],
			requestedByMe: false,
			deck: open ? null : deck("01010a", "Captain Marvel", "leadership", "Higher, Further, Faster", { mods: [{
				id: "fan-pack",
				version: "1.2.0"
			}] }),
			deckProblem: null
		},
		{
			id: "s4",
			label: "",
			holder: open ? null : "p5",
			holderName: open ? null : "Esi",
			holderConnected: !open,
			mismatch: !open,
			mine: false,
			player: null,
			takenOver: false,
			away: false,
			requests: [],
			requestedByMe: false,
			deck: null,
			deckProblem: null
		}
	];
	const chat = Array.from({ length: 40 }, (_, i) => ({
		from: `p${i % 3}`,
		name: NAMES[i % 3] ?? "Ava",
		text: `Message number ${i + 1}: who takes which hero, and are we playing the standard Rhino set?`,
		at: i,
		mine: i % 3 === 0,
		seq: i
	}));
	return {
		...NO_ROOM,
		role: host ? "host" : "guest",
		connection: "connected",
		roomId: "preview",
		code: "8F2CH9",
		link: "https://marvel.champions-digital-game.com/#join=8F2CH9",
		me: {
			id: host ? "p0" : "p1",
			name: host ? "Mara (host)" : "Ava"
		},
		participants,
		settings: {
			playMode: "host",
			undo: "ask",
			cheats: true,
			tableRules: {},
			mods: [{
				id: "fan-pack",
				version: "1.2.0"
			}],
			multiSeat: false,
			chat: true,
			appVersion: "preview",
			contentVersion: "preview"
		},
		seats,
		mySeats: host ? [] : ["s1"],
		chat,
		chatLive: extras.unread ?? 0,
		hostActivity: extras.hostActivity ?? null,
		tablePlan: extras.tablePlan === void 0 ? FIXTURE_TABLE_PLAN : extras.tablePlan,
		buildMatches: true
	};
}
export { FIXTURE_TABLE_PLAN, roomLobbyFixture };
