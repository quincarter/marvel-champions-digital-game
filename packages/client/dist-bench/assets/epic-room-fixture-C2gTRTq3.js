import { t as NO_ROOM } from "./room-state-DjyPSKJY.js";
// src/view/epic-room-fixture.ts
/** A seat whose player brought a deck: `hero` is the identity card id, `heroName` its name, `deckName` the deck's. */
var seat = (id, hero, heroName, aspect, holder, name, mine = false) => ({
	id,
	label: "",
	deck: {
		hero,
		heroName,
		aspects: [aspect],
		name: `${heroName} (${aspect})`,
		cards: 40,
		mods: []
	},
	deckProblem: null,
	holder,
	holderName: name,
	holderConnected: holder !== null,
	mismatch: false,
	mine,
	player: null,
	takenOver: false,
	away: false,
	requests: [],
	requestedByMe: false
});
function epicRoomFixture(options) {
	const { as, phase } = options;
	const playing = phase === "playing";
	const participants = [{
		id: "o",
		name: "Mara",
		role: "host",
		me: as === "organizer",
		buildMatches: true,
		seats: []
	}, ...[
		"Ava",
		"Ben",
		"Cleo",
		"Dev",
		"Esi"
	].map((name, i) => ({
		id: `u${i + 1}`,
		name,
		role: "watcher",
		me: as === "player" && i === 0,
		buildMatches: true,
		seats: []
	}))];
	const seats = [
		seat("t1s1", "01001a", "Spider-Man", "justice", "u1", "Ava", as === "player"),
		seat("t1s2", "01019a", "She-Hulk", "aggression", "u2", "Ben"),
		seat("t2s1", "01010a", "Captain Marvel", "leadership", "u3", "Cleo"),
		seat("t3s1", "01029a", "Iron Man", "aggression", playing ? "u4" : null, playing ? "Dev" : null),
		seat("t3s2", "01022a", "Black Panther", "protection", playing ? "u5" : null, playing ? "Esi" : null)
	];
	const byTable = {
		t1: ["t1s1", "t1s2"],
		t2: ["t2s1"],
		t3: ["t3s1", "t3s2"]
	};
	const mk = (id, name, pod, host, hostName) => ({
		id,
		name,
		pod,
		difficulty: id === "t3" ? "expert" : "standard",
		host,
		hostName,
		hostConnected: host !== null && !(options.hostAway && id === "t3"),
		seats: byTable[id] ?? [],
		myRole: as === "player" && id === "t1" ? "player" : "watcher",
		status: !playing ? "lobby" : options.hostAway && id === "t3" ? "waiting" : id === "t2" ? "villain" : "player",
		round: playing ? id === "t1" ? 3 : id === "t2" ? 4 : 2 : 0,
		started: playing,
		commands: playing ? 120 : 0,
		watching: id === "t2" ? 2 : 0,
		followed: true
	});
	const tables = [
		mk("t1", "North Table", "p1", "u1", "Ava"),
		mk("t2", "South Table", "p1", "u3", "Cleo"),
		mk("t3", "Harbour Table", "p2", playing || as === "organizer" ? "u4" : null, playing || as === "organizer" ? "Dev" : null)
	];
	const flipped = options.flipped === true;
	const epic = {
		organizer: as === "organizer",
		hostsTable: as === "player" ? "t1" : null,
		myTable: as === "watcher" ? null : "t1",
		tables,
		pods: [{
			id: "p1",
			name: "Pod 1",
			tables: ["t1", "t2"]
		}, {
			id: "p2",
			name: "Pod 2",
			tables: ["t3"]
		}],
		start: playing ? {
			id: "go",
			seed: 7,
			at: Date.now() - 228e4
		} : null,
		timeLimitMinutes: 180,
		pod: playing ? {
			shared: options.sharedOf?.(flipped) ?? {
				villainHp: 50,
				villainDamage: flipped ? 33 : 11,
				villainFlipAtRemaining: 10,
				villainFlipped: flipped,
				schemeThreat: 3,
				schemeTarget: 6,
				status: "playing"
			},
			outcome: "playing"
		} : null,
		remoteTargets: playing && options.mangog && as !== "watcher" ? [{
			table: "t2",
			tableName: "South Table",
			card: {
				instanceId: "i9",
				cardId: "55041",
				by: "attack",
				remainingHitPoints: 12
			}
		}] : [],
		following: "all",
		podStuck: false
	};
	return {
		...NO_ROOM,
		role: as === "organizer" ? "host" : "guest",
		connection: "connected",
		roomId: "preview",
		code: "8F2CH9",
		link: "https://marvel.champions-digital-game.com/#join=8F2CH9",
		me: {
			id: participants.find((p) => p.me)?.id ?? "w",
			name: participants.find((p) => p.me)?.name ?? "Watcher"
		},
		participants,
		settings: {
			playMode: "host",
			undo: "ask",
			cheats: false,
			tableRules: { epicTimeLimitMinutes: 180 },
			mods: [],
			multiSeat: false,
			chat: true,
			mode: "epic",
			appVersion: "preview",
			contentVersion: "preview"
		},
		seats,
		mySeats: as === "player" ? ["t1s1"] : [],
		started: playing,
		mode: "epic",
		epic,
		buildMatches: true
	};
}
export { epicRoomFixture };
