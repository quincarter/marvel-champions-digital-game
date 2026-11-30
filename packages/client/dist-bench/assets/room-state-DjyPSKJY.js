// src/live/room-state.ts
var NO_ROOM = {
	role: "none",
	connection: "idle",
	problem: null,
	roomId: null,
	code: null,
	link: null,
	me: null,
	participants: [],
	settings: null,
	rev: 0,
	seats: [],
	tableId: null,
	gid: null,
	mySeats: [],
	chat: [],
	chatLive: 0,
	hostActivity: null,
	villainCursor: null,
	tablePlan: null,
	refusal: null,
	requests: [],
	myRequest: null,
	buildMatches: true,
	started: false,
	gameOver: false,
	mode: "standard",
	epic: null,
	competitive: null
};
/** `null` when the room has no seat for `playerId` (a solo game, a watcher before Start, no room). */
function seatOfPlayerIn(state, playerId) {
	const seat = state.seats.find((s) => s.player === playerId);
	if (!seat) return null;
	return {
		seat,
		holderName: seat.holderName,
		mine: seat.mine && !seat.away && (state.role === "host" || !seat.takenOver && !seat.mismatch) || state.role === "host" && seat.takenOver,
		away: seat.away,
		takenOver: seat.takenOver
	};
}
export { seatOfPlayerIn as n, NO_ROOM as t };
