// src/view/seat-context.ts
var roomOf = null;
var seatUp = false;
/** `platform/room.ts`: where the room's current state is read. */
function setSeatContextSource(source) {
	roomOf = source;
}
/** `platform/seat-play.ts`: a guest's seat game is up on this device (or no longer). */
function setSeatGameUp(on) {
	seatUp = on;
}
/** The room game this device is in, or null with no room (single player: nothing to ask). */
function seatContext() {
	if (!roomOf) return null;
	const room = roomOf();
	return room.role === "none" ? null : {
		seatGame: seatUp,
		room
	};
}
/** A guest's seat game never rewinds or backs out: moves are the host's to take back (a request asks it). */
var seatNoRewind = () => seatUp && roomOf !== null && roomOf().role !== "none";
export { setSeatGameUp as i, seatNoRewind as n, setSeatContextSource as r, seatContext as t };
