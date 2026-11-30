// src/engine/room-play.ts
/** The finished copy a guest keeps of a room game: never offered as Continue, resume or rewind. */
var isRoomGuestSave = (meta) => meta.roomPlay?.role === "guest";
/**
* The seats this device counts as its own in a save. A room row narrows to the seats this device held; every other
* game is one person playing every seat, so every seat is mine and single-player facts are unchanged.
*/
function mySeatsOf(meta) {
	if (meta.roomPlay) return meta.roomPlay.mySeats;
	if (meta.config.room !== void 0) return [];
	return meta.config.players.map((_, index) => `p${index + 1}`);
}
export { mySeatsOf as n, isRoomGuestSave as t };
