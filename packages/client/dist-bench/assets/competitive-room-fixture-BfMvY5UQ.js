import { t as NO_ROOM } from "./room-state-DjyPSKJY.js";
// src/view/competitive-room-fixture.ts
/**
* A made-up Civil War Competitive room for the lobby's dev preview (`?screen=room-lobby&competitive=host|guest`,
* `scenes/boot-dev-jump.ts`, issue #883): a 1v1 or 2v2 table with each side's seats, whether each side has sealed a
* scenario and is ready. Screenshots and the e2e specs use it, so no room service has to run. Dev only.
*/
/** Each seat's own deck, as the room shows it to everyone (hero card id, hero, aspect, deck name). */
var DECKS = {
	s1: {
		hero: "01001a",
		heroName: "Spider-Man",
		aspects: ["justice"],
		name: "Spider-Man starter",
		cards: 40,
		mods: []
	},
	s2: {
		hero: "01010a",
		heroName: "Captain Marvel",
		aspects: ["protection"],
		name: "Captain Marvel starter",
		cards: 40,
		mods: []
	},
	s3: {
		hero: "01019a",
		heroName: "She-Hulk",
		aspects: ["aggression"],
		name: "She-Hulk starter",
		cards: 40,
		mods: []
	},
	s4: {
		hero: "01036a",
		heroName: "Black Panther",
		aspects: ["protection"],
		name: "Black Panther starter",
		cards: 40,
		mods: []
	}
};
function competitiveRoomFixture(options) {
	const host = options.as === "host";
	const side = options.side ?? "registration";
	const count = options.perTeam * 2;
	const seatIds = Array.from({ length: count }, (_, i) => `s${i + 1}`);
	const teamOf = (index) => index < options.perTeam ? "registration" : "resistance";
	const names = [
		"Ava",
		"Ben",
		"Cleo",
		"Dev"
	];
	const mineIndex = seatIds.findIndex((_, i) => teamOf(i) === side);
	const seats = seatIds.map((id, i) => ({
		id,
		label: "",
		holder: `p${i + 1}`,
		holderName: names[i] ?? `Player ${i + 1}`,
		holderConnected: true,
		mismatch: false,
		mine: !host && i === mineIndex,
		player: null,
		takenOver: false,
		away: false,
		requests: [],
		requestedByMe: false,
		deck: DECKS[id] ?? null,
		deckProblem: null,
		team: teamOf(i)
	}));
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
	}, ...seatIds.map((id, i) => ({
		id: `p${i + 1}`,
		name: names[i] ?? `Player ${i + 1}`,
		role: "watcher",
		me: !host && i === mineIndex,
		buildMatches: true,
		device: {
			platform: "web",
			form: "desktop"
		},
		seats: [id]
	}))];
	const sealed = options.phase !== "building";
	const ready = options.phase === "ready";
	const team = (id) => ({
		team: id,
		seats: seatIds.filter((_, i) => teamOf(i) === id),
		submitted: sealed,
		ready
	});
	return {
		...NO_ROOM,
		role: host ? "host" : "guest",
		connection: "connected",
		roomId: "preview",
		code: "8F2CH9",
		link: "https://marvel.champions-digital-game.com/#join=8F2CH9",
		me: {
			id: host ? "p0" : `p${mineIndex + 1}`,
			name: host ? "Mara (host)" : names[mineIndex] ?? "Ava"
		},
		participants,
		settings: {
			playMode: "host",
			tableRules: {},
			mods: [],
			multiSeat: false,
			chat: true,
			undo: "off",
			cheats: false,
			mode: "competitive",
			tieBreaks: true,
			appVersion: "preview",
			contentVersion: "preview"
		},
		seats,
		mySeats: host ? [] : [seatIds[mineIndex]],
		mode: "competitive",
		buildMatches: true,
		competitive: {
			myTeam: host ? null : side,
			teams: {
				registration: team("registration"),
				resistance: team("resistance")
			},
			tieBreaks: true,
			sized: true,
			canStart: ready,
			rev: 1
		}
	};
}
export { competitiveRoomFixture };
